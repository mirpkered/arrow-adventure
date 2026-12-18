/** Suppresses duplicated rapid activation while keeping ordinary single taps immediate. */
export function createActionGate(cooldownMs = 220): { accept: (now: number) => boolean; reset: () => void } {
  let nextActionAt = 0;
  return {
    accept(now: number) {
      if (now < nextActionAt) return false;
      nextActionAt = now + cooldownMs;
      return true;
    },
    reset() { nextActionAt = 0; },
  };
}

/** A cancelled pointer sequence is never an activation, even when it did not move. */
export function isTapPointerCompletion(eventType: string, activePointerCount: number, pointerMoved: boolean): boolean {
  return eventType === 'pointerup' && activePointerCount === 1 && !pointerMoved;
}
