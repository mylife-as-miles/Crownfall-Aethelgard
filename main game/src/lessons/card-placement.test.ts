import assert from "node:assert/strict";
import test from "node:test";
import { arrowBetween, overlap, placeCard, type Box } from "./card/placement";

const host = { width: 1280, height: 720 };
const side = { width: 400, height: 300 };

test("the card never covers the target when any place can avoid it", () => {
  for (const target of [
    { x: 1100, y: 600, width: 160, height: 100 }, { x: 20, y: 600, width: 200, height: 100 },
    { x: 540, y: 300, width: 200, height: 120 }, { x: 1000, y: 80, width: 260, height: 400 }, { x: 0, y: 380, width: 1280, height: 60 },
  ]) {
    const placed = placeCard({ host, side, wide: null, target, controls: [] });
    assert.equal(overlap(placed.box, target), 0, JSON.stringify(target));
  }
});

test("with the target clear, the card keeps off the other controls", () => {
  const controls: Box[] = [{ x: 860, y: 400, width: 400, height: 300 }];
  const placed = placeCard({ host, side, wide: null, target: { x: 100, y: 60, width: 80, height: 40 }, controls });
  assert.equal(overlap(placed.box, controls[0]!), 0);
});

test("the wide panel is chosen only when it is clearly quieter and clear of the target", () => {
  const wide = { width: 760, height: 260 };
  // Controls down both sides, across the top and one at the bottom centre: only the middle band is free.
  const controls: Box[] = [{ x: 0, y: 0, width: 1280, height: 70 }, { x: 0, y: 70, width: 250, height: 650 }, { x: 1030, y: 70, width: 250, height: 650 }, { x: 600, y: 650, width: 80, height: 60 }];
  const target = { x: 20, y: 300, width: 200, height: 60 };
  const chosen = placeCard({ host, side, wide, target, controls });
  assert.equal(chosen.shape, "wide");
  assert.equal(overlap(chosen.box, target), 0);
  // No picture (no wide size): always the side card.
  assert.equal(placeCard({ host, side, wide: null, target, controls }).shape, "side");
  // A target in the middle: never the wide panel over it.
  const middle = placeCard({ host, side, wide, target: { x: 600, y: 300, width: 80, height: 80 }, controls });
  assert.ok(middle.shape === "side" || overlap(middle.box, { x: 600, y: 300, width: 80, height: 80 }) === 0);
});

test("the arrow points from the card toward the target and stops short of it", () => {
  const card = { x: 860, y: 400, width: 400, height: 300 };
  const target = { x: 100, y: 60, width: 120, height: 50 };
  const arrow = arrowBetween(card, target)!;
  assert.ok(arrow, "an arrow across a wide gap");
  assert.ok(arrow.angle < -90 && arrow.angle > -180, `heads up and left, ${arrow.angle}`);
  assert.ok(arrow.length <= 150 && arrow.length >= 40);
  // The tip is outside the target, and nearer the target than the card's edge.
  assert.ok(!(arrow.x > target.x && arrow.x < target.x + target.width && arrow.y > target.y && arrow.y < target.y + target.height));
  const right = arrowBetween({ x: 20, y: 300, width: 300, height: 200 }, { x: 900, y: 360, width: 100, height: 60 })!;
  assert.ok(Math.abs(right.angle) < 10, `heads right, ${right.angle}`);
});

test("no arrow when the card touches the target or the gap is too small to read", () => {
  assert.equal(arrowBetween({ x: 0, y: 0, width: 100, height: 100 }, { x: 50, y: 50, width: 100, height: 100 }), null);
  assert.equal(arrowBetween({ x: 0, y: 0, width: 100, height: 100 }, { x: 120, y: 0, width: 100, height: 100 }), null);
});
