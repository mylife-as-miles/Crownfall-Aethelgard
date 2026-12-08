import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from '@iwsdk/core';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { createVerifiedResidentPreviewCache, readNativeResidentSourceBounds } from './resident-preview-assets';
const asset = { file: 'resident.glb', url: 'http://127.0.0.1:8000/resident.glb', bytes: 32, sha256: 'a'.repeat(64) };
function fixture() {
  const world = {}, cached = new Map<string, GLTF>(), source = { scene: new Group(), animations: [] } as unknown as GLTF;
  let current = world, fetches = 0, parses = 0, revoked = 0, complete!: () => void;
  const gate = new Promise<void>(resolve => { complete = resolve; });
  const load = createVerifiedResidentPreviewCache({ currentWorld: () => current, cached: id => cached.get(id) ?? null,
    bytes: async () => { fetches++; return new ArrayBuffer(32); }, blob: () => 'blob:verified', revoke: () => { revoked++; },
    parse: async (_url, id) => { parses++; await gate; cached.set(id, source); return source; } });
  return { world, source, cached, load, complete, changeWorld: () => { current = {}; }, counts: () => ({ fetches, parses, revoked }) };
}
test('one world/content lease shares one exact-source parse; SDK template remains borrowed', async () => {
  const f = fixture(), a = f.load(f.world, 'actor', asset, new AbortController().signal), b = f.load(f.world, 'actor', asset, new AbortController().signal);
  f.complete(); assert.equal(await a, f.source); assert.equal(await b, f.source);
  assert.equal(await f.load(f.world, 'actor', asset, new AbortController().signal), f.source);
  assert.deepEqual(f.counts(), { fetches: 1, parses: 1, revoked: 1 }); assert.equal(f.source.scene.parent, null);
});
test('a cancelled observer cannot cancel another borrower or roll back the SDK cache', async () => {
  const f = fixture(), stop = new AbortController(), a = f.load(f.world, 'actor', asset, stop.signal);
  const rejected = assert.rejects(a, /cancelled/), b = f.load(f.world, 'actor', asset, new AbortController().signal);
  stop.abort(); await rejected; f.complete(); assert.equal(await b, f.source); assert.equal(f.cached.get('actor'), f.source);
  assert.deepEqual(f.counts(), { fetches: 1, parses: 1, revoked: 1 });
});
test('unverified preloaded slots and changed content refuse without a duplicate transfer', async () => {
  const f = fixture(); f.cached.set('other', f.source);
  await assert.rejects(f.load(f.world, 'other', asset, new AbortController().signal), /unverified/);
  const pending = f.load(f.world, 'actor', asset, new AbortController().signal); f.complete(); await pending;
  await assert.rejects(f.load(f.world, 'actor', { ...asset, sha256: 'b'.repeat(64) }, new AbortController().signal), /identity changed/);
  assert.deepEqual(f.counts(), { fetches: 1, parses: 1, revoked: 1 });
});
test('a changed SDK world or replaced template cannot be attested by an old lease', async () => {
  const f = fixture(), pending = f.load(f.world, 'actor', asset, new AbortController().signal);
  await Promise.resolve(); f.changeWorld(); f.complete(); await assert.rejects(pending, /world|identity/);
  const g = fixture(), loaded = g.load(g.world, 'actor', asset, new AbortController().signal); g.complete(); await loaded;
  g.cached.set('actor', {} as GLTF);
  await assert.rejects(g.load(g.world, 'actor', asset, new AbortController().signal), /identity/);
});
function sourceFixture() {
  const source = new Group(), geometry = new BoxGeometry(2, 2, 2), material = new MeshBasicMaterial();
  source.add(new Mesh(geometry, material));
  return { source, dispose: () => { geometry.dispose(); material.dispose(); } };
}
test('manual nonidentity root matrices reject without overwriting borrowed matrix or world frame', () => {
  const f = sourceFixture(); f.source.matrixAutoUpdate = false; f.source.matrix.makeTranslation(5, 0, 0);
  const before = f.source.matrix.clone(), worldBefore = f.source.matrixWorld.clone();
  assert.throws(() => readNativeResidentSourceBounds(f.source), /unit root frame/);
  assert.ok(f.source.matrix.equals(before)); assert.ok(f.source.matrixWorld.equals(worldBefore));
  assert.deepEqual(f.source.position.toArray(), [0, 0, 0]); f.dispose();
});
test('unit roots produce the same finite bounds with automatic or manual identity matrices', () => {
  for (const automatic of [true, false]) {
    const f = sourceFixture(); f.source.matrixAutoUpdate = automatic;
    const bounds = readNativeResidentSourceBounds(f.source);
    assert.deepEqual(bounds.min.toArray(), [-1, -1, -1]); assert.deepEqual(bounds.max.toArray(), [1, 1, 1]); f.dispose();
  }
});
test('nonunit TRS or a nonunit world frame rejects before any matrix overwrite', () => {
  for (const change of [(s: Group) => { s.position.x = 1; }, (s: Group) => { s.scale.y = 2; },
    (s: Group) => { s.rotation.z = .2; }, (s: Group) => { s.matrixWorld.makeTranslation(0, 5, 0); }]) {
    const f = sourceFixture(); change(f.source); const before = f.source.matrix.clone(), worldBefore = f.source.matrixWorld.clone();
    assert.throws(() => readNativeResidentSourceBounds(f.source), /unit root frame/);
    assert.ok(f.source.matrix.equals(before)); assert.ok(f.source.matrixWorld.equals(worldBefore)); f.dispose();
  }
});
