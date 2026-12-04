import { createServer } from 'vite';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const [numberText, sourcePath, output = `docs/round17c-candidates/level-${numberText?.padStart(2, '0')}-tail-extension.json`] = process.argv.slice(2);
const number = Number(numberText);
if (!Number.isInteger(number) || number < 1 || number > 20) throw new Error('Usage: node scripts/authoring/round17c-local-tail-extension-search.mjs <level 1..20> [source-candidate.json] [output.json]');
const catalogData = JSON.parse(readFileSync('src/game/adventure-catalog.json', 'utf8'));
const catalogSource = catalogData.levels.find((entry) => entry.number === number);
const sourceDocument = sourcePath ? JSON.parse(readFileSync(sourcePath, 'utf8')) : undefined;
const anchorEntry = sourceDocument?.sourceCatalogEntry ?? catalogSource;
const sourceEntry = sourceDocument?.candidateEntry ?? catalogSource;
if (!sourceEntry || !anchorEntry) throw new Error(`Missing source level ${number}`);
if (sourceEntry.devices?.length) throw new Error('Tail-extension search is ordinary-arrow-only; device-aware edits require mechanic-specific construction.');
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [refinement, space, incremental, audit, rules, geometry, quality, catalog] = await Promise.all([
    server.ssrLoadModule('/src/game/authoring/localRouteRefinement.ts'),
    server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts'),
    server.ssrLoadModule('/src/game/authoring/incrementalBlockerGraph.ts'),
    server.ssrLoadModule('/src/game/stateAudit.ts'),
    server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/geometry.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/catalog.ts'),
  ]);
  const level = cloneLevel(sourceEntry.puzzle);
  const beforeMetrics = space.analyzeSpaceFirstComposition(level);
  const beforeGraph = audit.auditBlockerGraph(level);
  if (!beforeGraph.completeGuarantee) throw new Error(`Source Level ${number} is not statically certified.`);
  const blockers = rules.buildExitBlockers(level);
  const started = performance.now();
  const proposals = refinement.proposeTailExtensions(level, 2);
  const ranked = [];
  for (const proposal of proposals) {
    const arrows = level.arrows.map((arrow) => arrow.id === proposal.arrow.id ? proposal.arrow : arrow);
    const trial = { ...level, arrows };
    const after = space.analyzeSpaceFirstComposition(trial);
    if (after.occupiedCells <= beforeMetrics.occupiedCells) continue;
    const beforeNeighbors = closeNeighbors(level.arrows.find(({ id }) => id === proposal.arrow.id), level.arrows.filter(({ id }) => id !== proposal.arrow.id), geometry.segmentDistance);
    const afterNeighbors = closeNeighbors(proposal.arrow, level.arrows.filter(({ id }) => id !== proposal.arrow.id), geometry.segmentDistance);
    const gain = [...afterNeighbors].filter((id) => !beforeNeighbors.has(id)).length;
    const score = space.scoreSpaceFirstContribution(beforeMetrics, after, gain);
    if (score > 0) ranked.push({ ...proposal, after, gain, score });
  }
  ranked.sort((a, b) => b.score - a.score || a.after.largestEmptyComponent - b.after.largestEmptyComponent || a.arrow.id.localeCompare(b.arrow.id));
  let selected;
  const certificateLimit = Math.min(300, ranked.length);
  for (const proposal of ranked.slice(0, certificateLimit)) {
    const proof = incremental.screenStaticArrowReplacement(level, proposal.arrow, blockers);
    if (!proof.valid || proof.removalSequence.length !== level.arrows.length) continue;
    if (proof.initialMoves.length < 2 || proof.initialMoves.length > Math.ceil(level.arrows.length * .6)) continue;
    selected = { ...proposal, proof };
    break;
  }
  if (!selected) throw new Error(`No complete, useful local tail extension found in ${proposals.length} bounded proposals.`);
  const nextPuzzle = { ...level, arrows: level.arrows.map((arrow) => arrow.id === selected.arrow.id ? selected.arrow : arrow) };
  rules.validateLevel(nextPuzzle);
  const finalGraph = audit.auditBlockerGraph(nextPuzzle);
  if (!finalGraph.completeGuarantee || finalGraph.removalSequence.length !== nextPuzzle.arrows.length) throw new Error('Final full static blocker-DAG proof failed.');
  const candidateEntry = {
    ...anchorEntry,
    contentVersion: anchorEntry.contentVersion + 1,
    authoringSeed: sourceEntry.authoringSeed ?? anchorEntry.authoringSeed,
    designNote: `Round 17C local tail ${selected.family} on ${selected.arrow.id}; selected by sampled occupancy, gap, and neighbor diagnostics, then fully geometry-validated and statically certified.`,
    puzzle: nextPuzzle,
  };
  const nextCatalog = [...catalogData.levels];
  nextCatalog[nextCatalog.findIndex((entry) => entry.number === number)] = candidateEntry;
  catalog.validateCuratedLevels(nextCatalog);
  const lab = quality.asQualityLab({ ...sourceEntry, puzzle: nextPuzzle });
  const dependencies = quality.analyzeDependencies(lab);
  const traces = ['uppermost', 'leftmost', 'nearest', 'exit-sweep', 'seeded-random', 'unlock-most', 'region-change']
    .map((policy, index) => quality.sampleRemovalTrace(lab, policy, 1717000 + number * 100 + index, dependencies.perArrow));
  const result = {
    schema: 'round17c-local-extension-candidate-v1', level: number,
    sourcePath: sourcePath ?? 'active campaign catalog',
    sourceFingerprint: sha(JSON.stringify(sourceEntry.puzzle)), candidateFingerprint: sha(JSON.stringify(nextPuzzle)),
    construction: { family: selected.family, modifiedArrowId: selected.arrow.id, previousPath: level.arrows.find(({ id }) => id === selected.arrow.id).path, replacementPath: selected.arrow.path },
    proposalCount: proposals.length, rankedPositiveSpaceCount: ranked.length, certifiedTopCandidates: certificateLimit,
    constructionTimeMs: Math.round(performance.now() - started), before: beforeMetrics,
    final: space.analyzeSpaceFirstComposition(nextPuzzle),
    dependencyDiagnostics: { edges: dependencies.edgeCount, depth: dependencies.dependencyDepth, initialMoves: finalGraph.initialLegalMoves.length, orderDisagreement: quality.removalOrderDiversity(traces), traces },
    solvability: { method: finalGraph.method, completeGuarantee: finalGraph.completeGuarantee, witnessLength: finalGraph.removalSequence.length, witness: finalGraph.removalSequence },
    fullCatalogValidation: true, accepted: true,
    sourceCatalogEntry: anchorEntry, candidateEntry,
  };
  mkdirSync(output.substring(0, Math.max(0, output.lastIndexOf('/'))) || 'docs', { recursive: true });
  writeFileSync(output, `${JSON.stringify(result, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify({ output, level: number, proposalCount: proposals.length, ranked: ranked.length, constructionTimeMs: result.constructionTimeMs, changedArrow: selected.arrow.id, family: selected.family, before: summarize(beforeMetrics), after: summarize(result.final), edges: dependencies.edgeCount, depth: dependencies.dependencyDepth, openings: finalGraph.initialLegalMoves.length, orderDisagreement: quality.removalOrderDiversity(traces) }, null, 2)}\n`);
} finally { await server.close(); }

function closeNeighbors(candidate, arrows, distance) {
  const neighbors = new Set();
  for (const other of arrows) for (let i = 1; i < candidate.path.length; i += 1) for (let j = 1; j < other.path.length; j += 1) {
    if (distance({ a: candidate.path[i - 1], b: candidate.path[i] }, { a: other.path[j - 1], b: other.path[j] }) <= 1.5) neighbors.add(other.id);
  }
  return neighbors;
}
function cloneLevel(level) { return { ...level, arrows: level.arrows.map((arrow) => ({ ...arrow, path: arrow.path.map(({ x, y }) => ({ x, y })) })) }; }
function sha(value) { return createHash('sha256').update(value).digest('hex'); }
function summarize(metrics) { return { arrows: metrics.arrowCount, routeLength: metrics.totalRouteLength, segments: metrics.totalSegments, occupiedIntersections: metrics.occupiedIntersections, occupancy: metrics.usableCellCoverage, emptyCells: metrics.emptyCellCount, largestEmptyRegion: metrics.largestEmptyComponent, potentialGapRegions: metrics.recoverableGapRegionCount, straightArrows: metrics.straightArrowCount, directions: metrics.segmentsByDirection }; }
