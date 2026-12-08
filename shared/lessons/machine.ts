/**
 * A lesson's step machine, the First Lesson's (shared/play/tutorial/machine.ts) made general: pure state, no timers.
 * The host feeds it the signals the screen gives (what the player did) and plays whatever step it lands on. A step opens
 * only on its own gate's signal; Skip step and Skip lesson are always accepted. The lesson ends `completed` when the last
 * step's gate opens and the host moves on, or `skipped` when Skip lesson is chosen.
 */
import type { LessonId, LessonStepDef } from "./registry";

export interface LessonsState {
  lesson: LessonId;
  steps: readonly LessonStepDef[];
  index: number;
  /** The current step's gate has opened; `next` moves on. */
  passed: boolean;
  skipped: readonly string[];
  outcome: "completed" | "skipped" | null;
}

export type LessonsEvent =
  | { type: "signal"; signal: string }
  | { type: "next" }
  | { type: "skip-step" }
  | { type: "skip-lesson" };

export function startSteps(lesson: LessonId, steps: readonly LessonStepDef[]): LessonsState {
  if (!steps.length) throw new Error(`The lesson ${lesson} has no step here.`);
  return { lesson, steps, index: 0, passed: false, skipped: [], outcome: null };
}

export function currentLessonStep(state: LessonsState): LessonStepDef | null {
  return state.outcome ? null : state.steps[state.index] ?? null;
}

const advance = (state: LessonsState, skipped: boolean): LessonsState => {
  const id = state.steps[state.index]!.id;
  const record = skipped ? [...state.skipped, id] : state.skipped;
  if (state.index >= state.steps.length - 1) return { ...state, passed: false, skipped: record, outcome: skipped && record.length === state.steps.length ? "skipped" : "completed" };
  return { ...state, index: state.index + 1, passed: false, skipped: record };
};

export function reduceSteps(state: LessonsState, event: LessonsEvent): LessonsState {
  if (state.outcome) return state;
  switch (event.type) {
    case "signal": {
      const step = currentLessonStep(state);
      return step && !state.passed && step.gate.signal === event.signal ? { ...state, passed: true } : state;
    }
    case "next": return state.passed ? advance(state, false) : state;
    case "skip-step": return advance(state, true);
    case "skip-lesson": return { ...state, passed: false, skipped: [...state.skipped, ...state.steps.slice(state.index).map(step => step.id)], outcome: "skipped" };
  }
}

/** The signals the current step listens for (one; none once it has passed or the lesson is over). */
export function awaitedSignal(state: LessonsState): string | null {
  const step = currentLessonStep(state);
  return step && !state.passed ? step.gate.signal : null;
}
