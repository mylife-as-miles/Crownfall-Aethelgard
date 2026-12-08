import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, BoxGeometry, BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Vector3, type Object3D } from '@iwsdk/core';
import { createEaldholtFarSurroundBridge, readEaldholtFarProjectionPacket } from './far-surround';
import { createEaldholtRiverValley } from './river-valley';
import { createEaldholtBankLandform } from './bank-landform';
import { createEaldholtCoastalContinuity } from './coastal-continuity';
import { createEaldholtOuterContinuation } from './outer-continuation';
import { createEaldholtFarGeography } from '../../../../shared/legacy/aethelgard/environment/far-surround';
import type { EaldholtContinuityBounds } from '../../../../shared/legacy/aethelgard/environment/coastal-continuity';

function fixture() {
  const root = new Group(), ground = new PlaneGeometry(150, 150, 12, 12).rotateX(-Math.PI / 2), material = new MeshStandardMaterial();
  const terrain = new Mesh(ground, material); terrain.name = 'LandscapeComponent_0'; terrain.position.set(25, 2, 25); root.add(terrain);
  const actorGeometry = new BoxGeometry(2, 12, 2), actor = new InstancedMesh(actorGeometry, material, 2);
  actor.setMatrixAt(0, new Matrix4().makeTranslation(20, 8, 20)); actor.setMatrixAt(1, new Matrix4().makeTranslation(150, 10, 15)); actor.count = 1; root.add(actor);
  const profile = 'quest' as const, valley = createEaldholtRiverValley(root, undefined, { profile }); root.add(valley.object);
  const bank = createEaldholtBankLandform(root, valley.object, null, { profile });
  const continuity = createEaldholtCoastalContinuity(root, valley.object, bank, { profile });
  const outer = createEaldholtOuterContinuation(root, valley.object, { profile }); valley.object.add(outer.object);
  return { root, terrain, ground, actor, valley, outer,
    dispose() { outer.dispose(); continuity.dispose(); bank.dispose(); valley.dispose(); ground.dispose(); actorGeometry.dispose(); material.dispose(); } };
}
function solids(root: Object3D): EaldholtContinuityBounds {
  root.updateWorldMatrix(true, true);
  const box = new Box3(), point = new Vector3(), instance = new Matrix4(), frame = new Matrix4();
  root.traverse(o => {
    if (!(o instanceof Mesh)) return;
    const p = o.geometry.getAttribute('position'), count = o instanceof InstancedMesh ? o.instanceMatrix.count : 1;
    for (let copy = 0; copy < count; copy++) {
      if (o instanceof InstancedMesh) { o.getMatrixAt(copy, instance); frame.multiplyMatrices(o.matrixWorld, instance); } else frame.copy(o.matrixWorld);
      for (let i = 0; i < p.count; i++) box.expandByPoint(point.fromBufferAttribute(p, i).applyMatrix4(frame));
    }
  });
  return { min: [box.min.x, box.min.y, box.min.z], max: [box.max.x, box.max.y, box.max.z] };
}
function graph(root: Object3D) {
  const entries: { object: Object3D; parent: Object3D | null; children: Object3D[]; geometry?: unknown; bounds?: unknown; data?: unknown; instances?: number[]; count?: number }[] = [];
  root.traverse(o => entries.push({ object: o, parent: o.parent, children: [...o.children], ...(o instanceof Mesh ? {
    geometry: o.geometry, bounds: o.geometry.boundingBox, data: { index: o.geometry.index ? Array.from(o.geometry.index.array) : null,
      attributes: Object.fromEntries(Object.entries(o.geometry.attributes).map(([key, a]) => [key, Array.from((a as BufferAttribute).array)])) },
    ...(o instanceof InstancedMesh ? { instances: Array.from(o.instanceMatrix.array), count: o.count } : {}) } : {}) }));
  return entries;
}

test('reading the non-solid field leaves source buffers, hierarchy and all HIGH solid bounds exact', () => {
  const f = fixture(), localBounds = solids(f.root), before = graph(f.root), packet = readEaldholtFarProjectionPacket(f.root, f.valley.object, localBounds);
  assert.deepEqual(graph(f.root), before); assert.deepEqual(solids(f.root), localBounds);
  assert.ok(localBounds.max[0] >= 151, 'complete HIGH actor is measured despite its reduced current count');
  assert.deepEqual(packet.localBounds, localBounds); assert.notEqual(packet.localBounds, localBounds);
  assert.notEqual(packet.localBounds.min, localBounds.min); assert.notEqual(packet.localBounds.max, localBounds.max);
  assert.ok(packet.geography.riverFarX > localBounds.max[0]);
  assert.equal(f.root.children.some(o => o.userData.crownfallFarSurround), false);
  f.dispose();
});

