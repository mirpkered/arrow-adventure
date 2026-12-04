import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const configs = {
  12: {
    width: 7, height: 7, seed: 1721201,
    devices: [{ id: 'void-17d', kind: 'hole', at: { x: 3, y: 0 } }],
    backbone: { id: 'h12-backbone-a', path: [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 0 }, { x: 2, y: 0 }] },
    routeLengths: [5, 5, 4, 4, 3, 3, 2, 2], minAbsorptions: 1,
  },
  14: {
    width: 8, height: 8, seed: 1721401,
    devices: [{ id: 'count-17d', kind: 'countdown', at: { x: 4, y: 0 }, initialCount: 3 }],
    backbone: { id: 'h14-blocked-route', path: [{ x: 2, y: 2 }, { x: 3, y: 2 }, { x: 3, y: 3 }, { x: 4, y: 3 }, { x: 4, y: 2 }, { x: 4, y: 1 }] },
    routeLengths: [6, 6, 5, 5, 4, 4, 4, 3, 3, 2, 2], minCountdownUnlocks: 1,
  },
  16: {
    width: 8, height: 8, seed: 1721601,
    devices: [
      { id: 'P-17d', kind: 'portal', at: { x: 3, y: 1 }, partner: 'Q-17d' },
      { id: 'Q-17d', kind: 'portal', at: { x: 6, y: 6 }, partner: 'P-17d' },
    ],
    backbone: { id: 'h16-portal-route', path: [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }] },
    routeLengths: [5, 5, 4, 4, 3, 3, 2, 2], minPortalInteractions: 1,
  },
};

const number = Number(process.argv[2] ?? 12);
const config = configs[number];
if (!config) throw new Error(`Manual-hybrid authoring supports Levels 12, 14 and 16; received ${number}.`);
const maxSeeds = Math.max(1, Number(process.env.ROUND17D_MAX_SEEDS ?? 24));
const outputDir = `docs/round17d-candidates/level-${String(number).padStart(2, '0')}`;
mkdirSync(outputDir, { recursive: true });
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const grid = { spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true };
const directions = [{ x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: -1, y: 1 }, { x: -1, y: 0 }, { x: -1, y: -1 }, { x: 0, y: -1 }, { x: 1, y: -1 }];
function rng(seed) { let value = seed >>> 0; return () => { value += 0x6d2b79f5; let mixed = value; mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1); mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61); return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296; }; }
function distanceToSegment(point, a, b) {
  const dx = b.x - a.x; const dy = b.y - a.y; const lenSq = dx * dx + dy * dy;
  const t = lenSq ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lenSq)) : 0;
  return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
}
function clearOfDevices(path) {
  return config.devices.every((device) => {
    if (device.kind === 'countdown' && path.id === config.backbone.id) return true;
    for (let i = 1; i < path.path.length; i += 1) if (distanceToSegment(device.at, path.path[i - 1], path.path[i]) < 0.65) return false;
    return true;
  });
}
function proposePath(random, length, id) {
  const path = [{ x: Math.floor(random() * (config.width + 1)), y: Math.floor(random() * (config.height + 1)) }];
  const visited = new Set([`${path[0].x}:${path[0].y}`]); let prior = -1; let turns = 0;
  for (let step = 0; step < length; step += 1) {
    const choices = directions.map((direction, index) => ({ direction, index, rank: random() })).sort((a, b) => a.rank - b.rank);
    let next;
    for (const choice of choices) {
      const point = { x: path.at(-1).x + choice.direction.x, y: path.at(-1).y + choice.direction.y };
      const key = `${point.x}:${point.y}`;
      if (point.x < 0 || point.y < 0 || point.x > config.width || point.y > config.height || visited.has(key)) continue;
      next = { ...point, directionIndex: choice.index }; break;
    }
    if (!next) return undefined;
    if (prior >= 0 && prior !== next.directionIndex) turns += 1;
    prior = next.directionIndex; path.push({ x: next.x, y: next.y }); visited.add(`${next.x}:${next.y}`);
  }
  if (turns < 1) return undefined;
  return { id, path };
}
function attemptPacking(seed, rules, geometry) {
  const random = rng(seed); const arrows = [config.backbone];
  try { rules.validateArrow(config.backbone, config.width, config.height, number, grid); } catch { return undefined; }
  for (let index = 0; index < config.routeLengths.length; index += 1) {
    let accepted;
    for (let tries = 0; tries < 600 && !accepted; tries += 1) {
      const route = proposePath(random, config.routeLengths[index], `h${number}-${String(index + 2).padStart(2, '0')}`);
      if (!route || !clearOfDevices(route)) continue;
      try { rules.validateArrow(route, config.width, config.height, number, grid); } catch { continue; }
      if (arrows.some((other) => geometry.arrowsCollide(route, other, 0, 0))) continue;
      const neighbors = new Set();
      for (const other of arrows) for (let i = 1; i < route.path.length; i += 1) for (let j = 1; j < other.path.length; j += 1) {
        if (geometry.segmentDistance({ a: route.path[i - 1], b: route.path[i] }, { a: other.path[j - 1], b: other.path[j] }) <= 1.25) neighbors.add(other.id);
      }
      if (!neighbors.size) continue;
      accepted = route;
    }
    if (!accepted) return undefined;
    arrows.push(accepted);
  }
  return { number, width: config.width, height: config.height, grid, arrows };
}

