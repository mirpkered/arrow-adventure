import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
const hash=(x)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const catalog=JSON.parse(readFileSync('src/game/adventure-catalog.json','utf8'));
const baseline=JSON.parse(readFileSync('docs/round17c-candidates/mechanics/baseline.json','utf8'));
const candidates=JSON.parse(readFileSync('docs/round17c-candidates/mechanics/candidates.json','utf8'));
const server=await createServer({configFile:'./vite.config.ts',server:{middlewareMode:true},optimizeDeps:{noDiscovery:true,include:[]},appType:'custom',logLevel:'silent'});
try{
const [space,quality]=await Promise.all([server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts'),server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts')]);
const geometry=(e)=>{const s=space.analyzeSpaceFirstComposition(e.puzzle,e.devices??[]);const q=quality.routeMetrics(e.puzzle);return{routeUnits:s.totalRouteLength,totalSegments:s.totalSegments,occupiedIntersections:s.occupiedIntersections,usableIntersections:s.usableIntersections,intersectionCoverage:s.intersectionOccupancy,rawCellCoverage:s.cellCoverage,usableCellCoverage:s.usableCellCoverage,occupiedCells:s.occupiedCells,availableCells:s.availableCells,largestEmptyComponent:s.largestEmptyComponent,emptyComponentCount:s.emptyComponentCount,interiorEmptyRegionCount:s.interiorEmptyRegionCount,largeGapCellCount:s.largeGapCellCount,deviceReservedCells:s.deviceReservedCells,directionSegments:s.segmentsByDirection,straightArrows:s.straightArrowCount,routeLengthDistribution:q.routeLengths};};
const result=candidates.entries.map((candidate)=>{
  const old=catalog.levels.find(x=>x.number===candidate.number);const before=baseline.find(x=>x.level===candidate.number);const d=candidate.definition;
  const beforeGeo=geometry(old),candidateGeo=geometry(d);candidate.geometry=candidateGeo;
  const oldContent=JSON.stringify({id:old.id,catalogVersion:old.catalogVersion,contentVersion:old.contentVersion,puzzle:old.puzzle,devices:old.devices,mechanicIntroduction:old.mechanicIntroduction});
  return {number:old.number,id:old.id,title:old.title,previous:{contentVersion:old.contentVersion,grid:[old.puzzle.width,old.puzzle.height],arrowCount:old.puzzle.arrows.length,geometryFingerprint:hash(old.puzzle),contentFingerprint:createHash('sha256').update(oldContent).digest('hex'),...beforeGeo},
    candidate:{contentVersion:d.contentVersion,grid:[d.puzzle.width,d.puzzle.height],arrowCount:d.puzzle.arrows.length,geometryFingerprint:candidate.geometryFingerprint,contentFingerprint:candidate.contentFingerprint,...candidateGeo,devices:d.devices,sourceDesign:candidate.sourceDesign,constructionMethod:candidate.method,proofMethod:candidate.proof.method,proofStates:candidate.proof.states,initialActions:candidate.proof.initialActions,absorptions:candidate.proof.absorbed,portalInteractions:candidate.proof.portalInteractions.length},
    tradeoff:{gridDelta:[d.puzzle.width-old.puzzle.width,d.puzzle.height-old.puzzle.height],arrowDelta:d.puzzle.arrows.length-old.puzzle.arrows.length,routeUnitDelta:+(candidateGeo.routeUnits-beforeGeo.routeUnits).toFixed(3),usableCellCoverageDelta:+(candidateGeo.usableCellCoverage-beforeGeo.usableCellCoverage).toFixed(4),largestGapDelta:candidateGeo.largestEmptyComponent-beforeGeo.largestEmptyComponent,physicalStatus:'unreviewed candidate; not production content'}};
});
writeFileSync('docs/round17c-candidates/mechanics/comparison.json',JSON.stringify({baselineSha:'47ca43cb314271bc3b289bff36cb2c15dd698037',candidateCount:result.length,levels:result},null,2)+'\n');
writeFileSync('docs/round17c-candidates/mechanics/candidates.json',JSON.stringify(candidates,null,2)+'\n');
console.log(JSON.stringify(result.map(x=>({level:x.number,before:x.previous,candidate:x.candidate,tradeoff:x.tradeoff})),null,2));
}finally{await server.close()}
