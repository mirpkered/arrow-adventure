import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const baselinePath = process.argv[2] ?? 'docs/round16a-baseline-quality.json';
const outputPath = process.argv[3] ?? 'docs/round16a-candidate-report.json';
const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
const inputs = [
  'docs/round16a-candidates-12-19.json',
  'docs/round16a-candidates-15.json',
  'docs/round16a-candidates-15-24.json',
  'docs/round16a-candidates-15-extended.json',
  'docs/round16a-candidates-17.json',
  'docs/round16a-candidates-17-extended.json',
  'docs/round16a-candidates-17-diagonal-final.json',
  'docs/round16a-candidates-20.json',
  'docs/round16a-candidates-20-debug.json',
  'docs/round16a-candidates-20-50.json',
  'docs/round16a-orientations-15.json',
  'docs/round16a-orientations-15-open8.json',
];

const summaries = [];
const candidates = [];
for (const path of inputs) {
  const report = JSON.parse(readFileSync(path, 'utf8'));
  const items = report.candidates ?? report.topCandidates ?? [];
  const valid = items.filter((entry) => entry.completeGuarantee && entry.geometry && entry.dependencies);
  summaries.push({
    file: path,
    schema: report.schema,
    generator: report.generator ?? report.generators ?? report.ranking,
    levels: [...new Set(items.map(({ level }) => level).filter(Number.isInteger))].sort((a, b) => a - b),
    attempts: report.candidatesTried ?? report.attempts,
    candidatesReturned: items.length,
    completeCandidates: valid.length,
    rejectedStages: countBy(items.filter((entry) => !entry.completeGuarantee), (entry) => entry.stage ?? entry.rejected ?? 'not-certified'),
    rejectedCounts: report.rejected,
  });
  for (const candidate of valid) candidates.push(summarizeCandidate(path, candidate, baseline.levels[candidate.level - 1]));
}

