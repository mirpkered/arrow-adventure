import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';

const targetNumbers = (process.argv[2] ?? '15,17,20').split(',').map(Number);
const outputPath = process.argv[3] ?? 'docs/round16a-route-scale-probe.json';
const styles = [
  { name: 'round16-uniform', maxRouteMultiplier: 1.35, scaleBias: 0 },
  { name: 'variable-a', maxRouteMultiplier: 2.2, scaleBias: 0.08 },
  { name: 'variable-b', maxRouteMultiplier: 2.8, scaleBias: 0.2 },
  { name: 'variable-c', maxRouteMultiplier: 3.2, scaleBias: 0.35 },
];
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [catalog, forest] = await Promise.all([server.ssrLoadModule('/src/game/catalog.ts'), server.ssrLoadModule('/src/game/authoring/gridForest.ts')]);
  const results = [];
  for (const number of targetNumbers) {
    const entry = catalog.getCuratedLevel(number);
    if (!entry) throw new Error(`No campaign level ${number}`);
    const reserve = (entry.devices ?? []).reduce((sum, device) => sum + Number(device.kind === 'portal' && !sum), 0) + (entry.devices?.filter((device) => device.kind !== 'portal').length ?? 0);
    const routeCount = entry.puzzle.arrows.length + reserve;
    for (const style of styles) for (let attempt = 0; attempt < 6; attempt += 1) {
      const seed = 161600 + number * 100 + styles.indexOf(style) * 17 + attempt;
      try {
        const level = forest.generateGridForest(entry.puzzle.width, entry.puzzle.height, routeCount, seed, style);
        const lengths = level.arrows.map(({ path }) => path.slice(1).reduce((total, point, index) => total + Math.hypot(point.x - path[index].x, point.y - path[index].y), 0));
        results.push({ level: number, style: style.name, seed, grid: [level.width, level.height], draftRouteCount: routeCount,
          pathLengthBands: { veryShort: lengths.filter((n) => n <= 2).length, short: lengths.filter((n) => n > 2 && n <= 4).length, medium: lengths.filter((n) => n > 4 && n <= 14).length, long: lengths.filter((n) => n > 14).length },
          routeLengthStats: { min: +Math.min(...lengths).toFixed(3), median: +lengths.sort((a, b) => a - b)[Math.floor(lengths.length / 2)].toFixed(3), max: +Math.max(...lengths).toFixed(3) },
          routeLengths: lengths.map((n) => +n.toFixed(3)).sort((a, b) => a - b) });
      } catch (error) { results.push({ level: number, style: style.name, seed, rejected: error.message }); }
    }
    process.stderr.write(`probed level ${number} ${entry.puzzle.width}x${entry.puzzle.height} with ${styles.length * 6} route forests\n`);
  }
  writeFileSync(outputPath, `${JSON.stringify({ generator: 'gridForest-v2-scale-options', candidateCount: results.length, candidates: results }, null, 2)}\n`);
  process.stdout.write(`Wrote ${outputPath} (${results.length} deterministic forest candidates)\n`);
} finally { await server.close(); }
