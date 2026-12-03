import type { SoundEffect } from '../../app/audio';
import { LAB_GROUPS, LAB_LEVELS } from './catalog';
import { mountExperimentLab } from '../experimentLab/ui';

export function mountMechanicsLab(
  host: HTMLElement,
  onExit: () => void,
  sound: (kind: SoundEffect) => void,
  onSettings: (resume: () => void) => void,
): () => void {
  return mountExperimentLab(host, {
    title: 'Mechanics Lab',
    intro: 'Test how the approved arrow mechanics work.',
    levels: LAB_LEVELS,
    groups: LAB_GROUPS,
    completeTitle: 'Experiment complete',
    restartLabel: 'RESTART EXPERIMENT',
    chooseLabel: 'CHOOSE EXPERIMENT',
  }, onExit, sound, onSettings);
}
