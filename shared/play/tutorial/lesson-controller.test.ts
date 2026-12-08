// The lesson's hold on the real match controller (web/src/core/gameController.ts, the [vr-tutorial] hooks): only the
// scripted move is offered and played, the rival answers from the script (never a search), and Undo is closed.
import assert from "node:assert/strict";
import test from "node:test";
import { AiClient } from "../../../web/src/ai/aiClient";
import { GameController, type LessonMoves } from "../../../web/src/core/gameController";
import { ANSWER_FEN, MATE_FEN, START_FEN, lessonAllows, lessonReply, lessonStep, samePosition, type LessonStep } from "./script";

/** What the runtime gives the controller: the step's own move, and its reply once that move has been played. */
function moves(step: () => LessonStep | null, after: () => string | null): LessonMoves {
  return { allows: (from, to) => lessonAllows(step(), from, to), reply: fen => lessonReply(step(), fen, after()) };
}

test("a lesson offers only its move, plays the scripted answer and never searches", async () => {
  const searched: string[] = [];
  const original = AiClient.prototype.bestMove;
  AiClient.prototype.bestMove = async function (fen: string) { searched.push(fen); return null; } as typeof original;
  try {
    let step: LessonStep | null = lessonStep("move");
    let after: string | null = null;
    const controller = new GameController();
    controller.on("move", event => { if (event.color === "w") after = controller.getSnapshot().fen; });
    controller.start({ mode: "ai", difficulty: "easy", playerColor: "w", clockMinutes: null, startingFen: START_FEN, lesson: moves(() => step, () => after) });
    assert.deepEqual(controller.legalTargets("e2").map(target => target.to), ["e4"]);
    assert.deepEqual(controller.legalTargets("g1"), []);
    assert.equal(await controller.tryMove("e2", "e3"), false, "a legal move off the script is refused");
    assert.equal(await controller.tryMove("g1", "f3"), false);
    assert.equal(controller.getSnapshot().sanList.length, 0);
    const answered = new Promise<void>(resolve => { const off = controller.on("settled", event => { if (event.color === "b") { off(); resolve(); } }); });
    assert.equal(await controller.tryMove("e2", "e4"), true);
    await answered;
    assert.ok(samePosition(controller.getSnapshot().fen, ANSWER_FEN), "the rival answered d7-d5");
    assert.equal(controller.getSnapshot().canUndo, false);
    assert.equal(controller.undo(), false);
    // The next step has no reply: after the capture the rival waits, with no "computer unavailable".
    step = lessonStep("capture");
    assert.deepEqual(controller.legalTargets("e4").map(target => target.to), ["d5"]);
    assert.equal(await controller.tryMove("e4", "d5"), true);
    await new Promise(resolve => setTimeout(resolve, 800));
    const snapshot = controller.getSnapshot();
    assert.equal(snapshot.turn, "b");
    assert.equal(snapshot.engineError, null);
    assert.equal(snapshot.paused, false);
    assert.deepEqual(searched, [], "no search ran");
    controller.dispose();
  } finally { AiClient.prototype.bestMove = original; }
});

test("a lesson's mate ends the game as checkmate", async () => {
  const controller = new GameController();
  const step = lessonStep("mate");
  const over = new Promise<{ winner: string | null; reason: string }>(resolve => controller.on("gameover", resolve));
  controller.start({ mode: "ai", difficulty: "easy", playerColor: "w", clockMinutes: null, startingFen: MATE_FEN, lesson: moves(() => step, () => null) });
  assert.equal(await controller.tryMove("d1", "d8"), true);
  assert.deepEqual(await over, { winner: "w", reason: "checkmate" });
  controller.dispose();
});

test("without a lesson the controller is unchanged", () => {
  const controller = new GameController();
  controller.start({ mode: "hotseat", difficulty: "easy", playerColor: "w", clockMinutes: null });
  assert.deepEqual(controller.legalTargets("e2").map(target => target.to).sort(), ["e3", "e4"]);
  controller.dispose();
});
