import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferGeometry, Group, Line, Matrix4, Mesh, Points, PointsMaterial, Vector3 } from '@iwsdk/core';
import { createEmergencyActionVisuals, emergencyBucketPose0, emergencyPropSocket, emergencyWorkpieceSocket, type EmergencyActionVisualRecord,
  type EmergencyHeldProp, type EmergencyActionStation } from './emergency-action-visuals';
import type { ResidentAnimationEvent, ResidentAnimationExecutionSnapshot } from '../../../../shared/legacy/aethelgard/characters/resident-animation-execution';

function fixture(repair = false) {
  const scene = new Group(), source = new Group(), placement = new Group(), model = new Group(), hand = new Group(), prop = new Group();
  scene.add(source); source.add(placement); placement.add(model); model.add(hand); hand.add(prop); hand.position.y = 1;
  const sourceActor = new Group(); sourceActor.name = 'actual-source-mesh'; source.add(sourceActor);
  const execution: ResidentAnimationExecutionSnapshot = { ownerId: 'resident-a', requestId: 3, requestedMotion: repair ? 'work' : 'walk',
    clipId: repair ? 'work_hammer_bench' : 'carry_bucket_walk', state: 'playing', hold: 'none',
    timeSeconds: .64, evaluatedTimeSeconds: .64, loop: 0, lastOutcome: null, lastOutcomeMotion: null, lastOutcomeRequestId: null,
    markerEvents: 1, lifecycleEvents: 2, droppedEvents: 0 };
  const actor = { residentId: 'resident-a', model, activeMotion: execution.requestedMotion, animationExecution: execution, status: 'ready' as const, fadingFrom: null };
  const proof: EmergencyHeldProp = { residentId: 'resident-a', rigId: 'verified-rig@sha', sourceAssetId: 'verified-kit@sha',
    clipId: execution.clipId!, actor, kind: repair ? 'repair-tool' : 'bucket', node: prop,
    point: repair ? [0, -.04, -.28] : [0, -.165, -.0015], radiusMetres: repair ? .025 : .085, completeEnvelopeQualified: true };
  const station: EmergencyActionStation = { id: 'station-a', sourceId: 'site-a', frame: source, sourceActor,
    kind: repair ? 'repair-surface' : 'fire-surface', position: repair ? [0, .96, -.28] : [0, .5, -.0015],
    residentStandPosition: [0, 0, 0], maxStandDistanceMetres: .15, maxToolReachMetres: .65, clearanceQualified: true,
    transferBounds: { min: [-.2, .3, -.5], max: [.2, 1.2, .3] } };
  const event: ResidentAnimationEvent = { ownerId: 'resident-a', requestId: 3, motion: 'work', clipId: 'work_hammer_bench', kind: 'marker',
    state: 'playing', seconds: .64, loop: 0, hold: 'none', markerId: 'impactSeconds:0', markerName: 'impactSeconds', markerKind: 'contact' };
  const record: EmergencyActionVisualRecord = { residentId: 'resident-a', incidentId: 'incident-a', qualified: true,
    phase: repair ? 'repairing' : 'delivering-water', waterUnits: repair ? 0 : 1, prop: proof,
    stationId: 'station-a', contactSourceActor: sourceActor.name, station, contactEvent: repair ? event : null };
  const effects = createEmergencyActionVisuals({ maxResidents: 2 }); source.add(effects.object);
  const update = (change: Partial<EmergencyActionVisualRecord> = {}, time = 1, paused = false, reducedMotion = false) =>
    effects.update({ clockSeconds: time, paused, reducedMotion, residents: [{ ...record, ...change }] });
  return { scene, source, placement, model, hand, prop, proof, actor, execution, station, sourceActor, record, event, effects, update };
}
function near(actual: Vector3, expected: Vector3) { assert.ok(actual.distanceTo(expected) < 1e-6, `${actual.toArray()} != ${expected.toArray()}`); }

