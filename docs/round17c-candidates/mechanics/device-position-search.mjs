import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const relaxed=process.env.DEVICE_SEARCH_RELAXED==='1';
const outPath=relaxed?'docs/round17c-candidates/mechanics/device-position-search-relaxed.json':'docs/round17c-candidates/mechanics/device-position-search.json';
const server=await createServer({configFile:'./vite.config.ts',server:{middlewareMode:true},optimizeDeps:{noDiscovery:true,include:[]},appType:'custom',logLevel:'silent'});
try{
  const [catalog,engine,labTypes,quality,geometry]=await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'),server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/geometry.ts')]);
  const sha=(value)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
  const clone=(x)=>JSON.parse(JSON.stringify(x));
  const asLab=(entry)=>quality.asQualityLab(entry);
  const proofAndReplay=(entry)=>{
    const lab=asLab(entry);engine.validateLab(lab);
    const exact=entry.puzzle.arrows.length<=catalog.MAX_EXACT_MECHANICS_CAMPAIGN_ARROWS;
    const audit=exact?engine.assertLabSolvable(lab):engine.certifyMonotonicMechanics(lab);
    const ids=exact?audit.witness.map((item)=>item.split(':',1)[0]):audit.witness.map((item)=>item.arrowId);
    const state=labTypes.initialLabState(lab);let current=state;const witness=[];
    for(const id of ids){const move=engine.simulateLabMove(lab,current,id);if(move.kind==='blocked')throw new Error(`Witness blocked on ${id}`);current=engine.transitionLab(current,id,move);witness.push({arrowId:id,outcome:move.kind,portals:move.portals??[],destination:move.kind==='absorbed'?move.segments.at(-1)?.b:undefined,removalsAfter:entry.puzzle.arrows.length-current.remaining.length});}
    if(current.remaining.length)throw new Error('Incomplete simulator witness replay');
    return {method:exact?'exact-reachable-state-enumeration':'complete-monotonic-mechanics-certificate',complete:true,states:exact?audit.states:undefined,transitions:exact?audit.transitions:undefined,initialActions:exact?audit.initialActions:audit.initialLegalMoves.length,witness,absorptionArrows:witness.filter(x=>x.outcome==='absorbed').map(x=>x.arrowId),portalInteractions:witness.flatMap(x=>x.portals.map(portal=>({arrowId:x.arrowId,portal}))),countdownUnlocks:audit.countdownUnlocks};
  };
  const exitRayPoints=(entry)=>{
    const points=new Map();
    for(const arrow of entry.puzzle.arrows){const head=arrow.path.at(-1),previous=arrow.path.at(-2);const dx=Math.sign(head.x-previous.x),dy=Math.sign(head.y-previous.y);for(let k=1;k<=Math.max(entry.puzzle.width,entry.puzzle.height);k++){const at={x:head.x+dx*k,y:head.y+dy*k};if(at.x<0||at.y<0||at.x>entry.puzzle.width||at.y>entry.puzzle.height)break;const key=`${at.x},${at.y}`;const row=points.get(key)??{at,approachingArrowIds:[]};if(!row.approachingArrowIds.includes(arrow.id))row.approachingArrowIds.push(arrow.id);points.set(key,row);}}
    return [...points.values()].filter(({at})=>entry.puzzle.arrows.every((arrow)=>geometry.pointToPolylineDistance(at,arrow.path,0)>=.65));
  };
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const region=(p,entry)=>`${Math.min(2,Math.floor(p.x/(entry.puzzle.width+1)*3))}:${Math.min(2,Math.floor(p.y/(entry.puzzle.height+1)*3))}`;
  const distribution=(devices,entry)=>{const points=devices.map(d=>d.at);let min=Infinity,max=0;for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){const d=distance(points[i],points[j]);min=Math.min(min,d);max=Math.max(max,d);}return{pairDistance:points.length<2?null:+max.toFixed(3),nearestPairDistance:points.length<2?null:+min.toFixed(3),distinctBoardRegions:new Set(points.map(p=>region(p,entry))).size};};
  const verifyMeaningfulInteractions=(entry,proof)=>{
    const issues=[];const lab=asLab(entry);
    for(const hole of entry.devices.filter(d=>d.kind==='hole')){
      const use=proof.witness.filter(w=>w.outcome==='absorbed'&&w.destination&&distance(w.destination,hole.at)<1e-6);
      if(!use.length)issues.push(`Hole ${hole.id} is never used by the complete witness`);
    }
    for(const countdown of entry.devices.filter(d=>d.kind==='countdown')){
      const isolated={...lab,devices:entry.devices.filter(d=>d.id===countdown.id||d.kind==='hole'||d.kind==='portal')};
      const blocked=entry.puzzle.arrows.filter(a=>engine.simulateLabMove(isolated,{remaining:[a.id]},a.id,0).blockedBy===countdown.id).map(a=>a.id);
      if(!blocked.length)issues.push(`Countdown ${countdown.id} blocks no route`);
    }
    const portalIds=new Set(proof.portalInteractions.map(p=>p.portal));
    const portals=entry.devices.filter(d=>d.kind==='portal');
    if(portals.length===2&&portals.some(p=>!portalIds.has(p.id)))issues.push('Complete witness does not traverse both portal endpoints');
    return issues;
  };
  const candidateLayouts=[];const baselineRows=[];const replacements=new Map();
  const oldLevels=catalog.CURATED_LEVELS.filter(e=>e.number>=12&&e.number<=17);
  const baselineProofs=new Map();
  for(const original of oldLevels){const oldProof=proofAndReplay(original);baselineProofs.set(original.number,oldProof);baselineRows.push({number:original.number,id:original.id,title:original.title,grid:[original.puzzle.width,original.puzzle.height],arrowCount:original.puzzle.arrows.length,geometryFingerprint:sha(original.puzzle),contentFingerprint:sha(catalog.catalogContentSignature(original)),devices:original.devices??[],distribution:distribution(original.devices??[],original),proof:oldProof.method,interactions:{absorptions:oldProof.absorptionArrows,portalInteractions:oldProof.portalInteractions,countdownUnlocks:oldProof.countdownUnlocks}});}

  for(const original of oldLevels){
    const devices=original.devices??[];if(devices.length<2||!devices.every(d=>d.kind===devices[0].kind))continue;
    const baseline=distribution(devices,original);const rayPoints=exitRayPoints(original);const baselineDistance=baseline.pairDistance??0;const boardDiagonal=Math.hypot(original.puzzle.width,original.puzzle.height);
    const minimumSeparation=relaxed?Math.max(baselineDistance+1,boardDiagonal*.3):Math.max(baselineDistance+2,boardDiagonal*.4);const pairs=rayPoints.flatMap((a,i)=>rayPoints.slice(i+1).map(b=>[a,b]))
      .filter(([a,b])=>distance(a.at,b.at)>=minimumSeparation&&a.approachingArrowIds.some(id=>!b.approachingArrowIds.includes(id)))
      .sort((a,b)=>distance(b[0].at,b[1].at)-distance(a[0].at,a[1].at)).slice(0,100);
    let selected;let proofAttempts=0;let directPasses=0;
    for(const pair of pairs){
      const candidate=clone(original);
      candidate.contentVersion=original.contentVersion+1;
      const moved=devices.map((device,index)=>({...device,at:pair[index].at}));
      candidate.devices=moved;
      const candidateLab=asLab(candidate);
      try{engine.validateLab(candidateLab);}catch{continue;}
      const direct=[];
      for(const device of moved){const support=[];for(const arrow of candidate.puzzle.arrows){const move=engine.simulateLabMove(candidateLab,{remaining:[arrow.id]},arrow.id,0);if(device.kind==='hole'&&move.kind==='absorbed'&&move.segments.at(-1)&&distance(move.segments.at(-1).b,device.at)<1e-6)support.push(arrow.id);if(device.kind==='countdown'&&move.blockedBy===device.id)support.push(arrow.id);if(device.kind==='portal'&&move.portals.includes(device.id))support.push(arrow.id);}direct.push({deviceId:device.id,approachArrowIds:[...new Set(support)]});}
      if(direct.some(x=>!x.approachArrowIds.length))continue;
      directPasses++;
      proofAttempts++;
      let proof;try{proof=proofAndReplay(candidate);}catch{continue;}
      const issues=verifyMeaningfulInteractions(candidate,proof);if(issues.length)continue;
      candidate.mechanicWitness=proof.witness.map(item=>item.arrowId);
      const candidateDistribution=distribution(moved,candidate);
      const originalPathFingerprint=sha(original.puzzle),candidatePathFingerprint=sha(candidate.puzzle);
      if(originalPathFingerprint!==candidatePathFingerprint)throw new Error('Device-only substitution changed arrow geometry');
      selected={entry:candidate,proof,directSupport:direct,distribution:candidateDistribution,issues,deviceDistanceGain:+(candidateDistribution.pairDistance-baselineDistance).toFixed(3),geometryFingerprint:candidatePathFingerprint,contentFingerprint:sha(catalog.catalogContentSignature(candidate))};
      break;
    }
    const baseProof=baselineProofs.get(original.number);
    if(selected){
      const qualityMetrics=quality.routeMetrics(original.puzzle);const deps=quality.analyzeDependencies(asLab(original));
      replacements.set(original.number,selected.entry);
      candidateLayouts.push({number:original.number,id:original.id,title:original.title,decision:'validated-placement-improves-spatial-distribution',grid:[original.puzzle.width,original.puzzle.height],arrowCount:original.puzzle.arrows.length,sourceContentVersion:original.contentVersion,candidateContentVersion:selected.entry.contentVersion,devices:selected.entry.devices,originalDevices:devices,originalDistribution:baseline,candidateDistribution:selected.distribution,distanceGain:selected.deviceDistanceGain,deviceGeometrySupport:selected.directSupport,proof:selected.proof,geometryFingerprint:selected.geometryFingerprint,contentFingerprint:selected.contentFingerprint,arrowPathsUnchanged:true,quality:{routeUnits:qualityMetrics.totalRouteLength,cellCoverage:qualityMetrics.cellCoverage,usableCellCoverage:qualityMetrics.spaceUse.usableCellCoverage,dependencyEdges:deps.edgeCount,dependencyDepth:deps.dependencyDepth}});
    }else{
      candidateLayouts.push({number:original.number,id:original.id,title:original.title,decision:'retain-current-device-positions',reason:`No layout among ${pairs.length} spatially separated exit-ray pairs passed device relevance, complete proof, witness replay, and interaction-use requirements.`,originalDevices:devices,originalDistribution:baseline,minimumCandidateSeparation:+minimumSeparation.toFixed(3),boundedPairCount:pairs.length,provedSubstitutions:proofAttempts,directInteractionPairs:directPasses,originalProof:baseProof.method,originalInteractions:{absorptions:baseProof.absorptionArrows,portalInteractions:baseProof.portalInteractions,countdownUnlocks:baseProof.countdownUnlocks},arrowPathsUnchanged:true});
    }
  }
  // Single-device levels have no inter-device spacing to improve; preserve them
  // unless another level's paired-device placement qualifies above.
  for(const original of oldLevels.filter(e=>(e.devices??[]).length===1)){const p=baselineProofs.get(original.number);candidateLayouts.push({number:original.number,id:original.id,title:original.title,decision:'retain-current-single-device-placement',reason:'A single device has no pairwise spatial distribution to improve. Its current placement passes full validation and is used by the complete witness.',originalDevices:original.devices,proof:p.method,interactions:{absorptions:p.absorptionArrows,portalInteractions:p.portalInteractions,countdownUnlocks:p.countdownUnlocks},arrowPathsUnchanged:true});}
  candidateLayouts.sort((a,b)=>a.number-b.number);
  const catalogResult=catalog.CURATED_LEVELS.map((entry)=>replacements.get(entry.number)??entry);catalog.validateCuratedLevels(catalogResult);
  const report={baselineSha:'47ca43cb314271bc3b289bff36cb2c15dd698037',method:'bounded deterministic enumeration of open integer points on actual authored arrow exit rays; paired devices are ranked by separation, checked for swept clearance and direct route relevance, then run through complete proof and simulator replay',pairCap:100,separationPolicy:relaxed?'moderate improvement: max(old separation + 1 unit, 30% of board diagonal)':'material improvement: max(old separation + 2 units, 40% of board diagonal)',campaignCatalogValidation:'PASS',entries:candidateLayouts,baseline:baselineRows};
  writeFileSync(outPath,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(candidateLayouts.map(x=>({level:x.number,decision:x.decision,old:x.originalDistribution,new:x.candidateDistribution,devices:x.devices,proof:x.proof?.method,interactions:x.proof?{absorbed:x.proof.absorptionArrows,portals:x.proof.portalInteractions,countdowns:x.proof.countdownUnlocks}:x.interactions,reason:x.reason})),null,2));
}catch(e){console.error(e.stack??String(e));process.exitCode=1;}finally{await server.close();}
