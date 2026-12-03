import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { createServer } from 'vite';

const server = await createServer({
  configFile: './vite.config.ts',
  server: { middlewareMode: true },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: 'custom',
  logLevel: 'silent',
});

const quantile = (values, fraction) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(fraction * sorted.length) - 1)];
};
const summarize = (values) => ({
  samples: values.length,
  medianMs: Number(quantile(values, 0.5).toFixed(3)),
  p95Ms: Number(quantile(values, 0.95).toFixed(3)),
  maxMs: Number(Math.max(0, ...values).toFixed(3)),
});

try {
  const [catalog, engine, stateAudit, stateTypes] = await Promise.all([
    server.ssrLoadModule('/src/game/designLab/catalog.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/stateAudit.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
  ]);
  const levels = catalog.DESIGN_LEVELS;
  const output = {
    schema: 'round16b-design-lab-benchmark-v1',
    environment: { node: process.version, platform: process.platform, arch: process.arch },
    note: 'Single-process desktop Node measurements. These are authoring/runtime microbenchmarks, not physical iPhone measurements.',
    levels: [],
  };

  for (const level of levels) {
    const geometryStart = performance.now();
    engine.validateLab(level);
    const geometryValidationMs = performance.now() - geometryStart;

    const proofStart = performance.now();
    let proof;
    let witness;
    let proofMethod;
    if (level.puzzle.arrows.length <= 15) {
      proof = engine.assertLabSolvable(level);
      witness = proof.witness.map((step) => step.split(':', 1)[0]);
      proofMethod = 'exact-reachable-state-enumeration';
    } else if (level.devices.length === 0) {
      proof = stateAudit.auditBlockerGraph(level.puzzle);
      witness = proof.removalSequence;
      proofMethod = 'static-blocker-dag';
    } else {
      proof = engine.certifyMonotonicMechanics(level);
      witness = proof.witness.map(({ arrowId }) => arrowId);
      proofMethod = 'monotonic-mechanics-certificate';
    }
    const completeValidationMs = performance.now() - proofStart;

    const initialization = [];
    for (let i = 0; i < 100; i += 1) {
      const started = performance.now();
      const state = stateTypes.initialLabState(level);
      if (state.remaining.length !== level.puzzle.arrows.length) throw new Error(`Bad initial state for ${level.id}`);
      initialization.push(performance.now() - started);
    }

    const sampledMoveMs = [];
    const blockedMoveMs = [];
    const portalMoveMs = [];
    const absorptionMoveMs = [];
    const stateTransitionMs = [];
    const countdownTransitionMs = [];
    const choiceCounts = [];
    const sampleAt = new Set([0, Math.floor(witness.length * 0.25), Math.floor(witness.length * 0.5), Math.floor(witness.length * 0.75), Math.max(0, witness.length - 1)]);
    let state = stateTypes.initialLabState(level);
    for (let rank = 0; rank < witness.length; rank += 1) {
      if (sampleAt.has(rank)) {
        let legal = 0;
        for (const id of state.remaining) {
          const outcome = engine.simulateLabMove(level, state, id);
          if (outcome.kind !== 'blocked') legal += 1;
          for (let repeat = 0; repeat < 3; repeat += 1) {
            const started = performance.now();
            const move = engine.simulateLabMove(level, state, id);
            const elapsed = performance.now() - started;
            sampledMoveMs.push(elapsed);
            if (move.kind === 'blocked') blockedMoveMs.push(elapsed);
            else {
              if (move.portals.length) portalMoveMs.push(elapsed);
              if (move.kind === 'absorbed') absorptionMoveMs.push(elapsed);
            }
          }
        }
        choiceCounts.push(legal);
      }

      const id = witness[rank];
      const move = engine.simulateLabMove(level, state, id);
      if (move.kind === 'blocked') throw new Error(`Witness blocked for ${level.id}/${id}`);
      for (let repeat = 0; repeat < 3; repeat += 1) {
        const started = performance.now();
        const repeatedMove = engine.simulateLabMove(level, state, id);
        const elapsed = performance.now() - started;
        sampledMoveMs.push(elapsed);
        if (repeatedMove.portals.length) portalMoveMs.push(elapsed);
        if (repeatedMove.kind === 'absorbed') absorptionMoveMs.push(elapsed);
      }
      const transitionStart = performance.now();
      const nextState = engine.transitionLab(state, id, move);
      const transitionElapsed = performance.now() - transitionStart;
      stateTransitionMs.push(transitionElapsed);
      const countdowns = level.devices.filter(({ kind }) => kind === 'countdown');
      if (countdowns.length) {
        const countdownStart = performance.now();
        for (const device of countdowns) stateTypes.countdownValue(level, nextState, device);
        countdownTransitionMs.push(performance.now() - countdownStart);
      }
      state = nextState;
    }

    if (state.remaining.length) throw new Error(`Incomplete benchmark witness for ${level.id}`);
    output.levels.push({
      id: level.id,
      grid: `${level.puzzle.width}x${level.puzzle.height}`,
      arrows: level.puzzle.arrows.length,
      devices: level.devices.length,
      validationMethod: proofMethod,
      geometryValidationMs: Number(geometryValidationMs.toFixed(2)),
      completeValidationAndWitnessMs: Number(completeValidationMs.toFixed(2)),
      initialization100: summarize(initialization),
      deterministicMoveSamples: summarize(sampledMoveMs),
      blockedMoveSamples: summarize(blockedMoveMs),
      portalTraversalSamples: summarize(portalMoveMs),
      absorptionSamples: summarize(absorptionMoveMs),
      stateTransitionSamples: summarize(stateTransitionMs),
      countdownTransitionSamples: summarize(countdownTransitionMs),
      sampledLegalChoiceCounts: choiceCounts,
    });
  }

  const reportPath = 'docs/round16b-performance.json';
  writeFileSync(reportPath, `${JSON.stringify(output, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
} finally {
  await server.close();
}
