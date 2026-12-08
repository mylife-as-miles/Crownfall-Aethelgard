// [chronicles] How the Quest menu shows the immersive library beside the rest of the menu (library-wiring.ts), run
// against the library's own clock (library-entrance/plan.ts), and the hook lines in crownfall-system.ts.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { entranceLength, EXIT_TIMING, type EntranceStyle } from '../../../shared/chronicles/encyclopedia/entrance';
import { libraryEntranceFrame, libraryExitFrame } from './library-entrance/plan';
import {
  immersiveLibraryActive, libraryBackdrop, libraryPanelShown, libraryReaderShown, librarySoundOnDesktop, listPress, showOnShelfTarget, type LibraryShown,
} from './library-wiring';

const STEP = 5;
const entrance = (style: EntranceStyle) => {
  const frames = [];
  for (let t = 0; t <= entranceLength(style) + 50; t += STEP) frames.push({ t, ...libraryEntranceFrame(style, t) });
  return frames;
};
const exit = (style: EntranceStyle) => {
  const frames = [];
  for (let t = 0; t <= EXIT_TIMING[style] + 50; t += STEP) frames.push({ t, ...libraryExitFrame(style, t) });
  return frames;
};
const BROWSING = { page: 'portal', listOpen: false } as const;
const READING = { page: 'article', listOpen: false } as const;
const LIST = { page: 'portal', listOpen: true } as const;

test('the backdrop stands down while the library is shown, and the menu dims to its dark, never lighter', () => {
  assert.deepEqual(libraryBackdrop(null, 0.58), { hidden: false, dim: 0.58 });
  for (const style of ['gentle', 'still'] as const) {
    for (const f of [...entrance(style), ...exit(style)]) {
      const { hidden, dim } = libraryBackdrop(f, 0.3);
      assert.equal(hidden, f.configuration !== 'hidden', `${style} ${f.t}: the sorcerer and atmosphere go while the library is shown`);
      assert.equal(dim, Math.max(0.3, f.backdropDim));
      assert.ok(dim >= 0.3, 'the menu never gets lighter for the library');
    }
  }
  // The doors phase dims the menu before the portal stands in front of it, so the swap happens in the dark.
  const first = entrance('gentle').find((f) => f.configuration === 'outside')!;
  const before = entrance('gentle').filter((f) => f.t < first.t);
  assert.ok(before.length > 0 && before.every((f) => !libraryBackdrop(f, 0).hidden));
  assert.ok(before[before.length - 1].backdropDim > 0.95, 'all but dark when the backdrop goes');
});

test('the reader stands aside for the doors, and while the visitor browses the room; it is there to read and for the list', () => {
  for (const f of entrance('gentle')) {
    if (f.configuration === 'outside') {
      for (const reader of [BROWSING, READING, LIST]) assert.equal(libraryReaderShown(f, reader), false, `${f.t}: the doors are where the screen stands`);
    } else if (f.configuration === 'inside') {
      assert.equal(libraryReaderShown(f, BROWSING), false, `${f.t}: browsing, the shelves are in view`);
      assert.equal(libraryReaderShown(f, READING), true, `${f.t}: a book is being read`);
      assert.equal(libraryReaderShown(f, LIST), true, `${f.t}: the list is open`);
    } else assert.equal(libraryReaderShown(f, BROWSING), true);
  }
  // Leaving: the closed reader shows the archive again only once the room has gone, at black.
  for (const f of exit('gentle')) assert.equal(libraryReaderShown(f, { page: null, listOpen: false }), f.configuration === 'hidden');
  // Without the library (not built, or another screen), the reader is never touched.
  assert.equal(libraryReaderShown(null, BROWSING), true);
});

test('the native panel (the browser preview) stays in the room; it only stands aside for the doors', () => {
  for (const f of entrance('gentle')) assert.equal(libraryPanelShown(f), f.configuration !== 'outside');
  assert.equal(libraryPanelShown(null), true);
});

test('comfort and reach: the reader never vanishes while the visitor stands outside the room, and Exit VR stays reachable', () => {
  // The hidden configuration (nothing of the library in view) always leaves the reader and the panel as they were.
  const hidden: LibraryShown = { configuration: 'hidden', hideReader: false, hideMenuBackdrop: false, backdropDim: 0.4 };
  assert.equal(libraryReaderShown(hidden, BROWSING), true);
  assert.equal(libraryPanelShown(hidden), true);
  // The room's desk carries Exit VR, and it is honoured whatever the room is doing (immersive-library.ts press()).
  const source = readFileSync(new URL('./library-entrance/immersive-library.ts', import.meta.url), 'utf8');
  assert.match(source, /if \(control\.kind === 'exit'\) \{ this\.options\.onExitVR\?\.\(\); return; \}/u);
});

test('sounds follow the bus that is sounding; List toggles the list; the bridge flag needs a session and a built room', () => {
  assert.equal(librarySoundOnDesktop(true, true), true);
  assert.equal(librarySoundOnDesktop(true, false), false, 'a desktop app that does not listen: the Quest plays it');
  assert.equal(librarySoundOnDesktop(false, true), false, 'the browser preview, or a pause: the Quest plays it');
  assert.deepEqual(listPress(null, 'korvenia'), { open: 'korvenia', show: true });
  assert.deepEqual(listPress('korvenia', 'solforiz'), { open: 'solforiz', show: true });
  assert.deepEqual(listPress('korvenia', 'korvenia'), { open: null, show: false });
  assert.equal(immersiveLibraryActive(true, true), true);
  assert.equal(immersiveLibraryActive(false, true), false, 'not built yet: the projected reader keeps its own doors');
  assert.equal(immersiveLibraryActive(true, false), false);
});

