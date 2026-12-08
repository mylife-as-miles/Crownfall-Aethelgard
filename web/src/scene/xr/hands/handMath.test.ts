import assert from "node:assert/strict";
import test from "node:test";
import {
  Latch, NearBand, PINCH_SPAN, PalmFacingGate, arcApex, arcControl, bezier, bezierTangent, damp, facing, palmNormal,
  pinchStrength, resolveDrop, scaleRatio, squareCentre, stickySquare, vec3, type DropTarget,
} from "./handMath";

const TILE = 1.02;
const close = (actual: number, expected: number, epsilon = 1e-6) => assert.ok(Math.abs(actual - expected) <= epsilon, `${actual} != ${expected}`);

test("a pinch is open with the fingers apart, closed with them touching, and rises monotonically between", () => {
  assert.equal(pinchStrength(0.2), 0);
  assert.equal(pinchStrength(PINCH_SPAN.open), 0);
  assert.equal(pinchStrength(PINCH_SPAN.closed), 1);
  assert.equal(pinchStrength(0), 1);
  assert.equal(pinchStrength(Number.NaN), 0);
  let previous = -1;
  for (let d = 0.09; d >= 0; d -= 0.002) {
    const s = pinchStrength(d);
    assert.ok(s >= previous - 1e-12, `not monotonic at ${d}`);
    previous = s;
  }
  // About where the platform's own pinch lands (fingertips ~1.5 cm apart) the ring is nearly closed.
  assert.ok(pinchStrength(0.015) > 0.95);
});

test("a latch switches on at its high level and off only at its low level", () => {
  const latch = new Latch(0.9, 0.7);
  assert.equal(latch.update(0.85), false);
  assert.equal(latch.update(0.9), true);
  assert.equal(latch.update(0.75), true, "holds between the levels");
  assert.equal(latch.update(0.7), false);
  assert.equal(latch.update(0.8), false, "does not come back on below the high level");
  assert.throws(() => new Latch(0.5, 0.5));
});

test("damping approaches its target whatever the frame rate", () => {
  const coarse = damp(0, 1, 10, 0.1);
  let fine = 0;
  for (let i = 0; i < 10; i++) fine = damp(fine, 1, 10, 0.01);
  close(coarse, fine, 1e-9);
  close(damp(0.3, 1, 10, 0), 0.3, 1e-12);
});

// A hand held flat in front of the chest, palm down, fingers pointing ahead (-z): the thumb side is +x for a left
// hand and -x for a right hand.
const wrist = vec3(0, 1, -0.3);
test("the palm normal points out of the palm for either hand", () => {
  const out = vec3();
  palmNormal(wrist, vec3(0.03, 1, -0.38), vec3(-0.03, 1, -0.37), "left", out);
  close(out.y, -1); // palm down
  palmNormal(wrist, vec3(-0.03, 1, -0.38), vec3(0.03, 1, -0.37), "right", out);
  close(out.y, -1);
  // Turned palm up (a left hand rolled over: its index now lies on the -x side).
  palmNormal(wrist, vec3(-0.03, 1, -0.38), vec3(0.03, 1, -0.37), "left", out);
  close(out.y, 1);
  close(Math.hypot(out.x, out.y, out.z), 1);
});

test("a palm turned to the face opens the menu after a dwell, and closes after turning away, without flicker", () => {
  const head = vec3(0, 1.6, 0);
  const centre = vec3(0, 1.2, -0.3);
  const toHead = vec3(0, 0.4, 0.3); const length = Math.hypot(toHead.y, toHead.z); toHead.y /= length; toHead.z /= length;
  close(facing(centre, toHead, head), 1);
  close(facing(centre, vec3(0, -1, 0), head), -0.8);

  const gate = new PalmFacingGate();
  const dt = 1 / 72;
  let frames = 0;
  while (!gate.update(0.9, true, dt)) { frames++; assert.ok(frames < 72, "opens within a second"); }
  assert.ok(frames * dt >= 0.27, "not before the dwell");
  // Wavering between the two levels keeps it open.
  for (let i = 0; i < 200; i++) assert.equal(gate.update(i % 2 ? 0.5 : 0.7, true, dt), true);
  // A brief dip below the close level does not shut it.
  for (let i = 0; i < 6; i++) gate.update(0.2, true, dt);
  assert.equal(gate.update(0.8, true, dt), true);
  // Turned away for longer than the grace, it closes.
  let closed = false;
  for (let i = 0; i < 30 && !closed; i++) closed = !gate.update(0.1, true, dt);
  assert.ok(closed);
  // A glimpse shorter than the dwell never opens it.
  for (let i = 0; i < 10; i++) assert.equal(gate.update(0.95, true, dt), false);
  assert.equal(gate.update(0.3, true, dt), false);
  // Losing the hand (or pinching) shuts it at once.
  for (let i = 0; i < 40; i++) gate.update(0.95, true, dt);
  assert.equal(gate.open, true);
  assert.equal(gate.update(0.95, false, dt), false);
});

