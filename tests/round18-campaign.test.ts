import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CURATED_LEVELS, catalogContentSignature, validateCuratedLevels } from '../src/game/catalog';
import { analyzeDiagonalUsage, diagonalSectionAllowance } from '../src/game/authoring/diagonalGuidepost';
import { analyzeWeaveRelationships } from '../src/game/authoring/weaveQuality';
import { assertLabSolvable } from '../src/game/mechanicsLab/engine';
import { LAB_LEVELS } from '../src/game/mechanicsLab/catalog';
import { DESIGN_LEVELS } from '../src/game/designLab/catalog';
import type { LabLevel } from '../src/game/mechanicsLab/types';
import round18Baseline from '../docs/archive/round-18-original-campaign/adventure-catalog.json';
import round18BaselineMechanics from '../docs/archive/round-18-original-campaign/mechanics-lab-content.json';
import round18BaselineDesign from '../docs/archive/round-18-original-campaign/design-lab-content.json';
import round17dBefore from '../docs/archive/round-17d-before-campaign-completion/adventure-catalog.json';

const fingerprint = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const asLab = (entry: (typeof CURATED_LEVELS)[number]): LabLevel => ({
  id: entry.id, title: entry.title, group: 'Campaign', purpose: entry.mechanicIntroduction ?? entry.designNote,
  puzzle: entry.puzzle, devices: entry.devices ?? [],
});

describe('Round 18 controlled-diagonal campaign', () => {
  it('applies provisional section ceilings by the larger visible-grid dimension', () => {
    expect([[6, diagonalSectionAllowance(6)], [8, diagonalSectionAllowance(8)], [12, diagonalSectionAllowance(12)], [16, diagonalSectionAllowance(16)], [20, diagonalSectionAllowance(20)]]).toEqual([
      [6, 2], [8, 4], [12, 8], [16, 12], [20, 16],
    ]);
    const rectangular = { width: 8, height: 14, arrows: [{ id: 'a', path: [{ x: 0, y: 0 }, { x: 1, y: 0 }] }] };
    expect(analyzeDiagonalUsage(rectangular).allowance).toBe(12);
  });

  it('restores the rejected sparse mechanic introductions as versioned historical geometries', () => {
    const changed = [12, 14, 16];
    expect(CURATED_LEVELS).toHaveLength(20);
    for (const number of changed) {
      const active = CURATED_LEVELS[number - 1];
      const start = round18Baseline.levels[number - 1];
      const historical = round17dBefore.levels[number - 1];
      expect(active.id).toBe(start.id);
      expect(active.number).toBe(number);
      expect(active.contentVersion).toBe(start.contentVersion + 1);
      expect(fingerprint(active.puzzle)).toBe(fingerprint(historical.puzzle));
      expect(active.designNote).toContain('historical geometry restoration');
      expect(active.mechanicWitness).toHaveLength(active.puzzle.arrows.length);
      expect(analyzeDiagonalUsage(active.puzzle).sectionCount).toBe(0);
      expect(analyzeDiagonalUsage(active.puzzle).withinAllowance).toBe(true);
      const exact = assertLabSolvable(asLab(active));
      expect(exact.exact).toBe(true);
      expect(exact.deadlocks).toEqual([]);
      expect(exact.terminalStates).toBe(1);
      expect(exact.witness).toHaveLength(active.puzzle.arrows.length);
      expect(analyzeWeaveRelationships(active.puzzle).geometricNeighborComponents).toHaveLength(1);
    }
    expect(CURATED_LEVELS[11].puzzle.arrows).toHaveLength(10);
    expect(CURATED_LEVELS[13].puzzle.arrows).toHaveLength(12);
    expect(CURATED_LEVELS[15].puzzle.arrows).toHaveLength(12);
  });

  it('preserves the approved campaign references and both lab catalogs', () => {
    for (const number of [...Array.from({ length: 6 }, (_, i) => i + 5), 17]) {
      expect(fingerprint(CURATED_LEVELS[number - 1].puzzle)).toBe(fingerprint(round18Baseline.levels[number - 1].puzzle));
    }
    expect(CURATED_LEVELS[16].devices?.map(({ id, at }) => [id, at])).toEqual([
      ['P', { x: 2, y: 6 }], ['Q', { x: 10, y: 12 }],
    ]);
    expect(LAB_LEVELS).toHaveLength(10);
    expect(DESIGN_LEVELS).toHaveLength(6);
    expect(fingerprint(LAB_LEVELS)).toBe(fingerprint(round18BaselineMechanics));
    expect(fingerprint(DESIGN_LEVELS)).toBe(fingerprint(round18BaselineDesign));
  });

  it('keeps the full catalog gate and stable versioned content signatures', () => {
    expect(() => validateCuratedLevels()).not.toThrow();
    for (const number of [12, 14, 16]) {
      const entry = CURATED_LEVELS[number - 1];
      expect(catalogContentSignature(entry)).toContain('"contentVersion":' + entry.contentVersion);
    }
  });
});
