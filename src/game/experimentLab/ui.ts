import type {SoundEffect} from '../../app/audio';
import {labFrame,simulateLabMove,transitionLab} from '../mechanicsLab/engine';
import {countdownValue,initialLabState,type LabLevel,type LabState,type LabMove} from '../mechanicsLab/types';
import {labArrowSvg,labDevicesSvg} from '../mechanicsLab/render';
import {blockedMoveCostsHeart} from '../collisionPolicy';
import {boardGridMarkup} from '../../app/boardGrid';
import {BoardViewport} from '../../app/viewport';
import {nearestArrowAt} from '../rules';
import {createActionGate} from '../input';
import {movementDuration,NORMAL_MOVE_SPEED,RETURN_MOVE_SPEED} from '../../app/motion';
import type {Arrow,Point} from '../types';

export type ExperimentLabOptions = {
 title: string;
 intro: string;
 levels: readonly LabLevel[];
 groups: readonly string[];
 completeTitle: string;
 restartLabel: string;
 chooseLabel: string;
 arrowLabel?: (arrow: Arrow) => string;
};

export function mountExperimentLab(host:HTMLElement,options:ExperimentLabOptions,onExit:()=>void,sound:(kind:SoundEffect)=>void,onSettings:(resume:()=>void)=>void):()=>void {
 const {title,levels,groups}=options;
 let level:LabLevel|undefined,state:LabState={remaining:[]},hearts=3,red=new Set<string>(),token=0,busy=false,paused=false,notice='';
 let camera=new BoardViewport(8,8);const gate=createActionGate(220);let movingId='',movingParts:Point[][]|undefined,hideHead=false;
 const vanishing=new Set<string>(),changedCounts=new Set<string>(),blockedDevices=new Set<string>();let vanishTimer=0,blockFeedbackTimer=0;
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;const pointers=new Map<number,Point>();let origin:Point|undefined,gesture=false;
 const button=(action:string,label:string)=>`<button class="secondary-button" data-lab="${action}">${label}</button>`;
 function deviceLabels(entry:LabLevel){return [...new Set(entry.devices.map(device=>device.kind==='countdown'?'COUNTDOWN':device.kind==='hole'?'BLACK HOLE':'PORTAL'))].join(' · ')||'ARROWS';}
 function menu(){token++;busy=false;level=undefined;clearTimeout(vanishTimer);clearTimeout(blockFeedbackTimer);vanishing.clear();changedCounts.clear();blockedDevices.clear();host.innerHTML=`<main class="app-screen sub-screen level-select-screen"><header class="sub-header"><button class="icon-button" data-lab="exit" aria-label="Back to level selector">‹</button><div><span class="eyebrow">PRELAUNCH EXPERIMENTS</span><h1>${escapeHtml(title)}</h1></div><span class="header-spacer"></span></header><p class="level-select-intro">${escapeHtml(options.intro)} Fresh runs · Campaign progress stays separate.</p><div class="experiment-list">${groups.filter(group=>levels.some(l=>l.group===group)).map(group=>`<section class="experiment-group"><h2>${escapeHtml(group)}</h2><div class="level-select-list">${levels.filter(l=>l.group===group).map(l=>`<button class="level-select-item" data-lab-id="${escapeHtml(l.id)}"><span class="level-select-number">${String(levels.indexOf(l)+1).padStart(2,'0')}</span><span class="level-select-copy"><strong>${escapeHtml(l.title)}</strong><small>${l.puzzle.width} × ${l.puzzle.height} · ${l.puzzle.arrows.length} arrows</small><small>${deviceLabels(l)}</small></span><span>›</span></button>`).join('')}</div></section>`).join('')}</div></main>`;}
 function start(id:string){const entry=levels.find(l=>l.id===id);if(!entry)return;clearTimeout(vanishTimer);clearTimeout(blockFeedbackTimer);vanishing.clear();changedCounts.clear();blockedDevices.clear();level=entry;state=initialLabState(entry);hearts=3;red=new Set();token++;busy=false;paused=false;movingId='';movingParts=undefined;notice=entry.devices.some(device=>device.kind==='countdown')?`An arrow turns red when its path is blocked. Numbered blocks do not cost hearts. ${entry.purpose}`:entry.purpose;camera=new BoardViewport(entry.puzzle.width,entry.puzzle.height);pointers.clear();gate.reset();render();fit(false);}
 function svgContent(){if(!level)return '';return boardGridMarkup(level.puzzle.width,level.puzzle.height,false,level.puzzle.grid)+state.remaining.map(id=>{
  const a=level!.puzzle.arrows.find(a=>a.id===id)!;return `<g data-lab-arrow="${id}" role="button" tabindex="0" aria-label="${options.arrowLabel?escapeHtml(options.arrowLabel(a)):`Arrow ${id}`}">${labArrowSvg(id===movingId&&movingParts?movingParts:[a.path],red.has(id),id===movingId&&hideHead)}</g>`;
 }).join('')+labDevicesSvg(level,state,vanishing,changedCounts,blockedDevices);}
 function board(){const svg=host.querySelector<SVGSVGElement>('.lab-board');if(!svg)return;const box=camera.viewBox;svg.setAttribute('viewBox',`${box.x} ${box.y} ${box.width} ${box.height}`);svg.innerHTML=svgContent();}
 function render(){if(!level)return;host.innerHTML=`<main class="app-screen game-screen lab-game"><header class="game-header"><strong>${escapeHtml(title.toUpperCase())}</strong><div class="hearts" aria-label="${hearts} of 3 hearts remaining">${[0,1,2].map(i=>`<span class="heart ${i<hearts?'live':'lost'}">♥</span>`).join('')}</div><button class="icon-button" data-lab="restart" aria-label="Restart experiment">↻</button><button class="icon-button" data-lab="fit" aria-label="Reset experiment view">⌖</button><button class="icon-button" data-lab="pause" aria-label="Pause experiment">Ⅱ</button></header><div class="prompt-row" aria-live="polite">${escapeHtml(notice)}</div><div class="board-wrap"><svg class="board lab-board" role="group" aria-label="${escapeHtml(level.title)}" width="100%" height="100%"></svg></div><footer class="game-bottom"><span>${escapeHtml(level.title)}</span><span>${state.remaining.length} arrows</span></footer>${paused||!hearts||!state.remaining.length?`<div class="overlay-scrim"><section class="menu-sheet" role="dialog" aria-modal="true"><h2>${!state.remaining.length?escapeHtml(options.completeTitle):!hearts?'Try another route':'Experiment paused'}</h2>${hearts&&state.remaining.length?button('resume','RESUME'):''}${button('restart',escapeHtml(options.restartLabel))}${button('help','HOW IT WORKS')}${button('settings','SETTINGS')}${button('menu',escapeHtml(options.chooseLabel))}${button('exit','LEVEL SELECT')}</section></div>`:''}</main>`;board();}
 function fit(preserve=true){if(!level)return;const rect=host.querySelector('.board-wrap')?.getBoundingClientRect();if(!rect||!rect.width||!rect.height)return;camera.fitToContent({minX:-.45,minY:-.45,maxX:level.puzzle.width+.45,maxY:level.puzzle.height+.45},rect.width,rect.height,.07,preserve);board();}
 function animate(move:LabMove,from:number,to:number,speed:number,ownToken:number,done:()=>void){const startTime=performance.now();const duration=movementDuration(Math.abs(to-from),speed,reduced);const tick=(now:number)=>{if(ownToken!==token)return;const p=Math.min(1,(now-startTime)/duration),travel=from+(to-from)*p;movingParts=labFrame(move,travel);hideHead=move.kind==='absorbed'&&travel>=move.routeLength-move.bodyLength;board();if(p<1)requestAnimationFrame(tick);else done();};requestAnimationFrame(tick);}
 function attempt(id:string){if(!level||busy||paused||!hearts||!gate.accept(performance.now()))return;const move=simulateLabMove(level,state,id);busy=true;movingId=id;const ownToken=++token;
  animate(move,0,move.distance,NORMAL_MOVE_SPEED*2,ownToken,()=>{
   if(move.kind==='blocked'){
    const penalized=blockedMoveCostsHeart(move.collision);
    if(penalized){hearts=Math.max(0,hearts-1);red.add(id);sound('blocked');notice=`Blocked by another arrow. ${hearts} ${hearts===1?'heart':'hearts'} left.`;}
    else if(move.collision?.kind==='countdown'){red.add(id);blockedDevices.add(move.collision.id);board();clearTimeout(blockFeedbackTimer);blockFeedbackTimer=window.setTimeout(()=>{blockedDevices.clear();if(level)board();},280);notice='Blocked by a numbered block. The arrow is red; no heart was lost.';}
    else notice='This route is obstructed.';
    animate(move,move.distance,0,RETURN_MOVE_SPEED*2,ownToken,()=>{if(ownToken!==token)return;state=transitionLab(state,id,move);busy=false;movingId='';movingParts=undefined;hideHead=false;gate.reset();render();});
   }else{const before=state;const next=transitionLab(state,id,move);changedCounts.clear();vanishing.clear();for(const device of level!.devices)if(device.kind==='countdown'){const was=countdownValue(level!,before,device),now=countdownValue(level!,next,device);if(was!==now){changedCounts.add(device.id);if(now===0)vanishing.add(device.id);}}state=next;red.delete(id);sound(move.kind==='absorbed'?'absorb':move.portals.length?'portal':'clear');notice=vanishing.size?`Blocker ${[...vanishing].join(', ')} opened.`:move.kind==='absorbed'?'Absorbed.':move.portals.length?'Transported and cleared.':'Clear.';busy=false;movingId='';movingParts=undefined;hideHead=false;gate.reset();render();if(vanishing.size){clearTimeout(vanishTimer);vanishTimer=window.setTimeout(()=>{vanishing.clear();changedCounts.clear();if(level)render();},300);}}
  });
 }
 function click(event:Event){const target=(event.target as Element).closest<HTMLElement>('[data-lab],[data-lab-id]');if(!target)return;
  if(target.dataset.labId){start(target.dataset.labId);return;}
  const action=target.dataset.lab;if(action==='exit'){dispose();onExit();return;}if(action==='menu'){menu();return;}if(action==='restart'&&level){start(level.id);return;}if(action==='fit'){camera.restoreFit();board();return;}
  if(action==='pause'&&!busy){paused=true;render();}if(action==='resume'){paused=false;render();}if(action==='help'&&level){notice=level.devices.some(device=>device.kind==='countdown')?`An arrow turns red when its path is blocked. Numbered blocks do not cost hearts. ${level.purpose}`:level.purpose;paused=false;render();}
  if(action==='settings'){paused=true;onSettings(()=>{render();fit(true);});}
 }
 function point(event:Pick<PointerEvent,'clientX'|'clientY'>):Point|undefined{const svg=host.querySelector<SVGSVGElement>('.lab-board');const matrix=svg?.getScreenCTM();if(!svg||!matrix)return;const p=svg.createSVGPoint();p.x=event.clientX;p.y=event.clientY;return p.matrixTransform(matrix.inverse());}
 function down(e:PointerEvent){if(!level||paused||!hearts||!(e.target as Element).closest('.lab-board'))return;e.preventDefault();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});try{(e.target as Element).closest('svg')?.setPointerCapture(e.pointerId);}catch{/*optional*/}if(pointers.size===1){origin={x:e.clientX,y:e.clientY};gesture=false;}else gesture=true;}
 function midpoint(a:Point,b:Point):Point { return {x:(a.x+b.x)/2,y:(a.y+b.y)/2}; }
 function distance(a:Point,b:Point):number { return Math.hypot(a.x-b.x,a.y-b.y); }
 function panPixels(dx:number,dy:number) {
  const rect=host.querySelector('.lab-board')?.getBoundingClientRect(),box=camera.viewBox;
  if(rect?.width&&rect.height)camera.panBy(dx/rect.width*box.width,dy/rect.height*box.height);
 }
 function drag(e:PointerEvent) {
  const previous=pointers.get(e.pointerId);
  if(!previous)return;
  const current={x:e.clientX,y:e.clientY};
  pointers.set(e.pointerId,current);
  if(pointers.size===2){
   gesture=true;
   const other=[...pointers.entries()].find(([id])=>id!==e.pointerId)![1];
   const before=midpoint(previous,other),after=midpoint(current,other);
   const oldDistance=distance(previous,other),newDistance=distance(current,other);
   const focal=point({clientX:before.x,clientY:before.y});
   if(oldDistance&&newDistance&&focal)camera.zoomAt(newDistance/oldDistance,focal);
   panPixels(after.x-before.x,after.y-before.y);
   board();return;
  }
  if(pointers.size!==1)return;
  if(origin&&distance(current,origin)>9)gesture=true;
  // Use this finger's previous position, including after a pinch ends.
  if(gesture){panPixels(current.x-previous.x,current.y-previous.y);board();}
 }
 function up(e:PointerEvent){if(!pointers.has(e.pointerId))return;const p=point(e);pointers.delete(e.pointerId);if(!pointers.size&&!gesture&&e.type!=='pointercancel'&&p&&level){const id=nearestArrowAt(p,level.puzzle.arrows.filter(a=>state.remaining.includes(a.id)),.75,0);if(id)attempt(id);}}
 function key(e:KeyboardEvent){const id=(e.target as Element).closest<HTMLElement>('[data-lab-arrow]')?.dataset.labArrow;if(id&&(e.key==='Enter'||e.key===' ')){e.preventDefault();attempt(id);}if(e.key==='Escape'&&level&&!busy){paused=!paused;render();}}
 const resize=()=>fit(true);
 function dispose(){token++;clearTimeout(vanishTimer);clearTimeout(blockFeedbackTimer);host.removeEventListener('click',click);host.removeEventListener('pointerdown',down);host.removeEventListener('pointermove',drag);host.removeEventListener('pointerup',up);host.removeEventListener('pointercancel',up);host.removeEventListener('keydown',key);window.removeEventListener('resize',resize);window.visualViewport?.removeEventListener('resize',resize);}
 host.addEventListener('click',click);host.addEventListener('pointerdown',down);host.addEventListener('pointermove',drag);host.addEventListener('pointerup',up);host.addEventListener('pointercancel',up);host.addEventListener('keydown',key);window.addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);menu();return dispose;
}

function escapeHtml(value:string):string{return value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));}
