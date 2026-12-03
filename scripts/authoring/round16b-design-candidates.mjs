import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';

const seed = Number(process.argv[2] ?? 161601);
const tries = Number(process.argv[3] ?? 3);
const width = Number(process.argv[4] ?? 8);
const height = Number(process.argv[5] ?? width);
const lengths = (process.argv[6] ?? '7,6,5,4,4,3,3,2,2,1').split(',').map(Number);
const outputPath = process.argv[7] ?? 'docs/round16b-candidates.json';
const flags = new Set(process.argv.slice(8));
const allowDiagonals = flags.has('diagonal');
const requireLaterRoutesBlocked = !flags.has('independent');
const proposalsPerRoute = Number(process.env.ROUND16B_PROPOSALS ?? 50);
const packRestarts = Number(process.env.ROUND16B_RESTARTS ?? 2);
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [generator, quality, engine, labTypes, staticAudit] = await Promise.all([
    server.ssrLoadModule('/src/game/authoring/multiRegionWeave.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
    server.ssrLoadModule('/src/game/stateAudit.ts'),
  ]);
  const records = [];
  for (let candidateSeed = seed; candidateSeed < seed + tries; candidateSeed += 1) {
    const result = generator.generateMultiRegionWeave(width, height, 1, candidateSeed, {
      routeLengths: lengths, openingMoveCount: Math.max(3, Math.floor(lengths.length * 0.3)), proposalsPerRoute, packRestarts,
      spreadOpeningMoves: true, allowDiagonals, requireLaterRoutesBlocked,
    });
    if (!result) { records.push({ seed: candidateSeed, rejected: 'packing-failed' }); continue; }
    const lab = { id: 'design-nested-tangle-001', title: 'Nested Tangle', group: 'Design Lab', purpose: 'Independent winding routes', puzzle: result.level, devices: [] };
    try {
      let audit;
      if (lab.puzzle.arrows.length <= 16) {
        const exact = engine.assertLabSolvable(lab);
        audit = { method: 'exact-reachable-state-enumeration', states: exact.states, transitions: exact.transitions, initialActions: exact.initialActions, witness: exact.witness.map((entry) => entry.split(':', 1)[0]) };
      } else {
        const certificate = staticAudit.auditBlockerGraph(lab.puzzle);
        if (!certificate.completeGuarantee || certificate.removalSequence.length !== lab.puzzle.arrows.length) throw new Error('Static blocker-DAG certificate failed');
        let state = labTypes.initialLabState(lab);
        for (const id of certificate.removalSequence) {
          const move = engine.simulateLabMove(lab, state, id);
          if (move.kind === 'blocked') throw new Error(`Static certificate disagrees with runtime simulator for ${id}`);
          state = engine.transitionLab(state, id, move);
        }
        if (state.remaining.length) throw new Error('Static witness replay was incomplete');
        audit = { method: certificate.method, stateEnumeration: false, blockerEdges: certificate.blockerEdges, initialActions: certificate.initialLegalMoves.length, witness: certificate.removalSequence };
      }
      const geometry = quality.routeMetrics(result.level);
      const dependencies = quality.analyzeDependencies(lab);
      const traces = ['uppermost','leftmost','nearest','exit-sweep','seeded-random','unlock-most','region-change'].map((policy, index) => quality.sampleRemovalTrace(lab, policy, candidateSeed + index, dependencies.perArrow));
      const diversity = quality.removalOrderDiversity(traces);
      const score = geometry.meanDistinctNeighborsPerArrow * 2 + geometry.bendAssociatedContacts * 0.15
        + dependencies.arrowsWithMultipleBlockers * 0.2 + dependencies.arrowsUnlockingMultiple * 0.35
        + diversity * 5 + Math.min(geometry.spatiallyCoveredRegions3x3, 8) * 0.15
        - Math.max(...traces.map(trace => trace.longestForcedRun)) * 0.1;
      records.push({ seed: candidateSeed, score, witness: result.witness, plannedOpening: result.openingMoves, audit, geometry, dependencies, diversity, traces, puzzle: result.level });
    } catch (error) { records.push({ seed: candidateSeed, rejected: String(error) }); }
  }
  records.sort((a,b) => (b.score ?? -Infinity) - (a.score ?? -Infinity));
  writeFileSync(outputPath, `${JSON.stringify({schema:'round16b-independent-route-candidates-v1',generator:'multiRegionWeave-v1',routeFamily:allowDiagonals?'orthogonal-and-exact-45':'orthogonal',requireLaterRoutesBlocked,seed,tries,records},null,2)}\n`);
  console.log(JSON.stringify(records.map(({seed,score,rejected,geometry,dependencies,diversity,audit,traces})=>({seed,score,rejected,routeLengths:geometry?.routeLengths,turns:geometry?.turns?.total,coverage:geometry?.cellCoverage,regions:geometry?.spatiallyCoveredRegions3x3,neighbors:geometry?.meanDistinctNeighborsPerArrow,bendContacts:geometry?.bendAssociatedContacts,links:dependencies?.edgeCount,depth:dependencies?.dependencyDepth,multiBlockers:dependencies?.arrowsWithMultipleBlockers,unlocks:dependencies?.arrowsUnlockingMultiple,forced:Math.max(...(traces?.map(t=>t.longestForcedRun)??[0])),diversity,exactStates:audit?.states,initialActions:audit?.initialActions})),null,2));
} finally { await server.close(); }
