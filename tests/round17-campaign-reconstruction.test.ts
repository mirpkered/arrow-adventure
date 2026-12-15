import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CURATED_LEVELS, catalogContentSignature, validateCuratedLevels } from '../src/game/catalog';
import { simulateMove, solveLevel, validateLevel } from '../src/game/rules';
import { auditBlockerGraph, auditReachableStates } from '../src/game/stateAudit';
import { certifyMonotonicMechanics, simulateLabMove, transitionLab } from '../src/game/mechanicsLab/engine';
import type { LabLevel } from '../src/game/mechanicsLab/types';
import type { CuratedLevel } from '../src/game/types';
import approvedBaseline from '../docs/archive/round-17a-approved-baseline/adventure-catalog.json';
import decisions from '../docs/round17a-candidate-decisions.json';
import round17bBaseline from '../docs/archive/round-17b-baseline/adventure-catalog.json';
import round17cBaseline from '../docs/archive/round-17c-before-dead-space/adventure-catalog.json';
import round17cDecisions from '../docs/round17c-candidate-decisions.json';
import round17bDecisions from '../docs/round17b-candidate-decisions.json';
import round17Level5Before from '../docs/archive/round-17/level-05-before.json';
import round17Level6Before from '../docs/archive/round-17/level-06-before.json';
import round17Level7Before from '../docs/archive/round-17/level-07-before.json';
import round17Level8Before from '../docs/archive/round-17/level-08-before.json';
import round17Level9Before from '../docs/archive/round-17/level-09-before.json';
import round17dDecisions from '../docs/round17d-candidate-decisions.json';
import round18Baseline from '../docs/archive/round-18-original-campaign/adventure-catalog.json';
import round17dStartingCatalog from '../docs/archive/round-17d-before-campaign-completion/adventure-catalog.json';

const sha = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const asLab = (entry: (typeof CURATED_LEVELS)[number]): LabLevel => ({
  id: entry.id, title: entry.title, group: 'Campaign', purpose: entry.mechanicIntroduction ?? entry.designNote,
  puzzle: entry.puzzle, devices: entry.devices ?? [],
});
const baseline = approvedBaseline.levels as CuratedLevel[];
const round17aBaseline = round17bBaseline.levels as CuratedLevel[];
const round17aChanged = [6, 7, 8, 9, 10] as const;
const changed = [8, 9, 10] as const;
const round17dChanged = [12, 14, 16] as const;

