import assert from "node:assert/strict";
import test from "node:test";
import { HAND_BONES, HAND_POSES, INDEX_TIP, JOINT_COUNT, THUMB_TIP, blendPose, handJoints, jointRadius, mirrorJoints, pinchPoint } from "./ghostPoses";
import { DEMO_REST, demoLength, emptyHandFrame, sampleDemo, type DemoStage } from "./demoTracks";

const distance = (joints: Float32Array, a: number, b: number) => Math.hypot(joints[a * 3]! - joints[b * 3]!, joints[a * 3 + 1]! - joints[b * 3 + 1]!, joints[a * 3 + 2]! - joints[b * 3 + 2]!);

test("the ghost hand has the 25 WebXR joints, an adult's size, and bones between real joints", () => {
  assert.equal(JOINT_COUNT, 25);
  const open = handJoints(HAND_POSES.open);
  assert.equal(open.length, 75);
  for (const value of open) assert.ok(Number.isFinite(value));
  // Wrist to middle fingertip about 18 cm; every joint drawn smaller than 2 cm.
  const reach = distance(open, 0, 14);
  assert.ok(reach > 0.16 && reach < 0.21, `hand length ${reach}`);
  for (let i = 0; i < JOINT_COUNT; i++) assert.ok(jointRadius(i) > 0.005 && jointRadius(i) < 0.02);
  for (const [a, b] of HAND_BONES) assert.ok(a >= 0 && b < JOINT_COUNT && a !== b);
  // Fingers point forward (-z), palm down: the open fingertips lie ahead of the wrist.
  for (const tip of [9, 14, 19, 24]) assert.ok(open[tip * 3 + 2]! < -0.13);
});

test("a pinch closes the thumb on the index tip; an open hand keeps them apart", () => {
  const open = handJoints(HAND_POSES.open), pinch = handJoints(HAND_POSES.pinch);
  assert.ok(distance(open, THUMB_TIP, INDEX_TIP) > 0.05, `open gap ${distance(open, THUMB_TIP, INDEX_TIP)}`);
  assert.ok(distance(pinch, THUMB_TIP, INDEX_TIP) < 0.012, `pinch gap ${distance(pinch, THUMB_TIP, INDEX_TIP)}`);
  // Curling keeps each phalanx its length.
  const grab = handJoints(HAND_POSES.grab);
  for (const [a, b] of [[6, 7], [11, 12], [12, 13], [16, 17], [21, 22]]) assert.ok(Math.abs(distance(open, a!, b!) - distance(grab, a!, b!)) < 1e-6);
  // A grab curls the fingertips back under the palm.
  assert.ok(grab[14 * 3 + 2]! > open[14 * 3 + 2]! + 0.04);
  const middle = pinchPoint(pinch);
  assert.ok(Math.hypot(middle[0] - pinch[INDEX_TIP * 3]!, middle[1] - pinch[INDEX_TIP * 3 + 1]!, middle[2] - pinch[INDEX_TIP * 3 + 2]!) < 0.008);
});

test("poses blend, and a left hand is the mirror", () => {
  const half = blendPose(HAND_POSES.open, HAND_POSES.pinch, 0.5);
  assert.ok(Math.abs(half.pinch - 0.5) < 1e-9);
  assert.equal(blendPose(HAND_POSES.open, HAND_POSES.pinch, 2).pinch, 1);
  const right = handJoints(HAND_POSES.relaxed), left = mirrorJoints(handJoints(HAND_POSES.relaxed));
  for (let i = 0; i < JOINT_COUNT; i++) { assert.equal(left[i * 3], -right[i * 3]!); assert.equal(left[i * 3 + 1], right[i * 3 + 1]); }
  assert.ok(right[THUMB_TIP * 3]! < 0, "a right hand's thumb is on its left");
});

const stage: DemoStage = { head: [0, 1.3, 0], boardCentre: [0, 0.82, -0.8], from: [0.05, 0.82, -0.55], to: [0.05, 0.82, -0.65], figure: 0.12 };

test("the pinch-and-carry demonstration takes the figure from its square to the next", () => {
  const frame = { right: emptyHandFrame(), left: emptyHandFrame() };
  sampleDemo("pinch-carry", stage, 1.05, frame);
  assert.ok(frame.right.visible);
  assert.ok(frame.right.pose.pinch > 0.95, "pinched at the figure");
  assert.ok(Math.abs(frame.right.at[2] - stage.from![2]) < 0.01 && Math.abs(frame.right.at[1] - (0.82 + 0.12)) < 0.01);
  sampleDemo("pinch-carry", stage, 3.15, frame);
  assert.ok(Math.abs(frame.right.at[2] - stage.to![2]) < 0.01, "set down on the glowing square");
  sampleDemo("pinch-carry", stage, 3.5, frame);
  assert.ok(frame.right.pose.pinch < 0.05, "and let go");
  assert.equal(frame.left.visible, false, "one hand");
  // Fingers point from the viewer toward the board.
  assert.ok(Math.abs(frame.right.yaw) < 1e-9);
  // It loops, resting unseen between showings.
  const length = demoLength("pinch-carry", stage);
  sampleDemo("pinch-carry", stage, length + DEMO_REST / 2, frame);
  assert.equal(frame.right.visible, false);
  sampleDemo("pinch-carry", stage, length + DEMO_REST + 1.05, frame);
  assert.ok(frame.right.visible && frame.right.pose.pinch > 0.95);
});

test("the two-hand demonstrations spread apart and turn; the palm turns up toward the face", () => {
  const frame = { right: emptyHandFrame(), left: emptyHandFrame() };
  const gap = () => Math.hypot(frame.right.at[0] - frame.left.at[0], frame.right.at[2] - frame.left.at[2]);
  sampleDemo("spread", stage, 0.95, frame); const before = gap();
  sampleDemo("spread", stage, 2.3, frame);
  assert.ok(frame.right.visible && frame.left.visible);
  assert.ok(gap() > before * 3, "hands drawn apart");
  sampleDemo("twist", stage, 0.95, frame); const startAngle = Math.atan2(frame.right.at[2] - frame.left.at[2], frame.right.at[0] - frame.left.at[0]);
  sampleDemo("twist", stage, 2.5, frame); const endAngle = Math.atan2(frame.right.at[2] - frame.left.at[2], frame.right.at[0] - frame.left.at[0]);
  assert.ok(Math.abs(endAngle - startAngle) > 0.6, "turned like a wheel");
  sampleDemo("palm-turn", stage, 0.2, frame); assert.ok(frame.left.turn < 0.1);
  sampleDemo("palm-turn", stage, 2.0, frame); assert.ok(frame.left.turn > 2.5 && !frame.right.visible);
  sampleDemo("grab-drag", stage, 2.2, frame); assert.ok(frame.right.at[2] > stage.boardCentre[2] + 0.15, "drawn toward the viewer");
  sampleDemo("none", stage, 1, frame); assert.ok(!frame.right.visible && !frame.left.visible);
});
