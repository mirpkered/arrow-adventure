import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const number = 11;
const width = 20; const height = 20;
const grid = { spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true };
const backboneRoutes = [
  { id: 'h11-backbone-a', path: [{ x: 2, y: 2 }, { x: 3, y: 2 }, { x: 3, y: 3 }, { x: 4, y: 3 }, { x: 5, y: 4 }, { x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 7 }, { x: 6, y: 7 }, { x: 7, y: 8 }] },
  { id: 'h11-backbone-b', path: [{ x: 9, y: 4 }, { x: 9, y: 5 }, { x: 10, y: 5 }, { x: 11, y: 5 }, { x: 11, y: 6 }, { x: 11, y: 7 }, { x: 12, y: 7 }, { x: 12, y: 8 }, { x: 13, y: 8 }, { x: 13, y: 9 }, { x: 14, y: 9 }] },
  { id: 'h11-backbone-c', path: [{ x: 16, y: 10 }, { x: 17, y: 10 }, { x: 17, y: 11 }, { x: 18, y: 11 }, { x: 18, y: 12 }, { x: 17, y: 12 }, { x: 17, y: 13 }, { x: 16, y: 13 }, { x: 16, y: 14 }, { x: 17, y: 15 }, { x: 18, y: 15 }] },
];
const fixedIndexes = [0, 1, 2];
const routeLengths = [10, 10, 10, 12, 11, 9, 8, 7, 6, 5, 4, 3, 2, 2, 3, 4, 5, 6, 7, 8];
const firstSeed = 1721711;
const maxSeeds = Math.max(1, Number(process.env.ROUND17D_MAX_SEEDS ?? 8));
const outputDir = 'docs/round17d-candidates/level-11';
mkdirSync(outputDir, { recursive: true });
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

