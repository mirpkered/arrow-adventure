import { arrowHeadTriangle } from '../geometry';
import type { Point } from '../types';
import { countdownValue, type LabLevel, type LabState } from './types';

export function labArrowSvg(parts:Point[][],red=false,hideHead=false):string {
  if(!parts.length)return '';
  const points=(entries:Point[])=>entries.map((value)=>`${value.x},${value.y}`).join(' ');
  const tail=parts[0][0]; const head=parts.at(-1)!; const triangle=arrowHeadTriangle(head,undefined,0);
  return `<g style="color:${red?'var(--danger)':'var(--arrow-ink)'}" fill="currentColor" stroke="currentColor">${parts.map((part)=>`<polyline points="${points(part)}" fill="none" stroke-width=".12" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}<circle cx="${tail.x}" cy="${tail.y}" r=".09" fill="var(--paper)" stroke-width=".025"/>${hideHead?'':`<polygon points="${points(triangle)}" stroke-width=".025"/>`}</g>`;
}

export function labDevicesSvg(level:LabLevel,state:LabState,vanishing:ReadonlySet<string>=new Set(),changed:ReadonlySet<string>=new Set(),contacted:ReadonlySet<string>=new Set()):string {
  return `<g class="lab-devices" pointer-events="none" stroke="var(--arrow-ink)" fill="var(--paper)" stroke-width=".065">${level.devices.map((device)=>{
    const start=`<g data-device="${device.id}" transform="translate(${device.at.x} ${device.at.y})"><title>`;
    if(device.kind==='countdown') {
      const value=countdownValue(level,state,device); if(value===0&&!vanishing.has(device.id))return '';
      const shown=vanishing.has(device.id)?1:value; const font=String(shown).length>1?'.22':'.31';
      return start+`countdown blocker ${device.id}: ${shown}</title><g class="countdown-device${vanishing.has(device.id)?' countdown-vanishing':''}${changed.has(device.id)?' countdown-changed':''}${contacted.has(device.id)?' countdown-contact':''}" aria-label="Countdown ${shown}"><rect x="-.32" y="-.32" width=".64" height=".64" rx=".09" fill="var(--paper)" stroke-width=".09"/><text y=".105" font-size="${font}" font-weight="750" text-anchor="middle" stroke="none" fill="var(--arrow-ink)">${shown}</text></g></g>`;
    }
    if(device.kind==='hole')return start+`black hole ${device.id}</title><circle r=".4"/><circle r=".3" fill="var(--arrow-ink)"/><circle r=".12" stroke="var(--paper)" fill="none"/></g>`;
    return start+`portal ${device.id}</title><circle r=".4"/><circle r=".26" stroke-dasharray=".12 .07"/><text y=".1" font-size=".27" font-weight="700" text-anchor="middle" stroke="none" fill="var(--arrow-ink)">${device.id}</text></g>`;
  }).join('')}</g>`;
}

/** Briefly emphasizes a numbered obstacle after the arrow reaches its boundary. */
export function highlightCountdownBlocker(host:HTMLElement,id:string):void {
  const device=[...host.querySelectorAll<SVGGElement>('[data-device]')].find((entry)=>entry.dataset.device===id);
  const number=device?.querySelector<SVGGElement>('.countdown-device');
  if(!number)return;
  number.classList.remove('countdown-contact');
  // Restart the short feedback pulse if the player taps the same blocker again.
  void number.getBoundingClientRect();
  number.classList.add('countdown-contact');
  window.setTimeout(()=>number.classList.remove('countdown-contact'),280);
}
