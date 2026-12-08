import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CREDITS_FILM } from '../shared/menu/credits-film.ts';
import { DERIVED_ASSETS_MANIFEST, derivedAssetPlan, type DerivedAssetManifest } from '../shared/menu/derived-assets.ts';
import { OPENING_FILMS } from '../shared/menu/opening-film.ts';
import { CROWNFALL_SOUNDTRACK } from '../shared/menu/soundtrack.ts';
import { MENU_LAYOUT, MENU_THEME } from '../shared/menu/theme.ts';
import { applyMenuTheme } from '../main game/src/theme.ts';
import { checkLegacyEnvironment } from './check-legacy-environment.ts';

const menuPublicSource = fileURLToPath(new URL('../main game/public/', import.meta.url));
const variables = new Map<string, string>();
applyMenuTheme({ style: { setProperty: (name: string, value: string) => variables.set(name, value) } } as unknown as HTMLElement);
assert.equal(variables.get('--menu-accent'), MENU_THEME.colors.accent);
assert.equal(variables.get('--menu-play-card-width'), `${MENU_LAYOUT.play.cardWidth / MENU_LAYOUT.reference.width * 100}cqw`);
const digest = async (path: string) => createHash('sha256').update(await readFile(path)).digest('hex');
const regenerate = 'run npx tsx scripts/generate-light-assets.ts';
const derived = JSON.parse(await readFile(join(menuPublicSource, DERIVED_ASSETS_MANIFEST), 'utf8')) as DerivedAssetManifest;
for (const entry of derivedAssetPlan()) {
  const record = derived.files.find((file) => file.path === entry.path);
  assert.ok(record, `Derived asset is not recorded: ${entry.path}; ${regenerate}`);
  assert.equal(record.source, entry.source, `Derived asset records another original: ${entry.path}`);
  assert.equal(await digest(join(menuPublicSource, entry.source)), record.sourceSha256, `Derived asset is stale (${entry.source} changed): ${entry.path}; ${regenerate}`);
  assert.equal(await digest(join(menuPublicSource, entry.path)), record.sha256, `Derived asset differs from its record: ${entry.path}; ${regenerate}`);
}
const soundtrack = JSON.parse(await readFile(join(menuPublicSource, 'audio/soundtrack/provenance.json'), 'utf8'));
assert.equal(soundtrack.tracks.length, CROWNFALL_SOUNDTRACK.length);
for (const [index, track] of CROWNFALL_SOUNDTRACK.entries()) {
  const original = soundtrack.tracks[index];
  assert.deepEqual({ id: original.id, title: original.title, ...(original.artist === undefined ? {} : { artist: original.artist }), src: original.src, durationSeconds: original.durationSeconds }, track);
  const bytes = await readFile(join(menuPublicSource, track.src));
  assert.equal(bytes.length, original.bytes, `Soundtrack upload size differs: ${track.id}`);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), original.sha256, `Soundtrack upload hash differs: ${track.id}`);
}
const filmProvenance = JSON.parse(await readFile(join(menuPublicSource, 'video/provenance.json'), 'utf8'));
const film = filmProvenance.files.find((file: { id: string }) => file.id === CREDITS_FILM.id);
assert.ok(film, 'End-credits film provenance is missing');
assert.deepEqual(
  { src: film.src, bytes: film.bytes, sha256: film.sha256, durationSeconds: film.durationSeconds, width: film.width, height: film.height, framesPerSecond: film.framesPerSecond },
  { src: CREDITS_FILM.src, bytes: CREDITS_FILM.bytes, sha256: CREDITS_FILM.sha256, durationSeconds: CREDITS_FILM.durationSeconds, width: CREDITS_FILM.width, height: CREDITS_FILM.height, framesPerSecond: CREDITS_FILM.framesPerSecond },
  'End-credits film provenance and shared/menu/credits-film.ts disagree');
assert.equal(film.source?.commit, '60b737a04303ee1e17f9ffc91f0cba3ddabccadd', 'End-credits film source commit changed');
for (const record of [CREDITS_FILM, ...Object.values(OPENING_FILMS)]) {
  const entry = filmProvenance.files.find((file: { id: string }) => file.id === record.id);
  assert.ok(entry, `Missing film provenance: ${record.id}`);
  for (const key of ['src', 'bytes', 'sha256', 'durationSeconds', 'width', 'height', 'framesPerSecond'] as const) {
    assert.equal(entry[key], record[key], `${record.id}: provenance differs for ${key}`);
  }
  const bytes = await readFile(join(menuPublicSource, record.src));
  assert.equal(bytes.length, record.bytes, `${record.id}: file size differs`);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), record.sha256, `${record.id}: file hash differs`);
}
console.log(`PASS desktop menu themes, ${derived.files.length} derived assets, soundtrack and films`);
await checkLegacyEnvironment();
