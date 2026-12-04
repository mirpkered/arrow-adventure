import { createServer } from 'vite';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const [candidatePath, seedText, attemptsText = '192', output = 'docs/round17b-orientation-candidates.json'] = process.argv.slice(2);
const seed = Number(seedText);
const attempts = Number(attemptsText);
if (!candidatePath || !Number.isInteger(seed) || !Number.isInteger(attempts) || attempts < 1 || attempts > 8192) {
  throw new Error('Usage: node scripts/authoring/round17b-orientation-refinement.mjs <candidate.json> <seed> [attempts 1..8192] [output.json]');
}
const sourceDocument = JSON.parse(readFileSync(candidatePath, 'utf8'));
const sourceEntry = sourceDocument.candidateEntry;
if (!sourceEntry?.puzzle?.arrows) throw new Error('Candidate file is missing a frozen candidateEntry.');
const catalogData = JSON.parse(readFileSync('src/game/adventure-catalog.json', 'utf8'));
const anchor = sourceDocument.sourceCatalogEntry ?? catalogData.levels.find((entry) => entry.number === sourceEntry.number);
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [orientation, audit, quality, catalog] = await Promise.all([
    server.ssrLoadModule('/src/game/authoring/orientationQuality.ts'),
    server.ssrLoadModule('/src/game/stateAudit.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/catalog.ts'),
  ]);
  const start = performance.now();
  const ranked = orientation.rankAcyclicOrientations(sourceEntry.puzzle, seed, attempts, 24, 0.18);
  const evaluated = [];
  for (const candidate of ranked) {
    const puzzle = { ...sourceEntry.puzzle, arrows: candidate.arrows };
    let proof;
    try { proof = audit.auditBlockerGraph(puzzle); } catch { continue; }
    if (!proof.completeGuarantee || proof.removalSequence.length !== puzzle.arrows.length) continue;
    const lab = quality.asQualityLab({ ...sourceEntry, puzzle });
    const dependencies = quality.analyzeDependencies(lab);
    evaluated.push({
      puzzle,
      lab,
      sourceAttempt: candidate.attempt,
      orientationScore: candidate.score,
      orientationMetrics: candidate.metrics,
      proof,
      dependencyDepth: dependencies.dependencyDepth,
      dependencyEdges: dependencies.edgeCount,
      initialMoves: proof.initialLegalMoves.length,
      dependencies,
    });
  }
  const sourceAudit = audit.auditBlockerGraph(sourceEntry.puzzle);
  const sourceLab = quality.asQualityLab(sourceEntry);
  const sourceDependencies = quality.analyzeDependencies(sourceLab);
  const sourceTraces = ['uppermost', 'leftmost', 'nearest', 'exit-sweep', 'seeded-random', 'unlock-most', 'region-change']
    .map((policy, index) => quality.sampleRemovalTrace(sourceLab, policy, seed + index, sourceDependencies.perArrow));
  let selected;
  // A candidate must retain a meaningful opening set, avoid adding a deep
  // forced queue, and improve the sampled order signal to be considered.
  const gates = evaluated.filter((item) => item.initialMoves >= Math.max(3, Math.ceil(sourceAudit.initialLegalMoves.length * 0.65))
    && item.dependencyDepth <= sourceDependencies.dependencyDepth + 1);
  if (gates.length) {
    // Trajectory analysis is the expensive stage. Apply it only to a small
    // deterministic shortlist after cheap graph checks; never pay for every
    // valid orientation across seven full playthrough policies.
    const shortlist = gates.sort((left, right) => right.orientationScore - left.orientationScore
      || right.initialMoves - left.initialMoves
      || left.dependencyDepth - right.dependencyDepth
      || left.sourceAttempt - right.sourceAttempt).slice(0, 6);
    for (const item of shortlist) {
      const traces = ['uppermost', 'leftmost', 'nearest', 'exit-sweep', 'seeded-random', 'unlock-most', 'region-change']
        .map((policy, index) => quality.sampleRemovalTrace(item.lab, policy, seed + index, item.dependencies.perArrow));
      item.traces = traces;
      item.sampledOrderDisagreement = quality.removalOrderDiversity(traces);
      item.forcedMoveRates = traces.map(({ forcedMoveRate }) => forcedMoveRate);
      item.longestSampledForcedRun = Math.max(...traces.map(({ longestForcedRun }) => longestForcedRun));
    }
    const sourceDiversity = quality.removalOrderDiversity(sourceTraces);
    selected = shortlist.filter((item) => item.sampledOrderDisagreement >= sourceDiversity)
      .sort((left, right) => right.sampledOrderDisagreement - left.sampledOrderDisagreement
        || left.longestSampledForcedRun - right.longestSampledForcedRun
        || right.initialMoves - left.initialMoves
        || right.orientationScore - left.orientationScore)[0];
  }
  let fullCatalogValidation = false;
  if (selected) {
    const entry = { ...anchor, contentVersion: anchor.contentVersion + 1, authoringSeed: seed, designNote: `Round 17B balanced space-first composition; route orientations selected by dependency diagnostics with no exit-direction score.`, puzzle: selected.puzzle };
    const entries = [...catalogData.levels];
    entries[entries.findIndex(({ number }) => number === entry.number)] = entry;
    catalog.validateCuratedLevels(entries);
    fullCatalogValidation = true;
    selected = { ...selected, candidateEntry: entry };
  }
  const result = {
    schema: 'round17b-orientation-comparison-v1', source: candidatePath, seed, attempts,
    runtimeMs: Math.round(performance.now() - start),
    baseline: { dependencyDepth: sourceDependencies.dependencyDepth, dependencyEdges: sourceDependencies.edgeCount, initialMoves: sourceAudit.initialLegalMoves.length, sampledOrderDisagreement: quality.removalOrderDiversity(sourceTraces) },
    rankedCount: ranked.length,
    candidates: evaluated.map(({ puzzle, lab, dependencies, traces, proof, ...metrics }) => ({ fingerprint: hash(JSON.stringify(puzzle)), ...metrics, dependencyEdges: dependencies.edgeCount, witnessLength: proof.removalSequence.length })),
    selected: selected ? { ...selected, puzzleFingerprint: hash(JSON.stringify(selected.puzzle)) } : undefined,
    fullCatalogValidation,
  };
  mkdirSync(output.substring(0, Math.max(0, output.lastIndexOf('/'))) || 'docs', { recursive: true });
  writeFileSync(output, `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify({ output, runtimeMs: result.runtimeMs, ranked: ranked.length, valid: evaluated.length, baseline: result.baseline, selected: selected && { attempt: selected.sourceAttempt, score: selected.orientationScore, depth: selected.dependencyDepth, edges: selected.dependencyEdges, initial: selected.initialMoves, order: selected.sampledOrderDisagreement, forcedRun: selected.longestSampledForcedRun }, fullCatalogValidation }, null, 2));
} finally { await server.close(); }

function hash(value) { return createHash('sha256').update(value).digest('hex'); }
