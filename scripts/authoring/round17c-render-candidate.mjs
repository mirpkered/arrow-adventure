import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { dirname } from 'node:path';

const [candidatePath, outputDirectory = 'docs/previews/round-17c-dead-space-reconciliation/candidates'] = process.argv.slice(2);
if (!candidatePath) throw new Error('Usage: node scripts/authoring/round17c-render-candidate.mjs <candidate.json> [output-directory]');
const candidate = JSON.parse(readFileSync(candidatePath, 'utf8'));
const before = candidate.sourceCatalogEntry;
const after = candidate.candidateEntry;
if (!before?.puzzle || !after?.puzzle || before.number !== after.number) throw new Error('Candidate must include matching sourceCatalogEntry and candidateEntry puzzles.');
mkdirSync(outputDirectory, { recursive: true });
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [viewport, grid, render, labTypes] = await Promise.all([
    server.ssrLoadModule('/src/app/viewport.ts'),
    server.ssrLoadModule('/src/app/boardGrid.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/render.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
  ]);
  const esc = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const style = `<style>.paper{fill:#f8f8f4}.card{fill:#fff;stroke:#dfe3df}.title{font:700 21px system-ui,sans-serif;fill:#252a31}.meta{font:12px system-ui,sans-serif;fill:#687078}.arrowid{font:700 .2px ui-monospace,monospace;fill:#b1424a;paint-order:stroke;stroke:#f8f8f4;stroke-width:.05;stroke-linejoin:round}</style>`;
  const bounds = (entry) => {
    const result = viewport.arrowCompositionBounds(entry.puzzle.arrows, entry.puzzle.grid.pathOffset);
    for (const device of entry.devices ?? []) {
      result.minX = Math.min(result.minX, device.at.x - .5); result.minY = Math.min(result.minY, device.at.y - .5);
      result.maxX = Math.max(result.maxX, device.at.x + .5); result.maxY = Math.max(result.maxY, device.at.y + .5);
    }
    return result;
  };
  const boardMarkup = (entry, width, height, ids = false) => {
    const camera = new viewport.BoardViewport(entry.puzzle.width, entry.puzzle.height);
    camera.fitToContent(bounds(entry), width, height, .08);
    const lab = { id: entry.id, title: entry.title, group: 'Campaign', purpose: entry.designNote, puzzle: entry.puzzle, devices: entry.devices ?? [] };
    const pieces = [grid.boardGridMarkup(entry.puzzle.width, entry.puzzle.height, false, entry.puzzle.grid), render.labDevicesSvg(lab, labTypes.initialLabState(lab))];
    for (const arrow of entry.puzzle.arrows) {
      pieces.push(`<g data-arrow="${esc(arrow.id)}">${render.labArrowSvg([arrow.path])}</g>`);
      if (ids) { const p = arrow.path[Math.max(0, Math.floor((arrow.path.length - 1) * .55))]; pieces.push(`<text class="arrowid" x="${p.x + .06}" y="${p.y - .08}">${esc(arrow.id)}</text>`); }
    }
    return `<svg width="${width}" height="${height}" viewBox="${camera.viewBox.x} ${camera.viewBox.y} ${camera.viewBox.width} ${camera.viewBox.height}" preserveAspectRatio="xMidYMid meet">${pieces.join('')}</svg>`;
  };
  const write = (name, width, height, body) => {
    const path = `${outputDirectory}/${name}`;
    writeFileSync(path, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${style}<rect class="paper" width="100%" height="100%"/>${body}</svg>`);
    return path;
  };
  const width = 530, height = 620, gap = 16;
  const panel = (entry, label, x, y, ids = false) => `<rect class="card" x="${x}" y="${y}" width="${width}" height="${height}" rx="14"/><text class="title" x="${x + 15}" y="${y + 26}" font-size="17">${esc(label)}</text><text class="meta" x="${x + 15}" y="${y + 45}">${entry.puzzle.width}×${entry.puzzle.height} · ${entry.puzzle.arrows.length} arrows · version ${entry.contentVersion}</text>${boardMarkup(entry, width - 30, height - 70, ids).replace('<svg ', `<svg x="${x + 15}" y="${y + 55}" `)}`;
  const beforeAfter = write(`level-${String(after.number).padStart(2, '0')}-before-after.svg`, width * 2 + gap + 24, height + 80, `<text class="title" x="20" y="30">LEVEL ${after.number} · ${esc(after.title)} · STATIC RENDER COMPARISON</text>${panel(before, 'BEFORE · R17B STARTING GEOMETRY', 12, 48)}${panel(after, 'AFTER · R17C LOCAL REFINEMENT', width + gap + 12, 48)}`);
  const fullBefore = write(`level-${String(after.number).padStart(2, '0')}-before-full.svg`, 900, 940, `<text class="title" x="24" y="34">LEVEL ${after.number} · ${esc(after.title)} · BEFORE · STATIC ACTUAL RENDERER</text><text class="meta" x="24" y="56">${before.puzzle.width}×${before.puzzle.height} · ${before.puzzle.arrows.length} arrows</text>${boardMarkup(before, 844, 844).replace('<svg ', '<svg x="28" y="72" ')}`);
  const fullAfter = write(`level-${String(after.number).padStart(2, '0')}-after-full.svg`, 900, 940, `<text class="title" x="24" y="34">LEVEL ${after.number} · ${esc(after.title)} · AFTER · STATIC ACTUAL RENDERER</text><text class="meta" x="24" y="56">${after.puzzle.width}×${after.puzzle.height} · ${after.puzzle.arrows.length} arrows</text>${boardMarkup(after, 844, 844).replace('<svg ', '<svg x="28" y="72" ')}`);
  const phoneBefore = write(`level-${String(after.number).padStart(2, '0')}-before-phone-390x844.svg`, 390, 844, `<text class="title" x="12" y="30" font-size="18">${after.number} · ${esc(after.title)} · BEFORE</text><text class="meta" x="12" y="50">${before.puzzle.width}×${before.puzzle.height} · ${before.puzzle.arrows.length} arrows</text><rect class="card" x="7" y="64" width="376" height="718" rx="18"/>${boardMarkup(before, 360, 690).replace('<svg ', '<svg x="15" y="78" ')}`);
  const phoneAfter = write(`level-${String(after.number).padStart(2, '0')}-after-phone-390x844.svg`, 390, 844, `<text class="title" x="12" y="30" font-size="18">${after.number} · ${esc(after.title)} · AFTER</text><text class="meta" x="12" y="50">${after.puzzle.width}×${after.puzzle.height} · ${after.puzzle.arrows.length} arrows</text><rect class="card" x="7" y="64" width="376" height="718" rx="18"/>${boardMarkup(after, 360, 690).replace('<svg ', '<svg x="15" y="78" ')}`);
  const ids = write(`level-${String(after.number).padStart(2, '0')}-arrow-ids.svg`, 900, 940, `<text class="title" x="24" y="34">LEVEL ${after.number} · ${esc(after.title)} · ARROW IDS · STATIC ACTUAL RENDERER</text>${boardMarkup(after, 844, 844, true).replace('<svg ', '<svg x="28" y="72" ')}`);
  const index = { source: candidatePath, level: after.number, staticActualRendererPreviews: [beforeAfter, fullBefore, fullAfter, phoneBefore, phoneAfter, ids], note: 'Generated from frozen route coordinates using the production board grid and arrow/device renderer. These are static previews, not physical-device tests.' };
  writeFileSync(`${outputDirectory}/level-${String(after.number).padStart(2, '0')}-preview-index.json`, `${JSON.stringify(index, null, 2)}\n`);
  process.stdout.write(`Rendered actual static previews for Level ${after.number} into ${outputDirectory}.\n`);
} finally { await server.close(); }
