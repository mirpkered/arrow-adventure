import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = 'docs/previews/round-16-adventure-mechanics';
mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [catalog, viewportModule, grid, render, engine, types] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'), server.ssrLoadModule('/src/app/viewport.ts'),
    server.ssrLoadModule('/src/app/boardGrid.ts'), server.ssrLoadModule('/src/game/mechanicsLab/render.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'), server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
  ]);
  const all = catalog.CURATED_LEVELS;
  const levels = all.filter(({ number }) => number >= 12);
  const esc = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const common = `<style>
    svg{--paper:#f8f8f4;--arrow-ink:#2b3038;--danger:#dc4f59;background:var(--paper);font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#252a31}
    .page{fill:#f8f8f4}.title{font-size:24px;font-weight:750;fill:#252a31}.meta{font-size:14px;fill:#697078}.small{font-size:12px;fill:#596168}.tiny{font-size:10px;fill:#596168}
    .grid-fine{fill:none;stroke:#d5d8d5;stroke-width:.012;opacity:.56}.grid-major{fill:none;stroke:#bbc1c1;stroke-width:.018;opacity:.7}
    .arrowid{font:700 .2px ui-monospace,monospace;fill:#b1424a;paint-order:stroke;stroke:#f8f8f4;stroke-width:.05;stroke-linejoin:round}
    .idbadge{font:700 12px ui-monospace,monospace;fill:#b1424a;paint-order:stroke;stroke:#f8f8f4;stroke-width:3px;stroke-linejoin:round}
    .device-label{font:700 .2px ui-monospace,monospace;fill:#425d88;paint-order:stroke;stroke:#f8f8f4;stroke-width:.06}
    .countdown-device rect{fill:#f8f8f4}.countdown-device text{fill:#2b3038}.countdown-changed{filter:drop-shadow(0 0 .12px #d49b33)}
  </style>`;
  const lab = (entry) => ({ id: entry.id, title: entry.title, group: 'Combined Mechanics', purpose: entry.mechanicIntroduction ?? entry.designNote, puzzle: entry.puzzle, devices: entry.devices ?? [] });
  function bounds(entry) {
    const b = viewportModule.arrowCompositionBounds(entry.puzzle.arrows, entry.puzzle.grid.pathOffset);
    for (const d of entry.devices ?? []) { b.minX = Math.min(b.minX, d.at.x - .48); b.minY = Math.min(b.minY, d.at.y - .48); b.maxX = Math.max(b.maxX, d.at.x + .48); b.maxY = Math.max(b.maxY, d.at.y + .48); }
    return b;
  }
  function fit(entry, width, height, padding = .12) {
    const camera = new viewportModule.BoardViewport(entry.puzzle.width, entry.puzzle.height);
    camera.fitToContent(bounds(entry), width, height, padding);
    return camera.viewBox;
  }
  function content(entry, { ids = false, deviceLabels = false, remaining, movingId, movingParts, state, deviceOpacity } = {}) {
    const puzzle = entry.puzzle;
    const arrowMarkup = puzzle.arrows.flatMap((arrow, index) => {
      if (remaining && !remaining.includes(arrow.id) && arrow.id !== movingId) return [];
      const parts = arrow.id === movingId && movingParts ? movingParts : [arrow.path];
      const opacity = arrow.id === movingId ? 1 : deviceOpacity ? .4 : 1;
      const body = `<g opacity="${opacity}" data-arrow="${arrow.id}">${render.labArrowSvg(parts)}</g>`;
      if (!ids) return [body];
      const point = arrow.path[Math.max(0, Math.floor((arrow.path.length - 1) * .56))];
      return [body, `<text class="arrowid" x="${point.x + .08}" y="${point.y - .1}">${esc(arrow.id)}</text>`];
    }).join('');
    const stateValue = state ?? types.initialLabState(lab(entry));
    const devices = render.labDevicesSvg(lab(entry), stateValue);
    const labels = deviceLabels ? (entry.devices ?? []).map((device) => `<text class="device-label" x="${device.at.x + .38}" y="${device.at.y - .36}">${esc(device.id)}</text>`).join('') : '';
    const lattice = grid.boardGridMarkup(puzzle.width, puzzle.height, false, puzzle.grid);
    return `${lattice}${devices}${arrowMarkup}${labels}`;
  }
  function boardSvg(entry, x, y, width, height, options = {}) {
    const box = fit(entry, width, height, options.padding ?? .1);
    return `<svg x="${x}" y="${y}" width="${width}" height="${height}" viewBox="${box.x} ${box.y} ${box.width} ${box.height}" preserveAspectRatio="xMidYMid meet">${content(entry, options)}</svg>`;
  }
  function write(name, body, width = 1000, height = 820) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${common}<rect class="page" width="100%" height="100%"/>${body}</svg>`;
    writeFileSync(join(out, name), svg);
  }

  // Contact sheet for all campaign levels, plus a larger sheet focused on the new mechanic chapter.
  const allCards = all.map((entry, index) => {
    const col = index % 4, row = Math.floor(index / 4), x = 20 + col * 300, y = 24 + row * 264;
    const deviceText = (entry.devices ?? []).map(({ kind }) => kind === 'hole' ? 'black hole' : kind === 'portal' ? 'linked portal' : 'countdown').filter((v, i, a) => a.indexOf(v) === i).join(' · ') || 'arrow-only';
    return `<g><rect x="${x}" y="${y}" width="284" height="248" rx="15" fill="#fff" stroke="#e0e2df"/><text class="title" x="${x + 15}" y="${y + 25}" font-size="15">${String(entry.number).padStart(2, '0')} · ${esc(entry.title)}</text><text class="meta" x="${x + 15}" y="${y + 44}" font-size="11">${entry.puzzle.width}×${entry.puzzle.height} · ${entry.puzzle.arrows.length} arrows · ${esc(deviceText)}</text>${boardSvg(entry, x + 18, y + 55, 248, 182, { padding: .06 })}</g>`;
  }).join('');
  write('campaign-contact-sheet.svg', allCards, 1240, 1344);
  const newCards = levels.map((entry, index) => {
    const col = index % 3, row = Math.floor(index / 3), x = 20 + col * 410, y = 22 + row * 426;
    const kinds = [...new Set((entry.devices ?? []).map(({ kind }) => kind === 'hole' ? 'Black Hole' : kind === 'portal' ? 'Portals' : 'Countdown'))].join(' + ');
    return `<g><rect x="${x}" y="${y}" width="392" height="405" rx="18" fill="#fff" stroke="#e0e2df"/><text class="title" x="${x + 18}" y="${y + 32}" font-size="19">LEVEL ${entry.number} · ${esc(entry.title)}</text><text class="meta" x="${x + 18}" y="${y + 55}">${entry.puzzle.width}×${entry.puzzle.height} · ${entry.puzzle.arrows.length} arrows · ${esc(kinds)}</text>${boardSvg(entry, x + 20, y + 70, 352, 316, { padding: .08 })}</g>`;
  }).join('');
  write('new-levels-contact-sheet.svg', newCards, 1240, 1302);

  for (const entry of levels) {
    const id = String(entry.number).padStart(2, '0');
    const prefix = `level-${id}`;
    const detail = (entry.devices ?? []).map((device) => device.kind === 'countdown' ? `${device.id} at (${device.at.x}, ${device.at.y}) · starts ${device.initialCount}` : `${device.id} (${device.kind}) at (${device.at.x}, ${device.at.y})${device.kind === 'portal' ? ` ↔ ${device.partner}` : ''}`).join(' · ');
    write(`${prefix}-full.svg`, `<text class="title" x="34" y="40">LEVEL ${entry.number} · ${esc(entry.title)}</text><text class="meta" x="34" y="66">${entry.puzzle.width}×${entry.puzzle.height} visible cells · ${entry.puzzle.arrows.length} arrows · ${esc(detail)}</text>${boardSvg(entry, 42, 92, 916, 692, { padding: .1 })}`, 1000, 820);
    write(`${prefix}-phone-390x844.svg`, `<text class="title" x="20" y="36" font-size="17">${entry.number} · ${esc(entry.title)}</text><text class="meta" x="20" y="59" font-size="11">${entry.puzzle.width}×${entry.puzzle.height} · ${entry.puzzle.arrows.length} arrows</text><rect x="7" y="83" width="376" height="696" rx="20" fill="#fff" stroke="#e1e3df"/><text class="small" x="20" y="111">LEVEL ${entry.number}</text><text class="small" x="369" y="111" text-anchor="end">♥ ♥ ♥　↻　Ⅱ</text>${boardSvg(entry, 16, 130, 358, 602, { padding: .11 })}<text class="meta" x="20" y="757" font-size="11">Static renderer preview · 390×844</text>`, 390, 844);
    write(`${prefix}-arrow-ids.svg`, `<text class="title" x="34" y="40">LEVEL ${entry.number} · ARROW ID DIAGNOSTIC</text><text class="meta" x="34" y="66">${entry.puzzle.arrows.length} frozen arrow routes · IDs are labels only</text>${boardSvg(entry, 42, 92, 916, 692, { ids: true, padding: .1 })}`, 1000, 820);
    write(`${prefix}-device-map.svg`, `<text class="title" x="34" y="40">LEVEL ${entry.number} · DEVICE PLACEMENT</text><text class="meta" x="34" y="66">Grid and arrows faded for context; device markers use campaign geometry.</text>${boardSvg(entry, 42, 92, 916, 692, { deviceLabels: true, deviceOpacity: true, padding: .1 })}`, 1000, 820);
  }

  // Real simulator-derived motion slices: each frame uses the same route segments and body retraction as gameplay.
  function motionFrame(entry, state, move, id, travel, label, x, y, w, h) {
    const parts = engine.labFrame(move, travel);
    const body = `<text class="title" x="${x + 12}" y="${y + 23}" font-size="14">${esc(label)}</text><text class="meta" x="${x + 12}" y="${y + 40}" font-size="10">${esc(id)} · travel ${travel.toFixed(2)} / ${move.distance.toFixed(2)}</text>${boardSvg(entry, x + 8, y + 47, w - 16, h - 54, { state, remaining: state.remaining, movingId: id, movingParts: parts })}`;
    return body;
  }
  const holeLevel = catalog.getCuratedLevel(12), holeLab = lab(holeLevel);
  let holeState = types.initialLabState(holeLab);
  const holeA = engine.simulateLabMove(holeLab, holeState, 'r12-02'); holeState = engine.transitionLab(holeState, 'r12-02', holeA);
  const holeMove = engine.simulateLabMove(holeLab, holeState, 'r12-03');
  write('motion-black-hole-absorption.svg', `<text class="title" x="24" y="38">LEVEL 12 · BLACK-HOLE ABSORPTION</text><text class="meta" x="24" y="62">Simulator-derived body frames for r12-03 after clearing r12-02</text>${[0,.3,.6,.85,1].map((fraction,index)=>motionFrame(holeLevel,holeState,holeMove,'r12-03',holeMove.distance*fraction,`FRAME ${index+1}`,20+index*192,82,184,660)).join('')}`, 1000, 760);

  const countdownLevel = catalog.getCuratedLevel(14), countLab = lab(countdownLevel);
  let countState = types.initialLabState(countLab);
  const countPanels = [];
  for (let removed = 0; removed <= 3; removed += 1) {
    const w=226, x=12+removed*246;
    countPanels.push(`<text class="title" x="${x+8}" y="100" font-size="14">${removed === 0 ? 'START' : `AFTER ${removed} CLEARS`}</text><text class="meta" x="${x+8}" y="120" font-size="10">${removed ? 'Successful exits only advance it' : 'count-3 begins at 3'}</text>${boardSvg(countdownLevel,x+4,134,w,580,{state:countState,padding:.08})}`);
    if (removed<3) {
      const move=engine.simulateLabMove(countLab,countState,['r14-10','r14-09','r14-05'][removed]);
      if(move.kind==='blocked')throw new Error(`Countdown progression witness failed at removal ${removed}`);
      countState=engine.transitionLab(countState,['r14-10','r14-09','r14-05'][removed],move);
    }
  }
  write('motion-countdown-progression.svg', `<text class="title" x="22" y="39">LEVEL 14 · COUNTDOWN PROGRESSION</text><text class="meta" x="22" y="64">Frames use three successful simulator-validated removals; failed attempts do not advance the counter.</text>${countPanels.join('')}`, 1000, 760);

  const portalLevel = catalog.getCuratedLevel(16), portalLab = lab(portalLevel), portalAudit = engine.assertLabSolvable(portalLab);
  let portalState = types.initialLabState(portalLab), portalMove, portalArrow;
  for (const witnessEntry of portalAudit.witness) {
    const idValue = typeof witnessEntry === 'string' ? witnessEntry.split(':', 1)[0] : witnessEntry.arrowId;
    const candidate = engine.simulateLabMove(portalLab, portalState, idValue);
    if (candidate.kind !== 'blocked' && candidate.portals.length) { portalMove=candidate; portalArrow=idValue; break; }
    if (candidate.kind !== 'blocked') portalState=engine.transitionLab(portalState,idValue,candidate);
  }
  if (!portalMove || !portalArrow) throw new Error('No playable portal traversal found in Level 16 witness');
  const fractions=[0,.22,.48,.72,.94];
  write('motion-portal-traversal.svg', `<text class="title" x="24" y="38">LEVEL 16 · RECIPROCAL PORTAL TRAVERSAL</text><text class="meta" x="24" y="62">Simulator-derived split-body frames for ${esc(portalArrow)} via ${esc(portalMove.portals.join(' → '))}; no line bridges the endpoints.</text>${fractions.map((fraction,index)=>motionFrame(portalLevel,portalState,portalMove,portalArrow,portalMove.distance*fraction,`FRAME ${index+1}`,20+index*192,82,184,660)).join('')}`, 1000, 760);

  const combined = catalog.getCuratedLevel(20);
  const report = JSON.parse(await (await import('node:fs/promises')).readFile('docs/round16-validation.json','utf8'));
  const combinedContent = `<text class="title" x="24" y="39">LEVEL 20 · COMBINED MECHANIC ROUTE DIAGNOSTIC</text><text class="meta" x="24" y="64">70 arrows · ${combined.puzzle.width}×${combined.puzzle.height} · countdown, one reciprocal portal pair, and black hole</text>${boardSvg(combined,20,84,620,648,{ids:true,padding:.08})}<rect x="660" y="84" width="320" height="648" rx="14" fill="#fff" stroke="#e0e2df"/><text class="title" x="680" y="116" font-size="17">Opening legal actions</text>${report.levels.slice(-1)[0].initialLegalArrowIds.map((id,i)=>`<text class="small" x="680" y="${145+i*20}">${esc(id)}</text>`).join('')}<text class="title" x="680" y="325" font-size="17">Mechanic witnesses</text><text class="small" x="680" y="354">Portal traversals: ${report.levels.slice(-1)[0].portalInteractions.length}</text><text class="small" x="680" y="379">Absorptions: ${report.levels.slice(-1)[0].absorptionArrows.join(', ')}</text><text class="small" x="680" y="404">Countdowns: ${(combined.devices??[]).filter(d=>d.kind==='countdown').map(d=>`${d.id}=${d.initialCount}`).join(', ')}</text><text class="small" x="680" y="444">Proof: ${esc(report.levels.slice(-1)[0].method)}</text><text class="small" x="680" y="467">Certificate: complete under documented</text><text class="small" x="680" y="486">monotonic removal-only assumptions.</text>`;
  write('level-20-combined-diagnostic.svg', combinedContent, 1000, 760);
  console.log(JSON.stringify({ output: out, campaignLevels: all.length, newLevels: levels.length, staticFiles: 2 + levels.length * 4 + 3 }));
} finally { await server.close(); }
