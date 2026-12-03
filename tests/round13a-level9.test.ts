import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { arrowCompositionBounds, BoardViewport } from '../src/app/viewport';
import { boardGridMarkup } from '../src/app/boardGrid';
import { measureComposition, measureFootprintDensity, measureNeighborSpacing } from '../src/game/density';
import { analyzeLevel, nearestArrowAt, simulateMove, solveLevel, TOUCH_PICK_RADIUS, validateArrow, validateLevel } from '../src/game/rules';
import { catalogContentSignature, CURATED_LEVELS, getCuratedLevel, getNextCuratedLevel } from '../src/game/catalog';
import { auditBlockerGraph, auditReachableStates } from '../src/game/stateAudit';
import archivedLevel from '../docs/archive/round-17/level-09-before.json';
import type { CuratedLevel } from '../src/game/types';

// Round 13A's 50-arrow Level 9 remains frozen as a historical regression
// fixture. The active campaign definition is independently checked by the
// Round 17 reconstruction tests.
const entry = archivedLevel as CuratedLevel;
const routeLengths = [
  2, 5, 4, 3, 7, 7, 7, 6, 6, 4, 3, 4, 7, 5, 7, 5, 6, 4, 3, 7, 5, 5, 3, 6, 4,
  3, 6, 5, 3, 3, 4, 1, 7, 7, 7, 7, 4, 7, 3, 5, 3, 6, 7, 7, 3, 7, 6, 1, 1, 1,
];

