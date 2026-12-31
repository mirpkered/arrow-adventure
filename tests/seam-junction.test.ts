import { expect, it } from 'vitest';
import content from '../src/game/constructionLab/content.json';
import source from '../scripts/authoring/seam-junction.json';
import type { LabLevel } from '../src/game/mechanicsLab/types';
import { initialLabState } from '../src/game/mechanicsLab/types';
import { simulateLabMove, transitionLab } from '../src/game/mechanicsLab/engine';
import { auditBlockerGraph, auditReachableStates } from '../src/game/stateAudit';
import { validateLevel } from '../src/game/rules';

it('preserves the reviewed Seam Junction prototype and clears from either opening', () => {
  const board = content.find(entry => entry.id === 'construction-seam-junction')! as unknown as LabLevel;
  expect(board).toEqual(source);
  validateLevel(board.puzzle);
  const audit = auditReachableStates(board.puzzle);
  expect(audit.initialLegalMoves).toEqual(['sj-west', 'sj-southeast']);
  expect(audit.reachableStates).toBe(19);
  expect(audit.terminalStates).toBe(1);
  expect(audit.deadlocks).toEqual([]);
  for (const opening of audit.initialLegalMoves) {
    const puzzle = board.puzzle;
    const rest = { ...puzzle, arrows: puzzle.arrows.filter(arrow => arrow.id !== opening) };
    const proof = auditBlockerGraph(rest);
    expect(proof.completeGuarantee).toBe(true);
    let state = initialLabState(board);
    for (const id of [opening, ...proof.removalSequence]) {
      const move = simulateLabMove(board, state, id);
      expect(move.kind, `${opening}: ${id}`).toBe('exit');
      state = transitionLab(state, id, move);
    }
    expect(state.remaining).toEqual([]);
  }
});
