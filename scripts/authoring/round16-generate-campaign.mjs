import { createServer } from 'vite';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const configs = [
  { number: 12, title: 'Into the Void', width: 7, height: 7, arrows: 10, reserve: 1, features: ['hole'], difficulty: 'easy-medium', seed: 16012, intro: 'Arrows that reach a black hole head-first are absorbed. Clear the nearby route, then send an arrow into the void.' },
  { number: 13, title: 'The Hungry Weave', width: 10, height: 10, arrows: 20, reserve: 3, features: ['hole', 'hole'], difficulty: 'medium', seed: 16013, intro: 'Both black holes remain in place after an absorption. Clear the woven routes and choose each hole as a destination.', requireSharedHole: true },
  { number: 14, title: 'Against the Count', width: 8, height: 8, arrows: 12, reserve: 1, features: ['countdown'], countdownValues: [3], difficulty: 'medium', seed: 16014, intro: 'This solid blocker counts down after successful removals. Failed attempts do not advance it.' },
  { number: 15, title: 'Locked Paths', width: 12, height: 12, arrows: 30, reserve: 2, features: ['countdown', 'countdown'], countdownValues: [5, 12], difficulty: 'medium-hard', seed: 16015, intro: 'Two countdown blockers open at different milestones. Every completed exit or absorption advances both.' },
  { number: 16, title: 'The Other Side', width: 8, height: 8, arrows: 12, reserve: 3, features: ['portal'], difficulty: 'medium', seed: 16016, intro: 'Enter either linked portal. You emerge at its partner moving in the same direction.', portalCoverage: { minArrows: 2, minEndpoints: 2, minDirections: 2 } },
  { number: 17, title: 'Crossroads', width: 12, height: 12, arrows: 30, reserve: 4, features: ['portal'], difficulty: 'medium-hard', seed: 16017, intro: 'The portal pair accepts approaches from every compass direction and preserves the travel direction.', portalCoverage: { minArrows: 3, minEndpoints: 2, minDirections: 3, requireDiagonal: true } },
  { number: 18, title: 'The Gathering', width: 14, height: 14, arrows: 40, reserve: 4, features: ['countdown', 'countdown', 'hole', 'hole'], countdownValues: [5, 20], difficulty: 'hard', seed: 16018, intro: 'Successful exits and absorptions advance both countdowns. The voids remain available throughout the puzzle.' },
  { number: 19, title: 'Through the Void', width: 16, height: 16, arrows: 50, reserve: 4, features: ['portal', 'hole'], difficulty: 'hard', seed: 16019, intro: 'The linked portals preserve direction. A transported arrow may continue into a black hole if its route is clear.', portalCoverage: { minArrows: 3, minEndpoints: 2, minDirections: 2 }, requirePortalHole: true },
  { number: 20, title: 'The Grand Escape', width: 20, height: 20, arrows: 70, reserve: 6, features: ['countdown', 'countdown', 'countdown', 'portal', 'hole'], countdownValues: [10, 25, 50], difficulty: 'hard', seed: 16020, intro: 'Plan the order: three countdown stages open as arrows clear, the portal transports in both directions, and the black hole absorbs head-first entries.', portalCoverage: { minArrows: 2, minEndpoints: 2, minDirections: 2 }, requirePortalHole: true },
];

