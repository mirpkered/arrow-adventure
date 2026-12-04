import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const baseline = JSON.parse(readFileSync('docs/archive/round-17d-before-campaign-completion/adventure-catalog.json', 'utf8'));
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
const sha = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

try {
  const [catalog, rules, engine, quality, spaceQuality, stateAudit, labTypes] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'),
    server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts'),
    server.ssrLoadModule('/src/game/stateAudit.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
  ]);
  const summarize = (entry, includeProof = true) => {
    const puzzle = entry.puzzle;
    const route = quality.routeMetrics(puzzle);
    const space = spaceQuality.analyzeSpaceFirstComposition(puzzle);
    const lab = { id: entry.id, title: entry.title, group: 'Adventure campaign', purpose: entry.mechanicIntroduction ?? entry.designNote ?? '', puzzle, devices: entry.devices ?? [] };
    const dependency = quality.analyzeDependencies(lab);
    const deviceTypes = [...new Set((entry.devices ?? []).map(({ kind }) => kind))];
    let proof;
    let witness;
    if (!includeProof) {
      proof = { method: 'not-run-baseline-quality-only', complete: false, witnessReplayed: false };
    } else if (deviceTypes.length) {
      proof = puzzle.arrows.length <= catalog.MAX_EXACT_MECHANICS_CAMPAIGN_ARROWS
        ? engine.assertLabSolvable(lab)
        : engine.certifyMonotonicMechanics(lab, entry.mechanicWitness);
      witness = entry.mechanicWitness?.length === puzzle.arrows.length
        ? [...entry.mechanicWitness]
        : puzzle.arrows.length <= catalog.MAX_EXACT_MECHANICS_CAMPAIGN_ARROWS
          ? proof.witness.map((step) => typeof step === 'string' ? step.split(':')[0] : step.arrowId)
          : proof.witness.map(({ arrowId }) => arrowId);
      let state = labTypes.initialLabState(lab);
      for (const id of witness) {
        const move = engine.simulateLabMove(lab, state, id);
        if (move.kind === 'blocked') throw new Error(`${entry.id}/${id} witness replay blocked by ${move.blockedBy}`);
        state = engine.transitionLab(state, id, move);
      }
      if (state.remaining.length) throw new Error(`${entry.id} witness replay left ${state.remaining.length} arrows`);
      proof = {
        method: puzzle.arrows.length <= catalog.MAX_EXACT_MECHANICS_CAMPAIGN_ARROWS ? 'exact-reachable-state-audit' : proof.method,
        complete: puzzle.arrows.length <= catalog.MAX_EXACT_MECHANICS_CAMPAIGN_ARROWS ? proof.deadlocks.length === 0 && proof.terminalStates === 1 : proof.completeGuarantee,
        states: puzzle.arrows.length <= catalog.MAX_EXACT_MECHANICS_CAMPAIGN_ARROWS ? proof.states : undefined,
        transitions: puzzle.arrows.length <= catalog.MAX_EXACT_MECHANICS_CAMPAIGN_ARROWS ? proof.transitions : undefined,
        deadlocks: proof.deadlocks?.length ?? 0,
        initialMoves: puzzle.arrows.length <= catalog.MAX_EXACT_MECHANICS_CAMPAIGN_ARROWS ? proof.initialActions : proof.initialLegalMoves.length,
        absorptionArrows: puzzle.arrows.length <= catalog.MAX_EXACT_MECHANICS_CAMPAIGN_ARROWS ? proof.absorptionWitnesses : proof.absorptionArrows,
        portalInteractions: puzzle.arrows.length <= catalog.MAX_EXACT_MECHANICS_CAMPAIGN_ARROWS ? proof.portalWitnesses : proof.portalInteractions,
        countdownUnlocks: puzzle.arrows.length <= catalog.MAX_EXACT_MECHANICS_CAMPAIGN_ARROWS ? proof.countdownUnlocks : proof.countdownUnlocks,
        witnessReplayed: true,
      };
    } else {
      proof = stateAudit.auditBlockerGraph(puzzle);
      witness = proof.removalSequence;
      let remaining = [...puzzle.arrows];
      for (const id of witness) {
        const moving = remaining.find(({ id: candidate }) => candidate === id);
        if (!moving) throw new Error(`${entry.id}/${id} missing from ordinary witness`);
        const move = rules.simulateMove(moving, remaining.filter(({ id: candidate }) => candidate !== id), puzzle.width, puzzle.height, puzzle.grid);
        if (!move.ok) throw new Error(`${entry.id}/${id} ordinary witness replay blocked`);
        remaining = remaining.filter(({ id: candidate }) => candidate !== id);
      }
      if (remaining.length || !proof.completeGuarantee) throw new Error(`${entry.id} static proof or witness is incomplete`);
      proof = { method: proof.method, complete: proof.completeGuarantee, arrowCount: puzzle.arrows.length, dependencyCycles: proof.dependencyCycles.length, witnessReplayed: true };
    }
    return {
      number: entry.number,
      id: entry.id,
      title: entry.title,
      grid: [puzzle.width, puzzle.height],
      arrows: puzzle.arrows.length,
      contentVersion: entry.contentVersion,
      fingerprint: sha(puzzle),
      catalogFingerprint: sha(catalog.catalogContentSignature(entry)),
      mechanicTypes: deviceTypes,
      proof,
      quality: {
        totalSegments: space.totalSegments,
        totalRouteLength: space.totalRouteLength,
        routeLengths: route.routeLengthDistribution,
        straightArrowCount: space.straightArrowCount,
        segmentsByDirection: space.segmentsByDirection,
        occupiedIntersections: space.occupiedIntersections,
        usableIntersections: space.usableIntersections,
        intersectionOccupancy: space.intersectionOccupancy,
        occupiedCells: space.occupiedCells,
        availableCells: space.availableCells,
        cellCoverage: space.cellCoverage,
        largestEmptyComponent: space.largestEmptyComponent,
        emptyComponentSizes: space.emptyComponentSizes,
        interleavedPairs: route.interleavedPairs,
        distinctNeighborPairs: route.distinctNeighborPairs,
        dependencyEdges: dependency.edgeCount,
        dependencyDepth: dependency.dependencyDepth,
        crossRegionDependencyLinks: dependency.crossRegionDependencyLinks,
      },
      witness,
    };
  };

  catalog.validateCuratedLevels();
  const previousByNumber = new Map(baseline.levels.map((entry) => [entry.number, entry]));
  const finalEntries = [];
  for (const entry of catalog.CURATED_LEVELS) {
    process.stdout.write(`Auditing Level ${entry.number}: complete proof and gameplay witness\n`);
    finalEntries.push(summarize(entry));
  }
  const baselineEntries = baseline.levels.map((entry) => summarize(entry, false));
  const changes = finalEntries.filter((entry) => entry.fingerprint !== baselineEntries[entry.number - 1].fingerprint).map((entry) => ({
    number: entry.number,
    before: baselineEntries[entry.number - 1],
    after: entry,
  }));
  if (finalEntries.length !== 20) throw new Error(`Expected twenty campaign entries; found ${finalEntries.length}`);
  if ([5, 6, 7, 8, 9, 10].some((number) => finalEntries[number - 1].fingerprint !== baselineEntries[number - 1].fingerprint)) throw new Error('Frozen Levels 5–10 changed during Round 17D');
  if (JSON.stringify(catalog.CURATED_LEVELS[16].devices.filter(({ kind }) => kind === 'portal').map(({ id, at }) => [id, at])) !== JSON.stringify(previousByNumber.get(17).devices.filter(({ kind }) => kind === 'portal').map(({ id, at }) => [id, at]))) throw new Error('Approved Level 17 portal positions changed');
  const report = {
    schema: 'round17d-final-quality-v1',
    startingProductionSha: '6aa2fa4043e9c8c46845bcb30720a5f911b2d6b8',
    campaignCount: finalEntries.length,
    changedLevels: changes.map(({ number }) => number),
    allCompleteProofsAndWitnessesReplayed: finalEntries.every(({ proof }) => proof.complete && proof.witnessReplayed),
    frozenLevels5to10: true,
    approvedLevel17PortalPositionsPreserved: true,
    levels: finalEntries,
    changedLevelComparisons: changes,
  };
  writeFileSync('docs/round17d-baseline-quality.json', `${JSON.stringify({
    schema: 'round17d-baseline-quality-v1',
    sourceRevision: '6aa2fa4043e9c8c46845bcb30720a5f911b2d6b8',
    metricScope: 'geometry-and-design-quality-only; proof results are in round17d-final-quality.json',
    levels: baselineEntries.map(({ number, id, title, grid, arrows, contentVersion, fingerprint, catalogFingerprint, mechanicTypes, quality }) => ({ number, id, title, grid, arrows, contentVersion, fingerprint, catalogFingerprint, mechanicTypes, quality })),
  }, null, 2)}\n`);
  writeFileSync('docs/round17d-final-quality.json', `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync('docs/round17d-campaign-status.json', `${JSON.stringify({
    schema: 'round17d-campaign-status-v1',
    startingProductionSha: '6aa2fa4043e9c8c46845bcb30720a5f911b2d6b8',
    permanentLevels: 20,
    changedThisRound: [12, 14, 16],
    frozenApprovedLevels: [5, 6, 7, 8, 9, 10],
    reviewedAndRetainedIntroductoryLevels: [1, 2, 3, 4],
    reviewedAndRetainedLevels: [13, 15, 17],
    notReconstructedThisRound: [11, 13, 15, 17, 18, 19, 20],
    levels: finalEntries.map(({ number, id, title, grid, arrows, contentVersion, fingerprint, mechanicTypes, proof }) => ({ number, id, title, grid, arrows, contentVersion, fingerprint, mechanicTypes, proofMethod: proof.method, complete: proof.complete, changedThisRound: [12, 14, 16].includes(number) })),
  }, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify({ levels: finalEntries.length, changed: changes.map(({ number }) => number), allCompleteProofsAndWitnessesReplayed: report.allCompleteProofsAndWitnessesReplayed, output: 'docs/round17d-final-quality.json' }, null, 2)}\n`);
} finally {
  await server.close();
}
