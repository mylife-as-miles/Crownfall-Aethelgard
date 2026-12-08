// Quest full-size walk mode, pure parts (node): the world transform between the table-top and 1:1 and back,
// teleport aiming and validation on a super-three BVH, the enter/teleport/leave sequence, the table-top walk area,
// the walk panel's model, and a whole walk on the real Bannerhold that leaves the house and storage untouched.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { getBannerholdBlueprint } from '../../../shared/legacy/environment/blueprint';
import { buildBannerhold } from '../../../shared/legacy/environment/build/buildBannerhold';
import { environmentFixture } from '../../../shared/legacy/environment/fixtures';
import { AUTUMN_WATER_LEVEL, settlementHeight, settlementShore } from '../../../shared/legacy/environment/settlement/layout';
import { settlementBlueprint } from '../../../shared/legacy/environment/settlement/build';
import { blueprintToAnchor, frameU, frameV, miniatureFrame } from '../../../shared/legacy/environment/vr/frame';
import { prepareQuestMiniature } from '../../../shared/legacy/environment/vr/miniature';
import { bannerholdRoutes } from '../../../shared/legacy/exploration/bannerhold';
import { SceneExplorationController } from '../../../shared/legacy/exploration/controller';
import { compileRouteNetwork } from '../../../shared/legacy/exploration/navigation';
import { combineWalkAreas, rectangleWalkArea, walkReturnNode } from '../../../shared/legacy/exploration/walk';
import type { WalkWorld } from '../../../shared/legacy/exploration/walk';
import { createBvhWalkWorld } from '../../../shared/legacy/exploration/walk-bvh';
import { buildWalkGeometry } from '../../../shared/legacy/exploration/walk-geometry';
import { routeWalkSource } from '../../../shared/legacy/exploration/walk-source';
import { headsetWalkIntent, traceTeleportArc } from '../../../shared/legacy/exploration/walk-xr';
import { LEGACY_EXPLORATION_COPY as COPY } from '../../../shared/legacy/exploration/copy';
import type { LegacyExplorationSnapshot } from '../../../shared/legacy/exploration/contract';
import {
  QuestWalkSequence, TeleportAim, TeleportValidator, anchorToContent, createWorldPose, easeVignette, headsetIntentInto, miniatureWorldPose, poseToAnchor,
  smoothTurnRate, tabletopWalkArea, viewYaw, walkPanelModel, walkWorldPose, QUEST_WALK_COMFORT_DEFAULTS, TELEPORT_ARC_COLOURS,
} from './quest-walk';
import type { QuestWalkHost } from './quest-walk';

// The Quest app's own three (super-three) and three-mesh-bvh, as walk-view.ts uses them through @iwsdk/core.
const require = createRequire(new URL('../../package.json', import.meta.url));
const T = require('three'), { MeshBVH } = require('three-mesh-bvh');

const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;
const box = (x: number, y: number, z: number, hx: number, hy: number, hz: number) => ({ center: [x, y, z] as const, halfExtents: [hx, hy, hz] as const, yaw: 0 });

/** Flat ground (y 0, x and z in ±20) with a wall at z = -6 (x 2..6) and a steep 2 m bank beyond x = 10. */
function syntheticWorld(): WalkWorld {
  const ramp = { positions: new Float32Array([10, 0, -20, 10, 0, 20, 11.2, 2, 20, 11.2, 2, -20]), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) };
  return createBvhWalkWorld(T, MeshBVH, buildWalkGeometry({
    heightfield: { minX: -20, minZ: -20, maxX: 20, maxZ: 20, cellSize: 1, heightAt: (x) => x > 10 ? null : 0 },
    boxSkirt: 0, boxes: [box(4, 1.5, -6, 2, 1.5, 0.2)], extra: [ramp],
  }))!;
}

