import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';

const number = Number(process.argv[2] ?? 20);
const attempts = Number(process.env.ROUND16A_DEVICE_ATTEMPTS ?? 2000);
const seed = Number(process.argv[3] ?? 161620);
const outputPath = process.argv[4] ?? `docs/round16a-device-layouts-${number}.json`;
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [catalog, engine, quality, rules, geometry] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'), server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'), server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/geometry.ts'),
  ]);
  const baseline = catalog.getCuratedLevel(number);
  if (!baseline?.devices?.length) throw new Error(`Level ${number} has no permanent mechanic devices.`);
  const slots = findRaySlots(baseline.puzzle, rules, geometry);
  const features = baseline.devices.filter(({ kind }) => kind !== 'portal');
  const hasPair = baseline.devices.some(({ kind }) => kind === 'portal');
  const portals = hasPair ? [{ id: 'P', kind: 'portal', partner: 'Q' }, { id: 'Q', kind: 'portal', partner: 'P' }] : [];
  const random = seededRandom(seed);
  const layouts = new Map(); const rejected = { geometry: 0, requiredInteractions: 0, countdownStages: 0, witness: 0, certificate: 0 };
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const chosen = []; const available = shuffle([...slots], random); let failed = false;
    if (hasPair) {
      const pairs = [];
      for (let i = 0; i < available.length; i += 1) for (let j = i + 1; j < available.length; j += 1) {
        if (distance(available[i].at, available[j].at) < Math.max(2, Math.min(baseline.puzzle.width, baseline.puzzle.height) * 0.28)) continue;
        pairs.push([available[i], available[j]]);
      }
      if (!pairs.length) continue;
      const [a, b] = pairs[Math.floor(random() * Math.min(40, pairs.length))];
      chosen.push({ ...portals[0], at: a.at }, { ...portals[1], at: b.at });
    }
    for (const feature of shuffle([...features], random)) {
      const options = available.filter((slot) => chosen.every((device) => distance(slot.at, device.at) >= 1));
      if (!options.length) { failed = true; break; }
      const slot = options[Math.floor(random() * Math.min(24, options.length))];
      chosen.push({ ...feature, at: slot.at });
      available.splice(available.indexOf(slot), 1);
    }
    if (failed || chosen.length !== baseline.devices.length) continue;
    const candidate = { ...baseline, contentVersion: baseline.contentVersion + 1, devices: chosen };
    const lab = quality.asQualityLab(candidate);
    try { engine.validateLab(lab); } catch { rejected.geometry += 1; continue; }
    const soloMoves = baseline.puzzle.arrows.map((arrow) => ({ arrowId: arrow.id, move: engine.simulateLabMove(lab, { remaining: [arrow.id] }, arrow.id, baseline.puzzle.arrows.length) }));
    const portalRoutes = soloMoves.filter(({ move }) => move.kind !== 'blocked' && move.portals.length);
    const entries = new Set(portalRoutes.map(({ move }) => move.portals[0]));
    const directions = new Set(portalRoutes.map(({ arrowId }) => {
      const direction = rules.exitDirection(baseline.puzzle.arrows.find(({ id }) => id === arrowId)); return `${Math.sign(direction.x)},${Math.sign(direction.y)}`;
    }));
    const diagonal = [...directions].some((value) => value.split(',').every((coordinate) => coordinate !== '0'));
    const absorption = soloMoves.filter(({ move }) => move.kind === 'absorbed');
    if (hasPair && (entries.size < 2 || directions.size < (number === 20 ? 2 : 2) || number === 17 && !diagonal)) { rejected.requiredInteractions += 1; continue; }
    if (number >= 19 && (!absorption.some(({ move }) => move.portals.length) || !absorption.some(({ move }) => !move.portals.length))) { rejected.requiredInteractions += 1; continue; }
    const witness = findGreedyWitness(lab, engine, seed + attempt * 17);
    if (!witness) { rejected.witness += 1; continue; }
    let certificate;
    try { certificate = engine.certifyMonotonicMechanics(lab, witness); } catch { rejected.certificate += 1; continue; }
    if (hasPair && new Set(certificate.portalInteractions.map(({ portals: path }) => path[0])).size < 2) { rejected.requiredInteractions += 1; continue; }
    if (number >= 19 && (!certificate.absorptionArrows.some((id) => certificate.witness.find(({ arrowId }) => arrowId === id)?.portals.length)
      || !certificate.absorptionArrows.some((id) => !certificate.witness.find(({ arrowId }) => arrowId === id)?.portals.length))) { rejected.requiredInteractions += 1; continue; }
    if (features.some(({ kind }) => kind === 'countdown') && !hasMeaningfulCountdownStages(lab, certificate.witness.map(({ arrowId }) => arrowId), engine)) { rejected.countdownStages += 1; continue; }
    const deviceMetrics = quality.analyzeDevices(candidate, lab); const dependencies = quality.analyzeDependencies(lab);
    const traces = ['uppermost', 'leftmost', 'seeded-random', 'region-change'].map((policy, index) => quality.sampleRemovalTrace(lab, policy, seed + attempt + index, dependencies.perArrow));
    const warnings = quality.qualityWarnings(quality.routeMetrics(baseline.puzzle), dependencies, deviceMetrics, traces);
    const score = layoutScore(deviceMetrics, certificate, warnings, baseline.puzzle.width, baseline.puzzle.height);
    const key = JSON.stringify(chosen.map(({ id, at, kind }) => [id, kind, at]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))));
    if (!layouts.has(key)) layouts.set(key, { level: number, id: baseline.id, title: baseline.title, seed, attempt, candidate, devices: chosen, deviceMetrics, dependencyMetrics: dependencies, sampledRemoval: traces.map(({ policy, forcedMoveRate, longestForcedRun, meanChoices, regionChanges, newlyLegalRegionsByStep }) => ({ policy, forcedMoveRate, longestForcedRun, meanChoices, regionChanges, distinctNewlyLegalRegions: new Set(newlyLegalRegionsByStep.flat()).size })), qualityWarnings: warnings, score, completeGuarantee: certificate.completeGuarantee, witness: certificate.witness, certificateInteractions: { portalInteractions: certificate.portalInteractions, absorptionArrows: certificate.absorptionArrows } });
  }
  const ranked = [...layouts.values()].sort((a, b) => b.score - a.score || a.attempt - b.attempt).slice(0, 24);
  writeFileSync(outputPath, `${JSON.stringify({ schema: 'round16a-mechanic-layout-search-v1', level: number, seed, attempts, usableRaySlots: slots.length, rejected, completeCandidates: layouts.size, ranking: 'Device relocation is only a mechanic-involvement experiment; route geometry and full puzzle quality require separate approval.', candidates: ranked }, null, 2)}\n`);
  console.log(JSON.stringify({ outputPath, level: number, slots: slots.length, attempts, rejected, completeCandidates: layouts.size, top: ranked.slice(0, 5).map(({ attempt, score, deviceMetrics, qualityWarnings, certificateInteractions }) => ({ attempt, score, devices: deviceMetrics.devices, interactions: deviceMetrics.routeInteractionCounts, certificateInteractions, qualityWarnings })) }));
} finally { await server.close(); }

