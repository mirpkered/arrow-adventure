import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const configs = {
  12: {
    width: 7, height: 7, openings: 3, seed: 181201,
    routeLengths: [6, 5, 5, 4, 4, 3, 3, 4],
    devices: [{ id: 'void-round18', kind: 'hole', at: { x: 3, y: 0 } }],
    backbone: { index: 7, arrow: { id: 'r18-12-void-route', path: [{ x: 3, y: 5 }, { x: 3, y: 4 }, { x: 3, y: 3 }, { x: 3, y: 2 }, { x: 3, y: 1 }] } },
  },
  14: {
    width: 8, height: 8, openings: 3, seed: 181401,
    routeLengths: [6, 5, 5, 4, 4, 3, 3, 3, 2, 3],
    devices: [{ id: 'count-round18', kind: 'countdown', at: { x: 0, y: 0 }, initialCount: 3 }],
    backbone: { index: 9, arrow: { id: 'r18-14-countdown-route', path: [{ x: 4, y: 0 }, { x: 3, y: 0 }, { x: 2, y: 0 }, { x: 1, y: 0 }] } },
  },
  16: {
    width: 8, height: 8, openings: 3, seed: 181601,
    routeLengths: [7, 6, 5, 4, 4, 3, 3, 5],
    devices: [
      { id: 'P-round18', kind: 'portal', at: { x: 1, y: 1 }, partner: 'Q-round18' },
      { id: 'Q-round18', kind: 'portal', at: { x: 6, y: 6 }, partner: 'P-round18' },
    ],
    backbone: { index: 7, arrow: { id: 'r18-16-portal-route', path: [{ x: 5, y: 3 }, { x: 4, y: 3 }, { x: 4, y: 2 }, { x: 3, y: 2 }, { x: 3, y: 1 }, { x: 2, y: 1 }] } },
  },
};
const number = Number(process.argv[2]);
const config = configs[number];
if (!config) throw new Error('Usage: node scripts/authoring/round18-device-first-candidates.mjs 12|14|16');
const maxSeeds = Math.max(1, Number(process.env.ROUND18_MAX_SEEDS ?? 12));
const outDir = `docs/round18-candidates/level-${String(number).padStart(2, '0')}`;
mkdirSync(outDir, { recursive: true });
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const grid = { spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true };

