import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { BoardViewport, arrowCompositionBounds } from '../src/app/viewport';
import { CURATED_LEVELS, getCuratedLevel, getNextCuratedLevel } from '../src/game/catalog';
import { measureComposition, measureNeighborSpacing } from '../src/game/density';
import { segmentDistance, toBoardPoint } from '../src/game/geometry';
import { analyzeLevel, movementMayCollideWithArrow, nearestArrowAt, simulateMove, validateLevel } from '../src/game/rules';
import { auditBlockerGraph, auditReachableStates } from '../src/game/stateAudit';
import { generateHamiltonianWeave } from '../src/game/authoring/hamiltonianWeave';
import approvedRound17aBaseline from '../docs/archive/round-17a-approved-baseline/adventure-catalog.json';

// Round 14's 62-arrow construction remains an archived historical regression;
// the active Level 10 has a Round 17A independent-route composition.
const level10 = approvedRound17aBaseline.levels[9];

describe('Round 14 Level 10 — The Great Tangle', () => {
  it('freezes a reproducible 18×18 true-grid composition with exactly 62 arrows', () => {
    expect(level10).toMatchObject({
      id: 'first-flight-010', number: 10, title: 'The Great Tangle', authoringSeed: 14010, contentVersion: 1,
      catalogVersion: 'first-flight-r4-large-grid',
    });
    expect([level10.puzzle.width, level10.puzzle.height, level10.puzzle.arrows.length]).toEqual([18, 18, 62]);
    expect(level10.puzzle.grid).toEqual({ spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true });
    expect(createHash('sha256').update(JSON.stringify(level10.puzzle)).digest('hex'))
      .toBe('0b31cb5f29598642c179e96635d053c85c3cf1833a5b84f33cebe122c4912cf8');

    const reproduced = generateHamiltonianWeave(18, 18, 62, 10, 14010);
    expect(reproduced).toBeDefined();
    expect(reproduced!.level).toEqual(level10.puzzle);
    expect(reproduced!.pathSearchNodes).toBe(360);
    expect(reproduced!.routeCuts).toHaveLength(61);

    const occupied = new Set<string>();
    for (const arrow of level10.puzzle.arrows) {
      const local = new Set<string>();
      for (const [index, point] of arrow.path.entries()) {
        expect(Number.isInteger(point.x) && Number.isInteger(point.y), arrow.id).toBe(true);
        expect(point.x).toBeGreaterThanOrEqual(0); expect(point.x).toBeLessThanOrEqual(18);
        expect(point.y).toBeGreaterThanOrEqual(0); expect(point.y).toBeLessThanOrEqual(18);
        const key = `${point.x},${point.y}`;
        expect(local.has(key), `${arrow.id} repeats ${key}`).toBe(false);
        expect(occupied.has(key), `${arrow.id} shares ${key}`).toBe(false);
        local.add(key); occupied.add(key);
        if (index > 0) {
          const previous = arrow.path[index - 1];
          const dx = Math.abs(point.x - previous.x); const dy = Math.abs(point.y - previous.y);
          expect(dx === 0 || dy === 0).toBe(true);
          expect(Math.max(dx, dy)).toBe(1);
        }
      }
    }
    expect(occupied.size).toBe(19 * 19);
    expect(() => validateLevel(level10.puzzle)).not.toThrow();
  });

  it('has five safe openings and a complete simulator-backed blocker-DAG certificate', () => {
    const graph = auditBlockerGraph(level10.puzzle);
    expect(graph).toMatchObject({
      method: 'static-blocker-dag', stateEnumeration: false, completeGuarantee: true,
      arrowCount: 62, blockerEdges: 237, initialLegalMoves: ['g38', 'g48', 'g55', 'g59', 'g62'], dependencyCycles: [],
    });
    expect(() => auditReachableStates(level10.puzzle)).toThrow(/bounded to 20 arrows/i);
    expect(graph.removalSequence).toHaveLength(62);
    const remaining = [...level10.puzzle.arrows];
    for (const id of graph.removalSequence) {
      const moving = remaining.find((arrow) => arrow.id === id)!;
      const stationary = remaining.filter((arrow) => arrow.id !== id);
      expect(simulateMove(moving, stationary, 18, 18, level10.puzzle.grid).ok, id).toBe(true);
      remaining.splice(remaining.indexOf(moving), 1);
    }
    expect(remaining).toEqual([]);
    const metrics = analyzeLevel(level10.puzzle);
    expect(metrics.blockingDependencies).toBe(237);
    expect(metrics.dependencyDepth).toBe(44);
    expect(metrics.initiallyRemovable).toBe(5);
    expect(metrics.interleavedPairs).toBe(76);
    expect(metrics.pathLengths.reduce((sum, length) => sum + length, 0)).toBe(299);
    expect(metrics.pathLengths.filter((length) => length <= 4)).toHaveLength(26);
    expect(metrics.pathLengths.filter((length) => length > 4 && length <= 14)).toHaveLength(34);
    expect(metrics.pathLengths.filter((length) => length > 14)).toHaveLength(2);
    expect(measureComposition(level10.puzzle, 1.01).adjacentGridPathRatio).toBe(1);
    expect(measureNeighborSpacing(level10.puzzle)).toMatchObject({ minimum: 1, p10: 1, median: 1, p90: 1 });
  });

  it('keeps the blocker broad phase conservative and touch/viewport mapping aligned', () => {
    const puzzle = level10.puzzle;
    for (const arrow of puzzle.arrows) for (const other of puzzle.arrows) {
      if (arrow.id === other.id) continue;
      const possible = movementMayCollideWithArrow(arrow, other, puzzle.width, puzzle.height, puzzle.grid);
      const direction = { ...arrow.path.at(-1)! };
      const previous = arrow.path.at(-2)!;
      const dx = direction.x - previous.x; const dy = direction.y - previous.y;
      const routeLength = arrow.path.slice(1).reduce((sum, point, index) => sum + Math.hypot(point.x - arrow.path[index].x, point.y - arrow.path[index].y), 0);
      const rayLength = routeLength + Math.hypot(puzzle.width, puzzle.height) + 2;
      const expanded = [...arrow.path, { x: direction.x + dx * rayLength, y: direction.y + dy * rayLength }].map((point) => toBoardPoint(point, puzzle.grid!.pathOffset));
      const stationary = other.path.map((point) => toBoardPoint(point, puzzle.grid!.pathOffset));
      const sweptWithinHeadClearance = expanded.slice(1).some((point, index) => stationary.slice(1).some((otherPoint, otherIndex) =>
        segmentDistance({ a: expanded[index], b: point }, { a: stationary[otherIndex], b: otherPoint }) <= 1 + 1e-8));
      if (sweptWithinHeadClearance) expect(possible, `${arrow.id}/${other.id} swept corridor`).toBe(true);
      if (!possible) expect(simulateMove(arrow, [other], puzzle.width, puzzle.height, puzzle.grid).ok, `${arrow.id}/${other.id}`).toBe(true);
    }
    for (const arrow of puzzle.arrows) for (let index = 1; index < arrow.path.length; index += 1) {
      const point = { x: (arrow.path[index - 1].x + arrow.path[index].x) / 2, y: (arrow.path[index - 1].y + arrow.path[index].y) / 2 };
      expect(nearestArrowAt(point, puzzle.arrows, 0.75, 0), `${arrow.id} segment ${index - 1}`).toBe(arrow.id);
    }
    for (const viewport of [[320, 396], [390, 622], [430, 710], [1136, 690]]) {
      const bounds = arrowCompositionBounds(puzzle.arrows, puzzle.grid!.pathOffset)!;
      const camera = new BoardViewport(18, 18);
      camera.fitToContent(bounds, viewport[0], viewport[1]);
      expect(camera.viewBox.x).toBeLessThan(bounds.minX);
      expect(camera.viewBox.y).toBeLessThan(bounds.minY);
      expect(camera.viewBox.x + camera.viewBox.width).toBeGreaterThan(bounds.maxX);
      expect(camera.viewBox.y + camera.viewBox.height).toBeGreaterThan(bounds.maxY);
    }
  });

  it('keeps normal progression and pins intentionally revised opening-level versions', () => {
    expect(CURATED_LEVELS).toHaveLength(20);
    expect(getCuratedLevel(10)?.id).toBe('first-flight-010');
    expect(getNextCuratedLevel(CURATED_LEVELS[8])?.id).toBe('first-flight-010');
    expect(getNextCuratedLevel(CURATED_LEVELS[9])?.id).toBe('first-flight-011');
    expect(getNextCuratedLevel(CURATED_LEVELS[10])?.id).toBe('first-flight-012');
    expect(CURATED_LEVELS.slice(0, 9).map(({ id, contentVersion }) => [id, contentVersion])).toEqual([
      ['first-flight-001', 2], ['first-flight-002', 2], ['first-flight-003', 3], ['first-flight-004', 2], ['first-flight-005', 3],
      ['first-flight-006', 3], ['first-flight-007', 4], ['first-flight-008', 5], ['first-flight-009', 5],
    ]);
  });
});
