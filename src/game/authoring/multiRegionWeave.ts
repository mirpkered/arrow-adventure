import { arrowsCollide, pointToPolylineDistance, segmentDistance } from '../geometry';
import { simulateMove, validateArrow } from '../rules';
import type { Arrow, GridSpecification, Level, Point } from '../types';

export type MultiRegionWeaveOptions = {
  /** Routes are added in this order; later routes may block earlier ones. */
  routeLengths: number[];
  /** First N routes are required to be legal before anything is removed. */
  openingMoveCount: number;
  /** Bounded route proposals evaluated for each accepted route. */
  proposalsPerRoute?: number;
  /** Restarts if a later route cannot be packed without invalidating the witness. */
  packRestarts?: number;
  /** Try to place the opening routes in distinct 3x3 board regions. */
  spreadOpeningMoves?: boolean;
  /** Add exact 45-degree unit steps to the route proposal family. */
  allowDiagonals?: boolean;
  /** Keep non-opening additions from being forced into an artificial queue. */
  requireLaterRoutesBlocked?: boolean;
  /** Reserve device positions before generated routes are packed. */
  reservedDevicePoints?: Point[];
  /** Insert manually authored routes at fixed witness positions. */
  fixedRoutes?: Array<{ index: number; arrow: Arrow }>;
};

export type MultiRegionWeaveResult = {
  level: Level;
  witness: string[];
  openingMoves: string[];
  candidateProposals: number;
  routeLengthDistribution: number[];
};

const grid: GridSpecification = { spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true };
const cardinalDirections: Point[] = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
const diagonalDirections: Point[] = [{ x: 1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: 1 }, { x: -1, y: -1 }];

/**
 * Offline authoring experiment. It packs independently grown, winding routes
 * rather than cutting one spanning route into adjacent arrow fragments.
 * Each accepted later arrow must preserve every earlier witness move against
 * the remaining suffix, so the returned order is a complete static-puzzle
 * witness. The candidate still requires device-aware certification, full
 * catalog validation, rendering, and human review before it can be frozen.
 */
export function generateMultiRegionWeave(width: number, height: number, number: number, seed: number, options: MultiRegionWeaveOptions): MultiRegionWeaveResult | undefined {
  const { routeLengths, openingMoveCount } = options;
  const proposalsPerRoute = options.proposalsPerRoute ?? 160;
  const packRestarts = options.packRestarts ?? 8;
  if (![width, height, number, seed, openingMoveCount, proposalsPerRoute, packRestarts].every(Number.isInteger)
    || width < 3 || height < 3 || routeLengths.length < 2 || openingMoveCount < 1 || openingMoveCount > routeLengths.length
    || proposalsPerRoute < 1 || packRestarts < 1 || routeLengths.some((length) => !Number.isInteger(length) || length < 1 || length > width * height)) {
    throw new Error('Multi-region route-composition options are invalid');
  }

  const fixedRoutes = new Map<number, Arrow>();
  for (const fixed of options.fixedRoutes ?? []) {
    if (!Number.isInteger(fixed.index) || fixed.index < 0 || fixed.index >= routeLengths.length || fixedRoutes.has(fixed.index)
      || routeLengths[fixed.index] !== fixed.arrow.path.length - 1) throw new Error('Fixed route index or authored length is invalid');
    fixedRoutes.set(fixed.index, fixed.arrow);
  }

  let proposals = 0;
  for (let restart = 0; restart < packRestarts; restart += 1) {
    const random = seededRandom(seed + Math.imul(restart, 0x9e3779b9));
    const arrows: Arrow[] = [];
    let failed = false;
    for (let index = 0; index < routeLengths.length; index += 1) {
      const desiredLength = routeLengths[index];
      let best: { arrow: Arrow; score: number } | undefined;
      const fixed = fixedRoutes.get(index);
      for (let attempt = 0; attempt < (fixed ? 1 : proposalsPerRoute); attempt += 1) {
        proposals += 1;
        const path = fixed?.path ?? proposeRoute(width, height, desiredLength, random, index, openingMoveCount, options.spreadOpeningMoves ?? true, options.allowDiagonals ?? false);
        if (!path) continue;
        const arrow = fixed ? { ...fixed, path } : { id: `r${number}-${String(index + 1).padStart(2, '0')}`, path };
        try { validateArrow(arrow, width, height, number, grid); } catch { continue; }
        if ((options.reservedDevicePoints ?? []).some((point) => pointToPolylineDistance(point, arrow.path, 0) < 0.65)) continue;
        if (arrows.some((other) => arrowsCollide(arrow, other, 0, grid.pathOffset))) continue;

        const initialMove = simulateMove(arrow, arrows, width, height, grid);
        if (index < openingMoveCount && !initialMove.ok) continue;
        if (!fixed && index >= openingMoveCount && (options.requireLaterRoutesBlocked ?? true) && initialMove.ok) continue;
        if (!simulateMove(arrow, [], width, height, grid).ok) continue;

        // Before arrow `prior` is selected, only routes later in the authored
        // witness are still present. The new route must not make that move fail.
        let preservesWitness = true;
        for (let prior = 0; prior < arrows.length; prior += 1) {
          const remainingObstacles = [...arrows.slice(prior + 1), arrow];
          if (!simulateMove(arrows[prior], remainingObstacles, width, height, grid).ok) { preservesWitness = false; break; }
        }
        if (!preservesWitness) continue;

        const score = routeContactScore(arrow, arrows, width, height, index, openingMoveCount);
        if (!best || score > best.score) best = { arrow, score };
      }
      if (!best) { failed = true; break; }
      arrows.push(best.arrow);
    }
    if (failed) continue;
    const level: Level = { number, width, height, grid, arrows };
    return { level, witness: arrows.map(({ id }) => id), openingMoves: arrows.slice(0, openingMoveCount).map(({ id }) => id), candidateProposals: proposals, routeLengthDistribution: routeLengths.slice().sort((a, b) => a - b) };
  }
  return undefined;
}

