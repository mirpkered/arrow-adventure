import { createServer } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const directory = 'docs/round17c-candidates/combined';
const candidateFiles = [18, 19, 20].map((number) => `${directory}/level-${number}.json`);
const entries = candidateFiles.map((path) => JSON.parse(readFileSync(path, 'utf8')));
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [engine, types] = await Promise.all([
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
  ]);
  const verified = [];
  for (const entry of entries) {
    const level = entry.level;
    engine.validateLab(level);
    const proposed = entry.proof.witness.map(({ arrowId }) => arrowId);
    const certificate = engine.certifyMonotonicMechanics(level, proposed);
    if (!certificate.completeGuarantee || certificate.witness.length !== level.puzzle.arrows.length) throw new Error(`${level.id}: missing complete monotonic certificate`);

    let state = types.initialLabState(level);
    const replay = [];
    for (const arrowId of proposed) {
      const move = engine.simulateLabMove(level, state, arrowId);
      if (move.kind === 'blocked') throw new Error(`${level.id}: witness arrow ${arrowId} blocked by ${move.blockedBy}`);
      const next = engine.transitionLab(state, arrowId, move);
      replay.push({ arrowId, outcome: move.kind, portals: move.portals, successfulRemovalsAfter: level.puzzle.arrows.length - next.remaining.length });
      state = next;
    }
    if (state.remaining.length) throw new Error(`${level.id}: witness replay left arrows remaining`);

    const countdownStageEvidence = level.devices.filter((device) => device.kind === 'countdown').map((device) => {
      const firstBlockByArrow = new Map();
      for (let removed = 0; removed < Math.min(device.initialCount, replay.length); removed++) {
        const cleared = replay.slice(0, removed).map(({ arrowId }) => arrowId);
        const stateAtStage = { remaining: level.puzzle.arrows.map(({ id }) => id).filter((id) => !cleared.includes(id)) };
        for (const arrowId of stateAtStage.remaining) {
          const move = engine.simulateLabMove(level, stateAtStage, arrowId);
          if (move.kind === 'blocked' && move.blockedBy === device.id && !firstBlockByArrow.has(arrowId)) firstBlockByArrow.set(arrowId, removed);
        }
      }
      const stage = Math.min(device.initialCount, replay.length);
      const clearedAtUnlock = replay.slice(0, stage).map(({ arrowId }) => arrowId);
      const stateAtUnlock = { remaining: level.puzzle.arrows.map(({ id }) => id).filter((id) => !clearedAtUnlock.includes(id)) };
      const originallyBlockedNowLegal = [...firstBlockByArrow.keys()].filter((id) => stateAtUnlock.remaining.includes(id) && engine.simulateLabMove(level, stateAtUnlock, id).kind !== 'blocked');
      return { id: device.id, initialCount: device.initialCount, removalCountWhenExpired: stage, expired: stage === device.initialCount, firstBlockedAtSuccessfulRemoval: Object.fromEntries(firstBlockByArrow), originallyBlockedNowLegal };
    });
    const portalAbsorptions = replay.filter((step) => step.outcome === 'absorbed' && step.portals.length);
    const movementSummary = {
      arrowCount: level.puzzle.arrows.length,
      initialLegalMoves: certificate.initialLegalMoves,
      replayedMoves: replay.length,
      ordinaryExits: replay.filter(({ outcome }) => outcome === 'exit').length,
      absorptions: replay.filter(({ outcome }) => outcome === 'absorbed').length,
      portalUses: replay.filter(({ portals }) => portals.length).length,
      portalAbsorptions,
      countdownStageEvidence,
    };
    const fingerprint = createHash('sha256').update(JSON.stringify({ id: level.id, number: level.number, puzzle: level.puzzle, devices: level.devices })).digest('hex');
    if (fingerprint !== entry.fingerprint) throw new Error(`${level.id}: fingerprint mismatch`);
    entry.proof = certificate;
    entry.replayEvidence = replay;
    entry.mechanicEvidence = movementSummary;
    entry.catalogGate.pass = Boolean(entry.catalogGate.pass);
    entry.verifiedFingerprint = fingerprint;
    writeFileSync(candidateFiles.find((path) => Number(path.match(/level-(\d+)/)[1]) === level.puzzle.number), `${JSON.stringify(entry, null, 2)}\n`);
    verified.push({ id: level.id, fingerprint, proofMethod: 'complete-monotonic-mechanics-certificate', completeGuarantee: certificate.completeGuarantee, catalogGate: entry.catalogGate, ...movementSummary });
  }
  writeFileSync(`${directory}/verified-candidate-report.json`, `${JSON.stringify({ schema: 'round17c-combined-verified-candidates-v1', proofNote: 'Each complete witness was independently replayed through simulateLabMove and transitionLab. The monotonic certificate proves completion from every reachable state under its documented assumptions.', candidates: verified }, null, 2)}\n`);
  writeFileSync(`${directory}/combined-summary.json`, `${JSON.stringify({ schema: 'round17c-combined-candidate-summary-v1', candidates: entries.map(({ level, source, selectedHole, validatedHoleAlternatives, proof, metrics, fingerprint, catalogGate, mechanicEvidence, refinement, relocatedFromUltimateKnot, note }) => ({
    id: level.id, title: level.title, number: level.puzzle.number, dimensions: [level.puzzle.width, level.puzzle.height], arrowCount: level.puzzle.arrows.length,
    source, selectedHole, validatedHoleAlternatives, deviceCount: level.devices.length, devices: level.devices, fingerprint,
    proofMethod: 'complete-monotonic-mechanics-certificate', completeGuarantee: proof.completeGuarantee,
    initialLegalMoves: proof.initialLegalMoves, witnessLength: proof.witness.length, absorptionArrows: proof.absorptionArrows,
    portalInteractionCount: proof.portalInteractions.length, portalAbsorptions: mechanicEvidence.portalAbsorptions,
    countdownStages: mechanicEvidence.countdownStageEvidence, catalogGate, metrics,
    refinement: refinement ? { family: refinement.family, addedArrow: refinement.addedArrow, neighborArrowIds: refinement.neighborArrowIds, gain: refinement.gain, fullCampaignCatalogGate: refinement.fullCampaignCatalogGate } : undefined,
    relocatedFromUltimateKnot: relocatedFromUltimateKnot ? true : undefined, note,
  })) }, null, 2)}\n`);
  console.log(JSON.stringify(verified.map(({ id, fingerprint, proofMethod, completeGuarantee, catalogGate, arrowCount, initialLegalMoves, replayedMoves, ordinaryExits, absorptions, portalUses, portalAbsorptions, countdownStageEvidence }) => ({ id, fingerprint, proofMethod, completeGuarantee, catalogGate, arrowCount, initialChoices: initialLegalMoves.length, replayedMoves, ordinaryExits, absorptions, portalUses, portalAbsorptions, countdownStageEvidence })), null, 2));
} finally { await server.close(); }
