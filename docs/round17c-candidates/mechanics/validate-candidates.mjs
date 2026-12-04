import { createServer } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';
const data=JSON.parse(readFileSync('docs/round17c-candidates/mechanics/candidates.json','utf8'));
const server=await createServer({configFile:'./vite.config.ts',server:{middlewareMode:true},optimizeDeps:{noDiscovery:true,include:[]},appType:'custom',logLevel:'silent'});
try{
  const [catalog,quality,engine,labTypes]=await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'),server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),server.ssrLoadModule('/src/game/mechanicsLab/types.ts')]);
  const replacements=new Map(data.entries.map(e=>[e.number,e.definition]));
  const merged=catalog.CURATED_LEVELS.map(e=>replacements.get(e.number)??e);
  const rows=[];
  for(const entry of data.entries){
    const d=entry.definition;const lab=quality.asQualityLab(d);engine.validateLab(lab);
    const isExact=d.puzzle.arrows.length<=catalog.MAX_EXACT_MECHANICS_CAMPAIGN_ARROWS;
    const audit=isExact?engine.assertLabSolvable(lab):engine.certifyMonotonicMechanics(lab,d.mechanicWitness);
    const ids=isExact?audit.witness.map(x=>x.split(':',1)[0]):audit.witness.map(x=>x.arrowId);
    let state=labTypes.initialLabState(lab);const outcomes=[];
    for(const id of ids){const move=engine.simulateLabMove(lab,state,id);if(move.kind==='blocked')throw Error(`blocked replay at ${id}`);state=engine.transitionLab(state,id,move);outcomes.push({id,kind:move.kind,portals:move.portals});}
    if(state.remaining.length)throw Error('incomplete simulator replay');
    entry.proof={method:isExact?'exact-reachable-state-enumeration':'complete-monotonic-mechanics-certificate',states:isExact?audit.states:undefined,transitions:isExact?audit.transitions:undefined,initialActions:isExact?audit.initialActions:audit.initialLegalMoves.length,witness:outcomes,absorbed:outcomes.filter(x=>x.kind==='absorbed').map(x=>x.id),portalInteractions:outcomes.flatMap(x=>x.portals.map(portal=>({arrowId:x.id,portal}))),countdownUnlocks:isExact?audit.countdownUnlocks:audit.countdownUnlocks};
    rows.push({number:d.number,arrowCount:d.puzzle.arrows.length,grid:[d.puzzle.width,d.puzzle.height],method:entry.proof.method,states:entry.proof.states,initialActions:entry.proof.initialActions,absorbed:entry.proof.absorbed,portalInteractions:entry.proof.portalInteractions.length,devices:d.devices});
  }
  catalog.validateCuratedLevels(merged);
  data.campaignCatalogValidation='PASS';data.entries= data.entries;
  writeFileSync('docs/round17c-candidates/mechanics/candidates.json',JSON.stringify(data,null,2)+'\n');
  writeFileSync('docs/round17c-candidates/mechanics/validation.json',JSON.stringify({campaignCatalogValidation:'PASS',allGeometryValidation:'PASS',allProofAndSimulatorWitnessReplays:'PASS',levels:rows},null,2)+'\n');
  console.log(JSON.stringify({campaignCatalogValidation:'PASS',levels:rows},null,2));
}catch(e){console.error(e.stack??String(e));process.exitCode=1;}finally{await server.close();}
