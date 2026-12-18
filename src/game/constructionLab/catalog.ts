import content from './content.json';
import type { LabLevel } from '../mechanicsLab/types';

/** Frozen, manually authored ordinary-arrow prototypes for prelaunch review. */
export const CONSTRUCTION_LEVELS = content as unknown as readonly LabLevel[];
export const CONSTRUCTION_GROUPS: readonly string[] = ['Manual Weaves'];
