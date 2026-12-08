/** Deliberate hand pinches and fingertip touches commit on release for up to
 * five seconds. This changes only the SDK's duration limit: its original
 * same-target/cancel checks still decide whether a click occurs. */
export const HAND_SELECTION_WINDOW_MS = 5_000;

interface SelectionPointer { options: { clickThresholdMs?: number } }
interface HandPointerInput {
  getPrimaryInputSource(handedness: 'left' | 'right'): { hand?: unknown } | undefined;
  multiPointers: Record<'left' | 'right', { getPointer(kind: 'ray' | 'touch'): SelectionPointer }>;
}

/** Controller, grab and browser timing stay at their original values. Restore
 * both public hand pointers when the primary source changes and on teardown.
 * No input dispatch, synthetic timestamps, timers or extra render loop. */
export function createHandSelectionWindow(input: HandPointerInput) {
  const sides = (['left', 'right'] as const).map(handedness => {
    const pointers = (['ray', 'touch'] as const).map(kind => {
      const pointer = input.multiPointers[handedness].getPointer(kind);
      return { pointer, original: pointer.options.clickThresholdMs,
        own: Object.prototype.hasOwnProperty.call(pointer.options, 'clickThresholdMs') };
    });
    return { handedness, pointers, hand: false };
  });
  let disposed = false;
  function restore(side: typeof sides[number]) {
    for (const { pointer, original, own } of side.pointers) {
      if (own) pointer.options.clickThresholdMs = original;
      else delete pointer.options.clickThresholdMs;
    }
  }
  return {
    update() {
      if (disposed) return;
      for (const side of sides) {
        const hand = !!input.getPrimaryInputSource(side.handedness)?.hand;
        if (hand === side.hand) continue;
        side.hand = hand;
        if (hand) for (const { pointer } of side.pointers) pointer.options.clickThresholdMs = HAND_SELECTION_WINDOW_MS;
        else restore(side);
      }
    },
    dispose() { if (disposed) return; disposed = true; for (const side of sides) restore(side); },
  };
}
