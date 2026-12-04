import { createServer } from 'vite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const source = 'docs/round17c-candidates/combined';
const output = `${source}/previews`;
mkdirSync(output, { recursive: true });
const entries = [18, 19, 20].map((number) => JSON.parse(readFileSync(`${source}/level-${number}.json`, 'utf8')));
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [viewport, grid, render, types, engine] = await Promise.all([
    server.ssrLoadModule('/src/app/viewport.ts'),
    server.ssrLoadModule('/src/app/boardGrid.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/render.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
  ]);
  const esc = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const style = `<style>svg{--paper:#f8f8f4;--arrow-ink:#2b3038;--danger:#dc4f59;background:#f8f8f4;font-family:system-ui,sans-serif;color:#252a31}.grid-fine{fill:none;stroke:#d5d8d5;stroke-width:.018;opacity:.58}.grid-major{fill:none;stroke:#bbc1c1;stroke-width:.026;opacity:.75}.title{font-size:24px;font-weight:750;fill:#252a31}.meta{font-size:14px;fill:#697078}.tiny{font-size:10px;fill:#596168}.arrowid{font:700 .2px ui-monospace,monospace;fill:#a43f46;paint-order:stroke;stroke:#f8f8f4;stroke-width:.06;stroke-linejoin:round}.device-label{font:700 .22px ui-monospace,monospace;fill:#315d79;paint-order:stroke;stroke:#f8f8f4;stroke-width:.06}.panel{fill:#fff;stroke:#e0e2df;stroke-width:1.2}</style>`;
  function board(entry, x, y, width, height, options = {}) {
    const level = entry.level;
    const camera = new viewport.BoardViewport(level.puzzle.width, level.puzzle.height);
    camera.fitToContent({ minX: -.45, minY: -.45, maxX: level.puzzle.width + .45, maxY: level.puzzle.height + .45 }, width, height, options.padding ?? .1);
    const viewBox = camera.viewBox;
    const state = options.state ?? types.initialLabState(level);
    const remaining = new Set(state.remaining);
    const arrows = level.puzzle.arrows.filter((arrow) => remaining.has(arrow.id)).map((arrow) => {
      const rendered = render.labArrowSvg([arrow.path]);
      if (!options.ids) return `<g data-arrow="${esc(arrow.id)}">${rendered}</g>`;
      const mid = arrow.path[Math.floor((arrow.path.length - 1) * .55)];
      return `<g data-arrow="${esc(arrow.id)}">${rendered}<text class="arrowid" x="${mid.x+.13}" y="${mid.y-.13}">${esc(arrow.id)}</text></g>`;
    }).join('');
    const deviceLabels = options.deviceLabels ? `<g class="device-label">${level.devices.map((device) => `<text x="${device.at.x+.34}" y="${device.at.y-.34}">${esc(device.id)}${device.kind==='countdown'?`=${types.countdownValue(level,state,device)}`:''}</text>`).join('')}</g>` : '';
    const devices = render.labDevicesSvg(level, state);
    return `<svg x="${x}" y="${y}" width="${width}" height="${height}" viewBox="${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}">${grid.boardGridMarkup(level.puzzle.width,level.puzzle.height,false,level.puzzle.grid)}${devices}${arrows}${deviceLabels}</svg>`;
  }
  const write = (name, body, width, height) => writeFileSync(`${output}/${name}`, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${style}${body}</svg>\n`);

  const cards = [];
  for (const entry of entries) {
    const { level } = entry;
    const slug = `level-${level.puzzle.number}`;
    const title = `${level.puzzle.number} · ${esc(level.title)}`;
    const meta = `${level.puzzle.width}×${level.puzzle.height} · ${level.puzzle.arrows.length} arrows · ${level.devices.map(({kind})=>kind).join(' + ')}`;
    write(`${slug}-full-board.svg`, `<text class="title" x="28" y="36">${title}</text><text class="meta" x="28" y="58">${meta}</text>${board(entry, 35, 76, 930, 680)}<text class="tiny" x="28" y="780">Static SVG from the game mechanics renderer · offline candidate</text>`, 1000, 810);
    write(`${slug}-phone-390x844.svg`, `<text class="title" x="18" y="34" font-size="18">${title}</text><text class="meta" x="18" y="54" font-size="11">${meta}</text><rect class="panel" x="7" y="75" width="376" height="704" rx="20"/><text class="tiny" x="20" y="103">CAMPAIGN CANDIDATE</text><text class="tiny" x="370" y="103" text-anchor="end">♥ ♥ ♥　↻　Ⅱ</text>${board(entry, 17, 116, 356, 620, {padding:.1})}<text class="meta" x="18" y="757" font-size="11">Static renderer preview · 390×844</text>`, 390, 844);
    write(`${slug}-arrow-ids.svg`, `<text class="title" x="28" y="36">${title} · arrow IDs</text><text class="meta" x="28" y="58">Diagnostic labels; geometry unchanged.</text>${board(entry, 35, 76, 930, 680, {ids:true})}`, 1000, 800);
    write(`${slug}-device-map.svg`, `<text class="title" x="28" y="36">${title} · device positions</text><text class="meta" x="28" y="58">Exact frozen device placement; countdown numbers are initial values.</text>${board(entry, 35, 76, 930, 680, {deviceLabels:true})}`, 1000, 800);

    const ids = entry.proof.witness.map(({arrowId})=>arrowId);
    const stops = [...new Set([0,Math.floor(ids.length*.25),Math.floor(ids.length*.5),Math.floor(ids.length*.75),ids.length])];
    const snapshots=[];
    for (let index=0;index<stops.length;index++) {
      const step=stops[index]; let state=types.initialLabState(level);
      for(const id of ids.slice(0,step)) state=engine.transitionLab(state,id,engine.simulateLabMove(level,state,id));
      const x=20+index*192;
      snapshots.push(`<rect class="panel" x="${x}" y="76" width="182" height="620" rx="12"/><text class="meta" x="${x+10}" y="98" font-size="11">${step===0?'START':`${step}/${ids.length} CLEARED`}</text>${board(entry,x+8,108,166,568,{state,padding:.07,deviceLabels:true})}`);
    }
    write(`${slug}-progression.svg`, `<text class="title" x="22" y="32">${title} · verified witness progression</text><text class="meta" x="22" y="54">Static snapshots from the complete simulator-replayed certificate witness.</text>${snapshots.join('')}`, 1000, 720);
    cards.push(`<rect class="panel" x="${20+cards.length*330}" y="20" width="310" height="510" rx="14"/><text class="title" x="${36+cards.length*330}" y="50" font-size="17">${esc(level.title)}</text><text class="meta" x="${36+cards.length*330}" y="72" font-size="11">${meta}</text>${board(entry,30+cards.length*330,88,290,398)}<text class="tiny" x="${36+cards.length*330}" y="505">Static renderer preview · not a device capture</text>`);
  }
  write('combined-contact-sheet.svg', cards.join(''), 1010, 550);
  writeFileSync(`${output}/README.md`, `# Round 17C combined-mechanic candidate previews\n\nThese are offline static SVGs emitted with the application's BoardViewport, board grid, mechanics renderer, and frozen candidate definitions. They are not physical-device captures, and no candidate is claimed as physically approved campaign content.\n\n| Level | Full board | Phone mock | Arrow IDs | Device map | Witness progression |\n|---|---|---|---|---|---|\n${entries.map((entry)=>{const n=entry.level.puzzle.number;return `| ${n} — ${entry.level.title} | [full](./level-${n}-full-board.svg) | [390×844](./level-${n}-phone-390x844.svg) | [IDs](./level-${n}-arrow-ids.svg) | [devices](./level-${n}-device-map.svg) | [progression](./level-${n}-progression.svg) |`;}).join('\n')}\n\n[Combined contact sheet](./combined-contact-sheet.svg)\n\nThe contact sheet, full-board renders, phone mock previews, arrow-ID maps, device maps, and progression snapshots are generated directly from the candidate JSON files. They were not visually inspected in a browser or physical device during this subtask.\n`);
  console.log(JSON.stringify({ output, candidateCount: entries.length, files: entries.length*5+2, directlyInspected: false }, null, 2));
} finally { await server.close(); }
