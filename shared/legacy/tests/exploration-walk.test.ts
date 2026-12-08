import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { buildWalkGeometry } from "../exploration/walk-geometry";
import type { WalkGeometry } from "../exploration/walk-geometry";
import { createBvhWalkWorld } from "../exploration/walk-bvh";
import { combineWalkAreas, convexHullWalkArea, createFollowCamera, createRouteCorridor, createWalkCharacter, locomotionBlend, probeWalkGround, rectangleWalkArea, stickVector, walkIntentFromInput, walkReturnNode, WALK_CHARACTER_DEFAULTS } from "../exploration/walk";
import type { WalkCharacter, WalkWorld } from "../exploration/walk";
import { placementWalkBoxes, routeWalkSource } from "../exploration/walk-source";
import { proceduralWalkFigure, walkFigurePose } from "../exploration/walk-figure";
import { comfortVignette, createSnapTurn, headsetWalkIntent, teleportTarget, traceTeleportArc } from "../exploration/walk-xr";
import { compileRouteNetwork } from "../exploration/navigation";
import { environmentFixture } from "../environment/fixtures";
import { buildBannerhold } from "../environment/build/buildBannerhold";
import { bannerholdRoutes } from "../exploration/bannerhold";
import { SceneExplorationController } from "../exploration/controller";

const require = createRequire(new URL("../../../main game/package.json", import.meta.url));
const T = require("three"), { MeshBVH } = require("three-mesh-bvh");

/** An inclined quad: width across x centred on `x`, rising from (z0, y0) to (z1, y1). */
function ramp(x: number, width: number, z0: number, y0: number, z1: number, y1: number): WalkGeometry {
  const a = x - width / 2, b = x + width / 2;
  return { positions: new Float32Array([a, y0, z0, b, y0, z0, b, y1, z1, a, y1, z1]), indices: new Uint32Array([0, 3, 2, 0, 2, 1]) };
}
const box = (x: number, y: number, z: number, hx: number, hy: number, hz: number) => ({ center: [x, y, z] as const, halfExtents: [hx, hy, hz] as const, yaw: 0 });

/**
 * Lanes along +z from z = 0, each one feature: A (x 0) a 0.3 m step, B (x 6) a wall, C (x -6) a 14° ramp to a 1 m
 * platform, D (x 12) a 53° slope, E (x -14) a 0.8 m ledge. Flat ground at y 0 across x, z in [-20, 20].
 */
function syntheticWorld(): WalkWorld {
  const soup = buildWalkGeometry({
    heightfield: { minX: -20, minZ: -20, maxX: 20, maxZ: 20, cellSize: 1, heightAt: () => 0 },
    boxSkirt: 0,
    boxes: [
      box(0, 0.15, 11.5, 2, 0.15, 8.5),          // A: step up 0.3 m, z 3..20
      box(6, 1.5, 4, 1.5, 1.5, 0.2),              // B: wall face at z 3.8
      box(-6, 0.5, 9, 2, 0.5, 3),                 // C: platform top y 1, z 6..12, x -8..-4
      box(-14, 0.4, 10, 2, 0.4, 6),               // E: ledge top 0.8, z 4..16 (stepped onto from a stair below)
    ],
    extra: [
      ramp(-6, 4, 2, 0, 6, 1),                    // C: ramp, 1 m over 4 m
      ramp(12, 3, 3, 0, 4.5, 2),                  // D: 2 m over 1.5 m
      // E: stair onto the ledge, two 0.4 m treads.
      buildWalkGeometry({ boxSkirt: 0, boxes: [box(-14, 0.2, 2.5, 2, 0.2, 0.75), box(-14, 0.4, 3.6, 2, 0.4, 0.4)] }),
    ],
  });
  return createBvhWalkWorld(T, MeshBVH, soup)!;
}
const area = rectangleWalkArea(-15, -15, 15, 15);
function walk(character: WalkCharacter, x: number, z: number, seconds: number, run = false) {
  for (let t = 0; t < seconds; t += 1 / 30) character.step({ x, z, run }, 1 / 30);
  return character.getState();
}

