import { createServer } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const file='docs/round17c-candidates/mechanics/candidates.json';
const data=JSON.parse(readFileSync(file,'utf8'));
const server=await createServer({configFile:'./vite.config.ts',server:{middlewareMode:true},optimizeDeps:{noDiscovery:true,include:[]},appType:'custom',logLevel:'silent'});
try{
  const [space,rules,geometry,engine,labTypes,quality]=await Promise.all([
    server.ssrLoadModule('/src/game/authoring/spaceFirstAuthoring.ts'),server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/geometry.ts'),server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts')]);
  const labs=JSON.parse(readFileSync('src/game/designLab/content.json','utf8'));
  const nested=labs.find(x=>x.id==='design-nested-tangle-001');
  const cloneLab=(e)=>({id:e.id,title:e.title,group:'Campaign Candidate',purpose:e.mechanicIntroduction??e.designNote,puzzle:e.puzzle,devices:e.devices??[]});
  const cert=(e)=>{const lab=cloneLab(e);engine.validateLab(lab);const audit=engine.assertLabSolvable(lab);let state=labTypes.initialLabState(lab);const witness=[];for(const raw of audit.witness){const id=raw.split(':',1)[0];const move=engine.simulateLabMove(lab,state,id);if(move.kind==='blocked')throw new Error('witness blocked '+id);state=engine.transitionLab(state,id,move);witness.push({arrowId:id,outcome:move.kind,portals:move.portals,removalsAfter:e.puzzle.arrows.length-state.remaining.length});}if(state.remaining.length)throw new Error('incomplete replay');return {method:'exact-reachable-state-enumeration',states:audit.states,transitions:audit.transitions,initialActions:audit.initialActions,witness,absorbed:witness.filter(x=>x.outcome==='absorbed').map(x=>x.arrowId),portalInteractions:witness.flatMap(x=>x.portals.map(portal=>({arrowId:x.arrowId,portal})))};};
  const occupiedByDevice=(e,p)=>e.devices.some(d=>Math.hypot(d.at.x-p.x,d.at.y-p.y)<1);
  const addPath=async(e,seedBase,deviceMode)=>{
    let best;
    for(let s=0;s<120&&!best;s++){
      const props=space.proposeSpaceFirstRoutes(e.puzzle.width,e.puzzle.height,seedBase+s,32,4);
      for(const proposal of props){
        const arrow={id:`r${e.number}-${String(e.puzzle.arrows.length+1).padStart(2,'0')}`,path:proposal.path};
        try{rules.validateArrow(arrow,e.puzzle.width,e.puzzle.height,e.number,e.puzzle.grid);}catch{continue;}
        if(e.puzzle.arrows.some(old=>geometry.arrowsCollide(arrow,old,0,e.puzzle.grid.pathOffset)))continue;
        if(proposal.path.some(p=>occupiedByDevice(e,p)||e.devices.some(d=>geometry.pointToPolylineDistance(d.at,[p],0)<.65)))continue;
        const candidate=structuredClone(e);candidate.puzzle.arrows.push(arrow);
        try{const proof=cert(candidate);best={candidate,proof,proposal};break;}catch{}
      }
    }
    if(!best)throw new Error(`Level ${e.number}: no safe exact-proof local arrow insertion`);
    best.candidate.mechanicWitness=best.proof.witness.map(x=>x.arrowId);
    return best;
  };
  const row=(n)=>data.entries.find(e=>e.number===n);
  // Level 14: locally add a compact route to the introductory countdown weave.
  const l14=row(14);const base14=structuredClone(l14.definition);base14.puzzle=structuredClone(nested.puzzle);base14.puzzle.number=14;
  base14.puzzle.arrows=base14.puzzle.arrows.map((a,i)=>({...a,id:`r14-${String(i+1).padStart(2,'0')}`}));
  base14.footprint=[[{x:0,y:0},{x:8,y:0},{x:8,y:8},{x:0,y:8}]];
  base14.devices=[{id:'count-4',kind:'countdown',at:{x:2,y:0},initialCount:4}];
  const refined14=await addPath(base14,17414);
  l14.definition=refined14.candidate;l14.proof=refined14.proof;l14.arrowCount=refined14.candidate.puzzle.arrows.length;
  l14.constructionOperation={kind:'local-space-first-route-insertion',family:refined14.proposal.family,path:refined14.proposal.path};

  // Level 16: start from the compact Nested Tangle framework, insert one useful
  // independent route, then reserve a separated reciprocal pair on exit rays.
  const l16=row(16);const e=structuredClone(l16.definition);const nestedPuzzle=structuredClone(nested.puzzle);nestedPuzzle.number=16;
  nestedPuzzle.arrows=nestedPuzzle.arrows.map((a,i)=>({...a,id:`r16-${String(i+1).padStart(2,'0')}`}));
  e.puzzle=nestedPuzzle;e.devices=[];e.difficulty='easy-medium';e.footprint=[[{x:0,y:0},{x:8,y:0},{x:8,y:8},{x:0,y:8}]];
  const pair=await addPath(e,17616);
  const portalCandidate=pair.candidate;let selected;
  const pointClear=(p)=>portalCandidate.puzzle.arrows.every(a=>geometry.pointToPolylineDistance(p,a.path,0)>=.65);
  const exitRays=[];
  for(const a of portalCandidate.puzzle.arrows){const h=a.path.at(-1),p=a.path.at(-2),dx=Math.sign(h.x-p.x),dy=Math.sign(h.y-p.y);for(let k=1;k<=8;k++){const at={x:h.x+dx*k,y:h.y+dy*k};if(at.x<0||at.y<0||at.x>8||at.y>8)break;if(pointClear(at))exitRays.push({at,arrowId:a.id,direction:[dx,dy],distance:k});}}
  const pairs=[];for(let i=0;i<exitRays.length;i++)for(let j=i+1;j<exitRays.length;j++){const a=exitRays[i],b=exitRays[j];if(Math.hypot(a.at.x-b.at.x,a.at.y-b.at.y)>=3&&a.arrowId!==b.arrowId)pairs.push([a,b]);}
  pairs.sort((a,b)=>Math.hypot(b[0].at.x-b[1].at.x,b[0].at.y-b[1].at.y)-Math.hypot(a[0].at.x-a[1].at.x,a[0].at.y-a[1].at.y));
  for(const [a,b] of pairs){portalCandidate.devices=[{id:'P',kind:'portal',at:a.at,partner:'Q'},{id:'Q',kind:'portal',at:b.at,partner:'P'}];try{const proof=cert(portalCandidate);if(proof.portalInteractions.length){selected={a,b,proof};break;}}catch{}}
  if(!selected)throw new Error(`Level 16: local portal candidate had no fully proved pair across ${pairs.length} placements`);
  portalCandidate.mechanicWitness=selected.proof.witness.map(x=>x.arrowId);
  l16.definition=portalCandidate;l16.proof=selected.proof;l16.arrowCount=portalCandidate.puzzle.arrows.length;
  l16.sourceDesign='design-nested-tangle-001';
  l16.grid={width:8,height:8};l16.devices=portalCandidate.devices;l16.constructionOperation={kind:'local-space-first-route-insertion-plus-device-first-portal-reservation',family:pair.proposal.family,path:pair.proposal.path,portalApproachArrows:[selected.a.arrowId,selected.b.arrowId]};

  for(const entry of [l14,l16]){
    const route=quality.routeMetrics(entry.definition.puzzle);const deps=quality.analyzeDependencies(cloneLab(entry.definition));
    entry.geometry={routeUnits:route.totalRouteLength,totalSegments:route.segmentCount,occupiedIntersections:route.occupiedIntersections,intersectionCoverage:route.intersectionCoverage,cellCoverage:route.cellCoverage,largestEmptyComponent:route.spaceUse.largestEmptyComponent,routeLengths:route.routeLengths,directionSegments:route.segmentDirections,straightArrows:route.spaceUse.straightArrowCount};
    entry.dependencies={edges:deps.edgeCount,depth:deps.dependencyDepth,arrowsWithMultipleBlockers:deps.arrowsWithMultipleBlockers,arrowsUnlockingMultiple:deps.arrowsUnlockingMultiple};
    entry.geometryFingerprint=createHash('sha256').update(JSON.stringify(entry.definition.puzzle)).digest('hex');
    entry.contentFingerprint=createHash('sha256').update(JSON.stringify({id:entry.definition.id,catalogVersion:entry.definition.catalogVersion,contentVersion:entry.definition.contentVersion,puzzle:entry.definition.puzzle,devices:entry.definition.devices,mechanicIntroduction:entry.definition.mechanicIntroduction})).digest('hex');
  }
  writeFileSync(file,JSON.stringify(data,null,2)+'\n');
  console.log(JSON.stringify({level14:{arrowCount:l14.arrowCount,operation:l14.constructionOperation,proof:l14.definition.mechanicWitness},level16:{arrowCount:l16.arrowCount,devices:l16.devices,operation:l16.constructionOperation,proof:l16.definition.mechanicWitness}},null,2));
}catch(error){console.error(error.stack??String(error));process.exitCode=1;}finally{await server.close();}
