import { segmentDistance } from '../geometry';
import { analyzeLevel, buildExitBlockers, exitDirection, simulateMove } from '../rules';
import { measureComposition } from '../density';
import { simulateLabMove } from '../mechanicsLab/engine';
import { initialLabState, type LabLevel, type LabState } from '../mechanicsLab/types';
import type { Arrow, CuratedLevel, Level, Point } from '../types';
import { analyzeSpaceFirstComposition } from './spaceFirstQuality';

export type RemovalPolicy = 'uppermost' | 'leftmost' | 'nearest' | 'exit-sweep' | 'seeded-random' | 'unlock-most' | 'region-change';
export type RemovalTrace = {
  policy: RemovalPolicy;
  seed?: number;
  sequence: string[];
  choiceCounts: number[];
  newlyLegalByStep: number[];
  newlyLegalArrowIdsByStep: string[][];
  newlyLegalRegionsByStep: string[][];
  regionChanges: number;
  forcedMoves: number;
  forcedMoveRate: number;
  longestForcedRun: number;
  meanChoices: number;
  medianChoices: number;
};

/** Pairwise ordering disagreement across sampled legal traces (normalized 0–1). */
export function removalOrderDiversity(traces: readonly Pick<RemovalTrace, 'sequence'>[]): number {
  let disagreement = 0;
  let compared = 0;
  for (let left = 0; left < traces.length; left += 1) for (let right = left + 1; right < traces.length; right += 1) {
    const leftPosition = new Map(traces[left].sequence.map((id, index) => [id, index]));
    const rightPosition = new Map(traces[right].sequence.map((id, index) => [id, index]));
    const common = traces[left].sequence.filter((id) => rightPosition.has(id));
    for (let a = 0; a < common.length; a += 1) for (let b = a + 1; b < common.length; b += 1) {
      disagreement += Number((leftPosition.get(common[a])! - leftPosition.get(common[b])!) * (rightPosition.get(common[a])! - rightPosition.get(common[b])!) < 0);
      compared += 1;
    }
  }
  return compared ? +(disagreement / compared).toFixed(4) : 0;
}

const directions = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'] as const;
const pointKey = (point: Point) => `${point.x},${point.y}`;
const arrowCentroid = (arrow: Arrow) => arrow.path.reduce((sum, point) => ({ x: sum.x + point.x / arrow.path.length, y: sum.y + point.y / arrow.path.length }), { x: 0, y: 0 });
const midpoint = (arrow: Arrow) => arrowCentroid(arrow);

export function asQualityLab(entry: CuratedLevel): LabLevel {
  const kinds = new Set(entry.devices?.map(({ kind }) => kind) ?? []);
  const group: LabLevel['group'] = kinds.has('portal') ? 'Portals' : kinds.has('hole') ? 'Black Holes' : 'Countdown Blockers';
  return { id: entry.id, title: entry.title, group, purpose: entry.mechanicIntroduction ?? entry.designNote, puzzle: entry.puzzle, devices: entry.devices ?? [] };
}