test("walk mode climbs a step and a gentle ramp", () => {
  const world = syntheticWorld();
  const a = createWalkCharacter(world, area, { x: 0, y: 0, z: 0 })!;
  assert.ok(a, "flat ground is walkable");
  const onStep = walk(a, 0, 1, 6);
  assert.ok(onStep.position.z > 8, `walked onto and along the step (z ${onStep.position.z})`);
  assert.ok(Math.abs(onStep.position.y - 0.3) < 1e-3, `stands on the step top (y ${onStep.position.y})`);
  const c = createWalkCharacter(world, area, { x: -6, y: 0, z: 0 })!;
  const up = walk(c, 0, 1, 7);
  assert.ok(up.position.z > 7, `walked up the ramp onto the platform (z ${up.position.z})`);
  assert.ok(Math.abs(up.position.y - 1) < 1e-3, `on the platform (y ${up.position.y})`);
  assert.ok(up.visualY <= up.position.y + 1e-9);
  const stair = createWalkCharacter(world, area, { x: -14, y: 0, z: 0 })!;
  const top = walk(stair, 0, 1, 6);
  assert.ok(top.position.z > 5 && Math.abs(top.position.y - 0.8) < 1e-3, `climbed two 0.4 m treads (z ${top.position.z}, y ${top.position.y})`);
});

test("walk mode stops at a wall and at a steep slope, and slides along them", () => {
  const world = syntheticWorld();
  const b = createWalkCharacter(world, area, { x: 6, y: 0, z: 0 })!;
  const atWall = walk(b, 0, 1, 5);
  assert.ok(atWall.position.z < 3.8 - WALK_CHARACTER_DEFAULTS.radius + 0.02, `held at the wall face (z ${atWall.position.z})`);
  assert.ok(atWall.position.z > 3.3, "reached the wall");
  assert.equal(atWall.blocked, "wall");
  assert.equal(atWall.position.y, 0);
  // Pushing diagonally into the wall slides along it.
  const slide = walk(b, 0.6, 0.8, 1);
  assert.ok(slide.position.x > 6.3 && slide.position.z < 3.8 - WALK_CHARACTER_DEFAULTS.radius + 0.02, `slid along the wall (x ${slide.position.x})`);
  const d = createWalkCharacter(world, area, { x: 12, y: 0, z: 0 })!;
  const atSlope = walk(d, 0, 1, 5);
  assert.ok(atSlope.position.z < 3.6, `held at the foot of the steep slope (z ${atSlope.position.z})`);
  assert.ok(atSlope.position.y < WALK_CHARACTER_DEFAULTS.stepHeight, `did not climb it (y ${atSlope.position.y})`);
});

test("walk mode never walks off an edge or out of its area, and every stop is on probed ground", () => {
  const world = syntheticWorld();
  const c = createWalkCharacter(world, area, { x: -6, y: 1, z: 9 })!;
  assert.ok(c, "a member can start on the platform");
  const atEdge = walk(c, 1, 0, 4);
  assert.equal(atEdge.position.y, 1, "still on the platform");
  assert.ok(atEdge.position.x <= -4 + 1e-6, `stopped at the 1 m edge (x ${atEdge.position.x})`);
  assert.equal(atEdge.blocked, "edge");
  // The far side of the platform drops too; walking back down the ramp is allowed.
  const down = walk(c, 0, -1, 8);
  assert.ok(down.position.z < 2 && down.position.y === 0, `came back down the ramp (z ${down.position.z}, y ${down.position.y})`);
  const bounded = walk(c, -1, 0, 20);
  assert.ok(bounded.position.x >= -15, `held inside the area (x ${bounded.position.x})`);
  assert.equal(bounded.blocked, "bounds");
  // A long seeded wander: the member is always on walkable ground inside the area.
  let seed = 12345;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const wanderer = createWalkCharacter(world, area, { x: 0, y: 0, z: -5 })!;
  let x = 0, z = 1;
  for (let frame = 0; frame < 2400; frame++) {
    if (frame % 45 === 0) { const a = random() * Math.PI * 2; x = Math.sin(a); z = Math.cos(a); }
    const s = wanderer.step({ x, z, run: random() < 0.5 }, frame % 97 === 0 ? 0.5 : 1 / 30);
    assert.ok(area.contains(s.position.x, s.position.z), "inside the area");
    const ground = probeWalkGround(world, wanderer.options, s.position.x, s.position.y, s.position.z);
    assert.ok(ground && Math.abs(ground.y - s.position.y) < 1e-4, `standing on probed ground at frame ${frame}`);
    assert.ok(s.position.y >= -1e-6 && s.position.y <= 1 + 1e-6);
  }
});

