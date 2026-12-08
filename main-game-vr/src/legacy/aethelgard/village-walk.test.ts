// House Ealdholt's walk on Quest, pure parts (node), on a small synthetic village built with the Quest app's own three
// (super-three) and three-mesh-bvh, in the same frame the real village uses (source metres under a scaled, tilted
// miniature pivot). The real village is licensed and not on this machine: nothing here loads it, and nothing here ran
// in a headset. What it proves: the village's ground classification, the landing rules (walkable landscape only;
// never in a building, on a roof, in the pond or on a resident), the safe start, the mode transitions through the
// shared sequence, the tray's walk controls and the comfort mapping.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import type { WalkObstacle } from '../../../../shared/legacy/exploration/walk';
import { traceTeleportArc } from '../../../../shared/legacy/exploration/walk-xr';
import type { TeleportArcHit } from '../../../../shared/legacy/exploration/walk-xr';
import { EALDHOLT_WALK_COPY } from '../../../../shared/legacy/aethelgard/walk-copy';
import { QuestWalkSequence, TeleportValidator, WalkVignette, poseToAnchor, walkComfortProfile, walkWorldPose, QUEST_WALK_COMFORT_DEFAULTS } from '../quest-walk';
import {
  EALDHOLT_WALK_EYE_HEIGHT, EALDHOLT_WALK_STARTS, VillageWalker, buildVillageWalkGround, classifyVillageWalkMesh, clearOfResidents,
  facingWorldYaw, findVillageWalkStart, villageWalkTray,
} from './village-walk';
import type { VillageWalkGround, VillageWalkMeshFacts } from './village-walk';

const require = createRequire(new URL('../../../package.json', import.meta.url));
const T = require('three'), { MeshBVH } = require('three-mesh-bvh');

const facts = (name: string, extra: Partial<VillageWalkMeshFacts> = {}): VillageWalkMeshFacts =>
  ({ name, path: `Scene/${name}/`, materials: [{ name: 'M_Stone', transparent: false, opacity: 1 }], vegetation: false, dynamic: false, ...extra });

/**
 * A village in miniature: the landscape (flat at y 0, x and z in -50..100), a closed house at (40, 40), a pond of water
 * 0.3 m over the landscape bed at (0, 0), a cobbled yard 8 cm high, a tree (passed through), a skinned resident
 * (never solid). It sits under a scaled, turned and tilted pivot, like the tabletop's.
 */
function syntheticVillage() {
  const stone = new T.MeshStandardMaterial({ name: 'M_Stone' });
  const mesh = (name: string, geometry: unknown, x: number, y: number, z: number, material: unknown = stone) => {
    const m = new T.Mesh(geometry, material); m.name = name; m.position.set(x, y, z); return m;
  };
  const land = new T.PlaneGeometry(150, 150, 30, 30); land.rotateX(-Math.PI / 2);
  const water = new T.PlaneGeometry(16, 16); water.rotateX(-Math.PI / 2);
  const pivot = new T.Group(); pivot.position.set(0.1, -0.4, -1.2); pivot.rotation.set(0.5, 0.3, 0); pivot.scale.setScalar(1.15);
  const model = new T.Group(); model.scale.setScalar(0.02); model.position.set(-0.5, -0.02, -0.5); pivot.add(model);
  const source = [
    mesh('LandscapeComponent_0', land, 25, 0, 25),
    mesh('SM_House_01', new T.BoxGeometry(6, 4, 6), 40, 2, 40),
    mesh('SM_Pond_Water', water, 0, 0.3, 0, new T.MeshStandardMaterial({ name: 'M_PondWater', transparent: true, opacity: 0.8 })),
    mesh('SM_Cobbles_Yard', new T.BoxGeometry(8, 0.08, 8), 25, 0.04, 10),
    mesh('SM_BlackAlder_Forest_05_A', new T.BoxGeometry(2, 9, 2), 10, 4.5, 30),
    mesh('SM_Wall_Garden', new T.BoxGeometry(0.4, 1.6, 12), 60, 0.8, 10),
  ];
  for (const node of source) model.add(node);
  // A Crownfall layer added after load (not part of the village file): the walk never reads it.
  const layer = mesh('Crownfall generated layer', new T.BoxGeometry(4, 4, 4), 22.3, 2, 29.2); model.add(layer);
  pivot.updateMatrixWorld(true);
  return { pivot, model, source, layer };
}

