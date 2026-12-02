// @vitest-environment happy-dom
import { beforeEach, expect, it, vi } from 'vitest';
vi.mock('../src/app/launchSplash',()=>({showLaunchSplash:()=>{}}));
vi.mock('../src/app/audio',()=>({GameAudio:class {setPreferences(){} play(){} }}));
const click=(action:string)=>document.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)!.click();
beforeEach(async()=>{
 vi.resetModules(); localStorage.clear();
 Object.defineProperty(window,'matchMedia',{configurable:true,value:(media:string)=>({matches:false,media,addEventListener:vi.fn(),removeEventListener:vi.fn()})});
 document.body.innerHTML='<div id="app"></div>';
 vi.stubEnv('VITE_ENABLE_PRELAUNCH_LEVEL_SELECT','true');
 localStorage.setItem('arrow-adventure.production.game.v4',JSON.stringify({version:4,currentLevelId:'first-flight-010',completedLevelIds:['first-flight-001'],remainingArrowIds:['g01'],hearts:1,redArrowIds:['g01']}));
 await import('../src/main');
});
it('Continue creates a fresh 62-arrow board and pause/settings retain that board without progress writes',()=>{
 const stored=localStorage.getItem('arrow-adventure.production.game.v5');
 click('continue');
 expect(document.querySelectorAll('[data-arrow]')).toHaveLength(62);
 const afterStart=localStorage.getItem('arrow-adventure.production.game.v5');
 expect(afterStart).toBe(stored);
 click('pause'); click('settings'); click('back'); click('resume');
 expect(document.querySelectorAll('[data-arrow]')).toHaveLength(62);
 expect(localStorage.getItem('arrow-adventure.production.game.v5')).toBe(afterStart);
 click('pause'); click('title');
 expect(document.querySelector('[data-action="continue"]')).not.toBeNull();
 click('continue');
 expect(document.querySelectorAll('[data-arrow]')).toHaveLength(62);
});
it('Level Select starts fresh and exits without altering campaign progress',()=>{
 const stored=localStorage.getItem('arrow-adventure.production.game.v5');
 click('level-select');
 document.querySelector<HTMLButtonElement>('[data-level-number="11"]')!.click();
 expect(document.querySelectorAll('[data-arrow]')).toHaveLength(75);
 click('pause'); click('title');
 expect(localStorage.getItem('arrow-adventure.production.game.v5')).toBe(stored);
 click('continue');
 expect(document.querySelectorAll('[data-arrow]')).toHaveLength(62);
});
it('confirms leaving a progressed board, cancel preserves it, and leaving restores a fresh Continue',async()=>{
 click('continue');
 const {CURATED_LEVELS}=await import('../src/game/catalog');
 const {simulateMove}=await import('../src/game/rules');
 const puzzle=CURATED_LEVELS[9].puzzle;
 const blocked=puzzle.arrows.find(a=>!simulateMove(a,puzzle.arrows.filter(b=>b.id!==a.id),18,18,puzzle.grid).ok)!;
 const progress=localStorage.getItem('arrow-adventure.production.game.v5');
 document.querySelector(`[data-arrow="${blocked.id}"]`)!.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
 await new Promise(resolve=>setTimeout(resolve,3400));
 expect(document.querySelector(`[data-arrow="${blocked.id}"]`)!.classList.contains('is-red')).toBe(true);
 click('pause'); click('title');
 expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Leave level?');
 click('keep-playing'); click('resume');
 expect(document.querySelector(`[data-arrow="${blocked.id}"]`)!.classList.contains('is-red')).toBe(true);
 click('pause'); click('title'); click('leave-level'); click('continue');
 expect(document.querySelectorAll('[data-arrow]')).toHaveLength(62);
 expect(document.querySelectorAll('.is-red')).toHaveLength(0);
 expect(localStorage.getItem('arrow-adventure.production.game.v5')).toBe(progress);
});
