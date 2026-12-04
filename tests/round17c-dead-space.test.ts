import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CURATED_LEVELS } from '../src/game/catalog';
import { analyzeSpaceFirstComposition } from '../src/game/authoring/spaceFirstQuality';
import { auditBlockerGraph } from '../src/game/stateAudit';
import { simulateMove, validateLevel } from '../src/game/rules';
import { certifyMonotonicMechanics } from '../src/game/mechanicsLab/engine';
import type { CuratedLevel } from '../src/game/types';
import baseline from '../docs/archive/round-17c-before-dead-space/adventure-catalog.json';
import decisions from '../docs/round17c-candidate-decisions.json';

const sha = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const previousLevels = baseline.levels as CuratedLevel[];

describe('Round 17C gap reconciliation', () => {
  it.each([8, 9, 10])('retains most Level %i routes while reducing measurable open space', (number) => {
    const previous = previousLevels[number - 1];
    const active = CURATED_LEVELS[number - 1];
    const record = decisions.acceptedLevels.find((item) => item.number === number)!;
    const before = analyzeSpaceFirstComposition(previous.puzzle);
    const after = analyzeSpaceFirstComposition(active.puzzle);

    expect(active.id).toBe(previous.id);
    expect(active.contentVersion).toBe(previous.contentVersion + 1);
    expect(active.puzzle.arrows.length).toBe(previous.puzzle.arrows.length + 2);
    expect(after.occupiedIntersections).toBeGreaterThan(before.occupiedIntersections);
    expect(after.cellCoverage).toBeGreaterThan(before.cellCoverage);
    expect(after.largestEmptyComponent).toBeLessThan(before.largestEmptyComponent);
    expect(after.totalSegments).toBeGreaterThan(before.totalSegments);
    expect(record.arrowChanges.unchanged.length).toBe(previous.puzzle.arrows.length - 1);
    expect(record.arrowChanges.modified).toHaveLength(1);
    expect(record.arrowChanges.added).toHaveLength(2);
    expect(record.arrowChanges.removed).toEqual([]);
    expect(sha(active.puzzle)).toBe(record.final.geometryFingerprint);
  });

  it('certifies and replays every complete ordinary-arrow witness after local edits', () => {
    for (const number of [8, 9, 10]) {
      const puzzle = CURATED_LEVELS[number - 1].puzzle;
      expect(() => validateLevel(puzzle)).not.toThrow();
      const certificate = auditBlockerGraph(puzzle);
      expect(certificate.completeGuarantee).toBe(true);
      expect(certificate.removalSequence).toHaveLength(puzzle.arrows.length);
      let remaining = [...puzzle.arrows];
      for (const id of certificate.removalSequence) {
        const arrow = remaining.find((entry) => entry.id === id)!;
        const others = remaining.filter((entry) => entry.id !== id);
        expect(simulateMove(arrow, others, puzzle.width, puzzle.height, puzzle.grid).ok).toBe(true);
        remaining = others;
      }
      expect(remaining).toEqual([]);
    }
  });

  it('redistributes Level 17 portals without changing any arrow route and proves both endpoints are used', () => {
    const previous = previousLevels[16];
    const active = CURATED_LEVELS[16];
    const oldPair = previous.devices!.map(({ at }) => at);
    const pair = active.devices!.map(({ at }) => at);
    expect(active.contentVersion).toBe(previous.contentVersion + 1);
    expect(active.puzzle).toEqual(previous.puzzle);
    expect(oldPair).toEqual([{ x: 2, y: 6 }, { x: 6, y: 5 }]);
    expect(pair).toEqual([{ x: 2, y: 6 }, { x: 10, y: 12 }]);
    const [p, q] = pair;
    expect(Math.hypot(q.x - p.x, q.y - p.y)).toBe(10);
    const certificate = certifyMonotonicMechanics({
      id: active.id, title: active.title, group: 'Portals', purpose: active.designNote,
      puzzle: active.puzzle, devices: active.devices!,
    }, active.mechanicWitness);
    expect(certificate.completeGuarantee).toBe(true);
    expect(certificate.witness).toHaveLength(active.puzzle.arrows.length);
    expect(new Set(certificate.portalInteractions.flatMap(({ portals }) => portals))).toEqual(new Set(['P', 'Q']));
  });
});
