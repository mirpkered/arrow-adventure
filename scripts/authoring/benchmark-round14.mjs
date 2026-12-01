import { createServer } from 'vite';

const server = await createServer({
  configFile: './vite.config.ts',
  server: { middlewareMode: true },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: 'custom',
  logLevel: 'silent',
});

try {
  const [{ CURATED_LEVELS }, rules, { auditBlockerGraph }] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'),
    server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/stateAudit.ts'),
  ]);
  const report = [];
  for (const entry of CURATED_LEVELS.filter(({ number }) => number >= 8)) {
    const { puzzle } = entry;
    const memoryBefore = process.memoryUsage().heapUsed;
    const validateStart = performance.now();
    rules.validateLevel(puzzle);
    const geometryMs = performance.now() - validateStart;

    const graphStart = performance.now();
    const graph = auditBlockerGraph(puzzle);
    const certificateAndReplayMs = performance.now() - graphStart;

    const moving = puzzle.arrows.find(({ id }) => graph.initialLegalMoves.includes(id));
    const moveStart = performance.now();
    const move = rules.simulateMove(moving, puzzle.arrows.filter(({ id }) => id !== moving.id), puzzle.width, puzzle.height, puzzle.grid);
    const moveMs = performance.now() - moveStart;
    const allPairs = puzzle.arrows.length * (puzzle.arrows.length - 1);
    let broadPhasePairs = 0;
    for (const arrow of puzzle.arrows) for (const other of puzzle.arrows) {
      if (arrow.id !== other.id && rules.movementMayCollideWithArrow(arrow, other, puzzle.width, puzzle.height, puzzle.grid)) broadPhasePairs += 1;
    }
    if (!graph.completeGuarantee || !move.ok) throw new Error(`${entry.id} did not retain its graph certificate or initial legal move`);
    report.push({
      level: entry.number,
      grid: `${puzzle.width}×${puzzle.height}`,
      arrows: puzzle.arrows.length,
      geometryValidationMs: Number(geometryMs.toFixed(2)),
      coldGraphCertificateAndReplayMs: Number(certificateAndReplayMs.toFixed(2)),
      initialMoveCheckMs: Number(moveMs.toFixed(2)),
      broadPhasePairs: `${broadPhasePairs}/${allPairs}`,
      dependencyEdges: graph.blockerEdges,
      completeGuarantee: graph.completeGuarantee,
      heapDeltaMiB: Number(((process.memoryUsage().heapUsed - memoryBefore) / 1024 / 1024).toFixed(2)),
    });
  }
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
} finally {
  await server.close();
}
