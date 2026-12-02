import {mkdirSync,writeFileSync} from 'node:fs';
import {createServer} from 'vite';

const output='docs/previews/round-15a-mechanics-refinement';
mkdirSync(output,{recursive:true});
const server=await createServer({configFile:'./vite.config.ts',server:{middlewareMode:true},optimizeDeps:{noDiscovery:true,include:[]},appType:'custom',logLevel:'silent'});
try {
  const {auditArrowVisualClearance}=await server.ssrLoadModule('/src/game/rules.ts');
  const {segmentDistance,pointToPolylineDistance}=await server.ssrLoadModule('/src/game/geometry.ts');
  const {LAB_LEVELS}=await server.ssrLoadModule('/src/game/mechanicsLab/catalog.ts');
  const {assertLabSolvable,simulateLabMove,transitionLab,labFrame,validateLab}=await server.ssrLoadModule('/src/game/mechanicsLab/engine.ts');
  const {initialLabState,countdownValue}=await server.ssrLoadModule('/src/game/mechanicsLab/types.ts');
  const {labArrowSvg,labDevicesSvg}=await server.ssrLoadModule('/src/game/mechanicsLab/render.ts');
  const {boardGridMarkup}=await server.ssrLoadModule('/src/app/boardGrid.ts');
  const {BoardViewport}=await server.ssrLoadModule('/src/app/viewport.ts');
  const esc=(value)=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const wrap=(w,h,body)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" style="--paper:#f7f7f2;--arrow-ink:#30373e;--danger:#dc4c4c;--grid:#e9eae5"><rect width="100%" height="100%" fill="#f7f7f2"/><g font-family="system-ui" fill="#20272e">${body}</g></svg>`;
  const content=(level,state,moving,travel,red=false)=>{
    const movingId=moving?.id;
    const arrows=state.remaining.filter(id=>id!==movingId).map(id=>labArrowSvg([level.puzzle.arrows.find(a=>a.id===id).path])).join('');
    const motion=moving?labArrowSvg(labFrame(moving.move,travel),red,moving.move.kind==='absorbed'&&travel>=moving.move.routeLength-moving.move.bodyLength):'';
    return boardGridMarkup(level.puzzle.width,level.puzzle.height,false,level.puzzle.grid)+arrows+motion+labDevicesSvg(level,state);
  };
  const board=(level,state,w,h,moving,travel=0,red=false,ids=false)=>{
    const camera=new BoardViewport(level.puzzle.width,level.puzzle.height);
    camera.fitToContent({minX:-.55,minY:-.55,maxX:level.puzzle.width+.55,maxY:level.puzzle.height+.55},w,h,.07);
    const box=camera.viewBox;let labels='';
    if(ids)labels=state.remaining.filter(id=>id!==moving?.id).map(id=>{const arrow=level.puzzle.arrows.find(a=>a.id===id);const middle=arrow.path[Math.floor(arrow.path.length/2)];return `<text x="${middle.x+.12}" y="${middle.y-.12}" font-size=".28" font-weight="700" fill="#d74434" stroke="#f7f7f2" stroke-width=".045" paint-order="stroke">${esc(id)}</text>`;}).join('');
    return `<svg width="${w}" height="${h}" viewBox="${box.x} ${box.y} ${box.width} ${box.height}">${content(level,state,moving,travel,red)}${labels}</svg>`;
  };
  const metrics=[];
  for(const level of LAB_LEVELS) {
    validateLab(level);const started=performance.now();const audit=assertLabSolvable(level);const auditMs=+(performance.now()-started).toFixed(2);
    let state=initialLabState(level);const solution=[];
    for(const step of audit.witness) {const id=step.slice(0,step.indexOf(':'));const move=simulateLabMove(level,state,id);if(move.kind==='blocked')throw new Error(`${level.id}: witness became blocked at ${id}`);solution.push({arrowId:id,outcome:move.kind,portals:move.portals});state=transitionLab(state,id,move);}
    if(state.remaining.length)throw new Error(`${level.id}: witness did not clear the board`);
    const lengths=level.puzzle.arrows.map(a=>a.path.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-a.path[i].x,p.y-a.path[i].y),0));
    const closePairs=[];const blockerLinks=[];const collisionLevel={...level,devices:level.devices.filter(device=>device.kind!=='countdown')};
    for(let i=0;i<level.puzzle.arrows.length;i++)for(let j=i+1;j<level.puzzle.arrows.length;j++) {
      const a=level.puzzle.arrows[i],b=level.puzzle.arrows[j];let d=Infinity;
      for(let ai=1;ai<a.path.length;ai++)for(let bi=1;bi<b.path.length;bi++)d=Math.min(d,segmentDistance({a:a.path[ai-1],b:a.path[ai]},{a:b.path[bi-1],b:b.path[bi]}));
      if(d<=1.01)closePairs.push([a.id,b.id]);
      for(const [moving,obstacle] of [[a,b],[b,a]]) {
        const move=simulateLabMove(collisionLevel,{remaining:[moving.id,obstacle.id]},moving.id,0);
        if(move.kind==='blocked'&&move.blockedBy===obstacle.id)blockerLinks.push([moving.id,obstacle.id]);
      }
    }
    const clearance=level.puzzle.arrows.map(a=>auditArrowVisualClearance(a,level.puzzle.width,level.puzzle.height,level.puzzle.grid));
    const report={id:level.id,title:level.title,group:level.group,grid:[level.puzzle.width,level.puzzle.height],arrows:level.puzzle.arrows.length,devices:level.devices,routeLengthUnits:+lengths.reduce((a,b)=>a+b,0).toFixed(2),routeLengthDistribution:{short:lengths.filter(n=>n<=2).length,medium:lengths.filter(n=>n>2&&n<=6).length,long:lengths.filter(n=>n>6).length},initialLegalMoves:audit.initialActions,reachableStates:audit.states,successfulTransitions:audit.transitions,terminalStates:audit.terminalStates,deadlocks:audit.deadlocks.length,exact:true,auditMs,closeArrowPairs:closePairs.length,blockerLinks:blockerLinks.length,blockerEdges:blockerLinks,countdownUnlocks:audit.countdownUnlocks,portalWitnesses:audit.portalWitnesses,absorptionWitnesses:audit.absorptionWitnesses,minimumHeadTailClearance:+Math.min(...clearance.map(c=>c.minimumHeadTailSurfaceClearance)).toFixed(3),completeSolution:solution};
    metrics.push(report);
    const base=level.id;
    writeFileSync(`${output}/${base}-full.svg`,wrap(840,900,`<text x="30" y="35" font-size="24">${esc(level.title)}</text><g transform="translate(0 55)">${board(level,initialLabState(level),840,780,undefined)}</g><text x="30" y="885">${level.puzzle.width}×${level.puzzle.height} true grid · ${level.puzzle.arrows.length} arrows · static render</text>`));
    writeFileSync(`${output}/${base}-phone.svg`,wrap(390,844,`<text x="18" y="31" font-size="13" font-weight="700">MECHANICS LAB · ♥ ♥ ♥</text><text x="18" y="59" font-size="17">${esc(level.title)}</text><g transform="translate(0 88)">${board(level,initialLabState(level),390,690,undefined)}</g><text x="18" y="825" font-size="11">Static 390×844 render · not a Safari capture</text>`));
    writeFileSync(`${output}/${base}-devices.svg`,wrap(840,900,`<text x="30" y="35" font-size="22">${esc(level.title)} · device and arrow IDs</text><g transform="translate(0 55)">${board(level,initialLabState(level),840,780,undefined,0,false,true)}</g><text x="24" y="885" font-size="15">${level.devices.map(d=>`${esc(d.id)}: ${d.kind}${d.kind==='countdown'?` ${d.initialCount}`:''}`).join(' · ')}</text>`));
    writeFileSync(`${output}/${base}-audit.json`,JSON.stringify(report,null,2)+'\n');
  }
  const cards=LAB_LEVELS.map((level,i)=>`<g transform="translate(${(i%3)*400} ${Math.floor(i/3)*420})"><text x="14" y="26" font-size="17" font-weight="650">${String(i+1).padStart(2,'0')} · ${esc(level.title)}</text><text x="14" y="46" font-size="12">${level.puzzle.width}×${level.puzzle.height} · ${level.puzzle.arrows.length} arrows</text><g transform="translate(0 55)">${board(level,initialLabState(level),390,350,undefined)}</g></g>`).join('');
  writeFileSync(`${output}/overview.svg`,wrap(1200,1680,cards));

  const frames=[];
  const writeFrame=(name,title,level,state,moving,travel,red=false)=>{writeFileSync(`${output}/${name}.svg`,wrap(760,800,`<text x="22" y="30" font-size="18">${esc(title)}</text><g transform="translate(0 48)">${board(level,state,760,730,moving,travel,red)}</g>`));frames.push(`${name}.svg`);};
  for(const [id,sequence] of [['lab-countdown-001',['top-a','top-b','low-a','low-b','bottom']],['lab-countdown-002',['a','b','c','d','e','f']]]) {
    const level=LAB_LEVELS.find(l=>l.id===id);let state=initialLabState(level);writeFrame(`${id}-count-00`,`${level.title} · starting counts`,level,state,undefined,0);
    for(let index=0;index<sequence.length;index++){const arrowId=sequence[index];const move=simulateLabMove(level,state,arrowId);if(move.kind==='blocked')throw new Error(`${id}: invalid countdown preview action ${arrowId}`);state=transitionLab(state,arrowId,move);if((index+1)%1===0)writeFrame(`${id}-count-${String(index+1).padStart(2,'0')}`,`${level.title} · after ${index+1} successful removal${index?'s':''}`,level,state,undefined,0);}
  }
  for(const id of ['lab-portal-cardinal-001','lab-portal-diagonal-001']) {
    const level=LAB_LEVELS.find(l=>l.id===id);for(const [direction,arrowId] of Object.entries(level.portalDemonstrations??{})){const state=initialLabState(level),move=simulateLabMove(level,state,arrowId);if(move.kind==='blocked'||!move.portals.length)throw new Error(`${id}: portal direction ${direction} failed`);for(const fraction of [0,.25,.5,.75,1])writeFrame(`${id}-${direction}-${fraction*100}`,`${level.title} · ${direction} · ${(move.distance*fraction).toFixed(2)} travel units`,level,state,{id:arrowId,move},move.distance*fraction);}
  }
  {
    const level=LAB_LEVELS.find(l=>l.id==='lab-hole-001');let state=initialLabState(level);const clear=simulateLabMove(level,state,'b');state=transitionLab(state,'b',clear);const move=simulateLabMove(level,state,'a');if(move.kind!=='absorbed')throw new Error('Black-hole preview does not absorb its arrow');for(const fraction of [0,.25,.5,.75,1])writeFrame(`lab-hole-001-absorb-${fraction*100}`,`Into the Void · absorption · ${fraction*100}%`,level,state,{id:'a',move},move.distance*fraction);
  }
  {
    const level={id:'lab-portal-arrival-collision-preview',title:'Portal Arrival Collision',group:'Portals',purpose:'A destination arrow blocks emergence.',devices:[{id:'P',kind:'portal',at:{x:3,y:3},partner:'Q'},{id:'Q',kind:'portal',at:{x:6,y:3},partner:'P'}],puzzle:{number:1,width:10,height:7,grid:{spacing:1,origin:{x:0,y:0},pathOffset:0,includeOuterBoundary:true},arrows:[{id:'traveler',path:[{x:1,y:3},{x:2,y:3}]},{id:'arrival',path:[{x:8,y:3},{x:9,y:3}]}]}};
    validateLab(level);const state=initialLabState(level);const move=simulateLabMove(level,state,'traveler');if(move.kind!=='blocked'||move.blockedBy!=='arrival'||move.portals[0]!=='P')throw new Error('Portal arrival collision preview did not match the simulator');
    for(const fraction of [0,.5,1])writeFrame(`lab-portal-arrival-collision-${fraction*100}`,`Portal arrival blocked by arrow · ${fraction*100}% of last-safe movement`,level,state,{id:'traveler',move},move.distance*fraction,true);
  }
  {
    const level=LAB_LEVELS.find(l=>l.id==='lab-combined-all-001');let state=initialLabState(level);writeFrame('lab-combined-all-001-chain-00','Beyond the Block · portal approach blocked at 3',level,state,undefined,0);
    for(const id of ['g02','g03','hole-relay']){const move=simulateLabMove(level,state,id);if(move.kind==='blocked')throw new Error(`Combined preview action ${id} blocked`);state=transitionLab(state,id,move);writeFrame(`lab-combined-all-001-chain-${state.remaining.length}`,`Beyond the Block · ${id} ${move.kind} · blocker ${countdownValue(level,state,level.devices.find(d=>d.id==='count-3'))}`,level,state,undefined,0);}
    const move=simulateLabMove(level,state,'portal-seeker');if(move.kind!=='absorbed'||!move.portals.length)throw new Error('Combined portal-to-hole sequence failed');for(const fraction of [0,.25,.5,.75,1])writeFrame(`lab-combined-all-001-portal-hole-${fraction*100}`,`Beyond the Block · portal → hole · ${fraction*100}%`,level,state,{id:'portal-seeker',move},move.distance*fraction);
  }

  writeFileSync(`${output}/audits.json`,JSON.stringify(metrics,null,2)+'\n');
  writeFileSync(`${output}/README.md`,[
    '# Round 15A Mechanics Lab previews','',
    'All images are static SVG renders using the frozen lab coordinates, production grid renderer, device renderer, `labFrame`, and current fit-to-frame logic. They are not Safari captures or physical iPhone screenshots.','',
    '[Contact sheet](overview.svg) · [Exact audit and movement report](audits.json) · [Combined mechanic sequence](lab-combined-all-001-chain-00.svg)','',
    '## Playable experiment previews','',
    ...LAB_LEVELS.map(level=>`- **${level.title}** — ${level.puzzle.width}×${level.puzzle.height}, ${level.puzzle.arrows.length} arrows: [full](${level.id}-full.svg), [390×844](${level.id}-phone.svg), [IDs/devices](${level.id}-devices.svg), [audit](${level.id}-audit.json)`),'',
    '## Countdown movement','',
    '- [Countdown 5: starting state](lab-countdown-001-count-00.svg)',
    '- [Double Block: after three removals](lab-countdown-002-count-03.svg)',
    '- [Double Block: after six removals](lab-countdown-002-count-06.svg)','',
    '## Portal and absorption frames','',
    ...frames.filter(name=>name.includes('portal-cardinal')||name.includes('portal-diagonal')||name.includes('portal-arrival-collision')||name.includes('absorb-')||name.includes('portal-hole')).map(name=>`- [${name}](${name})`),''
  ].join('\n'));
  console.log(metrics.map(({id,arrows,reachableStates,successfulTransitions,initialLegalMoves,auditMs,deadlocks})=>({id,arrows,reachableStates,successfulTransitions,initialLegalMoves,auditMs,deadlocks})));
} finally { await server.close(); }
