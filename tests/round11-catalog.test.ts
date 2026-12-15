import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CURATED_LEVELS } from '../src/game/catalog';
import { boardGridMarkup } from '../src/app/boardGrid';
import { measureComposition, measureFootprintDensity, measureNeighborSpacing } from '../src/game/density';
import { analyzeLevel, completeLevel, simulateMove, solveLevel, validateLevel } from '../src/game/rules';
import { auditBlockerGraph, auditReachableStates } from '../src/game/stateAudit';
import type { CuratedLevel } from '../src/game/types';
import round10 from '../src/game/archive/adventure-catalog-first-flight-r2.json';
import approvedRound17aBaseline from '../docs/archive/round-17a-approved-baseline/adventure-catalog.json';

const routeLengths = (entry: CuratedLevel) => entry.puzzle.arrows.map(({ path }) => path.length - 1);
const fingerprint = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

describe('Round 11 compactness refinement', () => {
  it('keeps the approved five level IDs, dimensions, arrow counts, and true-grid rules', () => {
    expect(CURATED_LEVELS.slice(0, 5).map(({ id }) => id)).toEqual([
      'first-flight-001', 'first-flight-002', 'first-flight-003', 'first-flight-004', 'first-flight-005',
    ]);
    expect(CURATED_LEVELS.slice(0, 5).map(({ puzzle }) => [puzzle.width, puzzle.height, puzzle.arrows.length])).toEqual([
      [5, 5, 5], [6, 6, 8], [7, 7, 10], [7, 8, 12], [8, 8, 14],
    ]);
    expect(CURATED_LEVELS).toHaveLength(20);
    expect(CURATED_LEVELS.every(({ catalogVersion }) => catalogVersion === 'first-flight-r4-large-grid')).toBe(true);
    expect(CURATED_LEVELS.slice(0, 11).map(({ contentVersion }) => contentVersion)).toEqual([2, 2, 3, 2, 3, 3, 4, 5, 5, 4, 1]);
    expect(CURATED_LEVELS.slice(11).every(({ devices, contentVersion, number }) => !!devices?.length && contentVersion === ([12, 14, 16].includes(number) ? 3 : [17, 20].includes(number) ? 2 : 1))).toBe(true);
    expect(fingerprint(round10)).toBe('ec345f51cdf681be57f044c9bd62c88600715ff0efd65c55c05979a48a6ba8c0');
    for (const entry of CURATED_LEVELS.slice(0, 11)) {
      const { puzzle } = entry;
      expect(puzzle.grid).toEqual({ spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true });
      expect(boardGridMarkup(puzzle.width, puzzle.height, false, puzzle.grid).match(/M /g)).toHaveLength(puzzle.width + puzzle.height + 2);
      for (const arrow of puzzle.arrows) for (let index = 0; index < arrow.path.length; index += 1) {
        const point = arrow.path[index];
        expect(Number.isInteger(point.x) && Number.isInteger(point.y)).toBe(true);
        if (index) {
          const dx = Math.abs(point.x - arrow.path[index - 1].x), dy = Math.abs(point.y - arrow.path[index - 1].y);
          expect(dx === 0 || dy === 0 || [5, 6, 7, 8, 9, 10].includes(entry.number) && dx === dy).toBe(true);
          expect(Math.max(dx, dy)).toBe(1);
        }
      }
    }
  });

  it('freezes reproducible composition fingerprints and completes exact simulator-backed audits', () => {
    const expectedLengths = [
      [6, 7, 9, 7, 2],
      [3, 3, 8, 7, 6, 6, 7, 1],
      [6, 4, 7, 4, 7, 6, 7, 5, 7, 1],
      [5, 1, 1, 7, 8, 6, 8, 6, 5, 5, 4, 4],
      [8, 6, 5, 4, 3, 3, 2, 2, 1, 4, 3, 2, 2, 2],
    ];
    const expectedHashes = [
      '37cbe680ff4584bb62ce00e0b339cccfcba84b684e2067e9c785f9cc3f2d9faa',
      '9d1363d47f6ab4fe8f3ac389037123f94491934739fe5c23af31bbcad6b0515e',
      'fbdf1b1a9a9d0c4bf770fa3c4d998ebdcc82524a2290588b4f45375963361dd1',
      '80ecd915ed11398c641c227aa20ccab6a72d633a3cfa0d6cc45af5fda796a66d',
      'feb9d145cfe08f0727d658e237bf1967c01f08f5d550c9038e91d14ab86d911d',
    ];
    const expectedTransitions = [9, 35, 212, 124, 199];
    const expectedStatesCurrent = [8, 21, 84, 56, 84];
    const priorRouteUnits = [21, 26, 36, 47, 55];
    const priorInterleaved = [1, 2, 4, 6, 7];
    const priorContacts = [45, 49, 72, 122, 144];
    CURATED_LEVELS.slice(0, 5).forEach((entry, index) => {
      const { puzzle } = entry;
      expect(routeLengths(entry)).toEqual(expectedLengths[index]);
      expect(fingerprint(puzzle)).toBe(expectedHashes[index]);
      validateLevel(puzzle);
      const solution = solveLevel(puzzle);
      expect(solution, entry.id).not.toBeNull();
      let remaining = [...puzzle.arrows];
      for (const id of solution!) {
        const moving = remaining.find((arrow) => arrow.id === id)!;
        const stationary = remaining.filter((arrow) => arrow.id !== id);
        expect(simulateMove(moving, stationary, puzzle.width, puzzle.height, puzzle.grid).ok, `${entry.id}/${id}`).toBe(true);
        remaining = stationary;
      }
      expect(completeLevel(remaining)).toBe(true);
      const audit = auditReachableStates(puzzle);
      expect(audit.exact).toBe(true);
      expect(audit.reachableStates).toBe(expectedStatesCurrent[index]);
      expect(audit.legalTransitions).toBe(expectedTransitions[index]);
      expect(audit.terminalStates).toBe(1);
      expect(audit.initialLegalMoves.length).toBeGreaterThan(0);
      expect(audit.deadlocks).toEqual([]);
      expect(audit.dependencyCycles).toEqual([]);
      const metrics = analyzeLevel(puzzle);
      const spacing = measureNeighborSpacing(puzzle);
      const composition = measureComposition(puzzle, 1.01);
      const density = measureFootprintDensity(entry);
      if (index < 4) expect(routeLengths(entry).reduce((sum, length) => sum + length, 0)).toBeGreaterThan(priorRouteUnits[index]);
      else expect(routeLengths(entry).reduce((sum, length) => sum + length, 0)).toBe(47);
      if (index < 4) {
        expect(metrics.interleavedPairs).toBeGreaterThan(priorInterleaved[index]);
        expect(metrics.closeSegmentContacts).toBeGreaterThan(priorContacts[index]);
      } else {
        // Round 17 deliberately traded some parallel proximity contacts for
        // independently winding routes; the approved new geometry is frozen
        // and audited separately in round17-campaign-reconstruction.test.ts.
        expect(metrics.interleavedPairs).toBe(6);
        expect(metrics.closeSegmentContacts).toBe(153);
      }
      expect(metrics.initiallyRemovable).toBe([2, 3, 4, 4, 5][index]);
      expect(metrics.dependencyDepth).toBeGreaterThanOrEqual([4, 3, 5, 5, 6][index]);
      if (index < 4) {
        expect(spacing.p10).toBe(1);
        expect(spacing.median).toBe(1);
        expect(spacing.p90).toBe(1);
      } else {
        expect(spacing.p10).toBeGreaterThanOrEqual(Math.SQRT1_2 - 1e-8);
        expect(spacing.median).toBeGreaterThanOrEqual(Math.SQRT1_2 - 1e-8);
        expect(spacing.p90).toBeGreaterThanOrEqual(Math.SQRT1_2 - 1e-8);
      }
      expect(composition.adjacentGridPathRatio).toBeGreaterThan(index === 4 ? 0.65 : 0.8);
      if (index < 4) expect(density.largeGapRatio).toBe(0);
    });
  });

  it('adds dense 10×10, 12×12, and 14×14 puzzles with exact/graph certificates and stable fingerprints', () => {
    // This is the original Round 11 snapshot test. Round 17A retains these
    // definitions as a recoverable campaign revision baseline.
    const large = approvedRound17aBaseline.levels.slice(5, 8) as CuratedLevel[];
    expect(large.map(({ id, authoringSeed, contentVersion }) => [id, authoringSeed, contentVersion])).toEqual([
      ['first-flight-006', 176600, 2], ['first-flight-007', 177700, 3], ['first-flight-008', 180804, 2],
    ]);
    expect(large.map(({ puzzle }) => [puzzle.width, puzzle.height, puzzle.arrows.length])).toEqual([[10, 10, 18], [12, 12, 20], [14, 14, 25]]);
    const expectedHashes = [
      '2af56fb9031f790407ea8998e3a5ec398103aa0ec1826b0308fe679b7eceeb0a',
      '13f699441330bb080dcff0223acfdd65ad4165c55bd19c0e22d03e137d7c6608',
      '03404d344cb8b287cd0ef1265acd849b4b0b571f7e2b585e081fe58c91311fbf',
    ];
    const expectedRoutes = [
      [6, 5, 5, 4, 4, 4, 3, 3, 3, 3, 2, 2, 2, 2, 1, 4, 3, 2],
      [8, 7, 6, 5, 5, 4, 4, 3, 3, 3, 2, 2, 2, 2, 2, 1, 5, 4, 3, 2],
      [10, 8, 7, 6, 6, 5, 5, 5, 4, 4, 4, 3, 3, 3, 2, 2, 2, 2, 1, 1, 6, 5, 4, 3, 3],
    ];
    large.forEach((entry, index) => {
      const { puzzle } = entry;
      expect(fingerprint(puzzle)).toBe(expectedHashes[index]);
      expect(routeLengths(entry)).toEqual(expectedRoutes[index]);
      const vertexCoverage = new Set(puzzle.arrows.flatMap(({ path }) => path.map(({ x, y }) => `${x},${y}`))).size
        / ((puzzle.width + 1) * (puzzle.height + 1));
      expect(vertexCoverage).toBeGreaterThanOrEqual(index === 0 ? 0.6 : index === 1 || index === 2 ? 0.55 : 0.9);
      validateLevel(puzzle);
      const graph = auditBlockerGraph(puzzle);
      expect(graph.completeGuarantee).toBe(true);
      expect(graph.stateEnumeration).toBe(false);
      expect(graph.removalSequence).toHaveLength(puzzle.arrows.length);
      expect(graph.dependencyCycles).toEqual([]);
      const metrics = analyzeLevel(puzzle);
      const isolated = Object.entries(metrics.interleavedPairsByArrow)
        .filter(([id, degree]) => degree === 0 && metrics.blockersByArrow[id] === 0).map(([id]) => id);
      expect(isolated, `${entry.id} isolated interleaving-metric arrows`).toEqual(
        index === 0 ? ['g01-17', 'g01-18'] : index === 2 ? ['g01-01', 'g01-04', 'g01-05', 'g01-24'] : [],
      );
      expect(metrics.blockingDependencies).toBe([33, 43, 52][index]);
      expect(metrics.dependencyDepth).toBe([5, 11, 7][index]);
      expect(metrics.initiallyRemovable).toBe([4, 4, 6][index]);
      expect(metrics.interleavedPairs).toBe([10, 7, 7][index]);
      expect(metrics.closeSegmentContacts).toBe([187, 230, 268][index]);
      if (index === 0) {
        const exact = auditReachableStates(puzzle);
        expect(exact).toMatchObject(index === 0
          ? { reachableStates: 1305, legalTransitions: 5398, terminalStates: 1, deadlocks: [], dependencyCycles: [] }
          : { reachableStates: 2206, legalTransitions: 9163, terminalStates: 1, deadlocks: [], dependencyCycles: [] });
        expect(exact.initialLegalMoves).toHaveLength(index === 0 ? 4 : 5);
      } else expect(graph.initialLegalMoves).toHaveLength([4, 4, 6][index]);
    });
  });
});
