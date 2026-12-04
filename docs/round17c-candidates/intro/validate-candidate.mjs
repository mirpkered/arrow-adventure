import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const root = process.cwd();
const candidatePath = `${root}/docs/round17c-candidates/intro/level-01-readable-candidate.json`;
const candidate = JSON.parse(readFileSync(candidatePath, 'utf8'));
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [rules, audit, quality] = await Promise.all([
    server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/stateAudit.ts'),
    server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts'),
  ]);
  const level = candidate.puzzle;
  rules.validateLevel(level);
  const exact = audit.auditReachableStates(level);
  if (!exact.exact || exact.deadlocks.length || exact.terminalStates !== 1) throw new Error(`Exact audit did not prove complete solvability: ${JSON.stringify(exact)}`);
  const witness = rules.solveLevel(level);
  if (!witness || witness.length !== level.arrows.length) throw new Error('No complete witness.');
  let remaining = [...level.arrows];
  for (const id of witness) {
    const arrow = remaining.find((item) => item.id === id);
    const stationary = remaining.filter((item) => item.id !== id);
    const result = rules.simulateMove(arrow, stationary, level.width, level.height, level.grid);
    if (!result.ok) throw new Error(`Witness replay failed at ${id}.`);
    remaining = stationary;
  }
  const graph = audit.auditBlockerGraph(level);
  const report = {
    schema: 'round17c-intro-candidate-validation-v1',
    candidatePath: 'docs/round17c-candidates/intro/level-01-readable-candidate.json',
    puzzleFingerprint: createHash('sha256').update(JSON.stringify(level)).digest('hex'),
    arrowCount: level.arrows.length,
    exactEnumeration: { reachableStates: exact.reachableStates, legalTransitions: exact.legalTransitions, terminalStates: exact.terminalStates, deadlocks: exact.deadlocks.length, complete: true },
    witness: { length: witness.length, ids: witness, simulatorReplay: true },
    blockerDag: { edges: graph.edgeCount, depth: graph.dependencyDepth, initialMoves: graph.initialLegalMoves, complete: graph.completeGuarantee },
    spaceUse: quality.analyzeSpaceFirstComposition(level),
    decision: candidate.status,
    reason: 'Candidate is a deliberate readability experiment, but its two regular dependency chains and larger open regions reduce the shared-board tangle. It is not an improvement over the dense original as a complete puzzle composition; the active Level 1 is retained.'
  };
  writeFileSync(`${root}/docs/round17c-candidates/intro/level-01-readable-candidate-validation.json`, `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
} finally { await server.close(); }
