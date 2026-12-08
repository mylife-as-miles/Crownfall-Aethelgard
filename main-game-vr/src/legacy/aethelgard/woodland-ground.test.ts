import assert from 'node:assert/strict';
import test from 'node:test';
import { Texture, AssetManager, SRGBColorSpace, NoColorSpace, RepeatWrapping } from '@iwsdk/core';
import { loadEaldholtValleyGroundSet, loadEaldholtWoodlandGroundLayer } from './woodland-ground.js';
import { EALDHOLT_WOODLAND_GROUND_CACHE_KEY, EALDHOLT_WOODLAND_GROUND_LAYERS, ealdholtWoodlandGroundMapSize, type EaldholtWoodlandGroundLayer } from '../../../../shared/legacy/aethelgard/environment/woodland-ground';

function manifest(layer: EaldholtWoodlandGroundLayer = 'bank') {
  const spec = EALDHOLT_WOODLAND_GROUND_LAYERS[layer];
  return { version: 2, set: 'ealdholt-woodland-ground', layer, assetId: spec.assetId, sourceUrl: spec.sourceUrl, licence: 'CC0-1.0', tileMetres: spec.tileMetres, laasWeight: spec.laasWeight, modified: spec.modified,
    profiles: { quest: { meanLuminance: .082, files: Object.fromEntries(spec.roles.map(role => { const size = ealdholtWoodlandGroundMapSize('quest', role); return [role, { file: `${spec.prefix}-quest-${role}-${size}.webp`, size, bytes: 100, sha256: 'a'.repeat(64) }]; })) } } };
}
function leafyManifest() {
  return { version: 1, assetId: 'leafy_grass', licence: 'CC0-1.0', sourceUrl: 'https://polyhaven.com/a/leafy_grass', tileMetres: 2,
    profiles: { quest: { size: 512, meanLuminance: .24, files: Object.fromEntries(['albedo', 'normal', 'orm'].map(role => [role, { file: `grass-quest-${role}-512.webp`, size: 512, bytes: 50, sha256: 'b'.repeat(64) }])) } } };
}
function meadowFallbackManifest() { return { ...leafyManifest(), assetId: 'Grass001', sourceUrl: 'https://ambientcg.com/a/Grass001', tileMetres: 1.4 }; }
const sizeOf = (url: string) => Number(/-(\d+)\.webp$/.exec(url)![1]);
function texture(size: number): Texture { return new Texture({ width: size, height: size }); }
function folders(fail: readonly string[] = []) {
  return async (url: string) => {
    const folder = /\/([^/]+)\/manifest\.json$/.exec(String(url))?.[1] ?? '';
    if (fail.includes(folder)) return new Response('missing', { status: 404 });
    if (folder === 'grass-leafy-v1') return new Response(JSON.stringify(leafyManifest()));
    if (folder === 'grass-meadow-v1') return new Response(JSON.stringify(meadowFallbackManifest()));
    const layer = (Object.keys(EALDHOLT_WOODLAND_GROUND_LAYERS) as EaldholtWoodlandGroundLayer[]).find(name => EALDHOLT_WOODLAND_GROUND_LAYERS[name].folder === folder)!;
    return new Response(JSON.stringify(manifest(layer)));
  };
}

test('AssetManager sources stay borrowed while independent configured wrappers of the shipped roles belong to the layer handle', async t => {
  let borrowedDisposed = 0, ownedDisposed = 0; const urls: string[] = [], sources: Texture[] = [];
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify(manifest('bank'))));
  t.mock.method(AssetManager, 'loadTexture', async (url: string) => { urls.push(url); const source = texture(sizeOf(url)); source.addEventListener('dispose', () => borrowedDisposed++); sources.push(source); return source; });
  const owner = await loadEaldholtWoodlandGroundLayer('/sub/textures/', 'bank', 'quest');
  assert.deepEqual(urls, ['/sub/textures/ground-bank-v2/bank-quest-albedo-512.webp', '/sub/textures/ground-bank-v2/bank-quest-normal-256.webp', '/sub/textures/ground-bank-v2/bank-quest-orm-256.webp']);
  assert.equal(owner.surfaceMaps.sourceAssetId, 'brown_mud_rocks_01'); assert.equal(owner.surfaceMaps.cacheKey, EALDHOLT_WOODLAND_GROUND_CACHE_KEY + ':bank'); assert.equal(owner.surfaceMaps.tileMetres, 1.3); assert.equal(owner.surfaceMaps.targetLuminance, .06);
  const owned = [owner.surfaceMaps.albedo, owner.surfaceMaps.normal!, owner.surfaceMaps.orm!];
  for (let i = 0; i < 3; i++) { assert.notEqual(owned[i], sources[i]); assert.notEqual(owned[i].source, sources[i].source); assert.equal(owned[i].image, sources[i].image);
    assert.equal(owned[i].flipY, false); assert.equal(owned[i].wrapS, RepeatWrapping); owned[i].addEventListener('dispose', () => ownedDisposed++); }
  assert.equal(owned[0].colorSpace, SRGBColorSpace); assert.equal(owned[1].colorSpace, NoColorSpace); assert.equal(owned[2].colorSpace, NoColorSpace);
  owner.dispose(); owner.dispose(); assert.equal(ownedDisposed, 3); assert.equal(borrowedDisposed, 0); for (const source of sources) source.dispose();
});

