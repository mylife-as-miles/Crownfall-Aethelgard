/**
 * The First Lesson's script: ten short steps played on the real match (GameController and SceneEngine), each with a
 * spoken line (lines.ts), a demonstration the ghost hand or the ghost cursor performs first, a gate that only the
 * player's own action opens, and, where the board is used, a scripted position and the rival's scripted answer (no
 * search runs in a lesson). machine.ts walks it; main game/src/play/tutorial/ plays it.
 */
import type { LessonStepLineId, LessonUiId } from "./lines";
export type { LessonStepLineId };

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
/** After 1. e4 d5: the rival's pawn stands where the player's can take it. */
export const ANSWER_FEN = "rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2";
/** A back-rank mate in one: the Black King is walled in by his own pawns, and Rd8 ends it. */
export const MATE_FEN = "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1";

export type FirstStepId = "welcome" | "move" | "answer" | "capture" | "grab" | "scale" | "turn" | "palm" | "mate" | "finale";
/** The Knight's Harrow's steps (shared/play/tutorial/knights.ts). Step ids are unique across the lessons. */
export type KnightStepId = "knightWelcome" | "knightLeap" | "knightBite" | "knightFork" | "knightQueen" | "knightCrown" | "knightGift" | "knightStalemate" | "knightFinale";
export type LessonStepId = FirstStepId | KnightStepId;
/** The lessons played on the match: the First Lesson, and the Knight's Harrow (the brutal Gambit, taught). */
export type LessonId = "first" | "knights";
export type LessonView = "grab" | "scale" | "turn";

/** What opens a step: always something the player does. */
export type LessonGate =
  | { kind: "look" }
  | { kind: "move"; from: string; to: string; /** Only once the move (a duel, a mate) has been played out. */ settle: boolean; /** A crowning: the piece the Pawn must become. */ promotion?: "q" | "r" | "b" | "n" }
  | { kind: "select"; square: string }
  | { kind: "view"; view: LessonView }
  | { kind: "palm" }
  | { kind: "begin" };

/** What the player did, as the runtime reports it. */
export type LessonAction =
  | { kind: "look" }
  | { kind: "move"; from: string; to: string; settled: boolean; promotion?: "q" | "r" | "b" | "n" }
  | { kind: "select"; square: string }
  | { kind: "view"; view: LessonView }
  | { kind: "palm" }
  | { kind: "begin" };

export type LessonDemoKind = "present" | "pinch-carry" | "pinch-hold" | "grab-drag" | "spread" | "twist" | "palm-turn" | "none";
export interface LessonDemo { kind: LessonDemoKind; from?: string; to?: string }

/** A square the lesson lights, in the board's own marker language (web/src/scene/board.ts MARKER_STYLES). */
export interface LessonMark { square: string; kind: "hint" | "select" }

export interface LessonStep {
  id: LessonStepId;
  line: Extract<LessonStepLineId, LessonStepId>;
  title: LessonUiId;
  gate: LessonGate;
  demo: LessonDemo;
  /** The position the step is played from; the board is set to it if it is not already there. Null keeps the board. */
  fen: string | null;
  /** The move a pick-up step lets through besides its gate (the piece must have somewhere to go to be picked up). */
  offers?: { from: string; to: string };
  /** The rival's scripted answer once the step's move has been played; null where it does not answer. */
  reply: { from: string; to: string } | null;
  marks: readonly LessonMark[];
  /** A press the step refuses is answered with the spoken hint ("Not that one. Follow the light."). */
  hint: boolean;
  /** A player who struggled here (refused presses) plays it once more, for practice, before going on. */
  practice?: true;
  /** Played only where this is offered: the palm menu needs vr-hands' hand menu, in a headset. */
  needs?: "hand-menu";
}

