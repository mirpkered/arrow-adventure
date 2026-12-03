import { createServer } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index < 0 ? fallback : args[index + 1];
};
const baselineSha = option('--baseline-sha', undefined);
const catalogPath = option('--catalog', 'src/game/adventure-catalog.json');
const outputPath = option('--output', 'docs/round17-final-quality.json');
const catalogText = baselineSha
  ? execFileSync('git', ['show', `${baselineSha}:src/game/adventure-catalog.json`], { encoding: 'utf8' })
  : readFileSync(catalogPath, 'utf8');
const catalogData = JSON.parse(catalogText);
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [catalog, quality, audit, engine, labTypes] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/stateAudit.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
  ]);
  const entries = catalogData.levels;
  if (entries.length !== 20 || entries.some((entry, index) => entry.number !== index + 1)) throw new Error('Expected twenty contiguous campaign entries.');
  const started = performance.now();
  const levels = [];
  for (const entry of entries) {
    const lab = quality.asQualityLab(entry);
    const geometry = quality.routeMetrics(entry.puzzle);
    const dependencies = quality.analyzeDependencies(lab);
    const devices = quality.analyzeDevices(entry, lab);
    const policies = ['uppermost', 'leftmost', 'nearest', 'exit-sweep', 'seeded-random', 'unlock-most', 'region-change'];
    const traces = policies.map((policy, index) => quality.sampleRemovalTrace(lab, policy, 170000 + entry.number * 100 + index, dependencies.perArrow));
    const fingerprint = createHash('sha256').update(catalog.catalogContentSignature(entry)).digest('hex');
    let solvability;
    let witness;
    if ((entry.devices?.length ?? 0) > 0 && entry.puzzle.arrows.length <= catalog.MAX_EXACT_MECHANICS_CAMPAIGN_ARROWS) {
      const exact = engine.assertLabSolvable(lab);
      solvability = { method: 'exact-reachable-state-enumeration', complete: exact.deadlocks.length === 0 && exact.terminalStates === 1, states: exact.states, transitions: exact.transitions, deadlocks: exact.deadlocks.length };
      witness = exact.witness.map((step) => typeof step === 'string' ? step.split(':', 1)[0] : step.arrowId);
    } else if ((entry.devices?.length ?? 0) > 0) {
      const cert = engine.certifyMonotonicMechanics(lab, entry.mechanicWitness);
      solvability = { method: cert.method, complete: cert.completeGuarantee, witnessLength: cert.witness.length };
      witness = cert.witness.map((step) => typeof step === 'string' ? step : step.arrowId);
    } else if (entry.puzzle.arrows.length <= audit.MAX_EXACT_AUDIT_ARROWS) {
      const exact = audit.auditReachableStates(entry.puzzle);
      solvability = { method: 'exact-reachable-state-enumeration', complete: exact.deadlocks.length === 0 && exact.terminalStates === 1, states: exact.reachableStates, transitions: exact.legalTransitions, deadlocks: exact.deadlocks.length };
      witness = exact.witness;
    } else {
      const graph = audit.auditBlockerGraph(entry.puzzle);
      solvability = { method: graph.method, complete: graph.completeGuarantee, witnessLength: graph.removalSequence.length, blockerLinks: graph.blockerEdges, dependencyDepth: graph.dependencyDepth };
      witness = graph.removalSequence;
    }
    if (!witness && !(entry.devices?.length)) witness = audit.auditBlockerGraph(entry.puzzle).removalSequence;
    if (!solvability.complete || witness?.length !== entry.puzzle.arrows.length) throw new Error(`Incomplete solvability result at level ${entry.number}`);
    const state = lab.devices.length ? labTypes.initialLabState(lab) : undefined;
    let replayState = state;
    const replay = [];
    for (const arrowId of witness) {
      if (replayState) {
        const move = engine.simulateLabMove(lab, replayState, arrowId);
        if (move.kind === 'blocked') throw new Error(`Witness replay blocked at level ${entry.number}, ${arrowId}`);
        replay.push({ arrowId, outcome: move.kind, portals: move.portals });
        replayState = engine.transitionLab(replayState, arrowId, move);
      } else replay.push({ arrowId, outcome: 'exit' });
    }
    if (replayState?.remaining.length) throw new Error(`Incomplete simulator replay at level ${entry.number}`);
    levels.push({
      number: entry.number, id: entry.id, title: entry.title, contentVersion: entry.contentVersion, fingerprint,
      grid: [entry.puzzle.width, entry.puzzle.height], arrowCount: entry.puzzle.arrows.length,
      mechanics: (entry.devices ?? []).map((device) => device.kind), geometry, dependencies, devices,
      openingMoves: traces[0]?.choiceCounts?.[0] ?? 0,
      trajectories: traces,
      sampledOrderDisagreement: quality.removalOrderDiversity(traces),
      solvability, witness: replay,
    });
  }
  const output = {
    schema: 'round17-campaign-quality-v1', sourceCatalog: baselineSha ? `git:${baselineSha}:src/game/adventure-catalog.json` : catalogPath,
    campaignCount: levels.length, trajectoryKind: 'Seven deterministic legal-play samples per level; these are not exhaustive reachable-state enumeration.',
    generatedAt: new Date().toISOString(), runtimeMs: Math.round(performance.now() - started), levels,
  };
  writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`);
  process.stdout.write(`Audited ${levels.length} campaign levels from ${catalogPath}; wrote ${outputPath} in ${output.runtimeMs} ms.\n`);
} finally { await server.close(); }
