import { movementMayCollideWithArrow, simulateMove, validateArrow } from '../rules';
import type { Arrow, Level } from '../types';

/**
 * Offline authoring aid: chooses each route's forward/reverse orientation so
 * that static obstacle dependencies form a DAG. It never changes geometry.
 * The checked-in catalog remains frozen; runtime play does not call this.
 */
export function orientRoutesForAcyclicDependencies(level: Level, seed: number, initialMoveFraction = 0.45): Arrow[] | undefined {
  const random = seededRandom(seed);
  const variants = level.arrows.map((arrow) => [arrow, { ...arrow, path: [...arrow.path].reverse() }] as const);
  const blockers = variants.map((pair, index) => pair.map((variant) => {
    try { validateArrow(variant, level.width, level.height, level.number, level.grid); } catch { return undefined; }
    return new Set(level.arrows.flatMap((other, otherIndex) => {
      if (index === otherIndex) return [];
      return simulateMove(variant, [other], level.width, level.height, level.grid).ok ? [] : [other.id];
    }));
  }));

  const idealInitial = Math.max(1, Math.floor(level.arrows.length * initialMoveFraction));
  const maximumInitial = Math.max(idealInitial, Math.ceil(level.arrows.length * 0.6));
  const maximumSearchNodes = 25000;
  let searchNodes = 0;
  const search = (assigned: Map<number, Arrow>, removed: Set<string>, initialCount: number): Map<number, Arrow> | undefined => {
    if (assigned.size === level.arrows.length) return assigned;
    if (++searchNodes > maximumSearchNodes) return undefined;
    const eligible = variants.flatMap((pair, index) => assigned.has(index) ? [] : pair
      .map((arrow, orientation) => ({ index, arrow, blockers: blockers[index][orientation] }))
      .filter((choice): choice is { index: number; arrow: Arrow; blockers: Set<string> } => Boolean(choice.blockers))
      .filter(({ blockers: dependencies }) => [...dependencies].every((id) => removed.has(id)))
      .filter(({ blockers: dependencies }) => dependencies.size > 0 || initialCount < maximumInitial)
      .map((choice) => ({ ...choice, rank: random() })));
    // Prefer to establish a useful set of opening moves, then favor genuine
    // dependencies on already cleared routes. Seeded ties keep the choice stable.
    eligible.sort((left, right) => {
      const leftZero = left.blockers.size === 0; const rightZero = right.blockers.size === 0;
      if (initialCount < idealInitial && leftZero !== rightZero) return leftZero ? -1 : 1;
      if (initialCount >= idealInitial && leftZero !== rightZero) return leftZero ? 1 : -1;
      return right.blockers.size - left.blockers.size || right.rank - left.rank;
    });
    for (const candidate of eligible) {
      const nextAssigned = new Map(assigned); nextAssigned.set(candidate.index, candidate.arrow);
      const nextRemoved = new Set(removed); nextRemoved.add(candidate.arrow.id);
      const result = search(nextAssigned, nextRemoved, initialCount + Number(candidate.blockers.size === 0));
      if (result) return result;
      if (searchNodes > maximumSearchNodes) break;
    }
    return undefined;
  };
  const result = search(new Map(), new Set(), 0);
  return result ? level.arrows.map((_, index) => result.get(index)!) : undefined;
}

export type MemoizedOrientationResult = {
  arrows?: Arrow[];
  completeSearch: boolean;
  visitedStates: number;
};

export type RandomizedOrientationResult = {
  arrows?: Arrow[];
  attempts: number;
  blockerMatrixSimulations: number;
};

/**
 * Scalable offline orientation search for large boards. It builds the same
 * pairwise blocker relation with the gameplay simulator, then performs
 * bounded randomized sink-peeling attempts. A returned route set is only a
 * candidate; callers must still run `auditBlockerGraph` as the proof. Failure
 * to find an orientation is explicitly not proof that none exists.
 */