export function routeMetrics(level: Level) {
  const base = analyzeLevel(level);
  const lengths = base.pathLengths.slice().sort((a, b) => a - b);
  const turns = base.turnCounts.slice().sort((a, b) => a - b);
  const vertexSet = new Set(level.arrows.flatMap(({ path }) => path.map(pointKey)));
  const cells = new Set<string>();
  const segmentDirections: Record<string, number> = Object.fromEntries(directions.map((direction) => [direction, 0]));
  let segmentCount = 0;
  const routeRegions: Record<string, number> = {};
  const cellRegions = new Set<string>();
  const cellRegions4 = new Set<string>();
  const tailRegions = new Map<string, number>();
  const headRegions = new Map<string, number>();
  for (const arrow of level.arrows) {
    const tailRegion = regionOf(arrow.path[0], level.width, level.height);
    const headRegion = regionOf(arrow.path.at(-1)!, level.width, level.height);
    tailRegions.set(tailRegion, (tailRegions.get(tailRegion) ?? 0) + 1);
    headRegions.set(headRegion, (headRegions.get(headRegion) ?? 0) + 1);
    const regions = new Set<string>();
    for (let i = 1; i < arrow.path.length; i += 1) {
      const a = arrow.path[i - 1]; const b = arrow.path[i];
      const dx = Math.sign(b.x - a.x); const dy = Math.sign(b.y - a.y);
      const index = directions.findIndex((direction) => direction === directionOf(dx, dy));
      if (index >= 0) segmentDirections[directions[index]] += 1;
      segmentCount += 1;
      const span = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(2, Math.ceil(span * 4));
      for (let step = 0; step <= steps; step += 1) {
        const t = step / steps; const x = a.x + (b.x - a.x) * t; const y = a.y + (b.y - a.y) * t;
        cells.add(`${Math.max(0, Math.min(level.width - 1, Math.floor(x)))}:${Math.max(0, Math.min(level.height - 1, Math.floor(y)))}`);
        const region = regionOf({ x, y }, level.width, level.height);
        regions.add(region); cellRegions.add(region);
        cellRegions4.add(regionOfSize({ x, y }, level.width, level.height, 4));
      }
    }
    routeRegions[arrow.id] = regions.size;
  }
  const metrics = base;
  const counts = [...Object.values(segmentDirections)];
  const total = counts.reduce((sum, count) => sum + count, 0);
  const directionEntropy = total ? -counts.reduce((sum, count) => count ? sum + (count / total) * Math.log2(count / total) : sum, 0) : 0;
  const directionUniformity = total ? directionEntropy / 3 : 0;
  const avg = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
  const median = (values: number[]) => values.length ? values[Math.floor((values.length - 1) / 2)] : 0;
  const empties = Array.from({ length: 16 }, (_, id) => id).filter((id) => !cellRegions4.has(`${id % 4}:${Math.floor(id / 4)}`)).length;
  const segmentContactPairs = new Set<string>();
  const neighborIds: Record<string, Set<string>> = Object.fromEntries(level.arrows.map(({ id }) => [id, new Set<string>()]));
  let closeContacts = 0; let parallelContacts = 0; let bendContacts = 0;
  for (let i = 0; i < level.arrows.length; i += 1) for (let j = i + 1; j < level.arrows.length; j += 1) {
    const left = level.arrows[i]; const right = level.arrows[j];
    let pairContacts = 0; let pairBends = 0; let pairParallel = 0;
    for (let li = 1; li < left.path.length; li += 1) for (let ri = 1; ri < right.path.length; ri += 1) {
      const la = left.path[li - 1], lb = left.path[li], ra = right.path[ri - 1], rb = right.path[ri];
      if (segmentDistance({ a: la, b: lb }, { a: ra, b: rb }) > 1.5) continue;
      pairContacts += 1; closeContacts += 1;
      const lv = { x: lb.x - la.x, y: lb.y - la.y }, rv = { x: rb.x - ra.x, y: rb.y - ra.y };
      if (Math.abs(lv.x * rv.y - lv.y * rv.x) < 1e-8) pairParallel += 1;
      if (li > 1 && !sameVector(left.path[li - 2], la, lb) || ri > 1 && !sameVector(right.path[ri - 2], ra, rb)) pairBends += 1;
    }
    if (pairContacts) { segmentContactPairs.add(`${left.id}|${right.id}`); neighborIds[left.id].add(right.id); neighborIds[right.id].add(left.id); }
    parallelContacts += pairParallel; bendContacts += pairBends;
  }
  const exitDirections: Record<string, number> = {};
  for (const arrow of level.arrows) { const exit = exitDirection(arrow); const name = directionOf(Math.sign(exit.x), Math.sign(exit.y)); exitDirections[name] = (exitDirections[name] ?? 0) + 1; }
  return {
    board: [level.width, level.height], arrowCount: level.arrows.length,
    spaceUse: analyzeSpaceFirstComposition(level),
    totalRouteLength: +metrics.pathLengths.reduce((sum, length) => sum + length, 0).toFixed(3),
    routeLengths: metrics.pathLengths.map((n) => +n.toFixed(3)).sort((a, b) => a - b),
    routeLengthBands: { short: lengths.filter((n) => n <= 4).length, medium: lengths.filter((n) => n > 4 && n <= 14).length, long: lengths.filter((n) => n > 14).length },
    averageRouteLength: +avg(metrics.pathLengths).toFixed(3), medianRouteLength: +median(lengths).toFixed(3), shortestRoute: lengths[0] ?? 0, longestRoute: lengths.at(-1) ?? 0,
    turns: { total: metrics.turnCounts.reduce((sum, n) => sum + n, 0), average: +avg(metrics.turnCounts).toFixed(3), distribution: turns },
    segmentCount, segmentDirections, exitDirections, segmentDirectionEntropy: +directionEntropy.toFixed(3), segmentDirectionUniformity: +directionUniformity.toFixed(3),
    tailRegions: Object.fromEntries([...tailRegions].sort(([left], [right]) => left.localeCompare(right))),
    headRegions: Object.fromEntries([...headRegions].sort(([left], [right]) => left.localeCompare(right))),
    occupiedIntersections: vertexSet.size, intersectionCoverage: +(vertexSet.size / ((level.width + 1) * (level.height + 1))).toFixed(4),
    sampledOccupiedCells: cells.size, cellCoverage: +(cells.size / (level.width * level.height)).toFixed(4),
    spatiallyCoveredRegions3x3: cellRegions.size, emptyRegions4x4: empties,
    routesCrossingRegionCounts: routeRegions,
    interleavedPairs: metrics.interleavedPairs, interleavedPairsPerArrow: +(metrics.interleavedPairs / level.arrows.length).toFixed(3),
    distinctNeighborPairs: segmentContactPairs.size, meanDistinctNeighborsPerArrow: +(Object.values(neighborIds).reduce((sum, set) => sum + set.size, 0) / level.arrows.length).toFixed(3),
    closeSegmentContacts: closeContacts, parallelContacts, bendAssociatedContacts: bendContacts,
    neighborIdsByArrow: Object.fromEntries(Object.entries(neighborIds).map(([id, set]) => [id, [...set].sort()])),
    existingMetricBlockerLinks: metrics.blockingDependencies, existingMetricDependencyDepth: metrics.dependencyDepth,
    occupancyRatio: +metrics.occupancyRatio.toFixed(4), adjacentGridPathRatio: +measureComposition(level).adjacentGridPathRatio.toFixed(4),
  };
}

