import { createServer } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';

const numbers = (process.argv[2] ?? '15,17,20').split(',').map(Number);
const reportPath = process.argv[3] ?? 'docs/round16a-candidate-report.json';
const forestStyles = [
  { name: 'variable-b', maxRouteMultiplier: 2.8, scaleBias: 0.2 },
  { name: 'variable-c', maxRouteMultiplier: 3.2, scaleBias: 0.35 },
];
const hamiltonianStyles = [
  { name: 'hamiltonian-long-15pct', method: 'hamiltonian', routeScale: { shortFraction: 0.38, longFraction: 0.15, shortMultiplier: 0.5, longMultiplier: 2.8 } },
  { name: 'hamiltonian-long-18pct', method: 'hamiltonian', routeScale: { shortFraction: 0.4, longFraction: 0.18, shortMultiplier: 0.45, longMultiplier: 3 } },
];
const moderateHamiltonianStyles = [
  { name: 'hamiltonian-long-12pct', method: 'hamiltonian', routeScale: { shortFraction: 0.34, longFraction: 0.12, shortMultiplier: 0.55, longMultiplier: 2.8 } },
];
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [catalog, forest, hamiltonian, orientation, quality, engine, rules] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'),
    server.ssrLoadModule('/src/game/authoring/gridForest.ts'),
    server.ssrLoadModule('/src/game/authoring/hamiltonianWeave.ts'),
    server.ssrLoadModule('/src/game/authoring/acyclicOrientation.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/rules.ts'),
  ]);
  const allCandidates = [];
  for (const number of numbers) {
    const baseline = catalog.getCuratedLevel(number);
    if (!baseline?.devices?.length) throw new Error(`Level ${number} is not a mechanic-enabled campaign puzzle.`);
    const reserveCount = baseline.devices.length;
    const targetArrowCount = Number(process.env.ROUND16A_TARGET_ARROWS) || baseline.puzzle.arrows.length;
    const routeCount = targetArrowCount + reserveCount;
    const styles = number === 20 ? hamiltonianStyles : [...forestStyles, ...moderateHamiltonianStyles];
    for (let styleIndex = 0; styleIndex < styles.length; styleIndex += 1) for (let attempt = 0; attempt < (Number(process.env.ROUND16A_CANDIDATE_ATTEMPTS) || 4); attempt += 1) {
      const style = styles[styleIndex];
      const seed = 161600 + number * 100 + styleIndex * 41 + attempt;
      let draft, oriented;
      try {
        if (style.method === 'hamiltonian') {
          const result = hamiltonian.generateHamiltonianWeave(baseline.puzzle.width, baseline.puzzle.height, routeCount, number, seed, 800_000, style.routeScale);
          draft = result?.level;
          oriented = result?.level.arrows;
        } else {
          draft = forest.generateGridForest(baseline.puzzle.width, baseline.puzzle.height, routeCount, seed, style);
          oriented = orientation.orientLargeRoutesForAcyclicDependencies(draft, seed + 9000, 512, 0.6).arrows;
        }
      } catch (error) { allCandidates.push({ level: number, seed, style: style.name, stage: 'geometry', rejected: error.message }); continue; }
      if (!draft || !oriented) { allCandidates.push({ level: number, seed, style: style.name, stage: 'orientation', rejected: style.method === 'hamiltonian' ? 'No Hamiltonian route/cut distribution fit this seed.' : 'No DAG orientation found within 512 sink-peeling attempts.' }); continue; }
      let protectedDiagonalIndex;
      if (number === 17) { const diagonal = diagonalTailVariant(oriented, attempt); oriented = diagonal.arrows; protectedDiagonalIndex = diagonal.index; }
      const diagnostics = { reserveSets: 0, devicePlacements: 0, geometryValid: 0, interactionValid: 0, certified: 0, witnessValid: 0, interactionExamples: [] };
      const reserveSets = chooseReserveSets(oriented, reserveCount, seed ^ 0x51f15e, 12, protectedDiagonalIndex);
      let candidateForGeometry;
      for (const reservedIndexes of reserveSets) {
        diagnostics.reserveSets += 1;
        const reserved = new Set(reservedIndexes);
        const free = new Set(oriented.flatMap((arrow, index) => reserved.has(index) ? arrow.path.map(key) : []));
        const arrows = oriented.filter((_, index) => !reserved.has(index)).map((arrow, index) => ({ id: `r${number}-${String(index + 1).padStart(2, '0')}`, path: arrow.path }));
        const diagonalArrowId = protectedDiagonalIndex === undefined ? undefined : `r${number}-${String(oriented.slice(0, protectedDiagonalIndex).filter((_, index) => !reserved.has(index)).length + 1).padStart(2, '0')}`;
        const placements = findPlacements(baseline, arrows, free, seed + reservedIndexes.reduce((sum, item) => sum + item * 7, 0), 36, diagonalArrowId);
        diagnostics.devicePlacements += placements.length;
        for (const devices of placements) {
          const puzzle = { ...draft, number, arrows };
          const lab = { id: baseline.id, title: baseline.title, group: 'Combined Mechanics', purpose: baseline.mechanicIntroduction ?? baseline.designNote, puzzle, devices };
          try { engine.validateLab(lab); diagnostics.geometryValid += 1; } catch { continue; }
          const routeEffects = arrows.map((arrow) => ({ arrowId: arrow.id, move: engine.simulateLabMove(lab, { remaining: [arrow.id] }, arrow.id, arrows.length) }));
          if (!hasRequiredInteractions(number, baseline, routeEffects, arrows, rules)) {
            if (diagnostics.interactionExamples.length < 3) diagnostics.interactionExamples.push(interactionSummary(routeEffects, arrows, rules));
            continue;
          }
          diagnostics.interactionValid += 1;
          let certificate;
          try { certificate = engine.certifyMonotonicMechanics(lab); } catch { continue; }
          diagnostics.certified += 1;
          if (!hasRequiredWitnessInteractions(number, baseline, certificate, routeEffects, arrows, rules)) continue;
          if (!hasMeaningfulCountdownStages(lab, certificate.witness.map(({ arrowId }) => arrowId), engine)) continue;
          diagnostics.witnessValid += 1;
          const candidate = { ...baseline, contentVersion: baseline.contentVersion + 1, puzzle, devices, mechanicWitness: certificate.witness.map(({ arrowId }) => arrowId) };
          const levelForQuality = { ...candidate, puzzle };
          const qualityLab = quality.asQualityLab(levelForQuality);
          const geometry = quality.routeMetrics(puzzle);
          const dependencies = quality.analyzeDependencies(qualityLab);
          const deviceReport = quality.analyzeDevices(levelForQuality, qualityLab);
          const traces = ['uppermost', 'leftmost', 'seeded-random', 'region-change'].map((policy, index) => quality.sampleRemovalTrace(qualityLab, policy, seed + index, dependencies.perArrow));
          const warnings = quality.qualityWarnings(geometry, dependencies, deviceReport, traces);
          const orderDiversity = quality.removalOrderDiversity(traces);
          const score = screeningScore(geometry, dependencies, deviceReport, traces, orderDiversity);
          const result = { level: number, id: baseline.id, title: baseline.title, seed, style: style.name, reservedRouteIndexes: reservedIndexes, orientationAttempts: style.method === 'hamiltonian' ? 1 : 512, score, dimensions: [puzzle.width, puzzle.height], arrowCount: arrows.length, geometry, dependencies, deviceReport, orderDiversity, trajectorySamples: traces.map(({ policy, forcedMoveRate, longestForcedRun, meanChoices, regionChanges }) => ({ policy, forcedMoveRate, longestForcedRun, meanChoices, regionChanges })), warnings, completeGuarantee: certificate.completeGuarantee, witness: certificate.witness.map(({ arrowId, outcome, portals }) => ({ arrowId, outcome, portals })), puzzle, devices, mechanicWitness: candidate.mechanicWitness, contentVersion: candidate.contentVersion };
          if (!candidateForGeometry || compareScreening(score, candidateForGeometry.score) > 0) candidateForGeometry = result;
        }
      }
      if (candidateForGeometry) allCandidates.push(candidateForGeometry);
      else allCandidates.push({ level: number, seed, style: style.name, stage: 'candidate', diagnostics, rejected: 'No route/device layout passed validation, required interactions, and complete mechanic certification.' });
      process.stderr.write(`level ${number}: ${style.name} seed ${seed} ${candidateForGeometry ? `score=${candidateForGeometry.score.overall}` : 'rejected'}\n`);
    }
  }
  const ranked = allCandidates.filter((candidate) => candidate.completeGuarantee).sort((a, b) => compareScreening(b.score, a.score));
  const output = { schema: 'round16a-candidate-lab-v1', generator: 'scale-biased grid forest + dependency orientation + distributed exit-ray device search', ranking: 'Screening score is comparative diagnostic only; it does not establish visual quality or human difficulty.', candidatesTried: allCandidates.length, validCandidates: ranked.length, candidates: allCandidates, topCandidates: ranked.slice(0, 12) };
  writeFileSync(reportPath, `${JSON.stringify(output, null, 2)}\n`);
  process.stdout.write(`Wrote ${reportPath}: ${ranked.length}/${allCandidates.length} candidates passed complete validation.\n`);
} finally { await server.close(); }

