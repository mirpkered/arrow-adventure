import type { BlockedMoveCollision } from './types';

/** Only a collision with another remaining arrow is a heart-costing mistake. */
export function blockedMoveCostsHeart(collision: BlockedMoveCollision | undefined): boolean {
  return collision?.kind === 'arrow';
}

/** If distinct obstacles first register in the same sampled frame, an arrow wins the tie. */
export function resolveSimultaneousContacts(
  arrow: Extract<BlockedMoveCollision, { kind: 'arrow' }> | undefined,
  other: Exclude<BlockedMoveCollision, { kind: 'arrow' }> | undefined,
): BlockedMoveCollision | undefined {
  return arrow ?? other;
}
