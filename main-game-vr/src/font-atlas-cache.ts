/**
 * Keeps the MSDF atlases UIKit generates from TTF files (Q-11). UIKit's TTFLoader downloads each font and turns it
 * into a signed-distance atlas in a wasm worker on every start, before the menu's first frame: four Barlow weights
 * for the menu, and a large atlas for each non-Latin language. The generated result is plain JSON with the atlas
 * inlined as a PNG data URL, so it is stored after the first start and reused while the font file, the generation
 * options and the generator stay the same. The font is still fetched (normally from the HTTP cache) so a changed
 * file is never answered with a stale atlas. Any storage failure falls back to generating, as before.
 */

/** Bump when the generator or the stored shape changes: every stored atlas is then regenerated. */
export const FONT_ATLAS_FORMAT = 'uikit-1.0-msdf-1.2-v1';

export interface FontAtlasStore {
  get(key: string): Promise<unknown>;
  put(key: string, value: unknown): Promise<void>;
}
export interface FontAtlasCacheStats { hits: number; misses: number; stored: number; failures: number; lastMs: number }

/** The parts of a font request that change the generated atlas (not its URL or progress callback). */
function generationOptions(font: unknown): unknown {
  if (!font || typeof font !== 'object') return null;
  const { url: _url, onProgress: _progress, ...options } = font as Record<string, unknown>;
  return options;
}

/**
 * A key for a set of font files and their options: two 32-bit FNV-style hashes over the bytes and the options (the
 * charset included), with the byte counts and the format. Two different inputs colliding on all of these is not a
 * practical concern for a handful of fonts.
 */
export function fontAtlasKey(files: readonly ArrayBuffer[], fonts: readonly unknown[]): string {
  let hash = 0x811c9dc5, second = 0x01000193;
  const mix = (value: number, index: number) => {
    hash = Math.imul(hash ^ value, 0x01000193) >>> 0;
    second = Math.imul(second ^ value ^ (index & 0xff), 0x5bd1e995) >>> 0;
  };
  const lengths: number[] = [];
  for (const file of files) {
    const bytes = new Uint8Array(file);
    lengths.push(bytes.length);
    for (let index = 0; index < bytes.length; index++) mix(bytes[index], index);
  }
  const options = JSON.stringify(fonts.map(generationOptions));
  for (let index = 0; index < options.length; index++) mix(options.charCodeAt(index), index);
  return `${FONT_ATLAS_FORMAT}:${lengths.join(',')}:${options.length}:${hash.toString(16).padStart(8, '0')}${second.toString(16).padStart(8, '0')}`;
}

/** A generated atlas family: `{ [fontName]: { [weight]: BMFont JSON with an inlined PNG page } }`. */
export function isFontAtlasFamily(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const families = Object.values(value as Record<string, unknown>);
  if (families.length === 0) return false;
  for (const family of families) {
    if (!family || typeof family !== 'object') return false;
    const fonts = Object.values(family as Record<string, unknown>);
    if (fonts.length === 0) return false;
    for (const font of fonts) {
      const data = font as { pages?: unknown; chars?: unknown; common?: unknown; info?: unknown };
      if (!data || typeof data !== 'object' || !Array.isArray(data.chars) || data.chars.length === 0 || !data.common || !data.info) return false;
      if (!Array.isArray(data.pages) || data.pages.length === 0 || data.pages.some(page => typeof page !== 'string' || !page.startsWith('data:image/'))) return false;
    }
  }
  return true;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | undefined> {
  return new Promise(resolve => {
    const timer = setTimeout(() => resolve(undefined), ms);
    promise.then(value => { clearTimeout(timer); resolve(value); }, () => { clearTimeout(timer); resolve(undefined); });
  });
}

type Generate = (this: unknown, files: ArrayBuffer[], fonts: unknown[]) => Promise<unknown>;
interface GeneratingLoader { _generate?: Generate; __crownfallAtlasCache?: true }

/**
 * Wraps a TTFLoader prototype's atlas generation with the store. Installing twice is a no-op. A store that is slow
 * to answer (more than `timeoutMs`) counts as a miss, so a stuck database never holds the menu back.
 */
export function cacheFontAtlases(prototype: object, store: FontAtlasStore, stats: FontAtlasCacheStats, timeoutMs = 1500): boolean {
  const loader = prototype as GeneratingLoader;
  const generate = loader._generate;
  if (typeof generate !== 'function' || loader.__crownfallAtlasCache) return false;
  loader._generate = async function cachedGenerate(this: unknown, files: ArrayBuffer[], fonts: unknown[]): Promise<unknown> {
    const started = typeof performance === 'undefined' ? Date.now() : performance.now();
    const finish = (result: unknown) => { stats.lastMs = Math.round((typeof performance === 'undefined' ? Date.now() : performance.now()) - started); return result; };
    let key: string | null = null;
    try {
      key = fontAtlasKey(files, fonts);
      const stored = await withTimeout(store.get(key), timeoutMs);
      if (isFontAtlasFamily(stored)) { stats.hits++; return finish(stored); }
    } catch { stats.failures++; }
    stats.misses++;
    const generated = await generate.call(this, files, fonts);
    if (key && isFontAtlasFamily(generated)) {
      void store.put(key, generated).then(() => { stats.stored++; }, () => { stats.failures++; });
    }
    return finish(generated);
  };
  loader.__crownfallAtlasCache = true;
  return true;
}

/** An IndexedDB store, or null where the browser has none (or refuses it). */
export function indexedDbFontAtlasStore(name = 'crownfall-font-atlases'): FontAtlasStore | null {
  if (typeof indexedDB === 'undefined') return null;
  let database: Promise<IDBDatabase> | null = null;
  const open = () => database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains('atlases')) request.result.createObjectStore('atlases'); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('The font atlas store could not open.'));
    request.onblocked = () => reject(new Error('The font atlas store is blocked.'));
  }).catch(error => { database = null; throw error; });
  const run = <T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>) => open().then(db => new Promise<T>((resolve, reject) => {
    const transaction = db.transaction('atlases', mode);
    const request = work(transaction.objectStore('atlases'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = transaction.onabort = () => reject(transaction.error ?? new Error('The font atlas store failed.'));
  }));
  return {
    get: key => run('readonly', store => store.get(key)),
    put: (key, value) => run('readwrite', store => store.put(value, key)).then(() => undefined),
  };
}
