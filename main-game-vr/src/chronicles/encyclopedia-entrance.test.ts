// The library's entrance on the native panel: the frame-to-element mapping over the shared clock, and the
// generated doors (inside the reader, above it, hidden by default, out of the way of every press).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { doorSwing, entranceLength, ENTRANCE_TIMING, EXIT_TIMING, lampsLit } from '../../../shared/chronicles/encyclopedia/entrance';
import { ENCYCLOPEDIA_COPY } from '../../../shared/chronicles/encyclopedia/interface';
import { QUEST_ENCYCLOPEDIA_ENTRANCE as ENTRANCE, QUEST_ENCYCLOPEDIA_IDS, QUEST_UI_LAYOUT } from '../ui-contract';
import {
  createEncyclopediaEntranceView, encyclopediaEntranceView, encyclopediaExitView, questEntranceStyle, type EncyclopediaEntranceView,
} from './encyclopedia-entrance';

const LEAF = ENTRANCE.doorway.width / 2;
const COUNT = ENTRANCE.lamps.count;
const copy = (view: EncyclopediaEntranceView) => ({ ...view, lamps: [...view.lamps] });
/** Each leaf's drawn edges in panel units: a leaf scales about its centre, then moves by its offset. */
const edges = (view: EncyclopediaEntranceView) => {
  const leftCentre = ENTRANCE.doorway.x + LEAF / 2 + view.leftOffset;
  const rightCentre = ENTRANCE.doorway.x + LEAF * 1.5 + view.rightOffset;
  return {
    leftHinge: leftCentre - view.doorWidth / 2, leftMeeting: leftCentre + view.doorWidth / 2,
    rightMeeting: rightCentre - view.doorWidth / 2, rightHinge: rightCentre + view.doorWidth / 2,
  };
};

test('the native panel plays the headset style: the doors and the light, or a still fade under reduced motion', () => {
  assert.equal(questEntranceStyle(false, false), 'gentle');
  assert.equal(questEntranceStyle(false, true), 'gentle');
  assert.equal(questEntranceStyle(true, false), 'still');
  assert.equal(questEntranceStyle(true, true), 'still');
});

test('gentle: closed doors under the lintel, then they part as the lamps are lit, then the wall fades to the reader', () => {
  const timing = ENTRANCE_TIMING.gentle, total = entranceLength('gentle');
  const start = encyclopediaEntranceView('gentle', 0);
  assert.deepEqual([start.shown, start.opacity, start.openness, start.doorWidth, start.lit, start.done], [true, 1, 0, LEAF, 0, false]);
  assert.ok(start.lamps.every((value) => value === ENTRANCE.lampDim));
  // The doors phase holds still, so the change-only writer sends nothing through it.
  assert.deepEqual(copy(encyclopediaEntranceView('gentle', timing.doors - 1)), copy(start));
  // Opening: the shared door easing and the shared lamp count, the overlay fully drawn.
  for (const share of [0.1, 0.25, 0.5, 0.75, 0.9]) {
    const view = encyclopediaEntranceView('gentle', timing.doors + share * timing.open);
    assert.equal(view.opacity, 1);
    assert.ok(Math.abs(view.openness - doorSwing(share)) < 0.001, `openness at ${share}`);
    assert.equal(view.lit, lampsLit(COUNT, share));
    assert.deepEqual(view.lamps, Array.from({ length: COUNT }, (_, index) => index < view.lit ? 1 : ENTRANCE.lampDim));
  }
  // Arriving: fully open, every lamp lit, the wall fading.
  const arriving = encyclopediaEntranceView('gentle', timing.doors + timing.open + timing.arrive / 2);
  assert.equal(arriving.openness, 1);
  assert.equal(arriving.lit, COUNT);
  assert.ok(Math.abs(arriving.opacity - 0.5) < 0.01);
  assert.equal(arriving.hallGlow, 1);
  // The last frame before the end still shows; at the end the overlay is hidden.
  assert.ok(encyclopediaEntranceView('gentle', total - 1).shown);
  const end = encyclopediaEntranceView('gentle', total);
  assert.deepEqual([end.shown, end.opacity, end.done], [false, 0, true]);
  assert.equal(encyclopediaEntranceView('gentle', Number.POSITIVE_INFINITY).shown, false, 'a skip lands on the end');
});

