import assert from "node:assert/strict";
import test from "node:test";
import { agreedWidth, colocatedPose, seatAdvice, seatYaw } from "./colocated";

const near = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 1e-9;

test("each player's own side faces them: White's near side toward White, the board turned half round for Black", () => {
  const table = { x: 0, z: -1 };
  // White stands south of the table (+z), Black north of it (-z).
  const white = seatYaw(table, { x: 0, z: 0 }, "w");
  const black = seatYaw(table, { x: 0, z: -2 }, "b");
  assert.ok(near(white, 0), "White's side faces +z, toward White");
  assert.ok(near(black, 0), "Black, across the table, gets the same board orientation in the room: one real board");
  // From the same spot, Black's seat turns the board half round.
  assert.ok(near(seatYaw(table, { x: 0, z: 0 }, "b"), Math.PI));
  assert.ok(near(seatYaw(table, table, "w", 1.25), 1.25), "standing on the centre keeps the placement's own yaw");
});

test("both boards take the host's width once it is shared, within the tabletop range", () => {
  assert.equal(agreedWidth(0.9, null), 0.9);
  assert.equal(agreedWidth(0.9, 0.6), 0.6);
  assert.equal(agreedWidth(0.9, 3), 1.4);
  assert.equal(agreedWidth(Number.NaN, null), 0.8);
  const pose = colocatedPose({ x: 0.1, y: 0.74, z: -0.9, yaw: 2, width: 0.9 }, { x: 0.1, z: 0.2 }, "b", 0.7);
  assert.deepEqual({ x: pose.x, y: pose.y, z: pose.z, width: pose.width }, { x: 0.1, y: 0.74, z: -0.9, width: 0.7 });
  assert.ok(near(pose.yaw, Math.PI));
  assert.match(seatAdvice("b"), /Second move/);
});
