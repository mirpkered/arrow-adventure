import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const catalogPath = 'src/game/adventure-catalog.json';
const beforeCatalog = JSON.parse(execFileSync('git', ['show', `718880c8c3c2bf981300c907d4045dd46f42efd9:${catalogPath}`], { encoding: 'utf8' }));
const afterCatalog = JSON.parse(await import('node:fs').then(({ readFileSync }) => readFileSync(catalogPath, 'utf8')));
const before = beforeCatalog.levels.find(({ number }) => number === 7).puzzle;
const after = afterCatalog.levels.find(({ number }) => number === 7).puzzle;

const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
let moveArrowDistance;
let auditArrowVisualClearance;
try { ({ moveArrowDistance, auditArrowVisualClearance } = await server.ssrLoadModule('/src/game/rules.ts')); }
finally { await server.close(); }

const output = 'docs/previews/round-13a-visual-clearance';
mkdirSync(output, { recursive: true });
writeFileSync(`${output}/level-7-before-after.svg`, renderComparison(before, after));
writeFileSync(`${output}/level-7-reported-arrows.svg`, renderReported(before, after));
writeFileSync(`${output}/level-7-iphone-390x844.svg`, renderPhone(after));
writeFileSync(`${output}/README.md`, `# Round 13A — Level 7 visual clearance previews\n\nThese are static SVG renders of the exact production baseline (before) and corrected branch coordinates. They use the game’s 0.12-unit body, arrowheads, tail markers, visible grid, and actual route data. The movement diagnostic depicts a deterministic 0.30-cell movement sample. The portrait composition is a 390×844 static renderer preview, not a Safari capture or a physical-device screenshot.\n\n- [Level 7 before/after at matched scale](./level-7-before-after.svg)\n- [Reported arrows g23/g29 at movement start](./level-7-reported-arrows.svg)\n- [Corrected Level 7 portrait preview, 390×844](./level-7-iphone-390x844.svg)\n`);

function renderComparison(oldLevel, newLevel) {
  const boardWidth = 560; const boardHeight = 560; const y = 128;
  return svg(1200, 760, `<text class="heading" x="40" y="44">LEVEL 7 · VISUAL CLEARANCE CORRECTION</text><text class="meta" x="40" y="72">Before: production 718880c · After: Round 13A candidate · 12×12 visible cells · 30 arrows each</text><text class="sub" x="320" y="112" text-anchor="middle">BEFORE · content v1</text><text class="sub" x="880" y="112" text-anchor="middle">AFTER · content v2</text>${board(oldLevel, 40, y, boardWidth, boardHeight)}${board(newLevel, 600, y, boardWidth, boardHeight)}<text class="meta" x="600" y="724" text-anchor="middle">g23 and g29 reversed/rerouted for head–tail clearance; g24 reversed to keep the blocker graph acyclic.</text>`);
}

function renderReported(oldLevel, newLevel) {
  const ids = ['g23', 'g24', 'g29']; const travel = 0.3;
  const cards = ids.map((id, index) => {
    const oldArrow = oldLevel.arrows.find((arrow) => arrow.id === id);
    const newArrow = newLevel.arrows.find((arrow) => arrow.id === id);
    const oldFrame = { ...oldArrow, path: moveArrowDistance(oldArrow, travel, oldLevel.grid.pathOffset) };
    const newFrame = { ...newArrow, path: moveArrowDistance(newArrow, travel, newLevel.grid.pathOffset) };
    const oldClearance = auditArrowVisualClearance(oldArrow, oldLevel.width, oldLevel.height, oldLevel.grid).minimumHeadTailSurfaceClearance;
    const newClearance = auditArrowVisualClearance(newArrow, newLevel.width, newLevel.height, newLevel.grid).minimumHeadTailSurfaceClearance;
    const x = 18 + index * 390;
    return `<text x="${x + 178}" y="90" text-anchor="middle" class="sub">${id.toUpperCase()} · travel ${travel.toFixed(2)} cells</text><text x="${x + 84}" y="120" text-anchor="middle" class="meta">before · min gap ${oldClearance.toFixed(3)}</text><text x="${x + 274}" y="120" text-anchor="middle" class="meta">after · min gap ${newClearance.toFixed(3)}</text>${arrowCard(oldArrow, oldFrame, x, 145, 174, 530, oldClearance < 0.5)}${arrowCard(newArrow, newFrame, x + 182, 145, 174, 530, false)}`;
  }).join('');
  return svg(1200, 720, `<text class="heading" x="32" y="42">LEVEL 7 · ARROW MOVEMENT DIAGNOSTIC</text><text class="meta" x="32" y="65">Dashed gray shows the route. Red shows the arrow at a sampled movement frame; gaps use rendered head and tail footprints.</text>${cards}<text class="meta" x="600" y="702" text-anchor="middle">Original g23/g29 were traversable but visually confusing. Local direction and route edits improve clearance while preserving the 12×12 weave.</text>`);
}

