import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const base = 'docs/round17c-candidates/intro';
const candidate = JSON.parse(readFileSync(`${base}/level-01-readable-candidate.json`, 'utf8'));
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [viewport, grid, render, types] = await Promise.all([
    server.ssrLoadModule('/src/app/viewport.ts'),
    server.ssrLoadModule('/src/app/boardGrid.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/render.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
  ]);
  const entry = { id: 'round17c-level-01-study', title: candidate.title, puzzle: candidate.puzzle, devices: [] };
  const lab = { ...entry, group: 'Intro authoring study', purpose: candidate.construction };
  const body = [grid.boardGridMarkup(entry.puzzle.width, entry.puzzle.height, false, entry.puzzle.grid)];
  for (const arrow of entry.puzzle.arrows) body.push(render.labArrowSvg([arrow.path]));
  const style = `<style>svg{font-family:system-ui,sans-serif;color:#252a31}.paper{fill:#f8f8f4}.title{font-size:20px;font-weight:750;fill:#252a31}.meta{font-size:12px;fill:#687078}.grid-fine{fill:none;stroke:#d5d8d5;stroke-width:.012;opacity:.56}.grid-major{fill:none;stroke:#bbc1c1;stroke-width:.018;opacity:.7}</style>`;
  const bounds = viewport.arrowCompositionBounds(entry.puzzle.arrows, entry.puzzle.grid.pathOffset);
  const full = new viewport.BoardViewport(entry.puzzle.width, entry.puzzle.height); full.fitToContent(bounds, 800, 800, .12);
  const phone = new viewport.BoardViewport(entry.puzzle.width, entry.puzzle.height); phone.fitToContent(bounds, 360, 674, .09);
  const content = body.join('');
  const fullSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="860" viewBox="0 0 800 860">${style}<rect class="paper" width="100%" height="100%"/><text class="title" x="18" y="30">Level 1 readability study · static renderer preview</text><text class="meta" x="18" y="52">5×5 · 6 arrows · exact state audit and witness replay required</text><svg x="20" y="70" width="760" height="760" viewBox="${full.viewBox.x} ${full.viewBox.y} ${full.viewBox.width} ${full.viewBox.height}">${content}</svg></svg>`;
  const phoneSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="390" height="844" viewBox="0 0 390 844">${style}<rect class="paper" width="100%" height="100%"/><text class="title" x="16" y="31">First Steps · study</text><text class="meta" x="16" y="51">5×5 · 6 arrows · static phone preview</text><rect x="7" y="68" width="376" height="704" rx="18" fill="#fff" stroke="#dfe3df"/><svg x="15" y="83" width="360" height="674" viewBox="${phone.viewBox.x} ${phone.viewBox.y} ${phone.viewBox.width} ${phone.viewBox.height}">${content}</svg><text class="meta" x="16" y="813">390×844 static renderer preview</text></svg>`;
  writeFileSync(`${base}/level-01-readable-candidate-full.svg`, `${fullSvg}\n`);
  writeFileSync(`${base}/level-01-readable-candidate-phone-390x844.svg`, `${phoneSvg}\n`);
} finally { await server.close(); }
