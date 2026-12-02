import { arrowHeadTriangle, arrowsCollide, findSelfBodyClearanceIssue, findSelfHeadClearanceIssue, pointToPolylineDistance, segmentDistance } from '../geometry';
import { exitDirection, validateLevel } from '../rules';
import type { Arrow, Point } from '../types';
import { DEVICE_RADIUS, SAMPLE_STEP, initialLabState, type LabLevel, type LabState, type LabMove, type RouteSegment } from './types';
const length=(a:Point,b:Point)=>Math.hypot(b.x-a.x,b.y-a.y);
const plus=(a:Point,d:Point,n:number)=>({x:a.x+d.x*n,y:a.y+d.y*n});
const same=(a:Point,b:Point)=>length(a,b)<1e-7;
function add(segments:RouteSegment[],a:Point,b:Point):void { const start=segments.at(-1)?.end??0; if(length(a,b)>1e-9) segments.push({a,b,start,end:start+length(a,b)}); }
/** Zero-length portal jumps are omitted: no segment can bridge the portal pair. */
export function labFrame(move:LabMove,travel:number):Point[][] {
 const low=travel, high=Math.min(move.bodyLength+travel,move.routeLength);
 const parts:Point[][]=[];
 for(const s of move.segments){
  const from=Math.max(low,s.start),to=Math.min(high,s.end);
  if(to-from<1e-8)continue;
  const interpolate=(v:number)=>plus(s.a,{x:(s.b.x-s.a.x)/(s.end-s.start),y:(s.b.y-s.a.y)/(s.end-s.start)},v-s.start);
  const a=interpolate(from),b=interpolate(to);const last=parts.at(-1);
  if(last&&same(last.at(-1)!,a)){
   const previous=last.at(-2)!;const end=last.at(-1)!;
   if(Math.abs((end.x-previous.x)*(b.y-end.y)-(end.y-previous.y)*(b.x-end.x))<1e-9)last[last.length-1]=b;else last.push(b);
  }else parts.push([a,b]);
 }
 return parts;
}
function squareContact(points:Point[],at:Point,head:boolean):boolean {
 const r=DEVICE_RADIUS; const corners=[{x:at.x-r,y:at.y-r},{x:at.x+r,y:at.y-r},{x:at.x+r,y:at.y+r},{x:at.x-r,y:at.y+r}];
 const inside=(p:Point)=>Math.abs(p.x-at.x)<=r+.09+SAMPLE_STEP&&Math.abs(p.y-at.y)<=r+.09+SAMPLE_STEP;
 if(points.some(inside))return true;
 for(let i=1;i<points.length;i++)for(let j=0;j<4;j++)if(segmentDistance({a:points[i-1],b:points[i]},{a:corners[j],b:corners[(j+1)%4]})<=.09+SAMPLE_STEP)return true;
 if(head) {const triangle=arrowHeadTriangle(points,undefined,0);if(triangle.some(inside))return true;}
 return false;
}
function gateOpen(level:LabLevel,state:LabState,id:string):boolean {
 const gate=level.devices.find(d=>d.id===id);return gate?.kind==='gate'&&(gate.open||level.devices.some(d=>d.kind==='switch'&&d.gate===id&&state.activated.includes(d.id)));
}
export function simulateLabMove(level:LabLevel,state:LabState,id:string):LabMove {
 if(new Set(state.remaining).size!==state.remaining.length||state.remaining.some(id=>!level.puzzle.arrows.some(a=>a.id===id))||new Set(state.activated).size!==state.activated.length||state.activated.some(id=>!level.devices.some(d=>d.kind==='switch'&&d.id===id)))throw new Error('Inconsistent lab state');
 const arrow=level.puzzle.arrows.find(a=>a.id===id&&state.remaining.includes(id));if(!arrow)throw new Error('Arrow is not remaining: '+id);
 const segments:RouteSegment[]=[];for(let i=1;i<arrow.path.length;i++)add(segments,arrow.path[i-1],arrow.path[i]);
 const bodyLength=segments.at(-1)!.end;const d=exitDirection(arrow);const mag=Math.hypot(d.x,d.y);const direction={x:d.x/mag,y:d.y/mag};
 let at=arrow.path.at(-1)!;let ignored='';let kind:LabMove['kind']='exit';let switchId:string|undefined;const portals:string[]=[];
 const bound=Math.hypot(level.puzzle.width,level.puzzle.height)+bodyLength+2;
 for(let hop=0;;hop++){
  if(hop>16)throw new Error('Portal traversal limit: nonterminal route');
  const targets=level.devices.filter(e=>(e.kind==='hole'||e.kind==='portal'||(e.kind==='switch'&&!state.activated.includes(e.id)))&&e.id!==ignored)
   .map(e=>({e,t:(e.at.x-at.x)*direction.x+(e.at.y-at.y)*direction.y}))
   .filter(({e,t})=>t>1e-7&&t<=bound&&Math.abs((e.at.x-at.x)*direction.y-(e.at.y-at.y)*direction.x)<1e-7)
   .sort((a,b)=>a.t-b.t||a.e.id.localeCompare(b.e.id));
  const target=targets[0];
  if(!target){add(segments,at,plus(at,direction,bound));break;}
  add(segments,at,target.e.at);
  if(target.e.kind==='hole'){kind='absorbed';break;}
  if(target.e.kind==='switch'){kind='activated';switchId=target.e.id;break;}
  if(target.e.kind==='portal'){
   if(portals.includes(target.e.id))throw new Error('Portal loop at '+target.e.id);
   portals.push(target.e.id);const partner=level.devices.find(e=>e.id===(target.e as {partner:string}).partner);
   if(!partner||partner.kind!=='portal')throw new Error('Missing portal partner');
   at=partner.at;ignored=partner.id;
  }
 }
 const routeLength=segments.at(-1)!.end;
 const endDistance=kind==='activated'?routeLength-bodyLength:routeLength;
 const move:LabMove={kind,distance:endDistance,routeLength,bodyLength,segments,switchId,portals};
 const others=level.puzzle.arrows.filter(a=>state.remaining.includes(a.id)&&a.id!==id);
 for(let travel=0;travel<=endDistance+SAMPLE_STEP;travel+=SAMPLE_STEP){
  const t=Math.min(travel,endDistance); const parts=labFrame(move,t);
  let blockedBy:string|undefined;
  for(let i=0;i<parts.length;i++){
   const points=parts[i];const moving:Arrow={id,path:points};
   // Conservatively include a head envelope at a portal seam as well as at the real head.
   blockedBy=others.find(other=>arrowsCollide(moving,other,SAMPLE_STEP,0))?.id;
   if(blockedBy)break;
   if(findSelfBodyClearanceIssue(points,SAMPLE_STEP,0)||findSelfHeadClearanceIssue(points,SAMPLE_STEP,0))throw new Error('Moving self-contact: '+id);
   for(let j=0;j<i;j++)if(arrowsCollide(moving,{id:'self-part',path:parts[j]},SAMPLE_STEP,0))throw new Error('Portal body self-contact: '+id);
   for(const device of level.devices){
    if(device.kind==='blocker'&&squareContact(points,device.at,i===parts.length-1)){blockedBy=device.id;break;}
    if(device.kind==='gate'&&!gateOpen(level,state,device.id)){
     for(let j=1;j<points.length;j++){
      const a=points[j-1],b=points[j];const v={x:b.x-a.x,y:b.y-a.y};const m=Math.hypot(v.x,v.y);
      const allowed=device.direction.x===Math.round(v.x/m)&&device.direction.y===Math.round(v.y/m);
      if(!allowed&&squareContact([a,b],device.at,i===parts.length-1&&j===points.length-1)){blockedBy=device.id;break;}
     }
    }
   }
   if(blockedBy)break;
  }
  if(blockedBy)return {...move,kind:'blocked',distance:Math.max(0,t-SAMPLE_STEP),blockedBy,switchId:undefined};
  if(kind==='exit'&&parts.length){
   const all=parts.flat();const w=level.puzzle.width,h=level.puzzle.height;
   if(all.every(p=>p.x>w+.5)||all.every(p=>p.x<-.5)||all.every(p=>p.y>h+.5)||all.every(p=>p.y<-.5))return {...move,distance:t};
  }
 }
 return move;
}
export function transitionLab(state:LabState,id:string,move:LabMove):LabState {
 if(move.kind==='blocked')return {remaining:[...state.remaining],activated:[...state.activated]};
 if(move.kind==='activated')return {remaining:[...state.remaining],activated:[...new Set([...state.activated,move.switchId!])].sort()};
 return {remaining:state.remaining.filter(x=>x!==id),activated:[...state.activated]};
}
export function validateLab(level:LabLevel):void {
 validateLevel(level.puzzle);
 for(const arrow of level.puzzle.arrows)for(let i=1;i<arrow.path.length;i++)if(arrow.path[i].x!==arrow.path[i-1].x&&arrow.path[i].y!==arrow.path[i-1].y)throw new Error('Lab v1 requires orthogonal routes');
 if(level.puzzle.grid?.spacing!==1||level.puzzle.grid.pathOffset!==0)throw new Error('Lab requires a true grid');
 const ids=new Set<string>();
 for(const device of level.devices){
  if(ids.has(device.id)||level.puzzle.arrows.some(a=>a.id===device.id))throw new Error('Duplicate device id');ids.add(device.id);
  if(!Number.isInteger(device.at.x)||!Number.isInteger(device.at.y)||device.at.x<0||device.at.y<0||device.at.x>level.puzzle.width||device.at.y>level.puzzle.height)throw new Error('Off-grid device');
  if(level.devices.some(other=>other!==device&&length(other.at,device.at)<1))throw new Error('Device overlap');
  if(level.puzzle.arrows.some(a=>pointToPolylineDistance(device.at,a.path,0)<.65))throw new Error('Device overlaps stationary arrow: '+device.id);
  if(device.kind==='portal'){
   const other=level.devices.find(d=>d.id===device.partner);if(!other||other.kind!=='portal'||other.partner!==device.id||other===device)throw new Error('Unpaired portal');
  }
  if(device.kind==='switch'&&!level.devices.some(d=>d.id===device.gate&&d.kind==='gate'))throw new Error('Unlinked switch');
  if(device.kind==='gate'&&Math.abs(device.direction.x)+Math.abs(device.direction.y)!==1)throw new Error('Gate requires cardinal direction');
 }
}
/** Exact full reachable-state graph, including successful non-removal switch actions. */
export function auditLab(level:LabLevel,limit=10000){
 validateLab(level);const initial=initialLabState(level);const key=(s:LabState)=>JSON.stringify([[...s.remaining].sort(),[...s.activated].sort()]);
 const states=[initial],indices=new Map([[key(initial),0]]);const edges:number[][]=[];const witnesses:string[][]=[[]];let transitions=0;const wins:number[]=[];
 for(let i=0;i<states.length;i++){
  edges[i]=[];const s=states[i];if(!s.remaining.length)wins.push(i);
  for(const id of s.remaining){const move=simulateLabMove(level,s,id);if(move.kind==='blocked')continue;
   const next=transitionLab(s,id,move),k=key(next);let j=indices.get(k);
   if(j===undefined){if(states.length>=limit)throw new Error('Exact lab audit truncated at '+limit);j=states.length;indices.set(k,j);states.push(next);witnesses.push([...witnesses[i],`${id}: ${move.kind}${move.switchId?' '+move.switchId:''}${move.portals.length?' via '+move.portals.join(','):''}`]);}
   edges[i].push(j);transitions++;
  }
 }
 const canWin=new Set(wins);let changed=true;while(changed){changed=false;for(let i=0;i<states.length;i++)if(!canWin.has(i)&&edges[i].some(j=>canWin.has(j))){canWin.add(i);changed=true;}}
 const deadlocks=states.flatMap((s,i)=>s.remaining.length&&!canWin.has(i)?[{state:s,witness:witnesses[i]}]:[]);
 return {exact:true,states:states.length,transitions,wins:wins.length,deadlocks,initialActions:edges[0].length,witness:witnesses[wins[0]],cycles:0};
}
