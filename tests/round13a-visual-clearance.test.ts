import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CURATED_LEVELS } from '../src/game/catalog';
import { headTailSurfaceClearance, ARROW_MAX_RENDERED_WIDTH } from '../src/game/geometry';
import {
  auditArrowVisualClearance,
  MIN_VISUAL_HEAD_TAIL_CLEARANCE,
  moveArrowDistance,
  simulateMove,
  solveLevel,
  validateLevel,
} from '../src/game/rules';
import { auditBlockerGraph, auditReachableStates } from '../src/game/stateAudit';
import type { Point } from '../src/game/types';
import archivedRound13Level7 from '../docs/archive/round-17/level-07-before.json';

const level7 = CURATED_LEVELS.find(({ id }) => id === 'first-flight-007')!;
const originalRoutes: Record<string, Point[]> = {
  g23: [{ x: 9, y: 10 }, { x: 8, y: 10 }, { x: 8, y: 9 }, { x: 7, y: 9 }, { x: 7, y: 8 }, { x: 8, y: 8 }, { x: 9, y: 8 }, { x: 9, y: 9 }],
  g29: [{ x: 10, y: 12 }, { x: 11, y: 12 }, { x: 12, y: 12 }, { x: 12, y: 11 }, { x: 11, y: 11 }, { x: 11, y: 10 }, { x: 10, y: 10 }, { x: 10, y: 11 }],
};
const sha = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

describe('Round 13A Level 7 visual clearance regression', () => {
  it('preserves the corrected Round 13 geometry as a recoverable historical definition', () => {
    expect(archivedRound13Level7.id).toBe('first-flight-007');
    expect(archivedRound13Level7.contentVersion).toBe(2);
    expect(archivedRound13Level7.puzzle.arrows).toHaveLength(30);
    expect(sha(archivedRound13Level7.puzzle)).toBe('9f200a0053c18a3c5a623bf2ed89f91597465dff3028495b3b8b29ee5298c5da');
    const arrows = archivedRound13Level7.puzzle.arrows;
    const g23 = arrows.find(({ id }) => id === 'g23')!;
    const g24 = arrows.find(({ id }) => id === 'g24')!;
    const g29 = arrows.find(({ id }) => id === 'g29')!;
    expect(g23.path).toEqual([...originalRoutes.g23].reverse());
    expect(g24.path).toEqual([{ x: 10, y: 9 }, { x: 11, y: 9 }, { x: 12, y: 9 }, { x: 12, y: 10 }]);
    expect(g29.path).toEqual([
      { x: 12, y: 12 }, { x: 11, y: 12 }, { x: 10, y: 12 }, { x: 10, y: 11 },
      { x: 10, y: 10 }, { x: 11, y: 10 }, { x: 11, y: 11 }, { x: 12, y: 11 },
    ]);
    expect(() => validateLevel(archivedRound13Level7.puzzle)).not.toThrow();
    expect(ARROW_MAX_RENDERED_WIDTH).toBe(0.18);
    for (const arrow of [g23, g24, g29]) {
      const report = auditArrowVisualClearance(arrow, archivedRound13Level7.puzzle.width, archivedRound13Level7.puzzle.height, archivedRound13Level7.puzzle.grid);
      expect(report.minimumHeadTailSurfaceClearance, arrow.id).toBeGreaterThanOrEqual(MIN_VISUAL_HEAD_TAIL_CLEARANCE);
      expect(report.headInitiallyPointsTowardOriginalTail, arrow.id).toBe(false);
      expect(report.selfBodyCollision, arrow.id).toBeUndefined();
      expect(report.completedExit, arrow.id).toBe(true);
    }
    const clearanceSamples: number[] = [];
    for (let travel = 0; travel <= 1.5; travel += 0.05) {
      clearanceSamples.push(headTailSurfaceClearance(moveArrowDistance(g29, travel, archivedRound13Level7.puzzle.grid.pathOffset), archivedRound13Level7.puzzle.grid.pathOffset));
    }
    expect(Math.min(...clearanceSamples)).toBeGreaterThanOrEqual(MIN_VISUAL_HEAD_TAIL_CLEARANCE);
  });

  it('validates the current reconstructed level independently of the archived correction', () => {
    expect(level7.contentVersion).toBe(3);
    expect(level7.puzzle.arrows).toHaveLength(20);
    expect(() => validateLevel(level7.puzzle)).not.toThrow();
    for (const arrow of level7.puzzle.arrows) {
      const report = auditArrowVisualClearance(arrow, level7.puzzle.width, level7.puzzle.height, level7.puzzle.grid);
      expect(report.minimumHeadTailSurfaceClearance, arrow.id).toBeGreaterThanOrEqual(MIN_VISUAL_HEAD_TAIL_CLEARANCE);
      expect(report.selfBodyCollision, arrow.id).toBeUndefined();
      expect(report.completedExit, arrow.id).toBe(true);
    }
    const graph = auditBlockerGraph(level7.puzzle);
    expect(graph.completeGuarantee).toBe(true);
    expect(graph.removalSequence).toHaveLength(level7.puzzle.arrows.length);
    const exact = auditReachableStates(level7.puzzle);
    expect(exact).toMatchObject({ exact: true, reachableStates: 344, legalTransitions: 1016, terminalStates: 1, deadlocks: [], dependencyCycles: [] });

    let remaining = [...level7.puzzle.arrows];
    for (const id of solveLevel(level7.puzzle)!) {
      const moving = remaining.find((arrow) => arrow.id === id)!;
      const stationary = remaining.filter((arrow) => arrow.id !== id);
      expect(simulateMove(moving, stationary, level7.puzzle.width, level7.puzzle.height, level7.puzzle.grid).ok, id).toBe(true);
      remaining = stationary;
    }
    expect(remaining).toEqual([]);
  });
});
