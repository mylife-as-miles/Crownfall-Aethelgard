/** The figures' jiggle (web/src/scene/jiggle/jiggleMethod.ts): the squish's spring, the cloth chain and the fixed step. */
import assert from "node:assert/strict";
import test from "node:test";
import {
  ClothSolver, JIGGLE_MAX_STEPS, JIGGLE_STEP, JiggleClock, JiggleSquish, collide, findClothChains, isBodyBone, type NamedNode, type V3,
} from "../../web/src/scene/jiggle/jiggleMethod";

test("a kick compresses about as far as asked, rebounds once past rest and is still within half a second", () => {
  const squish = new JiggleSquish();
  squish.kick(.4);
  const values: number[] = [];
  for (let t = 0; t < .5; t += JIGGLE_STEP) { squish.step(); values.push(squish.sample(1)); }
  const peak = Math.max(...values), dip = Math.min(...values);
  assert.ok(peak > .34 && peak < .48, `peak ${peak}`);
  assert.ok(dip < -.02 && dip > -.2, `one rebound past rest, small: ${dip}`);
  assert.ok(Math.abs(values[values.length - 1]) < .01, "still by half a second");
  // the peak comes quickly: a carved figure's knees, not a jelly
  assert.ok(values.indexOf(peak) * JIGGLE_STEP < .07);
});

test("the squish is the same at any frame rate (fixed step, drawn interpolated)", () => {
  const run = (fps: number) => {
    const clock = new JiggleClock(), squish = new JiggleSquish(), out: [number, number][] = [];
    squish.kick(.4);
    for (let time = 0; time < .4;) {
      clock.advance(1 / fps); time += 1 / fps;
      for (let i = 0; i < clock.steps; i++) squish.step();
      out.push([time, squish.sample(clock.alpha)]);
    }
    return out;
  };
  const slow = run(30), fast = run(144);
  for (const [time, value] of slow) {
    const near = fast.reduce((best, item) => Math.abs(item[0] - time) < Math.abs(best[0] - time) ? item : best);
    assert.ok(Math.abs(value - near[1]) < .05, `${time}: ${value} at 30 fps against ${near[1]} at 144`);
  }
});

test("a long frame is let go rather than caught up", () => {
  const clock = new JiggleClock();
  clock.advance(5);
  assert.equal(clock.steps, JIGGLE_MAX_STEPS);
  assert.equal(clock.alpha, 0);
  clock.advance(JIGGLE_STEP * 2.5);
  assert.equal(clock.steps, 2);
  assert.ok(Math.abs(clock.alpha - .5) < 1e-9);
});

function node(name: string, parent: NamedNode | null = null): NamedNode {
  const made: NamedNode = { name, parent, children: [] };
  parent?.children.push(made);
  return made;
}

test("the figures' rigs have no cloth bones, and a cape is found as one chain", () => {
  const names = ["Hips", "Spine", "Spine01", "Spine02", "neck", "Head", "head_end", "headfront", "LeftShoulder", "LeftArm", "LeftForeArm", "LeftHand",
    "RightShoulder", "RightArm", "RightForeArm", "RightHand", "LeftUpLeg", "LeftLeg", "LeftFoot", "LeftToeBase", "RightUpLeg", "RightLeg", "RightFoot", "RightToeBase"];
  assert.ok(names.every(isBodyBone));
  assert.deepEqual(findClothChains(names.map(name => node(name))), []);
  const spine = node("Spine02"), first = node("Cape_1", spine), second = node("Cape_2", first), third = node("Cape_3", second);
  const plume = node("mixamorig:Plume", spine);
  const chains = findClothChains([spine, first, second, third, plume]);
  assert.deepEqual(chains.map(chain => chain.map(bone => bone.name)), [["Cape_1", "Cape_2", "Cape_3"], ["mixamorig:Plume"]]);
});

test("a point is pushed out of a capsule and up off the board", () => {
  const p = { x: .02, y: .5, z: 0 };
  collide(p, [{ a: { x: 0, y: 0, z: 0 }, b: { x: 0, y: 1, z: 0 }, radius: .1 }], .01, 0);
  assert.ok(Math.abs(Math.hypot(p.x, p.z) - .11) < 1e-9 && Math.abs(p.y - .5) < 1e-9);
  const low = { x: 1, y: -.2, z: 0 };
  collide(low, [], .02, 0);
  assert.equal(low.y, .02);
});

/** A cape hung from a point at `z`: three points 0.15 apart straight down. */
const capeAt = (z: number): V3[] => [0, 1, 2, 3].map(i => ({ x: 0, y: 1 - .15 * i, z }));

test("a cloth chain trails a move, keeps its length and settles back on the pose", () => {
  const solver = new ClothSolver(4), tip: V3 = { x: 0, y: 0, z: 0 };
  let z = 0, lag = 0;
  solver.prime(capeAt(0));
  // the body moves forward fast for a fifth of a second: the cape's end lags behind it
  for (let i = 0; i < 24; i++) { z += .01; solver.step(capeAt(z), [], -10, 1); lag = Math.max(lag, z - solver.drawn(3, 1, tip).z); }
  assert.ok(lag > .01, `the end trails: ${lag}`);
  for (let i = 1; i < 4; i++) {
    const a = solver.points[i - 1], b = solver.points[i], length = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    assert.ok(Math.abs(length - .15) < .01, `links keep their length: ${length}`);
  }
  // the body stops: within two seconds the cape hangs where the pose puts it again
  for (let i = 0; i < 240; i++) solver.step(capeAt(z), [], -10, 1);
  const end = solver.drawn(3, 1, tip);
  assert.ok(Math.hypot(end.x, end.y - .55, end.z - z) < .02, `settled: ${JSON.stringify(end)}`);
});

test("a cloth chain is kept off the body and off the board", () => {
  const solver = new ClothSolver(4), trunk = { a: { x: 0, y: .5, z: -.02 }, b: { x: 0, y: 1, z: -.02 }, radius: .04 };
  // a pose that would put the cape through the trunk and its end under the board
  const pose: V3[] = [{ x: 0, y: 1, z: -.08 }, { x: 0, y: .8, z: -.02 }, { x: 0, y: .3, z: -.02 }, { x: 0, y: -.1, z: -.02 }];
  for (let i = 0; i < 120; i++) solver.step(pose, [trunk], 0, 1);
  for (const p of solver.points.slice(1)) {
    const y = Math.max(.5, Math.min(1, p.y)), distance = Math.hypot(p.x, p.y - y, p.z + .02);
    assert.ok(distance >= .04 + .025 - 1e-6, `outside the trunk: ${distance}`);
    assert.ok(p.y >= .025 - 1e-9, `above the board: ${p.y}`);
  }
});