test('world pose: the member stands one eye height under the viewer, round trips are exact, the table-top pose is restored', () => {
  const vr = getBannerholdBlueprint('korvenia').vr, frame = miniatureFrame(vr, 'seated', 0);
  const offset = { x: -vr.displayCenter[0], y: -vr.datumY, z: -vr.displayCenter[1] };
  const table = miniatureWorldPose(frame);
  // The table-top pose is the shared blueprintToAnchor transform.
  for (const [x, y, z] of [[0, 0, 0], [12, 3, -40], [-55, 8, 21]]) {
    const ours = poseToAnchor(table, offset, { x, y, z }), shared = blueprintToAnchor(frame, x, y, z);
    assert.ok(near(ours.x, shared[0]) && near(ours.y, shared[1]) && near(ours.z, shared[2]), `table pose matches at ${x},${z}`);
  }
  const feet = { x: 14.5, y: 3.25, z: -22 }, eye = vr.standing.eyeHeight;
  const walk = walkWorldPose(feet, frame.yaw, eye, offset);
  assert.equal(walk.scale, 1, 'full size');
  const at = poseToAnchor(walk, offset, feet);
  assert.ok(near(at.x, 0) && near(at.y, -eye) && near(at.z, 0), 'feet under the eyes');
  const eyes = poseToAnchor(walk, offset, { x: feet.x, y: feet.y + eye, z: feet.z });
  assert.ok(near(eyes.x, 0) && near(eyes.y, 0) && near(eyes.z, 0), 'the viewer stands at the member\'s eyes');
  // Keeping the table's yaw keeps the compass: a direction over the table points the same way at full size.
  const ahead = { x: feet.x + 10 * Math.sin(frame.yaw + 0.3), y: feet.y, z: feet.z + 10 * Math.cos(frame.yaw + 0.3) };
  const a1 = poseToAnchor(table, offset, ahead), f1 = poseToAnchor(table, offset, feet);
  const a2 = poseToAnchor(walk, offset, ahead), f2 = poseToAnchor(walk, offset, feet);
  assert.ok(near(Math.atan2(a1.x - f1.x, a1.z - f1.z), Math.atan2(a2.x - f2.x, a2.z - f2.z), 1e-9));
  for (const pose of [table, walk]) for (const p of [{ x: 3, y: 1, z: 2 }, { x: -70, y: 12, z: 40 }]) {
    const back = anchorToContent(pose, offset, poseToAnchor(pose, offset, p));
    assert.ok(near(back.x, p.x, 1e-6) && near(back.y, p.y, 1e-6) && near(back.z, p.z, 1e-6), 'anchorToContent inverts poseToAnchor');
  }
  // A 30-degree snap turn to the right (the world turns left about the viewer): what was 30 degrees to the right is ahead.
  const right = { x: feet.x, y: feet.y + eye, z: feet.z };
  const view = (pose: ReturnType<typeof createWorldPose>) => { const p = poseToAnchor(pose, offset, right); return p; };
  const step = -Math.PI / 6, before = walkWorldPose(feet, frame.yaw, eye, offset, createWorldPose());
  // A content direction at anchor view yaw -30 degrees (to the right) before the turn.
  const contentYaw = -Math.PI / 6 - before.yaw;
  const target = { x: feet.x - 5 * Math.sin(contentYaw), y: feet.y + eye, z: feet.z - 5 * Math.cos(contentYaw) };
  const after = walkWorldPose(feet, before.yaw - step, eye, offset, createWorldPose());
  const seen = poseToAnchor(after, offset, target);
  assert.ok(near(viewYaw(seen.x, seen.z), 0, 1e-9), 'snap right brings the right-hand view ahead');
  assert.ok(near(view(after).x, 0) && near(view(after).z, 0), 'turning pivots on the viewer');
  // Leaving restores the table-top pose number for number.
  assert.deepEqual(miniatureWorldPose(frame), table);
});

