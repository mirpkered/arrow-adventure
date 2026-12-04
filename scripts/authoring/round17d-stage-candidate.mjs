import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const number = Number(process.argv[2] ?? 12);
const configs = {
  12: { width: 7, height: 7, routeLengths: [7, 6, 6, 5, 5, 4, 4, 3, 3], openings: 4, devices: [{ id: 'void-17d', kind: 'hole', at: { x: 3, y: 0 } }], minAbsorptions: 1 },
};
const config = configs[number];
if (!config) throw new Error(`No Round 17D stage config for Level ${number}`);
const outputDir = `docs/round17d-candidates/level-${String(number).padStart(2, '0')}`;
mkdirSync(outputDir, { recursive: true });
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const pointSegmentDistance = (point, a, b) => {
  const dx = b.x - a.x; const dy = b.y - a.y; const lengthSq = dx * dx + dy * dy;
  const t = lengthSq ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSq)) : 0;
  return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
};
const avoidsStationaryDevices = (puzzle, devices) => puzzle.arrows.every((arrow) => devices.every((device) => {
  for (let index = 1; index < arrow.path.length; index += 1) if (pointSegmentDistance(device.at, arrow.path[index - 1], arrow.path[index]) < 0.65) return false;
  return true;
}));

try {
  const [catalog, weave, mechanicEngine, quality] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'),
    server.ssrLoadModule('/src/game/authoring/multiRegionWeave.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts'),
  ]);
  const source = catalog.CURATED_LEVELS.find((entry) => entry.number === number);
  const attempts = [];
  for (let seed = 171201; seed < 171221; seed += 1) {
    const started = performance.now();
    const generated = weave.generateMultiRegionWeave(config.width, config.height, number, seed, {
      routeLengths: config.routeLengths, openingMoveCount: config.openings,
      proposalsPerRoute: 40, packRestarts: 4, spreadOpeningMoves: true,
      allowDiagonals: true, requireLaterRoutesBlocked: true,
    });
    if (!generated) {
      attempts.push({ seed, result: 'route-packing-failed', elapsedMs: +(performance.now() - started).toFixed(2) });
      continue;
    }
    if (!avoidsStationaryDevices(generated.level, config.devices)) {
      attempts.push({ seed, result: 'reserved-device-clearance-failed', elapsedMs: +(performance.now() - started).toFixed(2) });
      continue;
    }
    const candidateLevel = {
      ...source,
      contentVersion: source.contentVersion + 1,
      designNote: 'Round 17D device-first composition: the black-hole position was reserved before independently grown backbone and gap routes were packed; route geometry and the absorption witness are frozen only after complete campaign validation.',
      authoringSeed: seed,
      puzzle: generated.level,
      devices: config.devices,
    };
    const mechanicLevel = { id: candidateLevel.id, title: candidateLevel.title, group: 'Round 17D', purpose: candidateLevel.designNote, puzzle: candidateLevel.puzzle, devices: candidateLevel.devices };
    let certificate;
    try { certificate = mechanicEngine.certifyMonotonicMechanics(mechanicLevel); }
    catch (error) {
      attempts.push({ seed, result: 'complete-mechanics-proof-failed', error: String(error), elapsedMs: +(performance.now() - started).toFixed(2) });
      continue;
    }
    if (certificate.absorptionArrows.length < config.minAbsorptions) {
      attempts.push({ seed, result: 'reserved-hole-not-used', absorptionArrows: certificate.absorptionArrows, elapsedMs: +(performance.now() - started).toFixed(2) });
      continue;
    }
    candidateLevel.mechanicWitness = certificate.witness.map(({ arrowId }) => arrowId);
    const entries = catalog.CURATED_LEVELS.map((entry) => entry.number === number ? candidateLevel : entry);
    try { catalog.validateCuratedLevels(entries); }
    catch (error) {
      attempts.push({ seed, result: 'full-campaign-gate-failed', error: String(error), elapsedMs: +(performance.now() - started).toFixed(2) });
      continue;
    }
    const candidate = {
      schema: 'round17d-playable-campaign-candidate-v1', sourceRevision: '6aa2fa4043e9c8c46845bcb30720a5f911b2d6b8',
      status: 'complete-proof-and-campaign-validation-passed-awaiting-visual-review', number,
      stableId: candidateLevel.id, contentVersion: candidateLevel.contentVersion, seed,
      construction: 'device-first hybrid: reserved black-hole position, independently grown routes, complete witness certification',
      definition: candidateLevel, proof: certificate,
      fingerprints: { geometry: hash(candidateLevel.puzzle), catalogContent: hash(catalog.catalogContentSignature(candidateLevel)) },
      quality: quality.analyzeSpaceFirstComposition(candidateLevel.puzzle),
      generation: { candidateProposals: generated.candidateProposals, elapsedMs: +(performance.now() - started).toFixed(2) },
    };
    writeFileSync(`${outputDir}/candidate.json`, `${JSON.stringify(candidate, null, 2)}\n`);
    attempts.push({ seed, result: 'accepted', elapsedMs: candidate.generation.elapsedMs, fingerprint: candidate.fingerprints.geometry });
    writeFileSync(`${outputDir}/attempts.json`, `${JSON.stringify({ schema: 'round17d-stage-attempts-v1', number, attempts }, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify({ accepted: true, number, seed, arrows: candidateLevel.puzzle.arrows.length, absorptionArrows: certificate.absorptionArrows, fingerprint: candidate.fingerprints.geometry, elapsedMs: candidate.generation.elapsedMs }, null, 2)}\n`);
    process.exitCode = 0;
    break;
  }
  if (!attempts.some(({ result }) => result === 'accepted')) {
    writeFileSync(`${outputDir}/attempts.json`, `${JSON.stringify({ schema: 'round17d-stage-attempts-v1', number, attempts }, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify({ accepted: false, number, attempts }, null, 2)}\n`);
  }
} finally { await server.close(); }
