import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'vite';

const [baselinePath = 'docs/archive/round-17b-baseline/adventure-catalog.json', activePath = 'src/game/adventure-catalog.json', outputDirectory = 'docs/previews/round-17b-balanced-space-filling/space-use'] = process.argv.slice(2);
const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
const active = JSON.parse(readFileSync(activePath, 'utf8'));
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const { analyzeSpaceFirstComposition } = await server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts');
  mkdirSync(outputDirectory, { recursive: true });
  const reports = [];
  for (const number of [8, 9, 10]) {
    const before = baseline.levels.find((entry) => entry.number === number);
    const after = active.levels.find((entry) => entry.number === number);
    if (!before || !after) throw new Error(`Missing level ${number} from one catalog`);
    const beforeMetrics = analyzeSpaceFirstComposition(before.puzzle, before.devices ?? []);
    const afterMetrics = analyzeSpaceFirstComposition(after.puzzle, after.devices ?? []);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="560" viewBox="0 0 1100 560">
<style>text{font-family:system-ui,-apple-system,'Segoe UI',sans-serif;fill:#252a31}.title{font-size:21px;font-weight:750}.meta{font-size:13px;fill:#596168}.legend{font-size:12px;fill:#596168}.panel{fill:#fff;stroke:#d8dcd9}.occupied{fill:#47515c}.empty{fill:#fafaf7}.largest{fill:#f2aaa7}.grid{fill:none;stroke:#cdd1ce;stroke-width:.035}.note{font-size:11px;fill:#657078}</style>
<rect width="100%" height="100%" fill="#f8f8f4"/><text x="24" y="30" class="title">LEVEL ${number} · SPACE-USE COMPARISON · STATIC AUTHORED GEOMETRY</text>
${panel(before, beforeMetrics, 18, 48, 524, 482, 'BEFORE · ROUND 17B STARTING CAMPAIGN')}
${panel(after, afterMetrics, 558, 48, 524, 482, 'AFTER · CURRENT ROUND 17B CANDIDATE')}
<rect x="24" y="540" width="12" height="12" class="occupied"/><text x="42" y="550" class="legend">route-occupied cell</text><rect x="176" y="540" width="12" height="12" class="largest"/><text x="194" y="550" class="legend">largest connected empty region</text><text x="475" y="550" class="note">Routed cells are a geometric coverage proxy; lines do not fill whole cells.</text></svg>`;
    const path = `${outputDirectory}/level-${String(number).padStart(2, '0')}-space-use.svg`;
    writeFileSync(path, svg);
    reports.push({ level: number, before: summarize(beforeMetrics), after: summarize(afterMetrics), path });
  }
  writeFileSync(`${outputDirectory}/space-use-index.json`, `${JSON.stringify({ schema: 'round17b-space-use-diagrams-v1', baselineCatalog: baselinePath, activeCatalog: activePath, reports }, null, 2)}\n`);
  console.log(JSON.stringify(reports.map(({ level, before, after, path }) => ({ level, path, before: { occupiedCells: before.occupiedCells, largestEmptyComponent: before.largestEmptyComponent }, after: { occupiedCells: after.occupiedCells, largestEmptyComponent: after.largestEmptyComponent } })), null, 2));
} finally { await server.close(); }

function panel(entry, metrics, x, y, width, height, label) {
  const boardW = entry.puzzle.width;
  const boardH = entry.puzzle.height;
  const size = Math.min(25, (height - 100) / boardH, (width - 46) / boardW);
  const ox = x + (width - size * boardW) / 2;
  const oy = y + 82 + (height - 104 - size * boardH) / 2;
  const occupiedCells = occupyCells(entry.puzzle);
  const largest = emptyLargestComponent(entry.puzzle, entry.devices ?? []);
  const cells = [];
  for (let cy = 0; cy < boardH; cy += 1) for (let cx = 0; cx < boardW; cx += 1) {
    const key = `${cx}:${cy}`;
    const occupied = occupiedCells.has(key);
    const fill = occupied ? 'occupied' : largest.has(key) ? 'largest' : 'empty';
    cells.push(`<rect class="${fill}" x="${cx}" y="${cy}" width="1" height="1"/>`);
  }
  const deviceLabels = (entry.devices ?? []).map(({ at, kind }) => `<circle cx="${at.x}" cy="${at.y}" r=".16" fill="#466d95"/><text x="${at.x + .14}" y="${at.y - .12}" class="note">${kind}</text>`).join('');
  return `<g><rect x="${x}" y="${y}" width="${width}" height="${height}" rx="12" class="panel"/><text x="${x + 16}" y="${y + 28}" class="title" style="font-size:15px">${label}</text><text x="${x + 16}" y="${y + 50}" class="meta">${boardW}×${boardH} · ${metrics.arrowCount} arrows · ${metrics.occupiedCells} occupied cells / ${metrics.availableCells} usable · ${metrics.largestEmptyComponent} largest gap</text><svg x="${ox}" y="${oy}" width="${size * boardW}" height="${size * boardH}" viewBox="0 0 ${boardW} ${boardH}" preserveAspectRatio="none">${cells.join('')}<path class="grid" d="${gridPath(boardW, boardH)}"/>${deviceLabels}</svg></g>`;
}

function emptyLargestComponent(level, devices) {
  const occupied = occupyCells(level);
  const reserved = new Set(devices.map(({ at }) => `${Math.max(0, Math.min(level.width - 1, Math.floor(at.x)))}:${Math.max(0, Math.min(level.height - 1, Math.floor(at.y)))}`));
  const remaining = new Set();
  for (let y = 0; y < level.height; y += 1) for (let x = 0; x < level.width; x += 1) if (!occupied.has(`${x}:${y}`) && !reserved.has(`${x}:${y}`)) remaining.add(`${x}:${y}`);
  let largest = [];
  while (remaining.size) {
    const start = remaining.values().next().value;
    remaining.delete(start);
    const component = [start];
    for (let i = 0; i < component.length; i += 1) {
      const [x, y] = component[i].split(':').map(Number);
      for (const key of [`${x - 1}:${y}`, `${x + 1}:${y}`, `${x}:${y - 1}`, `${x}:${y + 1}`]) if (remaining.delete(key)) component.push(key);
    }
    if (component.length > largest.length) largest = component;
  }
  return new Set(largest);
}

function occupyCells(level) {
  const cells = new Set();
  for (const arrow of level.arrows) for (let i = 1; i < arrow.path.length; i += 1) {
    const a = arrow.path[i - 1], b = arrow.path[i];
    const steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 8));
    for (let j = 0; j < steps; j += 1) {
      const t = (j + .5) / steps;
      const x = Math.max(0, Math.min(level.width - 1, Math.floor(a.x + (b.x - a.x) * t)));
      const y = Math.max(0, Math.min(level.height - 1, Math.floor(a.y + (b.y - a.y) * t)));
      cells.add(`${x}:${y}`);
    }
  }
  return cells;
}

function gridPath(width, height) {
  const parts = [];
  for (let x = 0; x <= width; x += 1) parts.push(`M${x} 0V${height}`);
  for (let y = 0; y <= height; y += 1) parts.push(`M0 ${y}H${width}`);
  return parts.join('');
}
function summarize(metrics) { return metrics; }
