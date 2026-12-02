import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const { CURATED_LEVELS } = await server.ssrLoadModule('/src/game/catalog.ts');
  const { simulateLabMove, transitionLab } = await server.ssrLoadModule('/src/game/mechanicsLab/engine.ts');
  const { initialLabState } = await server.ssrLoadModule('/src/game/mechanicsLab/types.ts');
  const selected = new Set([12, 13, 14, 15, 16, 17, 18, 19, 20]);
  const rows = [];
  for (const entry of CURATED_LEVELS.filter((item) => selected.has(item.number))) {
    const level = { id: entry.id, title: entry.title, group: 'Combined Mechanics', purpose: entry.mechanicIntroduction ?? entry.designNote, puzzle: entry.puzzle, devices: entry.devices ?? [] };
    let state = initialLabState(level);
    const witness = entry.mechanicWitness ?? entry.puzzle.arrows.map((arrow) => arrow.id);
    const sampleCount = Math.min(8, witness.length);
    const sampleIndexes = new Set(Array.from({ length: sampleCount }, (_, i) => Math.round(i * (witness.length - 1) / (sampleCount - 1))));
    const times = [];
    const samples = [];
    for (let i = 0; i < witness.length; i++) {
      const id = witness[i];
      if (sampleIndexes.has(i)) {
        simulateLabMove(level, state, id);
        for (let rep = 0; rep < 5; rep++) {
          const start = performance.now();
          const move = simulateLabMove(level, state, id);
          const elapsed = performance.now() - start;
          times.push(elapsed);
          if (rep === 0) samples.push({ id, kind: move.kind, ms: Number(elapsed.toFixed(3)) });
        }
      }
      const move = simulateLabMove(level, state, id);
      if (move.kind === 'blocked') throw new Error(`Witness blocked at ${entry.id}:${id}`);
      state = transitionLab(state, id, move);
    }
    times.sort((a, b) => a - b);
    rows.push({
      level: entry.number,
      title: entry.title,
      arrows: entry.puzzle.arrows.length,
      sampledCalls: times.length,
      p50Ms: Number(times[Math.floor((times.length - 1) * 0.5)].toFixed(3)),
      p95Ms: Number(times[Math.floor((times.length - 1) * 0.95)].toFixed(3)),
      maxMs: Number(times.at(-1).toFixed(3)),
      samples,
    });
  }
  process.stdout.write(JSON.stringify({
    runtime: process.version,
    scope: 'Local Node simulator timing; eight evenly spaced successful-witness moves per level, five repetitions each; excludes browser rendering, input latency, and device performance.',
    rows,
  }, null, 2) + '\n');
} finally {
  await server.close();
}