test('water belongs to the factual carrier phase and current evaluated held bucket, not a nearby actor', () => {
  const f = fixture();
  f.update(); assert.equal(f.effects.diagnostics.waterSurfaces, 1); assert.equal(f.effects.diagnostics.sourceTransfers, 1);
  for (const change of [{ qualified: false }, { phase: 'held' as const }, { phase: 'evacuating' as const }, { waterUnits: 0 },
    { prop: null }, { residentId: 'other' }, { prop: { ...f.proof, clipId: 'idle' } },
    { prop: { ...f.proof, actor: { ...f.actor, status: 'unavailable-motion' as const } } }]) {
    f.update(change); assert.equal(f.effects.diagnostics.waterSurfaces, 0); assert.equal(f.effects.diagnostics.sourceTransfers, 0);
  }
  f.prop.visible = false; f.update(); assert.equal(f.effects.diagnostics.waterSurfaces, 0);
  f.prop.visible = true; f.model.remove(f.hand); f.source.add(f.hand); f.update(); assert.equal(f.effects.diagnostics.waterSurfaces, 0);
  f.effects.dispose();
});

test('source contact rejects wrong identity, wrong stand, corridor clipping, detached frames, excessive reach and uphill spills', () => {
  const f = fixture();
  const invalid = [{ stationId: 'other' }, { contactSourceActor: 'other' }, { station: { ...f.station, sourceActor: new Group() } },
    { station: { ...f.station, residentStandPosition: [1, 0, 0] as const } },
    { station: { ...f.station, transferBounds: { min: [0, 0, 0] as const, max: [.01, 1, .01] as const } } },
    { station: { ...f.station, position: [1, .5, 0] as const, maxToolReachMetres: 4 } },
    { station: { ...f.station, position: [0, .9, 0] as const } }];
  for (const change of invalid) { f.update(change); assert.equal(f.effects.diagnostics.sourceTransfers, 0); }
  f.update({ phase: 'drawing-water', waterUnits: 0, station: { ...f.station, kind: 'water-source' } });
  assert.equal(f.effects.diagnostics.sourceTransfers, 1); assert.equal(f.effects.diagnostics.waterSurfaces, 0);
  f.placement.position.x = .2; f.update(); assert.equal(f.effects.diagnostics.sourceTransfers, 0); f.effects.dispose();
});

test('bucket surface, spill endpoints and particle offsets retain source metres through rotated/scaled parents', () => {
  const f = fixture(); f.source.position.set(4, 2, -7); f.source.rotation.y = .9; f.source.scale.setScalar(.17);
  const effectParent = new Group(); effectParent.position.set(-3, 6, 2); effectParent.rotation.y = -.3; effectParent.scale.setScalar(.7);
  f.scene.add(effectParent); effectParent.add(f.effects.object); f.effects.object.position.set(2, 1, -1); f.effects.object.rotation.z = .1;
  f.update(); f.scene.updateMatrixWorld(true);
  const surface = f.effects.object.getObjectByName('Existing held bucket water') as Mesh;
  near(surface.getWorldPosition(new Vector3()), f.prop.localToWorld(new Vector3().fromArray(f.proof.point)));
  const line = f.effects.object.getObjectByName('Qualified controlled water spill') as Line, p = line.geometry.getAttribute('position');
  near(line.localToWorld(new Vector3().fromBufferAttribute(p, 0)), f.prop.localToWorld(new Vector3().fromArray(f.proof.point)));
  near(line.localToWorld(new Vector3().fromBufferAttribute(p, p.count - 1)), f.source.localToWorld(new Vector3().fromArray(f.station.position)));
  const drops = f.effects.object.getObjectByName('Source contact water droplets') as Points, dp = drops.geometry.getAttribute('position');
  assert.ok(Math.abs((drops.material as PointsMaterial).size - .025 * .17) < 1e-8, 'point sprite size follows source-frame scale');
  const local = f.source.worldToLocal(drops.localToWorld(new Vector3().fromBufferAttribute(dp, 2)));
  assert.ok(local.distanceTo(new Vector3().fromArray(f.station.position)) < .08, 'droplet envelope is in source metres');
  f.effects.dispose();
});

test('paused water freezes and reduced motion keeps static source contact without motion particles', () => {
  const f = fixture(); f.update({}, 1);
  const drops = f.effects.object.getObjectByName('Source contact water droplets') as Points;
  const before = Array.from(drops.geometry.getAttribute('position').array);
  f.update({}, 20, true); assert.deepEqual(Array.from(drops.geometry.getAttribute('position').array), before);
  f.update({}, 20, false, true); assert.equal(drops.visible, false); assert.equal(f.effects.diagnostics.sourceTransfers, 1);
  f.effects.dispose();
});