test('table-top walk area: never past the near cut nor into the rim mist', () => {
  const vr = getBannerholdBlueprint('aethelgard').vr, frame = miniatureFrame(vr, 'standing', 0), area = tabletopWalkArea(frame, 2);
  const at = (u: number, v: number) => ({ x: frame.centerX + u * frame.cos - v * frame.sin, z: frame.centerZ + u * frame.sin + v * frame.cos });
  for (const [u, v] of [[0, 0], [frame.halfWidth * 0.9, 0], [0, -frame.halfDepth]]) {
    const p = at(u, v);
    assert.ok(near(frameU(frame, p.x, p.z), u, 1e-6) && near(frameV(frame, p.x, p.z), v, 1e-6));
    assert.equal(area.contains(p.x, p.z), true, `inside at u ${u}, v ${v}`);
  }
  const cut = at(0, frame.nearCut - 1);
  assert.equal(area.contains(cut.x, cut.z), false, 'within the margin of the near cut');
  const side = at(frame.halfWidth + frame.lateral * 0.75, 0);
  assert.equal(area.contains(side.x, side.z), false, 'the rim dissolves into mist');
  assert.equal(area.contains(NaN, 0), false);
});

test('teleport: the arc lands on the ground ahead; only walkable, open ground in the area is accepted, and validation is cached', () => {
  let probes = 0;
  const raw = syntheticWorld();
  const world: WalkWorld = { ...raw, pushCapsule: raw.pushCapsule, rayDistance: raw.rayDistance, groundBelow: (...a) => { probes++; return raw.groundBelow(...a); } };
  const area = rectangleWalkArea(-15, -15, 15, 15);
  const points = new Float32Array(48 * 3), hit = { x: 0, y: 0, z: 0, hit: false };
  // From 1.4 m up, pointing ahead (-z) and 30 degrees down.
  const count = traceTeleportArc(world, { x: 0, y: 1.4, z: 0 }, { x: 0, y: -Math.sin(Math.PI / 6), z: -Math.cos(Math.PI / 6) }, points, hit);
  assert.ok(hit.hit && near(hit.y, 0, 1e-4) && hit.z < -1 && hit.z > -6, `lands on the ground ahead (z ${hit.z})`);
  assert.ok(count >= 3 && near(points[(count - 1) * 3 + 2], hit.z));
  const validator = new TeleportValidator();
  const target = validator.validate(world, area, hit.x, hit.y, hit.z);
  assert.ok(target && near(target.y, 0, 1e-4));
  const before = probes;
  validator.validate(world, area, hit.x + 0.01, hit.y, hit.z);
  assert.equal(probes, before, 'holding still while aiming does not re-validate');
  assert.equal(validator.validate(world, area, 4, 0, -6), null, 'never inside a wall');
  assert.equal(validator.validate(world, area, 10.6, 1, 0), null, 'never on a steep bank');
  assert.equal(validator.validate(world, area, 0, 0, 18), null, 'never outside the area');
  assert.equal(validator.validate(world, area, 4, 0, -5.9), null, 'never with the capsule in a wall');
  // Aimed far beyond the range, the arc drops at the range and still lands.
  const far = traceTeleportArc(world, { x: 0, y: 1.4, z: 0 }, { x: 0, y: 0.6, z: -0.8 }, points, hit);
  assert.ok(hit.hit && Math.hypot(hit.x, hit.z) <= 12 + 1e-6 && far > 2);
});

test('teleport aiming: the stick aims and teleports on release; a held free pinch aims; a quick or on-panel pinch never teleports', () => {
  const idle = { start: false, active: false, end: false, rayBusy: false };
  const aim = new TeleportAim();
  assert.equal(aim.update(1 / 72, 0, idle), 'idle');
  assert.equal(aim.update(1 / 72, -0.9, idle), 'aiming');
  assert.equal(aim.update(1 / 72, -0.5, idle), 'aiming', 'hysteresis: still pushed');
  assert.equal(aim.update(1 / 72, 0, idle), 'release');
  // A quick pinch is a press, not a teleport.
  assert.equal(aim.update(1 / 72, 0, { ...idle, start: true, active: true }), 'idle');
  assert.equal(aim.update(0.1, 0, { ...idle, active: true }), 'idle');
  assert.equal(aim.update(1 / 72, 0, { ...idle, end: true }), 'cancel');
  // A held free pinch aims, and its release teleports.
  aim.update(1 / 72, 0, { ...idle, start: true, active: true });
  assert.equal(aim.update(0.2, 0, { ...idle, active: true }), 'idle');
  assert.equal(aim.update(0.2, 0, { ...idle, active: true }), 'aiming');
  assert.equal(aim.update(1 / 72, 0, { ...idle, end: true }), 'release');
  // A pinch that begins on a control is that control's press.
  aim.update(1 / 72, 0, { start: true, active: true, end: false, rayBusy: true });
  assert.equal(aim.update(1, 0, { ...idle, active: true }), 'idle');
  assert.equal(aim.update(1 / 72, 0, { ...idle, end: true }), 'idle');
});

