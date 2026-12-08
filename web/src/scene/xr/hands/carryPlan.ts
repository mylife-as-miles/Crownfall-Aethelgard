/**
 * What a hand's pinch at the board means, as the desktop's mouse drag means it (SceneEngine.onPointerDown/Up), so the
 * headset and the desk play alike. Pure (carryPlan.test.ts); xrHands.ts carries it out through the board's own taps.
 *
 * A pinch on the piece already in hand waits to see what it becomes: carried, it is a drag; let go where it was made,
 * it is the click it always was (which lets the piece go). Any other pinch is a press on its square now (it picks a
 * figure up, plays a move to a lit square, holds a piece while the board is busy...).
 */
export type PinchStart = "lift" | "tap";

export function pinchStartPlan(square: string, inHand: string | null): PinchStart {
  return inHand !== null && square === inHand ? "lift" : "tap";
}

/** What letting go of a carried figure does. */
export type PinchEnd =
  /** Set down on a square it may go to: a press there plays (or queues) the move. */
  | { kind: "play"; square: string }
  /** A pinch on the piece in hand that never travelled: the click, which lets the piece go. */
  | { kind: "click"; square: string }
  /** Let go anywhere else on the board: the figure stays in hand (refused: on a square it cannot go to). */
  | { kind: "keep"; refused: boolean }
  /** Opened away from the board: the piece is put down where it stood. */
  | { kind: "cancel" };

export interface PinchEndInput {
  /** The square the pinch began on. */
  start: string;
  /** The pinch began on the piece already in hand (a "lift"). */
  lifted: boolean;
  /** Where the figure would land (handMath.resolveDrop), null off the board. */
  drop: string | null;
  /** It may go there. */
  legal: boolean;
  /** The hand travelled while pinching (more than a small share of a square). */
  moved: boolean;
  /** The hand is near the board (handMath.NearBand) as it opens. */
  near: boolean;
}

export function pinchEndPlan(input: PinchEndInput): PinchEnd {
  if (input.legal && input.drop !== null && input.drop !== input.start) return { kind: "play", square: input.drop };
  if (!input.near || input.drop === null) return { kind: "cancel" };
  if (input.drop === input.start) return input.lifted && !input.moved ? { kind: "click", square: input.start } : { kind: "keep", refused: false };
  return { kind: "keep", refused: true };
}
