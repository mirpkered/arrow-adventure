import { describe, expect, it } from 'vitest';
import { CURATED_LEVELS } from '../src/game/catalog';
import { campaignTarget, DEFAULT_SETTINGS, PRODUCTION_STORAGE_KEYS, QA_STORAGE_KEYS, loadGameSave, loadSettings, prefersDarkTheme, saveGame, saveSettings, type StorageLike } from '../src/app/persistence';

function storageFixture(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: StorageLike = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, value); },
    removeItem: (key) => { data.delete(key); },
  };
  return { storage, data };
}

describe('permanent progression persistence', () => {
  it('persists appearance and independent audio preferences with safe defaults', () => {
    const { storage } = storageFixture();
    expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);
    const settings = { version: 1 as const, appearance: 'dark' as const, backgroundMusic: true, soundEffects: false };
    expect(saveSettings(storage, settings)).toBe(true);
    expect(loadSettings(storage)).toEqual(settings);
    storage.setItem(PRODUCTION_STORAGE_KEYS.settings, JSON.stringify({ version: 1, appearance: 'invalid', backgroundMusic: false, soundEffects: true }));
    expect(loadSettings(storage).appearance).toBe('light');
  });

  it('defaults first launches to Light and preserves valid explicit Light, Dark, and Automatic preferences', () => {
    const { storage } = storageFixture();
    expect(DEFAULT_SETTINGS.appearance).toBe('light');
    expect(loadSettings(storage).appearance).toBe('light');
    for (const appearance of ['light', 'dark', 'automatic'] as const) {
      const settings = { ...DEFAULT_SETTINGS, appearance };
      expect(saveSettings(storage, settings)).toBe(true);
      expect(loadSettings(storage).appearance).toBe(appearance);
    }
    expect(prefersDarkTheme('light', true)).toBe(false);
    expect(prefersDarkTheme('dark', false)).toBe(true);
    expect(prefersDarkTheme('automatic', true)).toBe(true);
    expect(prefersDarkTheme('automatic', false)).toBe(false);
  });

  it('writes only permanent credits and level identity', () => {
    const {storage,data} = storageFixture();
    const progress = {version:5 as const,currentLevelId:CURATED_LEVELS[6].id,completedLevelIds:CURATED_LEVELS.slice(0,6).map(x=>x.id), hearts:1,remainingArrowIds:[],redArrowIds:['g01']};
    saveGame(storage,progress);
    expect(JSON.parse(data.get(PRODUCTION_STORAGE_KEYS.game)!)).toEqual({version:5,currentLevelId:progress.currentLevelId,completedLevelIds:progress.completedLevelIds});
    expect(loadGameSave(storage,CURATED_LEVELS)).toEqual({version:5,currentLevelId:progress.currentLevelId,completedLevelIds:progress.completedLevelIds});
  });
  it.each([3,4])('migrates v%s partial boards without trusting board fields or inferring completion', version => {
    const key = `arrow-adventure.production.game.v${version}`;
    const old = JSON.stringify({version,currentLevelId:CURATED_LEVELS[6].id,completedLevelIds:CURATED_LEVELS.slice(0,6).map(x=>x.id),remainingArrowIds:[],redArrowIds:['invalid'],hearts:0,levelComplete:true});
    const {storage,data}=storageFixture({[key]:old});
    const result=loadGameSave(storage,CURATED_LEVELS)!;
    expect(result.currentLevelId).toBe(CURATED_LEVELS[6].id);
    expect(result.completedLevelIds).toHaveLength(6);
    expect(Object.keys(result).sort()).toEqual(['completedLevelIds','currentLevelId','version']);
    expect(data.has(key)).toBe(false);
    expect(loadGameSave(storage,CURATED_LEVELS)).toEqual(result);
  });
  it('preserves the migration source when writes fail',()=>{
    const key=PRODUCTION_STORAGE_KEYS.previousGame;
    const raw=JSON.stringify({version:4,currentLevelId:CURATED_LEVELS[2].id,completedLevelIds:[CURATED_LEVELS[0].id]});
    const {storage,data}=storageFixture({[key]:raw});
    storage.setItem=()=>{throw new Error('quota');};
    expect(loadGameSave(storage,CURATED_LEVELS)?.completedLevelIds).toEqual([CURATED_LEVELS[0].id]);
    expect(data.get(key)).toBe(raw);
  });
  it('advances completed targets and supports future catalog additions',()=>{
    const save={version:5 as const,currentLevelId:CURATED_LEVELS[9].id,completedLevelIds:CURATED_LEVELS.slice(0,10).map(x=>x.id)};
    expect(campaignTarget(save,CURATED_LEVELS)?.number).toBe(11);
    save.completedLevelIds.push(CURATED_LEVELS[10].id);
    expect(campaignTarget(save,CURATED_LEVELS)?.number).toBe(12);
    save.completedLevelIds.push(CURATED_LEVELS[11].id);
    const future={...CURATED_LEVELS[11],id:'first-flight-013',number:13};
    expect(campaignTarget(save,[...CURATED_LEVELS,future])?.number).toBe(13);
  });
  it('ignores malformed records, filters retired identities, and isolates settings and QA',()=>{
    const prefs=JSON.stringify({version:1,appearance:'dark',backgroundMusic:true,soundEffects:false});
    const {storage,data}=storageFixture({[PRODUCTION_STORAGE_KEYS.game]:'{broken',[PRODUCTION_STORAGE_KEYS.settings]:prefs});
    expect(loadGameSave(storage,CURATED_LEVELS)).toBeNull();
    expect(data.get(PRODUCTION_STORAGE_KEYS.game)).toBe('{broken');
    saveGame(storage,{version:5,currentLevelId:'retired',completedLevelIds:['retired',CURATED_LEVELS[0].id]});
    expect(loadGameSave(storage,CURATED_LEVELS)?.currentLevelId).toBe(CURATED_LEVELS[1].id);
    expect(loadGameSave(storage,CURATED_LEVELS,QA_STORAGE_KEYS)).toBeNull();
    expect(data.get(PRODUCTION_STORAGE_KEYS.settings)).toBe(prefs);
  });
});