export function analyzeDevices(level: CuratedLevel, lab: LabLevel) {
  const devices = level.devices ?? [];
  const points = devices.map((device) => device.at);
  const pairDistances: number[] = [];
  for (let i = 0; i < points.length; i += 1) for (let j = i + 1; j < points.length; j += 1) pairDistances.push(Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y));
  const byRow = groupCount(points.map(({ y }) => y)); const byColumn = groupCount(points.map(({ x }) => x));
  const lineages = [];
  for (let i = 0; i < devices.length; i += 1) for (let j = i + 1; j < devices.length; j += 1) for (let k = j + 1; k < devices.length; k += 1) {
    if (collinear(devices[i].at, devices[j].at, devices[k].at)) lineages.push([devices[i].id, devices[j].id, devices[k].id]);
  }
  const routeInteractions = lab.puzzle.arrows.map((arrow) => {
    const result = simulateLabMove(lab, { remaining: [arrow.id] }, arrow.id, lab.puzzle.arrows.length);
    return { arrowId: arrow.id, kind: result.kind, portals: result.portals, absorbed: result.kind === 'absorbed' };
  });
  const portalCoverage = routeInteractions.filter(({ portals }) => portals.length).map(({ arrowId, portals }) => ({ arrowId, entry: portals[0], direction: directionOf(Math.sign(exitDirection(lab.puzzle.arrows.find((a) => a.id === arrowId)!).x), Math.sign(exitDirection(lab.puzzle.arrows.find((a) => a.id === arrowId)!).y)) }));
  return {
    count: devices.length, devices: devices.map((device) => ({ id: device.id, kind: device.kind, at: device.at, normalized: [+((device.at.x / level.puzzle.width).toFixed(3)), +((device.at.y / level.puzzle.height).toFixed(3))], initialCount: device.kind === 'countdown' ? device.initialCount : undefined, partner: device.kind === 'portal' ? device.partner : undefined })),
    minimumSeparation: pairDistances.length ? +Math.min(...pairDistances).toFixed(3) : null,
    meanSeparation: pairDistances.length ? +(pairDistances.reduce((a, b) => a + b, 0) / pairDistances.length).toFixed(3) : null,
    maximumRowConcentration: Math.max(0, ...byRow.values()), maximumColumnConcentration: Math.max(0, ...byColumn.values()), collinearDeviceTriples: lineages,
    routeInteractionCounts: { portalRoutes: portalCoverage.length, uniquePortalArrows: new Set(portalCoverage.map(({ arrowId }) => arrowId)).size, portalEntries: [...new Set(portalCoverage.map(({ entry }) => entry))], portalDirections: [...new Set(portalCoverage.map(({ direction }) => direction))], absorptionRoutes: routeInteractions.filter(({ absorbed }) => absorbed).length },
    portalRoutes: portalCoverage,
    countdownObstructions: devices.filter((device) => device.kind === 'countdown').map((device) => {
      const blocked = lab.puzzle.arrows.filter((arrow) => simulateLabMove(lab, { remaining: [arrow.id] }, arrow.id, 0).blockedBy === device.id).map(({ id }) => id);
      return { id: device.id, blockedArrowIdsAtStart: blocked };
    }),
  };
}

