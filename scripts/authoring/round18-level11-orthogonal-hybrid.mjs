import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

// Bounded alternative to the failed fixed-backbone Level 11 search: grow an
// orthogonal independent-route field without hand-seeded spatial anchors.
const number = 11;
const seed = Number(process.env.ROUND18_LEVEL11_SEED ?? 181101);
const routeLengths = [10, 9, 9, 8, 8, 7, 7, 7, 6, 6, 6, 6, 5, 5, 5, 5, 5, 4, 4, 4, 4, 4, 4, 3, 3, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2];
const output = 'docs/round18-candidates/level-11/orthogonal-hybrid.json';
mkdirSync('docs/round18-candidates/level-11', { recursive: true });
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

try {
  const [catalog, weave, rules, audit, diagonal, quality, space, relationships] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'),
    server.ssrLoadModule('/src/game/authoring/multiRegionWeave.ts'),
    server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/stateAudit.ts'),
    server.ssrLoadModule('/src/game/authoring/diagonalGuidepost.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts'),
    server.ssrLoadModule('/src/game/authoring/weaveQuality.ts'),
  ]);
  const source = catalog.CURATED_LEVELS.find(({ number: level }) => level === number);
  const started = performance.now();
  const generated = weave.generateMultiRegionWeave(20, 20, number, seed, {
    routeLengths,
    openingMoveCount: 4,
    proposalsPerRoute: 36,
    packRestarts: 3,
    spreadOpeningMoves: true,
    allowDiagonals: false,
    requireLaterRoutesBlocked: false,
  });
  if (!generated) {
    writeFileSync(output, `${JSON.stringify({ schema: 'round18-level11-orthogonal-hybrid-v1', status: 'bounded-search-produced-no-candidate', seed, routeLengths, elapsedMs: elapsed(started), attempts: 1 }, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify({ accepted: false, number, seed, elapsedMs: elapsed(started) })}\n`);
  } else {
    const puzzle = { ...generated.level, grid: source.puzzle.grid };
    rules.validateLevel(puzzle);
    const graph = audit.auditBlockerGraph(puzzle);
    if (!graph.completeGuarantee || graph.removalSequence.length !== puzzle.arrows.length) throw new Error('Generated Level 11 lacks a complete blocker-DAG proof.');
    const candidate = {
      ...source,
      contentVersion: source.contentVersion + 1,
      authoringSeed: seed,
      designNote: 'Round 18 offline comparison candidate: forty independently grown orthogonal routes with four distributed openings; generated as a bounded alternative to fixed-backbone packing and retained offline pending comparative visual review.',
      puzzle,
    };
    const entries = catalog.CURATED_LEVELS.map((entry) => entry.number === number ? candidate : entry);
    catalog.validateCuratedLevels(entries);
    const lab = quality.asQualityLab(candidate);
    const dependencies = quality.analyzeDependencies(lab);
    const report = {
      schema: 'round18-level11-orthogonal-hybrid-v1',
      status: 'complete-geometry-proof-and-full-catalog-gate-passed-awaiting-visual-review',
      sourceRevision: 'cd075c70cdfa4a564598928c73a6ae6865ca4d57',
      number,
      seed,
      construction: { method: 'bounded independent-route growth; no fixed backbones; orthogonal-only route proposals', routeLengths, openingMoves: generated.openingMoves, witness: graph.removalSequence, candidateProposals: generated.candidateProposals },
      definition: candidate,
      proof: { method: graph.method, completeGuarantee: graph.completeGuarantee, blockerEdges: graph.blockerEdges, initialLegalMoves: graph.initialLegalMoves, removalSequence: graph.removalSequence },
      diagnostics: { diagonal: diagonal.analyzeDiagonalUsage(puzzle), space: space.analyzeSpaceFirstComposition(puzzle), relationships: relationships.analyzeWeaveRelationships(puzzle), routeMetrics: quality.routeMetrics(puzzle), dependencies },
      fingerprints: { geometry: hash(puzzle), catalogContent: hash(catalog.catalogContentSignature(candidate)) },
      elapsedMs: elapsed(started),
    };
    writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify({ accepted: true, number, seed, arrows: puzzle.arrows.length, initialLegalMoves: graph.initialLegalMoves.length, blockerEdges: graph.blockerEdges, diagonalSections: report.diagnostics.diagonal.sectionCount, contacts: report.diagnostics.relationships.uniqueNeighborPairs, components: report.diagnostics.relationships.geometricNeighborComponents.length, cellCoverage: report.diagnostics.space.cellCoverage, fingerprint: report.fingerprints.geometry, elapsedMs: report.elapsedMs }, null, 2)}\n`);
  }
} finally {
  await server.close();
}

function elapsed(started) { return +(performance.now() - started).toFixed(2); }