function villageGround(): VillageWalkGround {
  const { model, source } = syntheticVillage();
  const build = buildVillageWalkGround(T, MeshBVH, model, source);
  assert.ok(build.ground, build.reason ?? 'ground');
  return build.ground!;
}

test('the village\'s own data decides ground: landscape is ground, water is not, plants and actors pass, the rest is solid', () => {
  assert.equal(classifyVillageWalkMesh(facts('LandscapeComponent_12')), 'terrain');
  assert.equal(classifyVillageWalkMesh(facts('Mesh_0', { path: 'Scene/LandscapeComponent_3/Mesh_0/' })), 'terrain');
  assert.equal(classifyVillageWalkMesh(facts('SM_Pond', { materials: [{ name: 'Elderbloom_Water_Pond', transparent: true, opacity: 0.7 }] })), 'water');
  assert.equal(classifyVillageWalkMesh(facts('SM_House_03')), 'solid');
  assert.equal(classifyVillageWalkMesh(facts('SM_Street_Lamp')), 'solid', 'a street is not a tree');
  for (const name of ['S_Grass_Clumps_04', 'SM_Daisy_02', 'SM_BlackAlder_Forest_05', 'SM_Tree_Oak', 'SM_Bush_2', 'SM_Leaves_Pile'])
    assert.equal(classifyVillageWalkMesh(facts(name)), 'skip', name);
  assert.equal(classifyVillageWalkMesh(facts('Mesh', { vegetation: true })), 'skip', 'the village\'s own vegetation markers');
  assert.equal(classifyVillageWalkMesh(facts('Actor', { dynamic: true })), 'skip', 'moving actors');
  assert.equal(classifyVillageWalkMesh(facts('SM_Glass', { materials: [{ name: 'M_Glass', transparent: true, opacity: 0.3 }] })), 'skip');
});

test('the walk ground is built from the village file\'s own nodes in source metres, whatever the tabletop pose', () => {
  const { model, source, layer } = syntheticVillage();
  const build = buildVillageWalkGround(T, MeshBVH, model, source);
  assert.ok(build.ground);
  assert.ok(build.triangles.terrain >= 1800 && build.triangles.solid > build.triangles.terrain && build.triangles.water === 2, JSON.stringify(build.triangles));
  const { world, area } = build.ground!;
  // Source metres: the landscape is at y 0 and the house's roof at y 4, despite the pivot's scale, turn and tilt.
  assert.ok(Math.abs(world.groundBelow(70, 10, 70, 20)!.y) < 1e-4);
  assert.ok(Math.abs(world.groundBelow(40, 10, 40, 20)!.y - 4) < 1e-4);
  // The layer Crownfall added is not in the village file: the well's standpoint is open ground.
  assert.ok(area.contains(22.3, 29.2) && layer.parent === model);
  build.dispose();
  // No landscape, no walking (the honest reason).
  const bare = buildVillageWalkGround(T, MeshBVH, model, source.filter(node => !node.name.startsWith('LandscapeComponent')));
  assert.equal(bare.ground, null); assert.equal(bare.reason, EALDHOLT_WALK_COPY.noGround);
});

test('where a viewer may stand: open landscape, a low yard, under a tree; never in a house, on its roof, in the pond or past the core', () => {
  const { area, world } = villageGround();
  assert.ok(area.contains(70, 70), 'open ground');
  assert.ok(area.contains(25, 10), 'the cobbled yard lies on the landscape');
  assert.ok(area.contains(10, 30), 'a tree is passed through');
  assert.ok(!area.contains(40, 40), 'inside the house: its roof is overhead');
  assert.ok(!area.contains(0, 0) && !area.contains(5, -5), 'the pond');
  assert.equal(world.groundBelow(0, 5, 0, 10), null, 'water is no ground');
  assert.ok(!area.contains(60, 10), 'the top of a garden wall');
  assert.ok(!area.contains(150, 20) && !area.contains(NaN, 0), 'outside the village core');
});