test('repair contact needs a current matching authored event and actual tip contact; a retained event cannot replay', () => {
  const f = fixture(true); f.update(); assert.equal(f.effects.diagnostics.repairContacts, 1);
  f.update({}, 1.1); assert.equal(f.effects.diagnostics.repairContacts, 1);
  f.update({}, 1.3); assert.equal(f.effects.diagnostics.repairContacts, 0);
  f.update({ incidentId: 'new', contactEvent: { ...f.event, requestId: 2 } }, 2); assert.equal(f.effects.diagnostics.repairContacts, 0);
  f.update({ incidentId: 'new', station: { ...f.station, position: [0, .7, -.28] } }, 2); assert.equal(f.effects.diagnostics.repairContacts, 0);
  f.update({}, 3, false, true); assert.equal(f.effects.diagnostics.repairContacts, 0);
  f.update({}, 3, true); assert.equal(f.effects.diagnostics.repairContacts, 0); f.effects.dispose();
});

test('bounded pool deduplicates residents and disposal releases only effect-owned resources once', () => {
  const f = fixture(); const propMatrix = f.prop.matrix.clone(), placementMatrix = f.placement.matrix.clone();
  f.effects.update({ clockSeconds: 1, paused: false, reducedMotion: false, residents: [f.record, f.record, f.record] });
  assert.equal(f.effects.diagnostics.activeResidents, 1); assert.equal(f.effects.diagnostics.sourceTransfers, 1);
  assert.ok(f.prop.matrix.equals(propMatrix)); assert.ok(f.placement.matrix.equals(placementMatrix));
  const owned = new Set<BufferGeometry>(); let releases = 0;
  f.effects.object.traverse(n => { if (n instanceof Mesh || n instanceof Line || n instanceof Points) owned.add(n.geometry); });
  for (const geometry of owned) geometry.addEventListener('dispose', () => releases++);
  f.effects.dispose(); f.effects.dispose(); f.update(); assert.equal(releases, owned.size); assert.equal(f.effects.object.parent, null);
  assert.equal(f.prop.parent, f.hand); assert.equal(f.sourceActor.parent, f.source); assert.equal(f.effects.diagnostics.activeResidents, 0);
  assert.throws(() => createEmergencyActionVisuals({ maxResidents: 33 }));
});

test('socket contracts reject another asset version and preserve the published tool axes', () => {
  const everyday = '7136c2a4f0e88504352021ef81444deccdd21c47431de2ebdcf207cdd63626bc';
  const craft = '9295ac763d90a7622b90d32f7d7f6e590a627481984f5680e5cd4932b6895873';
  assert.equal(emergencyPropSocket('bucket', craft), null); assert.equal(emergencyPropSocket('bucket', 'other'), null);
  assert.deepEqual(emergencyPropSocket('hammer-small', craft)?.point, [0, -.04, -.28]);
  assert.deepEqual(emergencyPropSocket('chisel', craft)?.point, [0, .16, 0]);
  assert.equal(emergencyPropSocket('bucket', everyday)?.radiusMetres, .085);
  assert.ok(new Matrix4().makeTranslation(0, 1, 0).elements.every(Number.isFinite));
  const workplace = 'e0fba22ea8442981124d53973427a37849c638d015c2de16288c53fcad394548';
  assert.equal(emergencyWorkpieceSocket('stone-block', craft), null);
  assert.equal(emergencyWorkpieceSocket('other', workplace), null);
  assert.deepEqual(emergencyWorkpieceSocket('stone-block', workplace)?.point, [0, .96, 0]);
  assert.deepEqual(emergencyWorkpieceSocket('stone-block', workplace)?.impactSeconds, [.6, 1.2, 1.8, 2.4]);
});