test('the menu system wires the library as its builder asked', () => {
  const source = readFileSync(new URL('../crownfall-system.ts', import.meta.url), 'utf8');
  const has = (pattern: RegExp, why: string) => assert.match(source, pattern, why);
  has(/import\('\.\/chronicles\/library-entrance\/immersive-library\.js'\)/u, 'loaded on demand, as its own chunk');
  has(/import type \{ ImmersiveLibrary, LibraryCue \}/u, 'no static import of the room');
  has(/items: ENCYCLOPEDIA_SHELVES\.flatMap\(shelf => catalogue\.shelf\(shelf\)\)/u, 'every shelf of the visitor\'s catalogue');
  has(/markerOf: item => getCanonMarker\(item\.canonStatus, CHRONICLES_CONTENT_POLICY\)/u, 'proposal markers');
  has(/onExitVR: \(\) => void this\.exit\(\)/u, 'Exit VR from the desk');
  has(/floorY: this\.world\.renderer\.xr\.isPresenting \? 0 : undefined/u, 'placed on the floor in XR');
  has(/this\.legacy\?\.placeAnchor\(this\.anchor\.position, this\.anchor\.rotation\.y, true\);\n\s+this\.placeLibrary\(\);/u, 'recenter places it');
  has(/if \(this\.libraryEnter\(style, [^\n]+\?\? 'shared'\)\) this\.encSound\.start\(style, 'enter'\);\n\s+else this\.startEncEntrance\('enter', style\);/u, 'the native panel keeps its doors as the fallback');
  has(/watchProjectedReader\(root, reader => this\.onProjectedReader\(reader\)\)/u, 'XR follows the projected reader');
  has(/this\.updateLibrary\(delta, motion && !paused\);/u, 'every frame, still while paused');
  has(/connect: commands => this\.desktopCommands\.connect\(commands\)/u, 'the bridge offers its channel');
  has(/immersiveLibraryActive\(!!this\.library\?\.ready, this\.state\.entered\)/u, 'the bridge flag');
});

test('Show on the shelf: the room takes it while in view or coming in; the reader in use stands aside until asked for again', () => {
  const inside: LibraryShown = { configuration: 'inside', hideReader: false, hideMenuBackdrop: true, backdropDim: 0.9 };
  // The projected reader stands aside while the room shows the book, whatever page it was on (search, the notebook...).
  for (const page of ['search', 'bookmarks', 'chronology', 'portal', 'article']) {
    assert.equal(libraryReaderShown(inside, { page, listOpen: true, showing: true }), false, page);
    assert.equal(libraryReaderShown(inside, { page, listOpen: true, showing: false }), true, `${page}: asked for again`);
  }
  // The native panel stands aside the same way in the room; never outside it, and never without the room.
  assert.equal(libraryPanelShown(inside, true), false);
  assert.equal(libraryPanelShown(inside, false), true);
  assert.equal(libraryPanelShown(null, true), true);
  for (const f of entrance('gentle')) if (f.configuration !== 'inside') assert.equal(libraryPanelShown(f, true), libraryPanelShown(f), `${f.t}`);
  for (const f of entrance('gentle')) if (f.configuration === 'hidden') assert.equal(libraryReaderShown(f, { page: 'search', listOpen: false, showing: true }), true);
  // Where it goes: the room when it is shown or coming in and built; otherwise the reader's own list.
  assert.equal(showOnShelfTarget({ configuration: 'inside', mode: null }, true), 'room');
  assert.equal(showOnShelfTarget({ configuration: 'outside', mode: 'enter' }, true), 'room', 'shown once the visitor has arrived');
  assert.equal(showOnShelfTarget({ configuration: 'hidden', mode: 'enter' }, true), 'room');
  assert.equal(showOnShelfTarget({ configuration: 'inside', mode: 'exit' }, true), 'reader', 'leaving');
  assert.equal(showOnShelfTarget({ configuration: 'hidden', mode: null }, true), 'reader');
  assert.equal(showOnShelfTarget({ configuration: 'inside', mode: null }, false), 'reader', 'not built');
  assert.equal(showOnShelfTarget(null, false), 'reader');
  // The system: the request is checked against the Quest's own catalogue, only in XR with the projected reader; any
  // later wish of the reader (a command, a page, the room leaving) brings the reader back.
  const source = readFileSync(new URL('../crownfall-system.ts', import.meta.url), 'utf8');
  assert.match(source, /libraryRequestArticle\(request, \(article\) => this\.encCatalogue\(\)\.visible\(article\)\)/u);
  assert.match(source, /return !!id && this\.libraryProjected\(\) && this\.showInRoom\(id\);/u);
  assert.match(source, /this\.libraryList = null;\n\s+this\.libraryShowing = true;/u, 'the list is put away and the screen lowered');
  assert.match(source, /private libraryCommand\(command: EmbeddedEncyclopediaCommand\): void \{\n\s+this\.stopShowing\(\);/u);
  assert.match(source, /this\.libraryShowing = false;\n\s+this\.library\?\.endShow\(\);/u, 'the shown book and its label end with it');
  assert.match(source, /showing: this\.libraryShowing \}/u);
});
