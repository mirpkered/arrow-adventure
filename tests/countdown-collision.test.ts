/** @vitest-environment happy-dom */
import { afterEach, expect, it, vi } from 'vitest';
import { mountExperimentLab } from '../src/game/experimentLab/ui';
import { simulateLabMove, transitionLab } from '../src/game/mechanicsLab/engine';
import { initialLabState, type LabLevel } from '../src/game/mechanicsLab/types';
import { blockedMoveCostsHeart, resolveSimultaneousContacts } from '../src/game/collisionPolicy';
import { LAB_LEVELS } from '../src/game/mechanicsLab/catalog';

vi.mock('../src/app/audio', () => ({ GameAudio: class { setPreferences() {} play() {} activate() {} } }));
afterEach(() => { vi.useRealTimers(); });

const grid = { spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true } as const;
function level(devices: LabLevel['devices'], arrows: LabLevel['puzzle']['arrows']): LabLevel {
  return { id: 'collision-fixture', title: 'Collision Fixture', group: 'Combined Mechanics', purpose: 'Test collision feedback.', devices,
    puzzle: { number: 1, width: 12, height: 8, grid, arrows } };
}
function press(host: HTMLElement, id: string) {
  const arrow = host.querySelector<HTMLElement>(`[data-lab-arrow="${id}"]`);
  if (!arrow) throw new Error(`Missing arrow ${id}`);
  arrow.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
}

it('classifies the earliest obstruction, including a deterministic simultaneous-contact policy', () => {
  const seeker = { id: 'seeker', path: [{ x: 1, y: 3 }, { x: 2, y: 3 }] };
  const arrow = { id: 'arrow-wall', path: [{ x: 4, y: 3 }, { x: 5, y: 3 }] };
  const blockerFirst = level([{ id: 'count', kind: 'countdown', at: { x: 3, y: 3 }, initialCount: 1 }], [seeker, arrow]);
  const blockerMove = simulateLabMove(blockerFirst, initialLabState(blockerFirst), 'seeker');
  expect(blockerMove.collision).toEqual({ kind: 'countdown', id: 'count' });
  expect(blockedMoveCostsHeart(blockerMove.collision)).toBe(false);
  expect(transitionLab(initialLabState(blockerFirst), 'seeker', blockerMove)).toEqual(initialLabState(blockerFirst));

  expect(resolveSimultaneousContacts({ kind: 'arrow', id: 'arrow-wall' }, { kind: 'countdown', id: 'count' })).toEqual({ kind: 'arrow', id: 'arrow-wall' });
  expect(resolveSimultaneousContacts(undefined, { kind: 'countdown', id: 'count' })).toEqual({ kind: 'countdown', id: 'count' });

  const arrowFirst = level([{ id: 'count', kind: 'countdown', at: { x: 7, y: 3 }, initialCount: 1 }], [seeker, arrow]);
  const arrowMove = simulateLabMove(arrowFirst, initialLabState(arrowFirst), 'seeker');
  expect(arrowMove.collision).toEqual({ kind: 'arrow', id: 'arrow-wall' });
  expect(blockedMoveCostsHeart(arrowMove.collision)).toBe(true);
  expect(blockedMoveCostsHeart({ kind: 'portal-loop', id: 'portal-loop:P' })).toBe(false);
  expect(blockedMoveCostsHeart({ kind: 'boundary', id: 'boundary' })).toBe(false);
});
it('classifies obstruction after portal emergence and respects event order there', () => {
  const seeker = { id: 'traveler', path: [{ x: 1, y: 3 }, { x: 2, y: 3 }] };
  const portal = [{ id: 'P', kind: 'portal' as const, at: { x: 3, y: 3 }, partner: 'Q' }, { id: 'Q', kind: 'portal' as const, at: { x: 6, y: 3 }, partner: 'P' }];
  const arrivalArrow = { id: 'arrival', path: [{ x: 9, y: 3 }, { x: 10, y: 3 }] };
  const blocker = level([...portal, { id: 'count', kind: 'countdown', at: { x: 8, y: 3 }, initialCount: 1 }], [seeker, arrivalArrow]);
  const stoppedAtBlocker = simulateLabMove(blocker, initialLabState(blocker), 'traveler');
  expect(stoppedAtBlocker.portals).toContain('P');
  expect(stoppedAtBlocker.collision).toEqual({ kind: 'countdown', id: 'count' });
  expect(blockedMoveCostsHeart(stoppedAtBlocker.collision)).toBe(false);

  const arrowBeforeBlocker = level([...portal, { id: 'count', kind: 'countdown', at: { x: 11, y: 3 }, initialCount: 1 }], [seeker, arrivalArrow]);
  const stoppedAtArrow = simulateLabMove(arrowBeforeBlocker, initialLabState(arrowBeforeBlocker), 'traveler');
  expect(stoppedAtArrow.portals).toContain('P');
  expect(stoppedAtArrow.collision).toEqual({ kind: 'arrow', id: 'arrival' });
  expect(blockedMoveCostsHeart(stoppedAtArrow.collision)).toBe(true);
});

