import { createServer } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';

const input = process.argv[2] ?? 'docs/round16b-branching-20-candidates.json';
const output = process.argv[3] ?? 'docs/round16b-combined-placement.json';
const record = JSON.parse(readFileSync(input, 'utf8')).records.find((entry) => entry.puzzle);
if (!record) throw new Error(`No generated puzzle found in ${input}`);
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [engine, types, geometry, quality] = await Promise.all([
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
    server.ssrLoadModule('/src/game/geometry.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
  ]);
  const puzzle = { ...record.puzzle, grid: { spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true } };
  const portalPair = [
    { id: 'portal-p', kind: 'portal', at: { x: 8, y: 1 }, partner: 'portal-q' },
    { id: 'portal-q', kind: 'portal', at: { x: 2, y: 11 }, partner: 'portal-p' },
  ];
  const base = { id: 'design-ultimate-knot-001', title: 'The Ultimate Knot', group: 'Combined Knot', purpose: 'Several independently wound routes connect the portal, countdowns, and black hole across different regions.', puzzle, devices: portalPair };
  const holePoints = [];
  for (let y = 1; y < puzzle.height; y++) for (let x = 1; x < puzzle.width; x++) {
    const at = { x, y };
    if (portalPair.some((device) => Math.hypot(at.x-device.at.x,at.y-device.at.y)<1)) continue;
    if (puzzle.arrows.some(({path})=>geometry.pointToPolylineDistance(at,path,0)<0.65)) continue;
    const level = { ...base, devices: [...portalPair,{id:'black-hole',kind:'hole',at}] };
    const portalAbsorptions = [];
    for (const arrow of puzzle.arrows) {
      const move=engine.simulateLabMove(level,{remaining:[arrow.id]},arrow.id);
      if(move.kind==='absorbed'&&move.portals.length)portalAbsorptions.push(arrow.id);
    }
    if(portalAbsorptions.length)holePoints.push({at,portalAbsorptions});
  }
  const countdownPoints = [{at:{x:10,y:2},initialCount:4},{at:{x:4,y:10},initialCount:9}];
  const accepted=[];
  for(const hole of holePoints) for(const swap of [false,true]) {
    const counts=swap?[...countdownPoints].reverse():countdownPoints;
    const level={...base,devices:[...portalPair,{id:'black-hole',kind:'hole',at:hole.at},...counts.map((item,index)=>({id:`countdown-${index+1}`,kind:'countdown',at:item.at,initialCount:item.initialCount}))]};
    try{
      engine.validateLab(level);
      const certificate=engine.certifyMonotonicMechanics(level);
      const witness=certificate.witness;
      const portalWitnesses=witness.filter((entry)=>entry.portals.length);
      const absorbed=witness.filter((entry)=>entry.outcome==='absorbed');
      const portalAbsorption=absorbed.filter((entry)=>entry.portals.length);
      if(!portalWitnesses.length||!absorbed.length||!portalAbsorption.length)continue;
      const traces=['uppermost','leftmost','seeded-random','unlock-most','region-change'].map((policy,index)=>quality.sampleRemovalTrace(level,policy,162000+index));
      accepted.push({level,certificate,portalAbsorptionIds:portalAbsorption.map((entry)=>entry.arrowId),traces});
    }catch{/* Keep searching safe deterministic device layouts. */}
    if(accepted.length)break;
  }
  const result={schema:'round16b-combined-placement-v1',seed:record.seed,holeCandidates:holePoints,accepted:accepted[0]??null};
  writeFileSync(output,`${JSON.stringify(result,null,2)}\n`);
  console.log(JSON.stringify({seed:record.seed,holeCandidateCount:holePoints.length,holeCandidates:holePoints,accepted:!!result.accepted,devices:result.accepted?.level.devices,portalWitnesses:result.accepted?.certificate.witness.filter((entry)=>entry.portals.length),absorbed:result.accepted?.certificate.witness.filter((entry)=>entry.outcome==='absorbed'),method:result.accepted?.certificate.method},null,2));
}finally{await server.close();}
