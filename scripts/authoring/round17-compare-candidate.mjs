import { createServer } from 'vite';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';

const [levelNumberText, candidatePath, outputDirectory = 'docs/previews/round-17-campaign-reconstruction', baselinePath] = process.argv.slice(2);
if (!levelNumberText || !candidatePath) throw new Error('Usage: node scripts/authoring/round17-compare-candidate.mjs <level-number> <candidate.json> [output-directory] [baseline-level.json]');
const levelNumber = Number(levelNumberText);
const source = JSON.parse(readFileSync(candidatePath, 'utf8'));
const selectedRecord = source.records?.find((record) => record.puzzle);
const rawPuzzle = source.candidateEntry?.puzzle
  ?? (source.level?.arrows ? source.level : undefined)
  ?? source.puzzle
  ?? source.accepted?.level?.puzzle
  ?? selectedRecord?.puzzle;
if (!rawPuzzle) throw new Error(`No puzzle found in ${candidatePath}`);

const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [catalog, viewport, grid, render, quality, audit, rules, engine, labTypes] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'), server.ssrLoadModule('/src/app/viewport.ts'),
    server.ssrLoadModule('/src/app/boardGrid.ts'), server.ssrLoadModule('/src/game/mechanicsLab/render.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'), server.ssrLoadModule('/src/game/stateAudit.ts'),
    server.ssrLoadModule('/src/game/rules.ts'), server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
  ]);
  const archivedBaseline = `docs/archive/round-17/level-${String(levelNumber).padStart(2, '0')}-before.json`;
  const original = baselinePath
    ? JSON.parse(readFileSync(baselinePath, 'utf8'))
    : existsSync(archivedBaseline)
    ? JSON.parse(readFileSync(archivedBaseline, 'utf8'))
    : catalog.getCuratedLevel(levelNumber);
  if (!original) throw new Error(`Campaign level ${levelNumber} does not exist`);
  const candidatePuzzle = {
    ...rawPuzzle,
    number: levelNumber,
    grid: rawPuzzle.grid ?? original.puzzle.grid,
    arrows: rawPuzzle.arrows.map((arrow, index) => ({ ...arrow, id: `${original.puzzle.arrows[0]?.id?.replace(/-\d+$/, '') ?? `r${levelNumber}`}-${String(index + 1).padStart(2, '0')}` })),
  };
  const candidate = { ...original, ...(source.candidateEntry ?? {}), puzzle: candidatePuzzle, devices: source.candidateEntry?.devices ?? source.devices ?? original.devices ?? [] };
  const oldLab = asLab(original);
  const newLab = asLab(candidate);
  const oldMetrics = analyze(oldLab, original, { quality, audit, engine, labTypes, rules });
  const newMetrics = analyze(newLab, candidate, { quality, audit, engine, labTypes, rules });
  const esc = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const style = `<style>svg{font-family:system-ui,-apple-system,'Segoe UI',sans-serif;background:#f8f8f4;color:#252a31}.title{font-size:20px;font-weight:750;fill:#252a31}.meta{font-size:12px;fill:#697078}.small{font-size:11px;fill:#596168}.page{fill:#f8f8f4}.grid-fine{fill:none;stroke:#d5d8d5;stroke-width:.012;opacity:.56}.grid-major{fill:none;stroke:#bbc1c1;stroke-width:.018;opacity:.7}.arrowid{font:700 .2px ui-monospace,monospace;fill:#b1424a;paint-order:stroke;stroke:#f8f8f4;stroke-width:.05;stroke-linejoin:round}.device-label{font:700 .2px ui-monospace,monospace;fill:#425d88;paint-order:stroke;stroke:#f8f8f4;stroke-width:.06}</style>`;
  function bounds(entry) {
    const b = viewport.arrowCompositionBounds(entry.puzzle.arrows, entry.puzzle.grid.pathOffset);
    for (const d of entry.devices ?? []) { b.minX = Math.min(b.minX, d.at.x - .48); b.minY = Math.min(b.minY, d.at.y - .48); b.maxX = Math.max(b.maxX, d.at.x + .48); b.maxY = Math.max(b.maxY, d.at.y + .48); }
    return b;
  }
  function fit(entry, width, height, padding = .1) {
    const camera = new viewport.BoardViewport(entry.puzzle.width, entry.puzzle.height);
    camera.fitToContent(bounds(entry), width, height, padding);
    return camera.viewBox;
  }
  function contents(entry, showIds = false) {
    const puzzle = entry.puzzle;
    const lattice = grid.boardGridMarkup(puzzle.width, puzzle.height, false, puzzle.grid);
    const devices = render.labDevicesSvg(asLab(entry), labTypes.initialLabState(asLab(entry)));
    const arrows = puzzle.arrows.flatMap((arrow) => {
      const mark = `<g data-arrow="${esc(arrow.id)}">${render.labArrowSvg([arrow.path])}</g>`;
      if (!showIds) return [mark];
      const point = arrow.path[Math.max(0, Math.floor((arrow.path.length - 1) * .56))];
      return [mark, `<text class="arrowid" x="${point.x + .08}" y="${point.y - .1}">${esc(arrow.id)}</text>`];
    }).join('');
    return `${lattice}${devices}${arrows}`;
  }
  function panel(entry, x, y, width, height, showIds = false, phone = false) {
    const box = fit(entry, width, height, phone ? .13 : .08);
    const content = contents(entry, showIds);
    return `<g><rect x="${x}" y="${y}" width="${width}" height="${height}" rx="14" fill="#fff" stroke="#e0e2df"/><text class="title" x="${x + 18}" y="${y + 27}">${phone ? '390×844 static phone-scale' : `LEVEL ${levelNumber} · ${esc(entry.title)}`}</text><text class="meta" x="${x + 18}" y="${y + 48}">${entry.puzzle.width}×${entry.puzzle.height} · ${entry.puzzle.arrows.length} arrows${showIds ? ' · IDs shown' : ''}</text><svg x="${x + 14}" y="${y + 60}" width="${width - 28}" height="${height - 74}" viewBox="${box.x} ${box.y} ${box.width} ${box.height}" preserveAspectRatio="xMidYMid meet">${content}</svg></g>`;
  }
  mkdirSync(outputDirectory, { recursive: true });
  const fullPath = `${outputDirectory}/level-${String(levelNumber).padStart(2, '0')}-before-after.svg`;
  const phonePath = `${outputDirectory}/level-${String(levelNumber).padStart(2, '0')}-before-after-phone-390x844.svg`;
  const idsPath = `${outputDirectory}/level-${String(levelNumber).padStart(2, '0')}-candidate-arrow-ids.svg`;
  writeFileSync(fullPath, `<svg xmlns="http://www.w3.org/2000/svg" width="1240" height="780" viewBox="0 0 1240 780">${style}<rect class="page" width="100%" height="100%"/><text class="title" x="24" y="30">ROUND 17 · LEVEL ${levelNumber} CANDIDATE COMPARISON · STATIC RENDER</text>${panel(original, 20, 44, 590, 714)}${panel(candidate, 630, 44, 590, 714)}</svg>`);
  writeFileSync(phonePath, `<svg xmlns="http://www.w3.org/2000/svg" width="820" height="900" viewBox="0 0 820 900">${style}<rect class="page" width="100%" height="100%"/><text class="title" x="20" y="28">ROUND 17 · LEVEL ${levelNumber} · PHONE SCALE COMPARISON</text>${panel(original, 12, 42, 392, 840, false, true)}${panel(candidate, 416, 42, 392, 840, false, true)}</svg>`);
  writeFileSync(idsPath, `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="820" viewBox="0 0 900 820">${style}<rect class="page" width="100%" height="100%"/><text class="title" x="24" y="32">LEVEL ${levelNumber} · CANDIDATE ARROW IDS · STATIC RENDER</text>${panel(candidate, 20, 46, 860, 754, true)}</svg>`);
  const report = { schema: 'round17-candidate-comparison-v1', level: levelNumber, source: candidatePath, original: oldMetrics, candidate: newMetrics, previews: { full: fullPath, phone: phonePath, arrowIds: idsPath } };
  const reportPath = baselinePath
    ? `${outputDirectory}/level-${String(levelNumber).padStart(2, '0')}-quality.json`
    : `docs/round17-level-${String(levelNumber).padStart(2, '0')}-comparison.json`;
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify({ report: reportPath, previews: report.previews, original: summarize(oldMetrics), candidate: summarize(newMetrics) }, null, 2));
} finally { await server.close(); }