try {
  const [catalog, weave, rules, quality, spaceQuality, density, audit] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'), server.ssrLoadModule('/src/game/authoring/multiRegionWeave.ts'),
    server.ssrLoadModule('/src/game/rules.ts'), server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts'), server.ssrLoadModule('/src/game/density.ts'),
    server.ssrLoadModule('/src/game/stateAudit.ts'),
  ]);
  const source = catalog.CURATED_LEVELS.find(({ number: levelNumber }) => levelNumber === number);
  const attempts = [];
  for (let seed = firstSeed; seed < firstSeed + maxSeeds; seed += 1) {
    process.stdout.write(`seed ${seed}: placing three hand-authored winding backbones, then locally packing routes\n`);
    const started = performance.now();
    const generated = weave.generateMultiRegionWeave(width, height, number, seed, {
      routeLengths, openingMoveCount: 3, proposalsPerRoute: 64, packRestarts: 4,
      spreadOpeningMoves: true, allowDiagonals: true, requireLaterRoutesBlocked: false,
      fixedRoutes: backboneRoutes.map((arrow, index) => ({ index: fixedIndexes[index], arrow })),
    });
    if (!generated) { attempts.push({ seed, result: 'bounded-hybrid-packing-failed', elapsedMs: +(performance.now() - started).toFixed(2) }); continue; }
    const puzzle = { ...generated.level, grid };
    try { rules.validateLevel(puzzle); } catch (error) { attempts.push({ seed, result: 'geometry-rejected', error: String(error), elapsedMs: +(performance.now() - started).toFixed(2) }); continue; }
    const graph = audit.auditBlockerGraph(puzzle);
    if (!graph.completeGuarantee || graph.removalSequence.length !== puzzle.arrows.length) { attempts.push({ seed, result: 'complete-blocker-dag-failed', cycles: graph.dependencyCycles, elapsedMs: +(performance.now() - started).toFixed(2) }); continue; }
    const replay = generated.witness.map((id, index) => {
      const arrow = puzzle.arrows.find((entry) => entry.id === id);
      const obstacles = generated.witness.slice(index + 1).map((remaining) => puzzle.arrows.find((entry) => entry.id === remaining));
      return { arrowId: id, legal: rules.simulateMove(arrow, obstacles, width, height, grid).ok };
    });
    if (replay.some(({ legal }) => !legal)) { attempts.push({ seed, result: 'full-witness-replay-failed', elapsedMs: +(performance.now() - started).toFixed(2) }); continue; }
    const candidate = {
      ...source,
      contentVersion: source.contentVersion + 1,
      designNote: 'Round 17D manual-hybrid reconstruction: three independently authored winding backbones anchor separate regions, with witness-preserving routes fitted into the gaps and linked through a complete removal DAG.',
      authoringSeed: seed,
      puzzle,
      mechanicWitness: undefined,
    };
    delete candidate.mechanicWitness;
    const metrics = rules.analyzeLevel(puzzle);
    const spacing = density.measureNeighborSpacing(puzzle);
    const footprint = density.measureFootprintDensity(candidate);
    const requiredPairs = 7;
    const isolated = Object.entries(metrics.closeSegmentContactsByArrow).filter(([id, contacts]) => contacts === 0 && metrics.blockersByArrow[id] === 0).length;
    const designChecks = {
      spacing: spacing.minimum >= 0.23 - 1e-8 && spacing.p10 >= 0.32 - 1e-8 && spacing.p90 <= 3.5,
      footprint: footprint.footprintArea > 0 && footprint.pathLengthInside / footprint.pathLength >= 0.9,
      interleaving: metrics.interleavedPairs >= requiredPairs && metrics.closeSegmentContacts >= puzzle.arrows.length * 3,
      cohesion: isolated <= 1,
      routeVariety: Math.max(...metrics.pathLengths) - Math.min(...metrics.pathLengths) >= 2 && Math.max(...metrics.turnCounts) - Math.min(...metrics.turnCounts) >= 1,
    };
    if (Object.values(designChecks).some((passed) => !passed)) { attempts.push({ seed, result: 'design-screen-failed', designChecks, metrics: { interleavedPairs: metrics.interleavedPairs, closeSegmentContacts: metrics.closeSegmentContacts, isolated, arrows: puzzle.arrows.length }, elapsedMs: +(performance.now() - started).toFixed(2) }); continue; }
    const lab = { id: candidate.id, title: candidate.title, group: 'Round 17D', purpose: candidate.designNote, puzzle, devices: [] };
    const report = {
      schema: 'round17d-level11-hybrid-v1', sourceRevision: '6aa2fa4043e9c8c46845bcb30720a5f911b2d6b8',
      status: 'complete-geometry-and-static-dag-proof-passed; full-catalog-gate-pending', number, seed,
      construction: { method: 'manual-backbones-with-witness-preserving-gap-pack', backbones: backboneRoutes, fixedWitnessIndexes: fixedIndexes, routeLengths, proposals: generated.candidateProposals, witness: generated.witness },
      definition: candidate,
      proof: { method: 'complete-static-blocker-DAG', completeGuarantee: graph.completeGuarantee, removalSequence: graph.removalSequence, replay },
      designChecks,
      quality: { routeMetrics: quality.routeMetrics(puzzle), spaceUse: spaceQuality.analyzeSpaceFirstComposition(puzzle), dependency: quality.analyzeDependencies(lab) },
      fingerprints: { geometry: hash(puzzle), catalogContent: hash(catalog.catalogContentSignature(candidate)) },
      elapsedMs: +(performance.now() - started).toFixed(2),
    };
    writeFileSync(`${outputDir}/hybrid-candidate.json`, `${JSON.stringify(report, null, 2)}\n`);
    attempts.push({ seed, result: 'accepted-for-full-catalog-gate', arrows: puzzle.arrows.length, fingerprint: report.fingerprints.geometry, elapsedMs: report.elapsedMs });
    writeFileSync(`${outputDir}/attempts.json`, `${JSON.stringify({ schema: 'round17d-level11-attempts-v1', attempts }, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify({ accepted: true, seed, arrows: puzzle.arrows.length, grid: [width, height], fingerprint: report.fingerprints.geometry, openingMoves: generated.openingMoves, dependencyEdges: report.quality.dependency.edgeCount, dependencyDepth: report.quality.dependency.dependencyDepth, quality: report.quality.spaceUse, designChecks, elapsedMs: report.elapsedMs }, null, 2)}\n`);
    break;
  }
  if (!attempts.some(({ result }) => result === 'accepted-for-full-catalog-gate')) {
    writeFileSync(`${outputDir}/attempts.json`, `${JSON.stringify({ schema: 'round17d-level11-attempts-v1', attempts }, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify({ accepted: false, attempts }, null, 2)}\n`);
  }
} finally { await server.close(); }