it('a blocker retry at one heart preserves the heart, red feedback, counters, and active session', async () => {
  vi.useFakeTimers();
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => ({ matches: true, addEventListener: vi.fn() }) });
  document.body.innerHTML = '<div id="lab"></div>';
  const host = document.querySelector<HTMLElement>('#lab')!;
  const fixture = level(
    [{ id: 'count', kind: 'countdown', at: { x: 5, y: 2 }, initialCount: 1 }],
    [
      { id: 'locked', path: [{ x: 1, y: 2 }, { x: 2, y: 2 }] },
      { id: 'mistake', path: [{ x: 1, y: 5 }, { x: 2, y: 5 }] },
      { id: 'wall', path: [{ x: 4, y: 5 }, { x: 5, y: 5 }] },
    ],
  );
  const dispose = mountExperimentLab(host, { title: 'Test Lab', intro: '', levels: [fixture], groups: ['Combined Mechanics'], completeTitle: 'Done', restartLabel: 'Restart', chooseLabel: 'Choose' }, vi.fn(), vi.fn(), (resume) => resume());
  host.querySelector<HTMLButtonElement>('[data-lab-id="collision-fixture"]')!.click();
  for (let attempt = 0; attempt < 2; attempt += 1) {
    press(host, 'mistake');
    await vi.advanceTimersByTimeAsync(1300);
  }
  expect(host.querySelector('.hearts')?.getAttribute('aria-label')).toBe('1 of 3 hearts remaining');
  expect(host.querySelector('[data-lab-arrow="mistake"]')?.innerHTML).toContain('var(--danger)');
  press(host, 'locked');
  await vi.advanceTimersByTimeAsync(1300);
  expect(host.querySelector('.hearts')?.getAttribute('aria-label')).toBe('1 of 3 hearts remaining');
  expect(host.querySelector('[role="dialog"]')).toBeNull();
  expect(host.querySelector('[data-lab-arrow="locked"]')?.innerHTML).toContain('var(--danger)');
  expect(host.querySelector('[data-lab-arrow="mistake"]')?.innerHTML).toContain('var(--danger)');
  expect(host.textContent).toContain('countdown blocker count: 1');
  expect(host.textContent).toContain('The arrow is red; no heart was lost.');
  press(host, 'locked');
  await vi.advanceTimersByTimeAsync(1300);
  expect(host.querySelector('.hearts')?.getAttribute('aria-label')).toBe('1 of 3 hearts remaining');
  expect(host.querySelector('[role="dialog"]')).toBeNull();
  expect(host.textContent).toContain('countdown blocker count: 1');
  dispose();
});

