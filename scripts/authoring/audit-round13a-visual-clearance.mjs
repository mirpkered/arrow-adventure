import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const catalog = JSON.parse(readFileSync('./src/game/adventure-catalog.json', 'utf8'));
const server = await createServer({
  configFile: './vite.config.ts',
  server: { middlewareMode: true },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: 'custom',
  logLevel: 'silent',
});

try {
  const [{ auditArrowVisualClearance, analyzeLevel, MIN_VISUAL_HEAD_TAIL_CLEARANCE }, { auditBlockerGraph }] = await Promise.all([
    server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/stateAudit.ts'),
  ]);
  const findings = [];
  for (const entry of catalog.levels) for (const arrow of entry.puzzle.arrows) {
    const audit = auditArrowVisualClearance(arrow, entry.puzzle.width, entry.puzzle.height, entry.puzzle.grid);
    findings.push({ level: entry.number, levelId: entry.id, arrowId: arrow.id, ...audit,
      visualRisk: audit.minimumHeadTailSurfaceClearance < MIN_VISUAL_HEAD_TAIL_CLEARANCE });
  }
  const report = {
    method: 'requestAnimationFrame movement geometry sampled at the gameplay collision interval',
    thresholdCells: MIN_VISUAL_HEAD_TAIL_CLEARANCE,
    arrowsAudited: findings.length,
    visualRiskCount: findings.filter(({ visualRisk }) => visualRisk).length,
    headInitiallyTowardTailCount: findings.filter(({ headInitiallyPointsTowardOriginalTail }) => headInitiallyPointsTowardOriginalTail).length,
    findings: findings.filter(({ visualRisk, headInitiallyPointsTowardOriginalTail }) => visualRisk || headInitiallyPointsTowardOriginalTail),
    minimumGapPerLevel: catalog.levels.map((entry) => {
      const levelFindings = findings.filter((item) => item.levelId === entry.id);
      const metrics = analyzeLevel(entry.puzzle);
      const graph = auditBlockerGraph(entry.puzzle);
      return { number: entry.number, id: entry.id,
        minimumHeadTailSurfaceGap: Math.min(...levelFindings.map(({ minimumHeadTailSurfaceClearance }) => minimumHeadTailSurfaceClearance)),
        routeUnits: metrics.pathLengths.reduce((sum, length) => sum + length, 0), interleavedPairs: metrics.interleavedPairs,
        blockerEdges: graph.blockerEdges, dependencyDepth: metrics.dependencyDepth, initialLegalMoves: graph.initialLegalMoves,
        completeGraphCertificate: graph.completeGuarantee, removalSequenceLength: graph.removalSequence.length,
        dependencyCycles: graph.dependencyCycles };
    }),
  };
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
} finally {
  await server.close();
}
