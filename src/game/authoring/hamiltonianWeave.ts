import type { Level, Point } from '../types';

export type HamiltonianWeaveResult = {
  level: Level;
  routeCuts: number[];
  pathSearchNodes: number;
  partitionCost: number;
};

export type HamiltonianRouteScale = {
  shortFraction?: number;
  longFraction?: number;
  shortMultiplier?: number;
  longMultiplier?: number;
};

/** Offline authoring experiment: covers each visible grid intersection once,
 * then splits the continuous route only at clear straight-ahead handoffs. */
export function generateHamiltonianWeave(
  width: number,
  height: number,
  arrowCount: number,
  levelNumber: number,
  seed: number,
  searchNodeBudget = 500_000,
  routeScale: HamiltonianRouteScale = {},
): HamiltonianWeaveResult | undefined {
  if (![width, height, arrowCount, levelNumber, seed, searchNodeBudget].every(Number.isInteger)
    || width < 2 || height < 2 || arrowCount < 2 || arrowCount >= (width + 1) * (height + 1) || searchNodeBudget < 1) {
    throw new Error('Hamiltonian-weave dimensions and search budget are invalid');
  }
  const pathResult = findHamiltonianPath(width, height, seed, searchNodeBudget);
  if (!pathResult) return undefined;
  let path = pathResult.path;
  if (!hasOutwardBoundaryExit(path, width, height)) {
    const reversed = [...path].reverse();
    if (!hasOutwardBoundaryExit(reversed, width, height)) return undefined;
    path = reversed;
  }
  const selectedCuts = chooseCuts(path, width, height, arrowCount, seed ^ 0x5a17, routeScale);
  if (!selectedCuts) return undefined;
  const cuts = selectedCuts.map(({ index }) => index);
  const groups: Array<{ start: number; end: number }> = [];
  let start = 0;
  for (const end of cuts) { groups.push({ start, end }); start = end + 1; }
  groups.push({ start, end: path.length - 1 });
  if (groups.length !== arrowCount || groups.some(({ start: from, end }) => end - from < 2)) return undefined;
  const level: Level = {
    number: levelNumber,
    width,
    height,
    grid: { spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true },
    arrows: groups.map(({ start: from, end }, index) => ({
      id: `g${String(index + 1).padStart(2, '0')}`,
      path: path.slice(from, end + 1),
    })),
  };
  return { level, routeCuts: cuts, pathSearchNodes: pathResult.searchNodes, partitionCost: cuts.reduce((sum, cut, index) => sum + Math.abs((cut - (index ? cuts[index - 1] + 1 : 0)) - 5), 0) };
}

function findHamiltonianPath(width: number, height: number, seed: number, nodeBudget: number): { path: Point[]; searchNodes: number } | undefined {
  const columns = width + 1; const rows = height + 1; const pointCount = columns * rows;
  const neighbors = Array.from({ length: pointCount }, (_, id) => {
    const x = id % columns; const y = Math.floor(id / columns);
    return [x > 0 ? id - 1 : -1, x < width ? id + 1 : -1, y > 0 ? id - columns : -1, y < height ? id + columns : -1].filter((value) => value >= 0);
  });
  const random = seededRandom(seed);
  const starts = [0, width, height * columns, pointCount - 1];
  for (let startAttempt = 0; startAttempt < starts.length; startAttempt += 1) {
    const start = starts[(startAttempt + Math.floor(random() * starts.length)) % starts.length];
    const visited = new Uint8Array(pointCount);
    const path = [start]; visited[start] = 1;
    let searchNodes = 0;
    const search = (current: number): boolean => {
      if (path.length === pointCount) return true;
      if (++searchNodes > nodeBudget) return false;
      const options = neighbors[current].filter((next) => !visited[next]).map((next) => ({
        next,
        onward: neighbors[next].filter((candidate) => !visited[candidate]).length,
        tie: random(),
      }));
      options.sort((left, right) => left.onward - right.onward || left.tie - right.tie);
      for (const option of options) {
        visited[option.next] = 1; path.push(option.next);
        if (!hasPrematureIsolatedVertex(neighbors, visited, option.next, pointCount - path.length) && search(option.next)) return true;
        path.pop(); visited[option.next] = 0;
        if (searchNodes > nodeBudget) return false;
      }
      return false;
    };
    if (search(start)) return { path: path.map((id) => ({ x: id % columns, y: Math.floor(id / columns) })), searchNodes };
  }
  return undefined;
}

function hasPrematureIsolatedVertex(neighbors: number[][], visited: Uint8Array, current: number, remainingCount: number): boolean {
  if (remainingCount <= 1) return false;
  for (let id = 0; id < visited.length; id += 1) {
    if (visited[id]) continue;
    if (!neighbors[id].some((next) => !visited[next] || next === current)) return true;
  }
  return false;
}

function hasOutwardBoundaryExit(path: Point[], width: number, height: number): boolean {
  const previous = path.at(-2)!; const end = path.at(-1)!;
  return (end.x === 0 && previous.x === 1 && previous.y === end.y)
    || (end.x === width && previous.x === width - 1 && previous.y === end.y)
    || (end.y === 0 && previous.y === 1 && previous.x === end.x)
    || (end.y === height && previous.y === height - 1 && previous.x === end.x);
}

