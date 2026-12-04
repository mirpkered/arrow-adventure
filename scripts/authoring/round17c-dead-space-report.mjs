import { readFileSync, writeFileSync } from 'node:fs';

const baseline = JSON.parse(readFileSync('docs/round17c-baseline-quality.json', 'utf8'));
const final = JSON.parse(readFileSync('docs/round17c-final-quality.json', 'utf8'));
const r17b = JSON.parse(readFileSync('docs/round17b-final-quality.json', 'utf8'));
const audit = JSON.parse(readFileSync('docs/round17c-campaign-quality.json', 'utf8'));
const decisions = JSON.parse(readFileSync('docs/round17c-candidate-decisions.json', 'utf8'));
const byNumber = (records, getNumber = (record) => record.number) => new Map(records.map((record) => [getNumber(record), record]));
const base = byNumber(baseline.levels), after = byNumber(final.levels), proof = byNumber(audit.levels, (record) => record.level), priorPolicy = byNumber(r17b.levels, (record) => record.level);
const chosen = new Map(decisions.acceptedLevels.filter(({ number }) => number >= 8 && number <= 10).map((entry) => [entry.number, entry]));
const rounds = [8, 9, 10].map((number) => {
  const b = base.get(number), f = after.get(number), p = proof.get(number), decision = chosen.get(number);
  const before = b.metrics, next = f.metrics;
  return {
    number,
    id: f.id,
    title: f.title,
    grid: f.grid,
    versions: { before: b.contentVersion, final: f.contentVersion },
    fingerprints: { beforeGeometry: decision.previous.geometryFingerprint, finalGeometry: decision.final.geometryFingerprint, beforeCatalogContent: decision.previous.catalogContentFingerprint, finalCatalogContent: decision.final.catalogContentFingerprint },
    arrowChanges: decision.arrowChanges,
    metrics: {
      arrowCount: { before: before.arrowCount, final: next.arrowCount },
      totalRouteLength: { before: before.totalRouteLength, final: next.totalRouteLength, percentChange: +(((next.totalRouteLength / before.totalRouteLength) - 1) * 100).toFixed(2) },
      totalSegments: { before: before.totalSegments, final: next.totalSegments },
      occupiedIntersections: { before: before.occupiedIntersections, final: next.occupiedIntersections },
      usableIntersectionOccupancy: { before: before.intersectionOccupancy, final: next.intersectionOccupancy },
      cellCoverage: { before: before.cellCoverage, final: next.cellCoverage, percentagePointChange: +((next.cellCoverage - before.cellCoverage) * 100).toFixed(2) },
      largestEmptyRegion: { before: before.largestEmptyComponent, final: next.largestEmptyComponent },
      emptyComponentSizes: { before: before.emptyComponentSizes, final: next.emptyComponentSizes },
      straightArrows: { before: before.straightArrowCount, final: next.straightArrowCount },
      segmentsByDirection: { before: before.segmentsByDirection, final: next.segmentsByDirection },
      dynamicExitRayCells: { before: before.emptyCellsCrossedByExitRays, final: next.emptyCellsCrossedByExitRays },
    },
    logical: {
      dependencyLinks: { before: priorPolicy.get(number)?.dependencies?.edgeCount ?? null, final: p.dependencies.edgeCount },
      dependencyDepth: { before: priorPolicy.get(number)?.dependencies?.dependencyDepth ?? null, final: p.dependencies.dependencyDepth },
      initialLegalMoves: { before: priorPolicy.get(number)?.removalSequences?.[0]?.choiceCounts?.[0] ?? null, final: p.removalSequences[0].choiceCounts[0] },
      sampledOrderDisagreement: { before: priorPolicy.get(number)?.removalOrderDiversity ?? null, final: p.removalOrderDiversity },
      forcedMoveRateFinalSamples: p.removalSequences.map(({ forcedMoveRate }) => forcedMoveRate),
      longestForcedRunFinalSamples: p.removalSequences.map(({ longestForcedRun }) => longestForcedRun),
    },
    proof: p.solvability,
    witnessReplayed: decision.solvability.completeGuarantee === true && decision.solvability.witnessLength === next.arrowCount,
    physicalReview: 'pending',
  };
});
const report = {
  schema: 'round17c-dead-space-report-v1',
  baselineSourceRevision: decisions.sourceRevision,
  occupancyMethod: final.occupancyDefinition,
  gapMethod: final.gapDefinition,
  limitations: [final.limitation, 'Coverage and empty-component metrics are authoring prompts; they do not establish that every empty cell is undesirable or that the revised puzzle is more enjoyable.'],
  levels: rounds,
};
writeFileSync('docs/round17c-dead-space-report.json', `${JSON.stringify(report, null, 2)}\n`);
console.log(`Wrote docs/round17c-dead-space-report.json (${rounds.length} comparisons)`);
