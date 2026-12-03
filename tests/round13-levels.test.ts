import { describe, expect, it } from 'vitest';
import { arrowCompositionBounds, BoardViewport } from '../src/app/viewport';
import { measureComposition, measureFootprintDensity, measureNeighborSpacing } from '../src/game/density';
import { analyzeLevel, nearestArrowAt, simulateMove, solveLevel, TOUCH_PICK_RADIUS, validateLevel } from '../src/game/rules';
import { CURATED_LEVELS, getCuratedLevel, getNextCuratedLevel } from '../src/game/catalog';
import { auditBlockerGraph, auditReachableStates } from '../src/game/stateAudit';
import approvedRound17aBaseline from '../docs/archive/round-17a-approved-baseline/adventure-catalog.json';

const largeLevels = CURATED_LEVELS.slice(5, 11);
// Keep the historical Round 13 authored-level regression against its frozen
// Round 17-approved definition. Active Round 17A definitions are audited in
// round17a-condensed-campaign.test.ts.
const levels6To8 = approvedRound17aBaseline.levels.slice(5, 8) as typeof CURATED_LEVELS;
const expectedRouteLengths = [
  [6, 5, 5, 4, 4, 4, 3, 3, 3, 3, 2, 2, 2, 2, 1, 4, 3, 2],
  [8, 7, 6, 5, 5, 4, 4, 3, 3, 3, 2, 2, 2, 2, 2, 1, 5, 4, 3, 2],
  [10, 8, 7, 6, 6, 5, 5, 5, 4, 4, 4, 3, 3, 3, 2, 2, 2, 2, 1, 1, 6, 5, 4, 3, 3],
];

