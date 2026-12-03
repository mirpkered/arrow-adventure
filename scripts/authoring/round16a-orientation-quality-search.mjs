import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';

const number = Number(process.argv[2] ?? 15);
const attempts = Number(process.env.ROUND16A_ORIENTATION_ATTEMPTS ?? 1024);
const seed = Number(process.argv[3] ?? 161600 + number);
const outputPath = process.argv[4] ?? `docs/round16a-orientations-${number}.json`;
const targetInitialFraction = Number(process.argv[5] ?? 0.18);
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [catalog, search, quality, engine] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'), server.ssrLoadModule('/src/game/authoring/orientationQuality.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'), server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
  ]);
  const baseline = catalog.getCuratedLevel(number);
  const ranked = search.rankAcyclicOrientations(baseline.puzzle, seed, attempts, 16, targetInitialFraction);
  const accepted = [];
  const rejected = [];
  for (const orientation of ranked) {
    const puzzle = { ...baseline.puzzle, arrows: orientation.arrows };
    const candidate = { ...baseline, contentVersion: baseline.contentVersion + 1, puzzle };
    const lab = quality.asQualityLab(candidate);
    try { engine.validateLab(lab); } catch (error) { rejected.push({ attempt: orientation.attempt, stage: 'geometry-or-devices', reason: error.message }); continue; }
    let certificate;
    try { certificate = engine.certifyMonotonicMechanics(lab); }
    catch (error) { rejected.push({ attempt: orientation.attempt, stage: 'complete-certificate', reason: error.message }); continue; }
    if (!certificate.completeGuarantee || certificate.witness.length !== puzzle.arrows.length) { rejected.push({ attempt: orientation.attempt, stage: 'complete-certificate', reason: 'Incomplete witness certificate.' }); continue; }
    const dependencies = quality.analyzeDependencies(lab); const geometry = quality.routeMetrics(puzzle); const devices = quality.analyzeDevices(candidate, lab);
    const traces = ['uppermost', 'leftmost', 'nearest', 'exit-sweep', 'seeded-random', 'unlock-most', 'region-change'].map((policy, index) => quality.sampleRemovalTrace(lab, policy, seed + orientation.attempt + index, dependencies.perArrow));
    const warnings = quality.qualityWarnings(geometry, dependencies, devices, traces);
    accepted.push({
      level: number, id: baseline.id, title: baseline.title, seed, attempt: orientation.attempt,
      style: 'fixed-route-graph-ranked-orientation', score: orientation.score, metrics: orientation.metrics,
      geometry, dependencies, devices, trajectorySamples: traces,
      qualityWarnings: warnings, completeGuarantee: certificate.completeGuarantee,
      witness: certificate.witness, puzzle, devicesDefinition: candidate.devices,
      contentVersion: candidate.contentVersion,
    });
  }
  accepted.sort((a, b) => b.score - a.score || a.attempt - b.attempt);
  const output = {
    schema: 'round16a-orientation-candidate-report-v1',
    generator: 'fixed frozen route geometry; deterministic search over legal forward/reverse orientations; complete mechanic certificate required for accepted candidates',
    ranking: 'Orientation search changes arrowhead/tail direction and blocker graph only. It cannot improve route-shape interweaving by itself; candidate visuals require separate review.',
    level: number, seed, attempts, candidateCount: ranked.length, acceptedCount: accepted.length, rejected,
    candidates: accepted.slice(0, 16),
  };
  writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`);
  console.log(JSON.stringify({ outputPath, level: number, candidateCount: ranked.length, acceptedCount: accepted.length, top: accepted.slice(0, 5).map(({ attempt, score, metrics, qualityWarnings }) => ({ attempt, score, metrics, qualityWarnings })) }));
} finally { await server.close(); }
