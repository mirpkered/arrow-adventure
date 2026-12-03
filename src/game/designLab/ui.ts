import type { SoundEffect } from '../../app/audio';
import { DESIGN_GROUPS, DESIGN_LEVELS } from './catalog';
import { mountExperimentLab } from '../experimentLab/ui';

export function mountDesignLab(
  host: HTMLElement,
  onExit: () => void,
  sound: (kind: SoundEffect) => void,
  onSettings: (resume: () => void) => void,
): () => void {
  return mountExperimentLab(host, {
    title: 'Design Lab',
    intro: 'Compare new ways of weaving independent arrow routes.',
    levels: DESIGN_LEVELS,
    groups: DESIGN_GROUPS,
    completeTitle: 'Tangle cleared',
    restartLabel: 'RESTART PUZZLE',
    chooseLabel: 'CHOOSE A DESIGN',
  }, onExit, sound, onSettings);
}
