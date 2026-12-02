import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [catalog, rules, density, engine, mechanicTypes] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'), server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/density.ts'), server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
  ]);
  const start = performance.now();
  catalog.validateCuratedLevels();
  const results = [];
  for (const entry of catalog.CURATED_LEVELS.filter(({ number }) => number >= 12)) {
    const lab = { id: entry.id, title: entry.title, group: 'Combined Mechanics', purpose: entry.mechanicIntroduction, puzzle: entry.puzzle, devices: entry.devices };
    const method = entry.puzzle.arrows.length <= catalog.MAX_EXACT_MECHANICS_CAMPAIGN_ARROWS ? 'exact-reachable-state-audit' : 'monotonic-mechanics-certificate';
    const audit = method === 'exact-reachable-state-audit'
      ? engine.assertLabSolvable(lab)
      : engine.certifyMonotonicMechanics(lab, entry.mechanicWitness);
    let state = mechanicTypes.initialLabState(lab);
    const frozenGameplayWitness = [];
    for (let index = 0; index < entry.mechanicWitness.length; index += 1) {
      const arrowId = entry.mechanicWitness[index];
      const move = engine.simulateLabMove(lab, state, arrowId);
      if (move.kind === 'blocked') throw new Error(`${entry.id} frozen witness is blocked at ${arrowId}: ${move.blockedBy ?? 'unknown'}`);
      const arrow = entry.puzzle.arrows.find(({ id }) => id === arrowId);
      const direction = directionName(rules.exitDirection(arrow));
      const beforeCounts = lab.devices.filter(({ kind }) => kind === 'countdown').map((device) => ({ id: device.id, value: mechanicTypes.countdownValue(lab, state, device) }));
      const hole = move.kind === 'absorbed' ? lab.devices.find((device) => device.kind === 'hole' && Math.hypot(device.at.x - move.segments.at(-1).b.x, device.at.y - move.segments.at(-1).b.y) < 1e-7) : undefined;
      const next = engine.transitionLab(state, arrowId, move);
      const afterCounts = lab.devices.filter(({ kind }) => kind === 'countdown').map((device) => ({ id: device.id, value: mechanicTypes.countdownValue(lab, next, device) }));
      frozenGameplayWitness.push({ step: index + 1, arrowId, outcome: move.kind, portals: [...move.portals], portalEntry: move.portals[0], direction, absorbedAt: hole?.id, countdownBefore: beforeCounts, countdownAfter: afterCounts });
      state = next;
    }
    if (state.remaining.length) throw new Error(`${entry.id} frozen witness did not remove every arrow`);
    const portalEvents = frozenGameplayWitness.filter(({ portals }) => portals.length > 0);
    const holeUse = new Map();
    for (const event of frozenGameplayWitness.filter(({ outcome, absorbedAt }) => outcome === 'absorbed' && absorbedAt)) {
      if (event.absorbedAt) holeUse.set(event.absorbedAt, [...(holeUse.get(event.absorbedAt) ?? []), event.arrowId]);
    }
    const witness = method === 'exact-reachable-state-audit' ? audit.witness : audit.witness.map(({ arrowId, outcome, portals }) => `${arrowId}: ${outcome}${portals.length ? ` via ${portals.join('→')}` : ''}`);
    const metrics = rules.analyzeLevel(entry.puzzle);
    const spacing = density.measureNeighborSpacing(entry.puzzle);
    const lengths = metrics.pathLengths;
    results.push({
      id: entry.id, title: entry.title, grid: [entry.puzzle.width, entry.puzzle.height], arrowCount: lengths.length,
      devices: entry.devices, method, completeGuarantee: method === 'exact-reachable-state-audit' ? audit.deadlocks.length === 0 && audit.terminalStates === 1 : audit.completeGuarantee,
      exactStates: method === 'exact-reachable-state-audit' ? audit.states : undefined,
      exactTransitions: method === 'exact-reachable-state-audit' ? audit.transitions : undefined,
      initialLegalMoves: method === 'exact-reachable-state-audit' ? audit.initialActions : audit.initialLegalMoves.length,
      initialLegalArrowIds: method === 'exact-reachable-state-audit' ? audit.initialActions : audit.initialLegalMoves,
      witness, portalInteractions: method === 'exact-reachable-state-audit' ? audit.portalWitnesses : audit.portalInteractions,
      absorptionArrows: method === 'exact-reachable-state-audit' ? audit.absorptionWitnesses : audit.absorptionArrows,
      frozenGameplayWitness,
      portalCoverage: { arrows: [...new Set(portalEvents.map(({ arrowId }) => arrowId))], entries: [...new Set(portalEvents.map(({ portalEntry }) => portalEntry))], directions: [...new Set(portalEvents.map(({ direction }) => direction))], diagonalApproaches: portalEvents.filter(({ direction }) => direction.includes('north') || direction.includes('south') ? direction.includes('east') || direction.includes('west') : false).map(({ arrowId, portalEntry, direction }) => ({ arrowId, portalEntry, direction })) },
      absorptionByHole: [...holeUse.entries()].map(([id, arrowIds]) => ({ id, arrowIds })),
      countdownUnlockMilestones: frozenGameplayWitness.flatMap(({ step, countdownBefore, countdownAfter }) => countdownBefore.filter((before) => before.value > 0 && countdownAfter.find((after) => after.id === before.id)?.value === 0).map((before) => ({ id: before.id, afterSuccessfulRemovals: step }))),
      routeUnits: lengths.reduce((a, b) => a + b, 0), pathLengthBands: { short: lengths.filter(v => v <= 4).length, medium: lengths.filter(v => v > 4 && v <= 14).length, long: lengths.filter(v => v > 14).length },
      occupiedIntersections: new Set(entry.puzzle.arrows.flatMap(({ path }) => path.map(({ x, y }) => `${x},${y}`))).size,
      interleavedPairs: metrics.interleavedPairs, closeSegmentContacts: metrics.closeSegmentContacts,
      blockerLinksArrowOnlyBaseline: metrics.blockingDependencies, arrowOnlyDependencyDepth: metrics.dependencyDepth,
      adjacentPathRatio: density.measureComposition(entry.puzzle, 1.01).adjacentGridPathRatio,
      spacing, directionCounts: entry.puzzle.arrows.reduce((counts, arrow) => {
        const d = rules.exitDirection(arrow), key = `${Math.sign(d.x)},${Math.sign(d.y)}`;
        const names = { '0,-1':'north', '0,1':'south', '-1,0':'west', '1,0':'east', '-1,-1':'northwest', '1,-1':'northeast', '-1,1':'southwest', '1,1':'southeast' };
        const name = names[key]; if (name) counts[name] += 1; return counts;
      }, { north:0, south:0, east:0, west:0, northeast:0, northwest:0, southeast:0, southwest:0 }),
      fingerprint: createHash('sha256').update(catalog.catalogContentSignature(entry)).digest('hex'),
    });
  }
  const output = { catalogVersion: catalog.CATALOG_VERSION, catalogCount: catalog.CURATED_LEVELS.length, originalPrefixCount: 11, elapsedMs: Math.round(performance.now() - start), levels: results };
  writeFileSync('docs/round16-validation.json', `${JSON.stringify(output, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
} finally { await server.close(); }

function directionName(direction) {
  const names = { '1,0':'east', '-1,0':'west', '0,-1':'north', '0,1':'south', '1,-1':'northeast', '-1,-1':'northwest', '1,1':'southeast', '-1,1':'southwest' };
  return names[`${Math.sign(direction.x)},${Math.sign(direction.y)}`] ?? 'unknown';
}
