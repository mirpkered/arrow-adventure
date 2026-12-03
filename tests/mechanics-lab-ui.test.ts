/** @vitest-environment happy-dom */
import {it,expect,vi,afterEach} from 'vitest';
import {mountMechanicsLab} from '../src/game/mechanicsLab/ui';
vi.mock('../src/app/launchSplash',()=>({showLaunchSplash:()=>{}}));
vi.mock('../src/app/audio',()=>({GameAudio:class {setPreferences(){} play(){} activate(){} }}));
afterEach(()=>{vi.useRealTimers();vi.unstubAllEnvs();});

function click(host:HTMLElement,selector:string){const element=host.querySelector<HTMLButtonElement>(selector);if(!element)throw new Error(`Missing button ${selector}`);element.click();}
function tap(host:HTMLElement,id:string){const arrow=host.querySelector<HTMLElement>(`[data-lab-arrow="${id}"]`);if(!arrow)throw new Error(`Missing arrow ${id}`);arrow.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));}

it('opens four isolated mechanic groups and no gate/switch catalog',()=>{
 document.body.innerHTML='<div id="lab"></div>';const host=document.querySelector<HTMLElement>('#lab')!;const dispose=mountMechanicsLab(host,vi.fn(),vi.fn(),resume=>resume());
 expect(host.textContent).toContain('Countdown Blockers');expect(host.textContent).toContain('Portals');expect(host.textContent).toContain('Black Holes');expect(host.textContent).toContain('Combined Mechanics');expect(host.textContent).not.toContain('Gates & Switches');
 expect(host.querySelectorAll('[data-lab-id]')).toHaveLength(10);expect(host.querySelectorAll('.level-select-list [data-lab-id]')).toHaveLength(10);expect(host.querySelectorAll('.level-select-screen > .level-select-item')).toHaveLength(0);
 for(const card of host.querySelectorAll('[data-lab-id]'))expect(card.textContent).toMatch(/COUNTDOWN|PORTAL|BLACK HOLE/);dispose();
});

it('counts down only after complete successful arrow removal, preserves failures, and restarts original values',async()=>{
 vi.useFakeTimers();Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:true,addEventListener:vi.fn()})});document.body.innerHTML='<div id="lab"></div>';const host=document.querySelector<HTMLElement>('#lab')!;localStorage.setItem('arrow-adventure.production.game.v5','keep');const dispose=mountMechanicsLab(host,vi.fn(),vi.fn(),resume=>resume());
 click(host,'[data-lab-id="lab-countdown-001"]');expect(host.textContent).toContain('Numbered blocks do not cost hearts.');tap(host,'locked');await vi.advanceTimersByTimeAsync(100);expect(host.querySelector('[data-device="count-5"] .countdown-device')?.classList.contains('countdown-contact')).toBe(true);await vi.advanceTimersByTimeAsync(900);expect(host.textContent).toContain('countdown blocker count-5: 5');expect(host.querySelector('.hearts')?.getAttribute('aria-label')).toBe('3 of 3 hearts remaining');expect(host.querySelector('[data-lab-arrow="locked"]')?.innerHTML).toContain('var(--danger)');expect(host.textContent).toContain('The arrow is red; no heart was lost.');
 for(const id of ['top-a','top-b','low-a']){tap(host,id);await vi.advanceTimersByTimeAsync(1000);}expect(host.textContent).toContain('countdown blocker count-5: 2');
 click(host,'[data-lab="restart"]');expect(host.textContent).toContain('countdown blocker count-5: 5');expect(host.querySelector('.hearts')?.getAttribute('aria-label')).toBe('3 of 3 hearts remaining');expect(host.querySelector('[data-lab-arrow="locked"]')?.innerHTML).not.toContain('var(--danger)');
 tap(host,'top-a');await vi.advanceTimersByTimeAsync(1000);tap(host,'top-b');await vi.advanceTimersByTimeAsync(1000);tap(host,'low-a');await vi.advanceTimersByTimeAsync(1000);tap(host,'low-b');await vi.advanceTimersByTimeAsync(1000);tap(host,'bottom');await vi.advanceTimersByTimeAsync(1000);
 expect(host.textContent).not.toContain('countdown blocker count-5: 0');expect(host.querySelector('[data-device="count-5"]')).toBeNull();expect(host.textContent).toContain('Blocker count-5 opened.');expect(localStorage.getItem('arrow-adventure.production.game.v5')).toBe('keep');dispose();
});

