import { createServer } from 'vite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const number = Number(process.argv[2] ?? 15);
const candidateFile = process.argv[3] ?? `docs/round16a-candidates-${number}.json`;
const candidateIndex = Number(process.argv[4] ?? 0);
const out = 'docs/previews/round-16a-deep-tangle';
mkdirSync(out, { recursive: true });
const candidateReport = JSON.parse(readFileSync(candidateFile, 'utf8'));
const candidatePool = candidateReport.candidates ?? candidateReport.topCandidates ?? [];
const levelCandidates = candidatePool.filter((entry) => entry.level === number && entry.completeGuarantee);
const candidate = levelCandidates[candidateIndex];
if (!candidate?.completeGuarantee) throw new Error('Select a candidate with a complete validated guarantee.');
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [catalog, viewport, grid, render] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'), server.ssrLoadModule('/src/app/viewport.ts'),
    server.ssrLoadModule('/src/app/boardGrid.ts'), server.ssrLoadModule('/src/game/mechanicsLab/render.ts'),
  ]);
  const before = catalog.getCuratedLevel(number);
  const after = { ...before, puzzle: candidate.puzzle, devices: candidate.devices };
  const candidateTag = `seed-${candidate.seed}`;
  const styles = `<style>svg{background:#f8f8f4;font-family:system-ui,-apple-system,'Segoe UI',sans-serif}.paper{fill:#f8f8f4}.panel{fill:#fff;stroke:#dde1df;stroke-width:1}.title{font-size:22px;font-weight:750;fill:#252a31}.meta{font-size:13px;fill:#687078}.small{font-size:12px;fill:#596168}.arrowid{font:700 .18px ui-monospace,monospace;fill:#ae4049;paint-order:stroke;stroke:#f8f8f4;stroke-width:.05}.device-label{font:700 .18px ui-monospace,monospace;fill:#425d88;paint-order:stroke;stroke:#f8f8f4;stroke-width:.06}.grid-fine{fill:none;stroke:#d5d8d5;stroke-width:.012;opacity:.56}.grid-major{fill:none;stroke:#bbc1c1;stroke-width:.018;opacity:.7}</style>`;
  const lab = (entry) => ({ id: entry.id, title: entry.title, group: 'Combined Mechanics', purpose: entry.mechanicIntroduction ?? entry.designNote, puzzle: entry.puzzle, devices: entry.devices ?? [] });
  function fit(entry, width, height, padding = .1) {
    const bounds = viewport.arrowCompositionBounds(entry.puzzle.arrows, entry.puzzle.grid.pathOffset);
    for (const device of entry.devices ?? []) { bounds.minX = Math.min(bounds.minX, device.at.x - .48); bounds.minY = Math.min(bounds.minY, device.at.y - .48); bounds.maxX = Math.max(bounds.maxX, device.at.x + .48); bounds.maxY = Math.max(bounds.maxY, device.at.y + .48); }
    const camera = new viewport.BoardViewport(entry.puzzle.width, entry.puzzle.height); camera.fitToContent(bounds, width, height, padding); return camera.viewBox;
  }
  function board(entry, x, y, w, h, options = {}) {
    const box = fit(entry, w, h, options.padding ?? .1); const puzzle = entry.puzzle;
    const arrows = puzzle.arrows.flatMap((arrow) => {
      const markup = `<g data-arrow="${arrow.id}">${render.labArrowSvg([arrow.path])}</g>`;
      if (!options.ids) return [markup];
      const point = arrow.path[Math.max(0, Math.floor((arrow.path.length - 1) * .55))];
      return [markup, `<text class="arrowid" x="${point.x + .08}" y="${point.y - .08}">${arrow.id}</text>`];
    }).join('');
    const state = { remaining: puzzle.arrows.map(({ id }) => id) };
    const devices = render.labDevicesSvg(lab(entry), state);
    const labels = options.labels ? (entry.devices ?? []).map((device) => `<text class="device-label" x="${device.at.x + .35}" y="${device.at.y - .32}">${device.id}</text>`).join('') : '';
    const lattice = grid.boardGridMarkup(puzzle.width, puzzle.height, false, puzzle.grid);
    return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${box.x} ${box.y} ${box.width} ${box.height}" preserveAspectRatio="xMidYMid meet">${lattice}${devices}${arrows}${labels}</svg>`;
  }
  const fmt = (value) => Number(value).toFixed(2);
  const deviceText = (entry) => (entry.devices ?? []).map((device) => `${device.id} ${device.kind} (${device.at.x},${device.at.y})`).join(' · ') || 'No devices';
  function save(name, width, height, body) { writeFileSync(join(out, name), `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${styles}<rect class="paper" width="100%" height="100%"/>${body}</svg>`); }

  save(`level-${number}-${candidateTag}-before-after-full.svg`, 1240, 810,
    `<rect class="panel" x="16" y="16" width="596" height="778" rx="16"/><rect class="panel" x="628" y="16" width="596" height="778" rx="16"/><text class="title" x="38" y="53">BASELINE · Level ${number} ${before.title}</text><text class="meta" x="38" y="77">${before.puzzle.width}×${before.puzzle.height} · ${before.puzzle.arrows.length} arrows · v${before.contentVersion}</text><text class="small" x="38" y="101">${deviceText(before)}</text>${board(before,36,112,556,660)}<text class="title" x="650" y="53">CANDIDATE · ${candidate.style}, seed ${candidate.seed}</text><text class="meta" x="650" y="77">${after.puzzle.width}×${after.puzzle.height} · ${after.puzzle.arrows.length} arrows · proposed v${candidate.contentVersion}</text><text class="small" x="650" y="101">${deviceText(after)}</text>${board(after,648,112,556,660)}`);

  save(`level-${number}-${candidateTag}-before-after-phone-390x844.svg`, 780, 900,
    `<rect class="panel" x="8" y="8" width="376" height="884" rx="16"/><rect class="panel" x="396" y="8" width="376" height="884" rx="16"/><text class="title" x="20" y="36" font-size="16">BASELINE · Level ${number}</text><text class="meta" x="20" y="55" font-size="11">${before.puzzle.width}×${before.puzzle.height} · ${before.puzzle.arrows.length} arrows</text>${board(before,18,70,356,730,{padding:.11})}<text class="small" x="20" y="845">Static render framed at 390×844</text><text class="title" x="408" y="36" font-size="16">CANDIDATE · ${candidate.style}</text><text class="meta" x="408" y="55" font-size="11">${after.puzzle.width}×${after.puzzle.height} · ${after.puzzle.arrows.length} arrows</text>${board(after,406,70,356,730,{padding:.11})}<text class="small" x="408" y="845">Static render framed at 390×844</text>`);

  save(`level-${number}-${candidateTag}-candidate-arrow-ids.svg`, 1000, 820, `<text class="title" x="28" y="38">LEVEL ${number} · CANDIDATE ARROW IDS</text><text class="meta" x="28" y="61">${candidate.style} · seed ${candidate.seed}</text>${board(after,28,76,944,714,{ids:true,labels:true})}`);
  console.log(JSON.stringify({ output: out, level: number, candidate: candidate.seed, completeGuarantee: candidate.completeGuarantee }));
} finally { await server.close(); }
