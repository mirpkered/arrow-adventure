/** @vitest-environment happy-dom */
import {it,expect,vi,afterEach} from 'vitest';
import {mountMechanicsLab} from '../src/game/mechanicsLab/ui';
vi.mock('../src/app/launchSplash',()=>({showLaunchSplash:()=>{}}));
vi.mock('../src/app/audio',()=>({GameAudio:class {setPreferences(){} play(){} activate(){} }}));
afterEach(()=>{vi.useRealTimers();vi.unstubAllEnvs();});
it('starts, pauses, restarts, cancels stale activation, and never writes campaign storage',async()=>{
 vi.useFakeTimers();Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:true,addEventListener:vi.fn()})});document.body.innerHTML='<div id="lab"></div>';
 const host=document.querySelector<HTMLElement>('#lab')!;localStorage.setItem('arrow-adventure.production.game.v5','keep');const sound=vi.fn();const dispose=mountMechanicsLab(host,vi.fn(),sound,resume=>resume());
 const click=(action:string)=>host.querySelector<HTMLButtonElement>(`[data-lab="${action}"]`)!.click();
 for(const card of host.querySelectorAll('[data-lab-id]')){expect(card.children).toHaveLength(3);expect(card.children[1].classList.contains('level-select-copy')).toBe(true);}
 host.querySelector<HTMLButtonElement>('[data-lab-id="lab-gate-002"]')!.click();
 const tap=()=>host.querySelector('[data-lab-arrow="a"]')!.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
 tap();click('restart');await vi.advanceTimersByTimeAsync(1200);expect(host.innerHTML).not.toContain('OPEN');expect(host.querySelectorAll('[data-lab-arrow]')).toHaveLength(3);
 tap();await vi.advanceTimersByTimeAsync(1200);expect(host.innerHTML).toContain('OPEN');expect(host.querySelector('.hearts')?.getAttribute('aria-label')).toBe('3 of 3 hearts remaining');expect(host.querySelectorAll('[data-lab-arrow]')).toHaveLength(3);
 click('pause');expect(host.querySelector('[role="dialog"]')).not.toBeNull();click('resume');expect(host.innerHTML).toContain('OPEN');click('restart');expect(host.innerHTML).not.toContain('OPEN');click('pause');click('menu');expect(host.querySelectorAll('[data-lab-id]')).toHaveLength(12);expect(localStorage.getItem('arrow-adventure.production.game.v5')).toBe('keep');dispose();
});
it('opens the lab through enabled Level Select and resumes settings in the same lab session',async()=>{
 vi.resetModules();vi.stubEnv('VITE_ENABLE_PRELAUNCH_LEVEL_SELECT','true');vi.stubEnv('VITE_ENABLE_MECHANICS_LAB','true');
 Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:true,addEventListener:vi.fn()})});localStorage.clear();document.body.innerHTML='<div id="app"></div>';
 await import('../src/main');const host=document.querySelector<HTMLElement>('#app')!;host.querySelector<HTMLButtonElement>('[data-action="level-select"]')!.click();host.querySelector<HTMLButtonElement>('[data-action="mechanics-lab"]')!.click();
 await vi.waitFor(()=>expect(host.querySelectorAll('[data-lab-id]')).toHaveLength(12));host.querySelector<HTMLButtonElement>('[data-lab-id="lab-portal-001"]')!.click();host.querySelector<HTMLButtonElement>('[data-lab="pause"]')!.click();host.querySelector<HTMLButtonElement>('[data-lab="settings"]')!.click();expect(host.textContent).toContain('Appearance');host.querySelector<HTMLButtonElement>('[data-action="back"]')!.click();expect(host.querySelector('.lab-board')).not.toBeNull();expect(host.querySelectorAll('[data-lab-arrow]')).toHaveLength(3);expect(localStorage.getItem('arrow-adventure.production.game.v5')).toBeNull();host.querySelector<HTMLButtonElement>('[data-lab="exit"]')!.click();expect(host.textContent).toContain('Adventure Mode');
});
it('counts blocked attempts once, preserves red feedback, and cancels portal movement on restart',async()=>{
 vi.useFakeTimers();Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:true,addEventListener:vi.fn()})});document.body.innerHTML='<div id="lab"></div>';const host=document.querySelector<HTMLElement>('#lab')!;const dispose=mountMechanicsLab(host,vi.fn(),vi.fn(),r=>r());
 host.querySelector<HTMLButtonElement>('[data-lab-id="lab-portal-001"]')!.click();
 const tap=(id:string)=>host.querySelector(`[data-lab-arrow="${id}"]`)!.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
 tap('a');tap('a');await vi.advanceTimersByTimeAsync(1000);expect(host.querySelector('.hearts')?.getAttribute('aria-label')).toBe('2 of 3 hearts remaining');expect(host.querySelector('[data-lab-arrow="a"]')?.innerHTML).toContain('var(--danger)');
 tap('b');await vi.advanceTimersByTimeAsync(1000);tap('a');await vi.advanceTimersByTimeAsync(50);host.querySelector<HTMLButtonElement>('[data-lab="restart"]')!.click();await vi.advanceTimersByTimeAsync(1000);expect(host.querySelectorAll('[data-lab-arrow]')).toHaveLength(3);expect(host.querySelector('.hearts')?.getAttribute('aria-label')).toBe('3 of 3 hearts remaining');expect(host.querySelector('[data-lab-arrow="a"]')?.innerHTML).not.toContain('var(--danger)');dispose();
});
it('absorbs a whole arrow and completes a lab without granting campaign credit',async()=>{
 vi.useFakeTimers();Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:true,addEventListener:vi.fn()})});document.body.innerHTML='<div id="lab"></div>';const host=document.querySelector<HTMLElement>('#lab')!;const before=localStorage.getItem('arrow-adventure.production.game.v5');const dispose=mountMechanicsLab(host,vi.fn(),vi.fn(),r=>r());host.querySelector<HTMLButtonElement>('[data-lab-id="lab-hole-001"]')!.click();
 for(const id of ['b','a','c']){host.querySelector(`[data-lab-arrow="${id}"]`)!.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));await vi.advanceTimersByTimeAsync(1000);}
 expect(host.textContent).toContain('Experiment complete');expect(host.querySelectorAll('[data-lab-arrow]')).toHaveLength(0);expect(localStorage.getItem('arrow-adventure.production.game.v5')).toBe(before);dispose();
});
