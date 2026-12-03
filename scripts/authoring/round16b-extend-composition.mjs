import { createServer } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';

const input = process.argv[2];
const seed = Number(process.argv[3] ?? 1);
const lengths = (process.argv[4] ?? '6,5,4,3').split(',').map(Number);
const output = process.argv[5] ?? 'docs/round16b-extended-candidate.json';
if (!input) throw new Error('Usage: node scripts/authoring/round16b-extend-composition.mjs <candidate-report.json> <seed> <comma-separated-edge-counts> [output.json]');
const inputData = JSON.parse(readFileSync(input, 'utf8'));
const record = inputData.records?.find((item) => item.puzzle)
  ?? (inputData.level?.arrows ? { puzzle: inputData.level, witness: inputData.witness } : undefined)
  ?? (inputData.puzzle?.arrows ? { puzzle: inputData.puzzle, witness: inputData.witness } : undefined);
if (!record?.puzzle) throw new Error(`No route composition in ${input}`);
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [rules, geometry, audit, quality] = await Promise.all([
    server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/geometry.ts'),
    server.ssrLoadModule('/src/game/stateAudit.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
  ]);
  const grid = record.puzzle.grid ?? { spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true };
  let level = { ...record.puzzle, grid, arrows: record.puzzle.arrows.map((arrow) => ({ ...arrow, path: arrow.path.map((point) => ({ ...point })) })) };
  let witness = [...(record.witness ?? audit.auditBlockerGraph(level).removalSequence)];
  const random = seededRandom(seed);
  const directions = [{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1},{x:1,y:1},{x:1,y:-1},{x:-1,y:1},{x:-1,y:-1}];
  const added = [];
  const idPrefix = level.arrows[0]?.id?.replace(/-\d+$/, '') ?? `r${level.number}`;
  for (let index = 0; index < lengths.length; index++) {
    const ranked = [];
    for (let attempt = 0; attempt < 600; attempt++) {
      const path = route(level.width, level.height, lengths[index], random, directions);
      if (!path) continue;
      const arrow = { id: `${idPrefix}-${String(level.arrows.length + 1).padStart(2, '0')}`, path };
      try { rules.validateArrow(arrow, level.width, level.height, level.number, grid); } catch { continue; }
      if (level.arrows.some((other) => geometry.arrowsCollide(arrow, other, 0, 0))) continue;
      if (!rules.simulateMove(arrow, [], level.width, level.height, grid).ok) continue;
      const score = localScore(arrow, level, geometry, index) + routeTurns(path) * .45;
      ranked.push({ arrow, score });
    }
    ranked.sort((a,b)=>b.score-a.score);
    let best;
    for(const candidate of ranked.slice(0,12)){
      const trial={...level,arrows:[...level.arrows,candidate.arrow]};
      const proof=audit.auditBlockerGraph(trial);
      if(proof.completeGuarantee&&proof.removalSequence.length===trial.arrows.length){best={...candidate,proof};break;}
    }
    if (!best) break;
    level = { ...level, arrows: [...level.arrows, best.arrow] };
    witness = [...best.proof.removalSequence];
    added.push({ id: best.arrow.id, requestedEdges: lengths[index], score: +best.score.toFixed(3), path: best.arrow.path });
  }
  const lab = { id: 'design-refined-candidate', title: 'Refined independent-route composition', group: 'Candidate comparison', purpose: 'Local route extensions fill open regions around frozen independent routes.', puzzle: level, devices: [] };
  const certificate = audit.auditBlockerGraph(level);
  const replay = witness.map((id, index) => {
    const arrow = level.arrows.find((entry) => entry.id === id);
    const obstacles = witness.slice(index + 1).map((remaining) => level.arrows.find((entry) => entry.id === remaining));
    return { id, legal: rules.simulateMove(arrow, obstacles, level.width, level.height, grid).ok };
  });
  const dependencies = quality.analyzeDependencies(lab);
  const result = { schema:'round16b-local-refinement-v1', source:input, sourceSeed:record.seed, seed, requestedLengths:lengths, added, level, witness, certificate, replay, dependencies, geometry:quality.routeMetrics(level) };
  if (!certificate.completeGuarantee || replay.some((move)=>!move.legal) || added.length !== lengths.length) result.rejected = 'incomplete local extension or certificate failure';
  writeFileSync(output,`${JSON.stringify(result,null,2)}\n`);
  console.log(JSON.stringify({seed,added:added.map(({id,requestedEdges,score})=>({id,requestedEdges,score})),arrows:level.arrows.length,coverage:result.geometry.cellCoverage,neighbors:result.geometry.meanDistinctNeighborsPerArrow,dependencyEdges:dependencies.edgeCount,dependencyDepth:dependencies.dependencyDepth,initialLegalMoves:certificate.initialLegalMoves.length,complete:certificate.completeGuarantee&&replay.every((entry)=>entry.legal),rejected:result.rejected},null,2));
} finally { await server.close(); }

