import assert from "node:assert/strict";
import test from "node:test";
import { Chess } from "chess.js";
import { SUPPORTED_LOCALES } from "../../menu/localization";
import { originalPlayEntry, readOriginalPlayEntry } from "../original-play-link";
import { LESSON_HOW, LESSON_LINES, LESSON_LOCALES, LESSON_UI, lessonHow, lessonLine, lessonUi, spokenCharacters, type Six } from "./lines";
import { ANSWER_FEN, LESSON_STEPS, MATE_FEN, START_FEN, lessonAllows, lessonPlan, lessonReply, lessonStep, positionOf, samePosition } from "./script";
import { currentStep, gateOpens, hintDue, looksAt, reduceLesson, startLesson, viewGateOpens, type LessonState, type LessonViewSample } from "./machine";
import { LESSON_MATCH, LESSON_MEMORY_KEY, battleAfterLesson, findHandMenu, narrationLocale, readLessonFlag, readLessonMemory, shouldOfferLesson, writeLessonMemory } from "./support";

const rows = (record: Readonly<Record<string, Six>>): [string, Six][] => Object.entries(record);

test("the lesson speaks the game's six languages, in the game's order", () => {
  assert.deepEqual([...LESSON_LOCALES], SUPPORTED_LOCALES.map(item => item.value));
});

test("every spoken line, caption and how-to line exists in all six languages", () => {
  const all: [string, Six][] = [...rows(LESSON_LINES), ...rows(LESSON_UI)];
  for (const [step, inputs] of Object.entries(LESSON_HOW)) for (const [input, row] of Object.entries(inputs)) all.push([`${step}.${input}`, row]);
  for (const [id, row] of all) {
    assert.equal(row.length, 6, id);
    row.forEach((text, index) => {
      assert.ok(text.trim().length > 0, `${id} is empty in ${LESSON_LOCALES[index]}`);
      assert.equal(text, text.trim(), `${id} has stray spaces in ${LESSON_LOCALES[index]}`);
      // Placeholders survive translation.
      assert.deepEqual(text.match(/\{\w+\}/g)?.sort() ?? [], row[0].match(/\{\w+\}/g)?.sort() ?? [], `${id} placeholders in ${LESSON_LOCALES[index]}`);
    });
    // Translated, not copied: the four non-English, non-Pidgin languages never repeat the English (names aside).
    for (const index of [1, 2, 3, 4]) if (row[0].length > 12) assert.notEqual(row[index], row[0], `${id} untranslated in ${LESSON_LOCALES[index]}`);
  }
  for (const step of LESSON_STEPS) {
    for (const input of ["hands", "controllers", "mouse"] as const) for (const locale of LESSON_LOCALES) assert.ok(lessonHow(step.line, input, locale));
    for (const locale of LESSON_LOCALES) { assert.ok(lessonLine(step.line, locale)); assert.ok(lessonUi(step.title, locale)); }
  }
});

test("the spoken script stays within about 1,200 characters a language", () => {
  for (const locale of LESSON_LOCALES) assert.ok(spokenCharacters(locale) <= 1200, `${locale}: ${spokenCharacters(locale)}`);
  // Spoken lines are one or two sentences.
  for (const [id, row] of rows(LESSON_LINES)) assert.ok((row[0].match(/[.!?](\s|$)/g) ?? []).length <= 2, id);
});

test("captions fill their placeholders, and an unknown locale reads English", () => {
  assert.equal(lessonUi("stepOf", "en", { n: 3, total: 9 }), "Step 3 of 9");
  assert.equal(lessonUi("stepOf", "fr", { n: 1, total: 10 }), "Étape 1 sur 10");
  assert.equal(lessonLine("hint", "xx" as never), "Not that one. Follow the light."); // plain words (rich-text marks stripped)
});