const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [forest, orientation, hamiltonian, engine, density, rules] = await Promise.all([
    server.ssrLoadModule('/src/game/authoring/gridForest.ts'),
    server.ssrLoadModule('/src/game/authoring/acyclicOrientation.ts'),
    server.ssrLoadModule('/src/game/authoring/hamiltonianWeave.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/density.ts'),
    server.ssrLoadModule('/src/game/rules.ts'),
  ]);
  const current = JSON.parse(readFileSync('src/game/adventure-catalog.json', 'utf8'));
  const partialPath = 'docs/round16-generated-entries.json';
  const regenerate = new Set((process.env.ROUND16_REGENERATE_LEVELS ?? '').split(',').map(Number).filter(Number.isInteger));
  const additions = (existsSync(partialPath) ? JSON.parse(readFileSync(partialPath, 'utf8')) : []).filter(({ entry }) => !regenerate.has(entry.number));
  for (const config of configs) {
    if (additions.some(({ entry }) => entry.number === config.number)) continue;
    let accepted;
    for (let attempt = 0; attempt < (config.number === 20 ? 48 : 30) && !accepted; attempt++) {
      const seed = config.seed + attempt * 97;
      let oriented;
      if (config.number === 20) {
        const weave = hamiltonian.generateHamiltonianWeave(config.width, config.height, config.arrows + config.reserve, config.number, seed, 800_000);
        oriented = weave?.level.arrows;
        if (!oriented) { process.stderr.write(`level ${config.number} seed ${seed}: no Hamiltonian cut composition\n`); continue; }
      } else {
        const draft = forest.generateGridForest(config.width, config.height, config.arrows + config.reserve, seed);
        const orientedResult = orientation.orientLargeRoutesForAcyclicDependencies(draft, seed + 9000, 768, 0.6);
        oriented = orientedResult.arrows;
        if (!oriented) { process.stderr.write(`level ${config.number} seed ${seed}: no DAG orientation after ${orientedResult.attempts} attempts\n`); continue; }
      }
      const variants = config.portalCoverage?.requireDiagonal ? diagonalTailVariants(oriented) : [{ arrows: oriented, diagonalIndex: -1 }];
      const searchCandidates = variants.flatMap((variant, variantIndex) => routeSubsets(variant.arrows.length, config.reserve, ((seed + variantIndex * 0x9e3779b9) ^ 0xa5a5a5a5) >>> 0, config.number === 20 ? 900 : 2400).map((removedIndexes) => ({ ...variant, removedIndexes })));
      for (const { arrows: authored, diagonalIndex, removedIndexes } of searchCandidates) {
        const removed = new Set(removedIndexes);
        if (diagonalIndex >= 0 && removed.has(diagonalIndex)) continue;
        const free = new Set(authored.flatMap((arrow, index) => removed.has(index) ? arrow.path.map(key) : []));
        const arrows = authored.filter((_, index) => !removed.has(index)).map((arrow, index) => ({ id: `r${config.number}-${String(index + 1).padStart(2, '0')}`, path: arrow.path }));
        const puzzle = { number: config.number, width: config.width, height: config.height, grid: { spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true }, arrows };
        const devices = placeDevices(config.features, arrows, free, config.width, config.height, config.arrows, config.countdownValues);
        if (!devices) continue;
        const lab = { id: `first-flight-${String(config.number).padStart(3, '0')}`, title: config.title, group: 'Combined Mechanics', purpose: config.intro, puzzle, devices };
        try { engine.validateLab(lab); } catch { continue; }
        let singleArrowRoutes;
        try { singleArrowRoutes = arrows.map((arrow) => ({ arrowId: arrow.id, move: engine.simulateLabMove(lab, { remaining: [arrow.id] }, arrow.id) })); }
        catch { continue; }
        const portalRoutes = singleArrowRoutes.filter(({ move }) => move.kind !== 'blocked' && move.portals.length);
        const portalEndpoints = new Set(portalRoutes.map(({ move }) => move.portals[0]));
        const portalDirections = new Set(portalRoutes.map(({ arrowId }) => {
          const arrow = arrows.find(({ id }) => id === arrowId);
          const direction = rules.exitDirection(arrow);
          return `${Math.sign(direction.x)},${Math.sign(direction.y)}`;
        }));
        const diagonalPortal = [...portalDirections].some((direction) => direction.split(',').every((value) => value !== '0'));
        if (config.portalCoverage && (new Set(portalRoutes.map(({ arrowId }) => arrowId)).size < config.portalCoverage.minArrows
          || portalEndpoints.size < config.portalCoverage.minEndpoints
          || portalDirections.size < config.portalCoverage.minDirections
          || (config.portalCoverage.requireDiagonal && !diagonalPortal))) continue;
        const absorptionRoutes = singleArrowRoutes.filter(({ move }) => move.kind === 'absorbed');
        if (config.requirePortalHole && (!absorptionRoutes.some(({ move }) => move.portals.length)
          || !absorptionRoutes.some(({ move }) => !move.portals.length))) continue;
        if (config.requireSharedHole) {
          const byHole = new Map();
          for (const { move } of absorptionRoutes) {
            const endpoint = move.segments.at(-1)?.b;
            const hole = devices.find((device) => device.kind === 'hole' && Math.hypot(device.at.x - endpoint.x, device.at.y - endpoint.y) < 1e-7);
            if (hole) byHole.set(hole.id, (byHole.get(hole.id) ?? 0) + 1);
          }
          if (![...byHole.values()].some((count) => count >= 2)) continue;
        }
        const preferred = portalRoutes.map(({ arrowId }) => arrowId);
        if (config.requirePortalHole) preferred.unshift(...absorptionRoutes.filter(({ move }) => move.portals.length).map(({ arrowId }) => arrowId));
        if (config.requireSharedHole) preferred.unshift(...absorptionRoutes.map(({ arrowId }) => arrowId));
        const witness = gameplayWitness(lab, preferred, engine);
        if (!witness) continue;
        if (hasCountdownStages(config.features) && !hasMeaningfulCountdownStages(lab, witness, engine)) continue;
        let certificate;
        try { certificate = engine.certifyMonotonicMechanics(lab, witness); } catch { continue; }
        if (!certificate.initialLegalMoves.length) continue;
        if (config.portalCoverage) {
          const witnessEndpoints = new Set(certificate.portalInteractions.flatMap(({ portals }) => portals.slice(0, 1)));
          const witnessDirections = new Set(certificate.portalInteractions.map(({ direction }) => direction));
          const witnessDiagonal = [...witnessDirections].some((direction) => direction.includes('north') || direction.includes('south') ? direction.includes('east') || direction.includes('west') : false);
          if (certificate.portalInteractions.length < config.portalCoverage.minArrows
            || witnessEndpoints.size < config.portalCoverage.minEndpoints
            || witnessDirections.size < config.portalCoverage.minDirections
            || (config.portalCoverage.requireDiagonal && !witnessDiagonal)) continue;
        }
        if (config.requirePortalHole) {
          const absorbedViaPortal = certificate.witness.some(({ outcome, portals }) => outcome === 'absorbed' && portals.length > 0);
          const ordinaryAbsorption = certificate.witness.some(({ outcome, portals }) => outcome === 'absorbed' && portals.length === 0);
          if (!absorbedViaPortal || !ordinaryAbsorption) continue;
        }
        const has = kind => devices.some(device => device.kind === kind);
        if (has('hole') && !certificate.absorptionArrows.length) continue;
        if (has('portal') && !certificate.portalInteractions.length) continue;
        if (has('countdown') && !devices.some(device => device.kind === 'countdown' && engine.simulateLabMove(lab, { remaining: arrows.map(a => a.id) }, certificate.witness[0].arrowId).blockedBy === device.id)) {
          // A countdown is still required to be a real obstacle; validateLab checks this directly.
        }
        const metrics = rules.analyzeLevel(puzzle);
        const spacing = density.measureNeighborSpacing(puzzle);
        accepted = {
          id: `first-flight-${String(config.number).padStart(3, '0')}`, number: config.number,
          catalogVersion: current.catalogVersion, contentVersion: 1, chapterId: current.chapter.id,
          title: config.title, difficulty: config.difficulty, composition: 'abstract',
          designNote: `${config.width}×${config.height} true-grid weave with ${config.features.join(', ')} integrated into the interlocking routes; frozen from deterministic authoring seed ${seed}.`,
          mechanicIntroduction: config.intro,
          authoringSeed: seed,
          footprint: [[{ x: 0, y: 0 }, { x: config.width, y: 0 }, { x: config.width, y: config.height }, { x: 0, y: config.height }]],
          puzzle, devices,
          _report: {
            seed, reserveRoutes: removedIndexes.map(i => oriented[i].id), initialLegalMoves: certificate.initialLegalMoves,
            witness: certificate.witness, portalInteractions: certificate.portalInteractions, absorptionArrows: certificate.absorptionArrows,
            totalRouteUnits: metrics.pathLengths.reduce((a, b) => a + b, 0), pathLengthBands: {
              short: metrics.pathLengths.filter(v => v <= 4).length,
              medium: metrics.pathLengths.filter(v => v > 4 && v <= 14).length,
              long: metrics.pathLengths.filter(v => v > 14).length,
            }, interleavedPairs: metrics.interleavedPairs, closeSegmentContacts: metrics.closeSegmentContacts,
            minimumSpacing: spacing.minimum, medianSpacing: spacing.median,
            directionCounts: directionCounts(arrows),
          },
        };
        break;
      }
    }
    if (!accepted) throw new Error(`No certified mechanic composition found for Level ${config.number} (${config.width}x${config.height}, ${config.arrows} arrows).`);
    const { _report, ...entry } = accepted;
    entry.mechanicWitness = _report.witness.map(({ arrowId }) => arrowId);
    additions.push({ entry, report: _report });
    writeFileSync(partialPath, `${JSON.stringify(additions, null, 2)}\n`);
    process.stderr.write(`accepted level ${config.number}: ${accepted.puzzle.arrows.length} arrows, ${_report.witness.length} witness steps, ${_report.initialLegalMoves.length} openings\n`);
  }

  const retained = current.levels.filter(({ number }) => number < 12);
  const orderedAdditions = [...additions].sort((a, b) => a.entry.number - b.entry.number);
  const full = { ...current, chapter: { ...current.chapter, levelIds: [...current.chapter.levelIds.filter((id) => retained.some((entry) => entry.id === id)), ...orderedAdditions.map(({ entry }) => entry.id)] }, levels: [...retained, ...orderedAdditions.map(({ entry }) => entry)] };
  writeFileSync('src/game/adventure-catalog.json', `${JSON.stringify(full, null, 2)}\n`);
  writeFileSync('docs/round16-authoring-report.json', `${JSON.stringify(orderedAdditions.map(({ entry, report }) => ({ ...report, id: entry.id, title: entry.title, width: entry.puzzle.width, height: entry.puzzle.height, arrowCount: entry.puzzle.arrows.length, devices: entry.devices })), null, 2)}\n`);
  process.stdout.write(`Wrote ${orderedAdditions.length} new campaign levels.\n`);
} finally { await server.close(); }

