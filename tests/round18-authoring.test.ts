import { describe, expect, it } from 'vitest';
import { analyzeDiagonalUsage, assertRound18DiagonalGuidepost, diagonalSectionAllowance } from '../src/game/authoring/diagonalGuidepost';
import { analyzeWeaveRelationships } from '../src/game/authoring/weaveQuality';
import type { Level } from '../src/game/types';

const puzzle = (arrows: Level['arrows'], width = 8, height = 8): Level => ({ number: 1, width, height, arrows });

describe('Round 18 diagonal guidepost', () => {
  it.each([[5, 2], [6, 2], [7, 4], [8, 4], [9, 8], [12, 8], [13, 12], [16, 12], [17, 16], [20, 16]])(
    'uses the size allowance for %i cells', (dimension, expected) => {
      expect(diagonalSectionAllowance(dimension)).toBe(expected);
    },
  );

  it('uses the larger dimension on rectangular grids', () => {
    expect(analyzeDiagonalUsage(puzzle([{ id: 'a', path: [{ x: 0, y: 0 }, { x: 1, y: 0 }] }], 5, 9)).allowance).toBe(8);
  });

  it('counts same-compass runs as one section, and direction changes or orthogonal steps as breaks', () => {
    const result = analyzeDiagonalUsage(puzzle([{
      id: 'mixed',
      path: [
        { x: 0, y: 3 }, { x: 1, y: 2 }, { x: 3, y: 0 }, // NE section, three unit segments
        { x: 4, y: 1 }, // SE section
        { x: 5, y: 1 }, // orthogonal break
        { x: 6, y: 0 }, // another NE section
      ],
    }]));
    expect(result.sectionCount).toBe(3);
    expect(result.unitSegments).toBe(5);
    expect(result.euclideanLength).toBe(+(5 * Math.SQRT2).toFixed(3));
    expect(result.longestSection).toBe(3);
    expect(result.arrows[0].sections.map(({ direction }) => direction)).toEqual(['NE', 'SE', 'NE']);
  });

  it('rejects a candidate over its guidepost while leaving the measurement descriptive', () => {
    const candidate = puzzle([{ id: 'too-many', path: [
      { x: 0, y: 1 }, { x: 1, y: 0 }, { x: 2, y: 1 }, { x: 3, y: 0 }, { x: 4, y: 1 },
      { x: 5, y: 0 }, { x: 6, y: 1 }, { x: 7, y: 0 }, { x: 8, y: 1 },
    ] }], 8, 8);
    expect(analyzeDiagonalUsage(candidate).sectionCount).toBe(8);
    expect(analyzeDiagonalUsage(candidate).withinAllowance).toBe(false);
    expect(() => assertRound18DiagonalGuidepost(candidate)).toThrow(/8 continuous diagonal sections/);
  });

  it('rejects unsupported or non-integral dimensions', () => {
    expect(() => diagonalSectionAllowance(0)).toThrow();
    expect(() => diagonalSectionAllowance(20.5)).toThrow();
  });
});

describe('Round 18 descriptive weave relationships', () => {
  it('detects an arrow nested in an orthogonal U pocket', () => {
    const result = analyzeWeaveRelationships(puzzle([
      { id: 'outer-hook', path: [{ x: 1, y: 6 }, { x: 6, y: 6 }, { x: 6, y: 2 }, { x: 1, y: 2 }] },
      { id: 'inner-straight', path: [{ x: 2, y: 4 }, { x: 4, y: 4 }] },
    ]));
    expect(result.orthogonalUPocketCount).toBe(1);
    expect(result.nestedArrowPairs).toBe(1);
    expect(result.concavePockets[0].nestedArrowIds).toEqual(['inner-straight']);
  });

  it('does not label separated parallel routes as a weave', () => {
    const result = analyzeWeaveRelationships(puzzle([
      { id: 'lane-a', path: [{ x: 1, y: 1 }, { x: 6, y: 1 }] },
      { id: 'lane-b', path: [{ x: 1, y: 4 }, { x: 6, y: 4 }] },
      { id: 'lane-c', path: [{ x: 1, y: 7 }, { x: 6, y: 7 }] },
    ]));
    expect(result.uniqueNeighborPairs).toBe(0);
    expect(result.isolatedArrowIds).toEqual(['lane-a', 'lane-b', 'lane-c']);
    expect(result.limitations).toContain('No aggregate score is interpreted as human enjoyment or design acceptance.');
  });

  it('tracks close contacts and geometric components separately from solvability', () => {
    const result = analyzeWeaveRelationships(puzzle([
      { id: 'hook', path: [{ x: 1, y: 1 }, { x: 4, y: 1 }, { x: 4, y: 5 }] },
      { id: 'filler', path: [{ x: 2, y: 3 }, { x: 3, y: 3 }] },
      { id: 'far', path: [{ x: 7, y: 7 }, { x: 8, y: 7 }] },
    ]));
    expect(result.uniqueNeighborPairs).toBeGreaterThan(0);
    expect(result.geometricNeighborComponents).toHaveLength(2);
    expect(result.isolatedArrowIds).toEqual(['far']);
    expect(result).not.toHaveProperty('solvable');
  });
});