function asLab(entry) { return { id: entry.id, title: entry.title, group: 'Round 17 candidate', purpose: entry.designNote, puzzle: entry.puzzle, devices: entry.devices ?? [] }; }
function analyze(lab, entry, modules) {
  const { quality, audit, engine, labTypes, rules } = modules;
  const geometry = quality.routeMetrics(entry.puzzle);
  const dependencies = quality.analyzeDependencies(lab);
  const traces = ['uppermost', 'leftmost', 'nearest', 'exit-sweep', 'seeded-random', 'unlock-most', 'region-change'].map((policy, index) => quality.sampleRemovalTrace(lab, policy, 174000 + entry.number * 10 + index, dependencies.perArrow));
  const graph = audit.auditBlockerGraph(entry.puzzle);
  const exact = entry.puzzle.arrows.length <= audit.MAX_EXACT_AUDIT_ARROWS ? audit.auditReachableStates(entry.puzzle) : undefined;
  const witness = graph.removalSequence;
  let state = labTypes.initialLabState(lab);
  const replay = [];
  for (const arrowId of witness) {
    const move = engine.simulateLabMove(lab, state, arrowId);
    if (move.kind === 'blocked') throw new Error(`Replay failed for ${entry.id}/${arrowId}`);
    replay.push({ arrowId, outcome: move.kind, portals: move.portals });
    state = engine.transitionLab(state, arrowId, move);
  }
  if (state.remaining.length) throw new Error(`Incomplete replay for ${entry.id}`);
  const ruleMetrics = rules.analyzeLevel(entry.puzzle);
  return { dimensions: [entry.puzzle.width, entry.puzzle.height], arrowCount: entry.puzzle.arrows.length, devices: entry.devices ?? [], geometry, ruleMetrics, dependencies, trajectories: traces, sampledOrderDisagreement: quality.removalOrderDiversity(traces), solvability: { method: exact ? 'exact-reachable-state-enumeration-plus-static-dag' : graph.method, complete: graph.completeGuarantee && (!exact || exact.deadlocks.length === 0), exactStates: exact?.reachableStates, exactTransitions: exact?.legalTransitions, terminalStates: exact?.terminalStates, exactDeadlocks: exact?.deadlocks.length, openingMoves: graph.initialLegalMoves, witness: replay } };
}
function summarize(value) { return { dimensions: value.dimensions, arrowCount: value.arrowCount, totalRouteLength: value.geometry.totalRouteLength, routeLengths: value.geometry.routeLengths, turns: value.geometry.turns, occupiedIntersections: value.geometry.occupiedIntersections, intersectionCoverage: value.geometry.intersectionCoverage, cellCoverage: value.geometry.cellCoverage, meanDistinctNeighborsPerArrow: value.geometry.meanDistinctNeighborsPerArrow, bendAssociatedContacts: value.geometry.bendAssociatedContacts, closeSegmentContacts: value.ruleMetrics.closeSegmentContacts, interleavedPairs: value.ruleMetrics.interleavedPairs, dependencyEdges: value.dependencies.edgeCount, dependencyDepth: value.dependencies.dependencyDepth, multiBlockers: value.dependencies.arrowsWithMultipleBlockers, multiUnlocks: value.dependencies.arrowsUnlockingMultiple, initialMoves: value.solvability.openingMoves.length, exactStates: value.solvability.exactStates, exactTransitions: value.solvability.exactTransitions, terminalStates: value.solvability.terminalStates, sampledOrderDisagreement: value.sampledOrderDisagreement, complete: value.solvability.complete }; }
