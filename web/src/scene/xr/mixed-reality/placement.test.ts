import assert from "node:assert/strict";
import test from "node:test";
import {
  boardFromRig, clampBoardWidth, dragBoard, facingYaw, fallbackPlacement, fallbackTableHeight, fitWidthToSurface,
  isHorizontalSurface, offsetFromAnchor, pointInPolygon, polygonExtent, poseFromAnchor, rayToHorizontalPlane, rigForBoard,
  samePose, stickResize, stickSlide, TABLE_BOARD, twoHandBoard, wrapAngle, type BoardFrame, type BoardPose, type RigTransform,
} from "./placement";

const FRAME: BoardFrame = { footprint: 9.84, top: 0, thickness: 0.77 };
const close = (actual: number, expected: number, message?: string, epsilon = 1e-9) =>
  assert.ok(Math.abs(actual - expected) < epsilon, `${message ?? ""} expected ${expected}, got ${actual}`);

/** The rig's map from a room point to the world (SceneEngine.placeXRRig's inverse view of the same transform). */
function toWorld(rig: RigTransform, p: { x: number; y: number; z: number }) {
  const x = p.x * rig.scale, y = p.y * rig.scale, z = p.z * rig.scale;
  const c = Math.cos(rig.yaw), s = Math.sin(rig.yaw);
  return { x: rig.x + x * c + z * s, y: rig.y + y, z: rig.z - x * s + z * c };
}

test("placing maps the table point to the board's centre, its base on the surface and its near side to the player", () => {
  const pose: BoardPose = { x: 0.4, y: 0.74, z: -0.9, yaw: 0.6, width: 0.8 };
  const rig = rigForBoard(pose, FRAME);
  close(rig.scale, 9.84 / 0.8, "scale = footprint / width");
  // The board's centre-top (world origin) sits the board's real thickness above the table point.
  const thickness = FRAME.thickness / rig.scale;
  const top = toWorld(rig, { x: pose.x, y: pose.y + thickness, z: pose.z });
  close(top.x, 0, "x"); close(top.y, FRAME.top, "y"); close(top.z, 0, "z");
  // The base (world y = -thickness) lands exactly on the real surface.
  const base = toWorld(rig, { x: pose.x, y: pose.y, z: pose.z });
  close(base.y, FRAME.top - FRAME.thickness, "base on the table");
  // The near side (White, world +z) points along pose.yaw in the room.
  const near = toWorld(rig, { x: pose.x + Math.sin(pose.yaw) * 0.1, y: pose.y + thickness, z: pose.z + Math.cos(pose.yaw) * 0.1 });
  close(near.x, 0, "near side x"); assert.ok(near.z > 0, "near side is White's (+z)");
  close(Math.hypot(near.x, near.z), 0.1 * rig.scale, "1 m in the room is scale world units", 1e-9);
});

test("reading the pose back from the rig gives the same pose (round trip, any turn)", () => {
  for (const yaw of [-3, -1.2, 0, 0.5, 2.9, Math.PI]) for (const width of [0.4, 0.8, 1.4]) {
    const pose: BoardPose = { x: -1.3, y: 0.71, z: 2.2, yaw: wrapAngle(yaw), width };
    const back = boardFromRig(rigForBoard(pose, FRAME), FRAME);
    assert.ok(samePose(pose, back), `${JSON.stringify(pose)} -> ${JSON.stringify(back)}`);
  }
});

test("the HUD's flip (the rig turned half round about the board's centre) reads as the board turned on the spot", () => {
  const pose: BoardPose = { x: 0.2, y: 0.8, z: -0.7, yaw: 0.3, width: 0.9 };
  const rig = rigForBoard(pose, FRAME);
  // flipCamera: every world point turns PI about the board centre (the origin), and the rig's yaw gains PI.
  const flipped: RigTransform = { ...rig, x: -rig.x, z: -rig.z, yaw: rig.yaw + Math.PI };
  const after = boardFromRig(flipped, FRAME);
  close(after.x, pose.x, "same place x", 1e-9); close(after.z, pose.z, "same place z", 1e-9); close(after.y, pose.y, "same height", 1e-9);
  close(Math.abs(wrapAngle(after.yaw - pose.yaw)), Math.PI, "half a turn", 1e-9);
});

test("the board is clamped to the tabletop range (0.4 to 1.4 m across)", () => {
  assert.equal(clampBoardWidth(0.1), TABLE_BOARD.min);
  assert.equal(clampBoardWidth(5), TABLE_BOARD.max);
  assert.equal(clampBoardWidth(0.9), 0.9);
  assert.equal(clampBoardWidth(Number.NaN), TABLE_BOARD.initial);
  // A rig asked for a too-small board is made at the smallest.
  close(rigForBoard({ x: 0, y: 0.7, z: -0.6, yaw: 0, width: 0.05 }, FRAME).scale, FRAME.footprint / TABLE_BOARD.min);
});