it('keeps lab session in memory through pause and Settings and returns without campaign writes',async()=>{
 vi.useFakeTimers();vi.resetModules();vi.stubEnv('VITE_ENABLE_PRELAUNCH_LEVEL_SELECT','true');vi.stubEnv('VITE_ENABLE_MECHANICS_LAB','true');
 Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:true,addEventListener:vi.fn()})});localStorage.clear();document.body.innerHTML='<div id="app"></div>';
 await import('../src/main');const host=document.querySelector<HTMLElement>('#app')!;click(host,'[data-action="level-select"]');click(host,'[data-action="mechanics-lab"]');await vi.waitFor(()=>expect(host.querySelectorAll('[data-lab-id]')).toHaveLength(10));
 click(host,'[data-lab-id="lab-countdown-002"]');tap(host,'a');await vi.advanceTimersByTimeAsync(1000);expect(host.textContent).toContain('countdown blocker count-3: 2');click(host,'[data-lab="pause"]');click(host,'[data-lab="settings"]');expect(host.textContent).toContain('Appearance');click(host,'[data-action="back"]');expect(host.querySelector('.lab-board')).not.toBeNull();expect(host.textContent).toContain('countdown blocker count-3: 2');
 expect(localStorage.getItem('arrow-adventure.production.game.v5')).toBeNull();click(host,'[data-lab="exit"]');expect(host.textContent).toContain('Adventure Mode');
});

it('cancels stale portal motion on restart without duplicating arrows',async()=>{
 vi.useFakeTimers();Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:true,addEventListener:vi.fn()})});document.body.innerHTML='<div id="lab"></div>';const host=document.querySelector<HTMLElement>('#lab')!;const dispose=mountMechanicsLab(host,vi.fn(),vi.fn(),resume=>resume());click(host,'[data-lab-id="lab-portal-cardinal-001"]');
 tap(host,'north');await vi.advanceTimersByTimeAsync(40);click(host,'[data-lab="restart"]');await vi.advanceTimersByTimeAsync(1000);expect(host.querySelectorAll('[data-lab-arrow]')).toHaveLength(4);expect(host.querySelector('.hearts')?.getAttribute('aria-label')).toBe('3 of 3 hearts remaining');dispose();
});

it('restart cancels a countdown-blocked animation without changing hearts or the original count',async()=>{
 vi.useFakeTimers();Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:true,addEventListener:vi.fn()})});document.body.innerHTML='<div id="lab"></div>';const host=document.querySelector<HTMLElement>('#lab')!;const dispose=mountMechanicsLab(host,vi.fn(),vi.fn(),resume=>resume());click(host,'[data-lab-id="lab-countdown-001"]');tap(host,'locked');await vi.advanceTimersByTimeAsync(40);click(host,'[data-lab="restart"]');await vi.advanceTimersByTimeAsync(1200);expect(host.querySelector('.hearts')?.getAttribute('aria-label')).toBe('3 of 3 hearts remaining');expect(host.textContent).toContain('countdown blocker count-5: 5');expect(host.querySelector('[data-lab-arrow="locked"]')?.innerHTML).not.toContain('var(--danger)');dispose();
});

it('absorbs the entire arrow and completion never grants Adventure Mode credit',async()=>{
 vi.useFakeTimers();Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:true,addEventListener:vi.fn()})});document.body.innerHTML='<div id="lab"></div>';const host=document.querySelector<HTMLElement>('#lab')!;const before=localStorage.getItem('arrow-adventure.production.game.v5');const dispose=mountMechanicsLab(host,vi.fn(),vi.fn(),resume=>resume());click(host,'[data-lab-id="lab-hole-001"]');
 for(const id of ['b','a','c']){tap(host,id);await vi.advanceTimersByTimeAsync(1000);}expect(host.textContent).toContain('Experiment complete');expect(host.querySelectorAll('[data-lab-arrow]')).toHaveLength(0);expect(localStorage.getItem('arrow-adventure.production.game.v5')).toBe(before);dispose();
});
