import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';
const output='docs/round17c-candidates/level-11'; const started=Date.now();
const server=await createServer({configFile:'./vite.config.ts',server:{middlewareMode:true},optimizeDeps:{noDiscovery:true,include:[]},appType:'custom',logLevel:'silent'});
try {
 const [catalog,generator,rules,audit,quality,space]=await Promise.all([
  server.ssrLoadModule('/src/game/catalog.ts'),server.ssrLoadModule('/src/game/authoring/multiRegionWeave.ts'),server.ssrLoadModule('/src/game/rules.ts'),server.ssrLoadModule('/src/game/stateAudit.ts'),server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts')
 ]);
 const routeLengths=[20,18,17,16,15,14,13,12,12,11,10,10,9,9,8,8,7,7,6,6,5,5,4,4,4,3,3,3,2,2,2,2];
 process.stdout.write('Starting second deterministic multi-region proposal: 20x20, 32 independently grown routes, seed 171112.\n');
 const generated=generator.generateMultiRegionWeave(20,20,11,171112,{routeLengths,openingMoveCount:6,proposalsPerRoute:40,packRestarts:5,spreadOpeningMoves:true,allowDiagonals:true,requireLaterRoutesBlocked:true});
 if(!generated){writeFileSync(`${output}/construction-attempt.json`,JSON.stringify({schema:'round17c-level11-attempt-v1',result:'no-candidate',method:'multi-region independently grown route composition',seed:171112,routeLengths,openingMoveCount:6,proposalsPerRoute:40,packRestarts:5,elapsedMs:Date.now()-started,reason:'bounded route packer did not complete this route schedule'},null,2)+'\n');process.stdout.write(`No candidate found after bounded attempt (${Date.now()-started} ms).\n`);process.exitCode=0;}
 else {
  process.stdout.write(`Generated geometry in ${Date.now()-started} ms; running full catalog gate.\n`);
  const baseline=catalog.CURATED_LEVELS.find(e=>e.number===11);
  const proposed={...baseline,contentVersion:baseline.contentVersion+1,designNote:'Hybrid space-first trial: deterministic independently grown winding routes, mixed route lengths, six distributed opening opportunities, then locally packed routes; complete geometry and DAG proof required.',authoringSeed:171112,footprint:[[{x:0,y:0},{x:20,y:0},{x:20,y:20},{x:0,y:20}]],puzzle:generated.level};
  const entries=catalog.CURATED_LEVELS.map(e=>e.number===11?proposed:e);
  catalog.validateCuratedLevels(entries);
  process.stdout.write(`Full 20-level catalog geometry/solvability validation passed (${Date.now()-started} ms); replaying proof witness.\n`);
  const certificate=audit.auditBlockerGraph(proposed.puzzle);
  if(!certificate.completeGuarantee||certificate.removalSequence.length!==proposed.puzzle.arrows.length)throw new Error('Static blocker-DAG certificate incomplete');
  const witness=certificate.removalSequence;let remaining=[...proposed.puzzle.arrows];
  for(const id of witness){const arrow=remaining.find(a=>a.id===id);const result=rules.simulateMove(arrow,remaining.filter(a=>a.id!==id),20,20,proposed.puzzle.grid);if(!result.ok)throw new Error(`Witness replay failure ${id}`);remaining=remaining.filter(a=>a.id!==id);}
  if(remaining.length)throw new Error('Witness did not clear board');
  process.stdout.write(`DAG certificate and simulator replay passed; computing comparison metrics (${Date.now()-started} ms).\n`);
  const lab={id:proposed.id,title:proposed.title,group:'Ordinary Arrows',purpose:proposed.designNote,puzzle:proposed.puzzle,devices:[]};
  const traces=['uppermost','leftmost','nearest','exit-sweep','seeded-random','unlock-most','region-change'].map((p,i)=>quality.sampleRemovalTrace(lab,p,171111+i));
  const baselineDiag=JSON.parse((await import('node:fs')).readFileSync(`${output}/baseline-diagnostics.json`,'utf8'));
  const digest=createHash('sha256').update(catalog.catalogContentSignature(proposed)).digest('hex');
  const candidate={status:'validated-candidate-awaiting-design-review',sourceLevelId:proposed.id,contentVersion:proposed.contentVersion,seed:171112,method:'hybrid: manually specified deterministic route-length schedule and regional openings, generated independent route geometry',puzzle:proposed.puzzle};
  writeFileSync(`${output}/candidate.json`,JSON.stringify(candidate,null,2)+'\n');
  const candidateDependencies=quality.analyzeDependencies(lab);
  const metrics={
   schema:'round17c-level11-candidate-validation-v1',
   baseline:{catalogFingerprint:baselineDiag.catalogFingerprint,spaceFirst:baselineDiag.space,dependencies:{edges:baselineDiag.dependency.edgeCount,depth:baselineDiag.dependency.dependencyDepth,openingMoves:baselineDiag.certificate.initialLegalMoves.length},sampledOrderDisagreement:0.0901},
   candidate:{
    catalogFingerprint:digest,
    spaceFirst:space.analyzeSpaceFirstComposition(proposed.puzzle),
    quality:quality.routeMetrics(proposed.puzzle),
    dependencies:candidateDependencies,
    traces:traces.map(t=>({policy:t.policy,forcedMoveRate:t.forcedMoveRate,longestForcedRun:t.longestForcedRun,meanChoices:t.meanChoices,openingChoices:t.choiceCounts[0]})),
    sampledOrderDisagreement:quality.removalOrderDiversity(traces)
   },
   completeCatalogValidation:{passed:true,entriesValidated:entries.length},
   staticBlockerDag:{complete:certificate.completeGuarantee,arrows:certificate.arrowCount,edges:certificate.blockerEdges,initialLegalMoves:certificate.initialLegalMoves,depth:candidateDependencies.dependencyDepth,witness},
   fullWitnessReplay:{passed:true,simulator:'simulateMove',removedArrows:witness.length},
   elapsedMs:Date.now()-started
  };
  writeFileSync(`${output}/candidate-validation.json`,JSON.stringify(metrics,null,2)+'\n');
  process.stdout.write(`Candidate accepted by mathematical gates.\n${JSON.stringify({elapsedMs:Date.now()-started,geometryFingerprint:createHash('sha256').update(JSON.stringify(proposed.puzzle)).digest('hex'),catalogFingerprint:digest,arrows:proposed.puzzle.arrows.length,coverage:metrics.candidate.spaceFirst.cellCoverage,occupiedIntersections:metrics.candidate.spaceFirst.occupiedIntersections,edgeCount:certificate.blockerEdges,depth:metrics.candidate.dependencies.dependencyDepth,openings:certificate.initialLegalMoves.length,orderDiversity:metrics.candidate.sampledOrderDisagreement},null,2)}\n`);
 }
} catch(error){writeFileSync(`${output}/construction-attempt.json`,JSON.stringify({schema:'round17c-level11-attempt-v1',result:'candidate-rejected',elapsedMs:Date.now()-started,error:String(error),stack:error?.stack},null,2)+'\n');process.stdout.write(`Attempt rejected: ${error}\n`);process.exitCode=0;} finally{await server.close();}