test("every scripted move is legal from its own position, and the rival's answers follow them", () => {
  for (const step of LESSON_STEPS) {
    if (step.fen) assert.doesNotThrow(() => new Chess(step.fen!), step.id);
    if (step.offers) assert.ok(new Chess(step.fen!).move({ from: step.offers.from, to: step.offers.to }), `${step.id} offers a legal move`);
    if (step.gate.kind === "select") assert.ok(step.offers && step.offers.from === step.gate.square, `${step.id}: the piece to pick up has somewhere to go`);
    if (step.gate.kind !== "move") { assert.equal(step.reply, null, `${step.id} answers without a move`); continue; }
    const board = new Chess(step.fen!);
    const move = board.move({ from: step.gate.from, to: step.gate.to });
    assert.ok(move, step.id);
    if (step.reply) assert.ok(board.move({ from: step.reply.from, to: step.reply.to }), `${step.id} reply`);
  }
  // The answer's position is the opening after the first move and its answer.
  const board = new Chess(START_FEN); board.move("e4"); board.move("d5");
  assert.ok(samePosition(board.fen(), ANSWER_FEN));
  // The capture is pawn takes pawn (a directed duel), and the last move mates.
  const capture = new Chess(ANSWER_FEN).move({ from: "e4", to: "d5" });
  assert.equal(capture.piece, "p"); assert.equal(capture.captured, "p");
  const mate = new Chess(MATE_FEN); mate.move({ from: "d1", to: "d8" });
  assert.ok(mate.isCheckmate());
  // Every glowing square is a square, and the pick-up step lights the piece it asks for.
  for (const step of LESSON_STEPS) for (const mark of step.marks) assert.match(mark.square, /^[a-h][1-8]$/);
  assert.deepEqual(lessonStep("answer").gate, { kind: "select", square: "e4" });
});

test("only the step's own move is allowed, and the rival answers only after it", () => {
  const move = lessonStep("move");
  assert.ok(lessonAllows(move, "e2", "e4"));
  assert.ok(!lessonAllows(move, "e2", "e3"));
  assert.ok(!lessonAllows(move, "g1", "f3"));
  assert.ok(!lessonAllows(lessonStep("grab"), "e2", "e4"));
  // The pick-up step offers the capture, so the pawn can be picked up at all (a piece with nowhere to go is refused).
  assert.ok(lessonAllows(lessonStep("answer"), "e4", "d5"));
  assert.ok(!lessonAllows(lessonStep("answer"), "e4", "e5"));
  assert.ok(!lessonAllows(null, "e2", "e4"));
  const after = new Chess(START_FEN); after.move("e4");
  assert.deepEqual(lessonReply(move, after.fen(), after.fen()), { from: "d7", to: "d5" });
  assert.equal(lessonReply(move, START_FEN, after.fen()), null);
  assert.equal(lessonReply(move, after.fen(), null), null);
  assert.equal(lessonReply(lessonStep("capture"), ANSWER_FEN, ANSWER_FEN), null);
  assert.equal(positionOf(START_FEN), "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w");
});

test("the palm step is played only where vr-hands' hand menu exists", () => {
  assert.deepEqual(lessonPlan({ handMenu: false }), ["welcome", "move", "answer", "capture", "grab", "scale", "turn", "mate", "finale"]);
  assert.ok(lessonPlan({ handMenu: true }).includes("palm"));
  assert.equal(lessonPlan({ handMenu: true }).length, 10);
});

const play = (state: LessonState, ...events: Parameters<typeof reduceLesson>[1][]) => events.reduce(reduceLesson, state);

