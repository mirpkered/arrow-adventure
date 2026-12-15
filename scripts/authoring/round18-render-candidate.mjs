import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const [path, out = 'docs/previews/round-18-controlled-diagonals/candidates'] = process.argv.slice(2);
if (!path) throw new Error('Usage: node scripts/authoring/round18-render-candidate.mjs <candidate.json> [output-directory]');
const report = JSON.parse(readFileSync(path, 'utf8'));
const candidate = report.definition;
const source = JSON.parse(readFileSync('docs/archive/round-18-original-campaign/adventure-catalog.json', 'utf8')).levels.find(({ number }) => number === candidate.number);
if (!source || !candidate?.puzzle) throw new Error('Round 18 report does not contain a campaign definition');
mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [viewport, grid, render, types] = await Promise.all([
    server.ssrLoadModule('/src/app/viewport.ts'), server.ssrLoadModule('/src/app/boardGrid.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/render.ts'), server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
  ]);
  const esc = (v) => String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const style = `<style>.paper{fill:#f8f8f4}.title{font:700 21px system-ui,sans-serif;fill:#252a31}.meta{font:12px system-ui,sans-serif;fill:#687078}.arrowid{font:700 .2px ui-monospace,monospace;fill:#b1424a;paint-order:stroke;stroke:#f8f8f4;stroke-width:.05}</style>`;
  const asLab = (entry) => ({ id: entry.id, title: entry.title, group: 'Campaign', purpose: entry.designNote, puzzle: entry.puzzle, devices: entry.devices ?? [] });
  const board = (entry, width, height, showIds = false) => {
    const bounds = viewport.arrowCompositionBounds(entry.puzzle.arrows, entry.puzzle.grid.pathOffset);
    for (const device of entry.devices ?? []) {
      bounds.minX = Math.min(bounds.minX, device.at.x - .5); bounds.minY = Math.min(bounds.minY, device.at.y - .5);
      bounds.maxX = Math.max(bounds.maxX, device.at.x + .5); bounds.maxY = Math.max(bounds.maxY, device.at.y + .5);
    }
    const camera = new viewport.BoardViewport(entry.puzzle.width, entry.puzzle.height);
    camera.fitToContent(bounds, width, height, .08);
    const pieces = [grid.boardGridMarkup(entry.puzzle.width, entry.puzzle.height, false, entry.puzzle.grid), render.labDevicesSvg(asLab(entry), types.initialLabState(asLab(entry)))];
    for (const arrow of entry.puzzle.arrows) {
      pieces.push(`<g data-arrow="${esc(arrow.id)}">${render.labArrowSvg([arrow.path])}</g>`);
      if (showIds) { const p = arrow.path[Math.max(0, Math.floor((arrow.path.length - 1) * .55))]; pieces.push(`<text class="arrowid" x="${p.x + .06}" y="${p.y - .08}">${esc(arrow.id)}</text>`); }
    }
    return `<svg x="24" y="72" width="852" height="840" viewBox="${camera.viewBox.x} ${camera.viewBox.y} ${camera.viewBox.width} ${camera.viewBox.height}" preserveAspectRatio="xMidYMid meet">${pieces.join('')}</svg>`;
  };
  const write = (name, width, height, body) => writeFileSync(`${out}/${name}`, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${style}<rect class="paper" width="100%" height="100%"/>${body}</svg>`);
  for (const [entry, suffix, label, ids] of [[source, 'before', 'ORIGINAL CAMPAIGN GEOMETRY', false], [candidate, 'candidate', 'ROUND 18 CANDIDATE', false], [candidate, 'arrow-ids', 'ROUND 18 CANDIDATE · ARROW IDS', true]]) {
    write(`level-${String(candidate.number).padStart(2, '0')}-${suffix}-full.svg`, 900, 940, `<text class="title" x="24" y="34">LEVEL ${candidate.number} · ${esc(candidate.title)} · ${label} · STATIC RENDER</text><text class="meta" x="24" y="56">${entry.puzzle.width}×${entry.puzzle.height} · ${entry.puzzle.arrows.length} arrows · content v${entry.contentVersion}</text>${board(entry, 852, 840, ids)}`);
    if (!ids) {
      const camera = new viewport.BoardViewport(entry.puzzle.width, entry.puzzle.height);
      const bounds = viewport.arrowCompositionBounds(entry.puzzle.arrows, entry.puzzle.grid.pathOffset);
      for (const device of entry.devices ?? []) { bounds.minX = Math.min(bounds.minX, device.at.x - .5); bounds.minY = Math.min(bounds.minY, device.at.y - .5); bounds.maxX = Math.max(bounds.maxX, device.at.x + .5); bounds.maxY = Math.max(bounds.maxY, device.at.y + .5); }
      camera.fitToContent(bounds, 360, 690, .08);
      const lab = asLab(entry);
      const pieces = [grid.boardGridMarkup(entry.puzzle.width, entry.puzzle.height, false, entry.puzzle.grid), render.labDevicesSvg(lab, types.initialLabState(lab)), ...entry.puzzle.arrows.map(({ path: points }) => render.labArrowSvg([points]))].join('');
      write(`level-${String(candidate.number).padStart(2, '0')}-${suffix}-phone-390x844.svg`, 390, 844, `<text class="title" x="12" y="30" font-size="18">${candidate.number} · ${esc(candidate.title)} · ${label}</text><text class="meta" x="12" y="50">${entry.puzzle.width}×${entry.puzzle.height} · ${entry.puzzle.arrows.length} arrows · static phone-scale</text><rect x="7" y="64" width="376" height="718" rx="18" fill="white" stroke="#dfe3df"/><svg x="15" y="78" width="360" height="690" viewBox="${camera.viewBox.x} ${camera.viewBox.y} ${camera.viewBox.width} ${camera.viewBox.height}" preserveAspectRatio="xMidYMid meet">${pieces}</svg>`);
    }
  }
  writeFileSync(`${out}/level-${String(candidate.number).padStart(2, '0')}-preview-index.json`, `${JSON.stringify({ level: candidate.number, source: path, candidateFingerprint: report.fingerprints.geometry, staticActualRenderer: true, physicalPlaytest: false }, null, 2)}\n`);
  process.stdout.write(`Rendered static actual-renderer previews for Level ${candidate.number} to ${out}.\n`);
} finally { await server.close(); }