function proposeRoute(width: number, height: number, edgeCount: number, random: () => number, routeIndex: number, openingCount: number, spreadOpenings: boolean, allowDiagonals: boolean): Point[] | undefined {
  const routeDirections = allowDiagonals ? [...cardinalDirections, ...diagonalDirections] : cardinalDirections;
  const directions = shuffled(routeDirections, random);
  const targetRegions = routeIndex < openingCount && spreadOpenings ? openingRegion(routeIndex, openingCount) : undefined;
  const heads: Point[] = [];
  const minimumMargin = 1;
  for (let y = minimumMargin; y <= height - minimumMargin; y += 1) for (let x = minimumMargin; x <= width - minimumMargin; x += 1) {
    if (targetRegions && region({ x, y }, width, height) !== targetRegions) continue;
    heads.push({ x, y });
  }
  if (!heads.length) return undefined;
  const head = heads[Math.floor(random() * heads.length)];
  for (const exit of directions) {
    const inward = { x: head.x - exit.x, y: head.y - exit.y };
    if (inward.x < 0 || inward.x > width || inward.y < 0 || inward.y > height) continue;
    const backwards = [head, inward];
    const visited = new Set([pointKey(head), pointKey(inward)]);
    while (backwards.length <= edgeCount) {
      const current = backwards.at(-1)!;
      const choices = shuffled(routeDirections, random)
        .map((step) => ({ x: current.x + step.x, y: current.y + step.y }))
        .filter((point) => point.x >= 0 && point.x <= width && point.y >= 0 && point.y <= height && !visited.has(pointKey(point)));
      if (!choices.length) break;
      // Space-first proposals do not prefer extra turns or any compass
      // direction. The candidate is scored in context with the board.
      const next = choices[Math.floor(random() * choices.length)];
      backwards.push(next); visited.add(pointKey(next));
    }
    if (backwards.length - 1 === edgeCount) return backwards.reverse();
  }
  return undefined;
}

function routeContactScore(candidate: Arrow, existing: Arrow[], width: number, height: number, index: number, openingCount: number): number {
  const neighborSet = new Set<string>(); let nearPairs = 0; let bendPairs = 0;
  for (const other of existing) {
    let nearest = Number.POSITIVE_INFINITY; let near = 0;
    for (let a = 1; a < candidate.path.length; a += 1) for (let b = 1; b < other.path.length; b += 1) {
      const gap = segmentDistance({ a: candidate.path[a - 1], b: candidate.path[a] }, { a: other.path[b - 1], b: other.path[b] });
      nearest = Math.min(nearest, gap);
      if (gap <= 1.1) { near += 1; if (a > 1 || b > 1) bendPairs += 1; }
    }
    if (nearest <= 1.5) neighborSet.add(other.id);
    nearPairs += Math.min(near, 4);
  }
  const occupiedRegions = new Set(candidate.path.map((point) => region(point, width, height)));
  const regionBonus = occupiedRegions.size * (index < openingCount ? 0.2 : 0.6);
  return neighborSet.size * 2 + nearPairs * 0.18 + bendPairs * 0.035 + regionBonus;
}

function openingRegion(index: number, count: number): string | undefined {
  if (count < 4) return undefined;
  return ['0:0', '2:0', '0:2', '2:2'][index % 4];
}
function region(point: Point, width: number, height: number): string { return `${Math.min(2, Math.floor(point.x / width * 3))}:${Math.min(2, Math.floor(point.y / height * 3))}`; }
function pointKey(point: Point): string { return `${point.x},${point.y}`; }
function shuffled<T>(items: T[], random: () => number): T[] { const output = [...items]; for (let i = output.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)); [output[i], output[j]] = [output[j], output[i]]; } return output; }
function seededRandom(seed: number): () => number { let value = seed >>> 0; return () => { value += 0x6d2b79f5; let mixed = value; mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1); mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61); return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296; }; }