describe('Round 17A condensed campaign compositions', () => {
  it('retains the original pre-Round-17 campaign geometry archive', () => {
    const originalRound17Definitions = [round17Level5Before, round17Level6Before, round17Level7Before, round17Level8Before, round17Level9Before];
    expect(originalRound17Definitions.map(({ puzzle }) => sha(puzzle))).toEqual([
      '0889f74c4ebe063b8d864607e518ea6141fd3ca6227c32cb494e1b8f61e87381',
      '45c271cfd0f4ee3e06861df354beae8268563ea74985da621231a5428761447e',
      '9f200a0053c18a3c5a623bf2ed89f91597465dff3028495b3b8b29ee5298c5da',
      '1dd5053b4150f4a3737c28ca3532af84c0072e97394f072f0f1b75a0cf6970d8',
      '3dcaabc3e960b6f81a48f4c279daed071e1c862656b83245f1753fa9e78a655c',
    ]);
  });

  it('preserves recoverable Round 17A geometry and pins every intentional replacement', () => {
    expect(baseline).toHaveLength(20);
    expect(round17aBaseline).toHaveLength(20);
    expect(decisions.decisions.map(({ level, arrowsBefore, arrowsAfter, contentVersionBefore, contentVersionAfter }) =>
      [level, arrowsBefore, arrowsAfter, contentVersionBefore, contentVersionAfter])).toEqual([
      [6, 18, 19, 2, 3], [7, 20, 23, 3, 4], [8, 25, 26, 2, 3], [9, 30, 33, 2, 3], [10, 62, 33, 1, 2],
    ]);
    for (const number of round17aChanged) {
      const decision = decisions.decisions.find((entry) => entry.level === number)!;
      expect(sha(baseline[number - 1].puzzle), `Level ${number} archived puzzle`).toBe(decision.previousPuzzleFingerprint);
      const archived = round17aBaseline[number - 1];
      expect(archived.id).toBe(baseline[number - 1].id);
      expect(archived.number).toBe(number);
      expect(archived.contentVersion).toBe(decision.contentVersionAfter);
      expect(sha(archived.puzzle), `Level ${number} Round 17A puzzle`).toBe(decision.replacementPuzzleFingerprint);
      expect(archived.puzzle.arrows).toHaveLength(decision.arrowsAfter);
    }
  });

  it('pins the Round 17B replacements while retaining all other Round 17A campaign definitions', () => {
    expect(round17bDecisions.decisions.map(({ level, arrowsBefore, arrowsAfter, contentVersionBefore, contentVersionAfter }) =>
      [level, arrowsBefore, arrowsAfter, contentVersionBefore, contentVersionAfter])).toEqual([
      [8, 26, 32, 3, 4], [9, 33, 39, 3, 4], [10, 33, 39, 2, 3],
    ]);
    expect(CURATED_LEVELS).toHaveLength(20);
    expect(CURATED_LEVELS.map(({ id }) => id)).toEqual(round17aBaseline.map(({ id }) => id));
    expect(CURATED_LEVELS.map(({ number }) => number)).toEqual(round17aBaseline.map(({ number }) => number));
    for (const decision of round17bDecisions.decisions) {
      const active = CURATED_LEVELS[decision.level - 1];
      const round17c = round17cDecisions.acceptedLevels.find(({ number }) => number === decision.level)!;
      expect(active.id).toBe(decision.id);
      expect(active.contentVersion).toBe(round17c.final.contentVersion);
      expect(sha(active.puzzle), `Level ${decision.level} Round 17C puzzle`).toBe(round17c.final.geometryFingerprint);
      expect(active.puzzle.arrows).toHaveLength(round17c.final.arrowCount);
    }
    for (let number = 1; number <= 20; number += 1) {
      if (changed.includes(number as (typeof changed)[number]) || number === 17 || round17dChanged.includes(number as (typeof round17dChanged)[number])) continue;
      expect(catalogContentSignature(CURATED_LEVELS[number - 1]), `Level ${number} catalog content`)
        .toEqual(catalogContentSignature(round17aBaseline[number - 1]));
    }
  });

  it('pins Level 17 device redistribution while preserving its route geometry', () => {
    const decision = round17cDecisions.acceptedLevels.find(({ number }) => number === 17)!;
    const active = CURATED_LEVELS[16];
    const source = (round17cBaseline.levels as CuratedLevel[])[16];
    expect(active.contentVersion).toBe(source.contentVersion + 1);
    expect(sha(active.puzzle)).toBe(decision.final.geometryFingerprint);
    expect(active.puzzle).toEqual(source.puzzle);
    expect(active.devices?.map(({ at }) => at)).toEqual([{ x: 2, y: 6 }, { x: 10, y: 12 }]);
    expect(active.mechanicWitness).toHaveLength(active.puzzle.arrows.length);
  });

  it('preserves the Round 17D rejected definitions and pins the Round 18 historical restorations', () => {
    expect(round17dDecisions.changedLevels.map(({ level, arrowsBefore, arrowsAfter, contentVersionBefore, contentVersionAfter }) =>
      [level, arrowsBefore, arrowsAfter, contentVersionBefore, contentVersionAfter])).toEqual([
      [12, 10, 9, 1, 2], [14, 12, 8, 1, 2], [16, 12, 8, 1, 2],
    ]);
    for (const decision of round17dDecisions.changedLevels) {
      const active = CURATED_LEVELS[decision.level - 1];
      const round18Start = round18Baseline.levels[decision.level - 1] as CuratedLevel;
      const archivedOriginal = round17dStartingCatalog.levels[decision.level - 1] as CuratedLevel;
      expect(round18Start.id).toBe(decision.id);
      expect(round18Start.contentVersion).toBe(decision.contentVersionAfter);
      expect(sha(round18Start.puzzle)).toBe(decision.finalGeometryFingerprint);
      expect(round18Start.puzzle.arrows).toHaveLength(decision.arrowsAfter);
      expect(active.id).toBe(decision.id);
      expect(active.contentVersion).toBe(round18Start.contentVersion + 1);
      expect(sha(active.puzzle)).toBe(sha(archivedOriginal.puzzle));
      expect(active.designNote).toContain('Round 18 controlled-diagonal correction');
      expect(active.mechanicWitness).toHaveLength(active.puzzle.arrows.length);
      expect(() => validateLevel(active.puzzle)).not.toThrow();
    }
    const introduction = CURATED_LEVELS[13];
    const countdown = introduction.devices!.find((device) => device.kind === 'countdown')!;
    expect(countdown).toMatchObject({ id: 'count-3', initialCount: 3, at: { x: 1, y: 2 } });
    const target = introduction.puzzle.arrows.find(({ id }) => id === 'r14-01')!;
    const targetLab = asLab(introduction);
    const initial = { remaining: introduction.puzzle.arrows.map(({ id }) => id) };
    expect(simulateLabMove(targetLab, initial, target.id)).toMatchObject({ kind: 'blocked', blockedBy: 'count-3' });
    let state = initial;
    for (const id of introduction.mechanicWitness!.slice(0, 3)) {
      const move = simulateLabMove(targetLab, state, id);
      expect(move.kind).not.toBe('blocked');
      state = transitionLab(state, id, move);
    }
    expect(simulateLabMove(targetLab, state, target.id).kind).not.toBe('blocked');
    const portal = CURATED_LEVELS[15];
    const portalProof = certifyMonotonicMechanics(asLab(portal), portal.mechanicWitness);
    expect(portalProof.completeGuarantee).toBe(true);
    expect(new Set(portalProof.portalInteractions.flatMap(({ portals }) => portals))).toEqual(new Set(['P', 'Q']));
  });

  it('validates geometry, DAG certificates, and complete simulator witnesses for changed Levels 8–10', () => {
    for (const number of changed) {
      const entry = CURATED_LEVELS[number - 1];
      expect(() => validateLevel(entry.puzzle), entry.id).not.toThrow();
      const graph = auditBlockerGraph(entry.puzzle);
      expect(graph).toMatchObject({ method: 'static-blocker-dag', stateEnumeration: false, completeGuarantee: true, dependencyCycles: [] });
      expect(graph.arrowCount).toBe(entry.puzzle.arrows.length);
      expect(graph.removalSequence).toHaveLength(entry.puzzle.arrows.length);
      expect(() => auditReachableStates(entry.puzzle)).toThrow(/bounded to 20 arrows/i);

      const witness = solveLevel(entry.puzzle);
      expect(witness).toHaveLength(entry.puzzle.arrows.length);
      let remaining = [...entry.puzzle.arrows];
      for (const id of witness!) {
        const moving = remaining.find((arrow) => arrow.id === id)!;
        const stationary = remaining.filter((arrow) => arrow.id !== id);
        expect(simulateMove(moving, stationary, entry.puzzle.width, entry.puzzle.height, entry.puzzle.grid).ok, `${entry.id}/${id}`).toBe(true);
        remaining = stationary;
      }
      expect(remaining).toEqual([]);
    }
  }, 120000);

  it('keeps the full campaign catalog structurally valid', () => {
    expect(() => validateCuratedLevels(CURATED_LEVELS as readonly CuratedLevel[])).not.toThrow();
  }, 180000);
});
