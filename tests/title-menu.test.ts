/** @vitest-environment happy-dom */
import { afterAll, expect, it, vi } from 'vitest';
import { storageKeysFor } from '../src/app/persistence';
import { CURATED_LEVELS } from '../src/game/catalog';

it('routes title menu controls through Settings, Credits, Play, and saved Continue', async () => {
  vi.useFakeTimers();
  vi.stubEnv('VITE_ENABLE_PRELAUNCH_LEVEL_SELECT', 'true');
  window.localStorage.clear();
  const campaignLevel = CURATED_LEVELS[5];
  const campaignSave = {
    version: 4,
    catalogVersion: campaignLevel.catalogVersion,
    contentVersion: campaignLevel.contentVersion,
    currentLevelId: campaignLevel.id,
    completedLevelIds: CURATED_LEVELS.slice(0, 5).map(({ id }) => id),
    remainingArrowIds: campaignLevel.puzzle.arrows.map(({ id }) => id),
    redArrowIds: [], hearts: 2, levelComplete: false,
  };
  const campaignSaveJson = JSON.stringify(campaignSave);
  window.localStorage.setItem(storageKeysFor('production').game, campaignSaveJson);
  document.body.innerHTML = '<div id="app"></div>';
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  });
  await import('../src/main');
  const app = document.querySelector<HTMLElement>('#app')!;
  const activate = (action: string) => {
    const button = app.querySelector<HTMLButtonElement>(`[data-action="${action}"]`);
    expect(button, `title action ${action} is available`).not.toBeNull();
    button!.click();
  };

  expect(app.querySelector('.title-wordmark')?.textContent).toContain('ADVENTURE');
  expect(app.querySelector('.title-landscape')?.getAttribute('src')).toContain('branding/arrow-adventure-title-scene.svg');
  expect(app.querySelector('[data-action="level-select"]')?.textContent).toContain('SELECT LEVEL');
  activate('settings');
  expect(app.querySelector('h1')?.textContent).toBe('Settings');
  activate('back');
  expect(app.querySelector('.title-wordmark')).not.toBeNull();
  activate('credits');
  expect(app.querySelector('h1')?.textContent).toBe('Credits');
  activate('back');
  activate('level-select');
  expect(app.querySelectorAll('[data-action="select-level"]')).toHaveLength(CURATED_LEVELS.length);
  app.querySelector<HTMLButtonElement>('[data-level-number="9"]')!.click();
  expect(app.querySelector('.board')?.getAttribute('aria-label')).toContain('50 arrows remaining');
  activate('restart');
  expect(app.querySelector('.board')?.getAttribute('aria-label')).toContain('50 arrows remaining');
  activate('pause');
  activate('level-select');
  app.querySelector<HTMLButtonElement>('[data-level-number="1"]')!.click();
  expect(app.querySelector('.board')?.getAttribute('aria-label')).toContain('5 arrows remaining');
  activate('pause');
  activate('title');
  expect(window.localStorage.getItem(storageKeysFor('production').game)).toBe(campaignSaveJson);
  expect(app.querySelector('[data-action="continue"]')?.textContent).toContain('LEVEL 6');
  activate('continue');
  expect(app.querySelector('.board')?.getAttribute('aria-label')).toContain('20 arrows remaining');
  activate('pause');
  activate('title');
  activate('continue');
  expect(app.querySelector('.board')?.getAttribute('aria-label')).toContain('20 arrows remaining');
  activate('pause');
  activate('title');
  activate('play');
  expect(app.querySelector('.board')?.getAttribute('aria-label')).toContain('5 arrows remaining');
  activate('pause');
  activate('title');
  expect(app.querySelector('[data-action="continue"]')?.textContent).toContain('LEVEL 1');
  activate('continue');
  expect(app.querySelector('.board')?.getAttribute('aria-label')).toContain('5 arrows remaining');
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
});

afterAll(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });
