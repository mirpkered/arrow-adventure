import type { Level } from '../types';

export type DiagonalArrowMeasure = {
  arrowId: string;
  sectionCount: number;
  unitSegments: number;
  euclideanLength: number;
  longestSection: number;
  sections: Array<{ direction: 'NE' | 'NW' | 'SE' | 'SW'; unitSegments: number }>;
};

/** Count maximal same-direction diagonal runs along each authored polyline. */
export function analyzeDiagonalUsage(level: Pick<Level, 'width' | 'height' | 'arrows'>) {
  const arrows: DiagonalArrowMeasure[] = level.arrows.map(({ id, path }) => {
    const sections: DiagonalArrowMeasure['sections'] = [];
    let direction: DiagonalArrowMeasure['sections'][number]['direction'] | undefined;
    let currentLength = 0;
    let unitSegments = 0;
    let euclideanLength = 0;
    const finishSection = () => {
      if (direction && currentLength > 0) sections.push({ direction, unitSegments: currentLength });
      direction = undefined;
      currentLength = 0;
    };

    for (let index = 1; index < path.length; index += 1) {
      const dx = path[index].x - path[index - 1].x;
      const dy = path[index].y - path[index - 1].y;
      if (dx !== 0 && dy !== 0 && Math.abs(dx) === Math.abs(dy)) {
        const nextDirection = `${dy < 0 ? 'N' : 'S'}${dx > 0 ? 'E' : 'W'}` as DiagonalArrowMeasure['sections'][number]['direction'];
        const length = Math.abs(dx);
        if (nextDirection !== direction) finishSection();
        direction = nextDirection;
        currentLength += length;
        unitSegments += length;
        euclideanLength += Math.hypot(dx, dy);
      } else finishSection();
    }
    finishSection();
    return {
      arrowId: id,
      sectionCount: sections.length,
      unitSegments,
      euclideanLength: round(euclideanLength),
      longestSection: Math.max(0, ...sections.map(({ unitSegments: length }) => length)),
      sections,
    };
  });
  const maximumGridDimension = Math.max(level.width, level.height);
  const allowance = diagonalSectionAllowance(maximumGridDimension);
  const sectionCount = arrows.reduce((sum, arrow) => sum + arrow.sectionCount, 0);
  const unitSegments = arrows.reduce((sum, arrow) => sum + arrow.unitSegments, 0);
  const euclideanLength = arrows.reduce((sum, arrow) => sum + arrow.euclideanLength, 0);
  return {
    grid: [level.width, level.height] as const,
    maximumGridDimension,
    allowance,
    sectionCount,
    arrowsWithDiagonals: arrows.filter(({ sectionCount: count }) => count > 0).length,
    unitSegments,
    euclideanLength: round(euclideanLength),
    longestSection: Math.max(0, ...arrows.map(({ longestSection: length }) => length)),
    withinAllowance: sectionCount <= allowance,
    arrows,
  };
}

/** Provisional Round 18 ceiling selected by the larger visible-grid dimension. */
export function diagonalSectionAllowance(maximumGridDimension: number): number {
  if (!Number.isInteger(maximumGridDimension) || maximumGridDimension < 1 || maximumGridDimension > 20) {
    throw new Error('Round 18 diagonal guidepost supports integer grid dimensions from 1 through 20');
  }
  if (maximumGridDimension <= 6) return 2;
  if (maximumGridDimension <= 8) return 4;
  if (maximumGridDimension <= 12) return 8;
  if (maximumGridDimension <= 16) return 12;
  return 16;
}

/** Candidate authoring gate; deliberately not wired into historical catalog validation. */
export function assertRound18DiagonalGuidepost(level: Pick<Level, 'width' | 'height' | 'arrows'>): ReturnType<typeof analyzeDiagonalUsage> {
  const result = analyzeDiagonalUsage(level);
  if (!result.withinAllowance) {
    throw new Error(`Candidate has ${result.sectionCount} continuous diagonal sections; Round 18 allowance is ${result.allowance} for ${result.maximumGridDimension}×${result.maximumGridDimension} maximum dimension`);
  }
  return result;
}

function round(value: number): number { return Math.round(value * 1000) / 1000; }
