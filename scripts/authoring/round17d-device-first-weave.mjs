import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const configurations = {
  13: {
    width: 10, height: 10, seed: 1721310, openings: 4,
    routeLengths: [7, 6, 5, 4, 4, 3, 3, 4],
    packRestarts: 8,
    proposalsPerRoute: 80,
    devices: [
      { id: 'void-center-17d', kind: 'hole', at: { x: 5, y: 2 } },
    ],
    backbones: [
      { id: 'h13-absorption-backbone', path: [{ x: 0, y: 2 }, { x: 1, y: 2 }, { x: 2, y: 2 }, { x: 3, y: 2 }, { x: 4, y: 2 }], holeId: 'void-center-17d' },
    ],
  },
  14: {
    width: 8, height: 8, seed: 1721410, openings: 3,
    routeLengths: [5, 4, 4, 3, 2, 2, 2, 1],
    devices: [{ id: 'count-17d', kind: 'countdown', at: { x: 0, y: 0 }, initialCount: 3 }],
    backbone: { id: 'h14-blocked-route', path: [{ x: 2, y: 0 }, { x: 1, y: 0 }] },
  },
  16: {
    width: 8, height: 8, seed: 1721610, openings: 3,
    routeLengths: [5, 5, 4, 4, 3, 2, 2, 2],
    devices: [
      { id: 'P-17d', kind: 'portal', at: { x: 3, y: 1 }, partner: 'Q-17d' },
      { id: 'Q-17d', kind: 'portal', at: { x: 6, y: 6 }, partner: 'P-17d' },
    ],
    backbone: { id: 'h16-portal-route', path: [{ x: 1, y: 2 }, { x: 1, y: 1 }, { x: 2, y: 1 }] },
  },
  15: {
    width: 12, height: 12, seed: 1721511, openings: 3,
    routeLengths: [6, 6, 5, 3, 3, 4, 4, 3, 4, 3, 3, 2, 2, 2, 2, 2, 2, 2],
    fixedRouteIndices: [3, 4],
    devices: [
      { id: 'count-west-17d', kind: 'countdown', at: { x: 0, y: 3 }, initialCount: 3 },
      { id: 'count-east-17d', kind: 'countdown', at: { x: 12, y: 9 }, initialCount: 4 },
    ],
    backbones: [
      { id: 'h15-west-blocked-route', path: [{ x: 4, y: 3 }, { x: 3, y: 3 }, { x: 2, y: 3 }, { x: 1, y: 3 }] },
      { id: 'h15-east-blocked-route', path: [{ x: 8, y: 9 }, { x: 9, y: 9 }, { x: 10, y: 9 }, { x: 11, y: 9 }] },
    ],
  },
};

const number = Number(process.argv[2]);
const config = configurations[number];
if (!config) throw new Error('Usage: node scripts/authoring/round17d-device-first-weave.mjs 13|14|15|16');
const maxSeeds = Math.max(1, Number(process.env.ROUND17D_MAX_SEEDS ?? 20));
const outputDir = `docs/round17d-candidates/level-${String(number).padStart(2, '0')}`;
mkdirSync(outputDir, { recursive: true });
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const grid = { spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true };