test("walk mode refuses unsupported starts: no ground, inside a wall, outside the area", () => {
  const world = syntheticWorld();
  assert.equal(createWalkCharacter(world, area, { x: 0, y: 0, z: 30 }), null, "outside the area");
  assert.equal(createWalkCharacter(world, combineWalkAreas([rectangleWalkArea(-50, -50, 50, 50)]), { x: 30, y: 0, z: 30 }), null, "no ground");
  assert.equal(createWalkCharacter(world, area, { x: 6, y: 0, z: 4 }), null, "inside the wall");
  const failing: WalkWorld = { pushCapsule: () => { throw new Error("broken"); }, groundBelow: () => ({ y: 0, normalY: 1 }), rayDistance: () => null };
  assert.equal(createWalkCharacter(failing, area, { x: 0, y: 0, z: 0 }), null, "a failing collision query is a refusal, never free movement");
});

test("residents are not walked through", () => {
  const world = syntheticWorld();
  const a = createWalkCharacter(world, area, { x: 0, y: 0, z: -10 })!;
  const resident = { x: 0, z: -7, radius: 0.35 };
  for (let t = 0; t < 4; t += 1 / 30) a.step({ x: 0, z: 1, run: false }, 1 / 30, [resident]);
  const s = a.getState();
  assert.ok(Math.hypot(s.position.x - resident.x, s.position.z - resident.z) >= resident.radius + WALK_CHARACTER_DEFAULTS.radius - 1e-6, "kept clear of the resident");
  assert.ok(s.position.z > -7, `went around the resident (z ${s.position.z})`);
});

test("follow camera pulls in in front of a wall and eases back out", () => {
  const world = syntheticWorld();
  const camera = createFollowCamera(Math.PI); // behind the member along -z... yaw PI places the camera toward -z
  const free = camera.update({ x: 6, y: 0, z: 0 }, world, 1);
  assert.ok(Math.abs(free.distance - camera.options.distance) < 1e-6);
  // Facing away from the wall: put the camera toward +z, through the wall at z 3.8.
  camera.setYaw(0);
  const blocked = camera.update({ x: 6, y: 0, z: 2.5 }, world, 1 / 60);
  assert.ok(blocked.position.z < 3.8, `camera stays on the near side of the wall (z ${blocked.position.z})`);
  camera.setYaw(Math.PI);
  let pose = camera.update({ x: 6, y: 0, z: 2.5 }, world, 1 / 60);
  assert.ok(pose.distance < camera.options.distance, "eases out, not snaps");
  for (let i = 0; i < 300; i++) pose = camera.update({ x: 6, y: 0, z: 2.5 }, world, 1 / 60);
  assert.ok(Math.abs(pose.distance - camera.options.distance) < 0.01);
  camera.look(0, -10);
  pose = camera.update({ x: 0, y: 0, z: -10 }, world, 1 / 60);
  assert.ok(pose.position.y >= 0 + camera.options.groundClearance - 1e-6, "never below the ground");
});

