import { describe, expect, it } from 'vitest';
import { arrowsCollide, pathBounds, pathBoundsMayCollide } from '../src/game/geometry';
import type { Arrow } from '../src/game/types';

describe('conservative arrow collision broad phase', () => {
  it('retains close head-to-body and body-to-body contacts for exact narrow-phase checks', () => {
    const pairs: Array<[Arrow, Arrow]> = [
      [
        { id: 'northbound', path: [{ x: 1, y: 1 }, { x: 1, y: 2 }] },
        { id: 'near-head', path: [{ x: 0.05, y: 2.2 }, { x: 1, y: 2.2 }] },
      ],
      [
        { id: 'horizontal', path: [{ x: 0, y: 4 }, { x: 2, y: 4 }] },
        { id: 'near-body', path: [{ x: 1, y: 3.8 }, { x: 1, y: 4.2 }] },
      ],
    ];

    for (const [left, right] of pairs) {
      expect(arrowsCollide(left, right, 0, 0)).toBe(true);
      expect(pathBoundsMayCollide(pathBounds(left.path), pathBounds(right.path))).toBe(true);
    }
  });

  it('rejects only pairs separated beyond the rendered head and collision envelope', () => {
    const left = { id: 'left', path: [{ x: 1, y: 1 }, { x: 1, y: 2 }] };
    const right = { id: 'right', path: [{ x: 2.2, y: 1 }, { x: 2.2, y: 2 }] };
    expect(pathBoundsMayCollide(pathBounds(left.path), pathBounds(right.path))).toBe(false);
    expect(arrowsCollide(left, right, 0, 0)).toBe(false);
  });

  it('keeps extra-clearance samples inside the broad-phase envelope', () => {
    const left = { id: 'left', path: [{ x: 0, y: 0 }, { x: 0, y: 1 }] };
    const right = { id: 'right', path: [{ x: 0.8, y: 0.25 }, { x: 1.8, y: 0.25 }] };
    expect(pathBoundsMayCollide(pathBounds(left.path), pathBounds(right.path), 0.2)).toBe(true);
    if (arrowsCollide(left, right, 0.2, 0)) {
      expect(pathBoundsMayCollide(pathBounds(left.path), pathBounds(right.path), 0.2)).toBe(true);
    }
  });
});
