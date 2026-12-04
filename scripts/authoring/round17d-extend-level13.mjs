import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const base = JSON.parse(readFileSync('docs/round17d-candidates/level-13/local-repack-candidate.json', 'utf8'));
const maxSeeds = Math.max(1, Number(process.env.ROUND17D_REPACK_SEEDS ?? 2));
const addedRouteLengths = [3, 3];
const number = 13;
const output = 'docs/round17d-candidates/level-13/local-repack-v2-candidate.json';
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });

try {
  const [catalog, weave, rules, engine, quality, space] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'),
    server.ssrLoadModule('/src/game/authoring/multiRegionWeave.ts'),
    server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts'),
  ]);
  const source = catalog.CURATED_LEVELS[number - 1];
  const witness = base.construction.finalWitness ?? base.construction.witness ?? base.definition.mechanicWitness;
  const fixedOrder = witness.map((id) => base.definition.puzzle.arrows.find((arrow) => arrow.id === id));
  if (fixedOrder.some((arrow) => !arrow)) throw new Error('The fixed route witness does not match the saved core');
  const fixedRoutes = fixedOrder.map((arrow, index) => ({ index, arrow }));
  const routeLengths = [...fixedOrder.map((arrow) => arrow.path.length - 1), ...addedRouteLengths];
  const attempts = [];

  for (let seed = 17213132; seed < 17213132 + maxSeeds; seed += 1) {
    const started = performance.now();
    const generated = weave.generateMultiRegionWeave(10, 10, number, seed, {
      routeLengths, openingMoveCount: 4, proposalsPerRoute: 72, packRestarts: 3,
      spreadOpeningMoves: false, allowDiagonals: true, requireLaterRoutesBlocked: false,
      reservedDevicePoints: base.definition.devices.map(({ at }) => at), fixedRoutes,
    });
    if (!generated) {
      attempts.push({ seed, result: 'bounded-local-gap-pack-failed', elapsedMs: +(performance.now() - started).toFixed(1) });
      continue;
    }

    const puzzle = { ...generated.level, grid: base.definition.puzzle.grid };
    try { rules.validateLevel(puzzle); } catch (error) {
      attempts.push({ seed, result: 'geometry-rejected', error: String(error), elapsedMs: +(performance.now() - started).toFixed(1) });
      continue;
    }
    const candidate = {
      ...source, contentVersion: source.contentVersion + 1,
      designNote: 'Round 17D local hybrid refinement: preserve the device-first Level 13 core routes, then pack additional short independent routes into remaining local gaps around the black-hole approach.',
      authoringSeed: seed, puzzle, devices: base.definition.devices,
    };
    const lab = { id: candidate.id, title: candidate.title, group: 'Round 17D', purpose: candidate.designNote, puzzle, devices: candidate.devices };
    let proof;
    try { proof = engine.certifyMonotonicMechanics(lab, generated.witness); } catch (error) {
      attempts.push({ seed, result: 'complete-mechanics-proof-rejected', error: String(error), elapsedMs: +(performance.now() - started).toFixed(1) });
      continue;
    }
    candidate.mechanicWitness = proof.witness.map(({ arrowId }) => arrowId);
    try { catalog.validateCuratedLevels(catalog.CURATED_LEVELS.map((entry) => entry.number === number ? candidate : entry)); } catch (error) {
      attempts.push({ seed, result: 'full-campaign-gate-rejected', error: String(error), elapsedMs: +(performance.now() - started).toFixed(1) });
      continue;
    }

    const dependency = quality.analyzeDependencies(lab);
    const report = {
      schema: 'round17d-level13-local-repack-v1', sourceRevision: base.sourceRevision,
      status: 'complete-proof-and-full-catalog-gate-passed; visual-review-pending', seed,
      construction: { preservedArrowIds: fixedOrder.map(({ id }) => id), addedRouteLengths, witness: candidate.mechanicWitness, candidateProposals: generated.candidateProposals, elapsedMs: +(performance.now() - started).toFixed(1) },
      definition: candidate, proof,
      quality: { space: space.analyzeSpaceFirstComposition(puzzle), routeMetrics: quality.routeMetrics(puzzle), dependency },
      fingerprint: hash(puzzle),
    };
    writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`);
    attempts.push({ seed, result: 'complete-candidate', arrows: puzzle.arrows.length, fingerprint: report.fingerprint, elapsedMs: report.construction.elapsedMs });
    process.stdout.write(`${JSON.stringify({ accepted: true, number, seed, arrows: puzzle.arrows.length, proof: proof.method, dependencyEdges: dependency.edgeCount, cellCoverage: report.quality.space.cellCoverage, largestEmptyRegion: report.quality.space.largestEmptyComponent, fingerprint: report.fingerprint, elapsedMs: report.construction.elapsedMs }, null, 2)}\n`);
    break;
  }
writeFileSync('docs/round17d-candidates/level-13/local-repack-v2-attempts.json', `${JSON.stringify({ schema: 'round17d-level13-local-repack-attempts-v1', routeAdditions: addedRouteLengths, attempts }, null, 2)}\n`);
  if (!attempts.some(({ result }) => result === 'complete-candidate')) process.stdout.write(`${JSON.stringify({ accepted: false, attempts }, null, 2)}\n`);
} finally { await server.close(); }
