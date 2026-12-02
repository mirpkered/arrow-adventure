import {describe,it,expect} from 'vitest';
import {LAB_LEVELS} from '../src/game/mechanicsLab/catalog';
import {auditLab,simulateLabMove,transitionLab,labFrame} from '../src/game/mechanicsLab/engine';
import {initialLabState} from '../src/game/mechanicsLab/types';
describe('exact Mechanics Lab rules',()=>{
 it.each(LAB_LEVELS)('$id has a complete exact all-state certificate',level=>{
  const audit=auditLab(level);expect(audit.deadlocks).toEqual([]);expect(audit.wins).toBeGreaterThan(0);expect(audit.witness?.length).toBeGreaterThanOrEqual(level.puzzle.arrows.length);
 });
 it('keeps portal geometry disconnected and switch activation non-removing',()=>{
  const level=LAB_LEVELS[11];let state=initialLabState(level);const activation=simulateLabMove(level,state,'a');expect(activation.kind).toBe('activated');state=transitionLab(state,'a',activation);expect(state.remaining).toContain('a');expect(state.activated).toEqual(['switch']);
  const block=simulateLabMove(level,state,'a');expect(block.kind).toBe('blocked');expect(transitionLab(state,'a',block)).toEqual(state);
  for(const id of ['c','d','b'])state=transitionLab(state,id,simulateLabMove(level,state,id));const move=simulateLabMove(level,state,'a');expect(move.kind).toBe('absorbed');expect(move.portals).toEqual(['P']);expect(labFrame(move,2.5).length).toBeGreaterThan(1);
 });
});
import {validateLab} from '../src/game/mechanicsLab/engine';
import type {LabLevel} from '../src/game/mechanicsLab/types';
import {BoardViewport} from '../src/app/viewport';
import {labArrowSvg,labDevicesSvg} from '../src/game/mechanicsLab/render';
const clone=(index:number):LabLevel=>structuredClone(LAB_LEVELS[index]);
it('fixed blockers stop the full swept envelope and never disappear',()=>{
 const level=clone(0);level.puzzle.arrows=[level.puzzle.arrows[0]];level.devices[0].at={x:4,y:2};
 const state=initialLabState(level),move=simulateLabMove(level,state,'a');expect(move.kind).toBe('blocked');expect(move.blockedBy).toBe('stone');expect(move.distance).toBeLessThan(2);expect(move.distance).toBeGreaterThan(1);
 expect(transitionLab(state,'a',move)).toEqual(state);expect(auditLab(level).deadlocks.length).toBeGreaterThan(0);
});
it('respects collision ordering before a hole and absorbs only head-first',()=>{
 const level=clone(2),state=initialLabState(level);expect(simulateLabMove(level,state,'a').kind).toBe('blocked');
 state.remaining=state.remaining.filter(id=>id!=='b');const move=simulateLabMove(level,state,'a');expect(move.kind).toBe('absorbed');expect(labFrame(move,move.distance)).toEqual([]);
 level.devices[0].at={x:5,y:3};expect(simulateLabMove(level,state,'a').kind).toBe('exit');
 level.devices[0].at={x:5,y:2};level.devices.push({id:'wall',kind:'blocker',at:{x:3,y:2}});expect(simulateLabMove(level,state,'a').blockedBy).toBe('wall');
});
it('holes remain available for multiple arrows',()=>{
 const level=clone(2);level.puzzle.arrows=[{id:'a',path:[{x:0,y:2},{x:1,y:2}]},{id:'b',path:[{x:3,y:0},{x:3,y:1}]}];level.devices[0].at={x:3,y:2};
 let s=initialLabState(level);for(const id of ['a','b']){const m=simulateLabMove(level,s,id);expect(m.kind).toBe('absorbed');s=transitionLab(s,id,m);}expect(s.remaining).toEqual([]);expect(level.devices).toHaveLength(1);
});
it('portal arrival checks blockers and repeated pairs terminate with an explicit error',()=>{
 const level=clone(5);let s=initialLabState(level);expect(simulateLabMove(level,s,'a').kind).toBe('blocked');s.remaining=['a'];
 level.devices.push({id:'wall',kind:'blocker',at:{x:4,y:5}});expect(simulateLabMove(level,s,'a').blockedBy).toBe('wall');
 const loop=clone(5);loop.devices=[{id:'P',kind:'portal',at:{x:3,y:2},partner:'Q'},{id:'Q',kind:'portal',at:{x:0,y:2},partner:'P'}];expect(()=>simulateLabMove(loop,{remaining:['a'],activated:[]},'a')).toThrow(/loop/);
});
it('portal jump portions preserve compass direction without connecting endpoints',()=>{
 const level=clone(7),s={remaining:['a'],activated:[]};const move=simulateLabMove(level,s,'a');expect(move.portals).toEqual(['P','R']);
 for(let t=0;t<move.distance;t+=.1){const parts=labFrame(move,t);for(const p of parts)for(let i=1;i<p.length;i++)expect(p[i].y===p[i-1].y||p[i].x===p[i-1].x).toBe(true);}
});
it('directional gates reject the wrong direction and switches latch only on a successful action',()=>{
 const level=clone(8),s={remaining:['a'],activated:[]};expect(simulateLabMove(level,s,'a').kind).toBe('exit');const gate=level.devices[0];if(gate.kind==='gate')gate.direction={x:-1,y:0};expect(simulateLabMove(level,s,'a').kind).toBe('blocked');
 const switched=clone(9);let state=initialLabState(switched);const activation=simulateLabMove(switched,state,'a');expect(activation.kind).toBe('activated');state=transitionLab(state,'a',activation);expect(state.remaining).toHaveLength(3);expect(simulateLabMove(switched,state,'a').kind).toBe('blocked');
 state.remaining=['a'];expect(simulateLabMove(switched,state,'a').kind).toBe('exit');expect(initialLabState(switched).activated).toEqual([]);
 switched.devices.push({id:'wall',kind:'blocker',at:{x:3,y:2}});const blocked=simulateLabMove(switched,initialLabState(switched),'a');expect(blocked.kind).toBe('blocked');expect(transitionLab(initialLabState(switched),'a',blocked).activated).toEqual([]);
});
it('rejects malformed devices, state records, portal links, and truncated audits',()=>{
 const level=clone(0);level.devices[0].at.x=.5;expect(()=>validateLab(level)).toThrow(/Off-grid/);
 const portal=clone(5);portal.devices.pop();expect(()=>validateLab(portal)).toThrow(/Unpaired/);
 expect(()=>simulateLabMove(LAB_LEVELS[0],{remaining:['unknown'],activated:[]},'unknown')).toThrow(/Inconsistent/);
 expect(()=>auditLab(LAB_LEVELS[0],1)).toThrow(/truncated/);
});
it.each([[320,568],[390,844],[430,932],[1280,800]])('fits every lab device and path at %s x %s',(w,h)=>{
 for(const level of LAB_LEVELS){const camera=new BoardViewport(level.puzzle.width,level.puzzle.height);camera.fitToContent({minX:-.45,minY:-.45,maxX:level.puzzle.width+.45,maxY:level.puzzle.height+.45},w,h-180);const b=camera.viewBox;expect(b.x).toBeLessThan(0);expect(b.x+b.width).toBeGreaterThan(level.puzzle.width);camera.zoomAt(3,{x:3,y:3});camera.panBy(100,100);camera.restoreFit();expect(camera.viewBox).toEqual(b);}
});
it('renders devices by shape in both themes and hides absorbed heads',()=>{
 const level=LAB_LEVELS[11],s=initialLabState(level);const svg=labDevicesSvg(level,s);expect(svg).toContain('data-device="P"');expect(svg).toContain('var(--paper)');expect(svg).toContain('rect');expect(svg).toContain('M 0 -.32');
 expect(labArrowSvg([[{x:0,y:0},{x:1,y:0}]],false,true)).not.toContain('<polygon');
});
it('supports reverse entry through the paired endpoint with preserved west heading',()=>{
 const level=clone(5);level.puzzle.arrows=[{id:'west',path:[{x:6,y:5},{x:5,y:5},{x:4,y:5}]}];const move=simulateLabMove(level,initialLabState(level),'west');expect(move.kind).toBe('exit');expect(move.portals).toEqual(['Q']);const part=labFrame(move,2.5).at(-1)!;expect(part.at(-1)!.x).toBeLessThan(part[0].x);
});
it('exact audit rejects a permanently blocked gate and reports its reachable failure witness',()=>{
 const level=clone(8);const g=level.devices[0];if(g.kind==='gate')g.direction={x:-1,y:0};const audit=auditLab(level);expect(audit.deadlocks.length).toBeGreaterThan(0);expect(audit.deadlocks[0].state.remaining).toContain('a');
});
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
it('preserves the entire eleven-level Adventure catalog fingerprint',()=>{
 const data=JSON.parse(readFileSync(new URL('../src/game/adventure-catalog.json',import.meta.url),'utf8'));
 expect(data.levels).toHaveLength(11);expect(createHash('sha256').update(JSON.stringify(data)).digest('hex')).toBe('1cbb0f57be9a7872df86076c25016a6b9584c916ae30b209a372c62b2b2429d4');
});
