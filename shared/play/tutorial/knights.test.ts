// The Knight's Harrow: the brutal Gambit is the reference film's game and is what the lesson says it is, every step is played from the
// Gambit's own position with a legal move and answer, the crowning takes only a Knight, the lesson's words exist in
// six languages within the narrator's budget, its match fields Solforiz against Korvenia, and its replay is exact.
import assert from "node:assert/strict";
import test from "node:test";
import { Chess } from "chess.js";
import { matchArmies } from "../match";
import { decodeArmies, decodeShowSeed, replayScriptOf } from "../replay-show";
import { recordFromPGN } from "../../showcase/records";
import { KNIGHT_FENS, KNIGHT_GAMBIT_MOVES, KNIGHT_LESSON_MATCH, KNIGHT_STEPS, knightGambitPgn } from "./knights";
import { KNIGHT_LINES, LESSON_LOCALES, LESSON_UI, lessonHow, lessonLine, lessonUi, spokenCharacters } from "./lines";
import { lessonAllows, lessonPlan, lessonStep, samePosition } from "./script";
import { gateOpens, reduceLesson, startLesson } from "./machine";
import { KNIGHT_LESSON_MEMORY_KEY, LESSON_MEMORY_KEY, lessonMemoryKey, readLessonFlag, readLessonMemory, writeLessonMemory } from "./support";

const play = (moves: readonly string[]) => {
  const game = new Chess();
  for (const lan of moves) game.move({ from: lan.slice(0, 2), to: lan.slice(2, 4), ...(lan[4] ? { promotion: lan[4] } : {}) });
  return game;
};

test("the Gambit is the reference film's game: one Knight takes the army, eight Knights are crowned, all else given away, stalemate", () => {
  const game = play(KNIGHT_GAMBIT_MOVES);
  const history = game.history({ verbose: true });
  assert.equal(history.length, 215, "108 moves");
  assert.ok(game.isStalemate(), "it ends in stalemate: the King is not in check and has nowhere to go");
  assert.ok(!game.isCheckmate());
  const takes = history.filter((m) => m.color === "w" && m.captured);
  assert.equal(takes.length, 15, "Solforiz takes all fifteen pieces but the King");
  // Every one of them by the Knight that left b1.
  let knight = "b1";
  for (const move of history) {
    if (move.color !== "w") continue;
    if (move.from === knight) knight = move.to;
    else assert.ok(!move.captured, `${move.san}: only the b1 Knight takes`);
  }
  assert.ok(takes.every((m) => m.piece === "n"));
  assert.deepEqual(history.filter((m) => m.promotion).map((m) => m.promotion), Array(8).fill("n"), "eight Pawns crowned, all Knights");
  // Solforiz gives its Queen, both Bishops and both Rooks to the lone King.
  assert.deepEqual(history.filter((m) => m.color === "b" && m.captured).map((m) => m.captured).sort(), ["b", "b", "q", "r", "r"]);
  assert.ok(history.filter((m) => m.color === "b" && m.captured).every((m) => m.piece === "k"));
  // The two forks: 14. Ng6+ (King and the Rook on h8), 26. Nb7+ (King and the Queen on d8), each followed by the take.
  assert.equal(history[26].san, "Ng6+"); assert.equal(history[28].san, "Nxh8");
  assert.equal(history[50].san, "Nb7+"); assert.equal(history[52].san, "Nxd8+");
  assert.equal(history[history.length - 1].san, "Ndc6");
  assert.equal(game.board().flat().filter((s) => s?.color === "w" && s.type === "n").length, 10, "ten Knights");
  assert.equal(game.board().flat().filter((s) => s?.color === "w" && s.type !== "n").length, 1, "and the King, nothing else");
});

test("every step is played from the Gambit's own position, with a legal move and the Gambit's answer", () => {
  // The ply each step is played at, in the film's game.
  const PLY: Record<string, number> = { knightLeap: 0, knightBite: 6, knightFork: 50, knightQueen: 52, knightCrown: 106, knightGift: 148, knightStalemate: 214 };
  const before: string[] = [];
  const game = new Chess();
  for (const lan of KNIGHT_GAMBIT_MOVES) { before.push(game.fen()); game.move({ from: lan.slice(0, 2), to: lan.slice(2, 4), ...(lan[4] ? { promotion: lan[4] } : {}) }); }
  for (const step of KNIGHT_STEPS) {
    if (step.gate.kind !== "move") continue;
    const { from, to, promotion } = step.gate;
    const ply = PLY[step.id];
    assert.ok(step.fen && samePosition(step.fen, before[ply]), `${step.id} is played from the Gambit's position`);
    assert.equal(KNIGHT_GAMBIT_MOVES[ply], from + to + (promotion ?? ""), `${step.id} is the Gambit's own move`);
    if (step.reply) assert.equal(KNIGHT_GAMBIT_MOVES[ply + 1], step.reply.from + step.reply.to, `${step.id}: the Gambit's own answer`);
    const board = new Chess(step.fen!);
    const move = board.move({ from, to, ...(promotion ? { promotion } : {}) });
    assert.ok(move, `${step.id}: ${from}-${to} is legal`);
    if (step.reply) assert.ok(board.move({ from: step.reply.from, to: step.reply.to }), `${step.id}: the answer is legal`);
    if (step.id === "knightFork") {
      const after = new Chess(step.fen!); assert.ok(after.move({ from, to }).san.endsWith("+"), "the fork gives check");
      assert.equal(after.get("d8")?.type, "q", "and the Queen stands where the Knight attacks");
    }
    if (step.id === "knightStalemate") { const after = new Chess(step.fen!); after.move({ from, to }); assert.ok(after.isStalemate(), "the last leap is stalemate"); }
    if (step.id === "knightGift") assert.equal(new Chess(step.fen!).get("e2")?.type, "q", "the Queen is given away");
    for (const mark of step.marks) assert.match(mark.square, /^[a-h][1-8]$/);
  }
  assert.equal(Object.values(KNIGHT_FENS).filter((fen) => new Chess(fen).turn() === "w").length, Object.keys(KNIGHT_FENS).length);
});

