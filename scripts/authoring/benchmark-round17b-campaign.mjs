import { createServer } from 'vite';
import { performance } from 'node:perf_hooks';

const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [catalog, rules, audit, viewport] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'),
    server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/stateAudit.ts'),
    server.ssrLoadModule('/src/app/viewport.ts'),
  ]);
  const output = { schema: 'round17b-campaign-performance-v1', environment: { node: process.version, platform: process.platform, arch: process.arch }, note: 'Desktop Node, cold audit and warmed simulator microbenchmarks. Camera/session data initialization excludes browser DOM painting and is not a physical-device latency estimate.', levels: [] };
  for (const number of [8, 9, 10]) {
    const entry = catalog.getCuratedLevel(number);
    const level = entry.puzzle;
    const validationTimes = [];
    for (let i = 0; i < 2; i += 1) { const t = performance.now(); rules.validateLevel(level); validationTimes.push(performance.now() - t); }
    const proofStart = performance.now();
    const graph = audit.auditBlockerGraph(level);
    const certificateMs = performance.now() - proofStart;
    if (!graph.completeGuarantee || graph.removalSequence.length !== level.arrows.length) throw new Error(`Level ${number} certificate incomplete`);
    const bounds = viewport.arrowCompositionBounds(level.arrows, level.grid.pathOffset);
    const initTimes = [];
    for (let i = 0; i < 500; i += 1) {
      const t = performance.now();
      const remaining = level.arrows.map(({ id }) => id);
      const red = new Set();
      const hearts = 3;
      const camera = new viewport.BoardViewport(level.width, level.height);
      camera.fitToContent(bounds, 390, 844, 0.12);
      if (remaining.length !== level.arrows.length || red.size || hearts !== 3) throw new Error(`Level ${number} initialized incorrectly`);
      initTimes.push(performance.now() - t);
    }
    const stationary = level.arrows;
    const legalId = graph.initialLegalMoves[0];
    const legalArrow = level.arrows.find(({ id }) => id === legalId);
    const blockedArrow = level.arrows.find((arrow) => !graph.initialLegalMoves.includes(arrow.id)
      && !rules.simulateMove(arrow, stationary.filter(({ id }) => id !== arrow.id), level.width, level.height, level.grid).ok);
    if (!legalArrow || !blockedArrow) throw new Error(`Level ${number} is missing a representative legal or blocked move`);
    const successfulTimes = sample(() => rules.simulateMove(legalArrow, stationary.filter(({ id }) => id !== legalArrow.id), level.width, level.height, level.grid), true);
    const blockedTimes = sample(() => rules.simulateMove(blockedArrow, stationary.filter(({ id }) => id !== blockedArrow.id), level.width, level.height, level.grid), false);
    output.levels.push({
      number, title: entry.title, grid: [level.width, level.height], arrows: level.arrows.length,
      geometryValidationMs: summarize(validationTimes), completeBlockerDagCertificateMs: +certificateMs.toFixed(3),
      sessionAndCameraInitializationMs: summarize(initTimes), successfulMoveSimulationMs: successfulTimes,
      blockedMoveSimulationMs: blockedTimes, proofComplete: graph.completeGuarantee,
    });
  }
  console.log(JSON.stringify(output, null, 2));
} finally { await server.close(); }

function sample(run, expectedSuccess) {
  for (let i = 0; i < 50; i += 1) run();
  const values = [];
  for (let i = 0; i < 1000; i += 1) { const start = performance.now(); const result = run(); if (result.ok !== expectedSuccess) throw new Error('Move benchmark returned the wrong result'); values.push(performance.now() - start); }
  return summarize(values);
}
function summarize(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const q = (fraction) => Number(sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)].toFixed(4));
  return { samples: values.length, medianMs: q(.5), p95Ms: q(.95), p99Ms: q(.99), maxMs: Number(Math.max(...values).toFixed(4)) };
}
