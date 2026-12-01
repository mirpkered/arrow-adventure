import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderLevelSelect, selectableLevel } from '../src/app/levelSelect';
import { CURATED_LEVELS } from '../src/game/catalog';

const styles = readFileSync(fileURLToPath(new URL('../src/style.css', import.meta.url)), 'utf8');

describe('prelaunch Level Select', () => {
  it('lists every active Adventure level from the frozen catalog with grid dimensions', () => {
    const markup = renderLevelSelect(CURATED_LEVELS, new Set([CURATED_LEVELS[4].id]), true)!;
    expect(markup).toContain('Select Level');
    expect(markup).toContain('Test runs do not change campaign progress');
    expect(markup.match(/data-action="select-level"/g)).toHaveLength(CURATED_LEVELS.length);
    for (const entry of CURATED_LEVELS) {
      expect(markup).toContain(`data-level-number="${entry.number}"`);
      expect(markup).toContain(`${entry.puzzle.width} × ${entry.puzzle.height} grid`);
      expect(selectableLevel(CURATED_LEVELS, entry.number, true)).toBe(entry);
    }
    expect(markup).toContain('aria-label="Completed"');
  });

  it('does not render or resolve direct test navigation when disabled', () => {
    expect(renderLevelSelect(CURATED_LEVELS, new Set(), false)).toBeUndefined();
    expect(selectableLevel(CURATED_LEVELS, 1, false)).toBeUndefined();
    expect(selectableLevel(CURATED_LEVELS, 1000, true)).toBeUndefined();
  });

  it('contains only active catalog content and no experimental prototype entries', () => {
    const markup = renderLevelSelect(CURATED_LEVELS, new Set(), true)!;
    expect(markup).not.toContain('Prototype');
    expect(markup).not.toContain('prototype-square');
  });

  it('uses a safe-area-aware scroll list with touch targets suitable for a phone', () => {
    expect(styles).toContain('.level-select-screen');
    expect(styles).toContain('.level-select-list{flex:1;min-height:0;overflow:auto');
    expect(styles).toContain('touch-action:pan-y');
    expect(styles).toContain('padding:2px 2px max(18px,var(--safe-bottom))');
    expect(styles).toContain('min-height:68px');
    expect(styles).toContain('var(--safe-top)');
  });
});