test('construction equipment outside the village source hierarchy requires exact current actor, published source and placed contact', () => {
  const f = fixture(true), piece = new Group(); piece.name = 'prop_stone_block'; piece.position.z = -.28; f.model.add(piece);
  // Character presentation and original village source have separate parents.
  f.scene.add(f.placement);
  const sourceAssetId = 'crowd-v1/props/crowd-props-workplace-v1.glb@e0fba22ea8442981124d53973427a37849c638d015c2de16288c53fcad394548';
  Object.assign(f.execution, { clipId: 'work_chisel', evaluatedTimeSeconds: .6 });
  const prop = { ...f.proof, clipId: 'work_chisel' }, workpiece = { residentId: 'resident-a', sourceAssetId,
    clipId: 'work_chisel', node: piece, actor: f.actor, point: [0, .96, 0] as const, radiusMetres: .08 };
  const station = { ...f.station, sourceId: sourceAssetId, sourceActor: piece, workpiece };
  const event = { ...f.event, clipId: 'work_chisel', seconds: .6 };
  const change = { prop, station, contactSourceActor: piece.name, contactEvent: event };
  f.update(change); assert.equal(f.effects.diagnostics.repairContacts, 1);
  const invalid = [
    { ...station, workpiece: undefined },
    { ...station, sourceId: 'different source' },
    { ...station, workpiece: { ...workpiece, sourceAssetId: 'other@sha' } },
    { ...station, workpiece: { ...workpiece, actor: { ...f.actor } } },
    { ...station, workpiece: { ...workpiece, point: [0, .86, 0] as const } },
    { ...station, workpiece: { ...workpiece, clipId: 'idle' } },
    { ...station, position: [0, .96, -.25] as const },
  ];
  for (const wrong of invalid) { f.update({ ...change, station: wrong, incidentId: 'fresh' }, 2); assert.equal(f.effects.diagnostics.repairContacts, 0); }
  piece.visible = false; f.update({ ...change, incidentId: 'hidden' }, 3); assert.equal(f.effects.diagnostics.repairContacts, 0);
  piece.visible = true; f.scene.add(piece); f.update({ ...change, incidentId: 'detached' }, 4); assert.equal(f.effects.diagnostics.repairContacts, 0);
  f.effects.dispose();
});

test('a source-qualified well rope follows measured bends from the actual handle and rejects a stale pose or route', () => {
  const f = fixture(), everyday = '7136c2a4f0e88504352021ef81444deccdd21c47431de2ebdcf207cdd63626bc';
  const socket = emergencyPropSocket('bucket', everyday)!, handle = socket.handlePoint!;
  const prop = { ...f.proof, handlePoint: handle, sourceAssetId: 'crowd-v1/props/crowd-props-everyday-v1.glb@' + everyday };
  const station: EmergencyActionStation = { ...f.station, kind: 'water-source', maxToolReachMetres: 2,
    sourceStartPoint: [handle[0], 1 + handle[1], handle[2]], sourceWaypoints: [[handle[0], 1.05, .1], [0, 1.05, -.0015]] };
  const change = { prop, station, phase: 'drawing-water' as const, waterUnits: 0 };
  f.update(change); assert.equal(f.effects.diagnostics.sourceTransfers, 1); f.scene.updateMatrixWorld(true);
  const rope = f.effects.object.getObjectByName('Qualified well rope') as Line, positions = rope.geometry.getAttribute('position');
  assert.equal(rope.geometry.drawRange.count, 4);
  near(rope.localToWorld(new Vector3().fromBufferAttribute(positions, 0)), f.prop.localToWorld(new Vector3().fromArray(handle)));
  near(rope.localToWorld(new Vector3().fromBufferAttribute(positions, 1)), f.source.localToWorld(new Vector3().fromArray(station.sourceWaypoints![0])));
  const invalid = [
    { ...station, sourceStartPoint: undefined }, { ...station, sourceStartPoint: [0, .9, 0] as const },
    { ...station, sourceWaypoints: [[NaN, 1, 0] as const] }, { ...station, sourceWaypoints: [[0, 2, 0] as const] },
    { ...station, sourceWaypoints: Array(4).fill([0, 1, 0]) }, { ...station, maxToolReachMetres: .65 },
  ];
  for (const wrong of invalid) { f.update({ ...change, station: wrong }); assert.equal(f.effects.diagnostics.sourceTransfers, 0); }
  f.update({ ...change, prop: { ...prop, sourceAssetId: 'other' } }); assert.equal(f.effects.diagnostics.sourceTransfers, 0);
  f.prop.position.x = .03; f.update(change); assert.equal(f.effects.diagnostics.sourceTransfers, 0); f.effects.dispose();
  assert.equal(emergencyBucketPose0('unknown', {}), null); assert.equal(emergencyBucketPose0('ealdholt-brewster', {}), null);
});