export function orientLargeRoutesForAcyclicDependencies(
  level: Level,
  seed: number,
  maxAttempts = 512,
  maximumInitialMoveFraction = 0.6,
): RandomizedOrientationResult {
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1
    || !Number.isFinite(maximumInitialMoveFraction) || maximumInitialMoveFraction < 0 || maximumInitialMoveFraction > 1) {
    throw new Error('Large orientation search limits are invalid');
  }
  const count = level.arrows.length;
  const variants = level.arrows.map((arrow) => [arrow, { ...arrow, path: [...arrow.path].reverse() }] as const);
  let blockerMatrixSimulations = 0;
  const blockerMasks = variants.map((pair, index) => pair.map((variant) => {
    try { validateArrow(variant, level.width, level.height, level.number, level.grid); } catch { return undefined; }
    let mask = 0n;
    for (let otherIndex = 0; otherIndex < count; otherIndex += 1) {
      if (index === otherIndex) continue;
      if (!movementMayCollideWithArrow(variant, level.arrows[otherIndex], level.width, level.height, level.grid)) continue;
      blockerMatrixSimulations += 1;
      if (!simulateMove(variant, [level.arrows[otherIndex]], level.width, level.height, level.grid).ok) {
        mask |= 1n << BigInt(otherIndex);
      }
    }
    return mask;
  }));
  const allRemoved = (1n << BigInt(count)) - 1n;
  const maximumInitial = Math.max(1, Math.ceil(count * maximumInitialMoveFraction));
  const targetInitial = Math.max(1, Math.floor(count * Math.min(0.2, maximumInitialMoveFraction)));
  const random = seededRandom(seed);

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    let removed = 0n;
    let initialMoves = 0;
    const selected = new Map<number, Arrow>();
    while (removed !== allRemoved) {
      const eligible: Array<{ index: number; orientation: number; blockers: bigint }> = [];
      for (let index = 0; index < count; index += 1) {
        if ((removed & (1n << BigInt(index))) !== 0n) continue;
        for (let orientation = 0; orientation < 2; orientation += 1) {
          const blockers = blockerMasks[index][orientation];
          if (blockers === undefined || (blockers & removed) !== blockers) continue;
          if (blockers === 0n && initialMoves >= maximumInitial) continue;
          eligible.push({ index, orientation, blockers });
        }
      }
      if (eligible.length === 0) break;
      const open = eligible.filter(({ blockers }) => blockers === 0n);
      const preferOpen = initialMoves < targetInitial && open.length > 0;
      const dependent = eligible.filter(({ blockers }) => blockers !== 0n);
      const choices = preferOpen ? open : dependent.length > 0 ? dependent : eligible;
      // Bias toward constraints that establish a useful dependency chain,
      // while allowing lower-blocker choices so randomized restarts can
      // escape greedy dead ends.
      const weights = choices.map(({ blockers }) => 1 + Math.min(10, popcount(blockers)));
      const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
      let selection = random() * weightTotal;
      let choice = choices[0];
      for (let index = 0; index < choices.length; index += 1) {
        selection -= weights[index];
        if (selection <= 0) { choice = choices[index]; break; }
      }
      selected.set(choice.index, variants[choice.index][choice.orientation]);
      removed |= 1n << BigInt(choice.index);
      initialMoves += Number(choice.blockers === 0n);
    }
    if (removed === allRemoved && initialMoves > 0 && initialMoves <= maximumInitial) {
      return { arrows: level.arrows.map((_, index) => selected.get(index)!), attempts: attempt, blockerMatrixSimulations };
    }
  }
  return { attempts: maxAttempts, blockerMatrixSimulations };
}

/**
 * Larger offline authoring variant. It memoizes removed-arrow subsets rather
 * than exploring every permutation of the same removal set. `completeSearch`
 * is false only when the explicit state budget was reached; callers must not
 * interpret that case as proof that no valid orientation exists.
 */
