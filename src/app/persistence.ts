import type { CuratedLevel } from '../game/types';

export type StorageEnvironment = 'production' | 'qa';
export type StorageKeys = { game: string; previousGame: string; retiredGame: string; settings: string };
export function storageKeysFor(environment: StorageEnvironment): StorageKeys {
  return {
    game: `arrow-adventure.${environment}.game.v5`,
    previousGame: `arrow-adventure.${environment}.game.v4`,
    retiredGame: `arrow-adventure.${environment}.game.v2`,
    settings: `arrow-adventure.${environment}.settings.v1`,
  };
}
export const PRODUCTION_STORAGE_KEYS = storageKeysFor('production');
export const QA_STORAGE_KEYS = storageKeysFor('qa');

export type GameSave = {
  version: 5;
  currentLevelId: string;
  completedLevelIds: string[];
};

/** A valid unfinished selected level wins; otherwise advance to the first unfinished level. */
export function campaignTarget(save: GameSave, catalog: readonly CuratedLevel[]): CuratedLevel | undefined {
  return catalog.find(entry => entry.id === save.currentLevelId && !save.completedLevelIds.includes(entry.id))
    ?? catalog.find(entry => !save.completedLevelIds.includes(entry.id));
}

export type Appearance = 'light' | 'dark' | 'automatic';
export type PlayerSettings = { version: 1; appearance: Appearance; backgroundMusic: boolean; soundEffects: boolean };
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function prefersDarkTheme(appearance: Appearance, systemPrefersDark: boolean): boolean {
  return appearance === 'dark' || (appearance === 'automatic' && systemPrefersDark);
}

export const DEFAULT_SETTINGS: PlayerSettings = {
  version: 1,
  appearance: 'light',
  backgroundMusic: false,
  soundEffects: true,
};

function readJson(storage: StorageLike, key: string): unknown {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) as unknown : null;
  } catch { return null; }
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string') && new Set(value).size === value.length;
}

export function retireIncompatibleProgress(storage: StorageLike, keys = PRODUCTION_STORAGE_KEYS): void {
  try {
    storage.removeItem(keys.retiredGame);
    storage.removeItem(keys.game.replace(/\.v5$/, '.v1'));
    storage.removeItem('mirpworks.arrow-adventure.save.v1');
    storage.removeItem('mirpworks.arrow-adventure.save.v2');
  } catch { /* The catalog versioned key keeps old saves from loading even if removal is blocked. */ }
}

export function loadGameSave(storage: StorageLike, catalog: readonly CuratedLevel[], keys = PRODUCTION_STORAGE_KEYS): GameSave | null {
  const sources = [keys.game, keys.previousGame, keys.previousGame.replace(/\.v4$/, '.v3')];
  for (const key of sources) {
    const raw = readJson(storage, key);
    if (!raw || typeof raw !== 'object') continue;
    const data = raw as Record<string, unknown>;
    if (![3, 4, 5].includes(data.version as number) || typeof data.currentLevelId !== 'string'
      || !isStringArray(data.completedLevelIds)) continue;
    // Completion comes only from explicit credits, never from remaining-arrow or completion flags.
    const completedLevelIds = data.completedLevelIds.filter(id => catalog.some(entry => entry.id === id));
    const selected = catalog.find(entry => entry.id === data.currentLevelId);
    const first = catalog.find(entry => !completedLevelIds.includes(entry.id)) ?? catalog.at(-1);
    if (!first) return null;
    const save: GameSave = { version: 5, currentLevelId: selected?.id ?? first.id, completedLevelIds };
    const target = campaignTarget(save, catalog);
    if (target) save.currentLevelId = target.id;
    if (key !== keys.game && saveGame(storage, save, keys)) {
      try { storage.removeItem(key); } catch { /* The new record takes precedence. */ }
    }
    return save;
  }
  return null;
}

export function saveGame(storage: StorageLike, save: GameSave, keys = PRODUCTION_STORAGE_KEYS): boolean {
  // Serialize only the permanent progression whitelist, even if callers pass extra fields.
  const progress: GameSave = { version: 5, currentLevelId: save.currentLevelId, completedLevelIds: [...save.completedLevelIds] };
  try { storage.setItem(keys.game, JSON.stringify(progress)); return true; } catch { return false; }
}

export function clearGameSave(storage: StorageLike, keys = PRODUCTION_STORAGE_KEYS): void {
  try { storage.removeItem(keys.game); storage.removeItem(keys.previousGame); } catch { /* Storage can be disabled by the browser. */ }
}

export function loadSettings(storage: StorageLike, keys = PRODUCTION_STORAGE_KEYS): PlayerSettings {
  const data = readJson(storage, keys.settings);
  if (!data || typeof data !== 'object') return { ...DEFAULT_SETTINGS };
  const candidate = data as Partial<PlayerSettings>;
  return {
    version: 1,
    appearance: candidate.appearance === 'light' || candidate.appearance === 'dark' || candidate.appearance === 'automatic'
      ? candidate.appearance : DEFAULT_SETTINGS.appearance,
    backgroundMusic: typeof candidate.backgroundMusic === 'boolean' ? candidate.backgroundMusic : DEFAULT_SETTINGS.backgroundMusic,
    soundEffects: typeof candidate.soundEffects === 'boolean' ? candidate.soundEffects : DEFAULT_SETTINGS.soundEffects,
  };
}

export function saveSettings(storage: StorageLike, settings: PlayerSettings, keys = PRODUCTION_STORAGE_KEYS): boolean {
  try { storage.setItem(keys.settings, JSON.stringify({ ...settings, version: 1 })); return true; } catch { return false; }
}