export function analyzeDependencies(lab: LabLevel) {
  const arrows = lab.puzzle.arrows; const edges: Array<{ blockedArrow: string; blockingArrow: string }> = [];
  const noCountdown = { ...lab, devices: lab.devices.filter((device) => device.kind !== 'countdown') };
  if (lab.devices.length === 0) {
    const blockers = buildExitBlockers(lab.puzzle);
    for (const [blockedArrow, blockingArrows] of blockers) for (const blockingArrow of blockingArrows) edges.push({ blockedArrow, blockingArrow });
  } else for (const arrow of arrows) for (const other of arrows) {
    if (arrow.id === other.id) continue;
    const result = simulateLabMove(noCountdown, { remaining: [arrow.id, other.id] }, arrow.id, arrows.length);
    if (result.kind === 'blocked' && result.blockedBy === other.id) edges.push({ blockedArrow: arrow.id, blockingArrow: other.id });
  }
  const blockedBy = new Map(arrows.map(({ id }) => [id, new Set<string>()])); const unlocks = new Map(arrows.map(({ id }) => [id, new Set<string>()]));
  for (const edge of edges) { blockedBy.get(edge.blockedArrow)!.add(edge.blockingArrow); unlocks.get(edge.blockingArrow)!.add(edge.blockedArrow); }
  const depMap = Object.fromEntries([...blockedBy].map(([id, set]) => [id, [...set]]));
  const fanIn = [...blockedBy.values()].map((set) => set.size); const fanOut = [...unlocks.values()].map((set) => set.size);
  // Longest path is well-defined for a DAG. Kahn's algorithm also reports
  // cycles explicitly instead of returning a plausible-looking depth.
  const indegree = new Map(arrows.map(({ id }) => [id, 0]));
  for (const { blockingArrow } of edges) indegree.set(blockingArrow, indegree.get(blockingArrow)! + 1);
  const queue = arrows.filter(({ id }) => indegree.get(id) === 0).map(({ id }) => id).sort();
  const depths = new Map(arrows.map(({ id }) => [id, 0]));
  let visited = 0;
  while (queue.length) {
    const id = queue.shift()!; visited += 1;
    for (const blocker of blockedBy.get(id)!) {
      depths.set(blocker, Math.max(depths.get(blocker)!, depths.get(id)! + 1));
      indegree.set(blocker, indegree.get(blocker)! - 1);
      if (indegree.get(blocker) === 0) { queue.push(blocker); queue.sort(); }
    }
  }
  const hasCycle = visited !== arrows.length;
  const components = undirectedComponents(arrows.map(({ id }) => id), edges.map(({ blockedArrow, blockingArrow }) => [blockedArrow, blockingArrow] as const));
  const regions = new Map(arrows.map((arrow) => [arrow.id, regionOf(midpoint(arrow), lab.puzzle.width, lab.puzzle.height)]));
  const crossRegionEdges = edges.filter(({ blockedArrow, blockingArrow }) => regions.get(blockedArrow) !== regions.get(blockingArrow));
  const dependencyDepth = Math.max(0, ...depths.values());
  return { edgeDirection: 'blockedArrow → blockingArrow (the blocked arrow needs the other arrow removed first)', edgeCount: edges.length, edges,
    fanIn: distribution(fanIn), fanOut: distribution(fanOut), arrowsWithMultipleBlockers: fanIn.filter((n) => n > 1).length,
    arrowsUnlockingMultiple: fanOut.filter((n) => n > 1).length, dependencyDepth, hasCycle, topologicallyOrderedArrowCount: visited,
    dependencyDepthFraction: +(dependencyDepth / Math.max(1, arrows.length)).toFixed(3), crossRegionDependencyLinks: crossRegionEdges.length,
    components: components.map((component) => component.length), componentCount: components.length,
    perArrow: Object.fromEntries(arrows.map(({ id }) => [id, { blockers: depMap[id], unlocks: [...unlocks.get(id)!], depth: depths.get(id) ?? 0 }])) };
}