function route(width,height,edges,random,directions){
  const candidates=[];
  for(let y=1;y<height;y++)for(let x=1;x<width;x++)candidates.push({x,y});
  const head=candidates[Math.floor(random()*candidates.length)];
  for(const exit of shuffle(directions,random)){
    const inward={x:head.x-exit.x,y:head.y-exit.y};
    if(inward.x<0||inward.x>width||inward.y<0||inward.y>height)continue;
    const backwards=[head,inward],visited=new Set([key(head),key(inward)]);
    while(backwards.length<=edges){
      const current=backwards.at(-1),previous=backwards.at(-2);
      let choices=shuffle(directions,random).map(step=>({x:current.x+step.x,y:current.y+step.y})).filter(point=>point.x>=0&&point.x<=width&&point.y>=0&&point.y<=height&&!visited.has(key(point)));
      if(!choices.length)break;
      const prior={x:current.x-previous.x,y:current.y-previous.y};
      const turns=choices.filter(point=>point.x-current.x!==prior.x||point.y-current.y!==prior.y);
      if(turns.length&&random()<.68)choices=turns;
      const next=choices[Math.floor(random()*choices.length)];backwards.push(next);visited.add(key(next));
    }
    if(backwards.length-1===edges)return backwards.reverse();
  }
}
function localScore(candidate,level,geometry,index){
  const neighbors=new Set();let close=0,bend=0;
  for(const other of level.arrows){let nearest=Infinity;for(let i=1;i<candidate.path.length;i++)for(let j=1;j<other.path.length;j++){
    const gap=geometry.segmentDistance({a:candidate.path[i-1],b:candidate.path[i]},{a:other.path[j-1],b:other.path[j]});nearest=Math.min(nearest,gap);if(gap<=1.25){close++;if(i>1||j>1)bend++;}}
    if(nearest<=1.5)neighbors.add(other.id);
  }
  const coverage=regionCoverage(candidate,level);const newly=coverage.filter((region)=>!level.arrows.some((arrow)=>regionCoverage(arrow,level).includes(region))).length;
  return neighbors.size*1.8+Math.min(close,22)*.08+Math.min(bend,18)*.07+newly*1.5+index*.03;
}
function regionCoverage(arrow,level){const regions=new Set();for(const point of arrow.path)regions.add(`${Math.min(3,Math.floor(point.x/level.width*4))}:${Math.min(3,Math.floor(point.y/level.height*4))}`);return [...regions];}
function routeTurns(path){return path.slice(2).reduce((sum,point,index)=>sum+Number(path[index+1].x-path[index].x!==point.x-path[index+1].x||path[index+1].y-path[index].y!==point.y-path[index+1].y),0);}
function key(point){return `${point.x},${point.y}`;}
function shuffle(items,random){const output=[...items];for(let index=output.length-1;index>0;index--){const j=Math.floor(random()*(index+1));[output[index],output[j]]=[output[j],output[index]];}return output;}
function seededRandom(seed){let value=seed>>>0;return()=>{value+=0x6d2b79f5;let mixed=value;mixed=Math.imul(mixed^(mixed>>>15),mixed|1);mixed^=mixed+Math.imul(mixed^(mixed>>>7),mixed|61);return((mixed^(mixed>>>14))>>>0)/4294967296;};}
