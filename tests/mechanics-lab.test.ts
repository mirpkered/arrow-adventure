import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {LAB_LEVELS} from '../src/game/mechanicsLab/catalog';
import {auditLab,assertLabSolvable,simulateLabMove,transitionLab,labFrame,validateLab} from '../src/game/mechanicsLab/engine';
import {countdownValue,initialLabState,type Device,type LabLevel} from '../src/game/mechanicsLab/types';
import {labDevicesSvg} from '../src/game/mechanicsLab/render';
import {exitDirection,nearestArrowAt} from '../src/game/rules';
import {BoardViewport} from '../src/app/viewport';

function byId(id:string){const level=LAB_LEVELS.find((entry)=>entry.id===id);if(!level)throw new Error(`Missing experiment ${id}`);return level;}
function brute(level:LabLevel){
 const first=initialLabState(level),key=(s:{remaining:string[]})=>JSON.stringify([...s.remaining].sort());const queue=[first];const seen=new Set([key(first)]);let transitions=0,initialActions=0;
 for(let i=0;i<queue.length;i++){const state=queue[i];for(const id of state.remaining){const move=simulateLabMove(level,state,id);if(move.kind==='blocked')continue;const next=transitionLab(state,id,move);transitions++;if(i===0)initialActions++;const serialized=key(next);if(!seen.has(serialized)){seen.add(serialized);queue.push(next);}}}
 return {states:seen.size,transitions,initialActions};
}