/** Design warnings are diagnostic prompts, never substitutes for visual review or solvability validation. */
export function qualityWarnings(geometry: ReturnType<typeof routeMetrics>, dependencies: ReturnType<typeof analyzeDependencies>, devices: ReturnType<typeof analyzeDevices>, traces: RemovalTrace[]): string[] {
  const warnings: string[] = [];
  if (dependencies.hasCycle) warnings.push(`dependency-cycle:${geometry.arrowCount - dependencies.topologicallyOrderedArrowCount}-unresolved-arrows`);
  if (dependencies.componentCount > 1) warnings.push(`dependency-components:${dependencies.componentCount}`);
  if (dependencies.dependencyDepthFraction >= 0.55) warnings.push(`deep-serial-dependency-chain:${dependencies.dependencyDepth}/${geometry.arrowCount}`);
  if (dependencies.crossRegionDependencyLinks < Math.min(3, Math.floor(geometry.arrowCount / 8))) warnings.push(`few-cross-region-dependencies:${dependencies.crossRegionDependencyLinks}`);
  if (geometry.meanDistinctNeighborsPerArrow < 1.5) warnings.push(`sparse-distinct-route-neighbors:${geometry.meanDistinctNeighborsPerArrow}`);
  const directionMax = Math.max(0, ...Object.values(geometry.exitDirections));
  if (directionMax / Math.max(1, geometry.arrowCount) >= 0.6) warnings.push(`exit-direction-dominance:${directionMax}/${geometry.arrowCount}`);
  if (devices.collinearDeviceTriples.length) warnings.push(`collinear-device-triples:${devices.collinearDeviceTriples.length}`);
  if (devices.count > 2 && Math.max(devices.maximumRowConcentration, devices.maximumColumnConcentration) / devices.count >= 0.6) warnings.push('device-row-or-column-concentration');
  if (devices.countdownObstructions.some(({ blockedArrowIdsAtStart }) => blockedArrowIdsAtStart.length === 0)) warnings.push('countdown-device-has-no-demonstrated-blocked-route');
  if (devices.devices.some(({ kind }) => kind === 'hole') && devices.routeInteractionCounts.absorptionRoutes === 0) warnings.push('black-hole-has-no-authored-head-first-route');
  if (devices.devices.some(({ kind }) => kind === 'portal')
    && (devices.routeInteractionCounts.uniquePortalArrows < 2 || devices.routeInteractionCounts.portalEntries.length < 2)) warnings.push('portal-pair-has-limited-authored-involvement');
  const observedForcedRuns = Math.max(0, ...traces.map(({ longestForcedRun }) => longestForcedRun));
  if (geometry.arrowCount >= 12 && observedForcedRuns >= Math.max(5, Math.ceil(geometry.arrowCount * 0.2))) warnings.push(`sampled-forced-run:${observedForcedRuns}`);
  const meanContact = geometry.closeSegmentContacts / Math.max(1, geometry.arrowCount);
  if (meanContact < 3) warnings.push(`low-close-contact-count:${meanContact.toFixed(2)}-per-arrow`);
  return warnings;
}

