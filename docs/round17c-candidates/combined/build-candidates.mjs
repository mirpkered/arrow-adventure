import { createServer } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const root = process.cwd();
const lab = JSON.parse(readFileSync(`${root}/src/game/designLab/content.json`, 'utf8'));
const get = (id) => lab.find((entry) => entry.id === id);
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [engine, geometry, quality, catalog] = await Promise.all([
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/geometry.ts'),
    server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts'),
    server.ssrLoadModule('/src/game/catalog.ts'),
  ]);
  const design = [];
  const copy = (id, number, title, newId) => {
    const source = get(id);
    const puzzle = { ...source.puzzle, number, arrows: source.puzzle.arrows.map((arrow, index) => ({ ...arrow, id: `c${number}-${String(index + 1).padStart(2, '0')}` })) };
    const oldToNew = new Map(source.puzzle.arrows.map((arrow, index) => [arrow.id, puzzle.arrows[index].id]));
    return { sourceId: id, level: { id: newId, number, title, group: 'Round 17C combined campaign candidate', purpose: 'Frozen offline candidate derived from a physically approved independent-route composition; only campaign identifiers and specified mechanic placements differ.', puzzle, devices: structuredClone(source.devices).map((device) => ({ ...device })) }, oldToNew };
  };
  const isClear = (puzzle, at) => puzzle.arrows.every(({ path }) => geometry.pointToPolylineDistance(at, path, 0) >= .65);

  // Level 18: Preserve Locked Tangle's proven route composition and find a meaningful
  // black-hole position that adds a verified absorption alongside two countdown stages.
  {
    const copied = copy('design-locked-tangle-001', 18, 'The Gathering', 'first-flight-018');
    const base = copied.level;
    const candidates = [];
    for (let y = 1; y < base.puzzle.height; y++) for (let x = 1; x < base.puzzle.width; x++) {
      const at = { x, y };
      if (!isClear(base.puzzle, at)) continue;
      const level = { ...base, devices: [...base.devices, { id: 'black-hole', kind: 'hole', at }] };
      try {
        engine.validateLab(level);
        const proof = engine.certifyMonotonicMechanics(level);
        if (!proof.absorptionArrows.length) continue;
        const occupied = new Set(base.puzzle.arrows.flatMap((arrow) => arrow.path.map(({ x, y }) => `${x}:${y}`)));
        candidates.push({ level, proof, metrics: quality.analyzeSpaceFirstComposition(level.puzzle, level.devices), hole: at, clearRouteCount: proof.absorptionArrows.length, holeDistanceToRoute: Math.min(...base.puzzle.arrows.flatMap((arrow) => arrow.path).map((point) => Math.hypot(point.x-at.x, point.y-at.y))), isolatedStationaryGap: occupied.has(`${x}:${y}`) });
      } catch { /* unsafe or unsolvable device placement */ }
    }
    candidates.sort((a, b) => b.clearRouteCount - a.clearRouteCount || b.metrics.usableCellCoverage - a.metrics.usableCellCoverage || b.holeDistanceToRoute - a.holeDistanceToRoute);
    if (!candidates.length) throw new Error('Level 18: no safe meaningful hole placement');
    const chosen = candidates[0];
    design.push({ level: chosen.level, source: copied.sourceId, selectedHole: chosen.hole, validatedHoleAlternatives: candidates.length, proof: chosen.proof, metrics: chosen.metrics });
  }

  // Level 19: Search valid hole sites on Portal Tangle and retain only layouts
  // with a portal-assisted absorption in the full replayed monotonic witness.
  {
    const copied = copy('design-portal-tangle-001', 19, 'Through the Void', 'first-flight-019');
    const base = copied.level;
    const candidates = [];
    for (let y = 1; y < base.puzzle.height; y++) for (let x = 1; x < base.puzzle.width; x++) {
      const at = { x, y };
      if (!isClear(base.puzzle, at)) continue;
      const level = { ...base, devices: [...base.devices, { id: 'black-hole', kind: 'hole', at }] };
      try {
        engine.validateLab(level);
        const proof = engine.certifyMonotonicMechanics(level);
        const portalAbsorptions = proof.witness.filter((step) => step.outcome === 'absorbed' && step.portals.length);
        const portalUsers = new Set(proof.portalInteractions.map((entry) => entry.arrowId));
        const entries = new Set(proof.portalInteractions.flatMap((entry) => entry.portals));
        const directions = new Set(proof.portalInteractions.map((entry) => entry.direction));
        if (!portalAbsorptions.length || portalUsers.size < 2 || entries.size < 2 || directions.size < 2) continue;
        candidates.push({ level, proof, metrics: quality.analyzeSpaceFirstComposition(level.puzzle, level.devices), hole: at, portalAbsorptions, portalUserCount: portalUsers.size, portalEntryCount: entries.size, directionCount: directions.size });
      } catch { /* unsafe, looping, or incomplete device placement */ }
    }
    candidates.sort((a, b) => b.portalAbsorptions.length - a.portalAbsorptions.length || b.metrics.usableCellCoverage - a.metrics.usableCellCoverage || b.portalUserCount - a.portalUserCount);
    if (!candidates.length) throw new Error('Level 19: no safe portal-assisted absorption placement preserving both portal entries and multiple directions');
    const chosen = candidates[0];
    design.push({ level: chosen.level, source: copied.sourceId, selectedHole: chosen.hole, validatedHoleAlternatives: candidates.length, proof: chosen.proof, metrics: chosen.metrics, portalAbsorptions: chosen.portalAbsorptions });
  }

  // Level 20: Ultimate Knot already provides a physically approved combined
  // route composition. Freeze a campaign copy and independently replay its proof.
  {
    const base = copy('design-ultimate-knot-001', 20, 'The Grand Escape', 'first-flight-020').level;
    const proof = engine.certifyMonotonicMechanics(base);
    const portalAbsorptions = proof.witness.filter((step) => step.outcome === 'absorbed' && step.portals.length);
    if (!proof.completeGuarantee || proof.witness.length !== base.puzzle.arrows.length) throw new Error('Level 20: incomplete combined mechanics certificate');
    design.push({ level: base, source: 'design-ultimate-knot-001', proof, metrics: quality.analyzeSpaceFirstComposition(base.puzzle, base.devices), portalAbsorptions, note: 'This is a recoverable 16×16/22-arrow campaign prototype, not a claim that the target 20×20 campaign composition has been achieved.' });
  }

  // Check that each prototype can pass the permanent catalog's stricter geometry,
  // spatial relationship, identity, and progression gates in place of its level.
  for (const record of design) {
    const current = catalog.CURATED_LEVELS.find((entry) => entry.number === record.level.puzzle.number);
    const width = record.level.puzzle.width, height = record.level.puzzle.height;
    const campaignEntry = {
      ...current,
      contentVersion: current.contentVersion + 1,
      designNote: 'Round 17C isolated combined-mechanic prototype derived from a physically approved independent-route composition; pending campaign integration and physical review.',
      footprint: [[{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }]],
      puzzle: record.level.puzzle,
      devices: record.level.devices,
      mechanicWitness: record.proof.witness.map(({ arrowId }) => arrowId),
    };
    try {
      catalog.validateCuratedLevels(catalog.CURATED_LEVELS.map((entry) => entry.number === current.number ? campaignEntry : entry));
      record.catalogGate = { pass: true, candidateContentVersion: campaignEntry.contentVersion };
    } catch (error) {
      record.catalogGate = { pass: false, reason: String(error), candidateContentVersion: campaignEntry.contentVersion };
    }
  }

  for (const record of design) {
    record.fingerprint = createHash('sha256').update(JSON.stringify({ id: record.level.id, number: record.level.number, puzzle: record.level.puzzle, devices: record.level.devices })).digest('hex');
    const file = `${root}/docs/round17c-candidates/combined/level-${record.level.number}.json`;
    writeFileSync(file, `${JSON.stringify({ schema: 'round17c-combined-campaign-candidate-v1', ...record }, null, 2)}\n`);
  }
  writeFileSync(`${root}/docs/round17c-candidates/combined/combined-summary.json`, `${JSON.stringify({ schema: 'round17c-combined-candidate-summary-v1', candidates: design.map(({ level, source, selectedHole, validatedHoleAlternatives, proof, metrics, fingerprint, portalAbsorptions, catalogGate, note }) => ({ id: level.id, title: level.title, number: level.puzzle.number, dimensions: [level.puzzle.width, level.puzzle.height], arrowCount: level.puzzle.arrows.length, source, selectedHole, validatedHoleAlternatives, deviceCount: level.devices.length, fingerprint, proofMethod: 'monotonic-mechanics-certificate', completeGuarantee: proof.completeGuarantee, initialLegalMoves: proof.initialLegalMoves, witnessLength: proof.witness.length, absorptionArrows: proof.absorptionArrows, portalInteractionCount: proof.portalInteractions.length, portalAbsorptions: portalAbsorptions ?? [], countdownUnlocks: proof.countdownUnlocks, catalogGate, metrics, note })) }, null, 2)}\n`);
  console.log(JSON.stringify(design.map(({ level, source, selectedHole, validatedHoleAlternatives, proof, metrics, fingerprint, portalAbsorptions, catalogGate, note }) => ({ id: level.id, title: level.title, source, size: [level.puzzle.width, level.puzzle.height], arrows: level.puzzle.arrows.length, devices: level.devices, hole: selectedHole, holeAlternatives: validatedHoleAlternatives, fingerprint, catalogGate, proof: { complete: proof.completeGuarantee, initialActions: proof.initialLegalMoves.length, witness: proof.witness.length, absorptions: proof.absorptionArrows.length, portals: proof.portalInteractions.length, countdowns: proof.countdownUnlocks }, metrics: { routeLength: metrics.totalRouteLength, segments: metrics.totalSegments, usableCoverage: metrics.usableCellCoverage, occupiedIntersections: metrics.occupiedUsableIntersections, gaps: metrics.emptyComponentSizes.slice(0, 5) }, portalAbsorptions, note })), null, 2));
} finally { await server.close(); }
