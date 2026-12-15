import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { campaignTarget } from '../src/app/persistence';
import { BoardViewport, arrowCompositionBounds } from '../src/app/viewport';
import { CURATED_LEVELS, catalogContentSignature, getCuratedLevel, getNextCuratedLevel, validateCuratedLevels } from '../src/game/catalog';
import { nearestArrowAt, validateLevel } from '../src/game/rules';
import { assertLabSolvable, certifyMonotonicMechanics, simulateLabMove, transitionLab, validateLab } from '../src/game/mechanicsLab/engine';
import { LAB_LEVELS } from '../src/game/mechanicsLab/catalog';
import { countdownValue, initialLabState, type LabLevel } from '../src/game/mechanicsLab/types';
import { exitDirection } from '../src/game/rules';

const sha = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const firstElevenPuzzleFingerprints = [
  '37cbe680ff4584bb62ce00e0b339cccfcba84b684e2067e9c785f9cc3f2d9faa',
  '9d1363d47f6ab4fe8f3ac389037123f94491934739fe5c23af31bbcad6b0515e',
  'fbdf1b1a9a9d0c4bf770fa3c4d998ebdcc82524a2290588b4f45375963361dd1',
  '80ecd915ed11398c641c227aa20ccab6a72d633a3cfa0d6cc45af5fda796a66d',
  'feb9d145cfe08f0727d658e237bf1967c01f08f5d550c9038e91d14ab86d911d',
  '3c9d31aacd0655d56ab83ecdd8a81e7b123c762650b8f85bfc691be1f95f26c6',
  '44f7b5a85a4d99d1ce148fcff0ca9c633c23514016cf45c920213269bdb16d07',
  'ede02d056c4a03569d6de3bb453ef11805d6acfc9b86f2d37856173eb4ab5c7d',
  '0e290edee0c2800c27bcc333023fa79fadd1190721b17358f1b5655d38e46017',
  'ba8800501a3d441642813d3fc46fdaafea2a77973689a57594ff99455ee42013',
  'c0a0d090a1080b538e29fa5eafcf1dab7f8c906c680c34cf0c8bf920abda4036',
];
const level12to20 = [
  ['first-flight-012', 'Into the Void', 7, 7, 10],
  ['first-flight-013', 'The Hungry Weave', 10, 10, 20],
  ['first-flight-014', 'Against the Count', 8, 8, 12],
  ['first-flight-015', 'Locked Paths', 12, 12, 30],
  ['first-flight-016', 'The Other Side', 8, 8, 12],
  ['first-flight-017', 'Crossroads', 12, 12, 30],
  ['first-flight-018', 'The Gathering', 14, 14, 40],
  ['first-flight-019', 'Through the Void', 16, 16, 50],
  ['first-flight-020', 'The Grand Escape', 20, 20, 70],
] as const;
const mechanicContentFingerprints = [
  'be9d36e97fe4010571b8ffa0bc13c1bb7bfaa78c5d7f0f1c1e2f853ed986799e',
  'f4d68c19e6742512179de23af4118fb6fdaeed761fb463b92e371e545f69948e',
  'b6f504ae5fdda0bebb565679696a987432ba5184cba0993e573646219758ba32',
  'a123a7d6ad673a29e712113ada6e8fe218978923eed1b674475a5e28304071ba',
  '4dfa199725c7071a311fccdb24c7afe03087f8388b6ed69bd58ca9823b943839',
  '7b388dbe5aa626c6310bd9c360117be14cfa6bb55d373e64a5be74cceafc3ba2',
  '80f7dca9fc3a1d7366234eb6f6c537b267d22035f6db12c9be6898e9518ac2f1',
  '2ff6e9a8b645ee7fe4fcb9de9bb79f222e5bbfcbf4ce47e7f828881da1174c4f',
  '67004360972060b6cc573e59cec946ca57a06af21445006e7b6eb4d0aece4109',
];
const contentFingerprint = (entry: (typeof CURATED_LEVELS)[number]) => createHash('sha256').update(catalogContentSignature(entry)).digest('hex');