export function orientRoutesForAcyclicDependenciesMemoized(
  level: Level,
  seed: number,
  maxSearchStates = 100_000,
  maximumInitialMoveFraction = 0.6,
): MemoizedOrientationResult {
  if (!Number.isInteger(maxSearchStates) || maxSearchStates < 1
    || !Number.isFinite(maximumInitialMoveFraction) || maximumInitialMoveFraction < 0 || maximumInitialMoveFraction > 1) {
    throw new Error('Memoized orientation limits are invalid');
  }
  const random = seededRandom(seed);
  const count = level.arrows.length;
  const variants = level.arrows.map((arrow) => [arrow, { ...arrow, path: [...arrow.path].reverse() }] as const);
  const blockerMasks = variants.map((pair, index) => pair.map((variant) => {
    try { validateArrow(variant, level.width, level.height, level.number, level.grid); } catch { return undefined; }
    let mask = 0n;
    for (let otherIndex = 0; otherIndex < count; otherIndex += 1) {
      if (index === otherIndex) continue;
      const other = level.arrows[otherIndex];
      if (!simulateMove(variant, [other], level.width, level.height, level.grid).ok) mask |= 1n << BigInt(otherIndex);
    }
    return mask;
  }));
  const allRemoved = (1n << BigInt(count)) - 1n;
  const maximumInitial = Math.max(1, Math.ceil(count * maximumInitialMoveFraction));
  const idealInitial = Math.max(1, Math.floor(count * Math.min(0.4, maximumInitialMoveFraction)));
  const failed = new Set<string>();
  const selected = new Map<number, Arrow>();
  let visitedStates = 0;
  let budgetExceeded = false;
  const search = (removed: bigint, initialMoves: number): boolean => {
    if (removed === allRemoved) return initialMoves > 0;
    const stateKey = `${removed.toString(36)}:${initialMoves}`;
    if (failed.has(stateKey)) return false;
    if (visitedStates >= maxSearchStates) { budgetExceeded = true; return false; }
    visitedStates += 1;

    const eligible: Array<{ index: number; orientation: number; blockers: bigint; rank: number }> = [];
    for (let index = 0; index < count; index += 1) {
      if ((removed & (1n << BigInt(index))) !== 0n) continue;
      for (let orientation = 0; orientation < 2; orientation += 1) {
        const blockers = blockerMasks[index][orientation];
        if (blockers === undefined || (blockers & removed) !== blockers) continue;
        const opensInitially = blockers === 0n;
        if (opensInitially && initialMoves >= maximumInitial) continue;
        eligible.push({ index, orientation, blockers, rank: random() });
      }
    }
    eligible.sort((left, right) => {
      const leftOpen = left.blockers === 0n; const rightOpen = right.blockers === 0n;
      if (initialMoves < idealInitial && leftOpen !== rightOpen) return leftOpen ? -1 : 1;
      if (initialMoves >= idealInitial && leftOpen !== rightOpen) return leftOpen ? 1 : -1;
      const leftCount = popcount(left.blockers); const rightCount = popcount(right.blockers);
      return rightCount - leftCount || right.rank - left.rank;
    });

    for (const candidate of eligible) {
      selected.set(candidate.index, variants[candidate.index][candidate.orientation]);
      const nextRemoved = removed | (1n << BigInt(candidate.index));
      if (search(nextRemoved, initialMoves + Number(candidate.blockers === 0n))) return true;
      selected.delete(candidate.index);
      if (budgetExceeded) return false;
    }
    failed.add(stateKey);
    return false;
  };
  const found = search(0n, 0);
  return {
    arrows: found ? level.arrows.map((_, index) => selected.get(index)!) : undefined,
    completeSearch: !budgetExceeded,
    visitedStates,
  };
}

function popcount(mask: bigint): number {
  let remaining = mask;
  let count = 0;
  while (remaining !== 0n) { remaining &= remaining - 1n; count += 1; }
  return count;
}

function seededRandom(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let mixed = value;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