test('teleport: the shared arc and landing rule on the village; red over the pond, a roof or a resident, gold on open ground', () => {
  const ground = villageGround();
  const residents: WalkObstacle[] = [{ x: 30, z: 60, radius: 0.35 }];
  const validator = new TeleportValidator(0.05, {}, target => clearOfResidents(target, residents));
  const points = new Float32Array(48 * 3), hit: TeleportArcHit = { x: 0, y: 0, z: 0, hit: false };
  const aim = (fromX: number, fromZ: number, toX: number, toZ: number, fromY = 1.3, up = 0.25) => {
    // A hand pointing a little up toward the spot: trace and validate as the view does.
    const dx = toX - fromX, dz = toZ - fromZ, d = Math.hypot(dx, dz);
    traceTeleportArc(ground.world, { x: fromX, y: fromY, z: fromZ }, { x: dx / d, y: up, z: dz / d }, points, hit);
    return hit.hit ? validator.validate(ground.world, ground.area, hit.x, hit.y, hit.z) : null;
  };
  const open = aim(70, 80, 70, 70);
  assert.ok(open && Math.abs(open.y) < 1e-3, 'gold on open ground');
  assert.equal(aim(10, 0, 0, 0), null, 'red over the pond');
  assert.equal(aim(40, 46, 40, 40, 9, 0), null, 'red on the house\'s roof');
  assert.ok(hit.hit && Math.abs(hit.y - 4) < 1e-3, 'the arc met the roof');
  assert.equal(validator.validate(ground.world, ground.area, 40, 0, 40), null, 'red inside the house');
  validator.reset();
  assert.equal(validator.validate(ground.world, ground.area, 30, 0, 60), null, 'red on a resident');
  // Residents move while the arc holds still: the cached landing is checked again on release.
  validator.reset();
  assert.ok(validator.validate(ground.world, ground.area, 30, 0, 64));
  residents[0].z = 64;
  assert.equal(validator.recheck(), false);
});

test('the safe start: the well\'s standpoint facing the well, moved aside when a resident stands there; none without ground', () => {
  const ground = villageGround();
  const well = EALDHOLT_WALK_STARTS[0];
  const start = findVillageWalkStart(ground)!;
  assert.ok(Math.hypot(start.point.x - well.x, start.point.z - well.z) < 1e-6, 'at the Well view\'s own standpoint');
  // Facing: the well lies straight ahead of the viewer once the village takes the walk pose.
  const pose = walkWorldPose(start.point, start.worldYaw, EALDHOLT_WALK_EYE_HEIGHT, { x: 0, y: 0, z: 0 });
  const feet = poseToAnchor(pose, { x: 0, y: 0, z: 0 }, start.point);
  assert.ok(Math.abs(feet.x) < 1e-9 && Math.abs(feet.y + EALDHOLT_WALK_EYE_HEIGHT) < 1e-9 && Math.abs(feet.z) < 1e-9, 'feet one eye height under the eyes');
  const ahead = poseToAnchor(pose, { x: 0, y: 0, z: 0 }, { x: well.faceX, y: start.point.y, z: well.faceZ });
  assert.ok(Math.abs(ahead.x) < 1e-6 && ahead.z < -1, `the well is ahead (${ahead.x.toFixed(3)}, ${ahead.z.toFixed(3)})`);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.6, -0.8]]) {
    const p = poseToAnchor({ x: 0, y: 0, z: 0, yaw: facingWorldYaw(dx, dz), scale: 1 }, { x: 0, y: 0, z: 0 }, { x: dx, y: 0, z: dz });
    assert.ok(Math.abs(p.x) < 1e-9 && p.z < 0, `faces ${dx},${dz}`);
  }
  const blocked: WalkObstacle[] = [{ x: well.x, z: well.z, radius: 0.35 }];
  const aside = findVillageWalkStart(ground, target => clearOfResidents(target, blocked))!;
  assert.ok(Math.hypot(aside.point.x - well.x, aside.point.z - well.z) >= 0.8 && clearOfResidents(aside.point, blocked));
  assert.equal(findVillageWalkStart(ground, () => false), null);
});

