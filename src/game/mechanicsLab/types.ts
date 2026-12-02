import type { Level, Point } from '../types';

export type Device =
  | { id: string; kind: 'countdown'; at: Point; initialCount: number }
  | { id: string; kind: 'hole'; at: Point }
  | { id: string; kind: 'portal'; at: Point; partner: string };

export type LabLevel = {
  id: string;
  title: string;
  group: 'Countdown Blockers' | 'Portals' | 'Black Holes' | 'Combined Mechanics';
  purpose: string;
  puzzle: Level;
  devices: Device[];
  /** Route arrows that demonstrate successful portal entries, keyed by direction name. */
  portalDemonstrations?: Record<string, string>;
};

export type LabState = { remaining: string[] };
export type RouteSegment = { a: Point; b: Point; start: number; end: number };
export type LabMove = {
  kind: 'blocked' | 'exit' | 'absorbed';
  distance: number;
  segments: RouteSegment[];
  routeLength: number;
  bodyLength: number;
  blockedBy?: string;
  portals: string[];
};

export const DEVICE_RADIUS = .28;
export const SAMPLE_STEP = .025;
export const initialLabState = (level: LabLevel): LabState => ({ remaining: level.puzzle.arrows.map((arrow) => arrow.id) });

/** All countdowns are global: only completed arrow removals advance them. */
export function removedArrowCount(level: LabLevel, state: LabState): number {
  return level.puzzle.arrows.length - state.remaining.length;
}

export function countdownValue(level: LabLevel, state: LabState, device: Extract<Device, {kind: 'countdown'}>): number {
  return Math.max(0, device.initialCount - removedArrowCount(level, state));
}
