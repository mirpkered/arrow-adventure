import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';

const option = (name, fallback) => {
  const prefix = `--${name}=`;
  const found = process.argv.find((value) => value.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
};
const width = Number(option('grid-width', '18'));
const height = Number(option('grid-height', '18'));
const arrowCount = Number(option('arrows', '62'));
const firstSeed = Number(option('seed', '14010'));
const attempts = Number(option('attempts', '12'));
const output = option('out', '');
if (![width, height, arrowCount, firstSeed, attempts].every(Number.isInteger) || attempts < 1) {
  throw new Error('Expected integer --grid-width, --grid-height, --arrows, --seed and --attempts options.');
}

const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [forest, hamiltonian, orientation, audit, rules, density] = await Promise.all([
    server.ssrLoadModule('/src/game/authoring/gridForest.ts'),
    server.ssrLoadModule('/src/game/authoring/hamiltonianWeave.ts'),
    server.ssrLoadModule('/src/game/authoring/acyclicOrientation.ts'),
    server.ssrLoadModule('/src/game/stateAudit.ts'),
    server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/density.ts'),
  ]);
  const accepted = [];
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const seed = firstSeed + attempt * 101;
    const hamiltonianResult = option('method', 'forest') === 'hamiltonian'
      ? hamiltonian.generateHamiltonianWeave(width, height, arrowCount, Number(option('level', '10')), seed, Number(option('path-search-nodes', '500000')))
      : undefined;
    if (option('method', 'forest') === 'hamiltonian' && !hamiltonianResult) {
      process.stderr.write(`candidate seed ${seed}: no full Hamiltonian route or valid cut partition\n`);
      continue;
    }
    const draft = hamiltonianResult?.level ?? forest.generateGridForest(width, height, arrowCount, seed);
    process.stderr.write(`candidate seed ${seed}: generated ${draft.arrows.length} routes${hamiltonianResult ? ` after ${hamiltonianResult.pathSearchNodes} path-search nodes and ${hamiltonianResult.routeCuts.length} cuts` : '; orienting and validating'}\n`);
    const orientationResult = hamiltonianResult ? { arrows: draft.arrows, visitedStates: hamiltonianResult.pathSearchNodes }
      : option('orientation', 'greedy') === 'exact'
        ? orientation.orientRoutesForAcyclicDependenciesMemoized(draft, seed + 9000, Number(option('search-states', '100000')))
        : orientation.orientLargeRoutesForAcyclicDependencies(draft, seed + 9000, 512);
    const arrows = orientationResult.arrows;
    if (!hamiltonianResult) process.stderr.write(`candidate seed ${seed}: orientation ${arrows ? 'found' : 'not found'} after ${orientationResult.visitedStates ?? orientationResult.attempts} search units\n`);
    if (!arrows) continue;
    const levelNumber = Number(option('level', '10'));
    const puzzle = { ...draft, number: levelNumber, arrows };
    try { rules.validateLevel(puzzle); } catch { continue; }
    const graph = audit.auditBlockerGraph(puzzle);
    if (!graph.completeGuarantee) continue;
    const metrics = rules.analyzeLevel(puzzle);
    const spacing = density.measureNeighborSpacing(puzzle);
    const composition = density.measureComposition(puzzle, 1.01);
    const lengths = arrows.map(({ path }) => path.slice(1).reduce((sum, point, index) => sum + Math.hypot(point.x - path[index].x, point.y - path[index].y), 0)).sort((a, b) => a - b);
    const quantile = (p) => lengths[Math.floor((lengths.length - 1) * p)];
    const result = {
      seed, grid: `${width}x${height}`, arrowCount,
      totalRouteUnits: lengths.reduce((sum, value) => sum + value, 0),
      routeLengthBands: { short: lengths.filter((value) => value <= 4).length, medium: lengths.filter((value) => value > 4 && value <= 14).length, long: lengths.filter((value) => value > 14).length },
      routeLengthRange: [lengths[0], lengths.at(-1)], routeLengthQuartiles: [quantile(0.25), quantile(0.5), quantile(0.75)],
      occupiedIntersections: new Set(arrows.flatMap(({ path }) => path.map(({ x, y }) => `${x},${y}`))).size,
      interleavedPairs: metrics.interleavedPairs, closeSegmentContacts: metrics.closeSegmentContacts,
      blockerEdges: metrics.blockingDependencies, dependencyDepth: metrics.dependencyDepth,
      initiallyRemovable: graph.initialLegalMoves.length, initialLegalArrowIds: graph.initialLegalMoves,
      minimumPathSpacing: spacing.minimum, medianPathSpacing: spacing.median, p10PathSpacing: spacing.p10,
      adjacentPathRatio: composition.adjacentGridPathRatio, parallelCorridorUnits: composition.parallelCorridorLength,
      exits: composition.exitDirections,
      fingerprintInput: JSON.stringify(puzzle),
    };
    accepted.push({ puzzle, result });
    process.stdout.write(`${JSON.stringify({ ...result, fingerprintInput: undefined })}\n`);
  }
  accepted.sort((left, right) => score(right.result) - score(left.result));
  if (output) {
    if (!accepted.length) throw new Error('No DAG candidate passed geometry validation in the requested seed range.');
    const { puzzle, result } = accepted[0];
    writeFileSync(output, `${JSON.stringify({ puzzle, authoringSeed: result.seed, metrics: { ...result, fingerprintInput: undefined } }, null, 2)}\n`);
    process.stdout.write(`SELECTED ${output} seed=${result.seed}\n`);
  }
  if (!accepted.length) process.exitCode = 2;
} finally {
  await server.close();
}

function score(metrics) {
  const variety = metrics.routeLengthRange[1] - metrics.routeLengthRange[0];
  const openingRatio = metrics.initiallyRemovable / metrics.arrowCount;
  return metrics.interleavedPairs + metrics.blockerEdges * 0.15 + metrics.dependencyDepth * 1.5
    + variety * 2 + metrics.routeLengthQuartiles[2] - Math.abs(openingRatio - 0.35) * 25;
}