const output = {
  schema: 'round16a-candidate-summary-v1',
  baselineCommit: baseline.generatedAtCommit,
  baselineFingerprintSnapshot: baseline.levels.map(({ level, id, fingerprint }) => ({ level, id, fingerprint })),
  method: 'Deterministic offline experiments; candidate routes are omitted from this compact report and retained in the listed candidate source files.',
  scoreCaveat: 'Candidate scores are heuristic screening values recorded by their source experiment. They are not acceptance thresholds, human-difficulty predictions, or proof of visual improvement; the reviewed decisions and complete validation gates control disposition.',
  reviewRule: 'Complete certification is necessary but insufficient. Candidates are not accepted unless visual cohesion, route variety, mechanic involvement, and actual sampled move experience improve as a whole.',
  experiments: summaries,
  completeCandidates: candidates,
  reviewedDecisions: [
    { level: 12, seed: 162800, evidence: 'metrics-only', decision: 'Retain baseline', reason: 'Certified candidate improves openings and some neighbor counts but reduces interleaved pairs, splits into two dependency components, and does not establish an overall improvement.' },
    { level: 12, seed: 162841, evidence: 'static-render-inspected', decision: 'Retain baseline', reason: 'Static comparison is dense but concentrates the route budget into seven short routes and one 15-unit route; absorption is a single corner destination and sampled forced rate rises.' },
    { level: 12, seed: 162882, evidence: 'metrics-only', decision: 'Retain baseline', reason: 'Hamiltonian-derived routes have substantially fewer turns and no long route; that route profile does not improve the introductory puzzle on measured evidence.' },
    { level: 13, seed: 162982, evidence: 'metrics-only', decision: 'Retain baseline', reason: 'Route-length distribution shifts to 17 short and three medium routes, with 21 turns versus 63 and fewer interleaved pairs; it does not establish a stronger winding challenge.' },
    { level: 14, seed: 163082, evidence: 'static-render-inspected', decision: 'Retain baseline', reason: 'Candidate reads as horizontal and vertical lines despite a higher proximity-derived interleave count; its route has 17 turns versus 46 and no better opening-choice count.' },
    { level: 15, seed: 163103, evidence: 'static-render-inspected', decision: 'Retain baseline', reason: 'Keeps 30 arrows and improves sampled forced-run/choice measures (maximum run 2 vs 6; mean choices 4.06 vs 2.75), but loses path coverage (.90 vs .95), interleaved pairs (11 vs 20), and neighbor average (4.467 vs 4.8). The static render shows more open space and horizontal bands, so the logical gain does not compensate for weaker visual tangling.' },
    { level: 15, seed: 163143, evidence: 'static-render-inspected', decision: 'Retain baseline', reason: 'Keeps 30 arrows but lowers interleaved pairs (15 vs 20) and unique neighbors (4.533 vs 4.8); sequence samples and render do not establish a whole-puzzle improvement.' },
    { level: 15, seed: 163184, evidence: 'static-render-inspected', decision: 'Reject', reason: 'Reduces the puzzle from 30 to 24 arrows and creates longer forced sequences; visually reads as parallel lanes.' },
    { level: 15, seed: 163182, evidence: 'static-render-inspected', decision: 'Reject', reason: 'Reduces to 24 arrows, with mean sampled choices 1.98 and dependency depth 15; the render reads as parallel lanes.' },
    { level: 17, evidence: 'validation-screened', decision: 'No candidate accepted', reason: 'The bounded forest/Hamiltonian candidates did not preserve required distinct portal entrances and meaningful approach directions while passing certification.' },
    { level: 18, seed: 163482, evidence: 'static-render-inspected', decision: 'Retain baseline', reason: 'Device positions are more spatially distributed, but the Hamiltonian route field becomes long parallel corridors; dependency depth rises 7→22 and blocker links 79→109.' },
    { level: 19, seed: 163582, evidence: 'static-render-inspected', decision: 'Retain baseline', reason: 'Portal endpoints are separated, but the candidate visibly becomes parallel lanes; dependency depth rises 11→19, sampled maximum forced run rises 4→18, and forced rate rises .07→.26.' },
    { level: 20, seed: 161620, evidence: 'validation-screened', decision: 'No candidate accepted', reason: 'The 200-attempt device-only placement search had 24 usable ray slots but zero layouts passed geometry, interaction, stage, and complete-certificate gates. Generated 16×16/50-arrow geometry experiments did not produce a complete valid replacement.' },
    { level: 15, seed: 161615, evidence: 'metrics-only', decision: 'Retain baseline', reason: 'A 1,024-attempt orientation search returned 16 certified orientations; top candidates kept the same depth and blocker count, with only five opening moves and a longest sampled forced run of seven.' },
    { level: 15, seed: 161616, evidence: 'metrics-only', decision: 'Retain baseline', reason: 'A 512-attempt search targeting more initial choices still found five rather than eight; top candidate depth remained 11 and blocker links 67 vs 65.' },
    { level: 15, evidence: 'validation-screened', decision: 'Small-fixture-only experiment', reason: 'Independent-route multi-region packing is deterministic and certified for a 6×6 test fixture (test seed 129); no dense 12×12 campaign candidate was found within the bounded packing attempts (probe seed 160015).'},
  ],
};
output.candidateCount = candidates.length;
output.summaryFingerprint = createHash('sha256').update(JSON.stringify(output)).digest('hex');
writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`);
console.log(JSON.stringify({ outputPath, experiments: summaries.length, completeCandidates: candidates.length, reviewedDecisions: output.reviewedDecisions.length }));

function summarizeCandidate(source, candidate, baselineLevel) {
  const geometry = candidate.geometry;
  const graph = candidate.dependencies;
  const traces = candidate.trajectorySamples ?? candidate.removalSequences ?? [];
  const deviceDefinitions = candidate.devicesDefinition ?? (Array.isArray(candidate.devices) ? candidate.devices : candidate.devices?.devices ?? []);
  const initialLegal = Object.values(graph.perArrow ?? {}).filter(({ blockers }) => blockers.length === 0).length;
  return {
    source, level: candidate.level, seed: candidate.seed, style: candidate.style,
    grid: geometry.board, arrowCount: geometry.arrowCount,
    completeGuarantee: candidate.completeGuarantee,
    geometry: { routeLength: geometry.totalRouteLength, routeLengthBands: geometry.routeLengthBands, turns: geometry.turns.total, interleavedPairs: geometry.interleavedPairs, distinctNeighborsPerArrow: geometry.meanDistinctNeighborsPerArrow, cellCoverage: geometry.cellCoverage, intersectionCoverage: geometry.intersectionCoverage },
    dependencies: { links: graph.edgeCount, depth: graph.dependencyDepth, crossRegionLinks: graph.crossRegionDependencyLinks, components: graph.componentCount, openingMoves: initialLegal },
    sampledPlay: summarizeTraces(traces),
    devices: deviceDefinitions.map(({ id, kind, at, initialCount, partner }) => ({ id, kind, at, initialCount, partner })),
    baselineDelta: baselineLevel ? {
      routeLength: round(geometry.totalRouteLength - baselineLevel.quality.totalRouteLength, 3),
      interleavedPairs: geometry.interleavedPairs - baselineLevel.quality.interleavedPairs,
      distinctNeighborsPerArrow: round(geometry.meanDistinctNeighborsPerArrow - baselineLevel.quality.meanDistinctNeighborsPerArrow, 3),
      blockerLinks: graph.edgeCount - baselineLevel.dependencies.edgeCount,
      depth: graph.dependencyDepth - baselineLevel.dependencies.dependencyDepth,
    } : undefined,
    score: candidate.score,
    warnings: candidate.warnings ?? candidate.qualityWarnings ?? [],
  };
}
function summarizeTraces(traces) {
  if (!traces.length) return { kind: 'not-recorded' };
  return {
    kind: 'deterministic legal-play samples',
    meanChoices: round(traces.reduce((sum, trace) => sum + trace.meanChoices, 0) / traces.length, 3),
    forcedMoveRate: round(traces.reduce((sum, trace) => sum + trace.forcedMoveRate, 0) / traces.length, 4),
    longestForcedRun: Math.max(...traces.map((trace) => trace.longestForcedRun)),
    meanRegionChanges: round(traces.reduce((sum, trace) => sum + trace.regionChanges, 0) / traces.length, 3),
    policies: traces.map(({ policy }) => policy),
  };
}
function countBy(items, keyOf) { const counts = {}; for (const item of items) { const key = keyOf(item); counts[key] = (counts[key] ?? 0) + 1; } return counts; }
function round(value, places = 4) { return Number(value.toFixed(places)); }