it('keeps the same arrow red through blocker contact and blocker disappearance until it is removed', async () => {
  vi.useFakeTimers();
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => ({ matches: true, addEventListener: vi.fn() }) });
  document.body.innerHTML = '<div id="lab"></div>';
  const host = document.querySelector<HTMLElement>('#lab')!;
  const fixture = level(
    [{ id: 'count', kind: 'countdown', at: { x: 7, y: 3 }, initialCount: 2 }],
    [
      { id: 'locked', path: [{ x: 1, y: 3 }, { x: 2, y: 3 }] },
      { id: 'wall', path: [{ x: 4, y: 3 }, { x: 4, y: 4 }] },
      { id: 'clear', path: [{ x: 10, y: 6 }, { x: 11, y: 6 }] },
    ],
  );
  expect(simulateLabMove(fixture, initialLabState(fixture), 'locked').collision).toEqual({ kind: 'arrow', id: 'wall' });
  const dispose = mountExperimentLab(host, { title: 'Test Lab', intro: '', levels: [fixture], groups: ['Combined Mechanics'], completeTitle: 'Done', restartLabel: 'Restart', chooseLabel: 'Choose' }, vi.fn(), vi.fn(), (resume) => resume());
  host.querySelector<HTMLButtonElement>('[data-lab-id="collision-fixture"]')!.click();
  press(host, 'locked');
  await vi.advanceTimersByTimeAsync(1300);
  expect(host.querySelector('[data-lab-arrow="locked"]')?.innerHTML).toContain('var(--danger)');
  expect(host.querySelector('.hearts')?.getAttribute('aria-label')).toBe('2 of 3 hearts remaining');
  press(host, 'wall');
  await vi.advanceTimersByTimeAsync(1300);
  expect(host.textContent).toContain('countdown blocker count: 1');
  expect(simulateLabMove(fixture, { remaining: ['locked', 'clear'] }, 'locked').collision).toEqual({ kind: 'countdown', id: 'count' });
  press(host, 'locked');
  await vi.advanceTimersByTimeAsync(1300);
  expect(host.querySelector('[data-lab-arrow="locked"]')?.innerHTML).toContain('var(--danger)');
  expect(host.querySelector('.hearts')?.getAttribute('aria-label')).toBe('2 of 3 hearts remaining');
  press(host, 'clear');
  await vi.advanceTimersByTimeAsync(1300);
  expect(host.querySelector('[data-device="count"]')).toBeNull();
  expect(host.querySelector('[data-lab-arrow="locked"]')?.innerHTML).toContain('var(--danger)');
  press(host, 'locked');
  await vi.advanceTimersByTimeAsync(1300);
  expect(host.querySelector('[data-lab-arrow="locked"]')).toBeNull();
  expect(host.querySelector('.hearts')?.getAttribute('aria-label')).toBe('2 of 3 hearts remaining');
  dispose();
});

it('keeps every Mechanics Lab and Design Lab countdown attempt outside the heart penalty path', async () => {
  vi.useFakeTimers();
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => ({ matches: true, addEventListener: vi.fn() }) });
  const targets = [
    LAB_LEVELS.find((entry) => entry.devices.some((device) => device.kind === 'countdown') && entry.puzzle.arrows.some((arrow) => simulateLabMove(entry, initialLabState(entry), arrow.id).collision?.kind === 'countdown'))!,
  ];
  const design = await import('../src/game/designLab/catalog');
  targets.push(design.DESIGN_LEVELS.find((entry) => entry.devices.some((device) => device.kind === 'countdown') && entry.puzzle.arrows.some((arrow) => simulateLabMove(entry, initialLabState(entry), arrow.id).collision?.kind === 'countdown'))!);
  for (const entry of targets) {
    document.body.innerHTML = '<div id="lab"></div>';
    const host = document.querySelector<HTMLElement>('#lab')!;
    const dispose = mountExperimentLab(host, { title: 'Lab', intro: '', levels: [entry], groups: [entry.group], completeTitle: 'Done', restartLabel: 'Restart', chooseLabel: 'Choose' }, vi.fn(), vi.fn(), (resume) => resume());
    host.querySelector<HTMLButtonElement>(`[data-lab-id="${entry.id}"]`)!.click();
    const blocked = entry.puzzle.arrows.find((arrow) => simulateLabMove(entry, initialLabState(entry), arrow.id).collision?.kind === 'countdown')!;
    press(host, blocked.id);
    await vi.advanceTimersByTimeAsync(1300);
    expect(host.querySelector('.hearts')?.getAttribute('aria-label'), entry.id).toBe('3 of 3 hearts remaining');
    expect(host.querySelector(`[data-lab-arrow="${blocked.id}"]`)?.innerHTML).toContain('var(--danger)');
    dispose();
  }
});