describe('Round 13 larger Adventure Mode content', () => {
  it('adds frozen, deterministic true-grid Levels 6 through 8 without changing the opening five', () => {
    expect(CURATED_LEVELS).toHaveLength(20);
    expect(levels6To8.map(({ id, number, authoringSeed, contentVersion }) => [id, number, authoringSeed, contentVersion])).toEqual([
      ['first-flight-006', 6, 176600, 2], ['first-flight-007', 7, 177700, 3], ['first-flight-008', 8, 180804, 2],
    ]);
    expect(levels6To8.map(({ puzzle }) => [puzzle.width, puzzle.height, puzzle.arrows.length])).toEqual([[10, 10, 18], [12, 12, 20], [14, 14, 25]]);
    for (const [levelIndex, entry] of levels6To8.entries()) {
      const { puzzle } = entry;
      expect(puzzle.grid).toEqual({ spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true });
      expect(new Set(puzzle.arrows.map(({ id }) => id)).size).toBe(puzzle.arrows.length);
      for (const arrow of puzzle.arrows) for (let index = 0; index < arrow.path.length; index += 1) {
        const point = arrow.path[index];
        expect(Number.isInteger(point.x) && Number.isInteger(point.y), `${entry.id}/${arrow.id}`).toBe(true);
        expect(point.x).toBeGreaterThanOrEqual(0); expect(point.x).toBeLessThanOrEqual(puzzle.width);
        expect(point.y).toBeGreaterThanOrEqual(0); expect(point.y).toBeLessThanOrEqual(puzzle.height);
        if (index) {
          const dx = Math.abs(point.x - arrow.path[index - 1].x); const dy = Math.abs(point.y - arrow.path[index - 1].y);
          expect(dx === 0 || dy === 0 || dx === dy).toBe(true);
          expect(Math.max(dx, dy)).toBe(1);
        }
      }
      expect(puzzle.arrows.map(({ path }) => path.length - 1)).toEqual(expectedRouteLengths[levelIndex]);
      expect(() => validateLevel(puzzle), entry.id).not.toThrow();
    }
    expect(getCuratedLevel(6)?.id).toBe('first-flight-006');
    expect(getCuratedLevel(8)?.id).toBe('first-flight-008');
    expect(getNextCuratedLevel(CURATED_LEVELS[4])?.id).toBe('first-flight-006');
    expect(getNextCuratedLevel(CURATED_LEVELS[5])?.id).toBe('first-flight-007');
    expect(getNextCuratedLevel(CURATED_LEVELS[6])?.id).toBe('first-flight-008');
    expect(getNextCuratedLevel(CURATED_LEVELS[7])?.id).toBe('first-flight-009');
    expect(getNextCuratedLevel(CURATED_LEVELS[8])?.id).toBe('first-flight-010');
    expect(getNextCuratedLevel(CURATED_LEVELS[9])?.id).toBe('first-flight-011');
    expect(getNextCuratedLevel(CURATED_LEVELS[10])?.id).toBe('first-flight-012');
  });

  it('exactly audits revised Levels 6–7 and certifies Level 8 with a complete graph proof', () => {
    for (const [levelIndex, entry] of levels6To8.entries()) {
      const puzzle = entry.puzzle;
      const graph = auditBlockerGraph(puzzle);
      expect(graph).toMatchObject({ method: 'static-blocker-dag', stateEnumeration: false, completeGuarantee: true,
        arrowCount: puzzle.arrows.length, blockerEdges: [33, 43, 52][levelIndex],
        dependencyCycles: [] });
      expect(graph.initialLegalMoves).toHaveLength([4, 4, 6][levelIndex]);
      expect(graph.removalSequence).toHaveLength(puzzle.arrows.length);
      if (puzzle.arrows.length <= 20) {
        const exact = auditReachableStates(puzzle);
        expect(exact).toMatchObject(levelIndex === 0
          ? { exact: true, reachableStates: 1305, legalTransitions: 5398, terminalStates: 1, deadlocks: [], dependencyCycles: [] }
          : { exact: true, reachableStates: 344, legalTransitions: 1016, terminalStates: 1, deadlocks: [], dependencyCycles: [] });
      } else expect(() => auditReachableStates(puzzle)).toThrow(/bounded to 20 arrows/i);

      const solution = solveLevel(puzzle);
      expect(solution).not.toBeNull();
      let remaining = [...puzzle.arrows];
      for (const id of solution!) {
        const moving = remaining.find(({ id: candidate }) => candidate === id)!;
        const stationary = remaining.filter(({ id: candidate }) => candidate !== id);
        expect(simulateMove(moving, stationary, puzzle.width, puzzle.height, puzzle.grid).ok, `${entry.id}/${id}`).toBe(true);
        remaining = stationary;
      }
      expect(remaining).toEqual([]);
    }
  });

  it('measures full-board occupancy, path variety, dependencies, and close-path selection', () => {
    const expectations = [
      { routeUnits: 66.698, interleaved: 10, contacts: 187, edges: 33, depth: 5, opening: 4, coverage: 0.9787969162057403 },
      { routeUnits: 87.083, interleaved: 7, contacts: 230, edges: 43, depth: 11, opening: 4, coverage: 0.9330706378041034 },
      { routeUnits: 125.539, interleaved: 7, contacts: 268, edges: 52, depth: 7, opening: 6, coverage: 0.8879148629856498 },
    ];
    levels6To8.forEach((entry, index) => {
      const { puzzle } = entry; const expected = expectations[index];
      const metrics = analyzeLevel(puzzle);
      expect(metrics.pathLengths.reduce((sum, length) => sum + length, 0)).toBeCloseTo(expected.routeUnits, 3);
      expect(metrics.interleavedPairs).toBe(expected.interleaved);
      expect(metrics.closeSegmentContacts).toBe(expected.contacts);
      expect(metrics.blockingDependencies).toBe(expected.edges);
      expect(metrics.dependencyDepth).toBe(expected.depth);
      expect(metrics.initiallyRemovable).toBe(expected.opening);
      const isolated = Object.entries(metrics.interleavedPairsByArrow)
        .filter(([id, degree]) => degree === 0 && metrics.blockersByArrow[id] === 0);
      expect(isolated.map(([id]) => id)).toEqual(entry.number === 6 ? ['g01-17', 'g01-18'] : entry.number === 8 ? ['g01-01', 'g01-04', 'g01-05', 'g01-24'] : []);
      expect(measureComposition(puzzle, 1.01).adjacentGridPathRatio).toBeCloseTo(expected.coverage, 6);
      expect(measureNeighborSpacing(puzzle).p10).toBeGreaterThanOrEqual(entry.number <= 8 ? Math.SQRT1_2 - 1e-8 : 1);
      if (entry.number === 8) expect(measureFootprintDensity(entry).largeGapRatio).toBeCloseTo(0.0344387755, 6);
      for (const arrow of puzzle.arrows) {
        const point = { x: (arrow.path[0].x + arrow.path[1].x) / 2, y: (arrow.path[0].y + arrow.path[1].y) / 2 };
        expect(nearestArrowAt(point, puzzle.arrows, TOUCH_PICK_RADIUS, 0), `${entry.id}/${arrow.id}`).toBe(arrow.id);
      }
    });
  });

  it('fits both boards without clipping at portrait phones and desktop viewports, with zoom reset preserved', () => {
    const viewports = [
      { screen: [320, 568], play: [320, 396] },
      { screen: [390, 844], play: [390, 622] },
      { screen: [430, 932], play: [430, 710] },
      { screen: [1280, 800], play: [1136, 690] },
    ] as const;
    for (const entry of largeLevels) for (const viewportSize of viewports) {
      const bounds = arrowCompositionBounds(entry.puzzle.arrows, entry.puzzle.grid!.pathOffset)!;
      const viewport = new BoardViewport(entry.puzzle.width, entry.puzzle.height);
      viewport.fitToContent(bounds, viewportSize.play[0], viewportSize.play[1]);
      const fitted = viewport.viewBox;
      expect(fitted.x).toBeLessThan(bounds.minX);
      expect(fitted.y).toBeLessThan(bounds.minY);
      expect(fitted.x + fitted.width).toBeGreaterThan(bounds.maxX);
      expect(fitted.y + fitted.height).toBeGreaterThan(bounds.maxY);
      viewport.zoomAt(2.5, { x: 0, y: 0 });
      viewport.restoreFit();
      expect(viewport.viewBox).toEqual(fitted);
    }
  });
});
