import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstat, readFile } from 'node:fs/promises';
import test from 'node:test';
import { CROWNFALL_SOUNDTRACK, resolveCrownfallSoundtrack } from './soundtrack';

test('the supplied six tracks come first, then the twenty Songs of the Interregnum, with exact titles and credits', () => {
  assert.deepEqual(CROWNFALL_SOUNDTRACK.map(track => track.title), [
    'Sanguis et Terra', 'Le Roi Muet', 'La Felure Demure',
    'Krom Shahid', 'Cyning Slieht', 'Slay the Iron Slave',
    'El Tolea se el Carilel Sonne (The Hour the Bell Rings)',
    'Va-drinch-t! (Strike!)',
    'Cloch\' Vreuche Pas (The Bell Does Not Stop)',
    'Ix Carilix (The Fractured Bell)',
    'Al-Taral di al-Masrajin (The Night of Lamps)',
    'Ihriq al-Arbayam (Light the Engine)',
    'Masraj di al-Milh (The Salt Lantern)',
    'Iqwiq, Qalaj (Sleep, Child)',
    'Rivergarthes Geot (Rivergarth\'s Lament)',
    'Eahta Blod-Sealar (Eight Blood-Seals)',
    'Ellefen at Cold Harrow (Eleven at Cold Harrow)',
    'Blaca, Ealdholtes Cild (Sleep, Child of Ealdholt)',
    'Na Aelyr (Do Not Wake)',
    'Vael Aryth (The Sky Falls)',
    'Vael-bryna (The First Stoop)',
    'Sevrin (Rejection-Fear)',
    'Handle wa Credit-Ping (The Name Is Written)',
    'Doors: Log Lock-Live (Minute One)',
    'Shift-Bell: Run (The Last Stroke)',
    'Up-Credit: Null (Hope Is Unverified)',
  ]);
  assert.equal(new Set(CROWNFALL_SOUNDTRACK.map(track => track.id)).size, 26);
  assert.deepEqual(CROWNFALL_SOUNDTRACK.filter(track => track.artist).map(track => [track.id, track.artist]), [
    ['la-felure-demure', 'myles4miles'],
    ['korvenic-the-hour-the-bell-rings', 'High Korvenic · Songs of the Interregnum'],
    ['korvenic-strike', 'High Korvenic · Songs of the Interregnum'],
    ['korvenic-the-bell-does-not-stop', 'High Korvenic · Songs of the Interregnum'],
    ['korvenic-the-fractured-bell', 'High Korvenic · Songs of the Interregnum'],
    ['kharzani-the-night-of-lamps', 'Kharzani · Songs of the Interregnum'],
    ['kharzani-light-the-engine', 'Kharzani · Songs of the Interregnum'],
    ['kharzani-the-salt-lantern', 'Kharzani · Songs of the Interregnum'],
    ['kharzani-sleep-child', 'Kharzani · Songs of the Interregnum'],
    ['old-aethel-rivergarths-lament', 'Old Aethel · Songs of the Interregnum'],
    ['old-aethel-eight-blood-seals', 'Old Aethel · Songs of the Interregnum'],
    ['old-aethel-eleven-at-cold-harrow', 'Old Aethel · Songs of the Interregnum'],
    ['old-aethel-sleep-child-of-ealdholt', 'Old Aethel · Songs of the Interregnum'],
    ['drakonic-do-not-wake', 'High Drakonic · Songs of the Interregnum'],
    ['drakonic-the-sky-falls', 'High Drakonic · Songs of the Interregnum'],
    ['drakonic-the-first-stoop', 'High Drakonic · Songs of the Interregnum'],
    ['drakonic-rejection-fear', 'High Drakonic · Songs of the Interregnum'],
    ['kwind-the-name-is-written', 'Kwind Brass-Jargon · Songs of the Interregnum'],
    ['kwind-minute-one', 'Kwind Brass-Jargon · Songs of the Interregnum'],
    ['kwind-the-last-stroke', 'Kwind Brass-Jargon · Songs of the Interregnum'],
    ['kwind-hope-is-unverified', 'Kwind Brass-Jargon · Songs of the Interregnum'],
  ]);
  // Four songs in each of the atlas's five languages.
  const languages = new Map<string, number>();
  for (const track of CROWNFALL_SOUNDTRACK.slice(6)) {
    const language = track.artist?.split(' · ')[0] ?? '';
    languages.set(language, (languages.get(language) ?? 0) + 1);
  }
  assert.deepEqual([...languages], [['High Korvenic', 4], ['Kharzani', 4], ['Old Aethel', 4], ['High Drakonic', 4], ['Kwind Brass-Jargon', 4]]);
  assert.ok(Object.isFrozen(CROWNFALL_SOUNDTRACK));
  for (const track of CROWNFALL_SOUNDTRACK) {
    assert.ok(Object.isFrozen(track));
    assert.match(track.src, /^audio\/soundtrack\/[a-z0-9-]+\.mp3$/);
    assert.ok(Number.isFinite(track.durationSeconds) && track.durationSeconds > 0);
  }
});