test("input: dead zone, camera-relative travel and the run toggle", () => {
  assert.deepEqual(stickVector(0.1, -0.1), { x: 0, y: 0 });
  assert.ok(Math.abs(Math.hypot(stickVector(1, 0).x, stickVector(1, 0).y) - 1) < 1e-9);
  const forward = walkIntentFromInput({ keyX: 0, keyY: 1, stickX: 0, stickY: 0, run: false }, 0);
  assert.ok(Math.abs(forward.x) < 1e-9 && Math.abs(forward.z + 1) < 1e-9, "forward walks away from a camera at +z");
  const right = walkIntentFromInput({ keyX: 1, keyY: 0, stickX: 0, stickY: 0, run: true }, 0);
  assert.ok(Math.abs(right.x - 1) < 1e-9 && right.run);
  const diagonal = walkIntentFromInput({ keyX: 1, keyY: 1, stickX: 0, stickY: 0, run: false }, 0.7);
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.z) - 1) < 1e-9, "diagonals are not faster");
  const stick = walkIntentFromInput({ keyX: 0, keyY: 0, stickX: 0, stickY: -1, run: false }, Math.PI / 2);
  assert.ok(Math.abs(stick.x + 1) < 1e-9, "stick up walks forward");
});

test("gait: clip weights sum to one and rates keep the feet planted", () => {
  for (const speed of [0, 0.2, 0.8, 1.6, 2.4, 3.6, 5]) {
    const b = locomotionBlend(speed, { walkSpeed: 1.6, runSpeed: 3.6 });
    assert.ok(Math.abs(b.idle + b.walk + b.run - 1) < 1e-9);
  }
  assert.equal(locomotionBlend(0, { walkSpeed: 1.6 }).idle, 1);
  assert.ok(Math.abs(locomotionBlend(1.6, { walkSpeed: 1.6, runSpeed: 3.6 }).walkRate - 1) < 1e-9);
  assert.ok(Math.abs(locomotionBlend(3.6, { walkSpeed: 1.6, runSpeed: 3.6 }).runRate - 1) < 1e-9);
  assert.equal(locomotionBlend(3.6, { walkSpeed: 1.6, runSpeed: 3.6 }).run, 1);
  assert.ok(Math.abs(locomotionBlend(3.2, { walkSpeed: 1.6 }).walkRate - 2) < 1e-9, "no run clip: the walk speeds up");
});

test("the enclosed ground is the walkways' hull plus its margin", () => {
  const hull = convexHullWalkArea([{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }, { x: 0, z: 10 }, { x: 5, z: 5 }], 2);
  assert.equal(hull.contains(5, 5), true);
  assert.equal(hull.contains(11.9, 5), true);
  assert.equal(hull.contains(12.1, 5), false);
  assert.equal(convexHullWalkArea([{ x: 0, z: 0 }, { x: 1, z: 1 }], 2).contains(0, 0), false);
});

test("the route corridor covers the network plus its margin only", () => {
  const corridor = createRouteCorridor([{ ax: 0, az: 0, bx: 20, bz: 0 }], 3);
  assert.equal(corridor.contains(10, 2.9), true);
  assert.equal(corridor.contains(10, 3.1), false);
  assert.equal(corridor.contains(-2.9, 0), true);
  assert.equal(corridor.contains(25, 0), false);
  assert.equal(createRouteCorridor([], 3).contains(0, 0), false);
});