const crossMechanicFixture: LabLevel = {
  id: 'round17-countdown-hole-cross-validation',
  title: 'Countdown into the Void',
  group: 'Combined Mechanics',
  purpose: 'A counted exit blocks one arrow while another is absorbed, then removal unlocks the exit.',
  puzzle: {
    number: 99, width: 4, height: 4,
    grid: { spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true },
    arrows: [
      { id: 'blocked-exit', path: [{ x: 1, y: 1 }, { x: 2, y: 1 }] },
      { id: 'hole-entry', path: [{ x: 4, y: 4 }, { x: 3, y: 4 }] },
    ],
  },
  devices: [
    { id: 'count-1', kind: 'countdown', at: { x: 3, y: 1 }, initialCount: 1 },
    { id: 'void', kind: 'hole', at: { x: 0, y: 4 } },
  ],
};

function asLab(entry: (typeof CURATED_LEVELS)[number]): LabLevel {
  const kinds = new Set(entry.devices?.map(({ kind }) => kind) ?? []);
  const group: LabLevel['group'] = kinds.size > 1 ? 'Combined Mechanics' : kinds.has('portal') ? 'Portals' : kinds.has('hole') ? 'Black Holes' : 'Countdown Blockers';
  return { id: entry.id, title: entry.title, group, purpose: entry.mechanicIntroduction ?? entry.designNote, puzzle: entry.puzzle, devices: entry.devices ?? [] };
}

