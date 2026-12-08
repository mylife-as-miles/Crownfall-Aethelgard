import assert from 'node:assert/strict';
import test from 'node:test';
import { cacheFontAtlases, fontAtlasKey, isFontAtlasFamily, type FontAtlasCacheStats, type FontAtlasStore } from './font-atlas-cache';

const atlas = (name: string) => ({ [name]: { 400: { pages: ['data:image/png;base64,AAAA'], chars: [{ id: 65 }], common: { lineHeight: 1 }, info: { face: name }, distanceField: {}, kernings: [] } } });
const bytes = (...values: number[]) => new Uint8Array(values).buffer;
const stats = (): FontAtlasCacheStats => ({ hits: 0, misses: 0, stored: 0, failures: 0, lastMs: 0 });
function memoryStore(): FontAtlasStore & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return { data, get: async key => structuredClone(data.get(key)), put: async (key, value) => { data.set(key, structuredClone(value)); } };
}
/** Stands in for UIKit's TTFLoader: _generate turns downloaded font files into an atlas family. */
function loaderClass() {
  return class Loader {
    static generated = 0;
    async _generate(files: ArrayBuffer[], fonts: { url: string }[]) { Loader.generated++; return atlas(`${fonts[0].url}:${new Uint8Array(files[0])[0]}`); }
  };
}
const settle = () => new Promise(resolve => setTimeout(resolve, 0));

test('the key follows the font bytes and the generation options, not the URL or the progress callback', () => {
  const base = fontAtlasKey([bytes(1, 2, 3)], [{ url: 'a.ttf', fontSize: 48 }]);
  assert.equal(fontAtlasKey([bytes(1, 2, 3)], [{ url: 'b.ttf', fontSize: 48, onProgress: () => {} }]), base);
  assert.notEqual(fontAtlasKey([bytes(1, 2, 4)], [{ url: 'a.ttf', fontSize: 48 }]), base);
  assert.notEqual(fontAtlasKey([bytes(1, 2, 3)], [{ url: 'a.ttf', fontSize: 64 }]), base);
  assert.notEqual(fontAtlasKey([bytes(1, 2, 3)], [{ url: 'a.ttf', fontSize: 48, charset: 'abc' }]), base);
  assert.ok(fontAtlasKey([bytes(1)], [{ charset: 'x'.repeat(20000) }]).length < 120, 'a long charset is hashed, not embedded');
});

test('the first start generates and stores; the next start reads the stored atlas without generating', async () => {
  const Loader = loaderClass(), store = memoryStore(), counts = stats();
  assert.equal(cacheFontAtlases(Loader.prototype, store, counts), true);
  assert.equal(cacheFontAtlases(Loader.prototype, store, counts), false, 'installing twice is a no-op');
  const first = await new Loader()._generate([bytes(7)], [{ url: 'barlow-400.ttf' }]);
  await settle();
  assert.equal(Loader.generated, 1);
  assert.deepEqual(counts, { ...counts, hits: 0, misses: 1, stored: 1, failures: 0 });
  const second = await new Loader()._generate([bytes(7)], [{ url: 'barlow-400.ttf' }]);
  assert.equal(Loader.generated, 1, 'no second generation');
  assert.deepEqual(second, first);
  assert.equal(counts.hits, 1);
  // A different file (an updated font) is generated afresh.
  await new Loader()._generate([bytes(8)], [{ url: 'barlow-400.ttf' }]);
  assert.equal(Loader.generated, 2);
});

test('a corrupt, failing or stuck store falls back to generating', async () => {
  const Loader = loaderClass(), counts = stats();
  const store: FontAtlasStore = { get: async () => ({ broken: true }), put: async () => { throw new Error('quota'); } };
  cacheFontAtlases(Loader.prototype, store, counts);
  assert.ok(isFontAtlasFamily(await new Loader()._generate([bytes(1)], [{ url: 'x.ttf' }])));
  await settle();
  assert.equal(counts.failures, 1);
  const Stuck = loaderClass(), stuckCounts = stats();
  cacheFontAtlases(Stuck.prototype, { get: () => new Promise(() => {}), put: async () => {} }, stuckCounts, 20);
  assert.ok(isFontAtlasFamily(await new Stuck()._generate([bytes(1)], [{ url: 'x.ttf' }])));
  assert.equal(Stuck.generated, 1);
  const Throwing = loaderClass(), throwingCounts = stats();
  cacheFontAtlases(Throwing.prototype, { get: async () => { throw new Error('no database'); }, put: async () => {} }, throwingCounts);
  assert.ok(isFontAtlasFamily(await new Throwing()._generate([bytes(1)], [{ url: 'x.ttf' }])));
  assert.equal(throwingCounts.misses, 1);
});

test('only a complete atlas family with inlined pages counts as an atlas', () => {
  assert.ok(isFontAtlasFamily(atlas('Barlow')));
  assert.ok(!isFontAtlasFamily(null));
  assert.ok(!isFontAtlasFamily({}));
  assert.ok(!isFontAtlasFamily({ Barlow: {} }));
  assert.ok(!isFontAtlasFamily({ Barlow: { 400: { pages: ['https://example.invalid/a.png'], chars: [{}], common: {}, info: {} } } }));
  assert.ok(!isFontAtlasFamily({ Barlow: { 400: { pages: ['data:image/png;base64,A'], chars: [], common: {}, info: {} } } }));
});
