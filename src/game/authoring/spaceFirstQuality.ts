import type { Level, Point, PuzzleDevice } from '../types';

/**
 * Descriptive geometry audit for offline authoring. Direction and turn counts
 * are deliberately not combined into a preferred direction or complexity score.
 */
export function analyzeSpaceFirstComposition(level: Level, devices: readonly PuzzleDevice[] = []) {
  const occupiedIntersections = new Set<string>();
  const occupiedCells = new Set<string>();
  const directions = { horizontal: 0, vertical: 0, diagonal: 0 };
  const turnDistribution: Record<string, number> = {};
  const routeLengths: number[] = [];
  const reservedCells = new Set<string>();
  const deviceIntersections = new Set(devices.map(({ at }) => key(at)));

  for (const device of devices) {
    const x = cellCoordinate(device.at.x, level.width);
    const y = cellCoordinate(device.at.y, level.height);
    reservedCells.add(`${x}:${y}`);
  }

  for (const arrow of level.arrows) {
    let turns = 0;
    let previous: Point | undefined;
    let routeLength = 0;
    for (let index = 0; index < arrow.path.length; index += 1) {
      const point = arrow.path[index];
      occupiedIntersections.add(key(point));
      if (index === 0) continue;
      const prior = arrow.path[index - 1];
      const dx = Math.sign(point.x - prior.x);
      const dy = Math.sign(point.y - prior.y);
      routeLength += Math.hypot(point.x - prior.x, point.y - prior.y);
      if (dx !== 0 && dy !== 0) directions.diagonal += 1;
      else if (dx !== 0) directions.horizontal += 1;
      else directions.vertical += 1;
      if (previous && (previous.x !== dx || previous.y !== dy)) turns += 1;
      previous = { x: dx, y: dy };
      rasterizeCells(prior, point, level.width, level.height, occupiedCells);
    }
    routeLengths.push(routeLength);
    const band = turns === 0 ? 'straight' : turns === 1 ? 'one-turn' : turns <= 3 ? 'two-to-three-turns' : 'four-plus-turns';
    turnDistribution[band] = (turnDistribution[band] ?? 0) + 1;
  }

  const allCellCount = level.width * level.height;
  const usableIntersectionCount = Math.max(0, (level.width + 1) * (level.height + 1) - deviceIntersections.size);
  const occupiedUsableIntersections = [...occupiedIntersections].filter((point) => !deviceIntersections.has(point)).length;
  const availableCells = new Set<string>();
  for (let y = 0; y < level.height; y += 1) for (let x = 0; x < level.width; x += 1) {
    const id = `${x}:${y}`;
    if (!reservedCells.has(id)) availableCells.add(id);
  }
  const emptyCells = new Set([...availableCells].filter((id) => !occupiedCells.has(id)));
  const emptyComponents = connectedComponents(emptyCells, level.width, level.height);
  const adjacentEmptyCells = [...emptyCells].filter((id) => {
    const [x, y] = parseCell(id);
    return [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].some(([nx, ny]) => occupiedCells.has(`${nx}:${ny}`));
  }).length;
  const interiorComponents = emptyComponents.filter((component) => !component.some((id) => {
    const [x, y] = parseCell(id);
    return x === 0 || y === 0 || x === level.width - 1 || y === level.height - 1;
  }));
  const sortedRoutes = [...routeLengths].sort((a, b) => a - b);
  const totalRouteLength = routeLengths.reduce((sum, value) => sum + value, 0);
  const sortedGaps = emptyComponents.map((component) => component.length).sort((a, b) => b - a);
  const threshold = Math.max(4, Math.ceil(allCellCount * 0.03));

  return {
    board: [level.width, level.height],
    arrowCount: level.arrows.length,
    totalSegments: directions.horizontal + directions.vertical + directions.diagonal,
    totalRouteLength: round(totalRouteLength),
    routeLengthDistribution: sortedRoutes.map(round),
    routeLengthBands: {
      short: routeLengths.filter((value) => value <= 4).length,
      medium: routeLengths.filter((value) => value > 4 && value <= 14).length,
      long: routeLengths.filter((value) => value > 14).length,
    },
    turnDistribution,
    segmentsByDirection: directions,
    straightArrowCount: turnDistribution.straight ?? 0,
    occupiedIntersections: occupiedIntersections.size,
    usableIntersections: usableIntersectionCount,
    occupiedUsableIntersections,
    intersectionOccupancy: ratio(occupiedUsableIntersections, usableIntersectionCount),
    occupiedCells: occupiedCells.size,
    availableCells: availableCells.size,
    cellCoverage: ratio(occupiedCells.size, allCellCount),
    usableCellCoverage: ratio([...occupiedCells].filter((id) => availableCells.has(id)).length, availableCells.size),
    adjacentEmptyCellCoverage: ratio(adjacentEmptyCells, emptyCells.size),
    emptyCellCount: emptyCells.size,
    emptyComponentCount: emptyComponents.length,
    emptyComponentSizes: sortedGaps,
    largestEmptyComponent: sortedGaps[0] ?? 0,
    largeGapCellCount: sortedGaps.filter((size) => size >= threshold).reduce((sum, size) => sum + size, 0),
    largeGapThreshold: threshold,
    maximumInteriorEmptyRegion: Math.max(0, ...interiorComponents.map((component) => component.length)),
    deviceCount: devices.length,
    deviceReservedCells: reservedCells.size,
    deviceReservedIntersections: deviceIntersections.size,
  };
}

