import { CURATED_LEVELS, getCuratedLevel, getNextCuratedLevel } from './game/catalog';
import { completeLevel, directionName, exitDirection, moveArrowDistance, nearestArrowAt, simulateMove, solveLevel } from './game/rules';
import { createActionGate, isTapPointerCompletion } from './game/input';
import { advanceSession, createRun, loseHeart, shouldPersistProgress, type PrototypeSession } from './game/session';
import { ARROW_STROKE_WIDTH, PATH_POINT_OFFSET, arrowHeadTriangle, toBoardPoint, toPathPoint } from './game/geometry';
import { GameAudio } from './app/audio';
import { movementDuration, NORMAL_MOVE_SPEED, RETURN_MOVE_SPEED } from './app/motion';
import { campaignTarget, loadGameSave, loadSettings, prefersDarkTheme, retireIncompatibleProgress, saveGame, saveSettings, storageKeysFor, type Appearance, type GameSave, type PlayerSettings, type StorageLike } from './app/persistence';
import { showLaunchSplash } from './app/launchSplash';
import { arrowCompositionBounds, BoardViewport } from './app/viewport';
import { boardGridMarkup } from './app/boardGrid';
import { renderLevelSelect, selectableLevel } from './app/levelSelect';
import type { Arrow, Level, Point } from './game/types';
import { labFrame, simulateLabMove, transitionLab } from './game/mechanicsLab/engine';
import { countdownValue, initialLabState, type LabLevel, type LabMove, type LabState } from './game/mechanicsLab/types';
import { highlightCountdownBlocker, labArrowSvg, labDevicesSvg } from './game/mechanicsLab/render';
import { blockedMoveCostsHeart } from './game/collisionPolicy';
import { legalMoves } from './game/stateAudit';
import type { DiagnosticFlags, QABoardSnapshot } from './qa/qaPanel';
import './style.css';

const app = document.querySelector<HTMLDivElement>('#app')!;
const QA_MODE = import.meta.env.DEV || import.meta.env.VITE_QA_MODE === 'true';
const PRELAUNCH_LEVEL_SELECT = import.meta.env.VITE_ENABLE_PRELAUNCH_LEVEL_SELECT === 'true';
const MECHANICS_LAB = PRELAUNCH_LEVEL_SELECT && import.meta.env.VITE_ENABLE_MECHANICS_LAB === 'true';
const DESIGN_LAB = PRELAUNCH_LEVEL_SELECT && import.meta.env.VITE_ENABLE_DESIGN_LAB === 'true';
const CONSTRUCTION_LAB = PRELAUNCH_LEVEL_SELECT && import.meta.env.VITE_ENABLE_CONSTRUCTION_LAB === 'true';
let labSettingsResume: (() => void) | undefined;
const BASE = import.meta.env.BASE_URL;
const storageKeys = storageKeysFor(import.meta.env.VITE_QA_MODE === 'true' ? 'qa' : 'production');
const actionGate = createActionGate(220);
const audio = new GameAudio();
const storage: StorageLike | undefined = (() => { try { return window.localStorage; } catch { return undefined; } })();

showLaunchSplash(document, window, `${BASE}branding/mirpworks-logo.jpg`);

let settings: PlayerSettings = storage ? loadSettings(storage, storageKeys) : { version: 1, appearance: 'light', backgroundMusic: false, soundEffects: true };
if (storage) retireIncompatibleProgress(storage, storageKeys);
audio.setPreferences(settings.backgroundMusic, settings.soundEffects);
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (settings.appearance === 'automatic') applyAppearance();
});

type Screen = 'title' | 'level-select' | 'settings' | 'credits' | 'game' | 'pause' | 'complete' | 'out' | 'prototype-select';
let screen: Screen = 'title';
let settingsReturn: 'title' | 'pause' = 'title';
let savedGame: GameSave | null = storage ? loadGameSave(storage, CURATED_LEVELS, storageKeys) : null;
type QAPrototypeReviewModule = typeof import('./qa/prototypeReview');
type QAPrototypeReturnState = {
  level: Level;
  arrows: Arrow[];
  hearts: number;
  redArrowIds: string[];
  mechanicLevel: LabLevel | null;
  mechanicState: LabState;
  notice: string;
  temporaryQARun: boolean;
  testSession: boolean;
  screen: 'game' | 'pause' | 'out';
};
let prototypeReviewModule: QAPrototypeReviewModule | undefined;
let activePrototype: QAPrototypeReviewModule['PROTOTYPE_REVIEWS'][number] | null = null;
let prototypeReturnState: QAPrototypeReturnState | null = null;
let session: PrototypeSession = { levelNumber: 1 };
let catalogEntry = getCuratedLevel(1)!;
let level: Level = catalogEntry.puzzle;
let campaignMechanicLevel: LabLevel | null = null;
let campaignMechanicState: LabState = { remaining: [] };
let changingMechanicDevices = new Set<string>();
let vanishingMechanicDevices = new Set<string>();
let mechanicVanishTimer = 0;
let arrows: Arrow[] = [];
let completedIds = new Set<string>(savedGame?.completedLevelIds ?? []);
let hearts = 3;
let redArrowIds = new Set<string>();
let busy = false;
let temporaryQARun = false;
let testSession = false;
let qaHighlightedArrowId: string | null = null;
let notice = '';
let animatingId: string | null = null;
let animationToken = 0;
let speedMultiplier = 2;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let strokeWidth = ARROW_STROKE_WIDTH;
let diagnostics: DiagnosticFlags = { ids: false, ownership: false, hitTargets: false, geometry: false };
let qaPanel: { open: () => void; bind: (target: HTMLElement, open: () => void) => () => void } | undefined;
let unbindHold: (() => void) | undefined;
let viewport = new BoardViewport(level.width, level.height);
let cameraNeedsFit = true;
const activePointers = new Map<number, Point>();
let pointerOrigin: Point | undefined;
let pointerMoved = false;
let pinchDistance: number | undefined;

const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
const gameLogo = `${BASE}branding/arrow-adventure-official-logo.png`;

