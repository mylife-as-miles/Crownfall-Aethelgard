import assert from "node:assert/strict";
import test from "node:test";
import { pinchEndPlan, pinchStartPlan, type PinchEndInput } from "./carryPlan";

test("a pinch on the piece in hand lifts it; any other pinch presses its square", () => {
  assert.equal(pinchStartPlan("e2", "e2"), "lift");
  assert.equal(pinchStartPlan("e2", null), "tap");
  assert.equal(pinchStartPlan("d2", "e2"), "tap");
});

const base: PinchEndInput = { start: "e2", lifted: false, drop: "e4", legal: true, moved: true, near: true };

test("set down on a legal square, the move is played there", () => {
  assert.deepEqual(pinchEndPlan(base), { kind: "play", square: "e4" });
  // Even if the hand has drifted up as it opens: the drop was resolved over the board.
  assert.deepEqual(pinchEndPlan({ ...base, near: false }), { kind: "play", square: "e4" });
});

test("let go on a square it cannot go to, it stays in hand and says no", () => {
  assert.deepEqual(pinchEndPlan({ ...base, drop: "e5", legal: false }), { kind: "keep", refused: true });
});

test("brought back to where it started, it stays in hand; a pinch on it that never moved is a click", () => {
  assert.deepEqual(pinchEndPlan({ ...base, drop: "e2", legal: false }), { kind: "keep", refused: false });
  assert.deepEqual(pinchEndPlan({ ...base, drop: "e2", legal: false, lifted: true, moved: false }), { kind: "click", square: "e2" });
  assert.deepEqual(pinchEndPlan({ ...base, drop: "e2", legal: false, lifted: true, moved: true }), { kind: "keep", refused: false });
  // Freshly picked up by this pinch and let go at once: it stays selected (the pick was the press).
  assert.deepEqual(pinchEndPlan({ ...base, drop: "e2", legal: false, lifted: false, moved: false }), { kind: "keep", refused: false });
});

test("opened away from the board, the carry is cancelled", () => {
  assert.deepEqual(pinchEndPlan({ ...base, drop: null, legal: false }), { kind: "cancel" });
  assert.deepEqual(pinchEndPlan({ ...base, drop: "e5", legal: false, near: false }), { kind: "cancel" });
});
