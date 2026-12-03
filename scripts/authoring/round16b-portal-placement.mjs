import { createServer } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';

const input = process.argv[2];
const output = process.argv[3] ?? 'docs/round16b-portal-placement.json';
if (!input) throw new Error('Usage: node scripts/authoring/round16b-portal-placement.mjs <candidate-report.json> [output.json]');
const report = JSON.parse(readFileSync(input, 'utf8'));
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [engine, geometry, rules] = await Promise.all([
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/geometry.ts'),
    server.ssrLoadModule('/src/game/rules.ts'),
  ]);
  const results = [];
  for (const record of report.records.filter((item) => item.puzzle)) {
    const puzzle = { ...record.puzzle, grid: { spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true } };
    const base = { id: `design-portal-candidate-${record.seed}`, title: `Portal candidate ${record.seed}`, group: 'Portal Weave', purpose: 'Device-first portal placement experiment.', puzzle, devices: [] };
    const points = [];
    for (let y = 1; y < puzzle.height; y++) for (let x = 1; x < puzzle.width; x++) {
      const at = { x, y };
      if (puzzle.arrows.some(({ path }) => geometry.pointToPolylineDistance(at, path, 0) < 0.65)) continue;
      points.push(at);
    }
    const accessible = new Map(points.map((at) => [`${at.x},${at.y}`, []]));
    for (const arrow of puzzle.arrows) {
      const head = arrow.path[0], direction = rules.exitDirection(arrow);
      for (const at of points) {
        const dx = at.x - head.x, dy = at.y - head.y;
        const t = dx * direction.x + dy * direction.y;
        const cross = dx * direction.y - dy * direction.x;
        if (t > 0 && Math.abs(cross) < 1e-8) accessible.get(`${at.x},${at.y}`).push({ arrowId: arrow.id, direction });
      }
    }
    const eligible = points.filter((at) => accessible.get(`${at.x},${at.y}`).length);
    const pairs = [];
    for (let i = 0; i < eligible.length; i++) for (let j = i + 1; j < eligible.length; j++) {
      const a = eligible[i], b = eligible[j], distance = Math.hypot(a.x-b.x,a.y-b.y);
      if (distance < Math.min(5, Math.min(puzzle.width,puzzle.height)/2)) continue;
      const aa = accessible.get(`${a.x},${a.y}`), bb = accessible.get(`${b.x},${b.y}`);
      const ids = new Set([...aa,...bb].map(({arrowId})=>arrowId));
      if (ids.size < 2) continue;
      const region = (at) => `${Number(at.x >= puzzle.width/2)}:${Number(at.y >= puzzle.height/2)}`;
      const dirs = new Set([...aa,...bb].map(({direction})=>`${Math.sign(direction.x)},${Math.sign(direction.y)}`));
      const score = Math.min(distance,12) + Number(region(a)!==region(b))*5 + dirs.size*2 + Math.min(aa.length+bb.length,5);
      pairs.push({ a,b,score,expected: { a: aa, b: bb } });
    }
    pairs.sort((a,b)=>b.score-a.score);
    let selected;
    const pairLimit = process.env.ROUND16B_EXHAUSTIVE_PORTAL_PAIRS === 'true' ? pairs.length : 180;
    for (const pair of pairs.slice(0,pairLimit)) {
      const level = { ...base, devices: [
        { id: 'portal-p', kind: 'portal', at: pair.a, partner: 'portal-q' },
        { id: 'portal-q', kind: 'portal', at: pair.b, partner: 'portal-p' },
      ] };
      try {
        engine.validateLab(level);
        const demonstrated=[];
        for (const arrow of puzzle.arrows) {
          const move=engine.simulateLabMove(level,{remaining:[arrow.id]},arrow.id);
          if(move.kind!=='blocked'&&move.portals.length)demonstrated.push({arrowId:arrow.id,entry:move.portals[0],direction:`${Math.sign(rules.exitDirection(arrow).x)},${Math.sign(rules.exitDirection(arrow).y)}`,outcome:move.kind});
        }
        if (new Set(demonstrated.map((item)=>item.arrowId)).size<2 || new Set(demonstrated.map((item)=>item.direction)).size<2) continue;
        if (process.env.ROUND16B_BOTH_PORTAL_ENTRIES !== 'false' && new Set(demonstrated.map((item)=>item.entry)).size<2) continue;
        const certificate = puzzle.arrows.length > 16 ? engine.certifyMonotonicMechanics(level) : engine.assertLabSolvable(level);
        const witnessPortalIds = new Set(certificate.witness?.filter((item)=>item.portals?.length).map((item)=>item.arrowId) ?? certificate.portalWitnesses?.map((item)=>item.arrowId) ?? []);
        if(witnessPortalIds.size<2)continue;
        selected={level,certificate,demonstrated,pairScore:pair.score};break;
      }catch{/* candidate not a safe complete portal puzzle */}
    }
    results.push({seed:record.seed,clearEndpointCount:points.length,eligibleEndpointCount:eligible.length,examinedPairs:Math.min(pairs.length,180),selection:selected??null});
  }
  writeFileSync(output,`${JSON.stringify({schema:'round16b-portal-placement-v1',input,results},null,2)}\n`);
  console.log(JSON.stringify(results.map(({seed,clearEndpointCount,eligibleEndpointCount,examinedPairs,selection})=>({seed,clearEndpointCount,eligibleEndpointCount,examinedPairs,accepted:!!selection,devices:selection?.level.devices,demonstrated:selection?.demonstrated,witnessPortals:selection?.certificate.witness?.filter((item)=>item.portals?.length),method:selection?.certificate.method})),null,2));
} finally { await server.close(); }
