import { createServer } from 'vite';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const [levelText, seedText, additionsText = '1', output = `docs/round17c-candidates/level-${levelText?.padStart(2, '0')}-seed-${seedText}.json`, sourcePath] = process.argv.slice(2);
const number = Number(levelText);
const seed = Number(seedText);
const additionsRequested = Number(additionsText);
if (!Number.isInteger(number) || number < 1 || number > 20 || !Number.isInteger(seed) || !Number.isInteger(additionsRequested) || additionsRequested < 1 || additionsRequested > 8) {
  throw new Error('Usage: node scripts/authoring/round17c-dead-space-refinement.mjs <level 1..20> <seed> [additions 1..8] [output.json] [source-candidate.json]');
}

const catalogData = JSON.parse(readFileSync('src/game/adventure-catalog.json', 'utf8'));
const catalogSource = catalogData.levels.find((entry) => entry.number === number);
if (!catalogSource) throw new Error(`Missing campaign level ${number}`);
const sourceDocument = sourcePath ? JSON.parse(readFileSync(sourcePath, 'utf8')) : undefined;
const source = sourceDocument?.candidateEntry ?? catalogSource;
const anchorEntry = sourceDocument?.sourceCatalogEntry ?? catalogSource;
const sourceLevel = sourceDocument?.level?.arrows ? sourceDocument.level : source.puzzle;
if (source.devices?.length) throw new Error('This route-only refinement helper is for ordinary levels; mechanic placement requires the device-aware authoring workflow.');
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [authoring, space, geometry, rules, audit, quality, catalog, incremental] = await Promise.all([
    server.ssrLoadModule('/src/game/authoring/spaceFirstAuthoring.ts'),
    server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts'),
    server.ssrLoadModule('/src/game/geometry.ts'),
    server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/stateAudit.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/catalog.ts'),
    server.ssrLoadModule('/src/game/authoring/incrementalBlockerGraph.ts'),
  ]);
  let level = cloneLevel(sourceLevel);
  const baselineGraph = audit.auditBlockerGraph(level);
  if (!baselineGraph.completeGuarantee) throw new Error(`Source level ${number} is not statically certified`);
  const baselineMetrics = space.analyzeSpaceFirstComposition(level);
  const additions = [];
  const seedStarted = performance.now();
  let proposalCount = 0;

  for (let addIndex = 0; addIndex < additionsRequested; addIndex += 1) {
    const routeSeed = (seed + Math.imul(addIndex, 0x9e3779b9)) >>> 0;
    const proposals = authoring.proposeSpaceFirstRoutes(level.width, level.height, routeSeed, 6000, Math.min(8, Math.max(level.width, level.height)));
    proposalCount += proposals.length;
    const baseSpace = space.analyzeSpaceFirstComposition(level);
    const baseGraph = audit.auditBlockerGraph(level);
    const baseBlockers = rules.buildExitBlockers(level);
    const nextId = `${level.arrows[0]?.id?.replace(/-\d+$/, '') ?? `r${number}`}-${String(level.arrows.length + 1).padStart(2, '0')}`;
    const ranked = [];

    for (const proposal of proposals) {
      const arrow = { id: nextId, path: proposal.path };
      try { rules.validateArrow(arrow, level.width, level.height, number, level.grid); } catch { continue; }
      if (level.arrows.some((other) => geometry.arrowsCollide(arrow, other, 0, level.grid.pathOffset))) continue;
      const neighbors = closeNeighbors(arrow, level.arrows, geometry.segmentDistance);
      if (neighbors.size < 2) continue;
      const trial = { ...level, arrows: [...level.arrows, arrow] };
      const after = space.analyzeSpaceFirstComposition(trial);
      if (after.occupiedCells <= baseSpace.occupiedCells) continue;
      const compositionScore = space.scoreSpaceFirstContribution(baseSpace, after, neighbors.size);
      ranked.push({ arrow, family: proposal.family, neighbors: [...neighbors].sort(), after, compositionScore });
    }

    ranked.sort((left, right) => right.compositionScore - left.compositionScore
      || right.after.usableCellCoverage - left.after.usableCellCoverage
      || left.family.localeCompare(right.family)
      || pathKey(left.arrow.path).localeCompare(pathKey(right.arrow.path)));

    let best;
    const certificationLimit = Math.min(180, ranked.length);
    for (const candidate of ranked.slice(0, certificationLimit)) {
      for (const orientation of [candidate.arrow.path, [...candidate.arrow.path].reverse()]) {
        const arrow = { ...candidate.arrow, path: orientation };
        const proof = incremental.screenStaticArrowAddition(level, arrow, baseBlockers);
        if (!proof.valid || proof.removalSequence.length !== level.arrows.length + 1) continue;
        const dependencyGain = proof.blockerEdges - baseGraph.blockerEdges;
        if (dependencyGain < 1) continue;
        const score = space.scoreSpaceFirstContribution(baseSpace, candidate.after, candidate.neighbors.length);
        if (!best || score > best.score || score === best.score && proof.initialMoves.length > best.proof.initialMoves.length) {
          best = { ...candidate, arrow, proof, score };
        }
      }
      // Do not turn ranking into a direction or route-shape quota. Stop early
      // only when we've examined the fixed, bounded leading space-first set.
    }
    if (!best) break;
    level = { ...level, arrows: [...level.arrows, best.arrow] };
    additions.push({
      id: best.arrow.id,
      family: best.family,
      path: best.arrow.path,
      newNeighborIds: best.neighbors,
      spaceFirstScore: +best.score.toFixed(4),
      geometry: best.after,
      certificate: { method: 'incremental-static-blocker-DAG-screen', complete: true, edges: best.proof.blockerEdges, initialLegalMoves: best.proof.initialMoves.length, witness: best.proof.removalSequence },
    });
  }

  const finalGraph = audit.auditBlockerGraph(level);
  rules.validateLevel(level);
  const lab = quality.asQualityLab({ ...source, puzzle: level });
  const dependencies = quality.analyzeDependencies(lab);
  const traces = ['uppermost', 'leftmost', 'nearest', 'exit-sweep', 'seeded-random', 'unlock-most', 'region-change']
    .map((policy, index) => quality.sampleRemovalTrace(lab, policy, seed + index, dependencies.perArrow));
  const candidateEntry = {
    ...anchorEntry,
    contentVersion: anchorEntry.contentVersion + Number(additions.length > 0),
    authoringSeed: seed,
    designNote: `Round 17C dead-space refinement; ${additions.length} local route addition(s) screened by board occupancy, gap reduction, neighboring relationships, and incremental static blocker-DAG checks.`,
    puzzle: level,
  };
  let fullCatalogValidation = false;
  if (additions.length === additionsRequested && finalGraph.completeGuarantee) {
    const next = [...catalogData.levels];
    next[next.findIndex((entry) => entry.number === number)] = candidateEntry;
    catalog.validateCuratedLevels(next);
    fullCatalogValidation = true;
  }
  const result = {
    schema: 'round17c-dead-space-candidate-v1',
    level: number,
    sourceFingerprint: sha(JSON.stringify(anchorEntry.puzzle)),
    candidateFingerprint: sha(JSON.stringify(level)),
    seed,
    proposalCount,
    candidatesCertifiedPerAddition: Math.min(180, 6000),
    validation: 'Incremental pairwise screening during search; final geometry, full static blocker-DAG certificate, complete witness replay, and full catalog validation on the frozen result.',
    constructionTimeMs: Math.round(performance.now() - seedStarted),
    baseline: baselineMetrics,
    final: space.analyzeSpaceFirstComposition(level),
    additions,
    dependencyDiagnostics: { edgeCount: dependencies.edgeCount, depth: dependencies.dependencyDepth, initialMoves: finalGraph.initialLegalMoves.length, sampledOrderDisagreement: quality.removalOrderDiversity(traces), traces },
    solvability: { method: finalGraph.method, completeGuarantee: finalGraph.completeGuarantee, witnessLength: finalGraph.removalSequence.length, witness: finalGraph.removalSequence },
    fullCatalogValidation,
    accepted: additions.length === additionsRequested && fullCatalogValidation,
    sourceCatalogEntry: anchorEntry,
    candidateEntry,
  };
  mkdirSync(output.substring(0, Math.max(0, output.lastIndexOf('/'))) || 'docs', { recursive: true });
  writeFileSync(output, `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify({ output, level: number, seed, proposals: proposalCount, requested: additionsRequested, added: additions.length, constructionTimeMs: result.constructionTimeMs, before: summarize(baselineMetrics), after: summarize(result.final), validation: fullCatalogValidation, accepted: result.accepted }, null, 2));
} finally { await server.close(); }

function closeNeighbors(candidate, arrows, segmentDistance) {
  const neighbors = new Set();
  for (const other of arrows) {
    for (let left = 1; left < candidate.path.length; left += 1) for (let right = 1; right < other.path.length; right += 1) {
      if (segmentDistance({ a: candidate.path[left - 1], b: candidate.path[left] }, { a: other.path[right - 1], b: other.path[right] }) <= 1.5) neighbors.add(other.id);
    }
  }
  return neighbors;
}
function cloneLevel(level) { return { ...level, arrows: level.arrows.map((arrow) => ({ ...arrow, path: arrow.path.map((point) => ({ ...point })) })) }; }
function pathKey(path) { return path.map(({ x, y }) => `${x}:${y}`).join('|'); }
function sha(value) { return createHash('sha256').update(value).digest('hex'); }
function summarize(metrics) { return { arrows: metrics.arrowCount, routeLength: metrics.totalRouteLength, segments: metrics.totalSegments, occupiedIntersections: metrics.occupiedIntersections, occupancy: metrics.usableCellCoverage, emptyCells: metrics.emptyCellCount, largestEmptyRegion: metrics.largestEmptyComponent, straightArrows: metrics.straightArrowCount, directions: metrics.segmentsByDirection }; }
