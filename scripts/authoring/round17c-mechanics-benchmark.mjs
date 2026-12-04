import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { createServer } from 'vite';

const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
const summarize = (values) => {
  if (!values.length) return { samples: 0, medianMs: null, p95Ms: null, maxMs: null };
  const sorted = [...values].sort((a, b) => a - b);
  const q = (fraction) => Number(sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)].toFixed(4));
  return { samples: values.length, medianMs: q(.5), p95Ms: q(.95), maxMs: Number(Math.max(...values).toFixed(4)) };
};
const timed = (fn) => { const started = performance.now(); const result = fn(); return { result, elapsed: performance.now() - started }; };

try {
  const [catalog, engine, stateTypes] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
  ]);
  const levels = catalog.CURATED_LEVELS.filter((entry) => entry.devices?.length);
  const output = {
    schema: 'round17c-mechanics-simulator-benchmark-v1',
    environment: { node: process.version, platform: process.platform, arch: process.arch },
    note: 'Desktop Node single-process simulator measurements on frozen Adventure campaign definitions. Replayed move categories have different route lengths and are not controlled same-input before/after comparisons; results do not estimate mobile latency.',
    levels: [],
  };

  for (const level of levels) {
    const witness = level.mechanicWitness;
    if (!Array.isArray(witness) || witness.length !== level.puzzle.arrows.length) throw new Error(`Missing complete frozen witness for Level ${level.number}`);
    const initialization = [];
    for (let i = 0; i < 100; i += 1) initialization.push(timed(() => stateTypes.initialLabState(level)).elapsed);
    let state = stateTypes.initialLabState(level);
    const successful = [], blockedByArrow = [], blockedByCountdown = [], portal = [], absorption = [], countdownTransitions = [], countdownReads = [], snapshots = [];

    for (let rank = 0; rank < witness.length; rank += 1) {
      const id = witness[rank];
      const { result: move, elapsed } = timed(() => engine.simulateLabMove(level, state, id));
      if (move.kind === 'blocked') throw new Error(`Frozen witness blocked at level ${level.number}, ${id}`);
      successful.push(elapsed);
      if (move.portals.length) portal.push(elapsed);
      if (move.kind === 'absorbed') absorption.push(elapsed);
      for (let repeat = 0; repeat < 2; repeat += 1) {
        const sample = timed(() => engine.simulateLabMove(level, state, id));
        successful.push(sample.elapsed);
        if (sample.result.portals.length) portal.push(sample.elapsed);
        if (sample.result.kind === 'absorbed') absorption.push(sample.elapsed);
      }
      const transition = timed(() => engine.transitionLab(state, id, move));
      state = transition.result;
      if (level.devices.some(({ kind }) => kind === 'countdown')) countdownTransitions.push(transition.elapsed);
      for (const device of level.devices.filter(({ kind }) => kind === 'countdown')) {
        const counter = timed(() => stateTypes.countdownValue(level, state, device));
        countdownReads.push(counter.elapsed);
      }
      if ([0, Math.floor(witness.length / 2), Math.floor(witness.length * .75)].includes(rank)) snapshots.push({ rank, state: { remaining: [...state.remaining] } });
    }
    if (state.remaining.length) throw new Error(`Incomplete simulator replay at level ${level.number}`);

    for (const snapshot of snapshots) for (const id of snapshot.state.remaining) {
      const { result, elapsed } = timed(() => engine.simulateLabMove(level, snapshot.state, id));
      if (result.kind !== 'blocked') continue;
      if (result.collision?.kind === 'arrow') blockedByArrow.push(elapsed);
      if (result.collision?.kind === 'countdown') blockedByCountdown.push(elapsed);
    }

    output.levels.push({
      number: level.number, title: level.title, grid: [level.puzzle.width, level.puzzle.height], arrows: level.puzzle.arrows.length,
      initializationMs: summarize(initialization), successfulWitnessMoveMs: summarize(successful),
      blockedByArrowMs: summarize(blockedByArrow), blockedByCountdownMs: summarize(blockedByCountdown),
      portalTraversalMs: summarize(portal), blackHoleAbsorptionMs: summarize(absorption),
      countdownTransitionMs: summarize(countdownTransitions), countdownValueReadMs: summarize(countdownReads), witnessReplayMoves: witness.length,
    });
    process.stderr.write(`benchmarked mechanic campaign level ${level.number}/${level.title}\n`);
  }
  writeFileSync('docs/round17c-mechanics-performance.json', `${JSON.stringify(output, null, 2)}\n`);
  process.stdout.write(`Wrote docs/round17c-mechanics-performance.json (${levels.length} levels)\n`);
} finally { await server.close(); }