describe('Round 13A Level 9 — The Vast Weave', () => {
  it('preserves the original 16×16 true-grid puzzle as an archived reference', () => {
    expect(CURATED_LEVELS).toHaveLength(20);
    expect(entry).toMatchObject({
      id: 'first-flight-009', number: 9, title: 'The Vast Weave',
      catalogVersion: 'first-flight-r4-large-grid', contentVersion: 1,
      puzzle: { number: 9, width: 16, height: 16, grid: { spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true } },
    });
    expect(entry.puzzle.arrows).toHaveLength(50);
    expect(entry.puzzle.arrows.map(({ id }) => id)).toEqual(Array.from({ length: 50 }, (_, index) => `h${String(index + 1).padStart(2, '0')}`));
    expect(entry.puzzle.arrows.map(({ path }) => path.length - 1)).toEqual(routeLengths);
    expect(createHash('sha256').update(catalogContentSignature(entry)).digest('hex'))
      .toBe('bf16ccdb72ccea84ae79f74cf1b29c6a9c69cc9fa92364c23623779148c4452e');
    expect(getCuratedLevel(9)?.id).toBe('first-flight-009');
    expect(getNextCuratedLevel(CURATED_LEVELS[7])?.id).toBe('first-flight-009');
    expect(getNextCuratedLevel(entry)?.id).toBe('first-flight-010');
    expect(boardGridMarkup(16, 16, false, entry.puzzle.grid).match(/M /g)).toHaveLength(34);
  });

  it('uses every visible intersection with varied, valid orthogonal paths and tight footprint coverage', () => {
    const allVertices = entry.puzzle.arrows.flatMap(({ path }) => path.map(({ x, y }) => `${x},${y}`));
    expect(new Set(allVertices).size).toBe(17 * 17);
    expect(new Set(allVertices).size).toBe(289);
    for (const arrow of entry.puzzle.arrows) {
      expect(() => validateArrow(arrow, 16, 16, 9, entry.puzzle.grid), arrow.id).not.toThrow();
      for (let index = 0; index < arrow.path.length; index += 1) {
        const point = arrow.path[index];
        expect(Number.isInteger(point.x) && Number.isInteger(point.y)).toBe(true);
        expect(point.x).toBeGreaterThanOrEqual(0); expect(point.x).toBeLessThanOrEqual(16);
        expect(point.y).toBeGreaterThanOrEqual(0); expect(point.y).toBeLessThanOrEqual(16);
        if (!index) continue;
        const previous = arrow.path[index - 1];
        expect(point.x === previous.x || point.y === previous.y).toBe(true);
        expect(Math.max(Math.abs(point.x - previous.x), Math.abs(point.y - previous.y))).toBe(1);
      }
    }
    expect(() => validateLevel(entry.puzzle)).not.toThrow();
    const metrics = analyzeLevel(entry.puzzle);
    expect(metrics.pathLengths.reduce((sum, length) => sum + length, 0)).toBe(239);
    expect(metrics.pathLengths.filter((length) => length === 1)).toHaveLength(4);
    expect(metrics.pathLengths.filter((length) => length >= 2 && length <= 3)).toHaveLength(11);
    expect(metrics.pathLengths.filter((length) => length >= 4 && length <= 6)).toHaveLength(21);
    expect(metrics.pathLengths.filter((length) => length >= 7)).toHaveLength(14);
    expect(metrics.interleavedPairs).toBe(42);
    expect(metrics.closeSegmentContacts).toBe(838);
    expect(measureComposition(entry.puzzle, 1.01).adjacentGridPathRatio).toBeCloseTo(0.9916317991631799, 6);
    expect(measureNeighborSpacing(entry.puzzle)).toMatchObject({ minimum: 1, p10: 1, median: 1, p90: 1 });
    expect(measureFootprintDensity(entry).largeGapRatio).toBe(0);
    expect(Object.values(metrics.closeSegmentContactsByArrow).every((contacts) => contacts > 0)).toBe(true);
  });

  it('has a complete static blocker-DAG certificate, with simulator agreement and no exact-enumeration claim', () => {
    const graph = auditBlockerGraph(entry.puzzle);
    expect(graph).toMatchObject({ method: 'static-blocker-dag', stateEnumeration: false, completeGuarantee: true,
      arrowCount: 50, blockerEdges: 104, dependencyCycles: [] });
    expect(graph.initialLegalMoves).toEqual(['h01', 'h03', 'h06', 'h07', 'h12', 'h15', 'h22', 'h28', 'h30', 'h45', 'h46', 'h47', 'h48']);
    expect(graph.removalSequence).toHaveLength(50);
    expect(() => auditReachableStates(entry.puzzle)).toThrow(/bounded to 20 arrows/i);

    const analysis = analyzeLevel(entry.puzzle);
    expect(analysis.blockingDependencies).toBe(104);
    expect(analysis.dependencyDepth).toBe(16);
    expect(analysis.initiallyRemovable).toBe(13);
    const solution = solveLevel(entry.puzzle);
    expect(solution).not.toBeNull();
    let remaining = [...entry.puzzle.arrows];
    for (const id of solution!) {
      const moving = remaining.find((arrow) => arrow.id === id)!;
      const stationary = remaining.filter((arrow) => arrow.id !== id);
      expect(simulateMove(moving, stationary, 16, 16, entry.puzzle.grid).ok, id).toBe(true);
      remaining = stationary;
    }
    expect(remaining).toEqual([]);
  });

  it('keeps the full board fitted and every route directly selectable at phone and desktop sizes', () => {
    const viewports = [
      { screen: [320, 568], play: [320, 396] },
      { screen: [390, 844], play: [390, 622] },
      { screen: [430, 932], play: [430, 710] },
      { screen: [1280, 800], play: [1136, 690] },
    ] as const;
    const bounds = arrowCompositionBounds(entry.puzzle.arrows, entry.puzzle.grid!.pathOffset)!;
    for (const viewportSize of viewports) {
      const camera = new BoardViewport(16, 16);
      camera.fitToContent(bounds, viewportSize.play[0], viewportSize.play[1]);
      const fitted = camera.viewBox;
      expect(fitted.x).toBeLessThan(bounds.minX); expect(fitted.y).toBeLessThan(bounds.minY);
      expect(fitted.x + fitted.width).toBeGreaterThan(bounds.maxX); expect(fitted.y + fitted.height).toBeGreaterThan(bounds.maxY);
      camera.zoomAt(2.5, { x: 0, y: 0 });
      camera.panBy(1, -1);
      camera.restoreFit();
      expect(camera.viewBox).toEqual(fitted);
    }
    for (const arrow of entry.puzzle.arrows) {
      const a = arrow.path[0]; const b = arrow.path[1];
      const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      expect(nearestArrowAt(midpoint, entry.puzzle.arrows, TOUCH_PICK_RADIUS, 0), arrow.id).toBe(arrow.id);
    }
  });
});