test("Bannerhold walk mode: enter at the member, walk, leave at the nearest safe node; nothing persists", () => {
  const state = environmentFixture("founded"), before = JSON.stringify(state);
  const build = buildBannerhold({ state, quality: "desktop-low" });
  const routes = bannerholdRoutes(state, build.colliders);
  const source = routeWalkSource({ graph: routes.graph, groundAt: routes.sampleGround!, colliders: build.colliders })!;
  assert.ok(source, "the Bannerhold has a walk source");
  const world = createBvhWalkWorld(T, MeshBVH, source.geometry)!;
  const controller = new SceneExplorationController(state);
  controller.configure(state, routes);
  assert.equal(controller.getSnapshot().walk?.available, false, "no collision world yet");
  controller.configureWalk({ world, area: source.area });
  assert.equal(controller.enterWalk(), false, "explore first");
  assert.match(controller.getSnapshot().walk!.reason!, /Explore/);
  controller.setEnabled(true);
  assert.equal(controller.getSnapshot().walk?.available, true);
  const start = controller.getSnapshot().location!;
  assert.equal(controller.enterWalk(), true);
  assert.equal(controller.getSnapshot().walk?.active, true);
  // Walk away from the paths for a while in a few directions.
  for (const [x, z] of [[1, 0], [0, 1], [-1, 1], [1, 1]]) for (let i = 0; i < 90; i++) controller.stepWalk({ x, z, run: i % 2 === 0 }, 1 / 30);
  const walked = controller.getSnapshot().location!;
  assert.ok(Math.hypot(walked.x - start.x, walked.z - start.z) > 3, "the member moved");
  assert.equal(source.area.contains(walked.x, walked.z), true);
  const compiled = compileRouteNetwork(routes.graph, routes.safety);
  assert.ok(compiled.ok);
  if (!compiled.ok) return;
  const expected = walkReturnNode(compiled.network, walked);
  assert.equal(controller.leaveWalk(), true);
  const back = controller.getSnapshot();
  assert.equal(back.walk?.active, false);
  const node = compiled.network.points.get(expected!)!;
  assert.deepEqual(back.location, { x: node.x, y: node.y, z: node.z }, "returned to the nearest safe authored node");
  assert.equal(routes.safety.isPointSafe!(back.location!), true);
  // Route travel keeps working from there.
  const destination = back.destinations.find(d => d.available && d.travelMode === "walk")!;
  assert.ok(destination);
  assert.equal(controller.travel(destination.id), true);
  for (let f = 0; f < 3000 && controller.getSnapshot().status === "moving"; f++) controller.update(.1);
  assert.equal(controller.getSnapshot().status, "arrived");
  // Travel and member changes end walking without saving anything.
  assert.equal(controller.enterWalk(), true);
  assert.equal(controller.travel(destination.id), true);
  assert.equal(controller.walking, false);
  assert.equal(controller.enterWalk(), true);
  controller.setPaused(true);
  const held = controller.getSnapshot().location;
  controller.stepWalk({ x: 1, z: 0, run: true }, 0.1);
  assert.deepEqual(controller.getSnapshot().location, held, "paused walking holds still");
  controller.setPaused(false);
  controller.setEnabled(false);
  assert.equal(controller.walking, false, "leaving exploration leaves walk mode");
  assert.equal(JSON.stringify(state), before, "house state unchanged");
  controller.configureWalk(null);
  controller.setEnabled(true);
  assert.equal(controller.enterWalk(), false, "missing collision data: walk mode unavailable");
  assert.ok(controller.getSnapshot().walk?.reason);
  controller.dispose();
});

test("the walking figure is driven only through WalkFigure: pose, gait and grounding", () => {
  const world = syntheticWorld();
  const walker = createWalkCharacter(world, area, { x: 0, y: 0, z: -10 })!;
  for (let i = 0; i < 30; i++) walker.step({ x: 0, z: 1, run: false }, 1 / 30);
  const calls: unknown[] = [];
  const envoy = { stride: 1.8, update: (...args: unknown[]) => { calls.push(args[3]); }, dispose: () => calls.push("disposed") };
  const figure = proceduralWalkFigure(envoy, () => ({}) as never);
  const pose = walkFigurePose(walker.getState(), figure.clips);
  assert.equal(pose.grounded, true);
  assert.ok(pose.speed > 1 && pose.distance > 0.5);
  assert.ok(Math.abs(pose.locomotion.idle + pose.locomotion.walk + pose.locomotion.run - 1) < 1e-9);
  figure.update(pose, 1 / 30, false);
  figure.update(null, 1 / 30, false);
  figure.dispose();
  assert.deepEqual(calls[0], { x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw, speed: pose.speed, distance: pose.distance });
  assert.equal(calls[1], null, "route travel again when walk mode is off");
  assert.equal(calls[2], "disposed");
});