function arrowCard(route, moving, x, y, width, height, highlight) {
  const fit = view(route.path, width, height);
  const original = polyline(route.path, '#9aa2a5', 0.08, '4 3');
  const arrow = polyline(moving.path, highlight ? '#c64a44' : '#30373e', 0.12);
  const tail = moving.path[0]; const head = arrowHead(moving.path);
  const marker = `<circle cx="${tail.x}" cy="${tail.y}" r=".09" fill="#f7f7f2" stroke="#30373e" stroke-width=".025"/><path d="${head}" fill="${highlight ? '#c64a44' : '#30373e'}" stroke="#f7f7f2" stroke-width=".025" stroke-linejoin="round"/>`;
  return `<svg x="${x}" y="${y}" width="${width}" height="${height}" viewBox="${fit}" preserveAspectRatio="xMidYMid meet"><g>${grid(12, 12)}${original}${arrow}${marker}</g></svg>`;
}

function renderPhone(level) {
  return svg(390, 844, `<text class="micro" x="24" y="30">MIRPWORKS</text><text class="micro" x="366" y="30" text-anchor="end">STATIC PREVIEW</text><rect x="0" y="48" width="390" height="62" fill="#f7f7f2" stroke="#e5e6e0"/><text class="hud" x="20" y="86">LEVEL 7</text><text class="heart" x="190" y="87" text-anchor="middle">♥ ♥ ♥</text><text class="hud" x="369" y="86" text-anchor="end">Ⅱ</text><text class="meta" x="195" y="132" text-anchor="middle">Find an arrow with a clear path out.</text>${board(level, 16, 148, 358, 620)}<text class="meta" x="20" y="798">30 arrows remaining</text><text class="meta" x="370" y="798" text-anchor="end">7 / 8</text><text class="micro" x="195" y="832" text-anchor="middle">390×844 RENDERER PREVIEW · NOT SAFARI</text>`);
}

function board(level, x, y, width, height) {
  const all = level.arrows.flatMap(({ path }) => path);
  const minX = Math.min(...all.map(({ x }) => x)); const maxX = Math.max(...all.map(({ x }) => x));
  const minY = Math.min(...all.map(({ y }) => y)); const maxY = Math.max(...all.map(({ y }) => y));
  const scale = Math.min(width / (maxX - minX + 0.8), height / (maxY - minY + 0.8));
  const vbWidth = width / scale; const vbHeight = height / scale; const vbX = (minX + maxX - vbWidth) / 2; const vbY = (minY + maxY - vbHeight) / 2;
  const arrows = level.arrows.map((arrow) => `${polyline(arrow.path, '#30373e', 0.12)}<circle cx="${arrow.path[0].x}" cy="${arrow.path[0].y}" r=".09" fill="#f7f7f2" stroke="#30373e" stroke-width=".025"/><path d="${arrowHead(arrow.path)}" fill="#30373e" stroke="#f7f7f2" stroke-width=".025" stroke-linejoin="round"/>`).join('');
  return `<svg x="${x}" y="${y}" width="${width}" height="${height}" viewBox="${vbX} ${vbY} ${vbWidth} ${vbHeight}" preserveAspectRatio="xMidYMid meet">${grid(level.width, level.height)}${arrows}</svg>`;
}

function polyline(path, color, strokeWidth, dash = '') { return `<polyline points="${path.map(({ x, y }) => `${x},${y}`).join(' ')}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`; }
function arrowHead(path) { const a = path.at(-2); const b = path.at(-1); const dx = b.x - a.x; const dy = b.y - a.y; const length = Math.hypot(dx, dy); const ux = dx / length; const uy = dy / length; const px = -uy; const py = ux; const tip = { x: b.x + ux * .36, y: b.y + uy * .36 }; const base = { x: b.x + ux * .07, y: b.y + uy * .07 }; return `M ${tip.x} ${tip.y} L ${base.x + px * .17} ${base.y + py * .17} L ${base.x - px * .17} ${base.y - py * .17} Z`; }
function grid(width, height) { const lines = []; for (let x = 0; x <= width; x += 1) lines.push(`<path d="M ${x} 0 V ${height}"/>`); for (let y = 0; y <= height; y += 1) lines.push(`<path d="M 0 ${y} H ${width}"/>`); return `<g fill="none" stroke="#dfe2dc" stroke-width=".018">${lines.join('')}</g>`; }
function view(path, width, height) { const xs = path.map(({ x }) => x); const ys = path.map(({ y }) => y); let minX = Math.min(...xs) - .8; let minY = Math.min(...ys) - .8; const maxX = Math.max(...xs) + .8; const maxY = Math.max(...ys) + .8; let w = maxX - minX; let h = maxY - minY; const ratio = width / height; if (w / h < ratio) { const next = h * ratio; minX -= (next - w) / 2; w = next; } else { const next = w / ratio; minY -= (next - h) / 2; h = next; } return `${minX} ${minY} ${w} ${h}`; }
function svg(width, height, body) { return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#f7f7f2"/><style>text{font-family:system-ui,-apple-system,'Segoe UI',sans-serif;fill:#20272e}.heading{font-size:23px;font-weight:700;letter-spacing:.04em}.sub{font-size:16px;font-weight:650}.meta{font-size:12px;fill:#687175}.micro{font-size:9px;letter-spacing:.12em;fill:#858c8d}.hud{font-size:17px;font-weight:650}.heart{font-size:20px;fill:#d96662;letter-spacing:2px}</style>${body}</svg>`; }
