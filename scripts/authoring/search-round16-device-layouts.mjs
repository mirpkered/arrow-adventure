import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const requested = new Set(process.argv.slice(2).map(Number));
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [{ pointToPolylineDistance }, rules, engine] = await Promise.all([
    server.ssrLoadModule('/src/game/geometry.ts'),
    server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
  ]);
  const catalog = JSON.parse(readFileSync('src/game/adventure-catalog.json', 'utf8'));
  for (const number of requested) {
    const entry = catalog.levels.find(({ number: candidate }) => candidate === number);
    if (!entry) throw new Error(`No Level ${number}`);
    const puzzle = entry.puzzle;
    const baseDevices = entry.devices.filter(({ kind }) => kind !== 'portal' && kind !== 'hole');
    const free = [];
    for (let y = 0; y <= puzzle.height; y += 1) for (let x = 0; x <= puzzle.width; x += 1) {
      const point = { x, y };
      if (puzzle.arrows.every(({ path }) => pointToPolylineDistance(point, path, 0) >= .65)) free.push(point);
    }
    const raySlots = new Map();
    for (const arrow of puzzle.arrows) {
      const head = arrow.path.at(-1), direction = rules.exitDirection(arrow);
      for (let t = 1; t <= Math.hypot(puzzle.width, puzzle.height); t += 1) {
        const point = { x: head.x + direction.x * t, y: head.y + direction.y * t };
        if (point.x < 0 || point.y < 0 || point.x > puzzle.width || point.y > puzzle.height) break;
        const key = `${point.x},${point.y}`;
        if (!free.some((slot) => `${slot.x},${slot.y}` === key)) continue;
        const values = raySlots.get(key) ?? [];
        values.push({ arrowId: arrow.id, direction: `${Math.sign(direction.x)},${Math.sign(direction.y)}` });
        raySlots.set(key, values);
      }
    }
    const candidates = [...raySlots.keys()].map((key) => ({ key, point: key.split(',').map(Number).reduce((p, value, index) => ({ ...p, [index ? 'y' : 'x']: value }), {}), routes: raySlots.get(key) }));
    const qualifying = [];
    for (let i = 0; i < candidates.length; i += 1) for (let j = i + 1; j < candidates.length; j += 1) {
      const left = candidates[i], right = candidates[j];
      if (Math.hypot(left.point.x - right.point.x, left.point.y - right.point.y) < 1) continue;
      const devices = [...baseDevices, { id: 'P', kind: 'portal', at: left.point, partner: 'Q' }, { id: 'Q', kind: 'portal', at: right.point, partner: 'P' }];
      const level = { id: entry.id, title: entry.title, group: 'Portals', purpose: 'portal layout search', puzzle, devices };
      try { engine.validateLab(level); } catch { continue; }
      const interactions = [];
      for (const arrow of puzzle.arrows) {
        try {
          const move = engine.simulateLabMove(level, { remaining: [arrow.id] }, arrow.id);
          if (move.kind !== 'blocked' && move.portals.length) interactions.push({ arrowId: arrow.id, entry: move.portals[0], direction: `${Math.sign(rules.exitDirection(arrow).x)},${Math.sign(rules.exitDirection(arrow).y)}`, outcome: move.kind });
        } catch { /* self-contacting candidate routes are not accepted */ }
      }
      const ids = new Set(interactions.map(({ arrowId }) => arrowId));
      const endpoints = new Set(interactions.map(({ entry: endpoint }) => endpoint));
      const directions = new Set(interactions.map(({ direction }) => direction));
      const diagonal = [...directions].some((direction) => direction.split(',').every((value) => value !== '0'));
      qualifying.push({ devices, interactions, distinctArrows: ids.size, endpointCount: endpoints.size, directions: [...directions], diagonal, absorptions: interactions.filter(({ outcome }) => outcome === 'absorbed').map(({ arrowId }) => arrowId) });
    }
    qualifying.sort((a, b) => b.distinctArrows - a.distinctArrows || b.endpointCount - a.endpointCount || Number(b.diagonal) - Number(a.diagonal));
    process.stdout.write(JSON.stringify({ level: number, grid: [puzzle.width, puzzle.height], freePointCount: free.length, candidatePortalSlots: candidates.length, best: qualifying.slice(0, 12) }, null, 2) + '\n');
  }
} finally { await server.close(); }