test("the board faces the player: White toward them, Black when they play from Black's side", () => {
  const centre = { x: 0, y: 0.75, z: -0.8 }, head = { x: 0, y: 1.6, z: 0 };
  close(facingYaw(centre, head), 0, "player straight behind +z");
  close(facingYaw(centre, head, true), Math.PI, "flipped");
  close(facingYaw({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }), -Math.PI / 2, "player to the -x side");
  close(facingYaw(head, head, false, 0.25), 0.25, "on top of each other: the fallback");
});

test("only horizontal surfaces take the board", () => {
  assert.ok(isHorizontalSurface(1));
  assert.ok(isHorizontalSurface(Math.cos(10 * Math.PI / 180)));
  assert.ok(!isHorizontalSurface(Math.cos(30 * Math.PI / 180)), "a sloped surface");
  assert.ok(!isHorizontalSurface(0), "a wall");
  assert.ok(!isHorizontalSurface(-1), "a ceiling");
});

test("without hit-test, the board stands in front at table height", () => {
  close(fallbackTableHeight(1.65), 0.75, "standing");
  close(fallbackTableHeight(1.2), 0.75, "seated, tall chair");
  close(fallbackTableHeight(1.0), 0.55, "seated low");
  close(fallbackTableHeight(0.5), 0.4, "never below 0.4 m");
  close(fallbackTableHeight(Number.NaN), 0.75);
  const head = { x: 0.5, y: 1.6, z: 1 };
  const ahead = fallbackPlacement(head, { x: 0, y: -0.3, z: -1 }, 0.75);
  close(ahead.x, 0.5); close(ahead.y, 0.75); close(ahead.z, 1 - 0.6, "0.6 m ahead, horizontally");
  const looking = fallbackPlacement(head, { x: 0, y: 0, z: -1 }, 0.75, { origin: { x: 0.5, y: 1.2, z: 1 }, direction: { x: 0, y: -0.45, z: -1 } });
  close(looking.y, 0.75); assert.ok(looking.z < 0.5 && looking.z > -1.5, `the ray's meeting with the virtual table: ${looking.z}`);
  const up = fallbackPlacement(head, { x: 1, y: 0, z: 0 }, 0.75, { origin: head, direction: { x: 0, y: 1, z: 0 } });
  close(up.x, 1.1, "a ray at the ceiling: straight ahead instead"); close(up.z, 1);
  const feet = fallbackPlacement(head, { x: 0, y: 0, z: -1 }, 0.75, { origin: { x: 0.5, y: 0.9, z: 1 }, direction: { x: 0, y: -1, z: -0.05 } });
  close(feet.z, 0.4, "never under the player's own feet");
});

test("rays meet horizontal planes only in front and within reach", () => {
  const hit = rayToHorizontalPlane({ x: 0, y: 1.5, z: 0 }, { x: 0, y: -1, z: -1 }, 0.5)!;
  close(hit.x, 0); close(hit.y, 0.5); close(hit.z, -1);
  assert.equal(rayToHorizontalPlane({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 1, z: -1 }, 0.5), null, "pointing up");
  assert.equal(rayToHorizontalPlane({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 0, z: -1 }, 0.5), null, "parallel");
  assert.equal(rayToHorizontalPlane({ x: 0, y: 1.5, z: 0 }, { x: 0, y: -0.01, z: -1 }, 0.5), null, "beyond reach");
});

test("plane polygons give the table's bounds and the board's first width fits them", () => {
  const table = [{ x: -0.6, z: -0.4 }, { x: 0.6, z: -0.4 }, { x: 0.6, z: 0.4 }, { x: -0.6, z: 0.4 }];
  assert.ok(pointInPolygon(0, 0, table)); assert.ok(pointInPolygon(0.55, 0.35, table));
  assert.ok(!pointInPolygon(0.7, 0, table)); assert.ok(!pointInPolygon(0, -0.5, table));
  const extent = polygonExtent(table);
  close(extent.width, 1.2); close(extent.depth, 0.8);
  close(fitWidthToSurface(extent), 0.7, "0.8 m deep table: a 0.7 m board");
  close(fitWidthToSurface({ width: 2, depth: 1.6 }), 0.8, "a big table keeps the remembered width");
  close(fitWidthToSurface({ width: 2, depth: 1.6 }, 1.2), 1.2);
  close(fitWidthToSurface({ width: 0.3, depth: 0.3 }), TABLE_BOARD.min, "a stool still gets the smallest board");
  close(fitWidthToSurface(null, 2), TABLE_BOARD.max);
});

test("one hand slides the board along the table; height, turn and size stay", () => {
  const start = { pose: { x: 0, y: 0.75, z: -0.8, yaw: 0.2, width: 0.8 }, a: { x: 0.1, y: 1.0, z: -0.3 } };
  const moved = dragBoard(start, { x: 0.35, y: 1.4, z: -0.5 });
  close(moved.x, 0.25); close(moved.z, -1.0); close(moved.y, 0.75, "no lift");
  close(moved.yaw, 0.2); close(moved.width, 0.8);
});

