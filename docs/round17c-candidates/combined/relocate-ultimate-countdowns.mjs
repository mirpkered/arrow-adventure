import { createServer } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const path = 'docs/round17c-candidates/combined/level-20.json';
const record = JSON.parse(readFileSync(path, 'utf8'));
const original = record.level;
const fixedDevices = original.devices.filter((device) => device.kind !== 'countdown');
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [engine, geometry, catalog, quality] = await Promise.all([
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/geometry.ts'),
    server.ssrLoadModule('/src/game/catalog.ts'),
    server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts'),
  ]);
  const occupiedDevice = (at) => fixedDevices.some(({ at: p }) => Math.hypot(at.x-p.x, at.y-p.y) < 2.2);
  const state = { remaining: original.puzzle.arrows.map(({ id }) => id) };
  const candidates = [];
  for (let y = 1; y < original.puzzle.height; y++) for (let x = 1; x < original.puzzle.width; x++) {
    const at = { x, y };
    if (occupiedDevice(at) || original.puzzle.arrows.some(({ path }) => geometry.pointToPolylineDistance(at, path, 0) < .65)) continue;
    const probe = { ...original, devices: [...fixedDevices, { id: 'countdown-probe', kind: 'countdown', at, initialCount: 5 }] };
    const blocked = original.puzzle.arrows.filter(({ id }) => {
      const move = engine.simulateLabMove(probe, state, id, 0);
      return move.kind === 'blocked' && move.blockedBy === 'countdown-probe';
    }).map(({ id }) => id);
    if (blocked.length) candidates.push({ at, blocked });
  }
  const quadrant = (at) => `${Number(at.x >= original.puzzle.width / 2)}:${Number(at.y >= original.puzzle.height / 2)}`;
  const pairs = [];
  for (let i = 0; i < candidates.length; i++) for (let j = i + 1; j < candidates.length; j++) {
    const a = candidates[i], b = candidates[j], distance = Math.hypot(a.at.x-b.at.x, a.at.y-b.at.y);
    if (distance < 5 || quadrant(a.at) === quadrant(b.at)) continue;
    if (!a.blocked.some((id) => !b.blocked.includes(id)) || !b.blocked.some((id) => !a.blocked.includes(id))) continue;
    pairs.push({ a, b, score: Math.min(distance, 12) + a.blocked.length + b.blocked.length + Number(a.at.x !== b.at.x && a.at.y !== b.at.y) * 3 });
  }
  pairs.sort((a, b) => b.score - a.score);
  let accepted;
  let certificatesTried = 0;
  for (const pair of pairs.slice(0, 120)) {
    const level = { ...original, devices: [...fixedDevices,
      { id: 'countdown-1', kind: 'countdown', at: pair.a.at, initialCount: 5 },
      { id: 'countdown-2', kind: 'countdown', at: pair.b.at, initialCount: 15 },
    ] };
    try {
      engine.validateLab(level);
      const proof = engine.certifyMonotonicMechanics(level);
      certificatesTried++;
      const witness = proof.witness.map(({ arrowId }) => arrowId);
      const stages = level.devices.filter((device) => device.kind === 'countdown').map((device) => {
        const blockedBeforeExpiry = new Map();
        for (let removed = 0; removed < device.initialCount; removed++) {
          const cleared = new Set(witness.slice(0, removed));
          const stageState = { remaining: level.puzzle.arrows.map(({ id }) => id).filter((id) => !cleared.has(id)) };
          for (const arrowId of stageState.remaining) {
            const move = engine.simulateLabMove(level, stageState, arrowId);
            if (move.kind === 'blocked' && move.blockedBy === device.id) blockedBeforeExpiry.set(arrowId, removed);
          }
        }
        const cleared = new Set(witness.slice(0, device.initialCount));
        const afterState = { remaining: level.puzzle.arrows.map(({ id }) => id).filter((id) => !cleared.has(id)) };
        const newlyLegal = [...blockedBeforeExpiry.keys()].filter((id) => afterState.remaining.includes(id) && engine.simulateLabMove(level, afterState, id).kind !== 'blocked');
        return { id: device.id, at: device.at, initialCount: device.initialCount, blockersDuringActiveStage: Object.fromEntries(blockedBeforeExpiry), newlyLegalAfterExpiry: newlyLegal };
      });
      if (stages.some((stage) => !Object.keys(stage.blockersDuringActiveStage).length || !stage.newlyLegalAfterExpiry.length)) continue;
      accepted = { level, proof, stages };
      break;
    } catch { /* unsafe device pair; keep the bounded search moving */ }
  }
  if (!accepted) throw new Error(`No meaningful pair found among ${Math.min(120, pairs.length)} ranked placements (${certificatesTried} full proofs tried; ${candidates.length} individual sites).`);
  const current = catalog.CURATED_LEVELS.find((entry) => entry.number === 20);
  const width = accepted.level.puzzle.width, height = accepted.level.puzzle.height;
  const campaignEntry = { ...current, contentVersion: current.contentVersion + 1,
    designNote: 'Round 17C candidate: physically approved Ultimate Knot route composition with two verified distributed countdown blockers; candidate remains isolated pending review.',
    footprint: [[{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }]],
    puzzle: accepted.level.puzzle, devices: accepted.level.devices, mechanicWitness: accepted.proof.witness.map(({ arrowId }) => arrowId) };
  catalog.validateCuratedLevels(catalog.CURATED_LEVELS.map((entry) => entry.number === 20 ? campaignEntry : entry));
  const fingerprint = createHash('sha256').update(JSON.stringify({ id: accepted.level.id, number: 20, puzzle: accepted.level.puzzle, devices: accepted.level.devices })).digest('hex');
  const metrics = quality.analyzeSpaceFirstComposition(accepted.level.puzzle, accepted.level.devices);
  const portalAbsorptions = accepted.proof.witness.filter((step) => step.outcome === 'absorbed' && step.portals.length);
  record.level = accepted.level;
  record.proof = accepted.proof;
  record.fingerprint = fingerprint;
  record.verifiedFingerprint = fingerprint;
  record.metrics = metrics;
  record.mechanicEvidence = { countdownStageEvidence: accepted.stages, portalAbsorptions, initialChoices: accepted.proof.initialLegalMoves.length };
  record.catalogGate = { pass: true, candidateContentVersion: campaignEntry.contentVersion };
  record.relocatedFromUltimateKnot = { devices: accepted.stages, candidates: candidates.length, rankedPairs: pairs.length, certificatesTried };
  writeFileSync(path, `${JSON.stringify(record, null, 2)}\n`);
  writeFileSync('docs/round17c-candidates/combined/combined-summary.json', `${JSON.stringify({ schema: 'round17c-combined-candidate-summary-v1', candidates: [18, 19, 20].map((number) => JSON.parse(readFileSync(`docs/round17c-candidates/combined/level-${number}.json`, 'utf8'))).map(({ level, source, selectedHole, validatedHoleAlternatives, proof, metrics, fingerprint, portalAbsorptions, catalogGate, note, mechanicEvidence }) => ({ id: level.id, title: level.title, number: level.puzzle.number, dimensions: [level.puzzle.width, level.puzzle.height], arrowCount: level.puzzle.arrows.length, source, selectedHole, validatedHoleAlternatives, deviceCount: level.devices.length, fingerprint, proofMethod: 'monotonic-mechanics-certificate', completeGuarantee: proof.completeGuarantee, initialLegalMoves: proof.initialLegalMoves, witnessLength: proof.witness.length, absorptionArrows: proof.absorptionArrows, portalInteractionCount: proof.portalInteractions.length, portalAbsorptions: portalAbsorptions ?? mechanicEvidence?.portalAbsorptions ?? [], countdownUnlocks: proof.countdownUnlocks, catalogGate, metrics, note })) }, null, 2)}\n`);
  console.log(JSON.stringify({ sites: candidates.length, rankedPairs: pairs.length, certificatesTried, accepted: { devices: accepted.level.devices, stages: accepted.stages, portalAbsorptions, fingerprint, catalogGate: true, metrics: { routeLength: metrics.totalRouteLength, occupiedIntersections: metrics.occupiedUsableIntersections, usableCoverage: metrics.usableCellCoverage, gaps: metrics.emptyComponentSizes.slice(0, 6) }, proof: { completeGuarantee: accepted.proof.completeGuarantee, initialLegalMoves: accepted.proof.initialLegalMoves.length, witnessLength: accepted.proof.witness.length, portalInteractions: accepted.proof.portalInteractions } } }, null, 2));
} finally { await server.close(); }
