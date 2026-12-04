import type { Arrow, Level, Point } from '../types';

const DIRECTIONS: readonly Point[] = [
  { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: -1, y: 1 },
  { x: -1, y: 0 }, { x: -1, y: -1 }, { x: 0, y: -1 }, { x: 1, y: -1 },
];

export type TailExtensionProposal = { arrow: Arrow; family: 'straight-extension' | 'hook-extension' };

/**
 * Deterministic, bounded suggestions for extending existing tails into adjacent
 * gaps. Proposals are geometry candidates only; callers must screen collision
 * and dependency changes, then run the complete authoritative catalog gate.
 */
export function proposeTailExtensions(level: Level, maximumStraightUnits = 3): TailExtensionProposal[] {
  const proposals: TailExtensionProposal[] = [];
  const seen = new Set<string>();
  for (const arrow of level.arrows) {
    const tail = arrow.path[0];
    if (!tail) continue;
    for (const direction of DIRECTIONS) for (let length = 1; length <= maximumStraightUnits; length += 1) {
      const prefix: Point[] = [];
      for (let step = length; step >= 1; step -= 1) prefix.push({ x: tail.x + direction.x * step, y: tail.y + direction.y * step });
      if (!inside(prefix, level)) continue;
      add({ ...arrow, path: [...prefix, ...arrow.path] }, 'straight-extension');
    }
    for (const first of DIRECTIONS) for (const second of DIRECTIONS) {
      if (same(first, second) || opposite(first, second)) continue;
      const middle = { x: tail.x - second.x, y: tail.y - second.y };
      const outer = { x: middle.x - first.x, y: middle.y - first.y };
      const prefix = [outer, middle];
      if (!inside(prefix, level)) continue;
      add({ ...arrow, path: [...prefix, ...arrow.path] }, 'hook-extension');
    }
  }
  return proposals;

  function add(arrow: Arrow, family: TailExtensionProposal['family']): void {
    const key = `${arrow.id}:${arrow.path.map(({ x, y }) => `${x},${y}`).join('|')}`;
    if (seen.has(key)) return;
    seen.add(key);
    proposals.push({ arrow, family });
  }
}

function inside(points: Point[], level: Level): boolean {
  return points.every(({ x, y }) => x >= 0 && y >= 0 && x <= level.width && y <= level.height);
}
function same(a: Point, b: Point): boolean { return a.x === b.x && a.y === b.y; }
function opposite(a: Point, b: Point): boolean { return a.x === -b.x && a.y === -b.y; }