test("two hands resize (clamped) and turn the board about its centre", () => {
  const start = { pose: { x: 0.3, y: 0.75, z: -0.8, yaw: 0, width: 0.8 }, a: { x: -0.2, y: 1, z: -0.5 }, b: { x: 0.2, y: 1, z: -0.5 } };
  const wider = twoHandBoard(start, { x: -0.3, y: 1, z: -0.5 }, { x: 0.3, y: 1, z: -0.5 });
  close(wider.width, 1.2, "hands 1.5x apart: 1.5x wider", 1e-9);
  close(wider.x, 0.3); close(wider.z, -0.8, "about its centre");
  const huge = twoHandBoard(start, { x: -1, y: 1, z: -0.5 }, { x: 1, y: 1, z: -0.5 });
  close(huge.width, TABLE_BOARD.max, "clamped");
  const tiny = twoHandBoard(start, { x: -0.01, y: 1, z: -0.5 }, { x: 0.01, y: 1, z: -0.5 });
  close(tiny.width, TABLE_BOARD.min, "clamped");
  // Turning the hands a quarter turn (seen from above) turns the board a quarter turn the same way.
  const turned = twoHandBoard(start, { x: 0, y: 1, z: -0.3 }, { x: 0, y: 1, z: -0.7 });
  close(Math.abs(wrapAngle(turned.yaw - start.pose.yaw)), Math.PI / 2, "a quarter turn", 1e-9);
  close(turned.width, 0.8, "same spread, same size", 1e-9);
});

test("thumbsticks resize within the range and slide the board relative to the gaze", () => {
  assert.ok(stickResize(0.8, -1, 0.1) > 0.8, "forward grows");
  assert.ok(stickResize(0.8, 1, 0.1) < 0.8, "back shrinks");
  assert.equal(stickResize(0.8, 0.1, 0.1), 0.8, "dead zone");
  assert.equal(stickResize(1.39, -1, 0.1), TABLE_BOARD.max);
  assert.equal(stickResize(0.41, 1, 0.1), TABLE_BOARD.min);
  close(stickResize(0.8, -1, 5), stickResize(0.8, -1, 0.1), "a stalled frame cannot jump");
  const pose = { x: 0, y: 0.75, z: -0.8, yaw: 0, width: 0.8 };
  // Looking down -z (gaze yaw PI): stick forward pushes the board away (-z), stick right moves it to +x.
  const away = stickSlide(pose, 0, -1, Math.PI, 0.1);
  close(away.x, 0, "", 1e-9); assert.ok(away.z < -0.8);
  const right = stickSlide(pose, 1, 0, Math.PI, 0.1);
  assert.ok(right.x > 0); close(right.z, -0.8, "", 1e-9);
  assert.equal(stickSlide(pose, 0.1, 0.1, 0, 0.1), pose, "dead zone");
});

test("an anchored board keeps its place in the room when the session's space moves (recentre)", () => {
  const anchor = { x: 0.5, y: 0.74, z: -1, yaw: 0.4 };
  const pose: BoardPose = { x: 0.62, y: 0.74, z: -1.1, yaw: 1.1, width: 0.9 };
  const offset = offsetFromAnchor(pose, anchor);
  assert.ok(samePose(poseFromAnchor(offset, anchor, 0.9), pose), "unchanged anchor: same pose");
  // A recentre turns and moves the whole space: the anchor's pose changes, and the board follows it rigidly.
  const t = 0.9, dx = -0.3, dz = 0.7;
  const move = (p: { x: number; z: number }) => ({ x: p.x * Math.cos(t) + p.z * Math.sin(t) + dx, z: -p.x * Math.sin(t) + p.z * Math.cos(t) + dz });
  const a2 = { ...anchor, ...move(anchor), yaw: anchor.yaw + t };
  const expected = { ...pose, ...move(pose), yaw: wrapAngle(pose.yaw + t) };
  assert.ok(samePose(poseFromAnchor(offset, a2, 0.9), expected), "the board moved with the room");
});

test("a detected table pulls the board to its centre and lines it up with its edges", async () => {
  const { snapToTable } = await import("./placement");
  const table = { x: 0.2, z: -0.8, yaw: 0.1, extent: { width: 1.2, depth: 0.8 } };
  const near = snapToTable({ x: 0.27, z: -0.75 }, 0.05, table);
  assert.ok(near.centred && near.aligned);
  close(near.x, 0.2); close(near.z, -0.8); close(near.yaw, 0.1, "the table's own direction");
  const side = snapToTable({ x: 0.27, z: -0.75 }, Math.PI / 2 - 0.2, table);
  close(side.yaw, wrapAngle(0.1 + Math.PI / 2), "the nearest edge direction, a quarter turn");
  const far = snapToTable({ x: 0.6, z: -0.8 }, 0.5, table);
  assert.ok(!far.centred, "beyond the pull: the point stays"); close(far.x, 0.6);
  assert.ok(!far.aligned, "more than an eighth of a turn off every edge: faces the player as it is"); close(far.yaw, 0.5);
});
