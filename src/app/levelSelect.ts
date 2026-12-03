import type { CuratedLevel } from '../game/types';

/** The selector is intentionally populated only from the active frozen catalog. */
export function selectableLevel(
  entries: readonly CuratedLevel[],
  levelNumber: number,
  enabled: boolean,
): CuratedLevel | undefined {
  return enabled ? entries.find((entry) => entry.number === levelNumber) : undefined;
}

export function renderLevelSelect(
  entries: readonly CuratedLevel[],
  completedLevelIds: ReadonlySet<string>,
  enabled: boolean,
  labSectionMarkup = '',
): string | undefined {
  if (!enabled) return undefined;
  return `<main class="app-screen sub-screen level-select-screen">
    <header class="sub-header"><button class="icon-button" data-action="title" aria-label="Back to title">‹</button><div><span class="eyebrow">PRELAUNCH TESTING</span><h1>Select Level</h1></div><span class="header-spacer"></span></header>
    <p class="level-select-intro">Choose any available Adventure puzzle to test. Test runs do not change campaign progress.</p>
    <div class="level-select-list" aria-label="Available Adventure levels">
      ${labSectionMarkup}
      <h2 class="level-select-section-title">Adventure Mode</h2>
      ${entries.map((entry) => `<button class="level-select-item" data-action="select-level" data-level-number="${entry.number}" aria-label="Level ${entry.number}, ${escapeHtml(entry.title)}, ${entry.puzzle.width} by ${entry.puzzle.height} grid${completedLevelIds.has(entry.id) ? ', completed' : ''}">
        <span class="level-select-number">${String(entry.number).padStart(2, '0')}</span>
        <span class="level-select-copy"><strong>${escapeHtml(entry.title)}</strong><small>${entry.puzzle.width} × ${entry.puzzle.height} grid${entry.devices?.length ? ` · ${[...new Set(entry.devices.map(({ kind }) => kind === 'hole' ? 'Black Hole' : kind === 'portal' ? 'Portal' : 'Countdown Blocker'))].join(' + ')}` : ''}</small></span>
        ${completedLevelIds.has(entry.id) ? '<span class="level-select-completed" aria-label="Completed">✓</span>' : '<span class="level-select-chevron" aria-hidden="true">›</span>'}
      </button>`).join('')}
    </div>
  </main>`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
}
