import type { SoundEffect } from '../../app/audio';
import { CONSTRUCTION_GROUPS, CONSTRUCTION_LEVELS } from './catalog';
import { mountExperimentLab } from '../experimentLab/ui';

export function mountConstructionLab(
  host: HTMLElement,
  onExit: () => void,
  sound: (kind: SoundEffect) => void,
  onSettings: (resume: () => void) => void,
): () => void {
  return mountExperimentLab(host, {
    title: 'Construction Lab',
    intro: 'Play five hand-built ordinary-arrow tangles. These fresh runs stay separate from campaign progress.',
    levels: CONSTRUCTION_LEVELS,
    groups: CONSTRUCTION_GROUPS,
    completeTitle: 'Tangle cleared',
    restartLabel: 'RESTART PUZZLE',
    chooseLabel: 'CHOOSE A TANGLE',
  }, onExit, sound, onSettings);
}
