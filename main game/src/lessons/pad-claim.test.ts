import assert from "node:assert/strict";
import test from "node:test";
import { PAD_BUTTON, clearPadClaims, lessonPadClaimed, resetPadClaims, setPadClaims, withoutLessonClaims } from "./card/pad-claim";

const pad = (pressed: number[]): Gamepad => ({
  id: "test pad", index: 0, connected: true, mapping: "standard", timestamp: 1, axes: [0, 0, 0, 0],
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i), touched: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })),
}) as unknown as Gamepad;

test("an unclaimed pad passes through unchanged", () => {
  resetPadClaims();
  const p = pad([0, 1]);
  assert.equal(withoutLessonClaims(p), p);
  assert.equal(withoutLessonClaims(null), null);
});

test("a claimed button reads as released to the screens, the others as they are", () => {
  resetPadClaims();
  setPadClaims("card", [PAD_BUTTON.B, PAD_BUTTON.Y]);
  assert.ok(lessonPadClaimed(PAD_BUTTON.B) && !lessonPadClaimed(PAD_BUTTON.A));
  const seen = withoutLessonClaims(pad([0, 1, 3]));
  assert.deepEqual(seen.buttons.slice(0, 4).map(b => b.pressed), [true, false, false, false]);
  assert.equal(seen.id, "test pad");
  assert.equal(seen.axes.length, 4);
});

test("a button pressed while claimed stays hidden until let go, even once the claim ends", () => {
  resetPadClaims();
  setPadClaims("card", [PAD_BUTTON.A]);
  assert.equal(withoutLessonClaims(pad([0])).buttons[0]!.pressed, false);
  clearPadClaims("card");
  assert.equal(withoutLessonClaims(pad([0])).buttons[0]!.pressed, false, "still held from the card's press");
  withoutLessonClaims(pad([]));
  assert.equal(withoutLessonClaims(pad([0])).buttons[0]!.pressed, true, "a fresh press reaches the screen");
});

test("claims from several owners add up; an empty list releases one owner", () => {
  resetPadClaims();
  setPadClaims("card", [PAD_BUTTON.X]);
  setPadClaims("first-lesson", [PAD_BUTTON.Y]);
  assert.ok(lessonPadClaimed(PAD_BUTTON.X) && lessonPadClaimed(PAD_BUTTON.Y));
  setPadClaims("card", []);
  assert.ok(!lessonPadClaimed(PAD_BUTTON.X) && lessonPadClaimed(PAD_BUTTON.Y));
});