test('head-relative sticks match the shared mapping without allocating; smooth turning is opt-in and signed like snap turns', () => {
  const out = { x: 0, z: 0, run: false };
  for (const [x, y, yaw, run] of [[0, -1, 0, false], [0.5, -0.5, 1.2, true], [0.1, 0.1, -2, false], [-1, 0.3, 3, true], [0.9, 0.9, 0.4, false]] as const) {
    const shared = headsetWalkIntent(x, y, yaw, run), ours = headsetIntentInto(out, x, y, yaw, run);
    assert.equal(ours, out);
    assert.ok(near(ours.x, shared.x, 1e-12) && near(ours.z, shared.z, 1e-12) && ours.run === shared.run);
  }
  assert.equal(smoothTurnRate(0.1), 0);
  assert.ok(smoothTurnRate(1) < 0, 'right turns clockwise, like a snap turn to the right');
  assert.ok(near(smoothTurnRate(-1), Math.PI / 2));
});

function fakeHost(accept = true) {
  const calls: string[] = [];
  const host: QuestWalkHost & { calls: string[]; walking: boolean } = {
    calls, walking: false,
    enterWalk() { calls.push('enter'); if (accept) host.walking = true; return accept; },
    leaveWalk() { calls.push('leave'); const was = host.walking; host.walking = false; return was; },
    teleportWalk(p) { calls.push(`teleport ${p.x},${p.z}`); return true; },
  };
  return host;
}
function fakeStage() {
  const calls: string[] = [];
  const stage = { calls, sequence: null as QuestWalkSequence | null,
    // The stage may rely on showingWalk already describing the new state (the environment's applyFrame does).
    showWalk: () => { calls.push('walk'); if (stage.sequence) assert.equal(stage.sequence.showingWalk, true); },
    showTable: () => { calls.push('table'); if (stage.sequence) assert.equal(stage.sequence.showingWalk, false); } };
  return stage;
}
const run = (sequence: QuestWalkSequence, seconds: number, fades: number[] = []) => { for (let t = 0; t < seconds; t += 1 / 72) fades.push(sequence.update(1 / 72)); return fades; };