test('the leaves narrow toward their hinges and nothing grows or comes toward the visitor', () => {
  let previous = encyclopediaEntranceView('gentle', 0);
  for (let elapsed = 0; elapsed <= entranceLength('gentle'); elapsed += 5) {
    const view = encyclopediaEntranceView('gentle', elapsed);
    const at = edges(view);
    assert.ok(Math.abs(at.leftHinge - ENTRANCE.doorway.x) < 0.01, `left hinge at ${elapsed}`);
    assert.ok(Math.abs(at.rightHinge - (ENTRANCE.doorway.x + ENTRANCE.doorway.width)) < 0.01, `right hinge at ${elapsed}`);
    assert.ok(view.doorScale <= 1 && view.doorScale >= 1 - ENTRANCE.openShare - 0.001);
    assert.ok(view.openness >= previous.openness, 'the doors only open');
    assert.ok(view.opacity <= previous.opacity, 'the wall only fades');
    assert.ok(view.lit >= previous.lit, 'lamps once lit stay lit');
    assert.ok(at.leftMeeting <= at.rightMeeting + 0.01, 'the leaves never cross');
    previous = view;
  }
});

test('reduced motion: a cross-fade from the closed doors, nothing moves', () => {
  for (let elapsed = 0; elapsed < entranceLength('still'); elapsed += 10) {
    const view = encyclopediaEntranceView('still', elapsed);
    assert.equal(view.openness, 0);
    assert.equal(view.doorScale, 1);
    assert.equal(view.leftOffset, 0);
    assert.equal(view.rightOffset, 0);
    assert.ok(Math.abs(view.opacity - (1 - elapsed / ENTRANCE_TIMING.still.arrive)) < 0.001);
  }
  assert.equal(encyclopediaEntranceView('still', entranceLength('still')).shown, false);
});

test('a style with a hall lights its lamps in the hall, not while the doors open', () => {
  const timing = ENTRANCE_TIMING.full;
  assert.equal(encyclopediaEntranceView('full', timing.doors + timing.open * 0.9).lit, 0);
  assert.equal(encyclopediaEntranceView('full', timing.doors + timing.open + timing.hall * 0.5).lit, lampsLit(COUNT, 0.5));
  assert.equal(encyclopediaEntranceView('full', timing.doors + timing.open + timing.hall * 0.5).openness, 1);
});

test('leaving: the doors swing shut over the reader in the exit time, or fade in still under reduced motion', () => {
  const length = EXIT_TIMING.gentle;
  const start = encyclopediaExitView('gentle', 0);
  assert.deepEqual([start.shown, start.opacity, start.openness, start.done], [true, 0, 1, false]);
  assert.equal(encyclopediaExitView('gentle', length * 0.35).opacity, 1, 'the wall is back early in the swing');
  let previous = start;
  for (let elapsed = 0; elapsed <= length; elapsed += 5) {
    const view = encyclopediaExitView('gentle', elapsed);
    assert.ok(view.openness <= previous.openness, 'the doors only close');
    assert.ok(Math.abs(edges(view).leftHinge - ENTRANCE.doorway.x) < 0.01);
    previous = view;
  }
  const end = encyclopediaExitView('gentle', length);
  assert.deepEqual([end.shown, end.opacity, end.openness, end.done], [true, 1, 0, true], 'closed doors over the outgoing reader');
  assert.equal(encyclopediaExitView('gentle', length - 1).done, false);
  for (let elapsed = 0; elapsed <= EXIT_TIMING.still; elapsed += 10) assert.equal(encyclopediaExitView('still', elapsed).openness, 0);
  assert.equal(encyclopediaExitView('still', EXIT_TIMING.still / 2).opacity, 0.5);
  assert.ok(encyclopediaExitView('still', EXIT_TIMING.still).done);
});

test('a frame is written into the view it is given, so the per-frame update allocates nothing', () => {
  const out = createEncyclopediaEntranceView(), lamps = out.lamps;
  assert.equal(encyclopediaEntranceView('gentle', 900, out), out);
  assert.equal(encyclopediaExitView('gentle', 300, out), out);
  assert.equal(out.lamps, lamps);
  assert.equal(out.lamps.length, COUNT);
});

// The generated panel (check:sync keeps it equal to the generator's output).
const uikitml = readFileSync(new URL('../../public/ui/menu.uikitml', import.meta.url), 'utf8');
function element(source: string, id: string): string {
  const start = source.indexOf(` id="${id}"`);
  assert.ok(start >= 0, `missing ${id}`);
  const open = source.lastIndexOf('<', start), tag = /^<(\w+)/u.exec(source.slice(open))![1];
  let depth = 0;
  for (const match of source.slice(open).matchAll(new RegExp(`<(/?)${tag}\\b[^>]*?(/?)>`, 'gu'))) {
    if (match[2]) continue;
    depth += match[1] ? -1 : 1;
    if (depth === 0) return source.slice(open, open + match.index! + match[0].length);
  }
  throw new Error(`${id} is not closed`);
}
const style = (markup: string) => /^<\w+[^>]*?style="([^"]*)"/u.exec(markup)![1];
const box = (css: string) => {
  const value = (name: string) => Number(new RegExp(`(?:^|; )${name}: ([\\d.-]+)`, 'u').exec(css)![1]);
  return { x: value('position-left'), y: value('position-top'), width: value('width'), height: value('height') };
};
const inside = (inner: { x: number; y: number; width: number; height: number }, outer: typeof inner) =>
  inner.x >= outer.x - 0.01 && inner.y >= outer.y - 0.01 && inner.x + inner.width <= outer.x + outer.width + 0.01 && inner.y + inner.height <= outer.y + outer.height + 0.01;

