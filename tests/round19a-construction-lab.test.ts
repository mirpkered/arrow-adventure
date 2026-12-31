import { describe, expect, it } from 'vitest';
import content from '../src/game/constructionLab/content.json';
import { auditBlockerGraph, auditReachableStates } from '../src/game/stateAudit';
import { buildExitBlockers, simulateMove, validateLevel } from '../src/game/rules';
import type { LabLevel } from '../src/game/mechanicsLab/types';
import { initialLabState } from '../src/game/mechanicsLab/types';
import { simulateLabMove, transitionLab } from '../src/game/mechanicsLab/engine';

const prototypes = content as unknown as Array<LabLevel & { diagonalSections: number; diagonalCeiling: number }>;
const expected = [
  ['Compact Tangle', 6, 6, 5, 0],
  ['Nested Weave', 8, 8, 6, 0],
  ['Mixed Tangle', 8, 8, 8, 4],
  ['Deep Weave', 12, 12, 9, 8],
  ['Large Tangle', 16, 16, 12, 12],
  ['Cross Stitch', 12, 12, 9, 5],
  ['Seam Junction', 12, 12, 9, 4],
] as const;

function diagonalSections(entry: LabLevel): number {
  let count = 0;
  for (const arrow of entry.puzzle.arrows) {
    let previous = '';
    for (let index = 1; index < arrow.path.length; index += 1) {
      const dx = Math.sign(arrow.path[index].x - arrow.path[index - 1].x);
      const dy = Math.sign(arrow.path[index].y - arrow.path[index - 1].y);
      const direction = dx && dy ? `${dx},${dy}` : '';
      if (direction && direction !== previous) count += 1;
      previous = direction;
    }
  }
  return count;
}

describe('Round 19A manual construction prototypes', () => {
  it('publishes the intended prototype sizes and stays within diagonal ceilings', () => {
    expect(prototypes.map(({ title, puzzle, diagonalCeiling }) => [title, puzzle.width, puzzle.height, puzzle.arrows.length, diagonalCeiling])).toEqual(expected);
    for (const entry of prototypes) {
      expect(entry.devices).toEqual([]);
      expect(diagonalSections(entry)).toBe(entry.diagonalSections);
      expect(entry.diagonalSections).toBeLessThanOrEqual(entry.diagonalCeiling);
      for (const arrow of entry.puzzle.arrows) for (const point of arrow.path) {
        expect(Number.isInteger(point.x)).toBe(true);
        expect(Number.isInteger(point.y)).toBe(true);
      }
    }
  });

  it('makes the two sides of Cross Stitch depend on one another without a deadlock', () => {
    const board = prototypes.find(item => item.id === 'construction-cross-stitch')!.puzzle;
    const blockers = buildExitBlockers(board);
    expect(blockers.get('cs-east-thread')).toContain('cs-north-thread');
    expect(blockers.get('cs-north-thread')).toContain('cs-west-thread');
    expect(blockers.get('cs-west-thread')).toContain('cs-south-thread');
    const exact = auditReachableStates(board);
    expect(exact.initialLegalMoves).toEqual(['cs-southwest-thread', 'cs-south-thread']);
    expect(exact.reachableStates).toBe(22);
    expect(exact.deadlocks).toEqual([]);
  });

  it('validates each authored board and replays a complete blocker-DAG witness', () => {
    for (const entry of prototypes) {
      const puzzle = entry.puzzle;
      validateLevel(puzzle);
      const proof = auditBlockerGraph(puzzle);
      expect(proof.completeGuarantee, entry.title).toBe(true);
      expect(proof.removalSequence).toHaveLength(puzzle.arrows.length);
      let remaining = [...puzzle.arrows];
      for (const id of proof.removalSequence) {
        const arrow = remaining.find(candidate => candidate.id === id)!;
        const outcome = simulateMove(arrow, remaining.filter(candidate => candidate.id !== id), puzzle.width, puzzle.height, puzzle.grid);
        expect(outcome.ok, `${entry.title}: ${id}`).toBe(true);
        remaining = remaining.filter(candidate => candidate.id !== id);
      }
      expect(remaining).toHaveLength(0);
      let labState = initialLabState(entry);
      for (const id of proof.removalSequence) {
        const move = simulateLabMove(entry, labState, id);
        expect(move.kind, `${entry.title}: lab move ${id}`).toBe('exit');
        labState = transitionLab(labState, id, move);
      }
      expect(labState.remaining, entry.title).toHaveLength(0);
      if (puzzle.arrows.length <= 20) {
        const exact = auditReachableStates(puzzle);
        expect(exact.deadlocks, entry.title).toHaveLength(0);
      }
    }
  });
});
