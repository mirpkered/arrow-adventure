import { describe, expect, it } from 'vitest';
import { CURATED_LEVELS } from '../src/game/catalog';
import { headTailSurfaceClearance, ARROW_MAX_RENDERED_WIDTH } from '../src/game/geometry';
import {
  auditArrowVisualClearance,
  exitDirection,
  MIN_VISUAL_HEAD_TAIL_CLEARANCE,
  moveArrowDistance,
  simulateMove,
  solveLevel,
  validateArrow,
  validateLevel,
} from '../src/game/rules';
import { auditBlockerGraph } from '../src/game/stateAudit';
import type { Arrow, Point } from '../src/game/types';

const level7 = CURATED_LEVELS.find(({ id }) => id === 'first-flight-007')!;
const originalRoutes: Record<string, Point[]> = {
  g23: [{ x: 9, y: 10 }, { x: 8, y: 10 }, { x: 8, y: 9 }, { x: 7, y: 9 }, { x: 7, y: 8 }, { x: 8, y: 8 }, { x: 9, y: 8 }, { x: 9, y: 9 }],
  g29: [{ x: 10, y: 12 }, { x: 11, y: 12 }, { x: 12, y: 12 }, { x: 12, y: 11 }, { x: 11, y: 11 }, { x: 11, y: 10 }, { x: 10, y: 10 }, { x: 10, y: 11 }],
};

describe('Round 13A Level 7 visual clearance correction', () => {
  it('reproduces both reported head-to-tail visual approaches from the original paths', () => {
    for (const id of ['g23', 'g29']) {
      const oldArrow: Arrow = { id, path: originalRoutes[id] };
      const report = auditArrowVisualClearance(oldArrow, level7.puzzle.width, level7.puzzle.height, level7.puzzle.grid);
      expect(report.headInitiallyPointsTowardOriginalTail, id).toBe(true);
      expect(report.minimumHeadTailSurfaceClearance, id).toBeCloseTo(0.2873, 3);
      expect(report.minimumHeadTailSurfaceClearance).toBeLessThan(MIN_VISUAL_HEAD_TAIL_CLEARANCE);
      expect(() => validateArrow(oldArrow, level7.puzzle.width, level7.puzzle.height, 7, level7.puzzle.grid))
        .toThrow(/visually confusing head\/tail approach/i);
      expect(report.completedExit).toBe(true);
    }
  });

  it('keeps g23 and g24 reversed on the same corridors and locally reroutes g29 on its existing vertices', () => {
    const arrows = level7.puzzle.arrows;
    const g23 = arrows.find(({ id }) => id === 'g23')!;
    const g24 = arrows.find(({ id }) => id === 'g24')!;
    const g29 = arrows.find(({ id }) => id === 'g29')!;
    expect(g23.path).toEqual([...originalRoutes.g23].reverse());
    expect(g24.path).toEqual([{ x: 10, y: 9 }, { x: 11, y: 9 }, { x: 12, y: 9 }, { x: 12, y: 10 }]);
    expect(g29.path).toEqual([
      { x: 12, y: 12 }, { x: 11, y: 12 }, { x: 10, y: 12 }, { x: 10, y: 11 },
      { x: 10, y: 10 }, { x: 11, y: 10 }, { x: 11, y: 11 }, { x: 12, y: 11 },
    ]);
    expect(new Set(g29.path.map(({ x, y }) => `${x},${y}`))).toEqual(new Set(originalRoutes.g29.map(({ x, y }) => `${x},${y}`)));
    expect(level7.contentVersion).toBe(2);
    expect(exitDirection(g23)).toEqual({ x: 1, y: 0 });
    expect(exitDirection(g29)).toEqual({ x: 1, y: 0 });
    expect(() => validateLevel(level7.puzzle)).not.toThrow();

    for (const arrow of [g23, g24, g29]) {
      const report = auditArrowVisualClearance(arrow, level7.puzzle.width, level7.puzzle.height, level7.puzzle.grid);
      expect(report.minimumHeadTailSurfaceClearance, arrow.id).toBeGreaterThanOrEqual(MIN_VISUAL_HEAD_TAIL_CLEARANCE);
      expect(report.headInitiallyPointsTowardOriginalTail, arrow.id).toBe(false);
      expect(report.selfBodyCollision, arrow.id).toBeUndefined();
      expect(report.completedExit, arrow.id).toBe(true);
    }

    const clearanceSamples: number[] = [];
    for (let travel = 0; travel <= 1.5; travel += 0.05) {
      const frame = moveArrowDistance(g29, travel, level7.puzzle.grid!.pathOffset);
      clearanceSamples.push(headTailSurfaceClearance(frame, level7.puzzle.grid!.pathOffset));
    }
    expect(Math.min(...clearanceSamples)).toBeGreaterThanOrEqual(MIN_VISUAL_HEAD_TAIL_CLEARANCE);
    expect(ARROW_MAX_RENDERED_WIDTH).toBe(0.18);
  });

  it('certifies and replays the corrected 30-arrow Level 7 without cycles or deadlocks', () => {
    const graph = auditBlockerGraph(level7.puzzle);
    expect(graph).toMatchObject({ method: 'static-blocker-dag', stateEnumeration: false, completeGuarantee: true,
      arrowCount: 30, blockerEdges: 62, dependencyCycles: [] });
    expect(graph.initialLegalMoves).toEqual(['g02', 'g04', 'g05', 'g29']);
    expect(graph.removalSequence).toHaveLength(30);

    let remaining = [...level7.puzzle.arrows];
    for (const id of solveLevel(level7.puzzle)!) {
      const moving = remaining.find(({ id: candidate }) => candidate === id)!;
      expect(simulateMove(moving, remaining.filter(({ id: candidate }) => candidate !== id), level7.puzzle.width, level7.puzzle.height, level7.puzzle.grid).ok, id).toBe(true);
      remaining = remaining.filter(({ id: candidate }) => candidate !== id);
    }
    expect(remaining).toEqual([]);
  });
});
