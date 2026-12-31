import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

// These waypoint sequences are hand-authored compositions. This file only
// expands each explicitly drawn straight/45-degree leg into the unit-grid
// vertices required by the gameplay format; it does not search or generate routes.
const prototypes = [
  {
    id: 'construction-compact-tangle', title: 'Compact Tangle', group: 'Manual Weaves',
    purpose: 'Clear the outer wrap first, then look for arrows nested inside its bends.', width: 6, height: 6, diagonals: 0,
    routes: [
      ['ct-outer', [[0, 1], [0, 6], [6, 6], [6, 0]]],
      ['ct-middle', [[5, 1], [5, 5], [2, 5], [2, 3], [3, 3], [3, 2], [2, 2]]],
      ['ct-straight', [[3, 4], [4, 4]]],
      ['ct-inner', [[4, 2], [4, 3]]],
      ['ct-top', [[3, 0], [3, 1]]],
    ],
  },
  {
    id: 'construction-nested-weave', title: 'Nested Weave', group: 'Manual Weaves',
    purpose: 'Clear the outer wrap, then choose between the nested bend and its short interior arrow.', width: 8, height: 8, diagonals: 0,
    routes: [
      ['nw-outer', [[0, 1], [0, 8], [8, 8], [8, 0]]],
      ['nw-wrap', [[7, 1], [1, 1], [1, 7], [7, 7], [7, 6]]],
      ['nw-inner', [[2, 5], [2, 3], [3, 3], [3, 4], [5, 4], [5, 2], [6, 2]]],
      ['nw-straight', [[4, 5], [5, 5]]],
      ['nw-center-fill', [[4, 6], [6, 6]]],
      ['nw-right-fill', [[6, 3], [6, 4]]],
    ],
  },
  {
    id: 'construction-mixed-tangle', title: 'Mixed Tangle', group: 'Manual Weaves',
    purpose: 'Compare orthogonal wraps with a few diagonal corner transitions that fit this layout.', width: 8, height: 8, diagonals: 4,
    routes: [
      ['mt-frame', [[0, 1], [0, 8], [8, 8], [8, 0]]],
      ['mt-lower-wrap', [[2, 2], [2, 6], [3, 7], [5, 7], [6, 6], [6, 7]]],
      ['mt-inner-arch', [[3, 2], [3, 5], [4, 5], [4, 6], [5, 6], [5, 5], [5, 4]]],
      ['mt-east-straight', [[4, 2], [5, 2]]],
      ['mt-center-straight', [[4, 3], [4, 4]]],
      ['mt-north-straight', [[1, 1], [4, 1]]],
      ['mt-east-hook', [[6, 1], [7, 1], [7, 2]]],
      ['mt-east-lane', [[7, 4], [7, 6]]],
    ],
  },
  {
    id: 'construction-deep-weave', title: 'Deep Weave', group: 'Manual Weaves',
    purpose: 'Long routes wrap around one another while short paths occupy the interior gaps.', width: 12, height: 12, diagonals: 8,
    routes: [
      ['dw-frame', [[0, 1], [0, 12], [12, 12], [12, 0]]],
      ['dw-lower-wrap', [[2, 2], [2, 9], [2, 10], [3, 10], [9, 10], [10, 10], [10, 9], [11, 9]]],
      ['dw-west-arch', [[3, 2], [3, 7], [4, 8], [8, 8], [9, 7], [9, 5], [10, 4], [11, 5]]],
      ['dw-center-hook', [[4, 3], [4, 6], [5, 7], [7, 7], [7, 5], [6, 4]]],
      ['dw-short-south', [[8, 4], [8, 5]]],
      ['dw-center-south', [[6, 5], [6, 6]]],
      ['dw-east-south', [[8, 2], [8, 3]]],
      ['dw-west-channel', [[1, 3], [1, 6]]],
      ['dw-east-channel', [[11, 2], [11, 4]]],
    ],
  },
  {
    id: 'construction-large-tangle', title: 'Large Tangle', group: 'Manual Weaves',
    purpose: 'Trace the independent backbone routes, then work through the short arrows tucked between them.', width: 16, height: 16, diagonals: 12,
    routes: [
      ['lt-west-backbone', [[5, 2], [5, 11], [6, 12], [8, 12], [9, 11], [9, 14], [1, 14], [0, 14]]],
      ['lt-north-wrap', [[2, 8], [2, 2], [2, 1], [10, 1], [11, 1], [11, 2], [11, 4], [12, 4], [12, 5], [14, 5], [15, 5], [15, 1], [15, 0]]],
      ['lt-south-arch', [[7, 4], [7, 8], [8, 9], [12, 9], [13, 8], [13, 7], [14, 6], [16, 6]]],
      ['lt-east-hook', [[11, 11], [12, 11], [12, 12], [13, 12], [14, 12], [14, 16]]],
      ['lt-upper-hook', [[4, 3], [4, 4], [3, 5], [3, 7], [4, 8]]],
      ['lt-east-straight', [[10, 8], [11, 8]]],
      ['lt-east-riser', [[12, 2], [14, 2], [14, 4]]],
      ['lt-southeast-wrap', [[10, 11], [10, 14], [12, 14], [13, 14], [13, 13]]],
      ['lt-west-channel', [[1, 3], [1, 6]]],
      ['lt-central-hook', [[3, 10], [4, 10], [4, 12], [5, 13], [6, 13]]],
      ['lt-south-straight', [[7, 13], [8, 13]]],
      ['lt-east-channel', [[11, 7], [12, 7]]],
    ],
  },
  {
    id: 'construction-cross-stitch', title: 'Cross Stitch', group: 'Manual Weaves',
    purpose: 'Follow the paths into the center. An open edge does not always mean the arrow can leave.', width: 12, height: 12, diagonals: 5,
    routes: [
      ['cs-north-thread', [[0,4],[0,1],[5,1],[5,2],[7,2],[7,4],[6,4],[6,5],[5,5]]],
      ['cs-east-thread', [[12,4],[12,8],[11,9],[8,9],[7,8],[7,6],[8,5],[9,5],[9,4],[8,4]]],
      ['cs-southwest-thread', [[0,11],[4,11],[4,8],[2,8],[2,5],[1,5]]],
      ['cs-west-thread', [[1,2],[4,2],[4,3],[1,3],[1,4],[3,4],[3,6],[4,6],[4,7],[5,7],[5,9]]],
      ['cs-northeast-fold', [[6,1],[11,1],[11,2],[8,2],[8,3],[10,3],[10,4],[11,4]]],
      ['cs-south-thread', [[0,12],[6,12],[6,10],[8,10],[8,11],[10,11],[10,10],[12,10]]],
      ['cs-center-riser', [[6,9],[6,6],[7,5]]],
      ['cs-east-fold', [[9,8],[10,8],[10,6],[11,5],[11,7]]],
      ['cs-west-filler', [[1,6],[1,9],[2,9],[2,10]]],
    ],
  },
];