function findRaySlots(puzzle, rules, geometry) {
  const candidates = new Map();
  for (const arrow of puzzle.arrows) {
    const head = arrow.path.at(-1); const direction = rules.exitDirection(arrow); const magnitude = Math.hypot(direction.x, direction.y);
    const unit = { x: direction.x / magnitude, y: direction.y / magnitude };
    for (let distance = 1; distance <= Math.hypot(puzzle.width, puzzle.height); distance += 1) {
      const point = { x: head.x + unit.x * distance, y: head.y + unit.y * distance };
      if (point.x < 0 || point.y < 0 || point.x > puzzle.width || point.y > puzzle.height) break;
      if (Math.abs(point.x - Math.round(point.x)) > 1e-7 || Math.abs(point.y - Math.round(point.y)) > 1e-7) continue;
      if (puzzle.arrows.some((other) => geometry.pointToPolylineDistance(point, other.path, puzzle.grid.pathOffset) < 0.65)) continue;
      const key = `${point.x},${point.y}`; const slot = candidates.get(key) ?? { at: point, sourceArrows: [] };
      slot.sourceArrows.push(arrow.id); candidates.set(key, slot);
    }
  }
  return [...candidates.values()];
}

function hasMeaningfulCountdownStages(level, witness, engine) {
  for (const blocker of level.devices.filter(({ kind }) => kind === 'countdown')) {
    if (blocker.initialCount >= witness.length) return false;
    const state = { remaining: level.puzzle.arrows.map(({ id }) => id) };
    for (let removed = 0; removed < blocker.initialCount - 1; removed += 1) {
      const id = witness[removed]; const move = engine.simulateLabMove(level, state, id);
      if (move.kind === 'blocked') return false;
      state.remaining = engine.transitionLab(state, id, move).remaining;
    }
    const unlockId = witness[blocker.initialCount - 1];
    const blocked = state.remaining.filter((id) => id !== unlockId && engine.simulateLabMove(level, state, id).blockedBy === blocker.id);
    if (!blocked.length) return false;
    const move = engine.simulateLabMove(level, state, unlockId);
    if (move.kind === 'blocked') return false;
    state.remaining = engine.transitionLab(state, unlockId, move).remaining;
    if (!blocked.some((id) => state.remaining.includes(id) && engine.simulateLabMove(level, state, id).blockedBy !== blocker.id)) return false;
  }
  return true;
}
function findGreedyWitness(level, engine, seed) {
  for (let retry = 0; retry < 4; retry += 1) {
    const random = seededRandom(seed + retry * 7919);
    let state = { remaining: level.puzzle.arrows.map(({ id }) => id) };
    const witness = [];
    while (state.remaining.length) {
      const legal = state.remaining.map((id) => ({ id, move: engine.simulateLabMove(level, state, id) })).filter(({ move }) => move.kind !== 'blocked');
      if (!legal.length) break;
      const selected = legal[Math.floor(random() * legal.length)];
      witness.push(selected.id);
      state = engine.transitionLab(state, selected.id, selected.move);
    }
    if (state.remaining.length === 0) return witness;
  }
  return undefined;
}
function layoutScore(report, certificate, warnings, width, height) {
  const regions = new Set(report.devices.map(({ normalized }) => `${Math.floor(normalized[0] * 3)}:${Math.floor(normalized[1] * 3)}`)).size;
  const interaction = report.routeInteractionCounts;
  const spread = (report.meanSeparation ?? 0) / Math.hypot(width, height);
  const concentrationPenalty = report.collinearDeviceTriples.length * 2 + Number(Math.max(report.maximumRowConcentration, report.maximumColumnConcentration) >= report.count * 0.6) * 2;
  return +(regions * 2 + spread + interaction.uniquePortalArrows * 0.5 + interaction.absorptionRoutes * 0.35 + certificate.portalInteractions.length * 0.5 + certificate.absorptionArrows.length * 0.5 - concentrationPenalty - warnings.filter((warning) => warning.includes('limited-authored-involvement') || warning.includes('collinear-device')).length).toFixed(4);
}
function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function shuffle(values, random) { const items = [...values]; for (let i = items.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; } return items; }
function seededRandom(seed) { let value = seed >>> 0; return () => { value += 0x6d2b79f5; let mixed = value; mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1); mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61); return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296; }; }
