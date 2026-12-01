import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { BoardViewport, arrowCompositionBounds } from '../src/app/viewport';
import { boardGridMarkup } from '../src/app/boardGrid';
import { measureComposition, measureNeighborSpacing } from '../src/game/density';
import { nearestArrowAt, simulateMove, solveLevel, TOUCH_PICK_RADIUS, validateLevel, analyzeLevel } from '../src/game/rules';
import { auditBlockerGraph, auditReachableStates } from '../src/game/stateAudit';
import { CURATED_LEVELS, getCuratedLevel, getNextCuratedLevel, validateCuratedLevels } from '../src/game/catalog';
import { generateHamiltonianWeave } from '../src/game/authoring/hamiltonianWeave';

const entry = CURATED_LEVELS[10];

describe('Round 14 Level 11 — The Labyrinth', () => {
  it('freezes a reproducible 20×20 true-grid composition with 75 orthogonal arrows', () => {
    expect(entry).toMatchObject({
      id: 'first-flight-011', number: 11, title: 'The Labyrinth', authoringSeed: 14110, contentVersion: 1,
      catalogVersion: 'first-flight-r4-large-grid',
    });
    expect([entry.puzzle.width, entry.puzzle.height, entry.puzzle.arrows.length]).toEqual([20, 20, 75]);
    expect(entry.puzzle.grid).toEqual({ spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true });
    expect(createHash('sha256').update(JSON.stringify(entry.puzzle)).digest('hex'))
      .toBe('c0a0d090a1080b538e29fa5eafcf1dab7f8c906c680c34cf0c8bf920abda4036');

    const reproduced = generateHamiltonianWeave(20, 20, 75, 11, 14110);
    expect(reproduced).toBeDefined();
    expect(reproduced!.level).toEqual(entry.puzzle);
    expect(reproduced!.pathSearchNodes).toBe(440);
    expect(reproduced!.routeCuts).toHaveLength(74);

    const occupied = new Set<string>();
    for (const arrow of entry.puzzle.arrows) {
      for (let index = 0; index < arrow.path.length; index += 1) {
        const point = arrow.path[index];
        expect(Number.isInteger(point.x) && Number.isInteger(point.y), arrow.id).toBe(true);
        expect(point.x).toBeGreaterThanOrEqual(0); expect(point.x).toBeLessThanOrEqual(20);
        expect(point.y).toBeGreaterThanOrEqual(0); expect(point.y).toBeLessThanOrEqual(20);
        const key = `${point.x},${point.y}`;
        expect(occupied.has(key), `${arrow.id} repeats ${key}`).toBe(false);
        occupied.add(key);
        if (index > 0) {
          const previous = arrow.path[index - 1];
          const dx = Math.abs(point.x - previous.x); const dy = Math.abs(point.y - previous.y);
          expect(dx === 0 || dy === 0).toBe(true);
          expect(Math.max(dx, dy)).toBe(1);
        }
      }
    }
    expect(occupied.size).toBe(21 * 21);
    expect(boardGridMarkup(20, 20, false, entry.puzzle.grid).match(/M /g)).toHaveLength(42);
    expect(() => validateLevel(entry.puzzle)).not.toThrow();
    expect(() => validateCuratedLevels()).not.toThrow();
  });

  it('has a complete static blocker-DAG certificate without claiming exact subset enumeration', () => {
    const graph = auditBlockerGraph(entry.puzzle);
    expect(graph).toMatchObject({
      method: 'static-blocker-dag', stateEnumeration: false, completeGuarantee: true,
      arrowCount: 75, blockerEdges: 325,
      initialLegalMoves: ['g25', 'g51', 'g59', 'g63', 'g70', 'g75'],
      dependencyCycles: [],
    });
    expect(graph.removalSequence).toHaveLength(75);
    expect(() => auditReachableStates(entry.puzzle)).toThrow(/bounded to 20 arrows/i);

    const metrics = analyzeLevel(entry.puzzle);
    expect(metrics.pathLengths.reduce((sum, length) => sum + length, 0)).toBe(366);
    expect(metrics.pathLengths.filter((length) => length <= 4)).toHaveLength(32);
    expect(metrics.pathLengths.filter((length) => length > 4 && length <= 14)).toHaveLength(40);
    expect(metrics.pathLengths.filter((length) => length > 14)).toHaveLength(3);
    expect(metrics.interleavedPairs).toBe(91);
    expect(metrics.closeSegmentContacts).toBe(1404);
    expect(metrics.blockingDependencies).toBe(325);
    expect(metrics.dependencyDepth).toBe(49);
    expect(metrics.initiallyRemovable).toBe(6);
    expect(measureComposition(entry.puzzle, 1.01).adjacentGridPathRatio).toBeCloseTo(0.9836065573770492, 6);
    expect(measureNeighborSpacing(entry.puzzle)).toMatchObject({ minimum: 1, p10: 1, median: 1, p90: 1 });

    const solution = solveLevel(entry.puzzle);
    expect(solution).toHaveLength(75);
    let remaining = [...entry.puzzle.arrows];
    for (const id of solution!) {
      const moving = remaining.find((arrow) => arrow.id === id)!;
      const stationary = remaining.filter((arrow) => arrow.id !== id);
      expect(simulateMove(moving, stationary, 20, 20, entry.puzzle.grid).ok, id).toBe(true);
      remaining.splice(remaining.indexOf(moving), 1);
    }
    expect(remaining).toEqual([]);
  });

  it('fits the complete board and keeps every arrow segment selectable on phone and desktop viewports', () => {
    const viewports = [
      { screen: [320, 568], play: [320, 396] },
      { screen: [390, 844], play: [390, 622] },
      { screen: [430, 932], play: [430, 710] },
      { screen: [1280, 800], play: [1136, 690] },
    ] as const;
    const bounds = arrowCompositionBounds(entry.puzzle.arrows, entry.puzzle.grid!.pathOffset)!;
    for (const viewportSize of viewports) {
      const camera = new BoardViewport(20, 20);
      camera.fitToContent(bounds, viewportSize.play[0], viewportSize.play[1]);
      expect(camera.viewBox.x).toBeLessThan(bounds.minX); expect(camera.viewBox.y).toBeLessThan(bounds.minY);
      expect(camera.viewBox.x + camera.viewBox.width).toBeGreaterThan(bounds.maxX);
      expect(camera.viewBox.y + camera.viewBox.height).toBeGreaterThan(bounds.maxY);
    }
    for (const arrow of entry.puzzle.arrows) for (let index = 1; index < arrow.path.length; index += 1) {
      const start = arrow.path[index - 1]; const end = arrow.path[index];
      const point = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
      expect(nearestArrowAt(point, entry.puzzle.arrows, TOUCH_PICK_RADIUS, 0), `${arrow.id}/${index}`).toBe(arrow.id);
    }
  });

  it('appends after Level 10 without changing its frozen progression boundary', () => {
    expect(CURATED_LEVELS).toHaveLength(11);
    expect(getCuratedLevel(11)?.id).toBe('first-flight-011');
    expect(getNextCuratedLevel(CURATED_LEVELS[9])?.id).toBe('first-flight-011');
    expect(getNextCuratedLevel(CURATED_LEVELS[10])).toBeUndefined();
    expect(CURATED_LEVELS.slice(0, 10).map(({ id }) => id)).toEqual(Array.from({ length: 10 }, (_, index) => `first-flight-${String(index + 1).padStart(3, '0')}`));
  });
});