try {
  const [catalog, geometry, rules, engine, quality, spaceQuality, density] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'), server.ssrLoadModule('/src/game/geometry.ts'), server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'), server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts'),
    server.ssrLoadModule('/src/game/density.ts'),
  ]);
  const source = catalog.CURATED_LEVELS.find((entry) => entry.number === number);
  const attempts = [];
  const orientationCount = 2 ** config.routeLengths.length;
  for (let seed = config.seed; seed < config.seed + maxSeeds; seed += 1) {
    const started = performance.now();
    process.stdout.write(`seed ${seed}: packing ${config.routeLengths.length + 1} routes\n`);
    const puzzle = attemptPacking(seed, rules, geometry);
    if (!puzzle) { attempts.push({ seed, result: 'bounded-local-packing-failed', elapsedMs: +(performance.now() - started).toFixed(2) }); continue; }
    process.stdout.write(`seed ${seed}: packed ${puzzle.arrows.length}; orientation review\n`);
    let accepted;
    const orientationRandom = rng(seed ^ (number * 0x9e3779b9));
    const masks = new Set();
    const sampleLimit = Math.min(128, orientationCount);
    while (masks.size < sampleLimit) masks.add(Math.floor(orientationRandom() * orientationCount) * 2);
    const rejected = { geometry: 0, mechanicsProof: 0, firstMechanicsError: undefined, absorption: 0, portalUse: 0, countdown: 0, design: 0, designReasons: { spacing: 0, footprint: 0, interleaving: 0, cohesion: 0, routeVariety: 0 } };
    let orientationIndex = 0;
    for (const mask of masks) {
      orientationIndex += 1;
      if (orientationIndex % 32 === 0) process.stdout.write(`seed ${seed}: checked ${orientationIndex}/${masks.size} orientations\n`);
      const oriented = { ...puzzle, arrows: puzzle.arrows.map((arrow, index) => ({ id: arrow.id, path: mask & (1 << index) ? [...arrow.path].reverse() : arrow.path })) };
      try { rules.validateLevel(oriented); } catch { rejected.geometry += 1; continue; }
      const candidate = {
        ...source,
        contentVersion: source.contentVersion + 1,
        designNote: `Round 17D device-first manual-hybrid composition: the ${number === 12 ? 'black-hole approach' : number === 14 ? 'countdown-blocked route' : 'portal traversal'} backbone and device positions were authored first; short independent routes were then fitted around reserved device clearance and validated as a complete campaign level.`,
        authoringSeed: seed,
        puzzle: oriented,
        devices: config.devices,
      };
      const lab = { id: candidate.id, title: candidate.title, group: 'Round 17D', purpose: candidate.designNote, puzzle: oriented, devices: config.devices };
      let certificate;
      try { certificate = engine.certifyMonotonicMechanics(lab); } catch (error) { rejected.mechanicsProof += 1; rejected.firstMechanicsError ??= String(error); continue; }
      if (certificate.absorptionArrows.length < (config.minAbsorptions ?? 0)) { rejected.absorption += 1; continue; }
      if (certificate.portalInteractions.length < (config.minPortalInteractions ?? 0)) { rejected.portalUse += 1; continue; }
      if (certificate.countdownUnlocks.length < (config.minCountdownUnlocks ?? 0)) { rejected.countdown += 1; continue; }
      if (number === 14) {
        const blockedInitially = engine.simulateLabMove(lab, { remaining: oriented.arrows.map(({ id }) => id) }, config.backbone.id);
        if (blockedInitially.kind !== 'blocked' || blockedInitially.blockedBy !== 'count-17d') { rejected.countdown += 1; continue; }
        let unlockState = { remaining: oriented.arrows.map(({ id }) => id) };
        let unlockedAtThreshold = false;
        for (let removed = 1; removed <= config.devices[0].initialCount; removed += 1) {
          const witnessId = certificate.witness[removed - 1].arrowId;
          if (witnessId === config.backbone.id) break;
          const witnessMove = engine.simulateLabMove(lab, unlockState, witnessId);
          if (witnessMove.kind === 'blocked') break;
          unlockState = engine.transitionLab(unlockState, witnessId, witnessMove);
          if (removed === config.devices[0].initialCount) unlockedAtThreshold = engine.simulateLabMove(lab, unlockState, config.backbone.id).kind !== 'blocked';
        }
        if (!unlockedAtThreshold) { rejected.countdown += 1; continue; }
      }
      candidate.mechanicWitness = certificate.witness.map(({ arrowId }) => arrowId);
      const space = density.measureNeighborSpacing(oriented);
      const footprint = density.measureFootprintDensity(candidate);
      const metrics = rules.analyzeLevel(oriented);
      const requiredPairs = candidate.difficulty === 'intro' ? 1 : candidate.difficulty === 'easy' ? 2 : candidate.difficulty === 'easy-medium' ? 3 : candidate.difficulty === 'medium' ? 5 : 7;
      const isolated = Object.entries(metrics.closeSegmentContactsByArrow).filter(([id, contacts]) => contacts === 0 && metrics.blockersByArrow[id] === 0).length;
      const isolatedLimit = ['intro', 'easy', 'easy-medium'].includes(candidate.difficulty) ? 2 : 1;
      const designChecks = {
        spacing: space.minimum >= 0.23 - 1e-8 && space.p10 >= 0.32 - 1e-8 && space.p90 <= 3.5,
        footprint: footprint.footprintArea > 0 && footprint.pathLengthInside / footprint.pathLength >= 0.9,
        interleaving: metrics.interleavedPairs >= requiredPairs && metrics.closeSegmentContacts >= oriented.arrows.length * 3,
        cohesion: isolated <= isolatedLimit,
        routeVariety: Math.max(...metrics.pathLengths) - Math.min(...metrics.pathLengths) >= 2 && Math.max(...metrics.turnCounts) - Math.min(...metrics.turnCounts) >= 1,
      };
      if (Object.values(designChecks).some((passed) => !passed)) { rejected.design += 1; for (const [key, passed] of Object.entries(designChecks)) if (!passed) rejected.designReasons[key] += 1; continue; }
      accepted = { candidate, certificate, oriented };
      accepted.designChecks = designChecks;
      break;
    }
    if (!accepted) { attempts.push({ seed, result: 'no-complete-certified-orientation', routeCount: puzzle.arrows.length, rejected, elapsedMs: +(performance.now() - started).toFixed(2) }); continue; }
    const dependency = quality.analyzeDependencies({ id: accepted.candidate.id, title: accepted.candidate.title, group: 'Round 17D', purpose: accepted.candidate.designNote, puzzle: accepted.oriented, devices: config.devices });
    const report = {
      schema: 'round17d-manual-hybrid-candidate-v1', sourceRevision: '6aa2fa4043e9c8c46845bcb30720a5f911b2d6b8',
      status: 'complete-mechanic-witness-and-level-design-gates-passed; campaign-gate-pending', number, seed,
      construction: { method: 'manual-hybrid-device-first', backbone: config.backbone, reservedDevices: config.devices, routeLengthsAdded: config.routeLengths, boundedPacking: { maxAttemptsPerRoute: 600, maxSeeds } },
      definition: accepted.candidate, proof: accepted.certificate,
      designChecks: accepted.designChecks,
      quality: { routeMetrics: quality.routeMetrics(accepted.oriented), spaceUse: spaceQuality.analyzeSpaceFirstComposition(accepted.oriented), dependency },
      fingerprints: { geometry: hash(accepted.oriented), catalogContent: hash(catalog.catalogContentSignature(accepted.candidate)) },
      elapsedMs: +(performance.now() - started).toFixed(2),
    };
    writeFileSync(`${outputDir}/manual-hybrid-candidate.json`, `${JSON.stringify(report, null, 2)}\n`);
    attempts.push({ seed, result: 'accepted', arrows: accepted.oriented.arrows.length, fingerprint: report.fingerprints.geometry, elapsedMs: report.elapsedMs });
    writeFileSync(`${outputDir}/manual-hybrid-attempts.json`, `${JSON.stringify({ schema: 'round17d-manual-hybrid-attempts-v1', number, attempts }, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify({ accepted: true, number, seed, arrows: accepted.oriented.arrows.length, witness: accepted.certificate.witness.map(({ arrowId, outcome }) => ({ arrowId, outcome })), initialLegalMoves: accepted.certificate.initialLegalMoves, interactions: { absorptions: accepted.certificate.absorptionArrows, portals: accepted.certificate.portalInteractions, countdownUnlocks: accepted.certificate.countdownUnlocks }, fingerprint: report.fingerprints.geometry, elapsedMs: report.elapsedMs }, null, 2)}\n`);
    break;
  }
  if (!attempts.some(({ result }) => result === 'accepted')) {
    writeFileSync(`${outputDir}/manual-hybrid-attempts.json`, `${JSON.stringify({ schema: 'round17d-manual-hybrid-attempts-v1', number, attempts }, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify({ accepted: false, number, attempts }, null, 2)}\n`);
  }
} finally { await server.close(); }