test('packet matches the canonical original-plus-outer coast and actual paired river', () => {
  const f = fixture(), localBounds = solids(f.root), packet = readEaldholtFarProjectionPacket(f.root, f.valley.object, localBounds);
  const original = f.valley.object.children.find(o => /open sea surface/.test(o.name)) as Mesh;
  const outer = f.outer.object.children.find(o => /western open sea continuation/.test(o.name)) as Mesh;
  const channel = f.valley.object.children.find(o => /regional river surface/.test(o.name)) as Mesh;
  const seaPositions = Float64Array.from([original, outer].flatMap(m => Array.from(m.geometry.getAttribute('position').array)));
  const expected = createEaldholtFarGeography({ seaPositions, channelPositions: channel.geometry.getAttribute('position').array,
    sourceEnvelope: { minX: -50, maxX: 100, minZ: -50, maxZ: 100 }, riverFarX: localBounds.max[0] + 2000 });
  assert.deepEqual(packet.geography, expected);
  assert.ok(seaPositions.length > original.geometry.getAttribute('position').array.length, 'canonical intake includes the existing outer sea as well');
  f.dispose();
});

test('display pitch, yaw and .02 scale cancel while focus and physical bounds stay local', () => {
  const f = fixture(), localBounds = solids(f.root), baseline = readEaldholtFarProjectionPacket(f.root, f.valley.object, localBounds);
  f.root.scale.setScalar(.02); f.root.position.set(3, 1.8, -2); f.root.rotation.set(.5, 1.2, .05);
  const worldBefore = solids(f.root), graphBefore = graph(f.root), transformed = readEaldholtFarProjectionPacket(f.root, f.valley.object, localBounds);
  assert.deepEqual(graph(f.root), graphBefore); assert.deepEqual(solids(f.root), worldBefore);
  assert.deepEqual(transformed.localBounds, baseline.localBounds);
  assert.deepEqual(transformed.geography.coastSamples, baseline.geography.coastSamples);
  assert.deepEqual(transformed.geography.channelSamples, baseline.geography.channelSamples);
  const tolerance = 1e-10;
  for (const key of ['minX', 'maxX', 'minZ', 'maxZ'] as const)
    assert.ok(Math.abs(transformed.geography.sourceEnvelope[key] - baseline.geography.sourceEnvelope[key]) <= tolerance, `source frame ${key} cancellation within ${tolerance}m`);
  assert.equal(transformed.geography.seaLevel, baseline.geography.seaLevel);
  assert.equal(transformed.geography.riverFarX, baseline.geography.riverFarX);
  assert.ok(worldBefore.max.every((max, axis) => max - worldBefore.min[axis] < 25), 'virtual geography does not enlarge the physical miniature');
  f.dispose();
});

test('missing owners, malformed frame and incomplete actual surfaces are rejected', () => {
  const f = fixture(), localBounds = solids(f.root), children = f.root.children.length;
  assert.throws(() => readEaldholtFarProjectionPacket(new Group(), f.valley.object, localBounds), /belong/);
  const marker = f.valley.object.userData.crownfallRiverValley;
  f.valley.object.userData.crownfallRiverValley = { profile: 'desktop' };
  assert.throws(() => readEaldholtFarProjectionPacket(f.root, f.valley.object, localBounds), /Quest frame/);
  f.valley.object.userData.crownfallRiverValley = marker;
  assert.throws(() => readEaldholtFarProjectionPacket(f.root, f.valley.object, { min: [0, 0, 0], max: [NaN, 1, 1] }), /Quest frame/);
  assert.throws(() => readEaldholtFarProjectionPacket(f.root, f.valley.object, { min: [1, 0, 0], max: [0, 1, 1] }), /Quest frame/);
  f.valley.object.remove(f.outer.object);
  assert.throws(() => readEaldholtFarProjectionPacket(f.root, f.valley.object, localBounds), /completed local outer/); f.valley.object.add(f.outer.object);
  f.terrain.name = 'MissingSource';
  assert.throws(() => readEaldholtFarProjectionPacket(f.root, f.valley.object, localBounds), /terrain is missing/); f.terrain.name = 'LandscapeComponent_0';
  const channel = f.valley.object.children.find(o => /regional river surface/.test(o.name)) as Mesh;
  f.valley.object.remove(channel); assert.throws(() => readEaldholtFarProjectionPacket(f.root, f.valley.object, localBounds), /existing river/); f.valley.object.add(channel);
  const sea = f.valley.object.children.find(o => /open sea surface/.test(o.name)) as Mesh, positions = sea.geometry.getAttribute('position');
  sea.geometry.setAttribute('position', new BufferAttribute(new Float32Array(8), 2));
  assert.throws(() => readEaldholtFarProjectionPacket(f.root, f.valley.object, localBounds), /complete surface positions/);
  const invalid = positions.clone(); invalid.setX(0, NaN); sea.geometry.setAttribute('position', invalid);
  assert.throws(() => readEaldholtFarProjectionPacket(f.root, f.valley.object, localBounds), /Invalid far sea stage/); sea.geometry.setAttribute('position', positions);
  assert.equal(f.root.children.length, children); f.dispose();
});

