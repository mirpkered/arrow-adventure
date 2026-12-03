import { createServer } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';

const portalReportPath=process.argv[2],output=process.argv[3]??'docs/round16b-combined-placement.json';
if(!portalReportPath)throw new Error('Usage: node scripts/authoring/round16b-combined-device-placement.mjs <portal-placement-report.json> [output.json]');
const portalReport=JSON.parse(readFileSync(portalReportPath,'utf8'));
const selected=portalReport.results.map((entry)=>entry.selection).find(Boolean);
if(!selected)throw new Error('Portal placement report has no validated portal candidate');
const server=await createServer({configFile:'./vite.config.ts',server:{middlewareMode:true},optimizeDeps:{noDiscovery:true,include:[]},appType:'custom',logLevel:'silent'});
try{
 const [engine,geometry,quality]=await Promise.all([
  server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
  server.ssrLoadModule('/src/game/geometry.ts'),
  server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
 ]);
 const base=selected.level,puzzle=base.puzzle,portals=base.devices;
 const clearDevicePoint=(at,devices)=>Math.min(...devices.map((device)=>Math.hypot(device.at.x-at.x,device.at.y-at.y)),Infinity)>=1
  &&puzzle.arrows.every(({path})=>geometry.pointToPolylineDistance(at,path,0)>=0.65);
 const holes=[];
 for(let y=1;y<puzzle.height;y++)for(let x=1;x<puzzle.width;x++){
  const at={x,y};if(!clearDevicePoint(at,portals))continue;
  const level={...base,devices:[...portals,{id:'black-hole',kind:'hole',at}]};
  const absorbed=[];
  for(const arrow of puzzle.arrows){const move=engine.simulateLabMove(level,{remaining:[arrow.id]},arrow.id);if(move.kind==='absorbed'&&move.portals.length)absorbed.push(arrow.id);}
  if(absorbed.length)holes.push({at,absorbed});
 }
 let accepted;
 outer: for(const hole of holes){
  const fixed=[...portals,{id:'black-hole',kind:'hole',at:hole.at}];
  const countCandidates=[];
  for(let y=1;y<puzzle.height;y++)for(let x=1;x<puzzle.width;x++){
   const at={x,y};if(!clearDevicePoint(at,fixed))continue;
   for(const count of [5,8,10,12,15]){
    if(count>=puzzle.arrows.length)continue;
    const device={id:'count-probe',kind:'countdown',at,initialCount:count};
    const level={...base,devices:[...fixed,device]};const blocked=[];
    for(const arrow of puzzle.arrows){const move=engine.simulateLabMove(level,{remaining:[arrow.id]},arrow.id,0);if(move.kind==='blocked'&&move.blockedBy===device.id)blocked.push(arrow.id);}
    if(blocked.length)countCandidates.push({at,initialCount:count,blocked});
   }
  }
  const quadr=(at)=>`${Number(at.x>=puzzle.width/2)}:${Number(at.y>=puzzle.height/2)}`;
  const pairs=[];
  for(let i=0;i<countCandidates.length;i++)for(let j=i+1;j<countCandidates.length;j++){
   const a=countCandidates[i],b=countCandidates[j];
   const separation=Math.hypot(a.at.x-b.at.x,a.at.y-b.at.y);
   if(separation<Math.min(puzzle.width,puzzle.height)*0.3||quadr(a.at)===quadr(b.at))continue;
   if(a.initialCount===b.initialCount)continue;
   if(!a.blocked.some((id)=>!b.blocked.includes(id))||!b.blocked.some((id)=>!a.blocked.includes(id)))continue;
   pairs.push({a,b,score:Math.min(separation,16)+Number(quadr(a.at)!==quadr(b.at))*8+Math.abs(a.initialCount-b.initialCount)*.25});
  }
  pairs.sort((a,b)=>b.score-a.score);
  for(const {a,b} of pairs.slice(0,160)){
   const level={...base,devices:[...fixed,
    {id:'countdown-1',kind:'countdown',at:a.at,initialCount:a.initialCount},
    {id:'countdown-2',kind:'countdown',at:b.at,initialCount:b.initialCount},
   ]};
   try{
    engine.validateLab(level);
    const certificate=engine.certifyMonotonicMechanics(level);
    const witness=certificate.witness;
    const portalAbsorptions=witness.filter((entry)=>entry.outcome==='absorbed'&&entry.portals.length);
    if(!portalAbsorptions.length||!witness.some((entry)=>entry.portals.length))continue;
    const traces=['uppermost','leftmost','seeded-random','unlock-most','region-change'].map((policy,index)=>quality.sampleRemovalTrace(level,policy,163960+index));
    accepted={level,certificate,portalAbsorptions:portalAbsorptions.map((entry)=>entry.arrowId),blockedByCountdown:{[level.devices.at(-2).id]:a.blocked,[level.devices.at(-1).id]:b.blocked},traces};
    break outer;
   }catch{/* preserve fail-closed authoring search */}
  }
 }
 const result={schema:'round16b-combined-device-placement-v1',source:portalReportPath,sourceSeed:selected.level.puzzle.number,portalCandidates:selected.demonstrated,holeCandidates:holes,accepted:accepted??null};
 writeFileSync(output,`${JSON.stringify(result,null,2)}\n`);
 console.log(JSON.stringify({accepted:!!accepted,board:[puzzle.width,puzzle.height],arrows:puzzle.arrows.length,devices:accepted?.level.devices,portalAbsorptions:accepted?.portalAbsorptions,countdownBlockedRoutes:accepted?.blockedByCountdown,initialLegalMoves:accepted?.certificate.initialLegalMoves,method:accepted?.certificate.method,holeCandidates:holes.length},null,2));
}finally{await server.close();}