test('sequence: fade out, swap while dark, fade in; teleport and leave the same way; refusals and outside endings never jump in view', () => {
  const host = fakeHost(), stage = fakeStage(), sequence = new QuestWalkSequence(host, stage);
  stage.sequence = sequence;
  assert.equal(sequence.requestTeleport({ x: 1, y: 0, z: 1 }), false, 'nothing to teleport before walking');
  assert.equal(sequence.requestEnter(), true);
  assert.deepEqual(host.calls, ['enter'], 'the controller validates at once');
  let fades = run(sequence, 0.1);
  assert.deepEqual(stage.calls, [], 'still the table while it darkens');
  assert.ok(fades.every((f, i) => i === 0 || f >= fades[i - 1]), 'darkens steadily');
  fades = run(sequence, 0.2);
  assert.deepEqual(stage.calls, ['walk'], 'the swap happens in the dark');
  assert.equal(fades.reduce((m, f) => Math.max(m, f), 0), 1);
  run(sequence, 0.4);
  assert.equal(sequence.phase, 'walking'); assert.equal(sequence.fade, 0); assert.equal(sequence.steering, true);
  assert.equal(sequence.requestTeleport({ x: 3, y: 0, z: -2 }), true);
  assert.equal(sequence.steering, false, 'no steering during the teleport fade');
  run(sequence, 0.5);
  assert.deepEqual(host.calls, ['enter', 'teleport 3,-2']);
  assert.equal(sequence.phase, 'walking');
  assert.equal(sequence.requestLeave(), true);
  run(sequence, 0.1);
  assert.equal(host.walking, true, 'the member walks until the view is dark');
  run(sequence, 0.5);
  assert.deepEqual(host.calls, ['enter', 'teleport 3,-2', 'leave']);
  assert.deepEqual(stage.calls, ['walk', 'table']);
  assert.equal(sequence.phase, 'table'); assert.equal(sequence.fade, 0);
  // Refused entry: nothing fades, nothing swaps.
  const refused = new QuestWalkSequence(fakeHost(false), fakeStage());
  assert.equal(refused.requestEnter(), false); assert.equal(refused.phase, 'table');
  // Walking ended by the controller (travel, another member, leaving exploration): dark at once, then the table.
  const h2 = fakeHost(), s2 = fakeStage(), q2 = new QuestWalkSequence(h2, s2);
  s2.sequence = q2;
  q2.requestEnter(); run(q2, 1);
  h2.walking = false;
  q2.update(1 / 72);
  assert.deepEqual(s2.calls, ['walk', 'table']);
  assert.ok(q2.fade > 0.9, 'the table appears under a dark view');
  run(q2, 1); assert.equal(q2.phase, 'table');
  // Pause finishes a half-done transition: no fade left over the view.
  const h3 = fakeHost(), s3 = fakeStage(), q3 = new QuestWalkSequence(h3, s3);
  s3.sequence = q3;
  q3.requestEnter(); run(q3, 0.1); q3.finish();
  assert.equal(q3.phase, 'walking'); assert.equal(q3.fade, 0); assert.deepEqual(s3.calls, ['walk']);
  q3.requestLeave(); run(q3, 0.05); q3.finish();
  assert.equal(q3.phase, 'table'); assert.equal(h3.walking, false);
  // Leaving before the swap returns straight to the table.
  const h4 = fakeHost(), s4 = fakeStage(), q4 = new QuestWalkSequence(h4, s4);
  q4.requestEnter(); run(q4, 0.05); q4.requestLeave(); run(q4, 1);
  assert.deepEqual(s4.calls, []); assert.equal(h4.walking, false); assert.equal(q4.phase, 'table');
});

function panelInput(changes: Partial<LegacyExplorationSnapshot> = {}, extra: Partial<Parameters<typeof walkPanelModel>[0]> = {}) {
  const snapshot = {
    enabled: true, available: true, unavailableReason: null, status: 'idle', selectedMember: 'm1', selectedMemberId: 'm1', destination: null,
    location: { x: 0, y: 0, z: 0 }, progress: 0, error: null, paused: false,
    members: [{ id: 'm1', name: 'Edda', status: 'available', role: 'representative', available: true }], destinations: [],
    walk: { available: true, active: false, running: false, reason: null, blocked: null }, ...changes,
  } as LegacyExplorationSnapshot;
  return { exploring: true, snapshot, comfort: QUEST_WALK_COMFORT_DEFAULTS, reducedMotion: false, paused: false, transitioning: false, ...extra };
}

test('walk panel: offered only while exploring with a member; leave and comfort toggles while walking; reduced motion keeps them safe', () => {
  assert.equal(walkPanelModel(panelInput({}, { exploring: false })).visible, false);
  assert.equal(walkPanelModel(panelInput({ walk: undefined })).visible, false, 'environments without walk mode show nothing');
  const offer = walkPanelModel(panelInput());
  assert.equal(offer.visible, true);
  assert.deepEqual(offer.enter, { visible: true, enabled: true, label: COPY.walkMode.enterLabel('Edda') });
  assert.equal(offer.leave.visible, false);
  const unavailable = walkPanelModel(panelInput({ walk: { available: false, active: false, running: false, reason: COPY.walkMode.noGround, blocked: null } }));
  assert.equal(unavailable.enter.enabled, false); assert.equal(unavailable.status, COPY.walkMode.noGround);
  const walking = walkPanelModel(panelInput({ walk: { available: true, active: true, running: true, reason: null, blocked: 'edge' } }));
  assert.equal(walking.walking, true);
  assert.equal(walking.enter.visible, false);
  assert.deepEqual(walking.leave, { visible: true, enabled: true, label: COPY.walkMode.leave });
  assert.equal(walking.vignette.label, COPY.walkMode.headset.vignetteOn);
  assert.equal(walking.turn.label, COPY.walkMode.headset.snapTurn);
  assert.equal(walking.status, COPY.walkMode.blocked.edge);
  assert.ok(walking.hints.includes(COPY.walkMode.headset.leave));
  const reduced = walkPanelModel(panelInput({ walk: { available: true, active: true, running: false, reason: null, blocked: null } }, { reducedMotion: true, comfort: { vignette: false, smoothTurn: true } }));
  assert.equal(reduced.vignette.enabled, false); assert.equal(reduced.vignette.label, COPY.walkMode.headset.vignetteOn);
  assert.equal(reduced.turn.label, COPY.walkMode.headset.snapTurn);
  assert.ok(reduced.hints.includes(COPY.walkMode.headset.reducedMotion));
  const paused = walkPanelModel(panelInput({ walk: { available: true, active: true, running: false, reason: null, blocked: null } }, { paused: true }));
  assert.equal(paused.leave.enabled, false, 'paused: Resume first');
});

