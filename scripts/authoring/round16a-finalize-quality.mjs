import { createServer } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const baselinePath = process.argv[2] ?? 'docs/round16a-baseline-quality.json';
const outputPath = process.argv[3] ?? 'docs/round16a-final-quality.json';
const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });

try {
  const catalog = await server.ssrLoadModule('/src/game/catalog.ts');
  const fingerprints = catalog.CURATED_LEVELS.map((entry) => ({
    level: entry.number,
    id: entry.id,
    fingerprint: createHash('sha256').update(catalog.catalogContentSignature(entry)).digest('hex'),
  }));
  const baselineFingerprints = baseline.levels.map(({ level, id, fingerprint }) => ({ level, id, fingerprint }));
  if (JSON.stringify(fingerprints) !== JSON.stringify(baselineFingerprints)) {
    const mismatches = fingerprints.filter((item, index) => JSON.stringify(item) !== JSON.stringify(baselineFingerprints[index]));
    throw new Error(`Campaign content differs from the Round 16A baseline: ${JSON.stringify(mismatches)}`);
  }

  const output = {
    schema: 'round16a-final-quality-v1',
    contentSourceCommit: baseline.generatedAtCommit,
    comparedToBaseline: baselinePath,
    campaignCount: catalog.CURATED_LEVELS.length,
    contentFingerprintMatch: true,
    changedLevels: [],
    acceptedCandidates: 0,
    disposition: 'All campaign content remains on the verified baseline because no candidate passed the visual and logical quality bar. The per-level results below are the current unchanged catalog audit, not a claim that an experimental candidate was adopted.',
    candidateReport: 'round16a-candidate-report.json',
    levels: baseline.levels.map(({ level, id, title, contentVersion, fingerprint, quality, dependencies, devices, solvability, removalOrderDiversity }) => ({
      level, id, title, contentVersion, fingerprint, solvability, removalOrderDiversity,
      quality: {
        board: quality.board,
        arrowCount: quality.arrowCount,
        totalRouteLength: quality.totalRouteLength,
        routeLengthBands: quality.routeLengthBands,
        turns: quality.turns,
        segmentDirections: quality.segmentDirections,
        exitDirections: quality.exitDirections,
        segmentDirectionEntropy: quality.segmentDirectionEntropy,
        occupiedIntersections: quality.occupiedIntersections,
        intersectionCoverage: quality.intersectionCoverage,
        cellCoverage: quality.cellCoverage,
        spatiallyCoveredRegions3x3: quality.spatiallyCoveredRegions3x3,
        emptyRegions4x4: quality.emptyRegions4x4,
        interleavedPairs: quality.interleavedPairs,
        meanDistinctNeighborsPerArrow: quality.meanDistinctNeighborsPerArrow,
        bendAssociatedContacts: quality.bendAssociatedContacts,
      },
      dependencies: {
        links: dependencies.edgeCount,
        depth: dependencies.dependencyDepth,
        crossRegionLinks: dependencies.crossRegionDependencyLinks,
        components: dependencies.componentCount,
        openingChoices: baseline.levels[level - 1].removalSequences[0].choiceCounts[0],
      },
      devices: {
        placements: devices.devices,
        collinearTriples: devices.collinearDeviceTriples,
        maximumRowConcentration: devices.maximumRowConcentration,
        maximumColumnConcentration: devices.maximumColumnConcentration,
        interactions: devices.routeInteractionCounts,
      },
    })),
  };
  writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`);
  process.stdout.write(`Verified ${fingerprints.length} unchanged campaign fingerprints; wrote ${outputPath}.\n`);
} finally {
  await server.close();
}
