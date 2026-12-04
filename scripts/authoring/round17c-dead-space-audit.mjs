import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer } from 'vite';

const [catalogPath = 'src/game/adventure-catalog.json', outputPath = 'docs/round17c-final-quality.json', previewDirectory = 'docs/previews/round-17c-dead-space-reconciliation/dead-space-maps'] = process.argv.slice(2);
const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'));
if (catalog.levels.length !== 20 || catalog.levels.some((entry, index) => entry.number !== index + 1)) throw new Error('Expected twenty contiguous campaign entries.');
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const { analyzeSpaceFirstComposition } = await server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts');
  mkdirSync(previewDirectory, { recursive: true });
  const levels = catalog.levels.map((entry) => {
    const metrics = analyzeSpaceFirstComposition(entry.puzzle, entry.devices ?? []);
    const fingerprint = createHash('sha256').update(JSON.stringify(entry.puzzle)).digest('hex');
    const mapPath = `${previewDirectory}/level-${String(entry.number).padStart(2, '0')}-dead-space.svg`;
    writeFileSync(mapPath, renderMap(entry, metrics));
    return {
      number: entry.number,
      id: entry.id,
      title: entry.title,
      contentVersion: entry.contentVersion,
      fingerprint,
      grid: [entry.puzzle.width, entry.puzzle.height],
      mechanics: (entry.devices ?? []).map(({ kind }) => kind),
      metrics,
      map: mapPath,
    };
  });
  const output = {
    schema: 'round17c-dead-space-audit-v1',
    catalogPath,
    catalogVersion: catalog.catalogVersion,
    generatedAt: new Date().toISOString(),
    occupancyDefinition: 'Occupied cell and intersection counts derive from frozen route centerlines sampled at 8 samples per grid-unit segment. The board denominator is the full grid. Device-reserved cells are reported separately and excluded only from usable cell coverage; no unverified clearance region is silently removed.',
    gapDefinition: 'Empty-cell components use four-neighbor connectivity. A potential recovery flag requires at least two cells adjacent to multiple route families with either a nearby bend or three route families. It can mark interior and boundary regions; it is a manual-review prompt, not a judgment that the space must be filled.',
    limitation: 'Device clearance is not represented as a broad reserved halo. The one cell containing each device is excluded from usable cell coverage. Dynamic arrow exit rays are traced and reported separately; they are not automatically treated as permanently reserved because earlier removals can open them.',
    levels,
  };
  writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify({ outputPath, levels: levels.length, targetLevels: levels.filter(({ number }) => number >= 8 && number <= 10).map(({ number, metrics, map }) => ({ number, arrows: metrics.arrowCount, routeLength: metrics.totalRouteLength, occupiedIntersections: metrics.occupiedIntersections, usableIntersectionOccupancy: metrics.intersectionOccupancy, occupiedCells: metrics.occupiedCells, cellCoverage: metrics.cellCoverage, usableCellCoverage: metrics.usableCellCoverage, emptyRegions: metrics.emptyComponentCount, largestEmptyRegion: metrics.largestEmptyComponent, potentialRecoverableGapRegions: metrics.recoverableGapRegionCount, recoverableGapCells: metrics.recoverableGapCells, emptyCellsCrossedByExitRays: metrics.emptyCellsCrossedByExitRays, map })) }, null, 2)}\n`);
} finally {
  await server.close();
}

function renderMap(entry, metrics) {
  const { width, height } = entry.puzzle;
  const size = Math.min(36, 900 / width, 700 / height);
  const emptyTypes = new Map();
  const exitRayCells = new Set();
  for (const region of metrics.emptyRegions) {
    const type = region.recoverableOpportunity ? 'candidate-gap' : region.touchesBoundary ? 'boundary-negative-space' : 'other-negative-space';
    for (const cell of region.cells) emptyTypes.set(cell, type);
    for (const cell of region.exitRayCells) exitRayCells.add(cell);
  }
  const occupied = new Set();
  // Recompute centerline occupancy for the map using the same subinterval sampling definition as the audit.
  for (const arrow of entry.puzzle.arrows) for (let i = 1; i < arrow.path.length; i += 1) {
    const a = arrow.path[i - 1], b = arrow.path[i];
    const steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 8));
    for (let step = 0; step < steps; step += 1) {
      const t = (step + 0.5) / steps;
      occupied.add(`${Math.max(0, Math.min(width - 1, Math.floor(a.x + (b.x - a.x) * t)))}:${Math.max(0, Math.min(height - 1, Math.floor(a.y + (b.y - a.y) * t)))}`);
    }
  }
  const deviceCells = new Set((entry.devices ?? []).map(({ at }) => `${Math.max(0, Math.min(width - 1, Math.floor(at.x)))}:${Math.max(0, Math.min(height - 1, Math.floor(at.y)))}`));
  const cells = [];
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const id = `${x}:${y}`;
    const color = occupied.has(id) ? '#52616d' : deviceCells.has(id) ? '#8e78ac' : exitRayCells.has(id) ? '#79bbca' : emptyTypes.get(id) === 'candidate-gap' ? '#e5ad43' : emptyTypes.get(id) === 'boundary-negative-space' ? '#edf0ed' : '#c9d6df';
    cells.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${color}"/>`);
  }
  const arrows = entry.puzzle.arrows.map((arrow) => `<polyline points="${arrow.path.map(({ x, y }) => `${x},${y}`).join(' ')}" fill="none" stroke="#161b20" stroke-width=".075" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${arrow.path[0].x}" cy="${arrow.path[0].y}" r=".11" fill="#111"/><text x="${arrow.path.at(-1).x}" y="${arrow.path.at(-1).y}" font-size=".35" font-weight="700" fill="#111">›</text>`).join('');
  const devices = (entry.devices ?? []).map(({ at, kind }) => `<circle cx="${at.x}" cy="${at.y}" r=".23" fill="${kind === 'portal' ? '#2274a5' : kind === 'hole' ? '#10141a' : '#bd7a1a'}"/><text x="${at.x + .25}" y="${at.y - .16}" font-size=".35" fill="#20252a">${kind}</text>`).join('');
  const lines = [];
  for (let x = 0; x <= width; x += 1) lines.push(`<path d="M${x} 0V${height}"/>`);
  for (let y = 0; y <= height; y += 1) lines.push(`<path d="M0 ${y}H${width}"/>`);
  const cellMap = cells.join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width * size + 300}" height="${height * size + 110}" viewBox="0 0 ${width + 10} ${height + 3}"><style>text{font-family:system-ui,sans-serif}</style><text x="0" y="-.7" font-size=".5" font-weight="700">Level ${entry.number} ${escapeXml(entry.title)} · static dead-space diagnostic</text><svg x="0" y="0" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${cellMap}<g fill="none" stroke="#98a0a2" stroke-width=".018">${lines.join('')}</g>${arrows}${devices}</svg><g transform="translate(${width + .7} 1.1)" font-size=".38"><text y="0">Occupied route cells: ${metrics.occupiedCells}</text><text y=".75">Empty components: ${metrics.emptyComponentCount}</text><text y="1.5">Largest empty region: ${metrics.largestEmptyComponent}</text><text y="2.25">Potential gaps: ${metrics.recoverableGapRegionCount}</text><text y="3">Potential gap</text><rect y="3.2" width=".4" height=".3" fill="#e5ad43"/><text x=".55" y="3.5">manual review</text><text y="4.2">Exit-ray cell</text><rect y="4.4" width=".4" height=".3" fill="#79bbca"/><text x=".55" y="4.7">dynamic corridor</text><text y="5.4">Other negative space</text><rect y="5.6" width=".4" height=".3" fill="#c9d6df"/><text x=".55" y="5.9">separation</text><text y="6.6">Occupied routes</text><rect y="6.8" width=".4" height=".3" fill="#52616d"/><text x=".55" y="7.1">centerline cells</text><text y="7.8">Device cell</text><rect y="8" width=".4" height=".3" fill="#8e78ac"/><text x=".55" y="8.3">reservation only</text></g><text x="0" y="${height + 1.7}" font-size=".3" fill="#4d585e">Potential-gap color is heuristic; empty intersections and cells are not automatically defects. Collision and device-clearance checks remain authoritative.</text></svg>`;
}

function escapeXml(value) { return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'); }
