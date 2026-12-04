import { createServer } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const file='docs/round17c-candidates/mechanics/candidates.json';const data=JSON.parse(readFileSync(file,'utf8'));
const server=await createServer({configFile:'./vite.config.ts',server:{middlewareMode:true},optimizeDeps:{noDiscovery:true,include:[]},appType:'custom',logLevel:'silent'});
try{
 const [space,rules,geometry,quality,engine,labTypes,catalog]=await Promise.all([
  server.ssrLoadModule('/src/game/authoring/spaceFirstAuthoring.ts'),server.ssrLoadModule('/src/game/rules.ts'),server.ssrLoadModule('/src/game/geometry.ts'),
  server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),server.ssrLoadModule('/src/game/catalog.ts')]);
 const digest=(v)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
 const cloneLab=e=>quality.asQualityLab(e);
 const proof=e=>{const lab=cloneLab(e);engine.validateLab(lab);const exact=e.puzzle.arrows.length<=catalog.MAX_EXACT_MECHANICS_CAMPAIGN_ARROWS;const a=exact?engine.assertLabSolvable(lab):engine.certifyMonotonicMechanics(lab);const ids=exact?a.witness.map(x=>x.split(':',1)[0]):a.witness.map(x=>x.arrowId);let state=labTypes.initialLabState(lab);const replay=[];for(const id of ids){const m=engine.simulateLabMove(lab,state,id);if(m.kind==='blocked')throw Error('blocked replay '+id);state=engine.transitionLab(state,id,m);replay.push({arrowId:id,kind:m.kind,portals:m.portals});}if(state.remaining.length)throw Error('incomplete replay');return{method:exact?'exact-reachable-state-enumeration':'complete-monotonic-mechanics-certificate',states:exact?a.states:undefined,transitions:exact?a.transitions:undefined,initialActions:exact?a.initialActions:a.initialLegalMoves.length,witness:replay,absorbed:replay.filter(x=>x.kind==='absorbed').map(x=>x.arrowId),portalInteractions:replay.flatMap(x=>x.portals.map(portal=>({arrowId:x.arrowId,portal}))),countdownUnlocks:a.countdownUnlocks};};
 const byLevel=n=>data.entries.find(e=>e.number===n);
 const additions=[];
 for(const n of [13,15,17]){
   const entry=byLevel(n);const base=structuredClone(entry.definition);const oldSpace=quality.routeMetrics(base.puzzle).spaceUse;const oldDeps=quality.analyzeDependencies(cloneLab(base));
   let best;
   for(let seed=0;seed<64;seed++){
     const proposals=space.proposeSpaceFirstRoutes(base.puzzle.width,base.puzzle.height,18300+n*100+seed,24,5);
     for(const p of proposals){
       const id=`r${n}-${String(base.puzzle.arrows.length+1).padStart(2,'0')}`;const arrow={id,path:p.path};
       try{rules.validateArrow(arrow,base.puzzle.width,base.puzzle.height,n,base.puzzle.grid);}catch{continue;}
       if(base.puzzle.arrows.some(a=>geometry.arrowsCollide(arrow,a,0,base.puzzle.grid.pathOffset)))continue;
       if(p.path.some(point=>base.devices?.some(d=>geometry.pointToPolylineDistance(d.at,[point],0)<.65)))continue;
       const candidate=structuredClone(base);candidate.puzzle.arrows.push(arrow);
       let audited;try{audited=proof(candidate);}catch{continue;}
       const metrics=quality.routeMetrics(candidate.puzzle);const deps=quality.analyzeDependencies(cloneLab(candidate));
       if(metrics.spaceUse.usableCellCoverage<=oldSpace.usableCellCoverage+0.005)continue;
       const neighbors=metrics.neighborIdsByArrow[id]??[];
       const dependencyContribution=deps.edgeCount-oldDeps.edgeCount;
       if(neighbors.length<2&&dependencyContribution<=0)continue;
       if(n===13&&audited.absorbed.length<2||n===17&&audited.portalInteractions.length<2)continue;
       const traces=['uppermost','leftmost','nearest','exit-sweep','seeded-random','unlock-most','region-change'].map((policy,i)=>quality.sampleRemovalTrace(cloneLab(candidate),policy,19000+n*10+i,deps.perArrow));
       const forced=Math.max(...traces.map(t=>t.longestForcedRun));
       const diversity=quality.removalOrderDiversity(traces);
       const score=(metrics.spaceUse.usableCellCoverage-oldSpace.usableCellCoverage)*100
         +(oldSpace.largestEmptyComponent-metrics.spaceUse.largestEmptyComponent)*.08
         +Math.min(neighbors.length,4)*.35+Math.min(dependencyContribution,4)*.18
         +diversity*.25-Math.max(0,forced-oldDeps.dependencyDepth-2)*.05;
       if(!best||score>best.score)best={candidate,proof:audited,metrics,deps,score,routeProposal:p,traces:{forced,diversity,meanChoices:+(traces.reduce((s,t)=>s+t.meanChoices,0)/traces.length).toFixed(3)}};
     }
   }
   if(best){entry.definition=best.candidate;entry.proof=best.proof;entry.arrowCount=best.candidate.puzzle.arrows.length;entry.geometry={routeUnits:best.metrics.totalRouteLength,totalSegments:best.metrics.segmentCount,occupiedIntersections:best.metrics.occupiedIntersections,intersectionCoverage:best.metrics.intersectionCoverage,cellCoverage:best.metrics.cellCoverage,largestEmptyComponent:best.metrics.spaceUse.largestEmptyComponent,routeLengths:best.metrics.routeLengths,directionSegments:best.metrics.segmentDirections,straightArrows:best.metrics.spaceUse.straightArrowCount};entry.dependencies={edges:best.deps.edgeCount,depth:best.deps.dependencyDepth,arrowsWithMultipleBlockers:best.deps.arrowsWithMultipleBlockers,arrowsUnlockingMultiple:best.deps.arrowsUnlockingMultiple};entry.geometryFingerprint=digest(best.candidate.puzzle);entry.contentFingerprint=digest({id:best.candidate.id,catalogVersion:best.candidate.catalogVersion,contentVersion:best.candidate.contentVersion,puzzle:best.candidate.puzzle,devices:best.candidate.devices,mechanicIntroduction:best.candidate.mechanicIntroduction});entry.constructionOperation={kind:'bounded-local-gap-reconciliation',routeFamily:best.routeProposal.family,path:best.routeProposal.path,score:+best.score.toFixed(3),sampledForcedMoveRun:best.traces.forced,sampledRemovalOrderDisagreement:best.traces.diversity,sampledMeanChoices:best.traces.meanChoices};additions.push({level:n,arrowId:best.candidate.puzzle.arrows.at(-1).id,routeFamily:best.routeProposal.family,path:best.routeProposal.path,score:+best.score.toFixed(3),before:{coverage:oldSpace.usableCellCoverage,largestGap:oldSpace.largestEmptyComponent,routeUnits:oldSpace.totalRouteLength,dependencies:oldDeps.edgeCount},after:{coverage:best.metrics.spaceUse.usableCellCoverage,largestGap:best.metrics.spaceUse.largestEmptyComponent,routeUnits:best.metrics.totalRouteLength,dependencies:best.deps.edgeCount,forcedRun:best.traces.forced,diversity:best.traces.diversity},proof:best.proof.method});}
   else additions.push({level:n,retained:true,reason:'No bounded locally added route improved usable-cell coverage while preserving proof, device involvement, and neighboring relationships.'});
 }
 data.localReconciliation=additions;writeFileSync(file,JSON.stringify(data,null,2)+'\n');
 writeFileSync('docs/round17c-candidates/mechanics/gap-reconciliation.json',JSON.stringify({method:'64 deterministic seeds × up to 24 space-first proposals, screened for geometry and route contribution, then complete proof and witness replay',additions},null,2)+'\n');console.log(JSON.stringify(additions,null,2));
}catch(e){console.error(e.stack??String(e));process.exitCode=1;}finally{await server.close();}
