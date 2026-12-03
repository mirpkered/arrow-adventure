import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';

const number = Number(process.argv[2] ?? 15);
const seed = Number(process.argv[3] ?? 160015);
const outputPath = process.argv[4] ?? `docs/round16a-multiregion-${number}.json`;
const proposalsPerRoute = Number(process.env.ROUND16A_WALK_PROPOSALS ?? 120);
const packRestarts = Number(process.env.ROUND16A_WALK_RESTARTS ?? 5);
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [catalog, generator, quality, audit, rules] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'), server.ssrLoadModule('/src/game/authoring/multiRegionWeave.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'), server.ssrLoadModule('/src/game/stateAudit.ts'),
    server.ssrLoadModule('/src/game/rules.ts'),
  ]);
  const baseline = catalog.getCuratedLevel(number);
  if (!baseline) throw new Error(`Unknown campaign level ${number}`);
  const lengths = routeLengths(number, baseline.puzzle.arrows.length);
  const result = generator.generateMultiRegionWeave(baseline.puzzle.width, baseline.puzzle.height, number, seed, {
    routeLengths: lengths, openingMoveCount: Math.max(3, Math.round(lengths.length * 0.16)),
    proposalsPerRoute, packRestarts, spreadOpeningMoves: true,
  });
  if (!result) throw new Error(`No valid route pack found for Level ${number}, seed ${seed}, ${proposalsPerRoute} proposals × ${packRestarts} restarts`);
  const puzzle = { ...result.level, grid: baseline.puzzle.grid };
  rules.validateLevel(puzzle);
  const certificate = audit.auditBlockerGraph(puzzle);
  const candidate = { ...baseline, contentVersion: baseline.contentVersion + 1, puzzle, devices: [], mechanicWitness: undefined };
  const lab = quality.asQualityLab(candidate);
  const geometry = quality.routeMetrics(puzzle); const dependencies = quality.analyzeDependencies(lab); const devices = quality.analyzeDevices(candidate, lab);
  const traces = ['uppermost', 'leftmost', 'nearest', 'exit-sweep', 'seeded-random', 'unlock-most', 'region-change'].map((policy, index) => quality.sampleRemovalTrace(lab, policy, seed + index, dependencies.perArrow));
  const report = {
    schema: 'round16a-multiregion-candidate-v1', generator: 'independent boundary-directed randomized route packing with witness-preserving additions',
    seed, level: number, title: baseline.title, dimensions: [puzzle.width, puzzle.height], arrowCount: puzzle.arrows.length,
    candidateProposals: result.candidateProposals, plannedOpeningMoves: result.openingMoves, plannedWitness: result.witness,
    geometry, dependencies, devices, qualityWarnings: quality.qualityWarnings(geometry, dependencies, devices, traces),
    removalSequences: traces, solvability: { method: 'static-blocker-DAG-certificate', complete: certificate.completeGuarantee, openingMoves: certificate.initialLegalMoves, witnessLength: certificate.removalSequence.length, dependencyLinks: certificate.blockingDependencies, depth: certificate.dependencyDepth },
    puzzle,
  };
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify({ outputPath, candidateProposals: result.candidateProposals, arrowCount: puzzle.arrows.length, routeBands: geometry.routeLengthBands, interleavedPairs: geometry.interleavedPairs, uniqueNeighbors: geometry.meanDistinctNeighborsPerArrow, dependencyLinks: dependencies.edgeCount, depth: dependencies.dependencyDepth, openingMoves: certificate.initialLegalMoves, warnings: report.qualityWarnings, certificate: certificate.completeGuarantee }));
} finally { await server.close(); }

function routeLengths(number, arrowCount) {
  if (number === 15 && arrowCount === 30) return [...Array(6).fill(2), ...Array(10).fill(4), ...Array(10).fill(5), ...Array(4).fill(8)];
  if (number === 17 && arrowCount === 30) return [...Array(6).fill(2), ...Array(9).fill(4), ...Array(10).fill(5), ...Array(5).fill(8)];
  if (number === 20 && arrowCount === 70) return [...Array(20).fill(2), ...Array(26).fill(4), ...Array(18).fill(6), ...Array(6).fill(8)];
  throw new Error(`No hand-reviewed route-length profile configured for Level ${number}/${arrowCount}.`);
}