export function sampleRemovalTrace(lab: LabLevel, policy: RemovalPolicy, seed = 1, dependencyMap?: ReturnType<typeof analyzeDependencies>['perArrow']): RemovalTrace {
  const initial = initialLabState(lab); let state = initial; let previousId: string | undefined;
  let priorLegal = new Set<string>(); let previousRegion = '';
  const sequence: string[] = []; const choiceCounts: number[] = []; const newlyLegalByStep: number[] = []; const newlyLegalArrowIdsByStep: string[][] = []; const newlyLegalRegionsByStep: string[][] = []; let regionChanges = 0; let forcedMoves = 0; let forcedRun = 0; let longestForcedRun = 0;
  const random = seededRandom(seed);
  const dependencies = dependencyMap ?? analyzeDependencies(lab).perArrow;
  while (state.remaining.length) {
    const legal = state.remaining.flatMap((id) => {
      if (lab.devices.length === 0) {
        const arrow = lab.puzzle.arrows.find((candidate) => candidate.id === id)!;
        const move = simulateMove(arrow, lab.puzzle.arrows.filter((candidate) => state.remaining.includes(candidate.id) && candidate.id !== id), lab.puzzle.width, lab.puzzle.height, lab.puzzle.grid);
        return move.ok ? [{ id }] : [];
      }
      const move = simulateLabMove(lab, state, id);
      return move.kind === 'blocked' ? [] : [{ id }];
    });
    if (!legal.length) throw new Error(`${lab.id} has no legal move in a sampled trajectory (${policy})`);
    choiceCounts.push(legal.length);
    if (legal.length === 1) { forcedMoves += 1; forcedRun += 1; longestForcedRun = Math.max(longestForcedRun, forcedRun); } else forcedRun = 0;
    const legalIds = new Set(legal.map(({ id }) => id));
    const newlyLegalIds = [...legalIds].filter((id) => !priorLegal.has(id) && id !== previousId).sort();
    newlyLegalByStep.push(newlyLegalIds.length); newlyLegalArrowIdsByStep.push(newlyLegalIds);
    newlyLegalRegionsByStep.push([...new Set(newlyLegalIds.map((id) => regionOf(midpoint(lab.puzzle.arrows.find((arrow) => arrow.id === id)!), lab.puzzle.width, lab.puzzle.height)))].sort());
    const selected = chooseMove(lab, legal, policy, random, previousId, state, dependencies);
    const item = lab.puzzle.arrows.find(({ id }) => id === selected.id)!; const region = regionOf(midpoint(item), lab.puzzle.width, lab.puzzle.height);
    if (previousRegion && region !== previousRegion) regionChanges += 1;
    previousRegion = region; previousId = item.id; priorLegal = legalIds;
    sequence.push(selected.id); state = { remaining: state.remaining.filter((id) => id !== selected.id) };
  }
  const sorted = [...choiceCounts].sort((a, b) => a - b); const meanChoices = choiceCounts.reduce((a, b) => a + b, 0) / Math.max(1, choiceCounts.length);
  return { policy, seed: policy === 'seeded-random' ? seed : undefined, sequence, choiceCounts, newlyLegalByStep, newlyLegalArrowIdsByStep, newlyLegalRegionsByStep, regionChanges, forcedMoves, forcedMoveRate: +(forcedMoves / Math.max(1, choiceCounts.length)).toFixed(4), longestForcedRun: longestForcedRun, meanChoices: +meanChoices.toFixed(3), medianChoices: sorted[Math.floor((sorted.length - 1) / 2)] ?? 0 };
}

