import { exitDirection, movementMayCollideWithArrow, simulateMove, validateArrow } from '../rules';
import type { Arrow, Level, Point } from '../types';

export type OrientationQualityCandidate = {
  arrows: Arrow[];
  witness: string[];
  attempt: number;
  score: number;
  metrics: {
    initialMoves: number;
    dependencyLinks: number;
    dependencyDepth: number;
    maximumDepthFraction: number;
    crossRegionLinks: number;
    arrowsWithMultipleBlockers: number;
    arrowsUnlockingMultiple: number;
    componentCount: number;
    exitDirectionCounts: Record<string, number>;
  };
};

/**
 * Deterministically explores legal forward/reverse orientations of fixed
 * authored routes. A result is only an offline candidate; callers must run
 * the applicable full certificate with its real devices and inspect renders.
 */
export function rankAcyclicOrientations(level: Level, seed: number, attempts = 1024, keep = 12, targetInitialFraction = 0.18): OrientationQualityCandidate[] {
  if (!Number.isInteger(attempts) || attempts < 1 || !Number.isInteger(keep) || keep < 1
    || !Number.isFinite(targetInitialFraction) || targetInitialFraction < 0 || targetInitialFraction > 1) {
    throw new Error('Orientation quality-search limits are invalid');
  }
  const count = level.arrows.length;
  const variants = level.arrows.map((arrow) => [arrow, { ...arrow, path: [...arrow.path].reverse() }] as const);
  const masks = variants.map((pair, index) => pair.map((variant) => {
    try { validateArrow(variant, level.width, level.height, level.number, level.grid); } catch { return undefined; }
    let mask = 0n;
    for (let other = 0; other < count; other += 1) {
      if (other === index || !movementMayCollideWithArrow(variant, level.arrows[other], level.width, level.height, level.grid)) continue;
      if (!simulateMove(variant, [level.arrows[other]], level.width, level.height, level.grid).ok) mask |= 1n << BigInt(other);
    }
    return mask;
  }));
  const all = (1n << BigInt(count)) - 1n;
  const targetInitial = Math.max(1, Math.round(count * targetInitialFraction));
  const candidates = new Map<string, OrientationQualityCandidate>();

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const random = seededRandom(seed + Math.imul(attempt, 0x9e3779b9));
    let removed = 0n; let initialMoves = 0; const selected = new Map<number, number>(); const witness: string[] = [];
    while (removed !== all) {
      const eligible: Array<{ arrowIndex: number; variantIndex: number; blockers: bigint; tie: number }> = [];
      for (let index = 0; index < count; index += 1) {
        if ((removed & (1n << BigInt(index))) !== 0n) continue;
        for (let orientation = 0; orientation < 2; orientation += 1) {
          const blockers = masks[index][orientation];
          if (blockers !== undefined && (blockers & removed) === blockers) eligible.push({ arrowIndex: index, variantIndex: orientation, blockers, tie: random() });
        }
      }
      if (!eligible.length) break;
      const safe = eligible.filter(({ blockers }) => blockers === 0n);
      const dependent = eligible.filter(({ blockers }) => blockers !== 0n);
      const choices = initialMoves < targetInitial && safe.length ? safe : dependent.length ? dependent : safe;
      if (!choices.length) break;
      // Prefer shallow/multi-choice structure: a small blocker set is enough
      // to create a relation, while strongly chained orientations receive less
      // weight. Random seeded ties explore route directions reproducibly.
      const weights = choices.map(({ blockers }) => blockers === 0n ? 1 : 1 / (1 + Math.min(5, popcount(blockers)) * 0.35));
      const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
      let selection = random() * weightTotal; let chosen = choices[0];
      for (let index = 0; index < choices.length; index += 1) { selection -= weights[index]; if (selection <= 0) { chosen = choices[index]; break; } }
      selected.set(chosen.arrowIndex, chosen.variantIndex);
      removed |= 1n << BigInt(chosen.arrowIndex); initialMoves += Number(chosen.blockers === 0n);
      witness.push(level.arrows[chosen.arrowIndex].id);
    }
    if (removed !== all || initialMoves === 0) continue;
    const arrows = level.arrows.map((_, index) => variants[index][selected.get(index)!]);
    const metrics = dependencyMetrics(arrows, masks, selected, level.width, level.height);
    const score = scoreMetrics(metrics, count, targetInitial);
    const key = arrows.map((arrow, index) => arrow.path === level.arrows[index].path ? '0' : '1').join('');
    const current = candidates.get(key);
    if (!current || score > current.score) candidates.set(key, { arrows, witness, attempt, score: +score.toFixed(4), metrics });
  }
  return [...candidates.values()].sort((left, right) => right.score - left.score || left.attempt - right.attempt).slice(0, keep);
}

