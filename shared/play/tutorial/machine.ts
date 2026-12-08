/**
 * The First Lesson's step machine: pure state, no timers, no engine. The runtime (main game/src/play/tutorial/) feeds
 * it what the player did and when a line has been heard, and plays whatever step it lands on.
 *
 * A step opens only on its gate (gateOpens). Skip step and Skip lesson are always accepted. The lesson ends
 * `completed` when the last step's gate opens (Begin the battle), or `skipped` when Skip lesson is chosen; either way
 * the runtime hands over to a normal match.
 */
import { LESSON_STEPS, lessonStep, type LessonAction, type LessonGate, type LessonStep, type LessonStepId, type LessonView } from "./script";

export interface LessonState {
  plan: readonly LessonStepId[];
  index: number;
  /** The current step's gate has opened; `next` moves on. */
  passed: boolean;
  /** Presses refused in this step (the first few are answered with the spoken hint). */
  refusals: number;
  skipped: readonly LessonStepId[];
  outcome: "completed" | "skipped" | null;
  /** The current step is being played again, for practice (once a step, after the player struggled with it). */
  practising: boolean;
  practised: readonly LessonStepId[];
}

/** Refused presses in a step that earn it a second go, for practice. */
export const PRACTICE_AFTER = 2;

export type LessonEvent =
  | { type: "action"; action: LessonAction }
  | { type: "refused" }
  | { type: "next" }
  | { type: "skip-step" }
  | { type: "skip-lesson" }
  /** What the lesson can offer changed (a headset entered, the hand menu appeared): keep the current step. */
  | { type: "replan"; plan: readonly LessonStepId[] };

export function startLesson(plan: readonly LessonStepId[]): LessonState {
  if (!plan.length) throw new Error("A lesson needs at least one step.");
  return { plan, index: 0, passed: false, refusals: 0, skipped: [], outcome: null, practising: false, practised: [] };
}

export function currentStep(state: LessonState): LessonStep | null {
  return state.outcome ? null : lessonStep(state.plan[state.index]!);
}

/** Whether `action` opens `gate`. */
export function gateOpens(gate: LessonGate, action: LessonAction): boolean {
  switch (gate.kind) {
    case "move": return action.kind === "move" && action.from === gate.from && action.to === gate.to && (action.settled || !gate.settle)
      && (!gate.promotion || action.promotion === gate.promotion);
    case "select": return action.kind === "select" && action.square === gate.square;
    case "view": return action.kind === "view" && action.view === gate.view;
    default: return action.kind === gate.kind;
  }
}

const advance = (state: LessonState, skipped: boolean): LessonState => {
  const step = state.plan[state.index]!;
  const record = skipped ? [...state.skipped, step] : state.skipped;
  if (state.index >= state.plan.length - 1) return { ...state, passed: false, practising: false, skipped: record, outcome: skipped ? "skipped" : "completed" };
  return { ...state, index: state.index + 1, passed: false, refusals: 0, practising: false, skipped: record };
};

export function reduceLesson(state: LessonState, event: LessonEvent): LessonState {
  if (state.outcome) return state;
  switch (event.type) {
    case "action": {
      const step = currentStep(state);
      return step && !state.passed && gateOpens(step.gate, event.action) ? { ...state, passed: true } : state;
    }
    case "refused":
      return state.passed ? state : { ...state, refusals: state.refusals + 1 };
    case "next": {
      if (!state.passed) return state;
      // Struggled with a practice step (and not practised it yet): once more, from its own position.
      const step = currentStep(state)!;
      if (step.practice && state.refusals >= PRACTICE_AFTER && !state.practised.includes(step.id)) {
        return { ...state, passed: false, refusals: 0, practising: true, practised: [...state.practised, step.id] };
      }
      return advance(state, false);
    }
    case "skip-step":
      // Skipping the last step (Begin the battle) is the same as choosing it: the real battle follows.
      return state.index >= state.plan.length - 1 ? { ...state, passed: false, outcome: "completed" } : advance(state, true);
    case "skip-lesson":
      return { ...state, passed: false, skipped: [...state.skipped, ...state.plan.slice(state.index)], outcome: "skipped" };
    case "replan": {
      if (!event.plan.length) return state;
      const id = state.plan[state.index]!;
      const at = event.plan.indexOf(id);
      if (at >= 0) return { ...state, plan: event.plan, index: at };
      // The current step is no longer offered: go on from the next one that is.
      const order = LESSON_STEPS.map(step => step.id);
      const next = event.plan.findIndex(candidate => order.indexOf(candidate) > order.indexOf(id));
      return { ...state, plan: event.plan, index: next >= 0 ? next : event.plan.length - 1, passed: false, refusals: 0 };
    }
  }
}

/** Whether a refused press in this step is answered with the spoken hint: the first and then every third. */
export function hintDue(state: LessonState): boolean {
  const step = currentStep(state);
  return !!step?.hint && !state.passed && state.refusals > 0 && (state.refusals - 1) % 3 === 0;
}

/**
 * Where the player stands to the world, sampled each frame. In a headset (`xr`): the board's centre in the viewer's
 * own space in metres (x, y, z), the rig's scale, and its turn (yaw) in radians. On desktop: the camera's offset from
 * the board centre (x, y, z), its distance (scale), azimuth (yaw) and polar angle (pitch).
 */
export interface LessonViewSample { x: number; y: number; z: number; scale: number; yaw: number; pitch: number }

/** How far a view must move for each gate. A real gesture, not a twitch: in a headset 10 cm, a quarter larger or
 * smaller, about 23 degrees of turn; on desktop a small drag, an eighth closer or farther, about 29 degrees round. */
export const LESSON_VIEW_THRESHOLDS = {
  xr: { move: 0.1, grow: 1.25, turn: 0.4 },
  desktop: { tilt: 0.1, swing: 0.15, grow: 1.12, turn: 0.5 },
} as const;

const turnBetween = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
const grown = (from: number, to: number, ratio: number): boolean => from > 0 && to > 0 && (to / from >= ratio || from / to >= ratio);

/** Whether the view has moved enough, since `from`, to open the `view` gate. */
export function viewGateOpens(view: LessonView, mode: "xr" | "desktop", from: LessonViewSample, now: LessonViewSample): boolean {
  if (mode === "xr") {
    const t = LESSON_VIEW_THRESHOLDS.xr;
    if (view === "grab") return Math.hypot(now.x - from.x, now.y - from.y, now.z - from.z) >= t.move;
    if (view === "scale") return grown(from.scale, now.scale, t.grow);
    return turnBetween(from.yaw, now.yaw) >= t.turn;
  }
  const t = LESSON_VIEW_THRESHOLDS.desktop;
  if (view === "grab") return Math.abs(now.pitch - from.pitch) >= t.tilt || turnBetween(from.yaw, now.yaw) >= t.swing;
  if (view === "scale") return grown(from.scale, now.scale, t.grow);
  return turnBetween(from.yaw, now.yaw) >= t.turn;
}

/** Whether the viewer looks at the board: the angle between the gaze and the board's centre is within `degrees`. */
export function looksAt(gaze: { x: number; y: number; z: number }, toBoard: { x: number; y: number; z: number }, degrees = 28): boolean {
  const a = Math.hypot(gaze.x, gaze.y, gaze.z), b = Math.hypot(toBoard.x, toBoard.y, toBoard.z);
  if (a === 0 || b === 0) return false;
  return (gaze.x * toBoard.x + gaze.y * toBoard.y + gaze.z * toBoard.z) / (a * b) >= Math.cos(degrees * Math.PI / 180);
}
