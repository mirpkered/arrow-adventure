import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';

const out = resolve('docs/previews/round-19a-construction-lab');
const entries = JSON.parse(readFileSync('src/game/constructionLab/content.json', 'utf8'));
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
try {
  const { labArrowSvg } = await vite.ssrLoadModule('/src/game/mechanicsLab/render.ts');
  const { boardGridMarkup } = await vite.ssrLoadModule('/src/app/boardGrid.ts');
  mkdirSync(out, { recursive: true });
  const vars = `:root{--paper:#f7f7f2;--grid:#e9eae5;--arrow-ink:#30373e;--danger:#dc4c4c}`;
  const css = `${vars}.preview{background:var(--paper)}.grid-lines{pointer-events:none}.grid-fine,.grid-major{fill:none;stroke:var(--grid);stroke-width:.025;opacity:.68}.grid-major{stroke-width:.03;opacity:.78}`;
  const layers = (entry) => `${boardGridMarkup(entry.puzzle.width, entry.puzzle.height, false, entry.puzzle.grid)}${entry.puzzle.arrows.map(arrow => labArrowSvg([arrow.path])).join('')}`;
  const board = (entry, width, height, viewBox, title) => `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${entry.title}" width="${width}" height="${height}" viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet"><title>${title}</title><style>${css}</style><rect class="preview" fill="var(--paper)" x="-1000" y="-1000" width="2000" height="2000"/>${layers(entry)}</svg>`;
  for (const entry of entries) {
    const { width, height } = entry.puzzle;
    const fullView = `-.5 -.5 ${width + 1} ${height + 1}`;
    writeFileSync(`${out}/${entry.id}-full.svg`, board(entry, 1080, 820, fullView, `${entry.title} — full board`));
    const phoneWidth = 390, phoneHeight = 844;
    const viewWidth = width + 1, viewHeight = phoneHeight / phoneWidth * viewWidth;
    const viewY = -((viewHeight - (height + 1)) / 2) - .5;
    writeFileSync(`${out}/${entry.id}-phone-390x844.svg`, board(entry, phoneWidth, phoneHeight, `-.5 ${viewY} ${viewWidth} ${viewHeight}`, `${entry.title} — 390 by 844 board preview`));
  }
  const panelW = 620, panelH = 480, sheetW = 1280, sheetH = 1500;
  const panels = entries.map((entry, index) => {
    const x = 20 + (index % 2) * panelW, y = 20 + Math.floor(index / 2) * panelH;
    const { width, height } = entry.puzzle;
    return `<g transform="translate(${x} ${y})"><rect width="600" height="460" rx="18" fill="#f7f7f2" stroke="#d9dcd8"/><text x="24" y="36" font-family="system-ui,sans-serif" font-size="21" font-weight="700" fill="#20272e">${entry.title}</text><text x="24" y="61" font-family="system-ui,sans-serif" font-size="13" fill="#687176">${width} × ${height} · ${entry.puzzle.arrows.length} arrows · ${entry.diagonalSections} diagonal sections</text><svg x="24" y="76" width="552" height="360" viewBox="-.5 -.5 ${width + 1} ${height + 1}" preserveAspectRatio="xMidYMid meet">${layers(entry)}</svg></g>`;
  }).join('');
  writeFileSync(`${out}/contact-sheet.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${sheetW}" height="${sheetH}" viewBox="0 0 ${sheetW} ${sheetH}"><style>${css}</style><rect width="100%" height="100%" fill="#eceee9"/>${panels}</svg>`);
  console.log(JSON.stringify({ output: out, prototypes: entries.length, files: entries.length * 2 + 1, renderer: 'labArrowSvg + boardGridMarkup' }, null, 2));
} finally {
  await vite.close();
}
