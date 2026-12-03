import { createServer } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';

const input = process.argv[2];
const seed = Number(process.argv[3] ?? 1);
const output = process.argv[4] ?? 'docs/round16b-countdown-placement.json';
if (!input) throw new Error('Usage: node scripts/authoring/round16b-countdown-placement.mjs <candidate-report.json> [seed] [output.json]');

const report = JSON.parse(readFileSync(input, 'utf8'));
const candidates = report.records.filter((record) => record.puzzle && record.puzzle.arrows.length >= 3);
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [engine, types, geometry] = await Promise.all([
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
    server.ssrLoadModule('/src/game/geometry.ts'),
  ]);
  const results = [];
  for (const record of candidates) {
    const grid = { spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true };
    const puzzle = { ...record.puzzle, grid };
    const base = { id: `design-countdown-candidate-${record.seed}`, title: `Countdown candidate ${record.seed}`, group: 'Countdown Weave', purpose: 'Device-first placement experiment.', puzzle, devices: [] };
    const clear = (at) => puzzle.arrows.every(({ path }) => geometry.pointToPolylineDistance(at, path, 0) >= 0.65);
    const candidatesAt = [];
    for (let y = 0; y <= puzzle.height; y++) for (let x = 0; x <= puzzle.width; x++) {
      if (x === 0 || y === 0 || x === puzzle.width || y === puzzle.height) continue;
      const at = { x, y };
      if (!clear(at)) continue;
      for (const arrow of puzzle.arrows) {
        const device = { id: 'countdown-probe', kind: 'countdown', at, initialCount: Math.min(4, puzzle.arrows.length - 1) };
        const probe = { ...base, devices: [device] };
        let move;
        try { move = engine.simulateLabMove(probe, { remaining: [arrow.id] }, arrow.id, 0); } catch { continue; }
        if (move.kind === 'blocked' && move.blockedBy === device.id) candidatesAt.push({ at, arrowId: arrow.id });
      }
    }
    const distinct = new Map();
    for (const entry of candidatesAt) {
      const key = `${entry.at.x},${entry.at.y}`;
      if (!distinct.has(key)) distinct.set(key, []);
      distinct.get(key).push(entry.arrowId);
    }
    const points = [...distinct.entries()].map(([key, arrows]) => {
      const [x, y] = key.split(',').map(Number); return { at: { x, y }, arrows: [...new Set(arrows)].sort() };
    });
    const placementPairs = [];
    for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
      const first = points[i], second = points[j];
      const separation = Math.hypot(first.at.x - second.at.x, first.at.y - second.at.y);
      if (separation < Math.max(5, Math.min(puzzle.width, puzzle.height) * 0.38)) continue;
      if (!first.arrows.some((id) => !second.arrows.includes(id)) || !second.arrows.some((id) => !first.arrows.includes(id))) continue;
      const margin = (at) => Math.min(at.x, puzzle.width - at.x, at.y, puzzle.height - at.y);
      const quadrant = (at) => `${Number(at.x >= puzzle.width / 2)}:${Number(at.y >= puzzle.height / 2)}`;
      if (quadrant(first.at) === quadrant(second.at)) continue;
      const score = Math.min(margin(first.at), margin(second.at)) * 4
        + Number(quadrant(first.at) !== quadrant(second.at)) * 8
        + Math.min(10, separation) * 0.2
        - Number(first.at.x === second.at.x || first.at.y === second.at.y) * 3;
      placementPairs.push({ first, second, score });
    }
    placementPairs.sort((a, b) => b.score - a.score);
    let accepted;
    for (const { first, second } of placementPairs) {
      for (const [a, b] of [[first, second], [second, first]]) {
        const countA = Math.min(4, puzzle.arrows.length - 1), countB = Math.min(9, puzzle.arrows.length - 1);
        const level = { ...base, devices: [
          { id: 'countdown-upper', kind: 'countdown', at: a.at, initialCount: countA },
          { id: 'countdown-lower', kind: 'countdown', at: b.at, initialCount: countB },
        ] };
        try {
          engine.validateLab(level);
          const certificate = puzzle.arrows.length > 16
            ? engine.certifyMonotonicMechanics(level)
            : engine.assertLabSolvable(level);
          accepted = { level, certificate, obstructionSets: { [level.devices[0].id]: a.arrows, [level.devices[1].id]: b.arrows } };
          break;
        } catch { /* This pair is a rejected authoring placement. */ }
      }
      if (accepted) break;
    }
    results.push({ seed: record.seed, candidateCount: points.length, placement: accepted ?? null });
  }
  writeFileSync(output, `${JSON.stringify({ schema: 'round16b-countdown-placement-v1', input, seed, results }, null, 2)}\n`);
  console.log(JSON.stringify(results.map(({ seed, candidateCount, placement }) => ({ seed, candidateCount, accepted: !!placement, devicePositions: placement?.level.devices.map(({ id, at, initialCount }) => ({ id, at, initialCount })), obstructionSets: placement?.obstructionSets, method: placement?.certificate?.method, initialLegalMoves: placement?.certificate?.initialLegalMoves })), null, 2));
} finally { await server.close(); }