describe('Round 16 permanent campaign mechanics', () => {
  it('preserves campaign identities, records current revisions, and keeps nine contiguous mechanic levels', () => {
    expect(CURATED_LEVELS).toHaveLength(20);
    expect(CURATED_LEVELS.slice(0, 11).map(({ puzzle }) => sha(puzzle))).toEqual(firstElevenPuzzleFingerprints);
    expect(CURATED_LEVELS.slice(11).map(({ id, title, puzzle }) => [id, title, puzzle.width, puzzle.height, puzzle.arrows.length])).toEqual(level12to20);
    expect(CURATED_LEVELS.slice(11).map(contentFingerprint)).toEqual(mechanicContentFingerprints);
    const crossroads = CURATED_LEVELS[16];
    expect(crossroads.contentVersion).toBe(2);
    expect(crossroads.devices).toEqual([
      { id: 'P', kind: 'portal', at: { x: 2, y: 6 }, partner: 'Q' },
      { id: 'Q', kind: 'portal', at: { x: 10, y: 12 }, partner: 'P' },
    ]);
    expect(crossroads.mechanicWitness).toHaveLength(crossroads.puzzle.arrows.length);
    expect(CURATED_LEVELS.map(({ number }) => number)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(CURATED_LEVELS.slice(11).every(({ mechanicWitness, puzzle }) => mechanicWitness?.length === puzzle.arrows.length)).toBe(true);
    expect(() => validateCuratedLevels()).not.toThrow();
  }, 180000);

  it.each(level12to20.map(([id]) => id))('%s uses valid true-grid device geometry and frozen routes', (id) => {
    const entry = getCuratedLevel(Number(id.slice(-3)));
    expect(entry?.devices?.length).toBeGreaterThan(0);
    expect(entry?.puzzle.grid).toEqual({ spacing: 1, origin: { x: 0, y: 0 }, pathOffset: 0, includeOuterBoundary: true });
    expect(() => validateLevel(entry!.puzzle)).not.toThrow();
    expect(() => validateLab(asLab(entry!))).not.toThrow();
    expect(new Set(entry!.puzzle.arrows.map(({ id: arrowId }) => arrowId)).size).toBe(entry!.puzzle.arrows.length);
    for (const arrow of entry!.puzzle.arrows) {
      for (let index = 0; index < arrow.path.length; index += 1) {
        const point = arrow.path[index];
        expect(Number.isInteger(point.x) && Number.isInteger(point.y)).toBe(true);
        expect(point.x).toBeGreaterThanOrEqual(0); expect(point.x).toBeLessThanOrEqual(entry!.puzzle.width);
        expect(point.y).toBeGreaterThanOrEqual(0); expect(point.y).toBeLessThanOrEqual(entry!.puzzle.height);
        if (index) {
          const previous = arrow.path[index - 1];
          const dx = Math.abs(point.x - previous.x), dy = Math.abs(point.y - previous.y);
          expect((dx === 0 && dy === 1) || (dy === 0 && dx === 1) || (dx === 1 && dy === 1)).toBe(true);
        }
      }
    }
  });

  it('uses exact state enumeration for introductory boards and monotonic proofs for larger boards', () => {
    for (const number of [12, 13, 14, 16]) {
      const entry = getCuratedLevel(number)!; const exact = assertLabSolvable(asLab(entry));
      expect(exact.exact).toBe(true); expect(exact.deadlocks).toEqual([]); expect(exact.terminalStates).toBe(1);
      expect(exact.witness).toHaveLength(entry.puzzle.arrows.length);
      expect(exact.states).toBeGreaterThan(0);
    }
    for (const entry of CURATED_LEVELS.filter(({ number }) => number >= 13 && number !== 14 && number !== 16)) {
      const certificate = certifyMonotonicMechanics(asLab(entry), entry.mechanicWitness);
      expect(certificate).toMatchObject({ method: 'monotonic-mechanics-certificate', completeGuarantee: true, arrowCount: entry.puzzle.arrows.length });
      expect(certificate.witness).toHaveLength(entry.puzzle.arrows.length);
      expect(certificate.initialLegalMoves.length).toBeGreaterThan(0);
      expect(new Set(certificate.witness.map(({ arrowId }) => arrowId)).size).toBe(entry.puzzle.arrows.length);
      expect(certificate.assumptions.join(' ')).toContain('countdown values only decrease');
    }
  });

  it('covers the authored black-hole, countdown, and portal teaching beats in the frozen witnesses', () => {
    const replay = (number: number) => {
      const entry = getCuratedLevel(number)!; const lab = asLab(entry); let state = initialLabState(lab);
      const events: Array<{ arrowId: string; kind: string; portals: string[]; endpoint?: string; direction: string; remainingBefore: number }> = [];
      for (const arrowId of entry.mechanicWitness ?? []) {
        const move = simulateLabMove(lab, state, arrowId);
        expect(move.kind).not.toBe('blocked');
        const arrow = entry.puzzle.arrows.find(({ id }) => id === arrowId)!; const d = exitDirection(arrow);
        const hole = move.kind === 'absorbed' ? entry.devices?.find((device) => device.kind === 'hole' && Math.hypot(device.at.x - move.segments.at(-1)!.b.x, device.at.y - move.segments.at(-1)!.b.y) < 1e-7) : undefined;
        events.push({ arrowId, kind: move.kind, portals: [...move.portals], endpoint: hole?.id ?? move.portals[0], direction: `${Math.sign(d.x)},${Math.sign(d.y)}`, remainingBefore: state.remaining.length });
        state = transitionLab(state, arrowId, move);
      }
      expect(state.remaining).toEqual([]);
      return { entry, lab, events };
    };

    const level13 = replay(13);
    const holeUse = new Map<string, Set<string>>();
    for (const event of level13.events.filter(({ kind }) => kind === 'absorbed')) {
      const users = holeUse.get(event.endpoint!) ?? new Set<string>(); users.add(event.arrowId); holeUse.set(event.endpoint!, users);
    }
    expect([...holeUse.values()].some((users) => users.size >= 2)).toBe(true);

    const level15 = getCuratedLevel(15)!;
    expect(level15.devices?.filter((device) => device.kind === 'countdown').map((device) => device.initialCount).sort((a,b) => a-b)).toEqual([5, 12]);
    expect(getCuratedLevel(14)?.devices?.filter((device) => device.kind === 'countdown').map((device) => device.initialCount)).toEqual([3]);
    for (const number of [14, 15, 18, 20]) {
      const entry = getCuratedLevel(number)!; const lab = asLab(entry); const witness = entry.mechanicWitness!;
      for (const countdown of entry.devices!.filter((device) => device.kind === 'countdown')) {
        let state = initialLabState(lab);
        for (let removed = 0; removed < countdown.initialCount - 1; removed += 1) {
          const id = witness[removed]; const move = simulateLabMove(lab, state, id); state = transitionLab(state, id, move);
        }
        const blockedByThisCountdown = state.remaining.filter((id) => id !== witness[countdown.initialCount - 1]
          && simulateLabMove(lab, state, id).blockedBy === countdown.id);
        expect(blockedByThisCountdown.length, `${entry.id} ${countdown.id} should obstruct an arrow before unlocking`).toBeGreaterThan(0);
        const unlockingMove = simulateLabMove(lab, state, witness[countdown.initialCount - 1]);
        expect(unlockingMove.kind).not.toBe('blocked');
        state = transitionLab(state, witness[countdown.initialCount - 1], unlockingMove);
        expect(countdownValue(lab, state, countdown)).toBe(0);
        const noLongerBlockedByThisStage = blockedByThisCountdown.filter((id) => state.remaining.includes(id)
          && simulateLabMove(lab, state, id).blockedBy !== countdown.id);
        expect(noLongerBlockedByThisStage.length, `${entry.id} ${countdown.id} should stop obstructing its route after its threshold`).toBeGreaterThan(0);
      }
    }

    const level16Exact = assertLabSolvable(asLab(getCuratedLevel(16)!));
    expect(new Set(level16Exact.portalWitnesses.map(({ arrowId }) => arrowId)).size).toBeGreaterThanOrEqual(1);
    expect(level16Exact.portalWitnesses.some(({ portals }) => portals.length > 0)).toBe(true);
    expect(level16Exact.portalWitnesses.every(({ portals }) => portals.every((portalId) => getCuratedLevel(16)!.devices!.some((device) => device.id === portalId)))).toBe(true);
    expect(new Set(level16Exact.portalWitnesses.map(({ direction }) => direction)).size).toBeGreaterThanOrEqual(1);

    const level17 = replay(17);
    const level17Portals = level17.events.filter(({ portals }) => portals.length > 0);
    const portalDirections = new Set(level17Portals.map(({ direction }) => direction));
    expect(new Set(level17Portals.map(({ arrowId }) => arrowId)).size).toBeGreaterThanOrEqual(3);
    expect(new Set(level17Portals.map(({ portals }) => portals[0])).size).toBe(2);
    expect(portalDirections.size).toBeGreaterThanOrEqual(3);
    expect([...portalDirections].some((direction) => direction.split(',').every((value) => value !== '0'))).toBe(true);

    const level18 = replay(18);
    const level18Counts = level18.entry.devices?.filter((device) => device.kind === 'countdown').map((device) => device.initialCount).sort((a,b) => a-b) ?? [];
    expect(level18Counts).toEqual([5, 20]);
    expect(level18.events.some(({ kind, remainingBefore }) => kind === 'absorbed' && level18.entry.puzzle.arrows.length - remainingBefore < 20)).toBe(true);

    const level19 = replay(19);
    expect(level19.events.filter(({ kind, portals }) => kind === 'absorbed' && portals.length > 0).length).toBeGreaterThanOrEqual(1);
    expect(level19.events.filter(({ kind, portals }) => kind === 'absorbed' && portals.length === 0).length).toBeGreaterThanOrEqual(1);
    expect(new Set(level19.events.filter(({ portals }) => portals.length > 0).map(({ portals }) => portals[0])).size).toBe(2);

    const level20 = replay(20);
    expect(level20.entry.puzzle.arrows).toHaveLength(70);
    expect(level20.entry.devices?.filter((device) => device.kind === 'countdown').map((device) => device.initialCount).sort((a,b) => a-b)).toEqual([10, 25, 50]);
    expect(level20.events.some(({ kind, portals }) => kind === 'absorbed' && portals.length > 0)).toBe(true);
    const level20DiagonalSegments = level20.entry.puzzle.arrows.flatMap(({ path }) => path.slice(1).map((point, index) => {
      const previous = path[index];
      return Math.abs(point.x - previous.x) === 1 && Math.abs(point.y - previous.y) === 1;
    }));
    expect(level20DiagonalSegments.filter(Boolean)).toHaveLength(2);
    const level20PortalMoves = level20.events.filter(({ portals }) => portals.length > 0);
    expect(new Set(level20PortalMoves.map(({ arrowId }) => arrowId))).toEqual(new Set(['r20-01', 'r20-03']));
    expect(new Set(level20PortalMoves.map(({ portals }) => portals[0]))).toEqual(new Set(['P', 'Q']));
    expect(level20PortalMoves.some(({ arrowId, kind }) => arrowId === 'r20-01' && kind === 'absorbed')).toBe(true);
    for (const device of level20.entry.devices!.filter((candidate) => candidate.kind === 'countdown')) {
      let state = initialLabState(level20.lab);
      for (let removed = 0; removed < device.initialCount; removed += 1) {
        const id = level20.entry.mechanicWitness![removed]; const move = simulateLabMove(level20.lab, state, id);
        state = transitionLab(state, id, move);
      }
      expect(countdownValue(level20.lab, state, device)).toBe(0);
    }
  }, 120000);

  it('cross-validates the monotonic proof against complete exact lab enumeration on small mechanic fixtures', () => {
    const fixtures = [
      ...['lab-countdown-001', 'lab-portal-cardinal-001', 'lab-portal-diagonal-001', 'lab-hole-001']
        .map((id) => LAB_LEVELS.find((item) => item.id === id)!),
      crossMechanicFixture,
    ];
    for (const level of fixtures) {
      const exact = assertLabSolvable(level); const certificate = certifyMonotonicMechanics(level);
      expect(exact.deadlocks).toEqual([]);
      expect(certificate.initialLegalMoves).toHaveLength(exact.initialActions);
      expect(certificate.witness).toHaveLength(level.puzzle.arrows.length);
      expect(exact.witness).toHaveLength(certificate.witness.length);
    }
  });

  it('uses device-aware framing and keeps every first route selectable on representative phones and desktop', () => {
    const viewports = [[320, 568], [390, 844], [430, 932], [1280, 800]] as const;
    for (const entry of CURATED_LEVELS.filter(({ number }) => number >= 12)) {
      let bounds = arrowCompositionBounds(entry.puzzle.arrows, 0)!;
      for (const device of entry.devices ?? []) bounds = { minX: Math.min(bounds.minX, device.at.x - .5), minY: Math.min(bounds.minY, device.at.y - .5), maxX: Math.max(bounds.maxX, device.at.x + .5), maxY: Math.max(bounds.maxY, device.at.y + .5) };
      for (const [width, height] of viewports) {
        const viewport = new BoardViewport(entry.puzzle.width, entry.puzzle.height);
        viewport.fitToContent(bounds, width, Math.round(height * .74), .12);
        const fit = viewport.viewBox;
        expect(fit.x).toBeLessThanOrEqual(bounds.minX); expect(fit.x + fit.width).toBeGreaterThanOrEqual(bounds.maxX);
        expect(fit.y).toBeLessThanOrEqual(bounds.minY); expect(fit.y + fit.height).toBeGreaterThanOrEqual(bounds.maxY);
        const arrow = entry.puzzle.arrows[0], point = arrow.path[0];
        expect(nearestArrowAt(point, entry.puzzle.arrows, .75, 0)).toBe(arrow.id);
        viewport.zoomAt(2, { x: entry.puzzle.width / 2, y: entry.puzzle.height / 2 }); viewport.panBy(2, 2); viewport.restoreFit();
        expect(viewport.viewBox).toEqual(fit);
      }
    }
  });

  it('continues after the previously completed eleven-level campaign without changing schema v5', () => {
    const save = { version: 5 as const, currentLevelId: 'first-flight-011', completedLevelIds: CURATED_LEVELS.slice(0, 11).map(({ id }) => id) };
    expect(campaignTarget(save, CURATED_LEVELS)?.id).toBe('first-flight-012');
    expect(getNextCuratedLevel(getCuratedLevel(11)! )?.id).toBe('first-flight-012');
    expect(getNextCuratedLevel(getCuratedLevel(19)! )?.id).toBe('first-flight-020');
    expect(getNextCuratedLevel(getCuratedLevel(20)!)).toBeUndefined();
    expect(catalogContentSignature(getCuratedLevel(11)!)).toBe(catalogContentSignature(CURATED_LEVELS[10]));
  });
});