test("headset comfort: head-relative sticks, snap turns, vignette and teleport onto walkable ground only", () => {
  const forward = headsetWalkIntent(0, -1, 0, false);
  assert.ok(Math.abs(forward.z + 1) < 1e-9, "stick forward walks where the head looks");
  const turn = createSnapTurn(30);
  assert.ok(Math.abs(turn.update(1) + Math.PI / 6) < 1e-9);
  assert.equal(turn.update(1), 0, "held: one step per flick");
  assert.equal(turn.update(0.1), 0);
  assert.ok(turn.update(-0.9) > 0);
  assert.equal(comfortVignette(3, 0, false), 0);
  assert.equal(comfortVignette(0, 0, true), 0);
  assert.ok(comfortVignette(3.6, 0, true) > 0.5);
  const world = syntheticWorld();
  assert.deepEqual(teleportTarget(world, area, { x: 0, y: 0.5, z: 8 }), { x: 0, y: 0.30000001192092896, z: 8 }, "lands on the step top");
  assert.equal(teleportTarget(world, area, { x: 6, y: 1, z: 4 }), null, "never inside a wall");
  assert.equal(teleportTarget(world, area, { x: 12, y: 1.5, z: 4 }), null, "never on a steep slope");
  assert.equal(teleportTarget(world, area, { x: 0, y: 0, z: 18 }), null, "never outside the area");
});

test("headset teleport: the arc meets the first surface, and the controller moves a walker only onto walkable ground", () => {
  const world = syntheticWorld();
  const points = new Float32Array(60 * 3), hit = { x: 0, y: 0, z: 0, hit: false };
  // From lane B, aimed at its wall (face at z 3.8): the arc stops on the wall, not beyond it.
  traceTeleportArc(world, { x: 6, y: 1.5, z: 0 }, { x: 0, y: 0.1, z: 1 }, points, hit);
  assert.ok(hit.hit && Math.abs(hit.z - 3.8) < 0.05, `meets the wall (z ${hit.z})`);
  assert.equal(teleportTarget(world, area, hit), null, "a wall face is no landing");
  const state = environmentFixture("founded");
  const build = buildBannerhold({ state, quality: "desktop-low" });
  const routes = bannerholdRoutes(state, build.colliders);
  const source = routeWalkSource({ graph: routes.graph, groundAt: routes.sampleGround!, colliders: build.colliders })!;
  const controller = new SceneExplorationController(state);
  controller.configure(state, routes);
  controller.configureWalk({ world: createBvhWalkWorld(T, MeshBVH, source.geometry)!, area: source.area });
  controller.setEnabled(true);
  assert.equal(controller.teleportWalk({ x: 0, y: 0, z: 0 }), false, "not walking");
  assert.equal(controller.enterWalk(1), true);
  const at = controller.getWalkState()!;
  assert.equal(controller.teleportWalk({ x: 1e4, y: 0, z: 1e4 }), false, "outside the area");
  assert.deepEqual(controller.getWalkState()!.position, at.position, "a refused teleport changes nothing");
  const walkWorld = createBvhWalkWorld(T, MeshBVH, source.geometry)!;
  const node = routes.graph.nodes.find(n => Math.hypot(n.position.x - at.position.x, n.position.z - at.position.z) > 5 && teleportTarget(walkWorld, source.area, n.position) !== null)!;
  assert.ok(node, "some authored node is open walkable ground");
  assert.equal(controller.teleportWalk(node.position), true);
  const landed = controller.getWalkState()!;
  assert.ok(Math.abs(landed.position.x - node.position.x) < 1e-9 && Math.abs(landed.position.z - node.position.z) < 1e-9);
  assert.ok(Math.abs(landed.yaw - at.yaw) < 1e-9, "facing kept");
  controller.dispose();
});

test("placed buildings are solid walk boxes standing on the ground; arches and pavilions stay passable", () => {
  const ground = (x: number) => x * 0.1;
  const boxes = placementWalkBoxes([
    { id: "a", kind: "ruin-arch", x: 10, z: 0, width: 6, depth: 2, rotation: 0, crop: null },
    { id: "b", kind: "pavilion", x: 0, z: 0, width: 4, depth: 4, rotation: 1, crop: null },
    { id: "c", kind: "cottage", x: -10, z: 5, width: 4, depth: 6, rotation: 2, crop: null },
  ], ground);
  assert.equal(boxes.length, 2 + 4 + 1);
  assert.ok(Math.abs(boxes[0].center[1] - (ground(10) + 2.6)) < 1e-9, "piers stand on the ground");
  assert.ok(boxes.slice(0, 2).every(b => Math.abs(Math.abs(b.center[0] - 10) - 2.2) < 1e-9), "an arch is two piers with a gap");
});