test("the crowning takes only a Knight", () => {
  const crown = lessonStep("knightCrown");
  assert.equal(lessonAllows(crown, "c7", "c8"), true, "the square is offered");
  assert.equal(lessonAllows(crown, "c7", "c8", "n"), true);
  for (const piece of ["q", "r", "b"]) assert.equal(lessonAllows(crown, "c7", "c8", piece), false, `${piece} is refused`);
  assert.equal(gateOpens(crown.gate, { kind: "move", from: "c7", to: "c8", settled: true, promotion: "q" }), false);
  assert.equal(gateOpens(crown.gate, { kind: "move", from: "c7", to: "c8", settled: true, promotion: "n" }), true);
  assert.equal(lessonAllows(lessonStep("knightLeap"), "g1", "f3"), false, "only the step's own move");
});

test("the lesson walks its nine steps and ends on the whole Gambit", () => {
  const plan = lessonPlan({ handMenu: true }, "knights");
  assert.deepEqual(plan, KNIGHT_STEPS.map((step) => step.id));
  assert.deepEqual(lessonPlan({ handMenu: false }), ["welcome", "move", "answer", "capture", "grab", "scale", "turn", "mate", "finale"], "the First Lesson is unchanged");
  let state = startLesson(plan);
  for (const step of KNIGHT_STEPS) {
    const action = step.gate.kind === "move" ? { kind: "move" as const, from: step.gate.from, to: step.gate.to, settled: true, ...(step.gate.promotion ? { promotion: step.gate.promotion } : {}) }
      : step.gate.kind === "look" ? { kind: "look" as const } : { kind: "begin" as const };
    state = reduceLesson(state, { type: "action", action });
    assert.ok(state.passed || state.outcome, `${step.id} opens on its own action`);
    state = reduceLesson(state, { type: "next" });
  }
  assert.equal(state.outcome, "completed");
});

test("every word of the lesson exists in six languages, within the narrator's budget", () => {
  for (const [id, row] of Object.entries(KNIGHT_LINES)) {
    assert.equal(row.length, 6, id);
    for (const [i, text] of row.entries()) assert.ok(text.trim().length > 10, `${id} in ${LESSON_LOCALES[i]}`);
  }
  for (const locale of LESSON_LOCALES) {
    assert.ok(spokenCharacters(locale, "knights") <= 1200, `${locale}: ${spokenCharacters(locale, "knights")} characters`);
    for (const step of KNIGHT_STEPS) {
      assert.ok(lessonLine(step.line, locale).length > 0);
      assert.ok(lessonUi(step.title, locale).length > 0);
      for (const input of ["hands", "controllers", "mouse"] as const) assert.ok(lessonHow(step.line, input, locale).length > 0, `${step.id} ${input} ${locale}`);
    }
    // A line is said as it is written: no unfilled placeholder reaches George.
    for (const id of Object.keys(KNIGHT_LINES) as (keyof typeof KNIGHT_LINES)[]) assert.doesNotMatch(lessonLine(id, locale), /[{}]/u);
  }
  for (const id of ["knightLesson", "knightButton", "knightBody", "knightWatch"] as const) assert.equal(LESSON_UI[id].length, 6);
  // Spoken lines stay short enough for one take each.
  for (const row of Object.values(KNIGHT_LINES)) assert.ok(row[0].length <= 140, row[0]);
});

test("the lesson's match fields Solforiz against Korvenia, and the battle after it is a normal Classic", () => {
  assert.deepEqual(matchArmies(KNIGHT_LESSON_MATCH), { w: "sun", b: "empire" });
  assert.deepEqual(matchArmies({ mode: "classic", playerColor: "w" }), { w: "ivory", b: "sun" }, "Classic is unchanged without a lesson");
  assert.equal(readLessonFlag("?lesson=knights"), "knights");
  assert.equal(readLessonFlag("?lesson=first"), "first");
  assert.equal(readLessonFlag("?lesson=other"), null);
});

test("each lesson keeps its own record on the device", () => {
  const store = new Map<string, string>();
  const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) };
  assert.equal(lessonMemoryKey("knights"), KNIGHT_LESSON_MEMORY_KEY);
  writeLessonMemory(storage, "completed", new Date(), lessonMemoryKey("knights"));
  assert.equal(readLessonMemory(storage, KNIGHT_LESSON_MEMORY_KEY)?.status, "completed");
  assert.equal(readLessonMemory(storage), null, "the First Lesson's record is untouched");
  assert.equal(store.has(LESSON_MEMORY_KEY), false);
});

test("the whole Gambit replays exactly, with its seed and its two kingdoms", () => {
  const pgn = knightGambitPgn(Chess);
  const game = new Chess(); game.loadPgn(pgn, { strict: true });
  assert.ok(game.isStalemate());
  assert.equal(game.getHeaders().Result, "1/2-1/2");
  const headers = game.getHeaders();
  assert.deepEqual(decodeArmies(headers.CFArmies), { w: "sun", b: "empire" });
  assert.ok(decodeShowSeed(headers.CFSeed) !== null);
  const script = replayScriptOf(recordFromPGN(pgn, { id: "knights-harrow", source: "match" }));
  assert.ok(script, "Showcase reads it as a match record");
  assert.equal(script!.fidelity, "exact", "every capture plays its duel again");
  assert.equal(script!.moves.length, 215);
});