test("the square under a hand holds at its borders and lets go past the margin", () => {
  const e4 = squareCentre("e4", TILE, vec3());
  assert.equal(stickySquare(null, e4.x, e4.z, TILE), "e4");
  // Just over the border into e5 (towards -z): still e4.
  const border = e4.z - TILE / 2;
  assert.equal(stickySquare("e4", e4.x, border - 0.1 * TILE, TILE), "e4");
  // Fresh, the same point is e5.
  assert.equal(stickySquare(null, e4.x, border - 0.1 * TILE, TILE), "e5");
  // Past the margin it moves on.
  assert.equal(stickySquare("e4", e4.x, border - 0.25 * TILE, TILE), "e5");
  // Jittering across the border never alternates.
  let current: string | null = "e4";
  for (let i = 0; i < 50; i++) {
    current = stickySquare(current, e4.x, border + (i % 2 ? 0.08 : -0.08) * TILE, TILE);
    assert.equal(current, "e4");
  }
  // Off the board it is null, but the edge square holds within the margin.
  const a1 = squareCentre("a1", TILE, vec3());
  assert.equal(stickySquare(null, a1.x - 0.6 * TILE, a1.z, TILE), null);
  assert.equal(stickySquare("a1", a1.x - 0.6 * TILE, a1.z, TILE), "a1");
  assert.equal(stickySquare("a1", a1.x - 0.8 * TILE, a1.z, TILE), null);
});

test("the near band has hysteresis at both ends", () => {
  const band = new NearBand(-0.4, 3.2, 0.3);
  assert.equal(band.update(4), false);
  assert.equal(band.update(3.1), true);
  assert.equal(band.update(3.4), true, "within the margin above");
  assert.equal(band.update(3.6), false);
  assert.equal(band.update(3.4), false, "must come back inside to re-enter");
  assert.equal(band.update(0), true);
  assert.equal(band.update(-0.65), true);
  assert.equal(band.update(-0.75), false);
});

test("the placement arc leaves the origin, lands on the target and peaks at its apex", () => {
  const from = squareCentre("e2", TILE, vec3(), 0.1), to = squareCentre("e4", TILE, vec3(), 0.1);
  const distance = Math.hypot(to.x - from.x, to.z - from.z);
  const apex = arcApex(distance, TILE);
  const control = arcControl(from, to, apex, vec3());
  const point = vec3();
  bezier(from, control, to, 0, point); close(point.x, from.x); close(point.z, from.z); close(point.y, from.y);
  bezier(from, control, to, 1, point); close(point.x, to.x); close(point.z, to.z);
  bezier(from, control, to, 0.5, point); close(point.y, 0.1 + apex);
  let highest = -Infinity;
  for (let t = 0; t <= 1; t += 0.01) highest = Math.max(highest, bezier(from, control, to, t, point).y);
  close(highest, 0.1 + apex, 1e-3);
  // The tangent at the top is level, and at the ends it climbs out of the origin and descends into the target.
  const tangent = vec3();
  close(bezierTangent(from, control, to, 0.5, tangent).y, 0);
  assert.ok(bezierTangent(from, control, to, 0, tangent).y > 0);
  assert.ok(bezierTangent(from, control, to, 1, tangent).y < 0);
  // A longer jump rises higher, within bounds.
  assert.ok(arcApex(7 * TILE, TILE) > arcApex(TILE, TILE));
  assert.ok(arcApex(0, TILE) >= 0.45 * TILE - 1e-9);
  assert.ok(arcApex(100, TILE) <= 3.2 * TILE + 1e-9);
});

test("a carried figure lands on the legal square under the hand, snaps to a near legal one, or reads as not legal", () => {
  const legal = new Set(["e3", "e4"]);
  const isLegal = (square: string) => legal.has(square);
  const out: DropTarget = { square: null, legal: false, snapped: false };
  const e4 = squareCentre("e4", TILE, vec3());
  resolveDrop("e4", e4.x, e4.z, TILE, isLegal, legal, 0, out);
  assert.deepEqual(out, { square: "e4", legal: true, snapped: false });
  // Over d4 (not legal), without magnetism: d4, not legal.
  const nearBorder = e4.x - 0.55 * TILE;
  resolveDrop("d4", nearBorder, e4.z, TILE, isLegal, legal, 0, out);
  assert.deepEqual(out, { square: "d4", legal: false, snapped: false });
  // With magnetism the near legal square is taken.
  resolveDrop("d4", nearBorder, e4.z, TILE, isLegal, legal, 0.7, out);
  assert.deepEqual(out, { square: "e4", legal: true, snapped: true });
  // Too far for the magnet: not legal.
  resolveDrop("c4", e4.x - 2 * TILE, e4.z, TILE, isLegal, legal, 0.7, out);
  assert.deepEqual(out, { square: "c4", legal: false, snapped: false });
  // Off the board.
  resolveDrop(null, 9, 9, TILE, isLegal, legal, 0, out);
  assert.deepEqual(out, { square: null, legal: false, snapped: false });
});

test("the held world's scale reads as a ratio: god's-eye 1 : 9, life-size 1 : 1", () => {
  assert.equal(scaleRatio(9), "1 : 9");
  assert.equal(scaleRatio(5.43), "1 : 5.4");
  assert.equal(scaleRatio(1), "1 : 1");
  assert.equal(scaleRatio(12.6), "1 : 13");
  assert.equal(scaleRatio(9.96), "1 : 10");
  assert.equal(scaleRatio(Number.NaN), "1 : 1");
});