test('absolute public bases preserve subpath deployments and return independent descriptors', () => {
  const base = new URL('https://example.test/games/crownfall/?preview=1#menu');
  const resolved = resolveCrownfallSoundtrack(base);
  assert.equal(resolved[0].src, 'https://example.test/games/crownfall/audio/soundtrack/sanguis-et-terra.mp3');
  assert.equal(base.href, 'https://example.test/games/crownfall/?preview=1#menu');
  assert.equal(resolveCrownfallSoundtrack('https://cdn.example.test/crownfall')[5].src,
    'https://cdn.example.test/crownfall/audio/soundtrack/slay-the-iron-slave.mp3');
  assert.equal(resolveCrownfallSoundtrack('https://example.test/')[0].src,
    'https://example.test/audio/soundtrack/sanguis-et-terra.mp3');
  assert.notEqual(resolved[0], CROWNFALL_SOUNDTRACK[0]);
  assert.notEqual(resolved[0], resolveCrownfallSoundtrack(base)[0]);
  assert.equal(CROWNFALL_SOUNDTRACK[0].src, 'audio/soundtrack/sanguis-et-terra.mp3');
  assert.throws(() => resolveCrownfallSoundtrack('/relative-base/'), TypeError);
});

test('both generated audio sets preserve the supplied MP3 sizes and SHA-256 hashes', async () => {
  const root = new URL('../../', import.meta.url);
  const source = new URL('main%20game/public/', root);
  const native = new URL('main-game-vr/public/', root);
  const provenance = JSON.parse(await readFile(new URL('audio/soundtrack/provenance.json', source), 'utf8'));
  assert.equal(provenance.tracks.length, CROWNFALL_SOUNDTRACK.length);
  for (const [index, track] of CROWNFALL_SOUNDTRACK.entries()) {
    const recorded = provenance.tracks[index];
    assert.equal(recorded.id, track.id);
    assert.equal(recorded.src, track.src);
    assert.equal(recorded.title, track.title);
    assert.equal(recorded.artist, track.artist);
    assert.equal(recorded.durationSeconds, track.durationSeconds);
    for (const publicRoot of [source, native]) {
      const path = new URL(track.src, publicRoot);
      assert.equal((await lstat(path)).isSymbolicLink(), false);
      const bytes = await readFile(path);
      assert.equal(bytes.length, recorded.bytes, track.id);
      assert.equal(createHash('sha256').update(bytes).digest('hex'), recorded.sha256, track.id);
    }
  }
  assert.equal(provenance.tracks[2].originalTags.title, 'La Fêlure Demeure');
  assert.equal(provenance.tracks[2].originalTags.artist, 'myles4miles');
});