describe('Round 15A Mechanics Lab exact content',()=>{
 it('publishes ten unique experiments in four groups with no gates or switches',()=>{
  expect(LAB_LEVELS).toHaveLength(10);expect(new Set(LAB_LEVELS.map((level)=>level.id)).size).toBe(10);
  expect(new Set(LAB_LEVELS.map((level)=>level.group))).toEqual(new Set(['Countdown Blockers','Portals','Black Holes','Combined Mechanics']));
  expect(JSON.stringify(LAB_LEVELS)).not.toMatch(/"kind":"(?:gate|switch)"/);
  expect(createHash('sha256').update(JSON.stringify(LAB_LEVELS)).digest('hex')).toBe('76dcc9fb05625b4def731f0821854b6c37f5f4fe1ddbdd95acd4431f10c59a01');
  for(const level of LAB_LEVELS)expect(level.puzzle.arrows.length).toBeGreaterThan(0);
 });

 it.each(LAB_LEVELS)('$id has an exact complete reachable-state certificate',level=>{
  const result=assertLabSolvable(level);expect(result.exact).toBe(true);expect(result.deadlocks).toEqual([]);expect(result.terminalStates).toBe(1);expect(result.witness).toHaveLength(level.puzzle.arrows.length);expect(result.states).toBeGreaterThan(0);
 });

 it('fits every lab board and preserves nearest-arrow hit testing at phone and desktop viewports',()=>{
  const sizes=[[320,568],[390,844],[430,932],[1280,800]] as const;
  for(const level of LAB_LEVELS)for(const [pixelWidth,pixelHeight] of sizes){
   const bounds={minX:-.45,minY:-.45,maxX:level.puzzle.width+.45,maxY:level.puzzle.height+.45};const viewport=new BoardViewport(level.puzzle.width,level.puzzle.height);
   viewport.fitToContent(bounds,pixelWidth,pixelHeight,.07);const fitted=viewport.viewBox;
   expect(fitted.x).toBeLessThanOrEqual(bounds.minX);expect(fitted.x+fitted.width).toBeGreaterThanOrEqual(bounds.maxX);expect(fitted.y).toBeLessThanOrEqual(bounds.minY);expect(fitted.y+fitted.height).toBeGreaterThanOrEqual(bounds.maxY);
   expect(fitted.width/fitted.height).toBeCloseTo(pixelWidth/pixelHeight,6);
   const arrow=level.puzzle.arrows[0],a=arrow.path[0],b=arrow.path[1],boardPoint={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
   const screen={x:(boardPoint.x-fitted.x)/fitted.width*pixelWidth,y:(boardPoint.y-fitted.y)/fitted.height*pixelHeight};
   const mapped={x:screen.x/pixelWidth*fitted.width+fitted.x,y:screen.y/pixelHeight*fitted.height+fitted.y};
   expect(nearestArrowAt(mapped,level.puzzle.arrows,.75,0)).toBe(arrow.id);
   viewport.zoomAt(2,{x:level.puzzle.width/2,y:level.puzzle.height/2});viewport.panBy(100,100);expect(viewport.scale).toBe(2);viewport.restoreFit();expect(viewport.viewBox).toEqual(fitted);
  }
 });

 it.each(['lab-countdown-001','lab-countdown-002','lab-portal-cardinal-001','lab-portal-diagonal-001','lab-hole-001'])('accelerated exact state graph matches direct simulator enumeration for %s',id=>{
  const level=byId(id);const direct=brute(level);const accelerated=auditLab(level);
  expect(accelerated.states).toBe(direct.states);expect(accelerated.transitions).toBe(direct.transitions);expect(accelerated.initialActions).toBe(direct.initialActions);
 });

 it('blocks the Countdown 5 route, preserves the value on failure, then opens it after five successful removals',()=>{
  const level=byId('lab-countdown-001');let state=initialLabState(level);const blocker=level.devices.find((device)=>device.kind==='countdown')!;
  const failed=simulateLabMove(level,state,'locked');expect(failed.kind).toBe('blocked');expect(transitionLab(state,'locked',failed)).toEqual(state);expect(countdownValue(level,state,blocker as Extract<typeof blocker,{kind:'countdown'}>)).toBe(5);
  for(const id of ['top-a','top-b','low-a','low-b','bottom']){const move=simulateLabMove(level,state,id);expect(move.kind).not.toBe('blocked');state=transitionLab(state,id,move);}
  expect(countdownValue(level,state,blocker as Extract<typeof blocker,{kind:'countdown'}>)).toBe(0);
  expect(simulateLabMove(level,state,'locked').kind).toBe('exit');expect(state.remaining).toContain('locked');
 });

 it('advances multiple blocker values globally at different successful-removal milestones',()=>{
  const level=byId('lab-countdown-002');let state=initialLabState(level);const blockers=level.devices.filter((device)=>device.kind==='countdown');
  const remove=(id:string)=>{const move=simulateLabMove(level,state,id);expect(move.kind).not.toBe('blocked');state=transitionLab(state,id,move);};
  for(const id of ['a','b','c'])remove(id);
  expect(countdownValue(level,state,blockers[0] as Extract<typeof blockers[number],{kind:'countdown'}>)).toBe(0);
  expect(countdownValue(level,state,blockers[1] as Extract<typeof blockers[number],{kind:'countdown'}>)).toBe(3);
  for(const id of ['d','e','f'])remove(id);
  expect(countdownValue(level,state,blockers[1] as Extract<typeof blockers[number],{kind:'countdown'}>)).toBe(0);
 });

 it('rejects unreachable, zero, noninteger and decorative countdown definitions',()=>{
  const original=byId('lab-countdown-001');
  const bad=structuredClone(original);const device=bad.devices[0];if(device.kind==='countdown')device.initialCount=bad.puzzle.arrows.length;expect(()=>validateLab(bad)).toThrow(/cannot reach zero/);
  const zero=structuredClone(original);if(zero.devices[0].kind==='countdown')zero.devices[0].initialCount=0;expect(()=>validateLab(zero)).toThrow(/positive integer/);
  const fractional=structuredClone(original);if(fractional.devices[0].kind==='countdown')fractional.devices[0].initialCount=2.5;expect(()=>validateLab(fractional)).toThrow(/positive integer/);
  const decorative=structuredClone(original);if(decorative.devices[0].kind==='countdown')decorative.devices[0].at={x:3,y:4};expect(()=>validateLab(decorative)).toThrow(/does not obstruct/);
 });

 it('accepts only one reciprocal portal pair and terminates after one transport',()=>{
  const extra=structuredClone(byId('lab-portal-cardinal-001'));extra.devices.push({id:'R',kind:'portal',at:{x:1,y:8},partner:'S'},{id:'S',kind:'portal',at:{x:8,y:1},partner:'R'});expect(()=>validateLab(extra)).toThrow(/one reciprocal portal pair/);
  const route=structuredClone(byId('lab-portal-diagonal-001'));route.puzzle.arrows=[{id:'loop',path:[{x:2,y:2},{x:3,y:3}]}];route.devices=[{id:'P',kind:'portal',at:{x:4,y:4},partner:'Q'},{id:'Q',kind:'portal',at:{x:1,y:1},partner:'P'}];
  const move=simulateLabMove(route,initialLabState(route),'loop');expect(move.kind).toBe('blocked');expect(move.blockedBy).toBe('portal-loop:P');expect(move.portals).toEqual(['P']);expect(move.distance).toBeLessThan(50);expect(()=>validateLab(route)).toThrow(/Nonterminating portal route/);
 });

 it('reports an impossible countdown dependency with an explicit deadlock witness',()=>{
  const level=structuredClone(byId('lab-countdown-001'));level.puzzle.width=8;level.puzzle.height=8;
  level.puzzle.arrows=[
   {id:'free-a',path:[{x:0,y:0},{x:1,y:0}]},{id:'free-b',path:[{x:0,y:6},{x:1,y:6}]},
   {id:'locked-left',path:[{x:0,y:3},{x:1,y:3},{x:2,y:3}]},{id:'locked-right',path:[{x:7,y:3},{x:6,y:3},{x:5,y:3}]},
  ];level.devices=[{id:'count-3',kind:'countdown',at:{x:4,y:3},initialCount:3}];
  const audit=auditLab(level);expect(audit.initialActions).toBe(2);expect(audit.deadlocks.length).toBeGreaterThan(0);expect(audit.deadlocks.some((entry)=>entry.state.remaining.length===2&&entry.witness.length===2&&entry.state.remaining.includes('locked-left')&&entry.state.remaining.includes('locked-right'))).toBe(true);expect(()=>assertLabSolvable(level)).toThrow(/reachable deadlock state/);
 });

 it.each(['lab-portal-cardinal-001','lab-portal-diagonal-001'])('%s demonstrates four direction-preserving portal entries',id=>{
  const level=byId(id);expect(Object.keys(level.portalDemonstrations??{})).toHaveLength(4);
  for(const [direction,idOfArrow] of Object.entries(level.portalDemonstrations??{})){
   const move=simulateLabMove(level,initialLabState(level),idOfArrow);expect(move.kind).not.toBe('blocked');expect(move.portals.length).toBeGreaterThan(0);
   const vector=exitDirection(level.puzzle.arrows.find((arrow)=>arrow.id===idOfArrow)!);const actual=({'1,0':'east','-1,0':'west','0,-1':'north','0,1':'south','1,-1':'northeast','-1,-1':'northwest','1,1':'southeast','-1,1':'southwest'} as Record<string,string>)[`${Math.sign(vector.x)},${Math.sign(vector.y)}`];expect(actual).toBe(direction);
   const entrance=level.devices.find((device)=>device.kind==='portal'&&device.id===move.portals[0])!;const partner=level.devices.find((device)=>device.kind==='portal'&&device.id===(entrance as Extract<typeof entrance,{kind:'portal'}>).partner)!;
   const seam=move.segments.findIndex((segment)=>Math.hypot(segment.b.x-entrance.at.x,segment.b.y-entrance.at.y)<1e-7);expect(seam).toBeGreaterThanOrEqual(0);const after=move.segments[seam+1]!;expect(Math.hypot(after.a.x-partner.at.x,after.a.y-partner.at.y)).toBeLessThan(1e-7);expect(Math.sign(after.b.x-after.a.x)).toBe(Math.sign(vector.x));expect(Math.sign(after.b.y-after.a.y)).toBe(Math.sign(vector.y));
   let split=false;for(let travel=0;travel<=move.distance;travel+=.1)if(labFrame(move,travel).length>1)split=true;expect(split).toBe(true);
  }
 });

 it('preserves the original black-hole puzzle and absorbs only head-first',()=>{
  const level=byId('lab-hole-001');let state=initialLabState(level);expect(simulateLabMove(level,state,'a').kind).toBe('blocked');
  const clear=simulateLabMove(level,state,'b');expect(clear.kind).toBe('exit');state=transitionLab(state,'b',clear);
  const absorbed=simulateLabMove(level,state,'a');expect(absorbed.kind).toBe('absorbed');state=transitionLab(state,'a',absorbed);expect(state.remaining).toEqual(['c']);
 });

 it('absorbs legal diagonal head-first entry and keeps device footprints readable at double-digit counts',()=>{
  const diagonal:LabLevel={id:'test-diagonal-hole',title:'test',group:'Black Holes',purpose:'test',devices:[{id:'void',kind:'hole',at:{x:5,y:5}}],puzzle:{number:1,width:6,height:6,grid:{spacing:1,origin:{x:0,y:0},pathOffset:0,includeOuterBoundary:true},arrows:[{id:'diag',path:[{x:1,y:1},{x:2,y:2}]}]}};
  expect(simulateLabMove(diagonal,initialLabState(diagonal),'diag').kind).toBe('absorbed');
  const countdownLevel=structuredClone(byId('lab-countdown-001'));const count=countdownLevel.devices[0];if(count.kind==='countdown')count.initialCount=10;expect(labDevicesSvg(countdownLevel,initialLabState(countdownLevel))).toContain('>10</text>');
 });

 it('stops before a countdown obstacle that lies ahead of a black hole, then absorbs after unlock',()=>{
  const level:LabLevel={id:'test-countdown-before-hole',title:'test',group:'Combined Mechanics',purpose:'test',devices:[{id:'count',kind:'countdown',at:{x:3,y:2},initialCount:1},{id:'void',kind:'hole',at:{x:5,y:2}}],puzzle:{number:1,width:6,height:6,grid:{spacing:1,origin:{x:0,y:0},pathOffset:0,includeOuterBoundary:true},arrows:[{id:'seeker',path:[{x:1,y:2},{x:2,y:2}]},{id:'free',path:[{x:0,y:0},{x:1,y:0}]}]}};
  expect(()=>validateLab(level)).not.toThrow();let state=initialLabState(level);const blocked=simulateLabMove(level,state,'seeker');expect(blocked.kind).toBe('blocked');expect(blocked.blockedBy).toBe('count');expect(blocked.collision).toEqual({kind:'countdown',id:'count'});
  const clear=simulateLabMove(level,state,'free');state=transitionLab(state,'free',clear);expect(countdownValue(level,state,level.devices[0] as Extract<Device,{kind:'countdown'}>)).toBe(0);
  const absorbed=simulateLabMove(level,state,'seeker');expect(absorbed.kind).toBe('absorbed');expect(absorbed.blockedBy).toBeUndefined();expect(assertLabSolvable(level).deadlocks).toEqual([]);
 });

 it('rejects an obstructed portal emergence instead of transporting through an arrow',()=>{
  const level:LabLevel={id:'test-portal-arrival-collision',title:'test',group:'Portals',purpose:'test',devices:[{id:'P',kind:'portal',at:{x:3,y:3},partner:'Q'},{id:'Q',kind:'portal',at:{x:6,y:3},partner:'P'}],puzzle:{number:1,width:10,height:7,grid:{spacing:1,origin:{x:0,y:0},pathOffset:0,includeOuterBoundary:true},arrows:[{id:'traveler',path:[{x:1,y:3},{x:2,y:3}]},{id:'arrival',path:[{x:8,y:3},{x:9,y:3}]}]}};
  expect(()=>validateLab(level)).not.toThrow();const move=simulateLabMove(level,initialLabState(level),'traveler');expect(move.kind).toBe('blocked');expect(move.blockedBy).toBe('arrival');expect(move.collision).toEqual({kind:'arrow',id:'arrival'});expect(move.portals).toEqual(['P']);expect(move.distance).toBeLessThan(move.routeLength);
 });

 it('counts a portal-assisted successful exit once, but portal travel is not a separate removal',()=>{
  const level:LabLevel={id:'test-portal-countdown',title:'test',group:'Combined Mechanics',purpose:'test',devices:[{id:'count',kind:'countdown',at:{x:9,y:2},initialCount:2},{id:'P',kind:'portal',at:{x:3,y:4},partner:'Q'},{id:'Q',kind:'portal',at:{x:6,y:4},partner:'P'}],puzzle:{number:1,width:10,height:8,grid:{spacing:1,origin:{x:0,y:0},pathOffset:0,includeOuterBoundary:true},arrows:[{id:'locked',path:[{x:7,y:2},{x:8,y:2}]},{id:'traveler',path:[{x:1,y:4},{x:2,y:4}]},{id:'free',path:[{x:0,y:0},{x:1,y:0}]}]}};
  expect(()=>validateLab(level)).not.toThrow();let state=initialLabState(level);const counter=level.devices.find((device)=>device.kind==='countdown') as Extract<Device,{kind:'countdown'}>;
  expect(simulateLabMove(level,state,'locked').kind).toBe('blocked');const free=simulateLabMove(level,state,'free');state=transitionLab(state,'free',free);expect(countdownValue(level,state,counter)).toBe(1);
  const travel=simulateLabMove(level,state,'traveler');expect(travel.kind).toBe('exit');expect(travel.portals).toEqual(['P']);expect(state.remaining).toContain('traveler');
  const removedBefore=level.puzzle.arrows.length-state.remaining.length;state=transitionLab(state,'traveler',travel);expect(level.puzzle.arrows.length-state.remaining.length).toBe(removedBefore+1);expect(countdownValue(level,state,counter)).toBe(0);expect(simulateLabMove(level,state,'locked').kind).toBe('exit');
  const audit=assertLabSolvable(level);expect(audit.deadlocks).toEqual([]);expect(audit.terminalStates).toBe(1);
 });

 it('uses a hole absorption to open a counted portal route, then counts portal-to-hole absorption once',()=>{
  const level=byId('lab-combined-all-001');let state=initialLabState(level);const initial=level.devices.find((device)=>device.kind==='countdown'&&device.id==='count-3')!;
  expect(simulateLabMove(level,state,'portal-seeker').blockedBy).toBe('count-3');
  const ordinary=simulateLabMove(level,state,'g02');expect(ordinary.kind).not.toBe('blocked');state=transitionLab(state,'g02',ordinary);
  const absorbed=simulateLabMove(level,state,'g03');expect(absorbed.kind).toBe('absorbed');state=transitionLab(state,'g03',absorbed);
  const firstAbsorption=simulateLabMove(level,state,'hole-relay');expect(firstAbsorption.kind).toBe('absorbed');state=transitionLab(state,'hole-relay',firstAbsorption);
  expect(countdownValue(level,state,initial as Extract<typeof initial,{kind:'countdown'}>)).toBe(0);
  const portalMove=simulateLabMove(level,state,'portal-seeker');expect(portalMove.kind).toBe('absorbed');expect(portalMove.portals).toContain('P');
  const remainingBefore=state.remaining.length;state=transitionLab(state,'portal-seeker',portalMove);expect(state.remaining).toHaveLength(remainingBefore-1);expect(countdownValue(level,state,initial as Extract<typeof initial,{kind:'countdown'}>)).toBe(0);
  const holeLevel=byId('lab-combined-countdown-hole-001');let holeState=initialLabState(holeLevel);const before=holeState.remaining.length;
  const arrow=holeLevel.puzzle.arrows.find((candidate)=>candidate.id==='g12')!;const holeMove=simulateLabMove(holeLevel,holeState,arrow.id);expect(holeMove.kind).toBe('absorbed');holeState=transitionLab(holeState,arrow.id,holeMove);expect(holeState.remaining.length).toBe(before-1);
 });

 it('keeps lab experiments isolated while the permanent campaign adds its validated mechanic chapter',()=>{
  const data=JSON.parse(readFileSync(new URL('../src/game/adventure-catalog.json',import.meta.url),'utf8'));
  expect(data.levels).toHaveLength(20);
  expect(data.levels.slice(0,11).map(({id}:{id:string})=>id)).toEqual(Array.from({length:11},(_,index)=>`first-flight-${String(index+1).padStart(3,'0')}`));
  expect(data.levels.slice(11).every(({devices}:{devices:unknown[]})=>devices.length>0)).toBe(true);
 });
});
