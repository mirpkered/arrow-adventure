import type { Point } from '../types';

export type SpaceFirstRouteFamily = 'straight' | 'hook' | 'winding' | 'mixed';
export type SpaceFirstRouteProposal = { family: SpaceFirstRouteFamily; path: Point[] };

const compass: Point[] = [
  { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: -1, y: 1 },
  { x: -1, y: 0 }, { x: -1, y: -1 }, { x: 0, y: -1 }, { x: 1, y: -1 },
];

/**
 * Bounded, deterministic route-shape proposals for offline composition tools.
 * It deliberately includes straight, hooked, and winding forms; every compass
 * heading and turn magnitude is sampled symmetrically, without a direction or
 * turn-count preference. Proposals still require full geometry/solvability
 * validation in context before they can be used.
 */
export function proposeSpaceFirstRoutes(width: number, height: number, seed: number, proposalCount: number, maxSegments = 8): SpaceFirstRouteProposal[] {
  if (![width, height, seed, proposalCount, maxSegments].every(Number.isInteger)
    || width < 1 || height < 1 || proposalCount < 1 || maxSegments < 2 || maxSegments > Math.max(width, height) * 2) {
    throw new Error('Space-first route proposal limits are invalid');
  }
  const random = seededRandom(seed);
  const proposals: SpaceFirstRouteProposal[] = [];
  const unique = new Set<string>();
  const families: SpaceFirstRouteFamily[] = ['straight', 'hook', 'winding', 'mixed'];
  for (let index = 0; index < proposalCount; index += 1) {
    const family = families[index % families.length];
    const firstDirection = Math.floor(random() * compass.length);
    const runs = buildRuns(family, maxSegments, random);
    const start = { x: Math.floor(random() * (width + 1)), y: Math.floor(random() * (height + 1)) };
    const path: Point[] = [start];
    let directionIndex = firstDirection;
    for (let runIndex = 0; runIndex < runs.length; runIndex += 1) {
      if (runIndex > 0) directionIndex = (directionIndex + turnOffset(random) + compass.length) % compass.length;
      const direction = compass[directionIndex];
      for (let step = 0; step < runs[runIndex]; step += 1) {
        const prior = path.at(-1)!;
        path.push({ x: prior.x + direction.x, y: prior.y + direction.y });
      }
    }
    if (path.some(({ x, y }) => x < 0 || y < 0 || x > width || y > height)) continue;
    if (new Set(path.map(({ x, y }) => `${x}:${y}`)).size !== path.length) continue;
    const direct = path.map(({ x, y }) => `${x}:${y}`).join('|');
    const reverse = [...path].reverse().map(({ x, y }) => `${x}:${y}`).join('|');
    const key = direct < reverse ? direct : reverse;
    if (unique.has(key)) continue;
    unique.add(key);
    proposals.push({ family, path });
  }
  return proposals;
}

function buildRuns(family: SpaceFirstRouteFamily, maximum: number, random: () => number): number[] {
  if (family === 'straight') return [between(2, maximum, random)];
  if (family === 'hook') {
    const first = between(1, Math.max(1, maximum - 1), random);
    const second = between(1, Math.min(maximum - first, Math.max(1, maximum - 1)), random);
    return [first, second];
  }
  const runCount = family === 'winding' ? Math.min(3, maximum) : between(2, Math.min(4, maximum), random);
  const result: number[] = [];
  let remaining = maximum;
  for (let index = 0; index < runCount; index += 1) {
    const slotsLeft = runCount - index - 1;
    const length = index === runCount - 1 ? Math.max(1, Math.min(remaining, between(1, 3, random)))
      : between(1, Math.max(1, Math.min(4, remaining - slotsLeft)), random);
    result.push(length);
    remaining -= length;
  }
  return result;
}

function between(minimum: number, maximum: number, random: () => number): number {
  return minimum + Math.floor(random() * (maximum - minimum + 1));
}

function turnOffset(random: () => number): number {
  const options = [-2, -1, 1, 2];
  return options[Math.floor(random() * options.length)];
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