export const LESSON_STEPS: readonly LessonStep[] = [
  { id: "welcome", line: "welcome", title: "titleWelcome", gate: { kind: "look" }, demo: { kind: "present" }, fen: START_FEN, reply: null, marks: [], hint: false },
  {
    id: "move", line: "move", title: "titleMove", gate: { kind: "move", from: "e2", to: "e4", settle: false }, demo: { kind: "pinch-carry", from: "e2", to: "e4" },
    fen: START_FEN, reply: { from: "d7", to: "d5" }, marks: [{ square: "e2", kind: "select" }, { square: "e4", kind: "hint" }], hint: true, practice: true,
  },
  {
    id: "answer", line: "answer", title: "titleAnswer", gate: { kind: "select", square: "e4" }, demo: { kind: "pinch-hold", from: "e4" },
    fen: ANSWER_FEN, offers: { from: "e4", to: "d5" }, reply: null, marks: [{ square: "e4", kind: "select" }, { square: "d5", kind: "hint" }], hint: true,
  },
  {
    id: "capture", line: "capture", title: "titleCapture", gate: { kind: "move", from: "e4", to: "d5", settle: true }, demo: { kind: "pinch-carry", from: "e4", to: "d5" },
    fen: ANSWER_FEN, reply: null, marks: [{ square: "e4", kind: "select" }, { square: "d5", kind: "hint" }], hint: true,
  },
  { id: "grab", line: "grab", title: "titleGrab", gate: { kind: "view", view: "grab" }, demo: { kind: "grab-drag" }, fen: null, reply: null, marks: [], hint: false },
  { id: "scale", line: "scale", title: "titleScale", gate: { kind: "view", view: "scale" }, demo: { kind: "spread" }, fen: null, reply: null, marks: [], hint: false },
  { id: "turn", line: "turn", title: "titleTurn", gate: { kind: "view", view: "turn" }, demo: { kind: "twist" }, fen: null, reply: null, marks: [], hint: false },
  { id: "palm", line: "palm", title: "titlePalm", gate: { kind: "palm" }, demo: { kind: "palm-turn" }, fen: null, reply: null, marks: [], hint: false, needs: "hand-menu" },
  {
    id: "mate", line: "mate", title: "titleMate", gate: { kind: "move", from: "d1", to: "d8", settle: true }, demo: { kind: "pinch-carry", from: "d1", to: "d8" },
    fen: MATE_FEN, reply: null, marks: [{ square: "d1", kind: "select" }, { square: "d8", kind: "hint" }], hint: true, practice: true,
  },
  { id: "finale", line: "finale", title: "titleFinale", gate: { kind: "begin" }, demo: { kind: "none" }, fen: null, reply: null, marks: [], hint: false },
];

/** Every lesson's steps, for lookup by id (shared/play/tutorial/knights.ts adds its own). */
const ALL_STEPS: LessonStep[] = [...LESSON_STEPS];
export function registerLessonSteps(steps: readonly LessonStep[]): void {
  for (const step of steps) if (!ALL_STEPS.some(item => item.id === step.id)) ALL_STEPS.push(step);
}

export function lessonStep(id: LessonStepId): LessonStep {
  const step = ALL_STEPS.find(item => item.id === id);
  if (!step) throw new Error(`No lesson step ${id}`);
  return step;
}

/** What the lesson can offer here: the palm menu only where vr-hands' hand menu exists (in a headset). */
export interface LessonPlace { handMenu: boolean }

/** The steps of a lesson played here, in order. */
export function lessonPlan(place: LessonPlace, lesson: LessonId = "first"): LessonStepId[] {
  const steps = lesson === "first" ? LESSON_STEPS : ALL_STEPS.filter(step => step.id.startsWith("knight"));
  return steps.filter(step => step.needs !== "hand-menu" || place.handMenu).map(step => step.id);
}

/** The placement and side-to-move of a FEN: two positions are the same for the lesson when these agree. */
export function positionOf(fen: string): string { return fen.trim().split(/\s+/).slice(0, 2).join(" "); }
export function samePosition(a: string, b: string): boolean { return positionOf(a) === positionOf(b); }

/** The move the player may play in this step: its own move, or the one a pick-up step offers; null for none. */
export function lessonMove(step: LessonStep | null): { from: string; to: string; promotion?: "q" | "r" | "b" | "n" } | null {
  return !step ? null : step.gate.kind === "move" ? step.gate : step.offers ?? null;
}

/**
 * Whether the player may play `from`-`to` in this step (only the step's move; nothing in a step without one). A
 * crowning step takes only its own piece; asked without one (which squares to offer), it allows the squares.
 */
export function lessonAllows(step: LessonStep | null, from: string, to: string, promotion?: string): boolean {
  const move = lessonMove(step);
  if (!move || move.from !== from || move.to !== to) return false;
  return promotion === undefined || !move.promotion || move.promotion === promotion;
}

/**
 * The rival's answer in the position `fen`: the step's scripted reply, once the step's own move has been played from
 * its position (the side to move is then the rival); null otherwise (the rival waits).
 */
export function lessonReply(step: LessonStep | null, fen: string, positionAfterMove: string | null): { from: string; to: string } | null {
  if (!step?.reply || !positionAfterMove) return null;
  return samePosition(fen, positionAfterMove) ? step.reply : null;
}