/** Candidate triage score. Direction, turns, and raw dependency counts are intentionally absent. */
export function scoreSpaceFirstContribution(before: ReturnType<typeof analyzeSpaceFirstComposition>, after: ReturnType<typeof analyzeSpaceFirstComposition>, uniqueNeighborGain: number): number {
  return (after.usableCellCoverage - before.usableCellCoverage) * 8
    + (before.largestEmptyComponent - after.largestEmptyComponent) / Math.max(1, before.availableCells) * 4
    + (after.adjacentEmptyCellCoverage - before.adjacentEmptyCellCoverage) * 3
    + uniqueNeighborGain * 0.3;
}

function rasterizeCells(a: Point, b: Point, width: number, height: number, target: Set<string>): void {
  const span = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.max(2, Math.ceil(span * 8));
  // Sample inside each subinterval rather than at vertices. Endpoints belong
  // to two neighboring cells and should not inflate coverage for a straight
  // route relative to a diagonal of the same length.
  for (let step = 0; step < steps; step += 1) {
    const t = (step + 0.5) / steps;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    target.add(`${cellCoordinate(x, width)}:${cellCoordinate(y, height)}`);
  }
}

function connectedComponents(cells: Set<string>, width: number, height: number): string[][] {
  const remaining = new Set(cells);
  const components: string[][] = [];
  while (remaining.size) {
    const start = remaining.values().next().value as string;
    remaining.delete(start);
    const component = [start];
    for (let cursor = 0; cursor < component.length; cursor += 1) {
      const [x, y] = parseCell(component[cursor]);
      for (const neighbor of [`${x - 1}:${y}`, `${x + 1}:${y}`, `${x}:${y - 1}`, `${x}:${y + 1}`]) {
        const [nx, ny] = parseCell(neighbor);
        if (nx < 0 || ny < 0 || nx >= width || ny >= height || !remaining.delete(neighbor)) continue;
        component.push(neighbor);
      }
    }
    components.push(component);
  }
  return components;
}

function cellCoordinate(value: number, size: number): number { return Math.max(0, Math.min(size - 1, Math.floor(value))); }
function parseCell(id: string): [number, number] { const [x, y] = id.split(':').map(Number); return [x, y]; }
function key(point: Point): string { return `${point.x}:${point.y}`; }
function ratio(numerator: number, denominator: number): number { return denominator ? +((numerator / denominator).toFixed(4)) : 0; }
function round(value: number): number { return +value.toFixed(3); }
