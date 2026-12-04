import { createServer } from 'vite';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const out='docs/round17c-candidates/current-device-audit';
mkdirSync(out,{recursive:true});
const catalogData=JSON.parse(readFileSync('src/game/adventure-catalog.json','utf8'));
const server=await createServer({configFile:'./vite.config.ts',server:{middlewareMode:true},optimizeDeps:{noDiscovery:true,include:[]},appType:'custom',logLevel:'silent'});
try{
 const [engine,geometry,catalog,quality]=await Promise.all([
  server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
  server.ssrLoadModule('/src/game/geometry.ts'),
  server.ssrLoadModule('/src/game/catalog.ts'),
  server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts'),
 ]);
 const report=[];
 const targetLevels=(process.env.ROUND17C_DEVICE_LEVELS??'18,19,20').split(',').map(Number).filter((x)=>[18,19,20].includes(x));
 const certificateLimit=Number(process.env.ROUND17C_DEVICE_PROOF_LIMIT??30);
 for(const number of targetLevels){
  const original=catalogData.levels.find((x)=>x.number===number);
  const base=asLab(original);
  engine.validateLab(base);
  const baselineProof=engine.certifyMonotonicMechanics(base,original.mechanicWitness);
  const baselineReplay=replay(base,baselineProof.witness.map(({arrowId})=>arrowId),engine);
  const baselineEvidence=mechanicEvidence(base,baselineProof,engine,geometry);
  const baseMetrics=quality.analyzeSpaceFirstComposition(original.puzzle,original.devices??[]);
  const points=clearIntersections(original.puzzle,original.devices??[],geometry);
  const rays=exitRaySites(original.puzzle,points);
  const pools={};
  const portals=(original.devices??[]).filter((d)=>d.kind==='portal');
  for(const device of original.devices??[]){
   if(device.kind==='countdown')pools[device.id]=poolForSingleDevice(base,device,rays,engine,'blocked');
   if(device.kind==='hole')pools[device.id]=poolForSingleDevice(base,device,rays,engine,'absorbed');
  }
  let portalPairs=[];
  if(portals.length===2){
   portalPairs=makePortalPairs(base,portals,rays,engine,number);
   const holes=(original.devices??[]).filter((d)=>d.kind==='hole');
   pools[portals[0].id]=holes.length?makePortalHoleBundles(base,portalPairs,holes[0],points,engine):portalPairs;
  }
  const combinations=sampleCombinations(original,pools,portalPairs,number,2800);
  const search={clearIntersections:points.length,exitRayIntersections:rays.length,rolePoolSizes:Object.fromEntries(Object.entries(pools).map(([id,p])=>[id,p.length])),portalPairs:portalPairs.length,combinationSamples:combinations.length,distributionEligible:combinations.filter((x)=>x.distributed).length,completeCertificatesTried:0,mechanicRejected:0,catalogRejected:0,mechanicFailureSamples:[],validationFailureSamples:[],certificateFailureSamples:[]};
  let accepted;
  for(const combo of combinations.filter((x)=>x.distributed).slice(0,certificateLimit)){
   const candidate={...base,devices:combo.devices};
   try{engine.validateLab(candidate)}catch(error){if(search.validationFailureSamples.length<8)search.validationFailureSamples.push(String(error));continue}
   search.completeCertificatesTried++;
   let proof;try{proof=engine.certifyMonotonicMechanics(candidate)}catch(error){if(search.certificateFailureSamples.length<8)search.certificateFailureSamples.push(String(error));continue}
   if(!proof.completeGuarantee||proof.witness.length!==candidate.puzzle.arrows.length)continue;
   const evidence=mechanicEvidence(candidate,proof,engine,geometry);
   if(!evidence.valid){search.mechanicRejected++;if(search.mechanicFailureSamples.length<8)search.mechanicFailureSamples.push({devices:combo.devices,evidence});continue}
   const witness=proof.witness.map(({arrowId})=>arrowId);
   const replayEvidence=replay(candidate,witness,engine);
   const entryIndex=catalogData.levels.findIndex((x)=>x.number===number);
   const catalogEntry={...original,contentVersion:original.contentVersion+1,devices:combo.devices,mechanicWitness:witness,
    designNote:`Round 17C bounded device-relocation alternative. Every arrow route is frozen from the source campaign definition; only devices and the monotonic witness change.`};
   const proposed=catalogData.levels.map((x,i)=>i===entryIndex?catalogEntry:x);
   try{catalog.validateCuratedLevels(proposed)}catch{search.catalogRejected++;continue}
   const fingerprint=createHash('sha256').update(catalog.catalogContentSignature(catalogEntry)).digest('hex');
   accepted={catalogEntry,candidate,proof,evidence,replayEvidence,fingerprint,score:combo.score,spread:spread(combo.devices,original.puzzle.width,original.puzzle.height)};
   break;
  }
  const record={level:number,id:original.id,title:original.title,grid:[original.puzzle.width,original.puzzle.height],arrowCount:original.puzzle.arrows.length,
   routeFingerprint:createHash('sha256').update(JSON.stringify(original.puzzle)).digest('hex'),routesChanged:false,
   currentContentVersion:original.contentVersion,currentFingerprint:createHash('sha256').update(catalog.catalogContentSignature(original)).digest('hex'),
   currentDevices:original.devices,currentDeviceSpread:spread(original.devices??[],original.puzzle.width,original.puzzle.height),
   currentProof:{method:'complete-monotonic-mechanics-certificate',completeGuarantee:baselineProof.completeGuarantee,witnessLength:baselineProof.witness.length,initialLegalMoves:baselineProof.initialLegalMoves,mechanicEvidence:baselineEvidence,replay:baselineReplay},
   baselineGeometry:baseMetrics,candidateSearch:search,
   eligibleDeviceSites:Object.fromEntries(Object.entries(pools).map(([id,pool])=>[id,pool.map((option)=>({at:option.at??option.devices?.map((d)=>d.at),users:option.users,routes:option.routes,zone:option.zone,zones:option.zones,distance:option.distance}))])),
   candidate:accepted?{devices:accepted.catalogEntry.devices,contentVersion:accepted.catalogEntry.contentVersion,fingerprint:accepted.fingerprint,routeFingerprint:createHash('sha256').update(JSON.stringify(accepted.catalogEntry.puzzle)).digest('hex'),deviceSpread:accepted.spread,proof:{method:'complete-monotonic-mechanics-certificate',completeGuarantee:accepted.proof.completeGuarantee,witnessLength:accepted.proof.witness.length,initialLegalMoves:accepted.proof.initialLegalMoves,witness:accepted.proof.witness,assumptions:accepted.proof.assumptions},mechanicEvidence:accepted.evidence,replay:accepted.replayEvidence,geometry:quality.analyzeSpaceFirstComposition(accepted.catalogEntry.puzzle,accepted.catalogEntry.devices),catalogGate:'PASS: validateCuratedLevels on full in-memory campaign copy',score:accepted.score}:null,
   disposition:accepted?'distributed device relocation passes complete proof, interaction checks, replay, and catalog gate; routes unchanged':'no sufficiently distributed candidate passed the bounded complete-proof and catalog gates; keep existing devices',
  };
  writeFileSync(`${out}/level-${number}.json`,`${JSON.stringify(record,null,2)}\n`);
  report.push({level:number,grid:record.grid,arrows:record.arrowCount,currentSpread:record.currentDeviceSpread,rolePoolSizes:search.rolePoolSizes,portalPairCount:search.portalPairs,combinationSamples:search.combinationSamples,distributionEligible:search.distributionEligible,proofsTried:search.completeCertificatesTried,mechanicRejected:search.mechanicRejected,mechanicFailureSamples:search.mechanicFailureSamples,catalogRejected:search.catalogRejected,accepted:Boolean(accepted),candidateDevices:accepted?.catalogEntry.devices,fingerprint:accepted?.fingerprint,disposition:record.disposition});
  console.log(JSON.stringify(report.at(-1)));
 }
 writeFileSync(`${out}/summary.json`,`${JSON.stringify({schema:'round17c-current-geometry-device-relocation-v1',routeChanges:0,levels:report},null,2)}\n`);
}finally{await server.close()}

