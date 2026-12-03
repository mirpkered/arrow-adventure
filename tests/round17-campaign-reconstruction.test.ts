import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CURATED_LEVELS, catalogContentSignature, validateCuratedLevels } from '../src/game/catalog';
import { simulateMove, solveLevel, validateLevel } from '../src/game/rules';
import { auditBlockerGraph, auditReachableStates } from '../src/game/stateAudit';
import type { CuratedLevel } from '../src/game/types';
import level5Before from '../docs/archive/round-17/level-05-before.json';
import level6Before from '../docs/archive/round-17/level-06-before.json';
import level7Before from '../docs/archive/round-17/level-07-before.json';
import level8Before from '../docs/archive/round-17/level-08-before.json';
import level9Before from '../docs/archive/round-17/level-09-before.json';
import campaignBefore from '../docs/archive/round-17/campaign-before.json';

const sha = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const revised = CURATED_LEVELS.slice(4, 9);

describe('Round 17 independently authored campaign revisions', () => {
  it('archives each prior definition and fingerprints each intentional replacement', () => {
    const archives = [level5Before, level6Before, level7Before, level8Before, level9Before];
    const priorPuzzleHashes = [
      '0889f74c4ebe063b8d864607e518ea6141fd3ca6227c32cb494e1b8f61e87381',
      '45c271cfd0f4ee3e06861df354beae8268563ea74985da621231a5428761447e',
      '9f200a0053c18a3c5a623bf2ed89f91597465dff3028495b3b8b29ee5298c5da',
      '1dd5053b4150f4a3737c28ca3532af84c0072e97394f072f0f1b75a0cf6970d8',
      '3dcaabc3e960b6f81a48f4c279daed071e1c862656b83245f1753fa9e78a655c',
    ];
    const currentPuzzleHashes = [
      'feb9d145cfe08f0727d658e237bf1967c01f08f5d550c9038e91d14ab86d911d',
      '2af56fb9031f790407ea8998e3a5ec398103aa0ec1826b0308fe679b7eceeb0a',
      '13f699441330bb080dcff0223acfdd65ad4165c55bd19c0e22d03e137d7c6608',
      '03404d344cb8b287cd0ef1265acd849b4b0b571f7e2b585e081fe58c91311fbf',
      '2331241fec22f84987e3bf0213f3b0bc1f355e3aa77362791bcbbd9fb7230ffd',
    ];
    expect(archives.map(({ puzzle }) => sha(puzzle))).toEqual(priorPuzzleHashes);
    expect(revised.map(({ id, number, contentVersion, puzzle }) => [id, number, contentVersion, puzzle.arrows.length])).toEqual([
      ['first-flight-005', 5, 3, 14],
      ['first-flight-006', 6, 2, 18],
      ['first-flight-007', 7, 3, 20],
      ['first-flight-008', 8, 2, 25],
      ['first-flight-009', 9, 2, 30],
    ]);
    expect(revised.map(({ puzzle }) => sha(puzzle))).toEqual(currentPuzzleHashes);
    expect(CURATED_LEVELS).toHaveLength(20);
    expect(CURATED_LEVELS.map(({ number }) => number)).toEqual(Array.from({ length: 20 }, (_, index) => index + 1));
  });

  it('preserves catalog fingerprints outside Levels 5–9 and keeps completion identities stable', () => {
    const previous = campaignBefore.levels as typeof CURATED_LEVELS;
    const unchangedNumbers = [1, 2, 3, 4, ...Array.from({ length: 11 }, (_, index) => index + 10)];
    expect(unchangedNumbers.map((number) => catalogContentSignature(CURATED_LEVELS[number - 1])))
      .toEqual(unchangedNumbers.map((number) => catalogContentSignature(previous[number - 1])));
    expect(CURATED_LEVELS.map(({ id }) => id)).toEqual(previous.map(({ id }) => id));
    expect(CURATED_LEVELS.map(({ number }) => number)).toEqual(previous.map(({ number }) => number));
  });

  it('keeps revised routes on the true integer grid with orthogonal or exact 45-degree steps', () => {
    for (const entry of revised) {
      expect(entry.puzzle.grid).toEqual({ spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true });
      expect(() => validateLevel(entry.puzzle), entry.id).not.toThrow();
      const diagonalCount = entry.puzzle.arrows.flatMap(({ path }) => path.slice(1).map((point, index) => {
        const prior = path[index];
        return Math.abs(point.x - prior.x) === 1 && Math.abs(point.y - prior.y) === 1;
      })).filter(Boolean).length;
      expect(diagonalCount, entry.id).toBeGreaterThan(0);
      for (const arrow of entry.puzzle.arrows) {
        for (let index = 0; index < arrow.path.length; index += 1) {
          const point = arrow.path[index];
          expect(Number.isInteger(point.x) && Number.isInteger(point.y)).toBe(true);
          expect(point.x).toBeGreaterThanOrEqual(0); expect(point.x).toBeLessThanOrEqual(entry.puzzle.width);
          expect(point.y).toBeGreaterThanOrEqual(0); expect(point.y).toBeLessThanOrEqual(entry.puzzle.height);
          if (index > 0) {
            const prior = arrow.path[index - 1];
            const dx = Math.abs(point.x - prior.x); const dy = Math.abs(point.y - prior.y);
            expect(Math.max(dx, dy)).toBe(1);
            expect(dx === 0 || dy === 0 || dx === dy).toBe(true);
          }
        }
      }
    }
  });

  it('keeps exact reachable-state audits for Levels 5–7 and complete graph witnesses for Levels 8–9', () => {
    for (const entry of revised.slice(0, 3)) {
      const audit = auditReachableStates(entry.puzzle);
      expect(audit).toMatchObject({ exact: true, terminalStates: 1, deadlocks: [], dependencyCycles: [] });
    }
    expect(auditReachableStates(revised[0].puzzle)).toMatchObject({ reachableStates: 84, legalTransitions: 199 });
    expect(auditReachableStates(revised[1].puzzle)).toMatchObject({ reachableStates: 1305, legalTransitions: 5398 });
    expect(auditReachableStates(revised[2].puzzle)).toMatchObject({ reachableStates: 344, legalTransitions: 1016 });
    expect(() => auditReachableStates(revised[3].puzzle)).toThrow(/bounded to 20 arrows/i);

    const level8 = revised[3];
    const graph = auditBlockerGraph(level8.puzzle);
    expect(graph).toMatchObject({ method: 'static-blocker-dag', stateEnumeration: false, completeGuarantee: true,
      arrowCount: 25, blockerEdges: 52, dependencyCycles: [] });
    expect(graph.initialLegalMoves).toHaveLength(6);
    const witness = solveLevel(level8.puzzle);
    expect(witness).toHaveLength(25);
    let remaining = [...level8.puzzle.arrows];
    for (const id of witness!) {
      const moving = remaining.find(({ id: candidate }) => candidate === id)!;
      expect(simulateMove(moving, remaining.filter(({ id: candidate }) => candidate !== id), level8.puzzle.width, level8.puzzle.height, level8.puzzle.grid).ok, id).toBe(true);
      remaining = remaining.filter(({ id: candidate }) => candidate !== id);
    }
    expect(remaining).toEqual([]);

    const level9 = revised[4];
    const graph9 = auditBlockerGraph(level9.puzzle);
    expect(graph9).toMatchObject({ method: 'static-blocker-dag', stateEnumeration: false, completeGuarantee: true,
      arrowCount: 30, blockerEdges: 73, dependencyCycles: [] });
    expect(graph9.initialLegalMoves).toHaveLength(7);
    expect(graph9.removalSequence).toHaveLength(30);
    const witness9 = solveLevel(level9.puzzle);
    expect(witness9).toHaveLength(30);
    remaining = [...level9.puzzle.arrows];
    for (const id of witness9!) {
      const moving = remaining.find(({ id: candidate }) => candidate === id)!;
      expect(simulateMove(moving, remaining.filter(({ id: candidate }) => candidate !== id), level9.puzzle.width, level9.puzzle.height, level9.puzzle.grid).ok, id).toBe(true);
      remaining = remaining.filter(({ id: candidate }) => candidate !== id);
    }
    expect(remaining).toEqual([]);
  });

  it('validates the complete campaign without changing the proof gates', () => {
    expect(() => validateCuratedLevels(CURATED_LEVELS as readonly CuratedLevel[])).not.toThrow();
  }, 180000);
});
