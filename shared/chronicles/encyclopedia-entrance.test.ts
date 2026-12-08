// The entrance to the Chronicles Library: one sequence for both platforms, on one clock.
import assert from "node:assert/strict";
import test from "node:test";
import {
  ARRIVE_STOP, doorSwing, ENTRANCE_PHASES, ENTRANCE_TIMING, entranceAt, entranceLength, entranceStyle, entranceTiming, EXIT_TIMING, HALL_WALK, hallLength, LATCH_HOLD,
  lampsLit, SHORT_CUT, swingStart,
} from "./encyclopedia/entrance";

test("the full walk in runs doors, open, hall, arrive, and ends", () => {
  const seen = new Set<string>();
  for (let t = 0; t <= entranceLength("full"); t += 50) seen.add(entranceAt("full", t).phase);
  assert.deepEqual([...seen], [...ENTRANCE_PHASES]);
  assert.equal(entranceAt("full", entranceLength("full")).done, true);
  assert.equal(entranceAt("full", 0).phase, "doors");
  assert.ok(entranceLength("full") <= 4500, "the walk in stays short enough to be welcome");
  assert.ok(entranceLength("full", { hall: HALL_WALK.max, arrive: 1400 }) <= 10000, "even to the farthest section, timed by its distance");
  assert.ok(entranceLength("short") <= 2000, "later openings are quicker");
});

test("a headset never travels through the hall, and reduced motion only fades", () => {
  assert.equal(ENTRANCE_TIMING.gentle.hall, 0);
  for (let t = 0; t < entranceLength("gentle"); t += 25) assert.notEqual(entranceAt("gentle", t).phase, "hall");
  assert.deepEqual(ENTRANCE_PHASES.filter((phase) => ENTRANCE_TIMING.still[phase] > 0), ["arrive"]);
  assert.ok(EXIT_TIMING.still < EXIT_TIMING.full);
});

test("the style follows motion, the headset and whether the library was entered before", () => {
  assert.equal(entranceStyle({ reducedMotion: true, headset: true, enteredBefore: false }), "still");
  assert.equal(entranceStyle({ reducedMotion: false, headset: true, enteredBefore: false }), "gentle");
  assert.equal(entranceStyle({ reducedMotion: false, headset: false, enteredBefore: false }), "full");
  assert.equal(entranceStyle({ reducedMotion: false, headset: false, enteredBefore: true }), "short");
});

test("the doors gather way from rest and come to rest again, after the latch's hold", () => {
  assert.equal(doorSwing(0), 0); assert.equal(doorSwing(1), 1); assert.ok(Math.abs(doorSwing(0.5) - 0.5) < 1e-12);
  assert.equal(doorSwing(-1), 0); assert.equal(doorSwing(2), 1);
  // No jolt at either end: the first and last hundredth move the leaf almost nothing, the middle the most.
  assert.ok(doorSwing(0.01) < 1e-4 && 1 - doorSwing(0.99) < 1e-4);
  const speed = (p: number) => (doorSwing(p + 1e-4) - doorSwing(p)) / 1e-4;
  assert.ok(speed(0.5) > speed(0.3) && speed(0.5) > speed(0.7) && speed(0.5) <= 1.875 + 1e-3);
  for (let p = 0; p < 1; p += 0.05) assert.ok(doorSwing(p + 0.05) >= doorSwing(p));
  // The walked styles hold 90 ms after the latch lifts; the headset keeps its own start (the Quest room's).
  for (const style of ["full", "short"] as const) assert.ok(Math.abs(swingStart(style) * ENTRANCE_TIMING[style].open - LATCH_HOLD) < 1e-9, style);
  assert.ok(Math.abs(swingStart("full", { open: 1800 }) * 1800 - LATCH_HOLD) < 1e-9, "the hold is in milliseconds, whatever the open phase's length");
  assert.equal(swingStart("gentle"), 0.06);
  assert.equal(swingStart("still"), 0.06);
});

test("a run may give its own phase lengths; without them every caller plays the style's", () => {
  for (const style of ["full", "short", "gentle", "still"] as const) {
    assert.equal(entranceTiming(style), ENTRANCE_TIMING[style], "no run: the style's own timing, the same object");
    assert.equal(entranceLength(style, {}), entranceLength(style));
    for (let t = 0; t <= entranceLength(style); t += 50) assert.deepEqual(entranceAt(style, t, undefined), entranceAt(style, t));
  }
  const run = { hall: 3400, arrive: 1400 };
  assert.deepEqual(entranceTiming("full", run), { ...ENTRANCE_TIMING.full, ...run });
  assert.equal(entranceLength("full", run), ENTRANCE_TIMING.full.doors + ENTRANCE_TIMING.full.open + 3400 + 1400);
  const start = ENTRANCE_TIMING.full.doors + ENTRANCE_TIMING.full.open;
  assert.deepEqual(entranceAt("full", start + 1700, run), { phase: "hall", progress: 0.5, overall: (start + 1700) / entranceLength("full", run), done: false });
  assert.equal(entranceAt("full", start + 3400 + 700, run).phase, "arrive");
  assert.equal(entranceAt("full", entranceLength("full", run), run).done, true);
  assert.equal(entranceTiming("full", { hall: Number.NaN }).hall, ENTRANCE_TIMING.full.hall, "a length that is not a number is ignored");
  assert.equal(entranceTiming("full", { hall: -5 }).hall, 0);
  // The short style's hall cut to a flare: the phases still run in order, the hall for SHORT_CUT.
  const cut = { hall: SHORT_CUT };
  const phases = new Set<string>();
  for (let t = 0; t <= entranceLength("short", cut); t += 10) phases.add(entranceAt("short", t, cut).phase);
  assert.deepEqual([...phases], [...ENTRANCE_PHASES]);
  assert.ok(entranceLength("short", cut) <= 2000);
  assert.ok(ARRIVE_STOP > 0.5 && ARRIVE_STOP < 1);
});

test("the hall's walk is timed by its distance at a walking speed, within bounds", () => {
  assert.equal(HALL_WALK.speed, 4);
  assert.equal(hallLength(0), HALL_WALK.min);
  assert.equal(hallLength(10), 2500);
  assert.equal(hallLength(1000), HALL_WALK.max);
  for (let d = 0; d < 40; d += 0.5) {
    assert.ok(hallLength(d + 0.5) >= hallLength(d), "never shorter for a longer walk");
    // Within its bounds the walk is never quicker than the speed.
    if (hallLength(d) < HALL_WALK.max) assert.ok(d / (hallLength(d) / 1000) <= HALL_WALK.speed + 1e-9);
  }
});

test("the lamps light in order", () => {
  assert.equal(lampsLit(8, 0), 0); assert.equal(lampsLit(8, 1), 8);
  for (let p = 0; p < 1; p += 0.1) assert.ok(lampsLit(8, p + 0.1) >= lampsLit(8, p));
});