test('a whole walk on the Quest Bannerhold: enter at the member, walk, snap turn, teleport, leave at the nearest safe node; no save, no storage', () => {
  const touched: string[] = [];
  const spy = new Proxy({}, { get(_t, key) { touched.push(String(key)); return () => null; } });
  const saved = { localStorage: (globalThis as Record<string, unknown>).localStorage, indexedDB: (globalThis as Record<string, unknown>).indexedDB };
  Object.assign(globalThis, { localStorage: spy, indexedDB: spy });
  try {
    const state = environmentFixture('founded'), before = JSON.stringify(state);
    const build = buildBannerhold({ state, quality: 'quest' });
    const mini = prepareQuestMiniature(build, 0);
    const routes = bannerholdRoutes(state, mini.colliders, settlementBlueprint(state.nationId), settlementHeight, (x, z) => x < settlementShore(z) ? AUTUMN_WATER_LEVEL : NaN);
    const t0 = performance.now();
    const source = routeWalkSource({ graph: routes.graph, groundAt: settlementHeight, colliders: mini.colliders,
      dryAt: (x, z) => !(x < settlementShore(z) && settlementHeight(x, z) < AUTUMN_WATER_LEVEL + .05) })!;
    assert.ok(source, 'the Quest Bannerhold has a walk source');
    const world = createBvhWalkWorld(T, MeshBVH, source.geometry)!;
    const buildMs = performance.now() - t0;
    const frame = miniatureFrame(mini.vr, 'seated', 0);
    const area = combineWalkAreas([source.area], [tabletopWalkArea(frame)]);
    const controller = new SceneExplorationController(state);
    controller.configure(state, routes);
    controller.configureWalk({ world, area });
    controller.setEnabled(true);
    const start = controller.getSnapshot().location!;
    assert.equal(area.contains(start.x, start.z), true, `the member starts on table-top land (${start.x.toFixed(1)}, ${start.z.toFixed(1)})`);
    const stage = { walk: 0, table: 0 };
    const sequence = new QuestWalkSequence(controller, { showWalk: () => { stage.walk++; }, showTable: () => { stage.table++; } });
    assert.equal(sequence.requestEnter(), true);
    run(sequence, 0.6);
    assert.equal(sequence.phase, 'walking'); assert.equal(stage.walk, 1);
    const offset = { x: -mini.vr.displayCenter[0], y: -mini.vr.datumY, z: -mini.vr.displayCenter[1] };
    const eye = mini.vr.standing.eyeHeight;
    let yaw = frame.yaw;
    const intent = { x: 0, z: 0, run: false }, pose = createWorldPose();
    // Walk where the head looks for a while, turning 30 degrees now and then, like the headset loop.
    for (let i = 0; i < 72 * 8; i++) {
      if (i % 144 === 143) yaw += Math.PI / 6;
      const headYaw = -yaw; // the viewer keeps looking straight ahead (anchor -Z) while the world turns
      headsetIntentInto(intent, 0.2, -1, headYaw, i % 300 > 150);
      const walked = controller.stepWalk(intent, 1 / 72)!;
      walkWorldPose({ x: walked.position.x, y: walked.visualY, z: walked.position.z }, yaw, eye, offset, pose);
      const feet = poseToAnchor(pose, offset, { x: walked.position.x, y: walked.visualY, z: walked.position.z });
      assert.ok(near(feet.x, 0, 1e-6) && near(feet.y, -eye, 1e-6) && near(feet.z, 0, 1e-6), 'the world keeps the member under the viewer');
      assert.equal(area.contains(walked.position.x, walked.position.z), true, 'never leaves the shown land');
      assert.ok(walked.position.y > -50 && Number.isFinite(walked.position.y), 'never falls');
    }
    const walked = controller.getSnapshot().location!;
    assert.ok(Math.hypot(walked.x - start.x, walked.z - start.z) > 3, 'the member moved');
    // Teleport a few metres along a walkway: aim, validate, fade, land.
    const network = compileRouteNetwork(routes.graph, routes.safety);
    assert.ok(network.ok); if (!network.ok) return;
    const validator = new TeleportValidator();
    let target = null;
    for (const p of network.network.points.values()) {
      if (Math.hypot(p.x - walked.x, p.z - walked.z) < 4 || !area.contains(p.x, p.z)) continue;
      target = validator.validate(world, area, p.x, p.y, p.z); validator.reset();
      if (target) break;
    }
    assert.ok(target, 'some walkway point is a valid landing');
    assert.equal(sequence.requestTeleport(target!), true);
    run(sequence, 0.5);
    const landed = controller.getSnapshot().location!;
    assert.ok(near(landed.x, target!.x, 1e-6) && near(landed.z, target!.z, 1e-6), 'landed where aimed');
    assert.equal(controller.teleportWalk({ x: 1e5, y: 0, z: 1e5 }), false, 'an invalid point never moves the member');
    const expected = walkReturnNode(network.network, landed);
    assert.equal(sequence.requestLeave(), true);
    run(sequence, 0.7);
    assert.equal(sequence.phase, 'table'); assert.equal(stage.table, 1);
    const back = controller.getSnapshot();
    assert.equal(back.walk?.active, false);
    const node = network.network.points.get(expected!)!;
    assert.deepEqual(back.location, { x: node.x, y: node.y, z: node.z }, 'back on the nearest safe authored node');
    assert.equal(JSON.stringify(state), before, 'house state unchanged');
    assert.ok(buildMs < 20000, `collision world built once (${buildMs.toFixed(0)} ms here)`);
    controller.dispose();
  } finally {
    Object.assign(globalThis, saved);
  }
  assert.deepEqual(touched, [], 'walking never touches storage');
});