function asLab(entry){return{id:entry.id,title:entry.title,group:`campaign level ${entry.number}`,purpose:entry.mechanicIntroduction??entry.designNote,puzzle:entry.puzzle,devices:entry.devices??[]}}
function clearIntersections(puzzle,devices,geometry){const result=[];for(let y=1;y<puzzle.height;y++)for(let x=1;x<puzzle.width;x++){const at={x,y};if(puzzle.arrows.some(({path})=>geometry.pointToPolylineDistance(at,path,0)<.65))continue;if(devices.some((d)=>Math.hypot(d.at.x-x,d.at.y-y)<.75))continue;result.push(at)}return result}
function exitRaySites(puzzle,clearPoints){const byKey=new Map(clearPoints.map((at)=>[key(at),{at,arrows:[]} ]));for(const arrow of puzzle.arrows){const head=arrow.path.at(-1),prior=arrow.path.at(-2),dx=Math.sign(head.x-prior.x),dy=Math.sign(head.y-prior.y);for(let t=1;t<=Math.max(puzzle.width,puzzle.height)*2;t++){const at={x:head.x+dx*t,y:head.y+dy*t};if(at.x<1||at.y<1||at.x>=puzzle.width||at.y>=puzzle.height)break;const item=byKey.get(key(at));if(item)item.arrows.push({id:arrow.id,direction:`${dx},${dy}`})}}return[...byKey.values()].filter(({arrows})=>arrows.length)}
function poolForSingleDevice(base,template,raySites,engine,outcome){const pool=[];for(const {at,arrows}of raySites){const device={...template,at};const probe={...base,devices:[device]};const users=[];for(const candidate of arrows){const move=engine.simulateLabMove(probe,{remaining:[candidate.id]},candidate.id,0);if(outcome==='blocked'&&move.kind==='blocked'&&move.blockedBy===template.id||outcome==='absorbed'&&move.kind==='absorbed')users.push(candidate.id)}if(users.length)pool.push({at,users:[...new Set(users)],zone:`${Number(at.x>=base.puzzle.width/2)}:${Number(at.y>=base.puzzle.height/2)}`})}return pool.sort((a,b)=>b.users.length-a.users.length||key(a.at).localeCompare(key(b.at)))}
function makePortalPairs(base,templates,raySites,engine,number){const sites=raySites.slice().sort((a,b)=>b.arrows.length-a.arrows.length||key(a.at).localeCompare(key(b.at))).slice(0,90);const results=[];for(let i=0;i<sites.length;i++)for(let j=i+1;j<sites.length;j++){const a=sites[i],b=sites[j],distance=Math.hypot(a.at.x-b.at.x,a.at.y-b.at.y);if(distance<Math.min(base.puzzle.width,base.puzzle.height)*.42)continue;const qa=`${Number(a.at.x>=base.puzzle.width/2)}:${Number(a.at.y>=base.puzzle.height/2)}`,qb=`${Number(b.at.x>=base.puzzle.width/2)}:${Number(b.at.y>=base.puzzle.height/2)}`;if(qa===qb)continue;const devices=[{...templates[0],at:a.at},{...templates[1],at:b.at}],probe={...base,devices};const users=[];let invalid=false;for(const arrow of base.puzzle.arrows){let move;try{move=engine.simulateLabMove(probe,{remaining:[arrow.id]},arrow.id,0)}catch{invalid=true;break}if(move.blockedBy?.startsWith('portal-loop:')){invalid=true;break}if(move.kind!=='blocked'&&move.portals.length)users.push({id:arrow.id,entry:move.portals[0],direction:direction(arrow),outcome:move.kind})}if(invalid||new Set(users.map((u)=>u.id)).size<2||new Set(users.map((u)=>u.entry)).size<2||new Set(users.map((u)=>u.direction)).size<2)continue;results.push({devices,users,zones:[qa,qb],distance,score:distance*.5+users.length*2})}return results.sort((a,b)=>b.score-a.score||JSON.stringify(a.devices).localeCompare(JSON.stringify(b.devices))).slice(0,120)}
function makePortalHoleBundles(base,pairs,holeTemplate,clearPoints,engine){const clear=new Set(clearPoints.map(key)),bundles=new Map();for(const pair of pairs){for(const user of pair.users){const endpoint=pair.devices.find((d)=>d.id===user.entry),partner=pair.devices.find((d)=>d.id===endpoint?.partner);if(!partner)continue;const[dx,dy]=user.direction.split(',').map(Number);for(let step=1;step<=Math.max(base.puzzle.width,base.puzzle.height);step++){const at={x:partner.at.x+dx*step,y:partner.at.y+dy*step};if(at.x<1||at.y<1||at.x>=base.puzzle.width||at.y>=base.puzzle.height)break;if(!clear.has(key(at)))continue;if(pair.devices.some((d)=>Math.hypot(d.at.x-at.x,d.at.y-at.y)<1.2))continue;const devices=[...pair.devices,{...holeTemplate,at}],probe={...base,devices};const move=engine.simulateLabMove(probe,{remaining:[user.id]},user.id,0);if(move.kind!=='absorbed'||!move.portals.length)continue;const signature=devices.map((d)=>`${d.id}@${d.at.x},${d.at.y}`).sort().join('|');bundles.set(signature,{devices,users:pair.users,portalAbsorption:{arrowId:user.id,entry:user.entry,direction:user.direction,holeId:holeTemplate.id,at},zones:pair.zones,distance:pair.distance,score:pair.score+10+step})}}}return[...bundles.values()].sort((a,b)=>b.score-a.score||signature(a.devices).localeCompare(signature(b.devices))).slice(0,160)}
function sampleCombinations(entry,pools,portalPairs,level,limit){const templates=entry.devices??[],portalTemplates=templates.filter((d)=>d.kind==='portal'),holeTemplates=templates.filter((d)=>d.kind==='hole');const hasBundle=portalTemplates.length===2&&holeTemplates.length>0;const bundleValues=hasBundle?(pools[portalTemplates[0].id]??[]):portalPairs;const roles=portalTemplates.length?[{type:hasBundle?'bundle':'pair',values:bundleValues},...templates.filter((d)=>d.kind!=='portal'&&(!hasBundle||d.kind!=='hole')).map((d)=>({type:'single',template:d,values:pools[d.id]??[]}))]:templates.map((d)=>({type:'single',template:d,values:pools[d.id]??[]}));if(roles.some((r)=>!r.values.length))return[];const rand=prng(0x17caa17+level),combinations=new Map();for(let trial=0;trial<limit*8&&combinations.size<limit;trial++){const devices=[],selected=[],used=new Set();let valid=true,score=0;for(const role of roles){const option=role.values[Math.floor(rand()*role.values.length)];selected.push(option);if(role.type==='pair'||role.type==='bundle'){for(const device of option.devices){const k=key(device.at);if(used.has(k)){valid=false;break}used.add(k);devices.push(device)}score+=option.score}else{const device={...role.template,at:option.at};const k=key(device.at);if(used.has(k)){valid=false;break}used.add(k);devices.push(device);score+=option.users.length*2}}if(!valid||devices.length!==templates.length)continue;const s=spread(devices,entry.puzzle.width,entry.puzzle.height);const minZones=3;if(s.distinctQuadrants<minZones||s.minimumPairDistance<1.2||s.allCollinear||s.maximumPairDistance<Math.min(entry.puzzle.width,entry.puzzle.height)*.58)continue;score+=s.distinctQuadrants*25+s.minimumPairDistance*2+s.maximumPairDistance*.1;const sig=signature(devices);if(!combinations.has(sig))combinations.set(sig,{devices,score,distributed:true})}return[...combinations.values()].sort((a,b)=>b.score-a.score||signature(a.devices).localeCompare(signature(b.devices)))}
function spread(devices,width,height){const zones=devices.map(({at})=>`${Number(at.x>=width/2)}:${Number(at.y>=height/2)}`),d=[];for(let i=0;i<devices.length;i++)for(let j=i+1;j<devices.length;j++)d.push(Math.hypot(devices[i].at.x-devices[j].at.x,devices[i].at.y-devices[j].at.y));return{distinctQuadrants:new Set(zones).size,zones,minimumPairDistance:Math.min(...d),maximumPairDistance:Math.max(...d),allCollinear:devices.length>2&&(devices.every(({at})=>at.x===devices[0].at.x)||devices.every(({at})=>at.y===devices[0].at.y))}}
function mechanicEvidence(level,proof,engine,geometry){const ids=proof.witness.map(({arrowId})=>arrowId),sequence=[];let state={remaining:level.puzzle.arrows.map(({id})=>id)};for(const id of ids){const move=engine.simulateLabMove(level,state,id);if(move.kind==='blocked')return{valid:false,reason:`witness blocked at ${id}`};const next=engine.transitionLab(state,id,move);const holeIds=move.kind==='absorbed'?level.devices.filter((d)=>d.kind==='hole'&&move.segments.some((s)=>geometry.segmentDistance({a:d.at,b:d.at},{a:s.a,b:s.b})<1e-8)).map(({id})=>id):[];sequence.push({id,outcome:move.kind,portals:move.portals,holeIds,after:level.puzzle.arrows.length-next.remaining.length});state=next}const countdowns=level.devices.filter((d)=>d.kind==='countdown').map((device)=>{const blocked=new Map();for(let t=0;t<device.initialCount;t++){const cleared=new Set(ids.slice(0,t)),stage={remaining:level.puzzle.arrows.map(({id})=>id).filter((id)=>!cleared.has(id))};for(const id of stage.remaining){const move=engine.simulateLabMove(level,stage,id);if(move.kind==='blocked'&&move.blockedBy===device.id)blocked.set(id,t)}}const cleared=new Set(ids.slice(0,device.initialCount)),after={remaining:level.puzzle.arrows.map(({id})=>id).filter((id)=>!cleared.has(id))},unlocked=[...blocked.keys()].filter((id)=>after.remaining.includes(id)&&engine.simulateLabMove(level,after,id).kind!=='blocked');return{id:device.id,at:device.at,count:device.initialCount,blockedDuringActiveStage:Object.fromEntries(blocked),unlockedAtExpiry:unlocked,meaningful:blocked.size>0&&unlocked.length>0}});const holes=level.devices.filter((d)=>d.kind==='hole').map((device)=>({id:device.id,at:device.at,absorbedArrows:sequence.filter((s)=>s.holeIds.includes(device.id)).map((s)=>s.id)}));const portalIds=level.devices.filter((d)=>d.kind==='portal').map(({id})=>id),portalUsers=sequence.filter((s)=>s.portals.length),portalEntries=new Set(portalUsers.flatMap((s)=>s.portals)),portalAbsorptions=portalUsers.filter((s)=>s.outcome==='absorbed');return{valid:countdowns.every((x)=>x.meaningful)&&holes.every((x)=>x.absorbedArrows.length>0)&&(!portalIds.length||(portalUsers.length>=2&&portalIds.every((id)=>portalEntries.has(id))&&portalAbsorptions.length>0)),countdowns,holes,portalInteractions:portalUsers,portalAssistedAbsorptions:portalAbsorptions,witnessOutcomes:{exit:sequence.filter((s)=>s.outcome==='exit').length,absorbed:sequence.filter((s)=>s.outcome==='absorbed').length}}}
function replay(level,witness,engine){let state={remaining:level.puzzle.arrows.map(({id})=>id)},steps=[];for(const arrowId of witness){const move=engine.simulateLabMove(level,state,arrowId);if(move.kind==='blocked')throw new Error(`${level.id} witness blocked by ${move.blockedBy}`);state=engine.transitionLab(state,arrowId,move);steps.push({arrowId,outcome:move.kind,portals:move.portals,remaining:state.remaining.length})}if(state.remaining.length)throw new Error(`${level.id} replay incomplete`);return{complete:true,steps:steps.length,outcomes:steps}}
function key(at){return`${at.x}:${at.y}`}
function direction(arrow){const a=arrow.path.at(-2),b=arrow.path.at(-1);return`${Math.sign(b.x-a.x)},${Math.sign(b.y-a.y)}`}
function signature(devices){return devices.map((d)=>`${d.id}@${d.at.x},${d.at.y}`).sort().join('|')}
function prng(seed){let x=seed>>>0;return()=>{x+=0x6d2b79f5;let m=x;m=Math.imul(m^(m>>>15),m|1);m^=m+Math.imul(m^(m>>>7),m|61);return((m^(m>>>14))>>>0)/4294967296}}