try {
  const [catalog, weave, geometry, rules, engine, quality, spaceQuality, density] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'), server.ssrLoadModule('/src/game/authoring/multiRegionWeave.ts'),
    server.ssrLoadModule('/src/game/geometry.ts'), server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'), server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts'), server.ssrLoadModule('/src/game/density.ts'),
  ]);
  const source = catalog.CURATED_LEVELS.find(({ number: levelNumber }) => levelNumber === number);
  const backbones = config.backbones ?? [config.backbone];
  const attempts = [];
  for (let seed = config.seed; seed < config.seed + maxSeeds; seed += 1) {
    process.stdout.write(`seed ${seed}: constructing an independently witnessed route field\n`);
    const started = performance.now();
    const fixedRouteIndices = config.fixedRouteIndices ?? backbones.map((_, index) => config.routeLengths.length - backbones.length + index);
    const generated = weave.generateMultiRegionWeave(config.width, config.height, number, seed, {
      routeLengths: config.routeLengths, openingMoveCount: config.openings,
      proposalsPerRoute: config.proposalsPerRoute ?? 72, packRestarts: config.packRestarts ?? 4, spreadOpeningMoves: true,
      allowDiagonals: true, requireLaterRoutesBlocked: false,
      reservedDevicePoints: config.devices.map(({ at }) => at),
      fixedRoutes: backbones.map((arrow, index) => ({ index: fixedRouteIndices[index], arrow })),
    });
    if (!generated) { attempts.push({ seed, result: 'bounded-witness-preserving-pack-failed', elapsedMs: +(performance.now() - started).toFixed(2) }); continue; }
    const routesClearDevices = generated.level.arrows.every(({ path }) => config.devices.every((device) => geometry.pointToPolylineDistance(device.at, path, 0) >= 0.65));
    if (!routesClearDevices) {
      attempts.push({ seed, result: 'manual-backbone-device-reservation-conflict', elapsedMs: +(performance.now() - started).toFixed(2) }); continue;
    }
    const puzzle = { ...generated.level, grid };
    try { rules.validateLevel(puzzle); } catch (error) { attempts.push({ seed, result: 'complete-geometry-failed', error: String(error), elapsedMs: +(performance.now() - started).toFixed(2) }); continue; }
    const lab = { id: source.id, title: source.title, group: 'Round 17D', purpose: source.designNote, puzzle, devices: config.devices };
    const witness = number === 14
      ? [...generated.witness.slice(0, config.devices[0].initialCount), config.backbone.id, ...generated.witness.slice(config.devices[0].initialCount, -1)]
      : [...generated.witness];
    let certificate;
    try { certificate = engine.certifyMonotonicMechanics(lab, witness); }
    catch (error) { attempts.push({ seed, result: 'complete-device-proof-failed', error: String(error), elapsedMs: +(performance.now() - started).toFixed(2) }); continue; }
    if (number === 16 && !certificate.witness.some(({ arrowId, portals }) => arrowId === config.backbone.id && portals.length > 0)) {
      attempts.push({ seed, result: 'portal-backbone-not-used', elapsedMs: +(performance.now() - started).toFixed(2) }); continue;
    }
    if (number === 13) {
      let absorptionRoutesValid = true;
      for (const backbone of backbones) {
        const result = engine.simulateLabMove(lab, { remaining: [backbone.id] }, backbone.id);
        const target = config.devices.find(({ id }) => id === backbone.holeId);
        if (result.kind !== 'absorbed' || !target || Math.hypot(result.segments.at(-1).b.x - target.at.x, result.segments.at(-1).b.y - target.at.y) > 1e-7) absorptionRoutesValid = false;
      }
      if (!absorptionRoutesValid) { attempts.push({ seed, result: 'not-all-reserved-black-holes-used' }); continue; }
    }
    if (number === 14) {
      const initial = engine.simulateLabMove(lab, { remaining: puzzle.arrows.map(({ id }) => id) }, config.backbone.id);
      if (initial.kind !== 'blocked' || initial.blockedBy !== config.devices[0].id) { attempts.push({ seed, result: 'countdown-not-first-obstruction', blockedBy: initial.blockedBy, elapsedMs: +(performance.now() - started).toFixed(2) }); continue; }
      const witnessState = { remaining: puzzle.arrows.map(({ id }) => id) };
      let state = witnessState;
      for (const id of witness.slice(0, config.devices[0].initialCount)) {
        const move = engine.simulateLabMove(lab, state, id);
        if (move.kind === 'blocked') break;
        state = engine.transitionLab(state, id, move);
      }
      if (engine.simulateLabMove(lab, state, config.backbone.id).kind === 'blocked') {
        attempts.push({ seed, result: 'countdown-threshold-does-not-unlock-backbone', elapsedMs: +(performance.now() - started).toFixed(2) }); continue;
      }
    }
    if (number === 15) {
      const stageResults = config.backbones.map((backbone, index) => {
        const route = puzzle.arrows.find(({ id }) => id === backbone.id);
        const blocker = config.devices[index];
        let state = { remaining: puzzle.arrows.map(({ id }) => id) };
        for (const removedId of witness.slice(0, Math.max(0, (blocker?.initialCount ?? 1) - 1))) {
          const previous = engine.simulateLabMove(lab, state, removedId);
          if (previous.kind === 'blocked') break;
          state = engine.transitionLab(state, removedId, previous);
        }
        const move = route && engine.simulateLabMove(lab, state, route.id);
        return { route: backbone.id, expected: blocker?.id, blockedBy: move?.blockedBy, kind: move?.kind, stage: blocker?.initialCount ? blocker.initialCount - 1 : undefined };
      });
      if (!stageResults.every(({ expected, blockedBy }) => expected === blockedBy)) { attempts.push({ seed, result: 'countdown-stages-do-not-obstruct-authored-routes', stageResults, elapsedMs: +(performance.now() - started).toFixed(2) }); continue; }
    }
    const candidate = {
      ...source,
      contentVersion: source.contentVersion + 1,
      difficulty: number === 14 || number === 16 ? 'easy-medium' : source.difficulty,
      designNote: `Round 17D manual-hybrid device-first composition: ${number === 13 ? 'two separated black-hole approach backbones' : number === 14 ? 'the three-removal countdown route' : 'the separated reciprocal portal pair and portal-seeking backbone'} were fixed before witness-preserving independent routes were packed around them.`,
      authoringSeed: seed,
      puzzle,
      devices: config.devices,
      mechanicWitness: certificate.witness.map(({ arrowId }) => arrowId),
    };
    const space = density.measureNeighborSpacing(puzzle);
    const footprint = density.measureFootprintDensity(candidate);
    const metrics = rules.analyzeLevel(puzzle);
    const requiredPairs = number === 13 ? 4 : number === 15 ? 5 : candidate.difficulty === 'intro' ? 1 : candidate.difficulty === 'easy' ? 2 : candidate.difficulty === 'easy-medium' ? 3 : candidate.difficulty === 'medium' ? 5 : 7;
    const isolated = Object.entries(metrics.closeSegmentContactsByArrow).filter(([id, contacts]) => contacts === 0 && metrics.blockersByArrow[id] === 0).length;
    const designChecks = {
      spacing: space.minimum >= 0.23 - 1e-8 && space.p10 >= 0.32 - 1e-8 && space.p90 <= 3.5,
      footprint: footprint.footprintArea > 0 && footprint.pathLengthInside / footprint.pathLength >= 0.9,
      interleaving: metrics.interleavedPairs >= requiredPairs && metrics.closeSegmentContacts >= puzzle.arrows.length * 3,
      cohesion: isolated <= (['intro', 'easy', 'easy-medium'].includes(candidate.difficulty) ? 2 : 1),
      routeVariety: Math.max(...metrics.pathLengths) - Math.min(...metrics.pathLengths) >= 2 && Math.max(...metrics.turnCounts) - Math.min(...metrics.turnCounts) >= 1,
    };
    if (Object.values(designChecks).some((passed) => !passed)) { attempts.push({ seed, result: 'design-screen-failed', designChecks, measured: { interleavedPairs: metrics.interleavedPairs, closeSegmentContacts: metrics.closeSegmentContacts, isolatedArrows: isolated, minSpacing: space.minimum, p10Spacing: space.p10, p90Spacing: space.p90 }, elapsedMs: +(performance.now() - started).toFixed(2) }); continue; }
    const dependency = quality.analyzeDependencies(lab);
    const report = {
      schema: 'round17d-device-first-weave-v1', sourceRevision: '6aa2fa4043e9c8c46845bcb30720a5f911b2d6b8',
      status: 'mechanic-witness-and-local-design-gates-passed; full-catalog-gate-pending', number, seed,
      construction: { method: 'manual-hybrid-device-first-and-witness-preserving-gap-pack', reservedDevices: config.devices, manualBackbones: backbones, baseWitness: generated.witness, finalWitness: witness, routeLengths: config.routeLengths, candidateProposals: generated.candidateProposals },
      definition: candidate, proof: certificate, designChecks,
      quality: { routeMetrics: quality.routeMetrics(puzzle), spaceUse: spaceQuality.analyzeSpaceFirstComposition(puzzle), dependency },
      fingerprints: { geometry: hash(puzzle), catalogContent: hash(catalog.catalogContentSignature(candidate)) },
      elapsedMs: +(performance.now() - started).toFixed(2),
    };
    writeFileSync(`${outputDir}/device-first-weave.json`, `${JSON.stringify(report, null, 2)}\n`);
    attempts.push({ seed, result: 'accepted-for-full-catalog-gate', arrows: puzzle.arrows.length, fingerprint: report.fingerprints.geometry, elapsedMs: report.elapsedMs });
    writeFileSync(`${outputDir}/device-first-attempts.json`, `${JSON.stringify({ schema: 'round17d-device-first-attempts-v1', number, attempts }, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify({ accepted: true, number, seed, arrows: puzzle.arrows.length, certificate: certificate.method, witness: candidate.mechanicWitness, deviceInteractions: { countdownUnlocks: certificate.countdownUnlocks, portals: certificate.portalInteractions, absorption: certificate.absorptionArrows }, geometryFingerprint: report.fingerprints.geometry, designChecks, dependencyEdges: dependency.edgeCount, elapsedMs: report.elapsedMs }, null, 2)}\n`);
    break;
  }
  if (!attempts.some(({ result }) => result === 'accepted-for-full-catalog-gate')) {
    writeFileSync(`${outputDir}/device-first-attempts.json`, `${JSON.stringify({ schema: 'round17d-device-first-attempts-v1', number, attempts }, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify({ accepted: false, number, attempts }, null, 2)}\n`);
  }
} finally { await server.close(); }
