/** @vitest-environment happy-dom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { DESIGN_GROUPS, DESIGN_LEVELS } from '../src/game/designLab/catalog';
import { auditBlockerGraph } from '../src/game/stateAudit';
import { assertLabSolvable, certifyMonotonicMechanics, simulateLabMove, transitionLab, validateLab } from '../src/game/mechanicsLab/engine';
import { countdownValue, initialLabState } from '../src/game/mechanicsLab/types';
import { BoardViewport } from '../src/app/viewport';
import { renderLevelSelect } from '../src/app/levelSelect';
import { CURATED_LEVELS } from '../src/game/catalog';
import { LAB_LEVELS } from '../src/game/mechanicsLab/catalog';
import { mountDesignLab } from '../src/game/designLab/ui';

afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); document.body.innerHTML = ''; });

const fingerprint=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
function replay(level:typeof DESIGN_LEVELS[number],ids:readonly string[]){
  let state=initialLabState(level);
  for(const id of ids){
    expect(state.remaining).toContain(id);
    const move=simulateLabMove(level,state,id);
    expect(move.kind,`${id} should be removable at this witness step`).not.toBe('blocked');
    state=transitionLab(state,id,move);
  }
  expect(state.remaining).toEqual([]);
}

describe('Round 16B Design Lab', () => {
  it('keeps six experiments separate from the twenty-level campaign and Mechanics Lab', () => {
    expect(DESIGN_LEVELS.map(({id})=>id)).toEqual([
      'design-nested-tangle-001','design-interlocking-maze-001','design-branching-tangle-001',
      'design-locked-tangle-001','design-portal-tangle-001','design-ultimate-knot-001',
    ]);
    expect(new Set(DESIGN_LEVELS.map(({id})=>id)).size).toBe(6);
    expect(new Set(DESIGN_LEVELS.map(({group})=>group))).toEqual(new Set(DESIGN_GROUPS));
    expect(CURATED_LEVELS).toHaveLength(20);
    expect(LAB_LEVELS).toHaveLength(10);
    expect(fingerprint(LAB_LEVELS)).toBe('76dcc9fb05625b4def731f0821854b6c37f5f4fe1ddbdd95acd4431f10c59a01');
    expect(CURATED_LEVELS.some(({id})=>DESIGN_LEVELS.some((lab)=>lab.id===id))).toBe(false);
    expect(LAB_LEVELS.some(({id})=>DESIGN_LEVELS.some((lab)=>lab.id===id))).toBe(false);
    expect(JSON.stringify(DESIGN_LEVELS)).not.toMatch(/"kind":"(?:gate|switch)"/);
  });

  it.each(DESIGN_LEVELS)('$id has safe true-grid geometry and a complete applicable solvability proof',level=>{
    expect(level.puzzle.grid).toEqual({spacing:1,origin:{x:0,y:0},pathOffset:0,includeOuterBoundary:true});
    expect(new Set(level.puzzle.arrows.map(({id})=>id)).size).toBe(level.puzzle.arrows.length);
    validateLab(level);
    if(level.devices.length){
      const proof=certifyMonotonicMechanics(level);
      expect(proof.completeGuarantee).toBe(true);
      expect(proof.witness).toHaveLength(level.puzzle.arrows.length);
      replay(level,proof.witness.map(({arrowId})=>arrowId));
    }else if(level.puzzle.arrows.length<=16){
      const proof=assertLabSolvable(level);
      expect(proof.exact).toBe(true);
      expect(proof.deadlocks).toEqual([]);
      expect(proof.terminalStates).toBe(1);
      expect(proof.witness).toHaveLength(level.puzzle.arrows.length);
      replay(level,proof.witness.map((entry)=>entry.split(':',1)[0]));
    }else{
      const proof=auditBlockerGraph(level.puzzle);
      expect(proof.completeGuarantee).toBe(true);
      expect(proof.removalSequence).toHaveLength(level.puzzle.arrows.length);
      replay(level,proof.removalSequence);
    }
  });

  it('uses distinct, meaningful countdown routes and keeps stages spatially separate',()=>{
    const level=DESIGN_LEVELS.find(({id})=>id==='design-locked-tangle-001')!;
    const countdowns=level.devices.filter((device)=>device.kind==='countdown');
    expect(countdowns).toHaveLength(2);
    expect(countdowns.map((device)=>device.initialCount)).toEqual([4,9]);
    expect(Math.hypot(countdowns[0].at.x-countdowns[1].at.x,countdowns[0].at.y-countdowns[1].at.y)).toBeGreaterThan(6);
    const proof=certifyMonotonicMechanics(level);
    expect(proof.countdownUnlocks.map(({initial})=>initial)).toEqual([4,9]);
    for(const device of countdowns)expect(level.puzzle.arrows.some((arrow)=>simulateLabMove({...level,devices:[device]},{remaining:[arrow.id]},arrow.id,0).blockedBy===device.id)).toBe(true);
    let state=initialLabState(level);
    for(const {arrowId} of proof.witness.slice(0,4))state=transitionLab(state,arrowId,simulateLabMove(level,state,arrowId));
    expect(countdownValue(level,state,countdowns[0])).toBe(0);
    expect(countdownValue(level,state,countdowns[1])).toBe(5);
  });

  it('connects separated regions with one portal pair and demonstrates both entry sides',()=>{
    const level=DESIGN_LEVELS.find(({id})=>id==='design-portal-tangle-001')!;
    const portals=level.devices.filter((device)=>device.kind==='portal');
    expect(portals).toHaveLength(2);
    expect(Math.hypot(portals[0].at.x-portals[1].at.x,portals[0].at.y-portals[1].at.y)).toBeGreaterThan(8);
    const proof=certifyMonotonicMechanics(level);
    expect(new Set(proof.portalInteractions.map(({arrowId})=>arrowId)).size).toBeGreaterThanOrEqual(2);
    expect(new Set(proof.portalInteractions.map(({portals})=>portals[0])).size).toBe(2);
  });

  it('uses all three approved mechanics in the 16×16 capstone prototype',()=>{
    const level=DESIGN_LEVELS.find(({id})=>id==='design-ultimate-knot-001')!;
    expect([level.puzzle.width,level.puzzle.height]).toEqual([16,16]);
    expect(level.puzzle.arrows).toHaveLength(22);
    expect(new Set(level.devices.map(({kind})=>kind))).toEqual(new Set(['countdown','portal','hole']));
    const proof=certifyMonotonicMechanics(level);
    expect(proof.completeGuarantee).toBe(true);
    expect(proof.portalInteractions.length).toBeGreaterThan(0);
    expect(proof.witness.some(({outcome,portals})=>outcome==='absorbed'&&portals.length>0)).toBe(true);
    expect(proof.countdownUnlocks.map(({initial})=>initial)).toEqual([5,15]);
  });

  it('freezes reproducible fingerprints for all six independent experiments',()=>{
    expect(DESIGN_LEVELS.map((level)=>fingerprint(level))).toEqual([
      'ac44fe675ac9eb4431937dd62dc3b0bf7819b06253a164e3fa977c88c669c571',
      '64abea9ad9f6310ab2d06213f922129f8684fbcdb2f05ad378a8eee04ce0bdd8',
      '22e315dc5e57cdf93bce0f41db9d2466e741626c471e9f2b6c7601d7daec3e42',
      'e26a154bb6ba6096c74f45d91923b15a71f00172c2f7003b008455f64e07c6e1',
      '0b1da9ea891457894c45c5ccb061d5df0518d4b6e7ed8b888343227731668dd2',
      '2330c37c37bb6146d485b040deb14e84c1cd5504aee96ee5256b0fb6d1f9ede0',
    ]);
  });

  it('renders separate lab entries only when their independent selector flags are enabled', () => {
    const both = '<section><button data-action="mechanics-lab">Mechanics Lab</button><button data-action="design-lab">Design Lab</button></section>';
    const enabled = renderLevelSelect(CURATED_LEVELS, new Set(), true, both)!;
    expect(enabled).toContain('data-action="mechanics-lab"');
    expect(enabled).toContain('data-action="design-lab"');
    expect(enabled.match(/data-action="select-level"/g)).toHaveLength(20);
    const designOnly = renderLevelSelect(CURATED_LEVELS, new Set(), true, '<button data-action="design-lab">Design Lab</button>')!;
    expect(designOnly).toContain('data-action="design-lab"');
    expect(designOnly).not.toContain('data-action="mechanics-lab"');
    const noLabs = renderLevelSelect(CURATED_LEVELS, new Set(), true)!;
    expect(noLabs).not.toContain('data-action="design-lab"');
    expect(noLabs).not.toContain('data-action="mechanics-lab"');
    expect(renderLevelSelect(CURATED_LEVELS, new Set(), false, '<button data-action="design-lab">Design Lab</button>')).toBeUndefined();
  });

  it('starts each experiment fresh, provides three hearts, and never writes campaign progress',()=>{
    document.body.innerHTML='<div id="lab"></div>';
    localStorage.clear();
    localStorage.setItem('arrow-adventure.production.game.v5','campaign-save');
    const host=document.querySelector<HTMLElement>('#lab')!;
    const dispose=mountDesignLab(host,vi.fn(),vi.fn(),resume=>resume());
    expect(host.querySelectorAll('[data-lab-id]')).toHaveLength(6);
    for(const level of DESIGN_LEVELS){
      host.querySelector<HTMLButtonElement>(`[data-lab-id="${level.id}"]`)!.click();
      expect(host.querySelectorAll('[data-lab-arrow]')).toHaveLength(level.puzzle.arrows.length);
      expect(host.querySelector('.hearts')?.getAttribute('aria-label')).toBe('3 of 3 hearts remaining');
      host.querySelector<HTMLButtonElement>('[data-lab="pause"]')!.click();
      expect(host.querySelector('[role="dialog"]')).not.toBeNull();
      host.querySelector<HTMLButtonElement>('[data-lab="resume"]')!.click();
      host.querySelector<HTMLButtonElement>('[data-lab="restart"]')!.click();
      expect(host.querySelectorAll('[data-lab-arrow]')).toHaveLength(level.puzzle.arrows.length);
      expect(host.querySelector('.hearts')?.getAttribute('aria-label')).toBe('3 of 3 hearts remaining');
      expect(localStorage.getItem('arrow-adventure.production.game.v5')).toBe('campaign-save');
      host.querySelector<HTMLButtonElement>('[data-lab="pause"]')!.click();
      host.querySelector<HTMLButtonElement>('[data-lab="menu"]')!.click();
    }
    dispose();
  });

  it('fits every experimental board in the required phone and desktop viewports',()=>{
    const sizes=[[320,568],[390,844],[430,932],[1280,800]] as const;
    for(const level of DESIGN_LEVELS)for(const [width,height] of sizes){
      const bounds={minX:-.45,minY:-.45,maxX:level.puzzle.width+.45,maxY:level.puzzle.height+.45};
      const camera=new BoardViewport(level.puzzle.width,level.puzzle.height);
      camera.fitToContent(bounds,width,height,.07);
      const view=camera.viewBox;
      expect(view.x).toBeLessThanOrEqual(bounds.minX);
      expect(view.x+view.width).toBeGreaterThanOrEqual(bounds.maxX);
      expect(view.y).toBeLessThanOrEqual(bounds.minY);
      expect(view.y+view.height).toBeGreaterThanOrEqual(bounds.maxY);
    }
  });
});