function key(point) { return `${point.x},${point.y}`; }
function diagonalTailVariant(arrows, offset) {
  const eligible = arrows.flatMap((arrow, index) => {
    if (arrow.path.length < 3) return [];
    const [a, , c] = arrow.path.slice(-3);
    if (Math.abs(a.x - c.x) !== 1 || Math.abs(a.y - c.y) !== 1) return [];
    return [index];
  });
  if (!eligible.length) return { arrows, index: undefined };
  const index = eligible[offset % eligible.length]; const target = arrows[index]; const [a, , c] = target.path.slice(-3);
  const replacement = { ...target, path: [...target.path.slice(0, -3), a, c] };
  return { arrows: arrows.map((arrow, candidateIndex) => candidateIndex === index ? replacement : arrow), index };
}
function chooseReserveSets(arrows, take, seed, limit, protectedIndex) {
  let state = seed >>> 0;
  const random = () => { state += 0x6d2b79f5; let v = state; v = Math.imul(v ^ (v >>> 15), v | 1); v ^= v + Math.imul(v ^ (v >>> 7), v | 61); return ((v ^ (v >>> 14)) >>> 0) / 4294967296; };
  const total = choose(arrows.length, take); const output = []; const seen = new Set();
  const add = (set) => { if (protectedIndex !== undefined && set.includes(protectedIndex)) return; const id = set.join(','); if (!seen.has(id)) { seen.add(id); output.push(set); } };
  const dispersedCount = Math.min(take, Math.floor(limit / 2));
  for (let shift = 0; shift < dispersedCount; shift++) {
    const offset = Math.floor(shift * arrows.length / dispersedCount);
    const set = Array.from({ length: take }, (_, index) => Math.floor((offset + index * arrows.length / take) % arrows.length)).sort((a, b) => a - b);
    add(set);
  }
  if (total <= limit) { const walk = (start, value) => { if (value.length === take) { add([...value]); return; } for (let index = start; index <= arrows.length - (take - value.length); index++) walk(index + 1, [...value, index]); }; walk(0, []); return output; }
  for (let index = 0; index < limit && output.length < limit; index++) { const picked = new Set(); while (picked.size < take) picked.add(Math.floor(random() * arrows.length)); const set = [...picked].sort((a, b) => a - b); add(set); }
  return output;
}
function choose(n, k) { let result = 1; for (let index = 1; index <= k; index++) result = result * (n - index + 1) / index; return result; }