test("a step opens only on the player's own action, then moves on", () => {
  let state = startLesson(lessonPlan({ handMenu: false }));
  assert.equal(currentStep(state)?.id, "welcome");
  state = play(state, { type: "next" });
  assert.equal(currentStep(state)?.id, "welcome", "next does nothing before the gate opens");
  state = play(state, { type: "action", action: { kind: "look" } }, { type: "next" });
  assert.equal(currentStep(state)?.id, "move");
  state = play(state, { type: "action", action: { kind: "move", from: "e2", to: "e3", settled: true } });
  assert.ok(!state.passed, "an off-script move does not open it");
  state = play(state, { type: "action", action: { kind: "move", from: "e2", to: "e4", settled: false } });
  assert.ok(state.passed);
  state = play(state, { type: "next" }, { type: "action", action: { kind: "select", square: "d2" } });
  assert.ok(!state.passed);
  state = play(state, { type: "action", action: { kind: "select", square: "e4" } }, { type: "next" });
  assert.equal(currentStep(state)?.id, "capture");
  // The duel must be played out before the capture step opens.
  state = play(state, { type: "action", action: { kind: "move", from: "e4", to: "d5", settled: false } });
  assert.ok(!state.passed);
  state = play(state, { type: "action", action: { kind: "move", from: "e4", to: "d5", settled: true } }, { type: "next" });
  for (const view of ["grab", "scale", "turn"] as const) {
    assert.equal(currentStep(state)?.id, view);
    state = play(state, { type: "action", action: { kind: "view", view: view === "grab" ? "turn" : "grab" } });
    assert.ok(!state.passed, "another view's gesture does not open it");
    state = play(state, { type: "action", action: { kind: "view", view } }, { type: "next" });
  }
  state = play(state, { type: "action", action: { kind: "move", from: "d1", to: "d8", settled: true } }, { type: "next" });
  assert.equal(currentStep(state)?.id, "finale");
  state = play(state, { type: "action", action: { kind: "begin" } }, { type: "next" });
  assert.equal(state.outcome, "completed");
  assert.equal(currentStep(state), null);
  assert.equal(play(state, { type: "skip-step" }), state, "a finished lesson takes nothing more");
});

test("Skip step and Skip lesson are always accepted", () => {
  let state = startLesson(lessonPlan({ handMenu: true }));
  state = play(state, { type: "skip-step" }, { type: "skip-step" });
  assert.equal(currentStep(state)?.id, "answer");
  assert.deepEqual(state.skipped, ["welcome", "move"]);
  const skipped = play(state, { type: "skip-lesson" });
  assert.equal(skipped.outcome, "skipped");
  assert.equal(skipped.skipped.length, 10);
  // Skipping the last step is choosing the battle.
  let last = startLesson(["finale"]);
  last = play(last, { type: "skip-step" });
  assert.equal(last.outcome, "completed");
});

test("a refused press is answered with the hint at first and then every third time", () => {
  let state = play(startLesson(lessonPlan({ handMenu: false })), { type: "skip-step" });
  assert.ok(!hintDue(state));
  const heard: boolean[] = [];
  for (let i = 0; i < 5; i++) { state = play(state, { type: "refused" }); heard.push(hintDue(state)); }
  assert.deepEqual(heard, [true, false, false, true, false]);
  // Steps without a move say nothing.
  let view = play(startLesson(["grab"]), { type: "refused" });
  assert.ok(!hintDue(view));
  view = play(play(state, { type: "action", action: { kind: "move", from: "e2", to: "e4", settled: true } }), { type: "next" });
  assert.equal(view.refusals, 0, "a new step starts counting afresh");
});

test("a step the player struggled with is played once more, for practice, and only once", () => {
  const moveStep = play(startLesson(lessonPlan({ handMenu: false })), { type: "skip-step" });
  const pass = { type: "action", action: { kind: "move", from: "e2", to: "e4", settled: true } } as const;
  // At ease: straight on.
  assert.equal(currentStep(play(moveStep, { type: "refused" }, pass, { type: "next" }))?.id, "answer");
  // Struggled: the same step again, practising, then on.
  let state = play(moveStep, { type: "refused" }, { type: "refused" }, pass, { type: "next" });
  assert.equal(currentStep(state)?.id, "move");
  assert.ok(state.practising && !state.passed && state.refusals === 0);
  assert.deepEqual(state.practised, ["move"]);
  state = play(state, { type: "refused" }, { type: "refused" }, { type: "refused" }, pass, { type: "next" });
  assert.equal(currentStep(state)?.id, "answer", "practised once only");
  assert.ok(!state.practising);
  // Only steps marked for practice (a move that can be played again from its position).
  let view = play(startLesson(["grab", "finale"]), { type: "refused" }, { type: "refused" }, { type: "action", action: { kind: "view", view: "grab" } }, { type: "next" });
  assert.equal(currentStep(view)?.id, "finale");
  assert.deepEqual(LESSON_STEPS.filter(step => step.practice).map(step => step.id), ["move", "mate"]);
  // Skip step leaves practice at once.
  view = play(state, { type: "skip-step" });
  assert.ok(!view.practising);
});

