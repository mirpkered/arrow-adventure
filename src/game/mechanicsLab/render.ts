import {arrowHeadTriangle} from '../geometry';
import type {Point} from '../types';
import type {LabLevel,LabState} from './types';
export function labArrowSvg(parts:Point[][],red=false,hideHead=false):string {
 if(!parts.length)return '';
 const points=(p:Point[])=>p.map(v=>`${v.x},${v.y}`).join(' ');
 const tail=parts[0][0];const head=parts.at(-1)!;
 const triangle=arrowHeadTriangle(head,undefined,0);
 return `<g style="color:${red?'var(--danger)':'var(--arrow-ink)'}" fill="currentColor" stroke="currentColor">${parts.map(p=>`<polyline points="${points(p)}" fill="none" stroke-width=".12" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}<circle cx="${tail.x}" cy="${tail.y}" r=".09" fill="var(--paper)" stroke-width=".025"/>${hideHead?'':`<polygon points="${points(triangle)}" stroke-width=".025"/>`}</g>`;
}
export function labDevicesSvg(level:LabLevel,state:LabState):string {
 return `<g class="lab-devices" pointer-events="none" stroke="var(--arrow-ink)" fill="var(--paper)" stroke-width=".065">${level.devices.map(d=>{
 const start=`<g data-device="${d.id}" transform="translate(${d.at.x} ${d.at.y})"><title>${d.kind} ${d.id}</title>`;
 if(d.kind==='blocker')return start+'<rect x="-.28" y="-.28" width=".56" height=".56" rx=".07" fill="var(--arrow-ink)"/><path d="M -.13 -.13 L .13 .13 M .13 -.13 L -.13 .13" stroke="var(--paper)"/></g>';
 if(d.kind==='hole')return start+'<circle r=".4"/><circle r=".3" fill="var(--arrow-ink)"/><circle r=".12" stroke="var(--paper)" fill="none"/></g>';
 if(d.kind==='portal')return start+`<circle r=".4"/><circle r=".26" stroke-dasharray=".12 .07"/><text y=".1" font-size=".27" text-anchor="middle" stroke="none" fill="var(--arrow-ink)">${d.id}</text></g>`;
 if(d.kind==='switch')return start+`<path d="M 0 -.32 L .32 0 L 0 .32 L -.32 0 Z" fill="${state.activated.includes(d.id)?'var(--arrow-ink)':'var(--paper)'}"/><circle r=".07" stroke="none" fill="${state.activated.includes(d.id)?'var(--paper)':'var(--arrow-ink)'}"/></g>`;
 const open=d.open||level.devices.some(s=>s.kind==='switch'&&s.gate===d.id&&state.activated.includes(s.id));
 const angle=Math.atan2(d.direction.y,d.direction.x)*180/Math.PI;
 return start+`<g transform="rotate(${angle})"><path d="M -.22 -.3 H .22 M -.22 .3 H .22"/><path d="M -.1 -.19 L .1 0 L -.1 .19" fill="none" ${open?'stroke-dasharray=".05 .06"':''}/></g>${open?'<text y=".6" font-size=".2" text-anchor="middle" stroke="none" fill="var(--arrow-ink)">OPEN</text>':''}</g>`;
 }).join('')}</g>`;
}