test('mode transitions: Walk fades to life size at the start, teleport and leave fade too; refused without ground, with the reason', () => {
  const ground = villageGround();
  const walker = new VillageWalker();
  const stage: string[] = [];
  const sequence = new QuestWalkSequence(walker, { showWalk: () => stage.push('walk'), showTable: () => stage.push('table') });
  const phase = (): string => sequence.phase;
  // Before the ground is built: Walk is refused and says why.
  assert.equal(sequence.requestEnter(), false); assert.equal(walker.reason, EALDHOLT_WALK_COPY.loading);
  walker.configure(null, EALDHOLT_WALK_COPY.noGround);
  assert.equal(sequence.requestEnter(), false); assert.equal(walker.reason, EALDHOLT_WALK_COPY.noGround);
  walker.configure(ground);
  assert.equal(sequence.requestEnter(), true); assert.equal(phase(), 'enter-out'); assert.ok(walker.walking);
  for (let i = 0; i < 30 && phase() !== 'walking'; i++) sequence.update(1 / 30);
  assert.deepEqual(stage, ['walk']); assert.equal(phase(), 'walking'); assert.equal(sequence.fade, 0);
  // Walking toward the house stops at its wall; toward the pond stops at its edge.
  for (let i = 0; i < 600; i++) {
    const at = walker.state()!.position, dx = 40 - at.x, dz = 40 - at.z, d = Math.hypot(dx, dz) || 1;
    walker.step({ x: dx / d, z: dz / d, run: true }, 1 / 60);
  }
  const state = walker.state()!;
  assert.ok(ground.area.contains(state.position.x, state.position.z) && Math.abs(state.position.y) < 0.2, 'still on open ground');
  assert.ok(Math.max(Math.abs(state.position.x - 40), Math.abs(state.position.z - 40)) > 3, 'stopped outside the house');
  // Teleport: only while walking, to a validated point, swapped while dark.
  assert.equal(sequence.requestTeleport({ x: 70, y: 0, z: 70 }), true);
  for (let i = 0; i < 30 && phase() !== 'walking'; i++) sequence.update(1 / 30);
  assert.ok(Math.hypot(walker.state()!.position.x - 70, walker.state()!.position.z - 70) < 1e-6);
  // A teleport the walker refuses (into the house) leaves the viewer where they stood.
  assert.equal(walker.teleportWalk({ x: 40, y: 0, z: 40 }), false);
  assert.ok(Math.hypot(walker.state()!.position.x - 70, walker.state()!.position.z - 70) < 1e-6);
  assert.equal(sequence.requestLeave(), true);
  for (let i = 0; i < 30 && phase() !== 'table'; i++) sequence.update(1 / 30);
  assert.deepEqual(stage, ['walk', 'table']); assert.equal(walker.walking, false); assert.equal(sequence.fade, 0);
});

test('the tray: Walk at the tabletop; leave, turns and comfort while walking; the tabletop\'s tools wait; reduced motion stays safe', () => {
  const base = { viewing: true, ready: true, walking: false, transitioning: false, comfort: QUEST_WALK_COMFORT_DEFAULTS, reducedMotion: false };
  const table = villageWalkTray(base);
  assert.deepEqual([table.walk.visible, table.walk.enabled, table.walk.selected, table.leave.visible, table.tabletopTools], [true, true, false, false, true]);
  assert.equal(villageWalkTray({ ...base, ready: false }).walk.enabled, false, 'not before the village loads');
  const walking = villageWalkTray({ ...base, walking: true });
  assert.ok(walking.walk.selected && walking.leave.enabled && walking.turnLeft.enabled && walking.turnRight.enabled && !walking.tabletopTools);
  assert.equal(walking.vignette.label, EALDHOLT_WALK_COPY.vignetteOn); assert.equal(walking.turnMode.label, EALDHOLT_WALK_COPY.snapTurn);
  const chosen = villageWalkTray({ ...base, walking: true, comfort: { vignette: false, smoothTurn: true } });
  assert.equal(chosen.vignette.label, EALDHOLT_WALK_COPY.vignetteOff); assert.equal(chosen.turnMode.label, EALDHOLT_WALK_COPY.smoothTurn);
  const reduced = villageWalkTray({ ...base, walking: true, comfort: { vignette: false, smoothTurn: true }, reducedMotion: true });
  assert.equal(reduced.vignette.label, EALDHOLT_WALK_COPY.vignetteOn); assert.equal(reduced.turnMode.label, EALDHOLT_WALK_COPY.snapTurn);
  assert.ok(!reduced.vignette.enabled && !reduced.turnMode.enabled, 'reduced motion holds the safe choices');
  const fading = villageWalkTray({ ...base, walking: true, transitioning: true });
  assert.ok(!fading.walk.enabled && !fading.turnLeft.enabled && !fading.leave.enabled && !fading.tabletopTools);
});