test("a change of what can be offered keeps the current step, or goes on from the next", () => {
  let state = startLesson(lessonPlan({ handMenu: false }));
  state = play(state, { type: "skip-step" }, { type: "skip-step" }, { type: "skip-step" }, { type: "skip-step" }, { type: "skip-step" }, { type: "skip-step" });
  assert.equal(currentStep(state)?.id, "turn");
  state = play(state, { type: "replan", plan: lessonPlan({ handMenu: true }) });
  assert.equal(currentStep(state)?.id, "turn");
  state = play(state, { type: "skip-step" });
  assert.equal(currentStep(state)?.id, "palm");
  state = play(state, { type: "replan", plan: lessonPlan({ handMenu: false }) });
  assert.equal(currentStep(state)?.id, "mate");
});

test("gates match their own action kinds", () => {
  assert.ok(gateOpens({ kind: "look" }, { kind: "look" }));
  assert.ok(!gateOpens({ kind: "look" }, { kind: "begin" }));
  assert.ok(gateOpens({ kind: "palm" }, { kind: "palm" }));
  assert.ok(gateOpens({ kind: "move", from: "a1", to: "a2", settle: false }, { kind: "move", from: "a1", to: "a2", settled: false }));
});

const sample = (patch: Partial<LessonViewSample> = {}): LessonViewSample => ({ x: 0, y: -0.5, z: -0.8, scale: 9, yaw: 0, pitch: 1, ...patch });

test("the view gates need a real gesture, in the headset and on desktop", () => {
  const rest = sample();
  assert.ok(!viewGateOpens("grab", "xr", rest, sample({ z: -0.75 })), "5 cm is a twitch");
  assert.ok(viewGateOpens("grab", "xr", rest, sample({ z: -0.68 })));
  assert.ok(!viewGateOpens("scale", "xr", rest, sample({ scale: 8 })));
  assert.ok(viewGateOpens("scale", "xr", rest, sample({ scale: 7 })), "hands apart: the world grows");
  assert.ok(viewGateOpens("scale", "xr", rest, sample({ scale: 11.5 })));
  assert.ok(viewGateOpens("turn", "xr", rest, sample({ yaw: -Math.PI / 4 })), "one snap turn");
  assert.ok(viewGateOpens("turn", "xr", sample({ yaw: 3.1 }), sample({ yaw: -3.1 + 0.45 })), "across the wrap");
  assert.ok(!viewGateOpens("turn", "xr", sample({ yaw: 3.1 }), sample({ yaw: -3.1 })));
  const desk = sample({ scale: 10, yaw: 0, pitch: 0.9 });
  assert.ok(!viewGateOpens("grab", "desktop", desk, sample({ scale: 10, yaw: 0.05, pitch: 0.92 })));
  assert.ok(viewGateOpens("grab", "desktop", desk, sample({ scale: 10, yaw: 0, pitch: 1.05 })));
  assert.ok(viewGateOpens("scale", "desktop", desk, sample({ scale: 8.8, pitch: 0.9 })));
  assert.ok(!viewGateOpens("turn", "desktop", desk, sample({ scale: 10, yaw: 0.3, pitch: 0.9 })));
  assert.ok(viewGateOpens("turn", "desktop", desk, sample({ scale: 10, yaw: -0.6, pitch: 0.9 })));
});