function applyAppearance(): void {
  if (settings.appearance === 'automatic') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.dataset.theme = settings.appearance;
  const dark = prefersDarkTheme(settings.appearance, window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', dark ? '#17191D' : '#F7F7F2');
}

function applyStrokeWidth(): void {
  document.documentElement.style.setProperty('--arrow-stroke-width', String(strokeWidth));
}

function getLevel(number: number) { return getCuratedLevel(number); }

function mechanicLevelForEntry(entry: typeof catalogEntry): LabLevel | null {
  if (!entry.devices?.length) return null;
  const kinds = new Set(entry.devices.map(({ kind }) => kind));
  const group: LabLevel['group'] = kinds.size > 1 ? 'Combined Mechanics'
    : kinds.has('portal') ? 'Portals' : kinds.has('hole') ? 'Black Holes' : 'Countdown Blockers';
  const authoredPurpose = entry.mechanicIntroduction ?? entry.designNote;
  const purpose = entry.devices.some(({ kind }) => kind === 'countdown')
    ? `An arrow turns red when its path is blocked. Numbered blocks do not cost hearts. ${authoredPurpose}`
    : authoredPurpose;
  return { id: entry.id, title: entry.title, group, purpose, puzzle: entry.puzzle, devices: entry.devices };
}

/** Animation frames are never persisted; only campaign identity and completion credits are saved. */
function persistProgress(completed = false): void {
  const kind = activePrototype ? 'prototype-review' : testSession ? 'prelaunch-level-select' : 'adventure';
  if (!shouldPersistProgress(kind, busy) || temporaryQARun) return;
  const nextLevel = completed ? getNextCuratedLevel(catalogEntry) : undefined;
  const next: GameSave = { version: 5, currentLevelId: nextLevel?.id ?? catalogEntry.id, completedLevelIds: [...completedIds] };
  savedGame = next;
  if (storage) saveGame(storage, next, storageKeys);
}

function startLevel(number: number, temporaryQA = false, isTestSession = false): void {
  animationToken += 1;
  actionGate.reset();
  const entry = getLevel(number);
  if (!entry) return;
  activePrototype = null;
  prototypeReturnState = null;
  temporaryQARun = temporaryQA;
  testSession = isTestSession;
  qaHighlightedArrowId = null;
  session = { levelNumber: entry.number };
  catalogEntry = entry;
  level = entry.puzzle;
  campaignMechanicLevel = mechanicLevelForEntry(entry);
  campaignMechanicState = campaignMechanicLevel ? initialLabState(campaignMechanicLevel) : { remaining: [] };
  changingMechanicDevices.clear();
  vanishingMechanicDevices.clear();
  clearTimeout(mechanicVanishTimer);
  const run = createRun(level);
  arrows = run.arrows;
  hearts = run.hearts;
  redArrowIds = new Set();
  notice = '';
  busy = false;
  animatingId = null;
  leavePending = false;
  screen = 'game';
  viewport.reset(level.width, level.height);
  cameraNeedsFit = true;
  if (!temporaryQARun && !testSession) persistProgress(false);
  render();
}

function startNewGame(): void {
  completedIds = new Set(savedGame?.completedLevelIds ?? []);
  startLevel(1);
}

function continueGame(): void {
  const save = savedGame ?? (storage ? loadGameSave(storage, CURATED_LEVELS, storageKeys) : null);
  if (!save) { startNewGame(); return; }
  completedIds = new Set(save.completedLevelIds);
  const entry = campaignTarget(save, CURATED_LEVELS);
  if (entry) startLevel(entry.number);
  else { screen = 'title'; render(); }
}

let leavePending = false;
function leaveForTitle(): void {
  animationToken += 1;
  testSession = false;
  leavePending = false;
  arrows = [];
  redArrowIds.clear();
  hearts = 3;
  screen = 'title';
  render();
}

function copyArrows(source: Arrow[]): Arrow[] {
  return source.map((arrow) => ({ ...arrow, path: arrow.path.map((point) => ({ ...point })) }));
}

function capturePrototypeReturnState(): QAPrototypeReturnState {
  return {
    level,
    arrows: copyArrows(arrows),
    hearts,
    redArrowIds: [...redArrowIds],
    mechanicLevel: campaignMechanicLevel,
    mechanicState: { remaining: [...campaignMechanicState.remaining] },
    notice,
    temporaryQARun,
    testSession,
    screen: screen === 'pause' || screen === 'out' ? screen : 'game',
  };
}

function enterPrototypeReview(): void {
  if (!QA_MODE || busy || !prototypeReviewModule) return;
  if (!prototypeReturnState) prototypeReturnState = capturePrototypeReturnState();
  animationToken += 1;
  actionGate.reset();
  activePrototype = null;
  testSession = false;
  qaHighlightedArrowId = null;
  screen = 'prototype-select';
  render();
}

function startPrototypeReview(id: string): void {
  if (!QA_MODE || !prototypeReviewModule || busy) return;
  const selection = prototypeReviewModule.createPrototypeReviewRun(id);
  if (!selection) return;
  if (!prototypeReturnState) prototypeReturnState = capturePrototypeReturnState();
  animationToken += 1;
  actionGate.reset();
  activePrototype = selection.prototype;
  campaignMechanicLevel = null;
  campaignMechanicState = { remaining: [] };
  level = selection.prototype.puzzle;
  arrows = selection.run.arrows;
  hearts = selection.run.hearts;
  redArrowIds = new Set();
  temporaryQARun = true;
  testSession = false;
  qaHighlightedArrowId = null;
  notice = '';
  busy = false;
  animatingId = null;
  leavePending = false;
  screen = 'game';
  viewport.reset(level.width, level.height);
  cameraNeedsFit = true;
  render();
}

function returnToPrototypeSelection(): void {
  if (!QA_MODE || !prototypeReturnState || busy) return;
  animationToken += 1;
  actionGate.reset();
  activePrototype = null;
  qaHighlightedArrowId = null;
  notice = '';
  screen = 'prototype-select';
  render();
}

function leavePrototypeReview(): void {
  if (!QA_MODE || !prototypeReturnState || busy) return;
  const saved = prototypeReturnState;
  animationToken += 1;
  actionGate.reset();
  activePrototype = null;
  prototypeReturnState = null;
  level = saved.level;
  campaignMechanicLevel = saved.mechanicLevel;
  campaignMechanicState = { remaining: [...saved.mechanicState.remaining] };
  arrows = copyArrows(saved.arrows);
  hearts = saved.hearts;
  redArrowIds = new Set(saved.redArrowIds);
  notice = saved.notice;
  temporaryQARun = saved.temporaryQARun;
  testSession = saved.testSession;
  busy = false;
  animatingId = null;
  qaHighlightedArrowId = null;
  screen = saved.screen;
  viewport.reset(level.width, level.height);
  cameraNeedsFit = true;
  render();
}

function prototypeHudLetter(): string {
  if (!activePrototype || !prototypeReviewModule) return '';
  const index = prototypeReviewModule.PROTOTYPE_REVIEWS.findIndex(({ id }) => id === activePrototype!.id);
  return index >= 0 ? String.fromCharCode(65 + index) : '?';
}

function activePathOffset(): number { return level.grid?.pathOffset ?? PATH_POINT_OFFSET; }
function arrowHeadForActiveGrid(path: Point[]): ReturnType<typeof arrowHeadTriangle> {
  return activePathOffset() === PATH_POINT_OFFSET
    ? arrowHeadTriangle(path)
    : arrowHeadTriangle(path, undefined, activePathOffset());
}
function pointString(points: Point[]): string { return points.map((point) => { const board = toBoardPoint(point, activePathOffset()); return `${board.x},${board.y}`; }).join(' '); }
function qaArrowColor(id: string): string { let hash = 0; for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0; return `hsl(${hash % 360} 65% 48%)`; }

function arrowMarkup(arrow: Arrow): string {
  const [tip, wingA, wingB] = activePathOffset() === PATH_POINT_OFFSET
    ? arrowHeadTriangle(arrow.path)
    : arrowHeadTriangle(arrow.path, undefined, activePathOffset());
  const classes = ['arrow', animatingId === arrow.id ? 'moving' : '', redArrowIds.has(arrow.id) ? 'is-red' : '', qaHighlightedArrowId === arrow.id ? 'qa-safe-highlight' : ''].filter(Boolean).join(' ');
  const points = pointString(arrow.path);
  const tail = toBoardPoint(arrow.path[0], activePathOffset());
  const middle = arrow.path[Math.floor(arrow.path.length / 2)];
  const color = redArrowIds.has(arrow.id) ? 'var(--danger)' : diagnostics.ownership ? qaArrowColor(arrow.id) : 'var(--arrow-ink)';
  return `<g class="${classes}" data-arrow="${escapeHtml(arrow.id)}" role="button" tabindex="0" aria-label="Arrow facing ${directionName(exitDirection(arrow))}, ${Math.round(arrow.path.length - 1)} path points" style="--arrow-current-color:${color}">
    ${diagnostics.hitTargets ? `<polyline class="debug-hit" points="${points}" />` : ''}
    <polyline class="arrow-line" points="${points}" />
    <circle class="tail-dot" cx="${tail.x}" cy="${tail.y}" r=".09" />
    <path class="arrow-head" d="M ${tip.x} ${tip.y} L ${wingA.x} ${wingA.y} L ${wingB.x} ${wingB.y} Z" />
    ${diagnostics.ids ? `<text class="debug-id" x="${toBoardPoint(middle, activePathOffset()).x}" y="${toBoardPoint(middle, activePathOffset()).y}">${escapeHtml(arrow.id)}</text>` : ''}
  </g>`;
}

function boardMarkup(): string {
  const box = viewport.viewBox;
  return `<div class="board-wrap"><svg class="board" width="100%" height="100%" viewBox="${box.x} ${box.y} ${box.width} ${box.height}" role="group" aria-label="Puzzle board, ${arrows.length} arrows remaining" aria-roledescription="zoomable puzzle board">
    ${boardGridMarkup(level.width, level.height, diagnostics.geometry, level.grid)}${arrows.map(arrowMarkup).join('')}${campaignMechanicLevel ? labDevicesSvg(campaignMechanicLevel, campaignMechanicState, vanishingMechanicDevices, changingMechanicDevices) : ''}
  </svg></div>`;
}

function fitBoardToComposition(preserveZoom = false): void {
  const boardWrap = app.querySelector<HTMLElement>('.board-wrap');
  const board = app.querySelector<SVGSVGElement>('.board');
  if (!boardWrap || !board) return;
  const rect = boardWrap.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return;
  let bounds = arrowCompositionBounds(level.arrows, activePathOffset());
  if (bounds && campaignMechanicLevel) {
    const devices = campaignMechanicLevel.devices;
    for (const device of devices) {
      const radius = device.kind === 'countdown' ? .43 : .5;
      bounds = {
        minX: Math.min(bounds.minX, device.at.x - radius), minY: Math.min(bounds.minY, device.at.y - radius),
        maxX: Math.max(bounds.maxX, device.at.x + radius), maxY: Math.max(bounds.maxY, device.at.y + radius),
      };
    }
  }
  viewport.fitToContent(bounds, rect.width, rect.height, 0.12, preserveZoom);
  const box = viewport.viewBox;
  board.setAttribute('viewBox', `${box.x} ${box.y} ${box.width} ${box.height}`);
}

function updateHearts(): void {
  const holder = app.querySelector<HTMLElement>('.hearts');
  if (!holder) return;
  holder.setAttribute('aria-label', `${hearts} of 3 hearts remaining`);
  holder.innerHTML = [0, 1, 2].map((index) => `<span class="heart ${index < hearts ? 'live' : 'lost'}" aria-hidden="true">♥</span>`).join('');
}

function updateAnimatedArrow(group: SVGGElement, arrow: Arrow, path: Point[]): void {
  arrow.path = path;
  const line = group.querySelector<SVGPolylineElement>('.arrow-line');
  const tailDot = group.querySelector<SVGCircleElement>('.tail-dot');
  const head = group.querySelector<SVGPathElement>('.arrow-head');
  if (!line || !tailDot || !head) return;
  line.setAttribute('points', pointString(path));
  const tail = toBoardPoint(path[0], activePathOffset());
  tailDot.setAttribute('cx', `${tail.x}`);
  tailDot.setAttribute('cy', `${tail.y}`);
  const [tip, wingA, wingB] = arrowHeadForActiveGrid(path);
  head.setAttribute('d', `M ${tip.x} ${tip.y} L ${wingA.x} ${wingA.y} L ${wingB.x} ${wingB.y} Z`);
}

function animateMechanicDistance(arrow: Arrow, group: SVGGElement, move: LabMove, startDistance: number, endDistance: number, speed: number, token: number, done: () => void): void {
  const startedAt = performance.now();
  const duration = movementDuration(Math.abs(endDistance - startDistance), speed, reducedMotion);
  const tick = (now: number) => {
    if (token !== animationToken) return;
    const progress = Math.min(1, (now - startedAt) / duration);
    const traveled = startDistance + (endDistance - startDistance) * progress;
    const parts = labFrame(move, traveled);
    const hideHead = move.kind === 'absorbed' && traveled >= move.routeLength - move.bodyLength;
    group.innerHTML = labArrowSvg(parts, redArrowIds.has(arrow.id), hideHead);
    if (progress < 1) requestAnimationFrame(tick);
    else done();
  };
  requestAnimationFrame(tick);
}

function animateDistance(arrow: Arrow, group: SVGGElement, startDistance: number, endDistance: number, speed: number, token: number, done: () => void): void {
  const startedAt = performance.now();
  const duration = movementDuration(Math.abs(endDistance - startDistance), speed, reducedMotion);
  const original = arrow.path.map((point) => ({ ...point }));
  const tick = (now: number) => {
    if (token !== animationToken) return;
    const progress = Math.min(1, (now - startedAt) / duration);
    const traveled = startDistance + (endDistance - startDistance) * progress;
    const pathOffset = activePathOffset();
    const path = moveArrowDistance({ ...arrow, path: original }, traveled, pathOffset).map((point) => toPathPoint(point, pathOffset));
    updateAnimatedArrow(group, arrow, path);
    if (progress < 1) requestAnimationFrame(tick);
    else done();
  };
  requestAnimationFrame(tick);
}

function finishStableAction(): void {
  animatingId = null;
  busy = false;
  actionGate.reset();
  if (hearts <= 0) screen = 'out';
  render();
}

function attemptMove(id: string): void {
  if (busy || screen !== 'game') return;
  const arrow = arrows.find((item) => item.id === id);
  if (!arrow || !actionGate.accept(performance.now())) return;
  const group = [...app.querySelectorAll<SVGGElement>('[data-arrow]')].find((item) => item.dataset.arrow === id);
  if (!group) return;
  if (campaignMechanicLevel) { attemptMechanicMove(arrow, group); return; }
  const result = simulateMove(arrow, arrows.filter((item) => item.id !== id), level.width, level.height, level.grid);
  const original = arrow.path.map((point) => ({ ...point }));
  busy = true;
  animatingId = id;
  group.classList.add('moving');
  const token = ++animationToken;
  if (!result.ok) {
    const penalized = blockedMoveCostsHeart(result.collision);
    if (penalized) {
      hearts = loseHeart(hearts);
      notice = `Blocked by another arrow. ${hearts} ${hearts === 1 ? 'heart' : 'hearts'} left.`;
      updateHearts();
    } else notice = 'This route is obstructed.';
    const noticeNode = app.querySelector<HTMLElement>('.prompt-row');
    if (noticeNode) noticeNode.textContent = notice;
    animateDistance(arrow, group, 0, result.travelDistance, NORMAL_MOVE_SPEED * speedMultiplier, token, () => {
      if (token !== animationToken) return;
      if (penalized) {
        redArrowIds.add(id);
        group.classList.add('is-red', 'at-impact');
        window.setTimeout(() => group.classList.remove('at-impact'), 120);
        audio.play('blocked');
      }
      const returning = { ...arrow, path: original.map((point) => ({ ...point })) };
      animateDistance(returning, group, result.travelDistance, 0, RETURN_MOVE_SPEED * speedMultiplier, token, () => {
        arrow.path = original;
        finishStableAction();
      });
    });
    return;
  }

  notice = '';
  const noticeNode = app.querySelector<HTMLElement>('.prompt-row');
  if (noticeNode) noticeNode.textContent = '';
  const moving = { ...arrow, path: original.map((point) => ({ ...point })) };
  animateDistance(moving, group, 0, result.travelDistance, NORMAL_MOVE_SPEED * speedMultiplier, token, () => {
    if (token !== animationToken) return;
    arrows = arrows.filter((item) => item.id !== id);
    redArrowIds.delete(id);
    animatingId = null;
    busy = false;
    actionGate.reset();
    audio.play('clear');
    if (completeLevel(arrows)) {
      screen = 'complete';
      audio.play('level');
      if (!activePrototype && !testSession) {
        completedIds.add(catalogEntry.id);
        const next = advanceSession(session, CURATED_LEVELS.length);
        if (next) session = next;
        persistProgress(true);
      }
    }
    render();
  });
}

function attemptMechanicMove(arrow: Arrow, group: SVGGElement): void {
  const mechanicLevel = campaignMechanicLevel;
  if (!mechanicLevel) return;
  const move = simulateLabMove(mechanicLevel, campaignMechanicState, arrow.id);
  busy = true;
  animatingId = arrow.id;
  group.classList.add('moving');
  const token = ++animationToken;
  if (move.kind === 'blocked') {
    const penalized = blockedMoveCostsHeart(move.collision);
    if (penalized) {
      hearts = loseHeart(hearts);
      notice = `Blocked by another arrow. ${hearts} ${hearts === 1 ? 'heart' : 'hearts'} left.`;
      updateHearts();
    } else if (move.collision?.kind === 'countdown') notice = 'Blocked by a numbered block. The arrow is red; no heart was lost.';
    else notice = 'This route is obstructed.';
    const noticeNode = app.querySelector<HTMLElement>('.prompt-row');
    if (noticeNode) noticeNode.textContent = notice;
    animateMechanicDistance(arrow, group, move, 0, move.distance, NORMAL_MOVE_SPEED * speedMultiplier, token, () => {
      if (token !== animationToken) return;
      if (penalized) {
        redArrowIds.add(arrow.id);
        group.classList.add('is-red', 'at-impact');
        window.setTimeout(() => group.classList.remove('at-impact'), 120);
        audio.play('blocked');
      } else if (move.collision?.kind === 'countdown') {
        redArrowIds.add(arrow.id);
        group.classList.add('is-red', 'at-impact');
        window.setTimeout(() => group.classList.remove('at-impact'), 120);
        highlightCountdownBlocker(app, move.collision.id);
      }
      animateMechanicDistance(arrow, group, move, move.distance, 0, RETURN_MOVE_SPEED * speedMultiplier, token, () => {
        if (token !== animationToken) return;
        arrow.path = level.arrows.find(({ id }) => id === arrow.id)?.path ?? arrow.path;
        finishStableAction();
      });
    });
    return;
  }

  const before = campaignMechanicState;
  notice = '';
  const noticeNode = app.querySelector<HTMLElement>('.prompt-row');
  if (noticeNode) noticeNode.textContent = '';
  animateMechanicDistance(arrow, group, move, 0, move.distance, NORMAL_MOVE_SPEED * speedMultiplier, token, () => {
    if (token !== animationToken) return;
    const next = transitionLab(campaignMechanicState, arrow.id, move);
    changingMechanicDevices.clear();
    vanishingMechanicDevices.clear();
    for (const device of mechanicLevel.devices) if (device.kind === 'countdown') {
      const previous = countdownValue(mechanicLevel, before, device);
      const current = countdownValue(mechanicLevel, next, device);
      if (previous !== current) changingMechanicDevices.add(device.id);
      if (previous > 0 && current === 0) vanishingMechanicDevices.add(device.id);
    }
    campaignMechanicState = next;
    arrows = arrows.filter((item) => item.id !== arrow.id);
    redArrowIds.delete(arrow.id);
    animatingId = null;
    busy = false;
    actionGate.reset();
    audio.play(move.kind === 'absorbed' ? 'absorb' : move.portals.length ? 'portal' : 'clear');
    const opened = [...vanishingMechanicDevices];
    notice = opened.length ? `Countdown blocker${opened.length > 1 ? 's' : ''} ${opened.join(', ')} opened.`
      : move.kind === 'absorbed' ? 'The arrow was absorbed. The black hole remains.'
        : move.portals.length ? 'Through the portal and clear.' : '';
    if (completeLevel(arrows)) {
      screen = 'complete';
      audio.play('level');
      if (!activePrototype && !testSession) {
        completedIds.add(catalogEntry.id);
        const nextSession = advanceSession(session, CURATED_LEVELS.length);
        if (nextSession) session = nextSession;
        persistProgress(true);
      }
    }
    render();
    if (changingMechanicDevices.size || vanishingMechanicDevices.size) {
      clearTimeout(mechanicVanishTimer);
      mechanicVanishTimer = window.setTimeout(() => {
        changingMechanicDevices.clear();
        vanishingMechanicDevices.clear();
        if (screen === 'game') render();
      }, 300);
    }
  });
}

function eventBoardPoint(event: PointerEvent, board: SVGSVGElement): Point | undefined {
  const transform = board.getScreenCTM();
  if (!transform) return undefined;
  const point = board.createSVGPoint(); point.x = event.clientX; point.y = event.clientY;
  const local = point.matrixTransform(transform.inverse());
  return { x: local.x, y: local.y };
}

function pointerDistance(a: Point, b: Point): number { return Math.hypot(b.x - a.x, b.y - a.y); }
function pointerCenter(points: Point[]): Point { return { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 }; }

function handleBoardPointerDown(event: PointerEvent): void {
  if (screen !== 'game' || event.button !== 0) return;
  const board = (event.target as Element).closest<SVGSVGElement>('.board');
  if (!board) return;
  const point = eventBoardPoint(event, board);
  if (!point) return;
  event.preventDefault();
  activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  try { board.setPointerCapture(event.pointerId); } catch { /* Capture is optional in SVG/WebKit. */ }
  if (activePointers.size === 1) {
    pointerOrigin = { x: event.clientX, y: event.clientY };
    pointerMoved = false;
    pinchDistance = undefined;
  } else if (activePointers.size === 2) {
    const values = [...activePointers.values()];
    pinchDistance = pointerDistance(values[0], values[1]);
    pointerOrigin = pointerCenter(values);
    pointerMoved = true;
  }
}

function handleBoardPointerMove(event: PointerEvent): void {
  if (!activePointers.has(event.pointerId) || busy || screen !== 'game') return;
  const board = (event.target as Element).closest<SVGSVGElement>('.board') ?? app.querySelector<SVGSVGElement>('.board');
  if (!board) return;
  const previous = activePointers.get(event.pointerId)!;
  const next = { x: event.clientX, y: event.clientY };
  activePointers.set(event.pointerId, next);
  if (activePointers.size >= 2) {
    const values = [...activePointers.values()];
    const distanceNow = pointerDistance(values[0], values[1]);
    const centerNow = pointerCenter(values);
    const focal = eventBoardPoint({ ...event, clientX: centerNow.x, clientY: centerNow.y } as PointerEvent, board);
    if (focal && pinchDistance && pinchDistance > 0) viewport.zoomAt(distanceNow / pinchDistance, focal);
    pinchDistance = distanceNow;
    const pixelScale = Math.min(board.clientWidth / viewport.viewBox.width, board.clientHeight / viewport.viewBox.height);
    const deltaX = (centerNow.x - (pointerOrigin?.x ?? centerNow.x)) / Math.max(pixelScale, 1e-6);
    const deltaY = (centerNow.y - (pointerOrigin?.y ?? centerNow.y)) / Math.max(pixelScale, 1e-6);
    if (Math.abs(deltaX) + Math.abs(deltaY) > 0) viewport.panBy(deltaX, deltaY);
    pointerOrigin = centerNow;
    pointerMoved = true;
    board.setAttribute('viewBox', `${viewport.viewBox.x} ${viewport.viewBox.y} ${viewport.viewBox.width} ${viewport.viewBox.height}`);
    return;
  }
  if (!pointerOrigin) return;
  if (pointerDistance(pointerOrigin, next) > 8) pointerMoved = true;
  if (!pointerMoved) return;
  const pixelScale = Math.min(board.clientWidth / viewport.viewBox.width, board.clientHeight / viewport.viewBox.height);
  viewport.panBy((next.x - previous.x) / Math.max(pixelScale, 1e-6), (next.y - previous.y) / Math.max(pixelScale, 1e-6));
  board.setAttribute('viewBox', `${viewport.viewBox.x} ${viewport.viewBox.y} ${viewport.viewBox.width} ${viewport.viewBox.height}`);
}

function handleBoardPointerUp(event: PointerEvent): void {
  if (!activePointers.has(event.pointerId)) return;
  const board = (event.target as Element).closest<SVGSVGElement>('.board') ?? app.querySelector<SVGSVGElement>('.board');
  const isTap = isTapPointerCompletion(event.type, activePointers.size, pointerMoved);
  activePointers.delete(event.pointerId);
  if (isTap && board && screen === 'game' && !busy) {
    const point = eventBoardPoint(event, board);
    const id = point && nearestArrowAt(point, arrows, undefined, activePathOffset());
    if (id) attemptMove(id);
  }
  if (activePointers.size === 0) {
    pointerOrigin = undefined;
    pinchDistance = undefined;
    pointerMoved = false;
  } else pointerMoved = true;
}

function bindQATrigger(): void {
  unbindHold?.();
  if (!QA_MODE || !qaPanel) return;
  const trigger = app.querySelector<HTMLElement>('#level-hold');
  if (trigger) unbindHold = qaPanel.bind(trigger, qaPanel.open);
}

function inspectCurrentBoard(selectedArrowId?: string): QABoardSnapshot {
  const selected = arrows.find(({ id }) => id === selectedArrowId) ?? arrows[0];
  const boardTitle = activePrototype ? `Prototype ${prototypeHudLetter()} - ${activePrototype.name}` : undefined;
  if (busy) return {
    levelNumber: catalogEntry.number,
    boardTitle,
    remainingArrowIds: arrows.map(({ id }) => id),
    legalArrowIds: [],
    solution: null,
    selectedArrowId: selected?.id,
    selectedCanEscape: null,
    collision: null,
    animating: true,
  };
  const currentLevel: Level = { ...level, arrows };
  const safe = legalMoves(currentLevel).map(({ arrow }) => arrow.id);
  const solution = solveLevel(currentLevel);
  const result = selected ? simulateMove(selected, arrows.filter(({ id }) => id !== selected.id), level.width, level.height, level.grid) : undefined;
  return {
    levelNumber: catalogEntry.number,
    boardTitle,
    remainingArrowIds: arrows.map(({ id }) => id),
    legalArrowIds: safe,
    solution,
    selectedArrowId: selected?.id,
    selectedCanEscape: result ? result.ok : null,
    collision: result && !result.ok ? { blockedBy: result.blockedBy, travelDistance: result.travelDistance } : null,
    animating: false,
  };
}

function renderTitle(): void {
  const adventureDone = !!savedGame && !campaignTarget(savedGame, CURATED_LEVELS);
  const hasSave = !!savedGame && !!campaignTarget(savedGame, CURATED_LEVELS);
  const savedLevelNumber = savedGame ? campaignTarget(savedGame, CURATED_LEVELS)?.number ?? 1 : 1;
  const continueLevel = savedLevelNumber;
  app.innerHTML = `<main class="app-screen title-screen">
    <img class="title-landscape" src="${BASE}branding/arrow-adventure-title-scene.svg" alt="" aria-hidden="true" />
    <div class="title-atmosphere" aria-hidden="true"></div>
    <header class="title-brand">
      <span class="title-overline">A MIRPWORKS GAME</span>
      <h1 class="title-wordmark"><span>ARROW</span><em>ADVENTURE</em></h1>
      <p class="title-tagline">Untangle the way out.</p>
    </header>
    <nav class="title-actions" aria-label="Main menu">
      <button class="primary-button title-play" data-action="play"><span class="title-play-icon" aria-hidden="true">➜</span>PLAY</button>
      ${adventureDone ? '<p>ADVENTURE COMPLETE - Play to replay</p>' : ''}
      ${hasSave ? `<button class="secondary-button title-continue" data-action="continue"><span>CONTINUE</span><small>LEVEL ${continueLevel} <b aria-hidden="true">→</b></small></button>` : ''}
      ${PRELAUNCH_LEVEL_SELECT ? '<button class="secondary-button title-level-select" data-action="level-select">SELECT LEVEL</button>' : ''}
      <div class="title-secondary-actions">
        <button class="secondary-button title-secondary" data-action="settings"><span class="title-action-icon" aria-hidden="true">⚙</span><span>Settings</span></button>
        <button class="secondary-button title-secondary" data-action="credits"><span class="title-action-icon" aria-hidden="true">✦</span><span>Credits</span></button>
      </div>
      <span class="title-signature">MIRPWORKS · LET’S PLAY A GAME</span>
    </nav>
  </main>`;
}

function renderLevelSelection(): void {
  const launchers: string[] = [];
  if (MECHANICS_LAB) launchers.push('<button class="secondary-button lab-launch" data-action="mechanics-lab"><span><strong>Mechanics Lab</strong><small>Test approved gameplay mechanics</small></span><span aria-hidden="true">›</span></button>');
  if (DESIGN_LAB) launchers.push('<button class="secondary-button lab-launch" data-action="design-lab"><span><strong>Design Lab</strong><small>Play independent-route experiments</small></span><span aria-hidden="true">›</span></button>');
  if (CONSTRUCTION_LAB) launchers.push('<button class="secondary-button lab-launch" data-action="construction-lab"><span><strong>Construction Lab</strong><small>Play five manual weave prototypes</small></span><span aria-hidden="true">›</span></button>');
  const labSectionMarkup = launchers.length ? `<section class="level-select-section"><h2>Testing Labs</h2><div class="level-select-labs">${launchers.join('')}</div></section>` : '';
  const markup = renderLevelSelect(CURATED_LEVELS, completedIds, PRELAUNCH_LEVEL_SELECT, labSectionMarkup);
  if (!markup) { screen = 'title'; renderTitle(); return; }
  app.innerHTML = markup;
}

function renderSettings(): void {
  app.innerHTML = `<main class="app-screen sub-screen settings-screen">
    <header class="sub-header"><button class="icon-button" data-action="back" aria-label="Back">‹</button><div><span class="eyebrow">PREFERENCES</span><h1>Settings</h1></div><span class="header-spacer"></span></header>
    <section class="settings-group"><h2>Appearance</h2><p>Choose a look that feels comfortable.</p><div class="segmented-control" role="group" aria-label="Appearance">
      ${(['light','dark','automatic'] as Appearance[]).map((mode) => `<button data-appearance="${mode}" aria-pressed="${settings.appearance === mode}">${mode === 'automatic' ? 'Auto' : mode[0].toUpperCase() + mode.slice(1)}</button>`).join('')}
    </div></section>
    <section class="settings-group"><h2>Sound</h2><p>Audio is optional. Music is an original, gentle synthesized loop and only starts after you enable it.</p>
      <button class="setting-row" data-setting="backgroundMusic" aria-pressed="${settings.backgroundMusic}"><span><b>Background music</b><small>Plays only when enabled</small></span><span class="toggle"><i></i></span></button>
      <button class="setting-row" data-setting="soundEffects" aria-pressed="${settings.soundEffects}"><span><b>Sound effects</b><small>Arrow clears and collisions</small></span><span class="toggle"><i></i></span></button>
    </section>
    <div class="settings-footnote">Your appearance and audio choices are saved on this device.</div>
  </main>`;
}

function renderCredits(): void {
  app.innerHTML = `<main class="app-screen sub-screen credits-screen">
    <header class="sub-header"><button class="icon-button" data-action="back" aria-label="Back">‹</button><div><span class="eyebrow">THE PEOPLE BEHIND THE PUZZLE</span><h1>Credits</h1></div><span class="header-spacer"></span></header>
    <section class="credits-mark"><img src="${gameLogo}" alt="Arrow Adventure" /><h2>ARROW ADVENTURE</h2><p>A Mirpworks Game</p></section>
    <div class="credits-spacer"></div><button class="primary-button" data-action="back">BACK TO MENU</button>
  </main>`;
}

function renderPrototypeSelection(): void {
  if (!QA_MODE || !prototypeReviewModule) return;
  app.innerHTML = prototypeReviewModule.renderPrototypeReviewSelection();
}

function renderGame(): void {
  const isPaused = screen === 'pause';
  const isOut = screen === 'out';
  const prototypeLetter = prototypeHudLetter();
  const returnAction = activePrototype ? 'prototype-select' : testSession ? 'level-select' : 'title';
  const returnLabel = activePrototype ? 'CHOOSE ANOTHER PROTOTYPE' : testSession ? 'SELECT ANOTHER LEVEL' : 'RETURN TO TITLE';
  app.innerHTML = `<main class="app-screen game-screen">
    <header class="game-header">
      <button id="level-hold" class="level-trigger" type="button" aria-label="${activePrototype ? `Prototype ${prototypeLetter}, ${escapeHtml(activePrototype.name)}` : `Level ${catalogEntry.number}`}${QA_MODE ? '. Hold for QA settings' : ''}" title="${activePrototype ? `Prototype ${prototypeLetter} - ${escapeHtml(activePrototype.name)}` : `Level ${catalogEntry.number}`}" ><span class="level-kicker">${activePrototype ? 'PROTOTYPE' : 'LEVEL'}</span><strong>${activePrototype ? prototypeLetter : catalogEntry.number}</strong></button>
      <div class="hearts" aria-label="${hearts} of 3 hearts remaining">${[0,1,2].map((index) => `<span class="heart ${index < hearts ? 'live' : 'lost'}" aria-hidden="true">♥</span>`).join('')}</div>
      <button class="icon-button restart-button" data-action="restart" aria-label="Restart puzzle" type="button">↻</button>
      <button class="icon-button view-button" data-action="zoom-reset" aria-label="Reset puzzle zoom" type="button">⌖</button>
      <button class="icon-button menu-button" data-action="pause" aria-label="Pause and menu" type="button">Ⅱ</button>
    </header>
    <div class="prompt-row" aria-live="polite">${escapeHtml(notice || campaignMechanicLevel?.purpose || 'Find an arrow with a clear path out.')}</div>
    ${boardMarkup()}
    <footer class="game-bottom"><span>${activePrototype ? `Prototype ${prototypeLetter} - ` : ''}${arrows.length} ${arrows.length === 1 ? 'arrow' : 'arrows'} remaining</span><span class="level-progress">${activePrototype ? `PROTOTYPE ${prototypeLetter} / ${prototypeReviewModule?.PROTOTYPE_REVIEWS.length ?? 3}` : `${catalogEntry.number} / ${CURATED_LEVELS.length}`}</span></footer>
    ${leavePending ? `<div class="overlay-scrim"><section class="menu-sheet" role="dialog" aria-modal="true"><h2>Leave level?</h2><p>Your current puzzle will restart when you return.</p><button class="primary-button" data-action="keep-playing">KEEP PLAYING</button><button class="secondary-button" data-action="leave-level">LEAVE LEVEL</button></section></div>` : ''}
    ${isPaused && !leavePending ? `<div class="overlay-scrim"><section class="menu-sheet" role="dialog" aria-modal="true" aria-labelledby="pause-title"><button class="sheet-close" data-action="resume" aria-label="Resume">×</button><span class="eyebrow">${activePrototype ? 'PROTOTYPE REVIEW' : testSession ? 'PRELAUNCH TEST' : 'PUZZLE PAUSED'}</span><h2 id="pause-title">Take your time.</h2>${campaignMechanicLevel ? `<p class="mechanic-help-copy">${escapeHtml(campaignMechanicLevel.purpose)}</p>` : ''}<button class="primary-button" data-action="resume">RESUME</button><button class="secondary-button" data-action="restart">RESTART PUZZLE</button><button class="secondary-button" data-action="settings">SETTINGS</button><button class="quiet-button" data-action="${returnAction}">${returnLabel}</button>${testSession ? '<button class="quiet-button" data-action="title">RETURN TO TITLE</button>' : ''}</section></div>` : ''}
    ${isOut && !leavePending ? `<div class="overlay-scrim"><section class="menu-sheet" role="dialog" aria-modal="true" aria-labelledby="out-title"><span class="eyebrow">THREE HEARTS USED</span><h2 id="out-title">Try another route.</h2><button class="primary-button" data-action="restart">RESTART PUZZLE</button><button class="secondary-button" data-action="${returnAction}">${returnLabel}</button>${testSession ? '<button class="quiet-button" data-action="title">RETURN TO TITLE</button>' : ''}</section></div>` : ''}
  </main>`;
  bindQATrigger();
  if (cameraNeedsFit) {
    cameraNeedsFit = false;
    requestAnimationFrame(() => fitBoardToComposition());
  }
}

function renderCompletion(): void {
  if (activePrototype && prototypeReviewModule) {
    app.innerHTML = prototypeReviewModule.renderPrototypeReviewCompletion(prototypeHudLetter(), level.arrows.length);
    return;
  }
  if (testSession) {
    app.innerHTML = `<main class="app-screen completion-screen"><div class="completion-symbol">✳</div><span class="eyebrow">TEST LEVEL ${catalogEntry.number} COMPLETE</span><h1>Test complete.</h1><p>This run did not change Adventure Mode progress.</p>
      <div class="completion-stat"><span>Arrows cleared</span><b>${level.arrows.length} / ${level.arrows.length}</b></div>
      <button class="primary-button" data-action="test-replay">REPLAY LEVEL</button>
      ${PRELAUNCH_LEVEL_SELECT ? '<button class="secondary-button" data-action="level-select">SELECT ANOTHER LEVEL</button>' : ''}
      <button class="quiet-button" data-action="title">RETURN TO TITLE</button>
    </main>`;
    return;
  }
  const next = getNextCuratedLevel(catalogEntry);
  app.innerHTML = `<main class="app-screen completion-screen"><div class="completion-symbol">✳</div><span class="eyebrow">${next ? `LEVEL ${catalogEntry.number} COMPLETE` : 'ADVENTURE COMPLETE'}</span><h1>${next ? 'All clear.' : 'Beautifully untangled.'}</h1><p>${next ? 'Every arrow found a way out.' : 'You cleared every puzzle in the adventure.'}</p>
    <div class="completion-stat"><span>Arrows cleared</span><b>${level.arrows.length} / ${level.arrows.length}</b></div>
    ${next ? `<button class="primary-button" data-action="next">NEXT LEVEL <span>→</span></button>` : '<button class="primary-button" data-action="title">RETURN TO TITLE</button>'}
    <button class="quiet-button" data-action="title">MENU</button>
  </main>`;
}

function render(): void {
  applyAppearance();
  if (screen === 'title') renderTitle();
  else if (screen === 'level-select') renderLevelSelection();
  else if (screen === 'settings') renderSettings();
  else if (screen === 'credits') renderCredits();
  else if (screen === 'prototype-select') renderPrototypeSelection();
  else if (screen === 'complete') renderCompletion();
  else renderGame();
}

function saveSettingsNow(): void {
  if (storage) saveSettings(storage, settings, storageKeys);
  audio.setPreferences(settings.backgroundMusic, settings.soundEffects);
  applyAppearance();
}

function openSettings(): void {
  settingsReturn = screen === 'pause' ? 'pause' : 'title';
  if (screen === 'game') { screen = 'pause'; settingsReturn = 'pause'; }
  screen = 'settings';
  render();
}

function returnFromSettings(): void {
  if (labSettingsResume) { const resume = labSettingsResume; labSettingsResume = undefined; screen = 'level-select'; resume(); return; }
  screen = settingsReturn;
  render();
}

app.addEventListener('pointerdown', () => audio.activate());
app.addEventListener('pointerdown', handleBoardPointerDown);
app.addEventListener('pointermove', handleBoardPointerMove);
app.addEventListener('pointerup', handleBoardPointerUp);
app.addEventListener('pointercancel', handleBoardPointerUp);

const refitBoardAfterViewportResize = (): void => {
  requestAnimationFrame(() => fitBoardToComposition(true));
};
window.addEventListener('resize', refitBoardAfterViewportResize, { passive: true });
window.visualViewport?.addEventListener('resize', refitBoardAfterViewportResize, { passive: true });

app.addEventListener('click', (event) => {
  const element = (event.target as Element).closest<HTMLElement>('[data-action], [data-appearance], [data-setting], [data-prototype-id]');
  if (!element) return;
  if (element.dataset.prototypeId) { startPrototypeReview(element.dataset.prototypeId); return; }
  if (element.dataset.appearance) {
    settings = { ...settings, appearance: element.dataset.appearance as Appearance };
    saveSettingsNow(); render(); return;
  }
  if (element.dataset.setting) {
    const setting = element.dataset.setting as 'backgroundMusic' | 'soundEffects';
    settings = { ...settings, [setting]: !settings[setting] };
    saveSettingsNow(); render(); return;
  }
  const action = element.dataset.action;
  if (leavePending && action !== 'keep-playing' && action !== 'leave-level') return;
  if (action === 'mechanics-lab' && MECHANICS_LAB && screen === 'level-select') {
    void import('./game/mechanicsLab/ui').then(({ mountMechanicsLab }) => {
      if (screen !== 'level-select' || !app.querySelector('[data-action="mechanics-lab"]')) return;
      mountMechanicsLab(app, renderLevelSelection, effect => audio.play(effect), resume => { labSettingsResume = resume; openSettings(); });
    });
    return;
  }
  if (action === 'design-lab' && DESIGN_LAB && screen === 'level-select') {
    void import('./game/designLab/ui').then(({ mountDesignLab }) => {
      if (screen !== 'level-select' || !app.querySelector('[data-action="design-lab"]')) return;
      mountDesignLab(app, renderLevelSelection, effect => audio.play(effect), resume => { labSettingsResume = resume; openSettings(); });
    });
    return;
  }
  if (action === 'construction-lab' && CONSTRUCTION_LAB && screen === 'level-select') {
    void import('./game/constructionLab/ui').then(({ mountConstructionLab }) => {
      if (screen !== 'level-select' || !app.querySelector('[data-action="construction-lab"]')) return;
      mountConstructionLab(app, renderLevelSelection, effect => audio.play(effect), resume => { labSettingsResume = resume; openSettings(); });
    });
    return;
  }
  if (action === 'play') startNewGame();
  if (action === 'continue') continueGame();
  if (action === 'level-select' && PRELAUNCH_LEVEL_SELECT && !activePrototype && !busy) { screen = 'level-select'; render(); return; }
  if (action === 'select-level' && screen === 'level-select' && PRELAUNCH_LEVEL_SELECT && !busy) {
    const entry = selectableLevel(CURATED_LEVELS, Number(element.dataset.levelNumber), PRELAUNCH_LEVEL_SELECT);
    if (entry) startLevel(entry.number, false, true);
    return;
  }
  if (action === 'settings') openSettings();
  if (action === 'credits') { screen = 'credits'; render(); }
  if (action === 'back') returnFromSettings();
  if (action === 'prototype-return' && screen === 'prototype-select') leavePrototypeReview();
  if (action === 'prototype-select' && activePrototype) returnToPrototypeSelection();
  if (action === 'prototype-restart' && activePrototype) startPrototypeReview(activePrototype.id);
  if (action === 'pause' && screen === 'game' && !busy) { screen = 'pause'; render(); }
  if (action === 'resume' && screen === 'pause') { screen = 'game'; render(); }
  if (action === 'restart' && (screen === 'game' || screen === 'pause' || screen === 'out')) {
    if (activePrototype) startPrototypeReview(activePrototype.id);
    else startLevel(catalogEntry.number, temporaryQARun, testSession);
  }
  if (action === 'test-replay' && screen === 'complete' && testSession && PRELAUNCH_LEVEL_SELECT) startLevel(catalogEntry.number, false, true);
  if (action === 'keep-playing') { leavePending = false; render(); return; }
  if (action === 'leave-level') { leaveForTitle(); return; }
  if (action === 'title' && !busy) {
    const progressed = arrows.length !== level.arrows.length || hearts !== 3 || redArrowIds.size > 0;
    if (!testSession && !activePrototype && ['game', 'pause', 'out'].includes(screen) && progressed) {
      leavePending = true; render();
    } else leaveForTitle();
  }
  if (action === 'next' && screen === 'complete' && !testSession) {
    const next = getNextCuratedLevel(catalogEntry);
    if (next) startLevel(next.number); else { persistProgress(true); screen = 'title'; render(); }
  }
  if (action === 'zoom-reset') {
    viewport.restoreFit();
    const board = app.querySelector<SVGSVGElement>('.board');
    const box = viewport.viewBox;
    board?.setAttribute('viewBox', `${box.x} ${box.y} ${box.width} ${box.height}`);
  }
});

app.addEventListener('keydown', (event) => {
  const arrow = (event.target as Element).closest<SVGGElement>('[data-arrow]');
  if (arrow && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); if (arrow.dataset.arrow) attemptMove(arrow.dataset.arrow); }
  if (leavePending) return;
  if (event.key === 'Escape' && screen === 'game' && !busy) { screen = 'pause'; render(); }
  if (event.key === 'Escape' && screen === 'pause') { screen = 'game'; render(); }
  if (event.key === 'Escape' && screen === 'settings') returnFromSettings();
  if (event.key === 'Escape' && screen === 'prototype-select') leavePrototypeReview();
});

