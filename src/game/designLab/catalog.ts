import content from './content.json';
import type { LabLevel } from '../mechanicsLab/types';

/** Frozen prelaunch design experiments; this module is only loaded behind the Design Lab feature flag. */
export const DESIGN_LEVELS = content as unknown as readonly LabLevel[];

export const DESIGN_GROUPS: readonly string[] = [
  'Nested Routes',
  'Interlocking Routes',
  'Branching Dependencies',
  'Countdown Weave',
  'Portal Weave',
  'Combined Knot',
];
