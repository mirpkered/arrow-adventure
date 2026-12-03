import { createServer } from 'vite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname } from 'node:path';

const baselineSha = process.env.ROUND17_BASELINE_SHA ?? 'cdb47f0ac1928eb174b7766b6df63f6e6acfa4bc';
const out = process.env.ROUND17_RENDER_OUT ?? 'docs/previews/round-17-campaign-reconstruction';
const baselineCatalogPath = process.env.ROUND17_BASELINE_CATALOG;
const archivePath = process.env.ROUND17_ARCHIVE_PATH ?? 'docs/archive/round-17/campaign-before.json';
mkdirSync(out, { recursive: true });
const baselineText = baselineCatalogPath
  ? readFileSync(baselineCatalogPath, 'utf8')
  : execFileSync('git', ['show', `${baselineSha}:src/game/adventure-catalog.json`], { encoding: 'utf8' });
const baseline = JSON.parse(baselineText);
writeFileSync(archivePath, `${JSON.stringify(baseline, null, 2)}\n`);
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [catalog, viewport, grid, render, types] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'), server.ssrLoadModule('/src/app/viewport.ts'),
    server.ssrLoadModule('/src/app/boardGrid.ts'), server.ssrLoadModule('/src/game/mechanicsLab/render.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
  ]);
  const current = catalog.CURATED_LEVELS;
  const before = baseline.levels;
  const revisedNumbers = (process.env.ROUND17_REVISED_LEVELS ?? '5,6,7,8,9').split(',').map(Number);
  const revised = revisedNumbers.map((number) => current[number - 1]);
  const style = `<style>svg{font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#252a31}.paper{fill:#f8f8f4}.card{fill:#fff;stroke:#dfe3df}.title{font-size:21px;font-weight:750;fill:#252a31}.meta{font-size:12px;fill:#687078}.grid-fine{fill:none;stroke:#d5d8d5;stroke-width:.012;opacity:.56}.grid-major{fill:none;stroke:#bbc1c1;stroke-width:.018;opacity:.7}.arrowid{font:700 .2px ui-monospace,monospace;fill:#b1424a;paint-order:stroke;stroke:#f8f8f4;stroke-width:.05;stroke-linejoin:round}.device-label{font:700 .2px ui-monospace,monospace;fill:#425d88;paint-order:stroke;stroke:#f8f8f4;stroke-width:.06}</style>`;
  const esc = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const asLab = (entry) => ({ id: entry.id, title: entry.title, group: 'Campaign', purpose: entry.designNote, puzzle: entry.puzzle, devices: entry.devices ?? [] });
  function box(entry) {
    const result = viewport.arrowCompositionBounds(entry.puzzle.arrows, entry.puzzle.grid.pathOffset);
    for (const device of entry.devices ?? []) {
      result.minX = Math.min(result.minX, device.at.x - .5); result.minY = Math.min(result.minY, device.at.y - .5);
      result.maxX = Math.max(result.maxX, device.at.x + .5); result.maxY = Math.max(result.maxY, device.at.y + .5);
    }
    return result;
  }
  function view(entry, w, h, padding = .12) {
    const camera = new viewport.BoardViewport(entry.puzzle.width, entry.puzzle.height);
    camera.fitToContent(box(entry), w, h, padding); return camera.viewBox;
  }
  function content(entry, ids = false) {
    const lab = asLab(entry); const parts = [grid.boardGridMarkup(entry.puzzle.width, entry.puzzle.height, false, entry.puzzle.grid), render.labDevicesSvg(lab, types.initialLabState(lab))];
    for (const arrow of entry.puzzle.arrows) {
      parts.push(`<g data-arrow="${esc(arrow.id)}">${render.labArrowSvg([arrow.path])}</g>`);
      if (ids) { const p = arrow.path[Math.max(0, Math.floor((arrow.path.length - 1) * .55))]; parts.push(`<text class="arrowid" x="${p.x + .06}" y="${p.y - .08}">${esc(arrow.id)}</text>`); }
    }
    return parts.join('');
  }
  function board(entry, x, y, w, h, ids = false, padding = .1) {
    const b = view(entry, w, h, padding);
    return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${b.x} ${b.y} ${b.width} ${b.height}" preserveAspectRatio="xMidYMid meet">${content(entry, ids)}</svg>`;
  }
  function write(name, body, width, height) {
    const path = `${out}/${name}`;
    writeFileSync(path, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${style}<rect class="paper" width="100%" height="100%"/>${body}</svg>`);
    return path;
  }
  function contact(entries, title, name) {
    const cols = 4, cardW = 292, cardH = 252, gap = 12, rows = Math.ceil(entries.length / cols), width = 20 + cols * (cardW + gap), height = 68 + rows * (cardH + gap);
    const cards = entries.map((entry, i) => {
      const x = 16 + (i % cols) * (cardW + gap), y = 55 + Math.floor(i / cols) * (cardH + gap);
      const deviceText = [...new Set((entry.devices ?? []).map(({ kind }) => kind === 'hole' ? 'hole' : kind === 'portal' ? 'portal' : 'countdown'))].join('+') || 'arrow-only';
      return `<rect class="card" x="${x}" y="${y}" width="${cardW}" height="${cardH}" rx="14"/><text class="title" x="${x + 13}" y="${y + 24}" font-size="15">${entry.number} · ${esc(entry.title)}</text><text class="meta" x="${x + 13}" y="${y + 42}">${entry.puzzle.width}×${entry.puzzle.height} · ${entry.puzzle.arrows.length} arrows · ${esc(deviceText)}</text>${board(entry, x + 14, y + 50, cardW - 28, cardH - 58, false, .06)}`;
    }).join('');
    return write(name, `<text class="title" x="20" y="31">${esc(title)} · STATIC RENDER</text>${cards}`, width, height);
  }
  const beforeSheet = contact(before, 'Round 17 campaign before reconstruction', 'campaign-before-contact-sheet.svg');
  const currentSheet = contact(current, 'Round 17 campaign after reconstruction', 'campaign-current-contact-sheet.svg');
  const changedSheet = contact(revised, 'Round 17 revised Levels 5–9', 'revised-levels-contact-sheet.svg');
  const individual = [];
  for (const entry of revised) {
    const id = String(entry.number).padStart(2, '0');
    individual.push(write(`level-${id}-current-full.svg`, `<text class="title" x="24" y="34">LEVEL ${entry.number} · ${esc(entry.title)} · STATIC RENDER</text><text class="meta" x="24" y="56">${entry.puzzle.width}×${entry.puzzle.height} · ${entry.puzzle.arrows.length} arrows · content version ${entry.contentVersion}</text>${board(entry, 28, 72, 844, 820, false, .08)}`, 900, 910));
    individual.push(write(`level-${id}-current-phone-390x844.svg`, `<text class="title" x="16" y="31" font-size="18">${entry.number} · ${esc(entry.title)}</text><text class="meta" x="16" y="51">${entry.puzzle.width}×${entry.puzzle.height} · ${entry.puzzle.arrows.length} arrows · static phone-scale</text><rect class="card" x="7" y="68" width="376" height="704" rx="18"/>${board(entry, 15, 83, 360, 674, false, .09)}<text class="meta" x="16" y="813">390×844 static renderer preview</text>`, 390, 844));
  }
  const index = { baselineSha, campaignLevels: current.length, revisedLevels: revised.map(({ number, id, title, contentVersion, puzzle }) => ({ number, id, title, contentVersion, arrows: puzzle.arrows.length })), staticPreviews: [beforeSheet, currentSheet, changedSheet, ...individual] };
  writeFileSync(`${out}/preview-index.json`, `${JSON.stringify(index, null, 2)}\n`);
  process.stdout.write(`Rendered ${index.staticPreviews.length} static campaign previews in ${out}.\n`);
} finally { await server.close(); }