try {
  const [catalog, weave, rules, geometry, mechanics, quality, space, diagonal, weaveQuality] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'), server.ssrLoadModule('/src/game/authoring/multiRegionWeave.ts'),
    server.ssrLoadModule('/src/game/rules.ts'), server.ssrLoadModule('/src/game/geometry.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'), server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts'), server.ssrLoadModule('/src/game/authoring/diagonalGuidepost.ts'),
    server.ssrLoadModule('/src/game/authoring/weaveQuality.ts'),
  ]);
  const source = catalog.CURATED_LEVELS.find(({ number: n }) => n === number);
  const attempts = [];
  for (let seed = config.seed; seed < config.seed + maxSeeds; seed += 1) {
    const started = performance.now();
    process.stdout.write(`Level ${number}, seed ${seed}: build orthogonal route field around authored mechanic interaction\n`);
    const generated = weave.generateMultiRegionWeave(config.width, config.height, number, seed, {
      routeLengths: config.routeLengths, openingMoveCount: config.openings,
      proposalsPerRoute: 96, packRestarts: 8, spreadOpeningMoves: true,
      allowDiagonals: false, requireLaterRoutesBlocked: false,
      reservedDevicePoints: config.devices.map(({ at }) => at),
      fixedRoutes: [{ index: config.backbone.index, arrow: config.backbone.arrow }],
    });
    if (!generated) { attempts.push({ seed, outcome: 'bounded-orthogonal-pack-failed', elapsedMs: elapsed(started) }); continue; }
    const puzzle = { ...generated.level, grid };
    try { rules.validateLevel(puzzle); }
    catch (error) { attempts.push({ seed, outcome: 'geometry-rejected', error: String(error), elapsedMs: elapsed(started) }); continue; }
    const candidate = {
      ...source,
      contentVersion: source.contentVersion + 1,
      designNote: `Round 18 weave-first composition: an authored ${number === 12 ? 'black-hole approach' : number === 14 ? 'countdown-obstructed route' : 'portal traversal'} was established first, then independently wound orthogonal routes were fitted around it. Diagonals were not used because the candidate geometry did not need them.`,
      authoringSeed: seed,
      puzzle,
      devices: config.devices,
      mechanicWitness: undefined,
    };
    delete candidate.mechanicWitness;
    const lab = { id: candidate.id, title: candidate.title, group: 'Round 18', purpose: candidate.designNote, puzzle, devices: config.devices };
    let proof;
    try { proof = mechanics.certifyMonotonicMechanics(lab, generated.witness); }
    catch (error) { attempts.push({ seed, outcome: 'complete-mechanics-proof-failed', error: String(error), elapsedMs: elapsed(started) }); continue; }
    const witnessById = new Map(proof.witness.map((entry) => [entry.arrowId, entry]));
    const interaction = witnessById.get(config.backbone.arrow.id);
    if (number === 12 && !proof.absorptionArrows.includes(config.backbone.arrow.id)) { attempts.push({ seed, outcome: 'authored-hole-route-not-absorbed', elapsedMs: elapsed(started) }); continue; }
    if (number === 14) {
      const first = mechanics.simulateLabMove(lab, { remaining: puzzle.arrows.map(({ id }) => id) }, config.backbone.arrow.id);
      let state = { remaining: puzzle.arrows.map(({ id }) => id) };
      for (const id of proof.witness.slice(0, 3).map(({ arrowId }) => arrowId)) {
        const move = mechanics.simulateLabMove(lab, state, id);
        if (move.kind === 'blocked') break;
        state = mechanics.transitionLab(state, id, move);
      }
      const afterThree = mechanics.simulateLabMove(lab, state, config.backbone.arrow.id);
      if (first.kind !== 'blocked' || first.blockedBy !== config.devices[0].id || afterThree.kind === 'blocked') {
        attempts.push({ seed, outcome: 'countdown-introduction-gate-failed', before: { kind: first.kind, blockedBy: first.blockedBy }, afterThree: { kind: afterThree.kind, blockedBy: afterThree.blockedBy }, elapsedMs: elapsed(started) }); continue;
      }
    }
    if (number === 16 && !interaction?.portals?.length) { attempts.push({ seed, outcome: 'authored-portal-route-did-not-traverse-pair', elapsedMs: elapsed(started) }); continue; }
    const diagonalUsage = diagonal.analyzeDiagonalUsage(puzzle);
    if (!diagonalUsage.withinAllowance) { attempts.push({ seed, outcome: 'diagonal-guidepost-failed', diagonalUsage, elapsedMs: elapsed(started) }); continue; }
    const geometryMetrics = rules.analyzeLevel(puzzle);
    const weaveMetrics = weaveQuality.analyzeWeaveRelationships(puzzle);
    const requiredPairs = candidate.difficulty === 'intro' ? 1 : candidate.difficulty === 'easy' ? 2 : candidate.difficulty === 'easy-medium' ? 3 : 5;
    const isolated = Object.entries(geometryMetrics.closeSegmentContactsByArrow)
      .filter(([id, contacts]) => contacts === 0 && geometryMetrics.blockersByArrow[id] === 0).map(([id]) => id);
    const designReview = {
      diagonalAllowance: diagonalUsage.withinAllowance,
      multipleNeighborRelationships: weaveMetrics.uniqueNeighborPairs >= requiredPairs,
      contactBudget: geometryMetrics.closeSegmentContacts >= puzzle.arrows.length * 3,
      connectedComposition: weaveMetrics.geometricNeighborComponents.length === 1,
      isolatedArrowsWithinIntroLimit: isolated.length <= (candidate.difficulty === 'intro' || candidate.difficulty === 'easy' || candidate.difficulty === 'easy-medium' ? 2 : 1),
      routeLengthAndTurnVariety: Math.max(...geometryMetrics.pathLengths) - Math.min(...geometryMetrics.pathLengths) >= 2
        && Math.max(...geometryMetrics.turnCounts) - Math.min(...geometryMetrics.turnCounts) >= 1,
    };
    if (Object.values(designReview).some((passed) => !passed)) {
      attempts.push({ seed, outcome: 'weave-review-screen-failed', designReview, relationships: weaveMetrics, isolated, elapsedMs: elapsed(started) }); continue;
    }
    candidate.mechanicWitness = proof.witness.map(({ arrowId }) => arrowId);
    try { catalog.validateCuratedLevels(catalog.CURATED_LEVELS.map((entry) => entry.number === number ? candidate : entry)); }
    catch (error) { attempts.push({ seed, outcome: 'full-campaign-gate-failed', error: String(error), elapsedMs: elapsed(started) }); continue; }
    const report = {
      schema: 'round18-weave-first-playable-candidate-v1', status: 'complete-proof-and-full-campaign-gate-passed-awaiting-human-review',
      baselineRevision: 'cd075c70cdfa4a564598928c73a6ae6865ca4d57', number, seed,
      construction: { method: 'authored-device-route plus deterministic orthogonal weave-first route packing', authoredRoute: config.backbone, routeLengths: config.routeLengths, openingMoveCount: config.openings, proposals: generated.candidateProposals },
      definition: candidate,
      proof: { method: proof.method, witness: proof.witness, countdownUnlocks: proof.countdownUnlocks, portalInteractions: proof.portalInteractions, absorptionArrows: proof.absorptionArrows },
      diagnostics: { diagonalUsage, spatialRelationships: weaveMetrics, campaignQuality: quality.routeMetrics(puzzle), space: space.analyzeSpaceFirstComposition(puzzle), designReview },
      fingerprints: { geometry: hash(puzzle), catalogContent: hash(catalog.catalogContentSignature(candidate)) },
      elapsedMs: elapsed(started),
    };
    writeFileSync(`${outDir}/candidate.json`, `${JSON.stringify(report, null, 2)}\n`);
    attempts.push({ seed, outcome: 'complete-proof-campaign-gate-passed', geometryFingerprint: report.fingerprints.geometry, arrows: puzzle.arrows.length, elapsedMs: report.elapsedMs });
    writeFileSync(`${outDir}/attempts.json`, `${JSON.stringify({ number, attempts }, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify({ accepted: true, number, seed, arrows: puzzle.arrows.length, proof: proof.method, interaction, relationships: { neighborPairs: weaveMetrics.uniqueNeighborPairs, contacts: weaveMetrics.nearSegmentContactCount, nestedPairs: weaveMetrics.nestedArrowPairs, components: weaveMetrics.geometricNeighborComponents.length }, fingerprint: report.fingerprints.geometry, elapsedMs: report.elapsedMs }, null, 2)}\n`);
    break;
  }
  if (!attempts.some(({ outcome }) => outcome === 'complete-proof-campaign-gate-passed')) {
    writeFileSync(`${outDir}/attempts.json`, `${JSON.stringify({ number, attempts }, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify({ accepted: false, number, attempts }, null, 2)}\n`);
  }
} finally { await server.close(); }

function elapsed(started) { return +(performance.now() - started).toFixed(2); }
