import { createServer } from 'vite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const output = 'docs/previews/round-16b-design-lab';
mkdirSync(output, { recursive: true });
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const candidatePath = process.argv[2];
  const [catalog, viewport, grid, render, types, engine, quality, stateAudit] = await Promise.all([
    candidatePath ? Promise.resolve(undefined) : server.ssrLoadModule('/src/game/designLab/catalog.ts'),
    server.ssrLoadModule('/src/app/viewport.ts'),
    server.ssrLoadModule('/src/app/boardGrid.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/render.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/stateAudit.ts'),
  ]);
  const entries = candidatePath
    ? JSON.parse(readFileSync(candidatePath, 'utf8')).records.filter((record) => record.puzzle).map((record) => ({
      id: `design-candidate-${record.seed}`, title: `Candidate ${record.seed}`, group: 'Candidate comparison', purpose: 'Independently packed route candidate.', puzzle: record.puzzle, devices: [],
    }))
    : catalog.DESIGN_LEVELS;
  const esc = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const style = `<style>svg{--paper:#f8f8f4;--arrow-ink:#2b3038;--danger:#dc4f59;background:#f8f8f4;font-family:system-ui,sans-serif;color:#252a31}.grid-fine{fill:none;stroke:#d5d8d5;stroke-width:.018;opacity:.58}.grid-major{fill:none;stroke:#bbc1c1;stroke-width:.026;opacity:.75}.title{font-size:23px;font-weight:750;fill:#252a31}.meta{font-size:13px;fill:#697078}.tiny{font-size:10px;fill:#596168}.arrowid{font:700 .2px ui-monospace,monospace;fill:#a43f46;paint-order:stroke;stroke:#f8f8f4;stroke-width:.055;stroke-linejoin:round}.route-label{font:700 .23px ui-monospace,monospace;fill:#315d79;paint-order:stroke;stroke:#f8f8f4;stroke-width:.06;stroke-linejoin:round}.device-label{font:700 .21px ui-monospace,monospace;fill:#425d88;paint-order:stroke;stroke:#f8f8f4;stroke-width:.06}.lab-devices text{font-family:system-ui,sans-serif}.panel{fill:#fff;stroke:#e0e2df;stroke-width:1.2}</style>`;
  const asLab = (entry) => ({ id: entry.id, title: entry.title, group: entry.group, purpose: entry.purpose, puzzle: entry.puzzle, devices: entry.devices });
  function fit(entry, width, height, padding = .1) {
    const camera = new viewport.BoardViewport(entry.puzzle.width, entry.puzzle.height);
    camera.fitToContent({ minX: -.45, minY: -.45, maxX: entry.puzzle.width + .45, maxY: entry.puzzle.height + .45 }, width, height, padding);
    return camera.viewBox;
  }
  function board(entry, x, y, width, height, options = {}) {
    const v = fit(entry, width, height, options.padding ?? .1);
    const level = asLab(entry); const state = options.state ?? types.initialLabState(level);
    const remaining = options.remaining ?? state.remaining;
    const arrows = entry.puzzle.arrows.filter((arrow) => remaining.includes(arrow.id)).map((arrow) => {
      if (options.routeLengthColors) {
        const len = arrow.path.slice(1).reduce((sum, point, index) => sum + Math.hypot(point.x - arrow.path[index].x, point.y - arrow.path[index].y), 0);
        const color = len >= 7 ? '#9d5275' : len >= 4 ? '#4c778d' : '#6d8061';
        const path = arrow.path.map((point) => `${point.x},${point.y}`).join(' ');
        return `<g fill="none" stroke="${color}" stroke-width=".13" stroke-linecap="round" stroke-linejoin="round"><polyline points="${path}"/><circle cx="${arrow.path[0].x}" cy="${arrow.path[0].y}" r=".09" fill="#f8f8f4" stroke-width=".025"/><text class="route-label" x="${arrow.path.at(-1).x + .1}" y="${arrow.path.at(-1).y - .12}">${esc(arrow.id)}</text></g>`;
      }
      return `<g data-arrow="${esc(arrow.id)}">${render.labArrowSvg([arrow.path])}${options.ids ? `<text class="arrowid" x="${arrow.path[Math.floor((arrow.path.length - 1) * .55)].x + .12}" y="${arrow.path[Math.floor((arrow.path.length - 1) * .55)].y - .14}">${esc(arrow.id)}</text>` : ''}</g>`;
    }).join('');
    const devices = options.hideDevices ? '' : render.labDevicesSvg(level, state);
    return `<svg x="${x}" y="${y}" width="${width}" height="${height}" viewBox="${v.x} ${v.y} ${v.width} ${v.height}">${grid.boardGridMarkup(entry.puzzle.width, entry.puzzle.height, false, entry.puzzle.grid)}${devices}${arrows}</svg>`;
  }
  function write(name, body, width, height) {
    writeFileSync(`${output}/${name}`, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${style}${body}</svg>\n`);
  }

  const cards = entries.map((entry, index) => {
    const x = 22 + (index % 3) * 410, y = 24 + Math.floor(index / 3) * 422;
    return `<g><rect class="panel" x="${x}" y="${y}" width="390" height="400" rx="16"/><text class="title" x="${x + 16}" y="${y + 30}" font-size="18">${index + 1}. ${esc(entry.title)}</text><text class="meta" x="${x + 16}" y="${y + 52}">${entry.puzzle.width}×${entry.puzzle.height} · ${entry.puzzle.arrows.length} arrows · ${esc(entry.group)}</text>${board(entry, x + 16, y + 64, 358, 318, { padding: .08 })}</g>`;
  }).join('');
  write('design-lab-contact-sheet.svg', `<text class="title" x="24" y="28">Round 16B · Design Lab</text><text class="meta" x="24" y="49">Static previews from frozen authored puzzle definitions</text>${cards}`, 1260, 24 + Math.ceil(entries.length / 3) * 422);

  for (const [index, entry] of entries.entries()) {
    const slug = entry.id.replace('design-', '');
    const dimensions = `${entry.puzzle.width}×${entry.puzzle.height}`;
    write(`${slug}-full.svg`, `<text class="title" x="30" y="35">${esc(entry.title)}</text><text class="meta" x="30" y="58">${dimensions} visible cells · ${entry.puzzle.arrows.length} independent arrow routes</text>${board(entry, 35, 76, 930, 700, { padding: .1 })}<text class="tiny" x="30" y="808">Static renderer preview · frozen Design Lab geometry</text>`, 1000, 830);
    write(`${slug}-phone-390x844.svg`, `<text class="title" x="20" y="32" font-size="17">${esc(entry.title)}</text><text class="meta" x="20" y="53" font-size="11">${dimensions} · ${entry.puzzle.arrows.length} arrows</text><rect class="panel" x="7" y="75" width="376" height="704" rx="20"/><text class="tiny" x="20" y="103">DESIGN LAB</text><text class="tiny" x="370" y="103" text-anchor="end">♥ ♥ ♥　↻　Ⅱ</text>${board(entry, 17, 116, 356, 620, { padding: .1 })}<text class="meta" x="20" y="757" font-size="11">Static renderer preview · 390×844</text>`, 390, 844);
    write(`${slug}-arrow-ids.svg`, `<text class="title" x="28" y="34">${esc(entry.title)} · arrow IDs</text><text class="meta" x="28" y="57">Labels are diagnostic; geometry is unchanged.</text>${board(entry, 34, 76, 932, 700, { ids: true, padding: .1 })}`, 1000, 800);
    write(`${slug}-route-lengths.svg`, `<text class="title" x="28" y="34">${esc(entry.title)} · route lengths</text><text class="meta" x="28" y="57">Long ≥7 · medium 4–6 · short 1–3 grid units.</text>${board(entry, 34, 76, 932, 700, { routeLengthColors: true, padding: .1 })}`, 1000, 800);

    const lab = asLab(entry);
    const audit = lab.devices.length
      ? (lab.puzzle.arrows.length <= 16 ? engine.assertLabSolvable(lab) : engine.certifyMonotonicMechanics(lab))
      : (lab.puzzle.arrows.length <= 16 ? engine.assertLabSolvable(lab) : stateAudit.auditBlockerGraph(lab.puzzle));
    let state = types.initialLabState(lab);
    const snapshots = [];
    const witness = audit.method === 'static-blocker-dag'
      ? audit.removalSequence
      : audit.method === 'monotonic-mechanics-certificate'
        ? audit.witness.map((entry) => entry.arrowId)
        : audit.witness.map((entry) => entry.split(':', 1)[0]);
    const stops = [...new Set([0, Math.floor(witness.length * .25), Math.floor(witness.length * .5), Math.floor(witness.length * .75), witness.length])];
    for (const step of stops) {
      const current = types.initialLabState(lab);
      let snapState = current;
      for (const id of witness.slice(0, step)) snapState = engine.transitionLab(snapState, id, engine.simulateLabMove(lab, snapState, id));
      const x = 22 + snapshots.length * 192;
      snapshots.push(`<rect class="panel" x="${x}" y="78" width="182" height="615" rx="12"/><text class="meta" x="${x + 10}" y="99" font-size="11">${step === 0 ? 'START' : `${step}/${witness.length} CLEARED`}</text>${board(entry, x + 8, 108, 166, 568, { state: snapState, padding: .07 })}`);
    }
    write(`${slug}-progression.svg`, `<text class="title" x="22" y="32">${esc(entry.title)} · witness progression</text><text class="meta" x="22" y="54">Complete solution snapshots from exact state audit; static simulation frames.</text>${snapshots.join('')}`, Math.max(1000, 22 + snapshots.length * 192), 720);
    state = types.initialLabState(lab);
    const traces = ['uppermost','leftmost','seeded-random','unlock-most','region-change'].map((policy, i) => quality.sampleRemovalTrace(lab, policy, 160601 + i));
    const initialActions = audit.method === 'static-blocker-dag' ? audit.initialLegalMoves.length : audit.initialActions ?? audit.initialLegalMoves.length;
    const proofRecord = { id: entry.id, fingerprint: (await import('node:crypto')).createHash('sha256').update(JSON.stringify(entry)).digest('hex'), method: audit.method ?? 'exact-reachable-state-enumeration', exact: audit.method === undefined, stateEnumeration: audit.method === undefined, states: audit.states, transitions: audit.transitions, blockerEdges: audit.blockerEdges, initialActions, completeGuarantee: audit.completeGuarantee ?? audit.deadlocks?.length === 0, witness, witnessOutcomes: audit.witness, quality: quality.routeMetrics(entry.puzzle), dependencies: quality.analyzeDependencies(lab), traces, removalOrderDiversity: quality.removalOrderDiversity(traces) };
    writeFileSync(`${output}/${slug}-audit.json`, `${JSON.stringify(proofRecord, null, 2)}\n`);
  }
  console.log(JSON.stringify({ output, levels: entries.length, files: entries.length * 6 + 1, source: candidatePath ?? 'DESIGN_LEVELS' }, null, 2));
} finally { await server.close(); }
