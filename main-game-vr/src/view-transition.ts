/**
 * The menu's view change: the new view fades in from 16 units right, the old one fades out 12 units left, over
 * 0.24 s with an ease-out cubic. Each frame moves the views by a UIKit transform and fades them, never by a layout
 * property, so no frame of the change runs a layout pass (Q-17). Pointer events are set once at the start and the
 * end, not per frame.
 */
export const VIEW_TRANSITION_SECONDS = .24;
export const VIEW_TRANSITION_STEPS = 60;

export type ViewFadeFrame = { readonly opacity: number; readonly transformTranslateX: number };

function frames(from: number, to: number, shift: (progress: number) => number): readonly ViewFadeFrame[] {
  return Object.freeze(Array.from({ length: VIEW_TRANSITION_STEPS + 1 }, (_, index) => {
    const progress = 1 - Math.pow(1 - index / VIEW_TRANSITION_STEPS, 3);
    // `+ 0` turns -0 into 0, so the first frame matches a view at rest exactly.
    return Object.freeze({ opacity: from + (to - from) * progress, transformTranslateX: shift(progress) + 0 });
  }));
}

export const VIEW_FADE_IN = frames(0, 1, progress => 16 * (1 - progress));
export const VIEW_FADE_OUT = frames(1, 0, progress => -12 * progress);
/** A view at rest: shown, in place. */
export const VIEW_AT_REST: ViewFadeFrame = Object.freeze({ opacity: 1, transformTranslateX: 0 });

/** The table index for the time spent in the change: 0 at the start, the last frame once it is over. */
export function viewTransitionStep(elapsed: number): number {
  if (!(elapsed > 0)) return 0;
  return Math.min(VIEW_TRANSITION_STEPS, Math.round(elapsed / VIEW_TRANSITION_SECONDS * VIEW_TRANSITION_STEPS));
}