test("looking at the board is a gaze within the cone", () => {
  assert.ok(looksAt({ x: 0, y: -0.5, z: -1 }, { x: 0, y: -0.6, z: -0.9 }));
  assert.ok(!looksAt({ x: 0, y: 0, z: -1 }, { x: 0, y: -1, z: -0.2 }));
  assert.ok(!looksAt({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }));
});

test("the narrator falls back to English where a language has no voice", () => {
  const voiced = new Set(["en", "fr", "es"] as const);
  assert.equal(narrationLocale("fr", voiced), "fr");
  assert.equal(narrationLocale("ja", voiced), "en");
  assert.equal(narrationLocale("pcm", new Set()), "en");
});

class MemoryStorage { values = new Map<string, string>(); getItem(key: string) { return this.values.get(key) ?? null; } setItem(key: string, value: string) { this.values.set(key, value); } }

test("the offer is made once, and the device remembers the lesson", () => {
  const storage = new MemoryStorage();
  assert.ok(shouldOfferLesson(readLessonMemory(storage)));
  assert.ok(writeLessonMemory(storage, "dismissed", new Date("2026-11-20T10:00:00Z")));
  assert.deepEqual(readLessonMemory(storage), { status: "dismissed", at: "2026-11-20T10:00:00.000Z" });
  assert.ok(!shouldOfferLesson(readLessonMemory(storage)));
  writeLessonMemory(storage, "started");
  assert.equal(readLessonMemory(storage)?.status, "started", "taking the lesson is remembered too");
  writeLessonMemory(storage, "completed");
  writeLessonMemory(storage, "skipped");
  assert.equal(readLessonMemory(storage)?.status, "completed", "a finished lesson stays finished");
  storage.setItem(LESSON_MEMORY_KEY, "{broken");
  assert.equal(readLessonMemory(storage), null);
  assert.equal(readLessonMemory(null), null);
  assert.ok(!writeLessonMemory(null, "completed"));
  const refusing = { getItem: () => null, setItem: () => { throw new Error("quota"); } };
  assert.ok(!writeLessonMemory(refusing, "skipped"));
});

test("the lesson travels through the Quest's launch link, and only for Classic", () => {
  const url = originalPlayEntry("https://quest.example/app/", LESSON_MATCH);
  assert.equal(url.searchParams.get("lesson"), "first");
  const read = readOriginalPlayEntry(url.search, "https://quest.example");
  assert.equal(read?.lesson, "first");
  assert.equal(read?.mode, "classic");
  const plain = readOriginalPlayEntry(originalPlayEntry("https://quest.example/app/", { ...LESSON_MATCH, lesson: undefined }).search, "https://quest.example");
  assert.equal(plain?.lesson, undefined);
  const duel = new URL(url); duel.searchParams.set("mode", "local-duel");
  assert.equal(readOriginalPlayEntry(duel.search, "https://quest.example")?.lesson, undefined);
  assert.equal(readLessonFlag("?lesson=first"), "first");
  assert.equal(readLessonFlag("?lesson=other"), null);
});

test("the real battle after the lesson is a normal Classic game on the same field", () => {
  const battle = battleAfterLesson({ ...LESSON_MATCH, setting: "scene-02" });
  assert.equal(battle.lesson, undefined);
  assert.equal(battle.mode, "classic");
  assert.equal(battle.setting, "scene-02");
  assert.equal(battle.clockMinutes, null);
});

test("the palm step's hand menu is looked up guardedly", () => {
  assert.equal(findHandMenu({}), null);
  assert.equal(findHandMenu(null), null);
  assert.equal(findHandMenu({ __crownfallXRHandMenu: { open: "no" } }), null);
  const menu = { open: false, subscribe: () => () => {} };
  assert.equal(findHandMenu({ __crownfallXRHandMenu: menu }), menu);
});
