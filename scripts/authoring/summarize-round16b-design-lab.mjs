import { readFileSync, writeFileSync } from 'node:fs';

const previewDir = 'docs/previews/round-16b-design-lab';
const content = JSON.parse(readFileSync('src/game/designLab/content.json', 'utf8'));
const construction = {
  'design-nested-tangle-001': 'Deterministic diagonal-hook composition (seed 161630); independently generated routes, then frozen.',
  'design-interlocking-maze-001': 'Deterministic diagonal independent-route composition (seed 161722); manually selected from screened variants.',
  'design-branching-tangle-001': 'Hybrid: seed 161821 composition with four locally generated/refined routes (refinement seed 163910).',
  'design-locked-tangle-001': 'Hybrid: seed 161822 composition; countdown positions chosen before final local route refinement (refinement seed 163911).',
  'design-portal-tangle-001': 'Hybrid: seed 163802 independent-route composition; separated portal pair reserved and three routes locally refined (composition seed 163901).',
  'design-ultimate-knot-001': 'Hybrid: seed 163951 composition; mechanic placements planned with the layout; six locally refined routes (refinement seed 163952).',
};
const slugs = [
  'nested-tangle-001', 'interlocking-maze-001', 'branching-tangle-001',
  'locked-tangle-001', 'portal-tangle-001', 'ultimate-knot-001',
];

const levels = slugs.map((slug) => {
  const audit = JSON.parse(readFileSync(`${previewDir}/${slug}-audit.json`, 'utf8'));
  const authored = content.find((level) => level.id === audit.id);
  if (!authored) throw new Error(`Audit has no frozen content entry: ${audit.id}`);
  const q = audit.quality;
  const d = audit.dependencies;
  const traces = audit.traces ?? [];
  const witnessOutcomes = Array.isArray(audit.witnessOutcomes) ? audit.witnessOutcomes : [];
  const interactions = witnessOutcomes.filter((entry) => typeof entry === 'object');
  const outcomeCounts = {};
  for (const entry of interactions) outcomeCounts[entry.outcome] = (outcomeCounts[entry.outcome] ?? 0) + 1;
  const portalTraversals = interactions.filter((entry) => entry.portals?.length).length;
  return {
    id: audit.id,
    title: authored.title,
    group: authored.group,
    construction: construction[audit.id],
    fingerprint: audit.fingerprint,
    board: q.board,
    arrowCount: q.arrowCount,
    devices: authored.devices,
    validation: {
      method: audit.method,
      completeGuarantee: audit.completeGuarantee,
      exhaustive: audit.exact,
      ...(audit.exact ? { reachableStates: audit.states, legalTransitions: audit.transitions } : {}),
      witnessLength: Array.isArray(audit.witness) ? audit.witness.length : audit.witnessOutcomes.length,
      initialLegalActions: audit.initialActions,
      outcomeCounts,
      portalTraversalsInWitness: portalTraversals,
      countdownUnlocks: authored.devices.filter((device) => device.kind === 'countdown').map((device) => ({ id: device.id, value: device.initialCount, disappearsAfterSuccessfulRemovals: device.initialCount })),
    },
    geometry: {
      routeLengths: q.routeLengths,
      routeLengthBands: q.routeLengthBands,
      totalRouteLength: q.totalRouteLength,
      averageRouteLength: q.averageRouteLength,
      medianRouteLength: q.medianRouteLength,
      turns: q.turns,
      exitDirections: q.exitDirections,
      segmentDirectionEntropy: q.segmentDirectionEntropy,
      intersectionCoverage: q.intersectionCoverage,
      cellCoverage: q.cellCoverage,
      spatiallyCoveredRegions3x3: q.spatiallyCoveredRegions3x3,
      emptyRegions4x4: q.emptyRegions4x4,
      interleavedPairsHeuristic: q.interleavedPairs,
      distinctNeighborPairs: q.distinctNeighborPairs,
      meanDistinctNeighborsPerArrow: q.meanDistinctNeighborsPerArrow,
      bendAssociatedContacts: q.bendAssociatedContacts,
    },
    dependencies: {
      edgeDirection: d.edgeDirection,
      links: d.edgeCount,
      depth: d.dependencyDepth,
      arrowsWithMultipleBlockers: d.arrowsWithMultipleBlockers,
      arrowsUnlockingMultiple: d.arrowsUnlockingMultiple,
      crossRegionLinks: d.crossRegionDependencyLinks,
      componentCount: d.componentCount,
    },
    sampledLegalPlay: {
      kind: 'deterministic policy samples; not exhaustive and not a human-difficulty measure',
      policies: traces.length,
      meanForcedMoveRate: traces.length ? Number((traces.reduce((sum, trace) => sum + trace.forcedMoveRate, 0) / traces.length).toFixed(4)) : null,
      longestForcedRunObserved: traces.length ? Math.max(...traces.map((trace) => trace.longestForcedRun)) : null,
      meanChoiceCount: traces.length ? Number((traces.reduce((sum, trace) => sum + trace.meanChoices, 0) / traces.length).toFixed(3)) : null,
      meanRegionChanges: traces.length ? Number((traces.reduce((sum, trace) => sum + trace.regionChanges, 0) / traces.length).toFixed(2)) : null,
      removalOrderDiversity: audit.removalOrderDiversity,
    },
  };
});

const report = {
  schema: 'round16b-design-lab-quality-v1',
  source: 'frozen Design Lab content and renderer-generated offline audits',
  notes: [
    'Exact reachable-state counts are reported only for exhaustive audits.',
    'Static blocker-DAG and monotonic-mechanics validations are complete certificates, not state counts.',
    'Contact and interleaving measures are geometry heuristics; proximity does not prove visual or logical tangling.',
    'Removal-sequence results sample deterministic legal policies and do not predict human enjoyment.',
  ],
  levels,
};

writeFileSync('docs/round16b-final-quality.json', `${JSON.stringify(report, null, 2)}\n`);
console.log(`Wrote ${report.levels.length} frozen Design Lab records.`);