function chooseMove(lab: LabLevel, legal: Array<{ id: string }>, policy: RemovalPolicy, random: () => number, previous: string | undefined, state: LabState, dependencies: ReturnType<typeof analyzeDependencies>['perArrow']) {
  const arrowById = new Map(lab.puzzle.arrows.map((arrow) => [arrow.id, arrow]));
  const sort = (score: (a: Arrow, b: Arrow) => number) => [...legal].sort((a, b) => score(arrowById.get(a.id)!, arrowById.get(b.id)!) || a.id.localeCompare(b.id))[0];
  if (policy === 'uppermost') return sort((a, b) => Math.min(...a.path.map(({ y }) => y)) - Math.min(...b.path.map(({ y }) => y)) || Math.min(...a.path.map(({ x }) => x)) - Math.min(...b.path.map(({ x }) => x)));
  if (policy === 'leftmost') return sort((a, b) => Math.min(...a.path.map(({ x }) => x)) - Math.min(...b.path.map(({ x }) => x)) || Math.min(...a.path.map(({ y }) => y)) - Math.min(...b.path.map(({ y }) => y)));
  if (policy === 'exit-sweep') return sort((a, b) => directionOrder(a) - directionOrder(b) || a.id.localeCompare(b.id));
  if (policy === 'seeded-random') return legal[Math.floor(random() * legal.length)];
  if (policy === 'nearest' && previous) {
    const from = midpoint(arrowById.get(previous)!);
    return sort((a, b) => distance(from, midpoint(a)) - distance(from, midpoint(b)));
  }
  if (policy === 'region-change') {
    const lastRegion = previous ? regionOf(midpoint(arrowById.get(previous)!), lab.puzzle.width, lab.puzzle.height) : '';
    return [...legal].sort((a, b) => Number(regionOf(midpoint(arrowById.get(a.id)!), lab.puzzle.width, lab.puzzle.height) === lastRegion) - Number(regionOf(midpoint(arrowById.get(b.id)!), lab.puzzle.width, lab.puzzle.height) === lastRegion)
      || regionOf(midpoint(arrowById.get(a.id)!), lab.puzzle.width, lab.puzzle.height).localeCompare(regionOf(midpoint(arrowById.get(b.id)!), lab.puzzle.width, lab.puzzle.height))
      || a.id.localeCompare(b.id))[0];
  }
  if (policy === 'unlock-most') {
    const remaining = new Set(state.remaining);
    return [...legal].sort((a, b) => projectedUnlocks(b.id, remaining, dependencies) - projectedUnlocks(a.id, remaining, dependencies) || a.id.localeCompare(b.id))[0];
  }
  return legal[0];
}

function projectedUnlocks(id: string, current: Set<string>, dependencies: ReturnType<typeof analyzeDependencies>['perArrow']): number {
  return [...current].filter((candidate) => candidate !== id
    && dependencies[candidate].blockers.includes(id)
    && dependencies[candidate].blockers.every((blocker) => blocker === id || !current.has(blocker))).length;
}

function directionOrder(arrow: Arrow): number { const direction = exitDirection(arrow); return ((Math.atan2(direction.y, direction.x) / (Math.PI / 4) + 8) % 8 + 0.5 | 0) % 8; }
function directionOf(dx: number, dy: number): string { return (['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'] as const)[((Math.atan2(dy, dx) / (Math.PI / 4) + 8) % 8 + 0.5 | 0) % 8]; }
function regionOf(point: Point, width: number, height: number): string { return `${Math.min(2, Math.floor(point.x / Math.max(1, width) * 3))}:${Math.min(2, Math.floor(point.y / Math.max(1, height) * 3))}`; }
function regionOfSize(point: Point, width: number, height: number, size: number): string { return `${Math.min(size - 1, Math.floor(point.x / Math.max(1, width) * size))}:${Math.min(size - 1, Math.floor(point.y / Math.max(1, height) * size))}`; }
function distance(a: Point, b: Point): number { return Math.hypot(a.x - b.x, a.y - b.y); }
function sameVector(a: Point, b: Point, c: Point): boolean { return Math.sign(b.x - a.x) === Math.sign(c.x - b.x) && Math.sign(b.y - a.y) === Math.sign(c.y - b.y); }
function groupCount(values: number[]): Map<number, number> { const result = new Map<number, number>(); for (const value of values) result.set(value, (result.get(value) ?? 0) + 1); return result; }
function collinear(a: Point, b: Point, c: Point): boolean { return Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) < 1e-8; }
function distribution(values: number[]) { const result: Record<number, number> = {}; for (const value of values) result[value] = (result[value] ?? 0) + 1; return result; }
function undirectedComponents(ids: string[], edges: ReadonlyArray<readonly [string, string]>) { const adj = new Map(ids.map((id) => [id, new Set<string>()])); for (const [a, b] of edges) { adj.get(a)?.add(b); adj.get(b)?.add(a); } const seen = new Set<string>(); const output: string[][] = []; for (const id of ids) { if (seen.has(id)) continue; const todo = [id]; const component: string[] = []; seen.add(id); while (todo.length) { const at = todo.pop()!; component.push(at); for (const other of adj.get(at)!) if (!seen.has(other)) { seen.add(other); todo.push(other); } } output.push(component); } return output; }
function seededRandom(seed: number) { let value = seed >>> 0; return () => { value += 0x6d2b79f5; let mixed = value; mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1); mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61); return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296; }; }
