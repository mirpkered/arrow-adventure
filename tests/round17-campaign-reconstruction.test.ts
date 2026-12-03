import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CURATED_LEVELS, catalogContentSignature, validateCuratedLevels } from '../src/game/catalog';
import { simulateMove, solveLevel, validateLevel } from '../src/game/rules';
import { auditBlockerGraph, auditReachableStates } from '../src/game/stateAudit';
import type { CuratedLevel } from '../src/game/types';
import approvedBaseline from '../docs/archive/round-17a-approved-baseline/adventure-catalog.json';
import decisions from '../docs/round17a-candidate-decisions.json';
import round17Level5Before from '../docs/archive/round-17/level-05-before.json';
import round17Level6Before from '../docs/archive/round-17/level-06-before.json';
import round17Level7Before from '../docs/archive/round-17/level-07-before.json';
import round17Level8Before from '../docs/archive/round-17/level-08-before.json';
import round17Level9Before from '../docs/archive/round-17/level-09-before.json';

const sha = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const baseline = approvedBaseline.levels as CuratedLevel[];
const changed = [6, 7, 8, 9, 10] as const;

describe('Round 17A condensed campaign compositions', () => {
  it('retains the original pre-Round-17 campaign geometry archive', () => {
    const originalRound17Definitions = [round17Level5Before, round17Level6Before, round17Level7Before, round17Level8Before, round17Level9Before];
    expect(originalRound17Definitions.map(({ puzzle }) => sha(puzzle))).toEqual([
      '0889f74c4ebe063b8d864607e518ea6141fd3ca6227c32cb494e1b8f61e87381',
      '45c271cfd0f4ee3e06861df354beae8268563ea74985da621231a5428761447e',
      '9f200a0053c18a3c5a623bf2ed89f91597465dff3028495b3b8b29ee5298c5da',
      '1dd5053b4150f4a3737c28ca3532af84c0072e97394f072f0f1b75a0cf6970d8',
      '3dcaabc3e960b6f81a48f4c279daed071e1c862656b83245f1753fa9e78a655c',
    ]);
  });

  it('preserves recoverable Round 17-approved geometry and pins every intentional replacement', () => {
    expect(baseline).toHaveLength(20);
    expect(changed.map((number) => baseline[number - 1].id)).toEqual(changed.map((number) => CURATED_LEVELS[number - 1].id));
    expect(decisions.decisions.map(({ level, arrowsBefore, arrowsAfter, contentVersionBefore, contentVersionAfter }) =>
      [level, arrowsBefore, arrowsAfter, contentVersionBefore, contentVersionAfter])).toEqual([
      [6, 18, 19, 2, 3], [7, 20, 23, 3, 4], [8, 25, 26, 2, 3], [9, 30, 33, 2, 3], [10, 62, 33, 1, 2],
    ]);
    for (const number of changed) {
      const decision = decisions.decisions.find((entry) => entry.level === number)!;
      expect(sha(baseline[number - 1].puzzle), `Level ${number} archived puzzle`).toBe(decision.previousPuzzleFingerprint);
      const active = CURATED_LEVELS[number - 1];
      expect(active.id).toBe(baseline[number - 1].id);
      expect(active.number).toBe(number);
      expect(active.contentVersion).toBe(decision.contentVersionAfter);
      expect(sha(active.puzzle), `Level ${number} replacement puzzle`).toBe(decision.replacementPuzzleFingerprint);
      expect(active.puzzle.arrows).toHaveLength(decision.arrowsAfter);
    }
  });

  it('changes only Levels 6–10 while keeping all campaign identities and the approved labs outside this catalog', () => {
    expect(CURATED_LEVELS).toHaveLength(20);
    expect(CURATED_LEVELS.map(({ id }) => id)).toEqual(baseline.map(({ id }) => id));
    expect(CURATED_LEVELS.map(({ number }) => number)).toEqual(baseline.map(({ number }) => number));
    for (let number = 1; number <= 20; number += 1) {
      if (changed.includes(number as (typeof changed)[number])) continue;
      expect(catalogContentSignature(CURATED_LEVELS[number - 1]), `Level ${number} catalog content`)
        .toEqual(catalogContentSignature(baseline[number - 1]));
    }
  });

  it('validates geometry, exact and DAG audits, and complete simulator witnesses for every changed level', () => {
    for (const number of changed) {
      const entry = CURATED_LEVELS[number - 1];
      expect(() => validateLevel(entry.puzzle), entry.id).not.toThrow();
      const graph = auditBlockerGraph(entry.puzzle);
      expect(graph).toMatchObject({ method: 'static-blocker-dag', stateEnumeration: false, completeGuarantee: true, dependencyCycles: [] });
      expect(graph.arrowCount).toBe(entry.puzzle.arrows.length);
      expect(graph.removalSequence).toHaveLength(entry.puzzle.arrows.length);
      if (number === 6) expect(auditReachableStates(entry.puzzle)).toMatchObject({
        exact: true, reachableStates: 1323, legalTransitions: 5449, terminalStates: 1, deadlocks: [], dependencyCycles: [],
      });
      else expect(() => auditReachableStates(entry.puzzle)).toThrow(/bounded to 20 arrows/i);

      const witness = solveLevel(entry.puzzle);
      expect(witness).toHaveLength(entry.puzzle.arrows.length);
      let remaining = [...entry.puzzle.arrows];
      for (const id of witness!) {
        const moving = remaining.find((arrow) => arrow.id === id)!;
        const stationary = remaining.filter((arrow) => arrow.id !== id);
        expect(simulateMove(moving, stationary, entry.puzzle.width, entry.puzzle.height, entry.puzzle.grid).ok, `${entry.id}/${id}`).toBe(true);
        remaining = stationary;
      }
      expect(remaining).toEqual([]);
    }
  }, 120000);

  it('keeps the full campaign catalog structurally valid', () => {
    expect(() => validateCuratedLevels(CURATED_LEVELS as readonly CuratedLevel[])).not.toThrow();
  }, 180000);
});
