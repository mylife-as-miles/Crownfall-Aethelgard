import assert from 'node:assert/strict';
import test from 'node:test';
import { originalDesktopScreenEntry, originalPlayEntry, readOriginalDesktopScreen, readOriginalPlayEntry } from './original-play-link';

test('Quest launch preserves the selected original Play match', () => {
  const settings = { mode: 'classic', setting: 'scene-02', difficulty: 'hard', playerColor: 'b', clockMinutes: 10 } as const;
  const url = originalPlayEntry('https://example.test/crownfall/', settings);
  assert.equal(url.pathname, '/crownfall/original-play/index.html');
  const origin = 'https://example.test';
  assert.deepEqual(readOriginalPlayEntry(url.search, origin), { ...settings, back: 'https://example.test/crownfall/' });
  assert.deepEqual(readOriginalPlayEntry(originalPlayEntry('https://example.test/', {
    ...settings, mode: 'local-duel', setting: 'scene-01', clockMinutes: null,
  }).search, origin), { ...settings, mode: 'local-duel', setting: 'scene-01', clockMinutes: null, back: 'https://example.test/' });
  // The kingdoms the setup chose travel with the match; Back to Play only follows a same-origin address.
  const armies = originalPlayEntry('https://example.test/', { ...settings, armies: { w: 'ivory', b: 'kwind' } });
  assert.deepEqual(readOriginalPlayEntry(armies.search, origin)?.armies, { w: 'ivory', b: 'kwind' });
  assert.equal(readOriginalPlayEntry(armies.search, 'https://elsewhere.test')?.back, null);
  assert.equal(readOriginalPlayEntry(armies.search.replace('ivory-kwind', 'ivory-ivory'), origin), null);
});

test('unknown and invalid launch links do not start the desktop match', () => {
  assert.equal(readOriginalPlayEntry('?setting=scene-01'), null);
  assert.equal(readOriginalPlayEntry('?questMatch=1&mode=classic&setting=bad&difficulty=easy&side=w&clock=none'), null);
  assert.equal(readOriginalPlayEntry('?questMatch=1&mode=classic&setting=scene-01&difficulty=easy&side=w&clock=999'), null);
});

test('Quest mounts the original desktop menu routes only when embedded', () => {
  for (const screen of ['chapters', 'credits', 'chronicles', 'settings'] as const) {
    const url = originalDesktopScreenEntry('https://example.test/crownfall/', screen);
    assert.equal(url.pathname, '/crownfall/original-play/index.html');
    assert.equal(readOriginalDesktopScreen(url.search), null);
    url.searchParams.set('embedded', '1');
    assert.equal(readOriginalDesktopScreen(url.search), screen);
  }
  assert.equal(readOriginalDesktopScreen('?embedded=1&questDesktopScreen=unknown'), null);
});