function findPlacements(baseline, arrows, free, seed, attempts, diagonalArrowId) {
  const slots = [];
  for (const arrow of arrows) {
    const head = arrow.path.at(-1); const previous = arrow.path.at(-2);
    const dx = Math.sign(head.x - previous.x), dy = Math.sign(head.y - previous.y);
    for (let distance = 1; distance <= Math.max(baseline.puzzle.width, baseline.puzzle.height); distance++) {
      const at = { x: head.x + dx * distance, y: head.y + dy * distance };
      if (at.x < 0 || at.y < 0 || at.x > baseline.puzzle.width || at.y > baseline.puzzle.height) break;
      if (free.has(key(at))) slots.push({ at, source: arrow.id });
    }
  }
  const unique = [...new Map(slots.map((slot) => [`${key(slot.at)}:${slot.source}`, slot])).values()];
  const portals = baseline.devices.filter(({ kind }) => kind === 'portal').length === 2;
  const features = baseline.devices.filter(({ kind }) => kind !== 'portal').map((device, index) => ({ kind: device.kind, id: device.id, initialCount: device.kind === 'countdown' ? device.initialCount : undefined, originalIndex: index }));
  if (portals) features.unshift({ kind: 'portalPair', id: 'P', originalIndex: -1 });
  const minPortalGap = baseline.puzzle.width >= 12 ? Math.min(baseline.puzzle.width, baseline.puzzle.height) * 0.28 : 2.5;
  let state = seed >>> 0;
  const random = () => { state += 0x6d2b79f5; let v = state; v = Math.imul(v ^ (v >>> 15), v | 1); v ^= v + Math.imul(v ^ (v >>> 7), v | 61); return ((v ^ (v >>> 14)) >>> 0) / 4294967296; };
  const results = new Map();
  for (let attempt = 0; attempt < attempts; attempt++) {
    const chosen = [];
    const shuffled = [...features].sort((a, b) => Number(b.kind === 'portalPair') - Number(a.kind === 'portalPair') || random() - 0.5);
    let failed = false;
    for (const feature of shuffled) {
      if (feature.kind === 'portalPair') {
        const pairs = [];
        for (let a = 0; a < unique.length; a++) for (let b = a + 1; b < unique.length; b++) {
          if (diagonalArrowId && unique[a].source !== diagonalArrowId && unique[b].source !== diagonalArrowId) continue;
          const gap = dist(unique[a].at, unique[b].at);
          if (gap >= minPortalGap && canPlace(unique[a], chosen) && canPlace(unique[b], [...chosen, unique[a]])) pairs.push({ first: unique[a], second: unique[b], gap });
        }
        pairs.sort((a, b) => b.gap - a.gap);
        const option = pairs[Math.floor(random() * Math.min(20, pairs.length))];
        if (!option) { failed = true; break; }
        chosen.push({ ...option.first, kind: 'portal', id: 'P', partner: 'Q' }, { ...option.second, kind: 'portal', id: 'Q', partner: 'P' });
      } else {
        const options = unique.filter((slot) => canPlace(slot, chosen));
        if (!options.length) { failed = true; break; }
        options.sort((a, b) => placementScore(b, chosen, baseline.puzzle) - placementScore(a, chosen, baseline.puzzle));
        const slot = options[Math.floor(random() * Math.min(8, options.length))];
        chosen.push({ ...slot, ...feature });
      }
    }
    if (failed || chosen.length !== baseline.devices.length) continue;
    const devices = chosen.map(({ at, id, kind, partner, initialCount }) => ({ at, id, kind, ...(partner ? { partner } : {}), ...(initialCount ? { initialCount } : {}) }));
    const score = deviceSpreadScore(devices, baseline.puzzle);
    const id = JSON.stringify(devices);
    if (!results.has(id)) results.set(id, { devices, score });
  }
  return [...results.values()].sort((a, b) => b.score - a.score).slice(0, 3).map(({ devices }) => devices);
}
function canPlace(slot, chosen) { return chosen.every((device) => dist(slot.at, device.at) >= 1 - 1e-8); }
function placementScore(slot, chosen, puzzle) { if (!chosen.length) return 0; const region = area(slot.at, puzzle); const newRegion = chosen.some((device) => area(device.at, puzzle) === region) ? 0 : 3; return Math.min(...chosen.map((device) => dist(slot.at, device.at))) + newRegion + Math.min(1.5, Math.min(slot.at.x, puzzle.width - slot.at.x, slot.at.y, puzzle.height - slot.at.y) * 0.15); }
function deviceSpreadScore(devices, puzzle) { const points = devices.map(({ at }) => at); const distances = []; for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) distances.push(dist(points[i], points[j])); const regions = new Set(points.map((point) => area(point, puzzle))); const triples = []; for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) for (let k = j + 1; k < points.length; k++) if (Math.abs((points[j].x - points[i].x) * (points[k].y - points[i].y) - (points[j].y - points[i].y) * (points[k].x - points[i].x)) < 1e-8) triples.push(1); return regions.size * 8 + (distances.length ? Math.min(...distances) : 0) + (distances.reduce((a, b) => a + b, 0) / Math.max(1, distances.length)) - triples.length * 4; }
function area(point, puzzle) { return `${Math.min(2, Math.floor(point.x / puzzle.width * 3))}:${Math.min(2, Math.floor(point.y / puzzle.height * 3))}`; }
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function hasRequiredInteractions(number, baseline, routeEffects, arrows, rules) {
  const portalMoves = routeEffects.filter(({ move }) => move.kind !== 'blocked' && move.portals.length);
  const portalEntries = new Set(portalMoves.map(({ move }) => move.portals[0]));
  const portalDirections = new Set(portalMoves.map(({ arrowId }) => { const d = rules.exitDirection(arrows.find(({ id }) => id === arrowId)); return `${Math.sign(d.x)},${Math.sign(d.y)}`; }));
  const diagonal = [...portalDirections].some((d) => d.split(',').every((coordinate) => coordinate !== '0'));
  if (number === 16 && (new Set(portalMoves.map(({ arrowId }) => arrowId)).size < 2 || portalEntries.size < 2 || portalDirections.size < 2)) return false;
  if (number === 17 && (new Set(portalMoves.map(({ arrowId }) => arrowId)).size < 3 || portalEntries.size < 2 || portalDirections.size < 3 || !diagonal)) return false;
  if (number >= 19 && (portalEntries.size < 2 || portalDirections.size < 2)) return false;
  const absorbed = routeEffects.filter(({ move }) => move.kind === 'absorbed');
  if (baseline.devices.some(({ kind }) => kind === 'hole') && !absorbed.length) return false;
  if (number === 13) {
    const byHole = new Map();
    for (const { move } of absorbed) { const at = move.segments.at(-1)?.b; const device = baseline.devices.find((candidate) => candidate.kind === 'hole' && dist(candidate.at, at) < 1e-8); if (device) byHole.set(device.id, (byHole.get(device.id) ?? 0) + 1); }
    if (![...byHole.values()].some((count) => count >= 2)) return false;
  }
  return true;
}
function interactionSummary(routeEffects, arrows, rules) {
  const portal = routeEffects.filter(({ move }) => move.kind !== 'blocked' && move.portals.length);
  const dirs = portal.map(({ arrowId }) => { const d = rules.exitDirection(arrows.find(({ id }) => id === arrowId)); return `${Math.sign(d.x)},${Math.sign(d.y)}`; });
  return { portalCount: portal.length, portalArrows: portal.map(({ arrowId }) => arrowId), entries: portal.map(({ move }) => move.portals[0]), directions: dirs, diagonal: dirs.some((d) => d.split(',').every((v) => v !== '0')), absorbed: routeEffects.filter(({ move }) => move.kind === 'absorbed').map(({ arrowId, move }) => ({ arrowId, portals: move.portals })) };
}
function hasRequiredWitnessInteractions(number, baseline, certificate, routeEffects, arrows, rules) {
  const witnessIds = new Set(certificate.witness.map(({ arrowId }) => arrowId));
  const witnessRoutes = routeEffects.filter(({ arrowId }) => witnessIds.has(arrowId));
  const portalMoves = witnessRoutes.filter(({ move }) => move.kind !== 'blocked' && move.portals.length);
  const entries = new Set(portalMoves.map(({ move }) => move.portals[0]));
  if (baseline.devices.some(({ kind }) => kind === 'portal') && entries.size < 2) return false;
  if (number >= 19) {
    const portalHole = witnessRoutes.some(({ move }) => move.kind === 'absorbed' && move.portals.length > 0);
    const ordinaryHole = witnessRoutes.some(({ move }) => move.kind === 'absorbed' && move.portals.length === 0);
    if (!portalHole || !ordinaryHole) return false;
  }
  if (number === 18 && !witnessRoutes.some(({ move }) => move.kind === 'absorbed')) return false;
  return true;
}
function hasMeaningfulCountdownStages(level, witness, engine) {
  for (const device of level.devices.filter((entry) => entry.kind === 'countdown')) {
    if (device.initialCount <= 0 || device.initialCount >= witness.length) return false;
    let state = { remaining: level.puzzle.arrows.map(({ id }) => id) };
    for (let removed = 0; removed < device.initialCount - 1; removed++) {
      const id = witness[removed], move = engine.simulateLabMove(level, state, id);
      if (move.kind === 'blocked') return false;
      state = engine.transitionLab(state, id, move);
    }
    const unlockId = witness[device.initialCount - 1];
    const blocked = state.remaining.filter((id) => id !== unlockId && engine.simulateLabMove(level, state, id).blockedBy === device.id);
    if (!blocked.length) return false;
    const unlockMove = engine.simulateLabMove(level, state, unlockId);
    if (unlockMove.kind === 'blocked') return false;
    state = engine.transitionLab(state, unlockId, unlockMove);
    if (!blocked.some((id) => state.remaining.includes(id) && engine.simulateLabMove(level, state, id).blockedBy !== device.id)) return false;
  }
  return true;
}
function screeningScore(geometry, dependencies, devices, traces, orderDiversity) {
  const visual = +(Math.min(3, geometry.meanDistinctNeighborsPerArrow) * 2 + geometry.interleavedPairsPerArrow * 2 + geometry.routeLengthBands.long / geometry.arrowCount * 4 + geometry.segmentDirectionUniformity).toFixed(3);
  const logical = +(dependencies.crossRegionDependencyLinks / Math.max(1, geometry.arrowCount) * 4 + dependencies.arrowsWithMultipleBlockers / Math.max(1, geometry.arrowCount) * 2 + dependencies.arrowsUnlockingMultiple / Math.max(1, geometry.arrowCount) * 2 + (1 - Math.min(1, dependencies.dependencyDepthFraction)) * 2).toFixed(3);
  const sequences = +(traces.reduce((sum, trace) => sum + trace.regionChanges / Math.max(1, geometry.arrowCount) + 1 - trace.forcedMoveRate, 0) / traces.length * 4 + orderDiversity * 2).toFixed(3);
  const mechanics = +(devices.count ? new Set(devices.devices.map(({ normalized }) => `${Math.floor(normalized[0] * 3)}:${Math.floor(normalized[1] * 3)}`)).size * 0.7 + devices.routeInteractionCounts.portalRoutes / geometry.arrowCount + devices.routeInteractionCounts.absorptionRoutes / geometry.arrowCount - (devices.collinearDeviceTriples.length ? 1 : 0) : 0).toFixed(3);
  return { visual, logical, sequenceVariety: sequences, mechanicDistribution: mechanics, overall: +(visual + logical + sequences + mechanics).toFixed(3) };
}
function compareScreening(left, right) { return left.overall - right.overall || left.visual - right.visual || left.logical - right.logical; }
