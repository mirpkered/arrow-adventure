/** @vitest-environment happy-dom */
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('../src/app/launchSplash', () => ({ showLaunchSplash: () => undefined }));
vi.mock('../src/app/audio', () => ({ GameAudio: class { setPreferences() {} play() {} activate() {} } }));
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

function click(host: HTMLElement, selector: string): void {
  const element = host.querySelector<HTMLButtonElement>(selector);
  if (!element) throw new Error(`Missing button ${selector}`);
  element.click();
}

it('opens seven isolated manual prototypes through the Construction Lab flag', async () => {
  vi.useFakeTimers();
  vi.resetModules();
  vi.stubEnv('VITE_ENABLE_PRELAUNCH_LEVEL_SELECT', 'true');
  vi.stubEnv('VITE_ENABLE_MECHANICS_LAB', 'false');
  vi.stubEnv('VITE_ENABLE_DESIGN_LAB', 'false');
  vi.stubEnv('VITE_ENABLE_CONSTRUCTION_LAB', 'true');
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => ({ matches: true, addEventListener: vi.fn() }) });
  localStorage.clear();
  localStorage.setItem('arrow-adventure.production.game.v5', 'existing-campaign-save');
  document.body.innerHTML = '<div id="app"></div>';
  await import('../src/main');
  const host = document.querySelector<HTMLElement>('#app')!;
  click(host, '[data-action="level-select"]');
  click(host, '[data-action="construction-lab"]');
  await vi.waitFor(() => expect(host.querySelectorAll('[data-lab-id]')).toHaveLength(7));
  for (const title of ['Compact Tangle', 'Nested Weave', 'Mixed Tangle', 'Deep Weave', 'Large Tangle', 'Cross Stitch', 'Seam Junction']) expect(host.textContent).toContain(title);
  click(host, '[data-lab-id="construction-cross-stitch"]');
  expect(host.querySelector('.lab-board')?.getAttribute('aria-label')).toBe('Cross Stitch');
  expect(host.querySelectorAll('[data-lab-arrow]')).toHaveLength(9);
  expect(host.querySelector('[data-lab-arrow="cs-southwest-thread"]')?.getAttribute('aria-label')).toBe('Arrow facing west, 14 path points');
  expect(localStorage.getItem('arrow-adventure.production.game.v5')).toBe('existing-campaign-save');
  for (const id of ['southwest-thread', 'south-thread', 'west-thread', 'north-thread',
    'east-thread', 'northeast-fold', 'center-riser', 'east-fold', 'west-filler']) {
    const arrow = host.querySelector(`[data-lab-arrow="cs-${id}"]`);
    expect(arrow).not.toBeNull();
    arrow!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await vi.advanceTimersByTimeAsync(3000);
    expect(host.querySelector(`[data-lab-arrow="cs-${id}"]`)).toBeNull();
  }
  expect(host.querySelector('[role="dialog"]')?.textContent).toContain('Tangle cleared');
  expect(host.querySelector('.hearts')?.getAttribute('aria-label')).toBe('3 of 3 hearts remaining');
  expect(localStorage.getItem('arrow-adventure.production.game.v5')).toBe('existing-campaign-save');
  click(host, '[data-lab="menu"]');
  await vi.waitFor(() => expect(host.querySelector('[data-lab-id="construction-seam-junction"]')).not.toBeNull());
  click(host, '[data-lab-id="construction-seam-junction"]');
  expect(host.querySelector('.lab-board')?.getAttribute('aria-label')).toBe('Seam Junction');
  expect(host.querySelectorAll('[data-lab-arrow]')).toHaveLength(9);
  expect(localStorage.getItem('arrow-adventure.production.game.v5')).toBe('existing-campaign-save');
  click(host, '[data-lab="pause"]');
  click(host, '[data-lab="exit"]');
  expect(host.textContent).toContain('Adventure Mode');
  expect(localStorage.getItem('arrow-adventure.production.game.v5')).toBe('existing-campaign-save');
});
