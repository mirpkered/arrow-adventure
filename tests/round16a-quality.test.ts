import { describe, expect, it } from 'vitest';
import { CURATED_LEVELS } from '../src/game/catalog';
import { generateGridForest } from '../src/game/authoring/gridForest';
import { generateHamiltonianWeave } from '../src/game/authoring/hamiltonianWeave';
import { generateMultiRegionWeave } from '../src/game/authoring/multiRegionWeave';
import { auditBlockerGraph } from '../src/game/stateAudit';
import { analyzeDependencies, analyzeDevices, asQualityLab, qualityWarnings, removalOrderDiversity, routeMetrics, sampleRemovalTrace } from '../src/game/authoring/puzzleQuality';
import { rankAcyclicOrientations } from '../src/game/authoring/orientationQuality';
import { pointToPolylineDistance } from '../src/game/geometry';

describe('Round 16A puzzle-quality diagnostics', () => {
  it('keeps route measures stable and separates physical composition from dependency structure', () => {
    const level = CURATED_LEVELS[14];
    const firstGeometry = routeMetrics(level.puzzle);
    const secondGeometry = routeMetrics(level.puzzle);
    expect(firstGeometry).toEqual(secondGeometry);
    expect(firstGeometry.routeLengths).toHaveLength(level.puzzle.arrows.length);
    expect(firstGeometry.routeLengthBands.short + firstGeometry.routeLengthBands.medium + firstGeometry.routeLengthBands.long).toBe(level.puzzle.arrows.length);
    expect(firstGeometry.segmentDirections).toEqual(secondGeometry.segmentDirections);

    const graph = analyzeDependencies(asQualityLab(level));
    expect(graph.edgeDirection).toContain('blockedArrow → blockingArrow');
    expect(graph.edgeCount).toBeGreaterThan(0);
    expect(graph.hasCycle).toBe(false);
    expect(graph.topologicallyOrderedArrowCount).toBe(level.puzzle.arrows.length);
    expect(graph.crossRegionDependencyLinks).toBeGreaterThan(0);
    expect(graph.perArrow).toHaveProperty(level.puzzle.arrows[0].id);
  });

  it('uses the Adventure simulator for ordinary campaign dependency and sampled-move diagnostics', () => {
    for (const level of [CURATED_LEVELS[6], CURATED_LEVELS[8]]) {
      const lab = asQualityLab(level);
      const qualityGraph = analyzeDependencies(lab);
      const gameplayGraph = auditBlockerGraph(level.puzzle);
      expect(qualityGraph.edgeCount, level.id).toBe(gameplayGraph.blockerEdges);

      const trace = sampleRemovalTrace(lab, 'seeded-random', 1701);
      expect(trace.sequence, level.id).toHaveLength(level.puzzle.arrows.length);
      expect(new Set(trace.sequence).size, level.id).toBe(level.puzzle.arrows.length);
    }
  });

  it('replays deterministic legal-play samples and records choices instead of treating the witness as exhaustive', () => {
    const level = CURATED_LEVELS[11];
    const lab = asQualityLab(level);
    const first = sampleRemovalTrace(lab, 'seeded-random', 161712);
    const second = sampleRemovalTrace(lab, 'seeded-random', 161712);
    expect(first).toEqual(second);
    expect(first.sequence).toHaveLength(level.puzzle.arrows.length);
    expect(first.choiceCounts).toHaveLength(level.puzzle.arrows.length);
    expect(first.newlyLegalArrowIdsByStep).toHaveLength(level.puzzle.arrows.length);
    expect(first.newlyLegalRegionsByStep).toHaveLength(level.puzzle.arrows.length);
    expect(first.newlyLegalArrowIdsByStep.map((ids) => ids.length)).toEqual(first.newlyLegalByStep);
    expect(first.forcedMoves).toBeGreaterThanOrEqual(0);
    expect(first.policy).toBe('seeded-random');
  });

  it('measures ordering disagreement without confusing it with solvability', () => {
    const first = { sequence: ['a', 'b', 'c', 'd'] };
    expect(removalOrderDiversity([first, first])).toBe(0);
    expect(removalOrderDiversity([first, { sequence: ['d', 'c', 'b', 'a'] }])).toBe(1);
  });

  it('warns on a solvable but linear, device-concentrated, forced-chain quality fixture', () => {
    const geometry = {
      arrowCount: 20, meanDistinctNeighborsPerArrow: 1.1, closeSegmentContacts: 30,
      exitDirections: { east: 16, west: 2, north: 2 },
    } as unknown as ReturnType<typeof routeMetrics>;
    const dependencies = {
      componentCount: 3, dependencyDepth: 14, dependencyDepthFraction: 0.7,
      crossRegionDependencyLinks: 1,
    } as unknown as ReturnType<typeof analyzeDependencies>;
    const devices = {
      count: 5, collinearDeviceTriples: [['c1', 'p', 'h']], maximumRowConcentration: 5, maximumColumnConcentration: 2,
      countdownObstructions: [{ id: 'c1', blockedArrowIdsAtStart: [] }],
      devices: [{ kind: 'portal' }],
      routeInteractionCounts: { uniquePortalArrows: 1, portalEntries: ['P'], absorptionRoutes: 0 },
    } as unknown as ReturnType<typeof analyzeDevices>;
    const warnings = qualityWarnings(geometry, dependencies, devices, [{ longestForcedRun: 7 } as never]);
    expect(warnings).toContain('dependency-components:3');
    expect(warnings).toContain('collinear-device-triples:1');
    expect(warnings).toContain('portal-pair-has-limited-authored-involvement');
    expect(warnings.some((warning) => warning.startsWith('sampled-forced-run:'))).toBe(true);
    expect(warnings).toContain('countdown-device-has-no-demonstrated-blocked-route');
  });

  it('labels dependency cycles as a quality warning rather than assigning them a normal DAG depth', () => {
    const warnings = qualityWarnings(
      { arrowCount: 4, meanDistinctNeighborsPerArrow: 2, closeSegmentContacts: 20, exitDirections: {} } as unknown as ReturnType<typeof routeMetrics>,
      { componentCount: 1, dependencyDepth: 1, dependencyDepthFraction: 0.25, crossRegionDependencyLinks: 3, hasCycle: true, topologicallyOrderedArrowCount: 2 } as unknown as ReturnType<typeof analyzeDependencies>,
      { count: 0, collinearDeviceTriples: [], maximumRowConcentration: 0, maximumColumnConcentration: 0, countdownObstructions: [], devices: [], routeInteractionCounts: { uniquePortalArrows: 0, portalEntries: [], absorptionRoutes: 0 } } as unknown as ReturnType<typeof analyzeDevices>,
      [],
    );
    expect(warnings).toContain('dependency-cycle:2-unresolved-arrows');
  });

  it('keeps the historical uniform generator deterministic while exposing a longer-scale candidate mode', () => {
    const base = generateGridForest(8, 8, 14, 1616);
    const baseAgain = generateGridForest(8, 8, 14, 1616);
    const variable = generateGridForest(8, 8, 14, 1616, { maxRouteMultiplier: 3.2, scaleBias: 0.35 });
    expect(base.arrows).toEqual(baseAgain.arrows);
    expect(variable.arrows).toEqual(generateGridForest(8, 8, 14, 1616, { maxRouteMultiplier: 3.2, scaleBias: 0.35 }).arrows);
    const routeLengths = (level: typeof base) => level.arrows.map(({ path }) => path.length - 1);
    expect(Math.max(...routeLengths(variable))).toBeGreaterThanOrEqual(Math.max(...routeLengths(base)));
  });

  it('keeps the Hamiltonian default reproducible and exposes deterministic route-scale experiments', () => {
    const base = generateHamiltonianWeave(6, 6, 8, 991, 1616, 200_000);
    expect(base).toBeDefined();
    expect(base).toEqual(generateHamiltonianWeave(6, 6, 8, 991, 1616, 200_000));
    expect(base!.level.grid).toEqual({ spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true });
    const profile = { shortFraction: 0.25, longFraction: 0.25, shortMultiplier: 0.5, longMultiplier: 2.5 };
    const scaled = generateHamiltonianWeave(6, 6, 8, 991, 1616, 200_000, profile);
    expect(scaled).toBeDefined();
    expect(scaled).toEqual(generateHamiltonianWeave(6, 6, 8, 991, 1616, 200_000, profile));
  });

  it('can deterministically pack independent routes while preserving an explicit complete removal witness', () => {
    const options = { routeLengths: [2, 3, 2, 4, 3, 3], openingMoveCount: 2, proposalsPerRoute: 100, packRestarts: 5, spreadOpeningMoves: false };
    const first = generateMultiRegionWeave(6, 6, 16, 129, options);
    expect(first).toBeDefined();
    expect(first).toEqual(generateMultiRegionWeave(6, 6, 16, 129, options));
    const level = first!.level;
    expect(level.grid).toEqual({ spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true });
    expect(level.arrows).toHaveLength(options.routeLengths.length);
    expect(first!.witness).toEqual(level.arrows.map(({ id }) => id));
    expect(first!.openingMoves).toHaveLength(2);
    expect(auditBlockerGraph(level).completeGuarantee).toBe(true);
  });

  it('keeps manually fixed routes at their witness positions and reserves device clearance', () => {
    const options = { routeLengths: [2, 3, 2, 4, 3, 3], openingMoveCount: 2, proposalsPerRoute: 100, packRestarts: 5, spreadOpeningMoves: false };
    const baseline = generateMultiRegionWeave(6, 6, 16, 129, options)!;
    const deviceAt = Array.from({ length: 7 }, (_, y) => Array.from({ length: 7 }, (_, x) => ({ x, y }))).flat()
      .map((point) => ({ point, clearance: Math.min(...baseline.level.arrows.map(({ path }) => pointToPolylineDistance(point, path, 0))) }))
      .sort((a, b) => b.clearance - a.clearance)[0].point;
    const fixedArrow = { ...baseline.level.arrows[5], id: 'manual-backbone' };
    const reserved = { ...options, reservedDevicePoints: [deviceAt], fixedRoutes: [{ index: 5, arrow: fixedArrow }] };
    const first = generateMultiRegionWeave(6, 6, 16, 129, reserved);
    const second = generateMultiRegionWeave(6, 6, 16, 129, reserved);
    expect(first).toBeDefined();
    expect(first).toEqual(second);
    expect(first!.level.arrows[5]).toEqual(fixedArrow);
    expect(first!.witness[5]).toBe('manual-backbone');
    expect(first!.level.arrows.every(({ path }) => pointToPolylineDistance(deviceAt, path, 0) >= 0.65)).toBe(true);
    expect(auditBlockerGraph(first!.level).completeGuarantee).toBe(true);
  });

  it('distinguishes repeated parallel contacts from bend-based visual interweaving', () => {
    const puzzle = {
      number: 991, width: 6, height: 6,
      grid: { spacing: 1 as const, origin: { x: 0, y: 0 }, pathOffset: 0 as const, includeOuterBoundary: true },
      arrows: [0, 1, 2, 3].map((y, index) => ({ id: `parallel-${index}`, path: Array.from({ length: 6 }, (_, x) => ({ x, y })) })),
    };
    const geometry = routeMetrics(puzzle);
    expect(geometry.interleavedPairs).toBe(3);
    expect(geometry.exitDirections.E).toBe(4);
    expect(geometry.distinctNeighborPairs).toBe(3);
    expect(geometry.bendAssociatedContacts).toBe(0);
    expect(geometry.segmentDirectionUniformity).toBe(0);
  });

  it('searches fixed-route orientations reproducibly without claiming that orientation alone improves geometry', () => {
    const puzzle = CURATED_LEVELS[11].puzzle;
    const first = rankAcyclicOrientations(puzzle, 161212, 64, 8, 0.2);
    const second = rankAcyclicOrientations(puzzle, 161212, 64, 8, 0.2);
    expect(first).toEqual(second);
    expect(first.length).toBeGreaterThan(0);
    for (const candidate of first) {
      expect(candidate.metrics.initialMoves).toBeGreaterThan(0);
      expect(candidate.arrows.every((arrow, index) => {
        const source = puzzle.arrows[index].path;
        return JSON.stringify(arrow.path) === JSON.stringify(source) || JSON.stringify(arrow.path) === JSON.stringify([...source].reverse());
      })).toBe(true);
    }
  });
});
