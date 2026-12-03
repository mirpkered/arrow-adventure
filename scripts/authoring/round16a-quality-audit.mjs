import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const outputPath = process.argv[2] ?? 'docs/round16a-baseline-quality.json';
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [catalog, quality, rules, audit, engine] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/stateAudit.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
  ]);
  const started = performance.now();
  const report = [];
  for (const entry of catalog.CURATED_LEVELS) {
    const lab = quality.asQualityLab(entry);
    const dependencies = quality.analyzeDependencies(lab);
    const routes = quality.routeMetrics(entry.puzzle);
    const devices = quality.analyzeDevices(entry, lab);
    const policies = ['uppermost', 'leftmost', 'nearest', 'exit-sweep', 'seeded-random', 'unlock-most', 'region-change'];
    const removalSequences = policies.map((policy, index) => quality.sampleRemovalTrace(lab, policy, 161600 + entry.number * 100 + index, dependencies.perArrow));
    const warnings = quality.qualityWarnings(routes, dependencies, devices, removalSequences);
    let solvability;
    if (entry.devices?.length && entry.puzzle.arrows.length <= catalog.MAX_EXACT_MECHANICS_CAMPAIGN_ARROWS) {
      const exact = engine.assertLabSolvable(lab);
      solvability = { method: 'exact-reachable-state-enumeration', complete: exact.deadlocks.length === 0 && exact.terminalStates === 1, states: exact.states, transitions: exact.transitions, deadlocks: exact.deadlocks.length };
    } else if (entry.devices?.length) {
      const cert = engine.certifyMonotonicMechanics(lab, entry.mechanicWitness);
      solvability = { method: 'monotonic-mechanics-certificate', complete: cert.completeGuarantee, witnessLength: cert.witness.length };
    } else {
      if (entry.puzzle.arrows.length <= audit.MAX_EXACT_AUDIT_ARROWS) {
        const exact = audit.auditReachableStates(entry.puzzle);
        solvability = { method: 'exact-reachable-state-enumeration', complete: exact.deadlocks.length === 0 && exact.terminalStates === 1, states: exact.reachableStates, transitions: exact.legalTransitions, deadlocks: exact.deadlocks.length };
      } else {
        const graph = audit.auditBlockerGraph(entry.puzzle);
        solvability = { method: 'static-blocker-DAG-certificate', complete: graph.completeGuarantee, witnessLength: graph.removalSequence.length };
      }
    }
    const fingerprint = createHash('sha256').update(catalog.catalogContentSignature(entry)).digest('hex');
    report.push({ level: entry.number, id: entry.id, title: entry.title, contentVersion: entry.contentVersion, fingerprint, quality: routes, dependencies, devices, solvability, qualityWarnings: warnings, removalOrderDiversity: quality.removalOrderDiversity(removalSequences), removalSequences });
    process.stderr.write(`audited ${entry.number}/20 ${entry.title}: ${entry.puzzle.arrows.length} arrows, ${dependencies.edgeCount} dependency links, ${removalSequences.length} sampled legal orders\n`);
  }
  const output = { schema: 'round16a-quality-audit-v1', generatedAtCommit: process.env.GIT_COMMIT ?? 'unresolved-local-source', campaignCount: catalog.CURATED_LEVELS.length, labCount: 10, trajectoryKind: 'Deterministic legal-play samples; not an exhaustive removal-state enumeration except where solvability explicitly says exact.', runtimeMs: Math.round(performance.now() - started), levels: report };
  writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`);
  process.stdout.write(`Wrote ${outputPath} (${report.length} levels) in ${output.runtimeMs} ms\n`);
} finally { await server.close(); }