function expandLeg(a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  if (!steps || (dx && dy && Math.abs(dx) !== Math.abs(dy))) throw new Error(`Illegal authored leg ${a} -> ${b}`);
  const sx = Math.sign(dx), sy = Math.sign(dy);
  return Array.from({ length: steps }, (_, i) => ({ x: a[0] + sx * (i + 1), y: a[1] + sy * (i + 1) }));
}

const output = prototypes.map(({ id, title, group, purpose, width, height, diagonals, routes }) => ({
  id, title, group, purpose,
  puzzle: {
    number: 0, width, height,
    grid: { spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true },
    arrows: routes.map(([arrowId, waypoints]) => ({
      id: arrowId,
      path: waypoints.slice(1).reduce((path, point, index) => [...path, ...expandLeg(waypoints[index], point)], [{ x: waypoints[0][0], y: waypoints[0][1] }]),
    })),
  },
  devices: [],
  diagonalSections: countDiagonalSections(routes),
  diagonalCeiling: diagonals,
}));

function countDiagonalSections(routes) {
  let total = 0;
  for (const [, points] of routes) {
    let previous = '';
    for (let index = 1; index < points.length; index += 1) {
      const dx = Math.sign(points[index][0] - points[index - 1][0]);
      const dy = Math.sign(points[index][1] - points[index - 1][1]);
      const direction = dx && dy ? `${dx},${dy}` : '';
      if (direction && direction !== previous) total += 1;
      previous = direction;
    }
  }
  return total;
}

// Preserve the separately reviewed Seam Junction prototype when rebuilding the catalog.
output.push(JSON.parse(readFileSync(new URL('./seam-junction.json', import.meta.url), 'utf8')));

mkdirSync('src/game/constructionLab', { recursive: true });
writeFileSync('src/game/constructionLab/content.json', `${JSON.stringify(output, null, 2)}\n`);
console.log(JSON.stringify(output.map(({ id, puzzle }) => ({ id, grid: `${puzzle.width}x${puzzle.height}`, arrows: puzzle.arrows.length })), null, 2));