test('only local clipped bridge solids are installed, with original materials and complete unchanged bounds', context => {
  const f = fixture(), localBounds = solids(f.root), source = graph(f.root), canonical = readEaldholtFarProjectionPacket(f.root, f.valley.object, localBounds);
  const bridge = createEaldholtFarSurroundBridge(f.root, f.valley.object, { localBounds });
  assert.deepEqual(graph(f.root), source); assert.equal(bridge.object.parent, null);
  assert.deepEqual(bridge.localBounds, localBounds); assert.deepEqual(bridge.projectionPacket.localBounds, localBounds);
  const semantic = ({ riverFarX: _coverageOnly, ...field }: typeof canonical.geography) => field;
  assert.deepEqual(semantic(bridge.projectionPacket.geography), semantic(canonical.geography));
  assert.ok(bridge.triangles > 0 && bridge.triangles <= 512); assert.ok(bridge.bufferBytes <= 32 * 1024); assert.equal(bridge.extraTextureBytes, 0);
  assert.equal(bridge.object.children.length, bridge.drawCalls);
  const [land, river, sea] = f.valley.object.children as Mesh[], arrays = new Set<ArrayBufferView>(), point = new Vector3(), owned = new Box3();
  let triangles = 0, disposals = 0, borrowedDisposals = 0;
  for (const m of new Set([land.material, river.material, sea.material])) if (!Array.isArray(m)) m.addEventListener('dispose', () => borrowedDisposals++);
  for (const entry of source) if (entry.object instanceof Mesh) entry.object.geometry.addEventListener('dispose', () => borrowedDisposals++);
  for (const mesh of bridge.object.children as Mesh[]) {
    assert.ok(mesh.geometry.index!.count > 0); triangles += mesh.geometry.index!.count / 3;
    for (const a of Object.values(mesh.geometry.attributes)) arrays.add((a as BufferAttribute).array); arrays.add(mesh.geometry.index!.array);
    assert.equal(mesh.material, /mainland/.test(mesh.name) ? land.material : /river/.test(mesh.name) ? river.material : sea.material);
    assert.equal(mesh.userData.crownfallFarSurround.localBridge, true); assert.equal(mesh.userData.crownfallFarSurroundBridge.localPlacementEligible, false);
    for (const name of ['uv1', 'uv2', 'uv3']) assert.equal(mesh.geometry.getAttribute(name), mesh.geometry.getAttribute('uv'));
    const p = mesh.geometry.getAttribute('position'); for (let i = 0; i < p.count; i++) {
      point.fromBufferAttribute(p, i); owned.expandByPoint(point);
      for (let axis = 0; axis < 3; axis++) assert.ok(Number.isFinite(point.getComponent(axis)) && point.getComponent(axis) >= localBounds.min[axis] - 1e-5 && point.getComponent(axis) <= localBounds.max[axis] + 1e-5);
    }
    mesh.geometry.addEventListener('dispose', () => disposals++);
  }
  assert.equal(triangles, bridge.triangles); assert.equal([...arrays].reduce((sum, a) => sum + a.byteLength, 0), bridge.bufferBytes);
  assert.deepEqual(bridge.bounds, { min: owned.min.toArray(), max: owned.max.toArray() });
  f.root.add(bridge.object); const after = solids(f.root);
  for (const end of ['min', 'max'] as const) for (let axis = 0; axis < 3; axis++) assert.ok(Math.abs(after[end][axis] - localBounds[end][axis]) <= 1e-5, 'all physical HIGH solids retain the old complete box');
  const expected = (bridge.object.children as Mesh[]).map(mesh => ({ positions: Array.from(mesh.geometry.getAttribute('position').array), indices: Array.from(mesh.geometry.index!.array) })), count = bridge.drawCalls;
  bridge.dispose(); bridge.dispose(); assert.equal(disposals, count); assert.equal(borrowedDisposals, 0);
  assert.deepEqual(graph(f.root), source);
  f.root.scale.setScalar(.02); f.root.rotation.set(.5, 1.2, .05); f.root.position.set(3, 1.8, -2);
  const worldBefore = solids(f.root), transformed = createEaldholtFarSurroundBridge(f.root, f.valley.object, { localBounds });
  assert.deepEqual((transformed.object.children as Mesh[]).map(mesh => ({ positions: Array.from(mesh.geometry.getAttribute('position').array), indices: Array.from(mesh.geometry.index!.array) })), expected);
  f.root.add(transformed.object); const worldAfter = solids(f.root);
  const tightGrowth = Math.max(...(['min', 'max'] as const).flatMap(end => worldAfter[end].map((value, axis) => Math.abs(value - worldBefore[end][axis]))));
  context.diagnostic(`Filling local-box corners changes the tight posed vertex AABB by ${tightGrowth}m; presentation retains the complete source-box carrier.`);
  for (const [pitch, yaw] of [[.5, 0], [.5, 1.2], [.5, Math.PI], [.1, 2.4], [.9, -1.8]]) {
    f.root.rotation.set(pitch, yaw, 0); const actual = solids(f.root);
    const carrier = new Box3(new Vector3(...localBounds.min), new Vector3(...localBounds.max)).applyMatrix4(f.root.matrixWorld).expandByScalar(1e-7);
    assert.ok(carrier.containsBox(new Box3(new Vector3(...actual.min), new Vector3(...actual.max))), 'every actual HIGH solid remains inside the unchanged transformed source-box carrier');
  }
  transformed.dispose(); f.dispose();
});