test('wrong dimensions dispose owned wrappers only, and a foreign or held-back layer is refused before texture work', async t => {
  let ownedDisposals = 0, cachedDisposals = 0, loads = 0; const sources: Texture[] = [];
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify(manifest('meadow'))));
  t.mock.method(AssetManager, 'loadTexture', async () => { loads++; return texture(512); });
  await assert.rejects(loadEaldholtWoodlandGroundLayer('/t', 'woodland', 'quest'), /source contract/); assert.equal(loads, 0);
  await assert.rejects(loadEaldholtWoodlandGroundLayer('/t', 'path', 'quest'), /uncommitted/); assert.equal(loads, 0);
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify(manifest('bank'))));
  t.mock.method(AssetManager, 'loadTexture', async (url: string) => { const source = texture(url.includes('normal') ? 1024 : sizeOf(url)); sources.push(source); return source; });
  t.mock.method(Texture.prototype, 'dispose', function (this: Texture) { if (sources.includes(this)) cachedDisposals++; else ownedDisposals++; });
  await assert.rejects(loadEaldholtWoodlandGroundLayer('/t', 'bank', 'quest'), /dimensions/);
  assert.equal(ownedDisposals, 2); assert.equal(cachedDisposals, 0); t.mock.restoreAll(); for (const source of sources) source.dispose();
});

test('ground set: meadow, bank and floor load as one unit; a failed meadow releases the other woodland layers and falls back to leafy_grass; cached sources stay borrowed', async t => {
  let ownedDisposals = 0, cachedDisposals = 0; const sources: Texture[] = [], urls: string[] = [];
  t.mock.method(AssetManager, 'loadTexture', async (url: string) => { urls.push(url); const source = texture(sizeOf(url)); sources.push(source); return source; });
  t.mock.method(Texture.prototype, 'dispose', function (this: Texture) { if (sources.includes(this)) cachedDisposals++; else ownedDisposals++; });
  t.mock.method(globalThis, 'fetch', folders());
  const set = await loadEaldholtValleyGroundSet('/t/', 'quest', { woodlandFloor: true });
  assert.equal(set.mode, 'woodland'); assert.equal(set.textureCount, 6); assert.equal(set.earth?.tileMetres, 1.3); assert.equal(set.forest?.targetLuminance, .055);
  set.dispose(); assert.equal(ownedDisposals, 6); assert.equal(cachedDisposals, 0);
  ownedDisposals = 0; urls.length = 0;
  t.mock.method(globalThis, 'fetch', folders(['ground-meadow-v2']));
  const fallback = await loadEaldholtValleyGroundSet('/t/', 'quest', { woodlandFloor: true });
  assert.equal(fallback.mode, 'fallback'); assert.equal(fallback.earth, undefined); assert.equal(fallback.forest, undefined); assert.equal(fallback.grass?.meanLuminance, .24);
  assert.deepEqual(fallback.layers, { meadow: 'failed', bank: 'released', woodland: 'released', leafy: 'ready' });
  assert.equal(ownedDisposals, 4, 'bank (3) and floor (1) wrappers are released at once'); assert.ok(urls.includes('/t/grass-leafy-v1/grass-quest-albedo-512.webp'));
  fallback.dispose(); assert.equal(ownedDisposals, 7); assert.equal(cachedDisposals, 0);
  t.mock.restoreAll(); for (const source of sources) source.dispose();
});