test('the generated doors lie over the whole reader, above it, hidden until they play, and press only as one wall', () => {
  const reader = element(uikitml, QUEST_ENCYCLOPEDIA_IDS.view);
  const overlay = element(reader, ENTRANCE.ids.overlay);
  const css = style(overlay);
  assert.ok(reader.endsWith(`${overlay}</div>`), 'the doors are the reader\'s last element');
  assert.match(css, /display: none;/u);
  assert.match(css, /pointer-events: auto;/u);
  assert.deepEqual(box(css), { ...ENTRANCE.area });
  // Every target and text of the reader lies under the wall, which is at least the menu's hit size.
  const rest = reader.slice(0, reader.length - overlay.length - '</div>'.length);
  const targets = Array.from(rest.matchAll(/<button id="([^"]+)"[^>]*style="([^"]*)"/gu));
  assert.ok(targets.length > 40);
  for (const match of targets) assert.ok(inside(box(match[2]), ENTRANCE.area), `${match[1]} is outside the doors`);
  assert.ok(Math.min(ENTRANCE.area.width, ENTRANCE.area.height) >= QUEST_UI_LAYOUT.minimumHitSize);
  // Above the reader: its own z offset over the highest in the reader, and every layer above it higher still.
  const readerOffsets = Array.from(rest.matchAll(/z-index-offset: (\d+)/gu), (match) => Number(match[1]));
  const overlayOffsets = Array.from(overlay.matchAll(/z-index-offset: (\d+)/gu), (match) => Number(match[1]));
  assert.equal(overlayOffsets[0], ENTRANCE.zIndex);
  assert.ok(ENTRANCE.zIndex > Math.max(...readerOffsets));
  assert.ok(overlayOffsets.every((value) => value >= ENTRANCE.zIndex));
  // No control inside, and nothing above the wall takes a pointer: the wall alone receives a press.
  assert.ok(!/<button\b/u.test(overlay));
  const layers = Array.from(overlay.matchAll(/<(?:div|span)\b[^>]*style="([^"]*)"/gu), (match) => match[1]).slice(1);
  assert.ok(layers.length > 0 && layers.every((value) => /pointer-events: none;/u.test(value)));
  // The doorway, the lintel and the leaves sit inside the wall; the lamps inside the lintel.
  const area = { x: 0, y: 0, width: ENTRANCE.area.width, height: ENTRANCE.area.height };
  for (const id of [ENTRANCE.ids.hall, ENTRANCE.ids.doorLeft, ENTRANCE.ids.doorRight, ENTRANCE.ids.lintel]) {
    assert.ok(inside(box(style(element(overlay, id))), area), `${id} is outside the wall`);
  }
  const lintel = box(style(element(overlay, ENTRANCE.ids.lintel)));
  for (let index = 0; index < COUNT; index++) {
    assert.ok(inside(box(style(element(overlay, ENTRANCE.ids.lamp(index)))), { x: 0, y: 0, width: lintel.width, height: lintel.height }));
  }
  assert.equal(box(style(element(overlay, ENTRANCE.ids.doorLeft))).width + box(style(element(overlay, ENTRANCE.ids.doorRight))).width, ENTRANCE.doorway.width);
  assert.ok(ENTRANCE.doorway.height > LEAF * 2, 'tall leaves');
});

test('the lintel bears the library\'s title in plain ASCII at the reader\'s text sizes', () => {
  const title = element(uikitml, ENTRANCE.ids.lintelTitle);
  assert.ok(title.includes(`>${ENCYCLOPEDIA_COPY.title.toUpperCase()}</span>`));
  assert.ok(Number(/font-size: ([\d.]+)/u.exec(style(title))![1]) >= 16);
  const overlay = element(uikitml, ENTRANCE.ids.overlay);
  assert.ok(/^[\x20-\x7e]*$/u.test(overlay.replace(/<[^>]*>/gu, '')), 'only printable ASCII in the doors');
});