test('comfort mapping: the vignette as chosen, with reduced motion forcing it and snap turning; off means none at all', () => {
  assert.deepEqual(walkComfortProfile({ vignette: true, smoothTurn: false }, false).pulses, { snapTurn: 0.6, teleport: 0.7, decayPerSecond: 3.5 });
  const off = walkComfortProfile({ vignette: false, smoothTurn: true }, false);
  assert.equal(off.vignette, false); assert.equal(off.smoothTurn, true); assert.equal(off.pulses.snapTurn, 0); assert.equal(off.pulses.teleport, 0);
  const reduced = walkComfortProfile({ vignette: false, smoothTurn: true }, true);
  assert.equal(reduced.vignette, true); assert.equal(reduced.smoothTurn, false);
  assert.ok(reduced.pulses.snapTurn > 0.6 && reduced.pulses.decayPerSecond < 3.5, 'stronger and slower to clear');
  assert.equal(reduced.snapDegrees, 30);
});

test('the vignette: a snap turn or a landing shows it at once and it clears by itself; motion eases it; off shows nothing', () => {
  const on = walkComfortProfile(QUEST_WALK_COMFORT_DEFAULTS, false), off = walkComfortProfile({ vignette: false, smoothTurn: false }, false);
  const v = new WalkVignette();
  v.kick(on.pulses.snapTurn);
  assert.equal(v.update(1 / 72, 0, on), on.pulses.snapTurn * Math.exp(-on.pulses.decayPerSecond / 72));
  let last = v.value;
  for (let i = 0; i < 72 * 3; i++) { v.update(1 / 72, 0, on); assert.ok(v.value <= last + 1e-12, 'never rises without input'); last = v.value; }
  assert.equal(v.value, 0, 'settles to exactly nothing');
  // Smooth movement: the shared motion vignette, eased in.
  for (let i = 0; i < 72; i++) v.update(1 / 72, 0.33, on);
  assert.ok(Math.abs(v.value - 0.33) < 0.01);
  v.reset(); v.kick(on.pulses.teleport);
  assert.ok(v.update(1 / 72, 0, on) > 0.65, 'a landing');
  v.reset(); v.kick(1); assert.equal(v.update(1 / 72, 0.8, off), 0, 'off is off');
});

test('cost: the area, the walker and a cached landing check stay far inside a 72 Hz frame on the synthetic village', () => {
  const ground = villageGround();
  const walker = new VillageWalker(); walker.configure(ground); assert.ok(walker.enterWalk());
  const validator = new TeleportValidator();
  const frames = 720, started = process.hrtime.bigint();
  for (let i = 0; i < frames; i++) {
    walker.step({ x: Math.cos(i / 50), z: Math.sin(i / 50), run: false }, 1 / 72);
    validator.validate(ground.world, ground.area, 70, 0, 70);
  }
  const perFrame = Number(process.hrtime.bigint() - started) / 1000 / frames;
  console.log(`[village walk] ${perFrame.toFixed(1)} microseconds a frame for walking and a held aim (node, this machine)`);
  assert.ok(perFrame < 1000, `${perFrame} microseconds`);
});