test('an explicit meadow fallback preserves its folder and source identity with owned wrappers and borrowed AssetManager sources', async t => {
  let ownedDisposals = 0, cachedDisposals = 0; const sources: Texture[] = [], urls: string[] = [];
  t.mock.method(globalThis, 'fetch', folders(['ground-bank-v2']));
  t.mock.method(AssetManager, 'loadTexture', async (url: string) => { urls.push(url); const source = texture(sizeOf(url)); sources.push(source); return source; });
  t.mock.method(Texture.prototype, 'dispose', function (this: Texture) { if (sources.includes(this)) cachedDisposals++; else ownedDisposals++; });
  const set = await loadEaldholtValleyGroundSet('/sub/textures', 'quest', { woodlandFloor: true, fallbackDirectory: 'grass-meadow-v1' });
  try {
    assert.equal(set.mode, 'fallback'); assert.equal(set.earth, undefined); assert.equal(set.forest, undefined);
    assert.deepEqual(set.layers, { meadow: 'released', bank: 'failed', woodland: 'released', leafy: 'ready' });
    assert.equal(set.grass?.sourceAssetId, 'Grass001'); assert.equal(set.grass?.tileMetres, 1.4);
    assert.equal(ownedDisposals, 3, 'Meadow and woodland wrappers are retired before fallback'); assert.equal(cachedDisposals, 0);
    assert.ok(urls.includes('/sub/textures/grass-meadow-v1/grass-quest-albedo-512.webp')); assert.ok(!urls.some(url => url.includes('grass-leafy-v1')));
    set.dispose(); set.dispose(); assert.equal(ownedDisposals, 6); assert.equal(cachedDisposals, 0);
  } finally { set.dispose(); t.mock.restoreAll(); for (const source of sources) source.dispose(); }
});

test('meadow fallback partial failure or late abort releases all owned wrappers while keeping cached sources borrowed', async t => {
  for (const failure of ['decode', 'dimensions', 'abort'] as const) {
    let ownedDisposals = 0, cachedDisposals = 0; const sources: Texture[] = [], pending: (() => void)[] = [];
    let requested!: () => void; const fallbackRequested = new Promise<void>(resolve => { requested = resolve; });
    const abort = new AbortController();
    t.mock.method(globalThis, 'fetch', folders(['ground-bank-v2']));
    t.mock.method(AssetManager, 'loadTexture', (url: string) => {
      const fallback = url.includes('grass-meadow-v1');
      if (fallback && failure === 'decode' && url.includes('normal')) return Promise.reject(Error('fallback decode failure'));
      const make = () => { const source = texture(fallback && failure === 'dimensions' && url.includes('normal') ? 1024 : sizeOf(url)); sources.push(source); return source; };
      if (fallback && failure === 'abort') return new Promise<Texture>(resolve => { pending.push(() => resolve(make())); if (pending.length === 3) requested(); });
      return Promise.resolve(make());
    });
    t.mock.method(Texture.prototype, 'dispose', function (this: Texture) { if (sources.includes(this)) cachedDisposals++; else ownedDisposals++; });
    try {
      const loading = loadEaldholtValleyGroundSet('/t', 'quest', { woodlandFloor: true, fallbackDirectory: 'grass-meadow-v1', signal: abort.signal });
      if (failure === 'abort') {
        const rejected = assert.rejects(loading, /abort/i); await fallbackRequested;
        assert.equal(ownedDisposals, 3); abort.abort(); pending.forEach(finish => finish()); await rejected;
        assert.equal(ownedDisposals, 3, 'Aborted late AssetManager responses remain cached sources, never revived wrappers');
      } else {
        const set = await loading; assert.equal(set.mode, 'fallback'); assert.equal(set.grass, undefined); assert.equal(set.layers.leafy, 'failed');
        assert.match(set.reasons.join(), failure === 'decode' ? /fallback decode failure/ : /dimensions/);
        assert.equal(ownedDisposals, failure === 'decode' ? 3 : 5, 'All configured woodland and partial fallback wrappers retire exactly once');
        const before = ownedDisposals; set.dispose(); set.dispose(); assert.equal(ownedDisposals, before);
      }
      assert.equal(cachedDisposals, 0);
    } finally { t.mock.restoreAll(); for (const source of sources) source.dispose(); }
  }
});

test('the fallback directory is a closed canonical selection, refused before network work', async t => {
  let requests = 0; t.mock.method(globalThis, 'fetch', async () => { requests++; throw Error('unexpected request'); });
  // @ts-expect-error Only the two canonical fallback directories are accepted.
  await assert.rejects(loadEaldholtValleyGroundSet('/t', 'quest', { fallbackDirectory: '../unapproved' }), /fallback directory/);
  assert.equal(requests, 0);
});