function applyStroke(width: number): void {
  strokeWidth = width;
  applyStrokeWidth();
}

render();
applyStrokeWidth();
if (QA_MODE) {
  void Promise.all([import('./qa/qaPanel'), import('./qa/prototypeReview')]).then(([{ mountQAPanel }, prototypeReview]) => {
    prototypeReviewModule = prototypeReview;
    qaPanel = mountQAPanel({
      onSpeed: (value) => { speedMultiplier = value; },
      onStroke: applyStroke,
      onDiagnostics: (value) => { diagnostics = value; if (!busy) render(); },
      inspect: inspectCurrentBoard,
      onHighlightLegal: (id) => { if (arrows.some(({ id: arrowId }) => arrowId === id)) { qaHighlightedArrowId = id; render(); } },
      onLevel: (number) => startLevel(number, true),
      onRestart: () => activePrototype ? startPrototypeReview(activePrototype.id) : startLevel(catalogEntry.number, true),
      onResetQAState: () => { qaHighlightedArrowId = null; },
      levelCount: CURATED_LEVELS.length,
      prototypeCount: prototypeReview.PROTOTYPE_REVIEWS.length,
      onPrototypeReview: enterPrototypeReview,
      candidateSha: import.meta.env.VITE_CANDIDATE_SHA,
    });
    if (!busy && (screen === 'game' || screen === 'pause' || screen === 'out')) render();
  });
}
