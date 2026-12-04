import { describe, expect, it } from 'vitest';
import { analyzeSpaceFirstComposition, scoreSpaceFirstContribution } from '../src/game/authoring/spaceFirstQuality';
import { proposeSpaceFirstRoutes } from '../src/game/authoring/spaceFirstAuthoring';
import type { Level } from '../src/game/types';

const grid = { spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true } as const;
const makeLevel = (arrows: Level['arrows'], width = 4, height = 4): Level => ({ number: 900, width, height, grid, arrows });

describe('Round 17B space-first diagnostics', () => {
  it('separates route length, segment directions, intersections, and cell occupancy', () => {
    const straight = makeLevel([{ id: 'straight', path: [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }] }]);
    const metrics = analyzeSpaceFirstComposition(straight);
    expect(metrics.totalSegments).toBe(2);
    expect(metrics.totalRouteLength).toBe(2);
    expect(metrics.segmentsByDirection).toEqual({ horizontal: 2, vertical: 0, diagonal: 0 });
    expect(metrics.straightArrowCount).toBe(1);
    expect(metrics.occupiedIntersections).toBe(3);
    expect(metrics.occupiedCells).toBe(2);
    expect(metrics.intersectionOccupancy).toBe(3 / 25);
    expect(metrics.cellCoverage).toBe(2 / 16);
  });

  it('reports empty components, adjacent clear space, and reserved device area separately', () => {
    const level = makeLevel([{ id: 'bar', path: [{ x: 0, y: 2 }, { x: 1, y: 2 }, { x: 2, y: 2 }, { x: 3, y: 2 }, { x: 4, y: 2 }] }]);
    const baseline = analyzeSpaceFirstComposition(level);
    const withDevice = analyzeSpaceFirstComposition(level, [{ id: 'hole', kind: 'hole', at: { x: 2, y: 1 } }]);
    expect(baseline.emptyCellCount).toBeGreaterThan(0);
    expect(baseline.emptyComponentCount).toBeGreaterThan(0);
    expect(baseline.adjacentEmptyCellCoverage).toBeGreaterThan(0);
    expect(withDevice.deviceCount).toBe(1);
    expect(withDevice.deviceReservedCells).toBe(1);
    expect(withDevice.availableCells).toBe(15);
    expect(withDevice.usableIntersections).toBe(24);
  });

  it('does not favor horizontal, vertical, or diagonal direction in composition contribution scoring', () => {
    const empty = makeLevel([]);
    const horizontal = analyzeSpaceFirstComposition(makeLevel([{ id: 'h', path: [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }] }]));
    const vertical = analyzeSpaceFirstComposition(makeLevel([{ id: 'v', path: [{ x: 1, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 2 }] }]));
    const diagonal = analyzeSpaceFirstComposition(makeLevel([{ id: 'd', path: [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }] }]));
    const baseline = analyzeSpaceFirstComposition(empty);
    const score = (candidate: typeof baseline) => scoreSpaceFirstContribution(baseline, candidate, 1);
    expect(score(horizontal)).toBe(score(vertical));
    expect(score(horizontal)).toBe(score({ ...horizontal, segmentsByDirection: diagonal.segmentsByDirection }));
    expect(horizontal.segmentsByDirection.horizontal).toBe(2);
    expect(vertical.segmentsByDirection.vertical).toBe(2);
    expect(diagonal.segmentsByDirection.diagonal).toBe(2);
  });

  it('keeps metrics deterministic across repeatable analysis', () => {
    const level = makeLevel([
      { id: 'hook', path: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 2 }] },
      { id: 'diagonal', path: [{ x: 3, y: 0 }, { x: 2, y: 1 }, { x: 1, y: 2 }] },
    ]);
    expect(analyzeSpaceFirstComposition(level)).toEqual(analyzeSpaceFirstComposition(level));
  });

  it('generates bounded, deterministic proposals from straight, hook, winding, and mixed families', () => {
    const first = proposeSpaceFirstRoutes(12, 12, 1717, 240, 8);
    expect(first).toEqual(proposeSpaceFirstRoutes(12, 12, 1717, 240, 8));
    expect(new Set(first.map(({ family }) => family))).toEqual(new Set(['straight', 'hook', 'winding', 'mixed']));
    expect(first.some(({ path }) => path.every((point, index) => index < 2 || direction(path[index - 2], path[index - 1]) === direction(path[index - 1], point)))).toBe(true);
    expect(first.every(({ path }) => path.every(({ x, y }) => x >= 0 && y >= 0 && x <= 12 && y <= 12))).toBe(true);
  });
});

function direction(a: { x: number; y: number }, b: { x: number; y: number }): string {
  return `${Math.sign(b.x - a.x)}:${Math.sign(b.y - a.y)}`;
}