test('shared with House Ealdholt\'s walk: an extra landing rule, rechecked on release; the vignette\'s easing and the arc\'s colours unchanged', () => {
  const world = syntheticWorld(), area = rectangleWalkArea(-15, -15, 9, 15);
  let blocked = false;
  const validator = new TeleportValidator(0.05, {}, () => !blocked);
  assert.ok(validator.validate(world, area, 0, 0, 4), 'the shared rule, and the extra one, accept');
  blocked = true;
  assert.ok(validator.validate(world, area, 0, 0, 4), 'cached while the arc holds still');
  assert.equal(validator.recheck(), false, 'checked again on release');
  validator.reset();
  assert.equal(validator.validate(world, area, 0, 0, 4), null, 'refused by the extra rule');
  // Without the extra rule nothing changes for the fallback walk.
  const plain = new TeleportValidator();
  assert.ok(plain.validate(world, area, 0, 0, 4) && plain.recheck());
  // The easing the fallback walk always used.
  for (const [v, target, dt] of [[0, 0.33, 1 / 72], [0.6, 0, 1 / 60], [0.01, 0, 0.1], [0.5, 0.75, 0.05]]) {
    let old = v + (target - v) * (1 - Math.exp(-dt * 10)); if (old < 0.002) old = 0;
    assert.equal(easeVignette(v, target, dt), old);
  }
  assert.deepEqual({ ...TELEPORT_ARC_COLOURS }, { valid: '#f0c060', invalid: '#c0503c' });
});