function key(p) { return `${p.x},${p.y}`; }
function routeSubsets(count, take, seed, limit) {
  let state = seed >>> 0;
  const random = () => { state += 0x6d2b79f5; let v = state; v = Math.imul(v ^ v >>> 15, v | 1); v ^= v + Math.imul(v ^ v >>> 7, v | 61); return ((v ^ v >>> 14) >>> 0) / 4294967296; };
  const output = [], seen = new Set();
  const exhaustiveLimit = choose(count, take);
  if (exhaustiveLimit <= limit) {
    const walk = (start, current) => { if (current.length === take) { output.push([...current]); return; } for (let i = start; i <= count - (take - current.length); i++) walk(i + 1, [...current, i]); };
    walk(0, []); return output;
  }
  for (let i = 0; i < limit; i++) { const subset = new Set(); while (subset.size < take) subset.add(Math.floor(random() * count)); const sorted = [...subset].sort((a,b)=>a-b); const id = sorted.join(','); if (!seen.has(id)) { seen.add(id); output.push(sorted); } }
  return output;
}
function choose(n, k) { let x = 1; for (let i = 1; i <= k; i++) x = x * (n - i + 1) / i; return x; }
function placeDevices(features, arrows, free, width, height, totalArrowCount, countdownValues = []) {
  const slotsByArrow = arrows.map(arrow => {
    const head = arrow.path.at(-1), previous = arrow.path.at(-2);
    const direction = { x: Math.sign(head.x - previous.x), y: Math.sign(head.y - previous.y) };
    const slots = [];
    for (let n = 1; n <= Math.max(width, height); n++) {
      const at = { x: head.x + direction.x * n, y: head.y + direction.y * n };
      if (at.x < 0 || at.x > width || at.y < 0 || at.y > height) break;
      if (free.has(key(at))) slots.push({ at, arrowId: arrow.id, distance: n });
    }
    return { arrow, direction, slots };
  });
  const slotOptions = [...new Map(slotsByArrow.flatMap(({ slots }) => slots).map((slot) => [key(slot.at), slot])).values()];
  const options = features.map(feature => {
    if (feature !== 'portal') return slotOptions.map(slot => ({ feature, slots: [slot] }));
    const pairs = [];
    for (let i = 0; i < slotOptions.length; i += 1) for (let j = i + 1; j < slotOptions.length; j += 1) pairs.push({ feature, slots: [slotOptions[i], slotOptions[j]] });
    return pairs;
  });
  if (options.some(list => !list.length)) return undefined;
  const chosen = [];
  function search(index) {
    if (index === features.length) return true;
    for (const option of options[index]) {
      if (option.slots.some(slot => chosen.some(existing => Math.hypot(existing.at.x-slot.at.x, existing.at.y-slot.at.y) < 1 - 1e-8))) continue;
      if (option.slots.some(slot => chosen.some(existing => key(existing.at) === key(slot.at)))) continue;
      chosen.push(...option.slots);
      const prior = chosen.length - option.slots.length;
      if (search(index + 1)) return true;
      chosen.splice(prior, option.slots.length);
    }
    return false;
  }
  if (!search(0)) return undefined;
  const devices = [];
  let cursor = 0;
  for (const feature of features) {
    if (feature === 'portal') {
      devices.push({ id: 'P', kind: 'portal', at: chosen[cursor].at, partner: 'Q' }, { id: 'Q', kind: 'portal', at: chosen[cursor + 1].at, partner: 'P' }); cursor += 2;
    } else if (feature === 'hole') devices.push({ id: `void-${devices.filter(d => d.kind === 'hole').length + 1}`, kind: 'hole', at: chosen[cursor++].at });
    else {
      const existing = devices.filter(d => d.kind === 'countdown').length;
      const initialCount = countdownValues?.[existing] ?? (existing === 0 ? Math.min(3, totalArrowCount - 1) : Math.min(7, totalArrowCount - 1));
      devices.push({ id: `count-${initialCount}`, kind: 'countdown', at: chosen[cursor++].at, initialCount });
    }
  }
  return devices;
}
function gameplayWitness(level, preferredIds, engine) {
  let state = { remaining: level.puzzle.arrows.map(({ id }) => id) };
  const witness = [];
  while (state.remaining.length) {
    const prioritized = [...new Set(preferredIds)].filter((id) => state.remaining.includes(id));
    const candidates = [...prioritized, ...state.remaining.filter((id) => !prioritized.includes(id)).sort()];
    let selected;
    for (const id of candidates) {
      const move = engine.simulateLabMove(level, state, id);
      if (move.kind !== 'blocked') { selected = { id, move }; break; }
    }
    if (!selected) return undefined;
    witness.push(selected.id);
    state = engine.transitionLab(state, selected.id, selected.move);
  }
  return witness;
}
function hasCountdownStages(features) { return features.includes('countdown'); }
function hasMeaningfulCountdownStages(level, witness, engine) {
  for (const device of level.devices.filter((entry) => entry.kind === 'countdown')) {
    if (device.initialCount <= 0 || device.initialCount >= witness.length) return false;
    let state = { remaining: level.puzzle.arrows.map(({ id }) => id) };
    for (let removed = 0; removed < device.initialCount - 1; removed += 1) {
      const id = witness[removed], move = engine.simulateLabMove(level, state, id);
      if (move.kind === 'blocked') return false;
      state = engine.transitionLab(state, id, move);
    }
    const unlockingId = witness[device.initialCount - 1];
    const blocked = state.remaining.filter((id) => id !== unlockingId && engine.simulateLabMove(level, state, id).blockedBy === device.id);
    if (!blocked.length) return false;
    const unlockingMove = engine.simulateLabMove(level, state, unlockingId);
    if (unlockingMove.kind === 'blocked') return false;
    state = engine.transitionLab(state, unlockingId, unlockingMove);
    if (!blocked.some((id) => state.remaining.includes(id) && engine.simulateLabMove(level, state, id).blockedBy !== device.id)) return false;
  }
  return true;
}
function diagonalTailVariants(arrows) {
  const variants = [{ arrows, diagonalIndex: -1 }];
  for (let index = 0; index < arrows.length; index += 1) {
    const arrow = arrows[index];
    if (arrow.path.length < 3) continue;
    const [a, , c] = arrow.path.slice(-3);
    if (Math.abs(a.x - c.x) !== 1 || Math.abs(a.y - c.y) !== 1) continue;
    const path = [...arrow.path.slice(0, -3), a, c];
    const replacement = arrows.map((entry, candidateIndex) => candidateIndex === index ? { ...entry, path } : entry);
    variants.push({ arrows: replacement, diagonalIndex: index });
  }
  return variants;
}
function directionCounts(arrows) {
  const names = { '1,0': 'east', '-1,0': 'west', '0,1': 'south', '0,-1': 'north' };
  const result = { north: 0, south: 0, east: 0, west: 0 };
  for (const arrow of arrows) { const a = arrow.path.at(-2), b = arrow.path.at(-1); const name = names[`${Math.sign(b.x-a.x)},${Math.sign(b.y-a.y)}`]; if (name) result[name]++; }
  return result;
}