function chooseCuts(path: Point[], width: number, height: number, arrowCount: number, seed: number, routeScale: HamiltonianRouteScale): Array<{ index: number; kind: 'dependent' | 'safe' }> | undefined {
  const indexByPoint = new Map(path.map((point, index) => [`${point.x},${point.y}`, index]));
  const endIndex = path.length - 1;
  const eligible: Array<{ index: number; kind: 'dependent' | 'safe' }> = [];
  for (let index = 2; index <= endIndex - 3; index += 1) {
    const previous = path[index - 1]; const head = path[index];
    const outwardSafe = (head.x === 0 && previous.x === 1 && previous.y === head.y)
      || (head.x === width && previous.x === width - 1 && previous.y === head.y)
      || (head.y === 0 && previous.y === 1 && previous.x === head.x)
      || (head.y === height && previous.y === height - 1 && previous.x === head.x);
    if (outwardSafe) eligible.push({ index, kind: 'safe' });
    const before = vector(path[index - 1], path[index]);
    const gap = vector(path[index], path[index + 1]);
    const after = vector(path[index + 1], path[index + 2]);
    if (!same(before, gap) || !same(gap, after)) continue;
    let x = path[index].x + gap.x; let y = path[index].y + gap.y;
    let clearForwardOrdering = true;
    while (x >= 0 && x <= width && y >= 0 && y <= height) {
      const aheadIndex = indexByPoint.get(`${x},${y}`);
      if (aheadIndex === undefined || aheadIndex <= index) { clearForwardOrdering = false; break; }
      x += gap.x; y += gap.y;
    }
    if (clearForwardOrdering && !outwardSafe) eligible.push({ index, kind: 'dependent' });
  }
  if (eligible.length < arrowCount - 1) return undefined;

  const shortFraction = routeScale.shortFraction ?? 0.3;
  const longFraction = routeScale.longFraction ?? 0.04;
  const shortMultiplier = routeScale.shortMultiplier ?? 0.62;
  const longMultiplier = routeScale.longMultiplier ?? 3.6;
  if (![shortFraction, longFraction, shortMultiplier, longMultiplier].every(Number.isFinite)
    || shortFraction < 0 || longFraction < 0 || shortFraction + longFraction >= 1
    || shortMultiplier <= 0 || longMultiplier <= 0) throw new Error('Hamiltonian route-scale profile is invalid');
  const averageLength = (path.length - arrowCount) / arrowCount;
  const shortCount = Math.round(arrowCount * shortFraction);
  const longCount = Math.max(2, Math.round(arrowCount * longFraction));
  const minimumLongLength = Object.keys(routeScale).length === 0 ? 16 : 15;
  if (shortCount + longCount >= arrowCount) return undefined;
  const targets = [
    ...Array.from({ length: shortCount }, () => Math.max(2, Math.round(averageLength * shortMultiplier))),
    ...Array.from({ length: arrowCount - shortCount - longCount }, () => Math.max(4, Math.round(averageLength))),
    ...Array.from({ length: longCount }, () => Math.max(minimumLongLength, Math.round(averageLength * longMultiplier))),
  ];
  const random = seededRandom(seed);
  for (let index = targets.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [targets[index], targets[other]] = [targets[other], targets[index]];
  }
  const targetInitialMoves = Math.max(4, Math.round(arrowCount * 0.12));
  const memo = new Map<string, { cost: number; cuts: Array<{ index: number; kind: 'dependent' | 'safe' }> } | null>();
  const solve = (start: number, arrowIndex: number, safeCutsUsed: number): { cost: number; cuts: Array<{ index: number; kind: 'dependent' | 'safe' }> } | undefined => {
    const key = `${start}:${arrowIndex}:${safeCutsUsed}`;
    if (memo.has(key)) return memo.get(key) ?? undefined;
    const remainingArrows = arrowCount - arrowIndex;
    if (remainingArrows === 1) {
      const length = endIndex - start;
      if (length < 2) { memo.set(key, null); return undefined; }
      const initialMoveDifference = safeCutsUsed + 1 - targetInitialMoves;
      const result = { cost: lengthCost(length, targets[arrowIndex]) + initialMoveDifference ** 2 * 2, cuts: [] };
      memo.set(key, result); return result;
    }
    let bestResult: { cost: number; cuts: Array<{ index: number; kind: 'dependent' | 'safe' }> } | undefined;
    for (const candidate of eligible) {
      const cut = candidate.index;
      if (cut < start + 2) continue;
      if (endIndex - cut - 1 < 2 * (remainingArrows - 1)) break;
      const rest = solve(cut + 1, arrowIndex + 1, safeCutsUsed + Number(candidate.kind === 'safe'));
      if (!rest) continue;
      const cost = lengthCost(cut - start, targets[arrowIndex]) + rest.cost;
      if (!bestResult || cost < bestResult.cost) bestResult = { cost, cuts: [candidate, ...rest.cuts] };
    }
    memo.set(key, bestResult ?? null);
    return bestResult;
  };
  return solve(0, 0, 0)?.cuts;
}

function lengthCost(length: number, target: number): number { return (length - target) ** 2; }
function vector(a: Point, b: Point): Point { return { x: b.x - a.x, y: b.y - a.y }; }
function same(a: Point, b: Point): boolean { return a.x === b.x && a.y === b.y; }
function seededRandom(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let mixed = value;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