function dependencyMetrics(arrows: Arrow[], masks: Array<Array<bigint | undefined>>, selected: Map<number, number>, width: number, height: number) {
  const blockers = arrows.map((_, index) => masks[index][selected.get(index)!]!);
  const unlocks = arrows.map(() => 0);
  let dependencyLinks = 0; let crossRegionLinks = 0;
  const regions = arrows.map((arrow) => region(centroid(arrow), width, height));
  for (let arrow = 0; arrow < arrows.length; arrow += 1) for (let blocker = 0; blocker < arrows.length; blocker += 1) {
    if ((blockers[arrow] & (1n << BigInt(blocker))) === 0n) continue;
    dependencyLinks += 1; unlocks[blocker] += 1;
    if (regions[arrow] !== regions[blocker]) crossRegionLinks += 1;
  }
  const indegree = arrows.map(() => 0); const outgoing = blockers.map((mask) => mask);
  for (let arrow = 0; arrow < arrows.length; arrow += 1) for (let blocker = 0; blocker < arrows.length; blocker += 1) if ((blockers[arrow] & (1n << BigInt(blocker))) !== 0n) indegree[blocker] += 1;
  const queue = indegree.flatMap((value, index) => value === 0 ? [index] : []); const depths = arrows.map(() => 0); let visited = 0;
  while (queue.length) {
    const arrow = queue.shift()!; visited += 1;
    for (let blocker = 0; blocker < arrows.length; blocker += 1) {
      if ((outgoing[arrow] & (1n << BigInt(blocker))) === 0n) continue;
      depths[blocker] = Math.max(depths[blocker], depths[arrow] + 1);
      indegree[blocker] -= 1; if (indegree[blocker] === 0) queue.push(blocker);
    }
  }
  const parent = arrows.map((_, index) => index);
  const root = (index: number): number => { while (parent[index] !== index) { parent[index] = parent[parent[index]]; index = parent[index]; } return index; };
  for (let arrow = 0; arrow < arrows.length; arrow += 1) for (let blocker = 0; blocker < arrows.length; blocker += 1) if ((blockers[arrow] & (1n << BigInt(blocker))) !== 0n) parent[root(arrow)] = root(blocker);
  const exitDirectionCounts: Record<string, number> = {};
  for (const arrow of arrows) { const direction = exitDirection(arrow); const name = `${Math.sign(direction.x)},${Math.sign(direction.y)}`; exitDirectionCounts[name] = (exitDirectionCounts[name] ?? 0) + 1; }
  const rootCounts = new Set(arrows.map((_, index) => root(index))).size;
  return {
    initialMoves: blockers.filter((mask) => mask === 0n).length, dependencyLinks, dependencyDepth: visited === arrows.length ? Math.max(0, ...depths) : arrows.length,
    maximumDepthFraction: visited === arrows.length ? Math.max(0, ...depths) / Math.max(1, arrows.length) : 1,
    crossRegionLinks, arrowsWithMultipleBlockers: blockers.filter((mask) => popcount(mask) > 1).length,
    arrowsUnlockingMultiple: unlocks.filter((value) => value > 1).length, componentCount: rootCounts, exitDirectionCounts,
  };
}

function scoreMetrics(metrics: OrientationQualityCandidate['metrics'], count: number, targetInitial: number): number {
  const directionCounts = Object.values(metrics.exitDirectionCounts);
  const entropy = directionCounts.length ? -directionCounts.reduce((sum, n) => sum + (n / count) * Math.log2(n / count), 0) : 0;
  return metrics.crossRegionLinks / count * 3
    + metrics.arrowsWithMultipleBlockers / count * 2
    + metrics.arrowsUnlockingMultiple / count * 2
    + entropy
    - metrics.maximumDepthFraction * 4
    - Math.abs(metrics.initialMoves - targetInitial) / count * 5
    - Math.max(0, metrics.componentCount - 2) * 0.5;
}

function centroid(arrow: Arrow): Point { return arrow.path.reduce((sum, point) => ({ x: sum.x + point.x / arrow.path.length, y: sum.y + point.y / arrow.path.length }), { x: 0, y: 0 }); }
function region(point: Point, width: number, height: number): string { return `${Math.min(2, Math.floor(point.x / width * 3))}:${Math.min(2, Math.floor(point.y / height * 3))}`; }
function popcount(mask: bigint): number { let remaining = mask; let count = 0; while (remaining) { remaining &= remaining - 1n; count += 1; } return count; }
function seededRandom(seed: number): () => number { let value = seed >>> 0; return () => { value += 0x6d2b79f5; let mixed = value; mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1); mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61); return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296; }; }
