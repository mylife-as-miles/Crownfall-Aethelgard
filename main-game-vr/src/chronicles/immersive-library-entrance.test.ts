// The immersive Chronicles Library on Quest (library-entrance/): the entrance's clock as the headset draws it,
// the comfort rules on it, the reading room's layout and books, the taken book, the candles and the devices.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ENTRANCE_TIMING, EXIT_TIMING, entranceLength, type EntranceStyle } from '../../../shared/chronicles/encyclopedia/entrance';
import { ENCYCLOPEDIA_LOCKED, ENCYCLOPEDIA_SHELVES, getEncyclopedia } from '../../../shared/chronicles/encyclopedia/catalogue';
import { CHRONICLES_CONTENT_POLICY } from '../../../shared/chronicles/status';
import {
  ARRIVE_FADE, DIM_END, DOOR_SIDE, FACADE_Z, LAMP_COUNT, LIBRARY, WINDOW_SIDE, arriveStart, createLibraryFrame, cutTime, exitCutTime,
  leafPose, libraryCues, libraryEntranceFrame, libraryExitFrame, libraryPlacement, roomOffset, sideAngle, skipTo, visitorFrame, type LibraryPose,
} from './library-entrance/plan';
import {
  CASES, DESK, DESK_CONTROLS, SECTIONS, SECTION_SIDES, deskControlPlace, deskPose, facedSection, heldReadingPlace, layoutBooks, readingPlace, returningBook, shelfSpace,
  takenBook,
} from './library-entrance/room';
import { DEVICE_PATHS, DOOR_DEVICES, flattenPath } from './library-entrance/devices';
import { CANDLE_REACH, GROUP_SIZE, clusterCandles, mortonKey } from './library-entrance/candles';
import { buildArchitecture, SURFACES } from './library-entrance/architecture';
import { buildFittings, buildLeaf } from './library-entrance/furniture';
import { MeshWriter } from './library-entrance/mesh';
import {
  HOVER, HoverHistory, LATCH, SHOW, TRAY, bookSight, deskTopToVisitor, hardToPoint, markGlow, pickShelf, reachOrigin, shelfHitBox, trayCaption, trayHitBox, trayPageOf, trayPages,
} from './library-entrance/targeting';
import { PORTAL_LIGHT, portalBake, portalLights } from './library-entrance/portal-light';
import { bake, lightWeight } from './library-entrance/mesh';
import { BOOK_SCALE, clothLinear, platePlace, sectionToRoom, slotPlacement, type BookSlot } from './library-entrance/room';
import { bookGeometry, fillBooks, writeSlot } from './library-entrance/library-scene';
import { CLOTH_KEY, bookMaterial, createUniforms } from './library-entrance/materials';
import { ColorManagement, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, Texture, Vector3 } from '@iwsdk/core';
import { SHELF_CLOTH, bookLook } from '../../../shared/chronicles/encyclopedia/books';

const POSE: LibraryPose = { head: [0.3, 1.62, -0.2], yaw: 0.4, posture: 'standing', panelDistance: 1.5, floorY: 0 };
const STEP = 2;
const run = (style: EntranceStyle, to = entranceLength(style) + 100) => {
  const frames = [];
  for (let t = 0; t <= to; t += STEP) frames.push({ t, ...libraryEntranceFrame(style, t) });
  return frames;
};
const items = ENCYCLOPEDIA_SHELVES.flatMap((shelf) => getEncyclopedia(CHRONICLES_CONTENT_POLICY, ENCYCLOPEDIA_LOCKED).shelf(shelf));

test('a headset plays the doors, the light and the arrive fade; the doors, the dim and the portal come in order', () => {
  const frames = run('gentle');
  const first = (predicate: (f: (typeof frames)[number]) => boolean) => frames.find(predicate)?.t ?? Infinity;
  assert.equal(frames[0].configuration, 'hidden');
  assert.ok(first((f) => f.configuration === 'outside') >= ENTRANCE_TIMING.gentle.doors * DIM_END - STEP);
  assert.ok(first((f) => f.doorOpen > 0) >= ENTRANCE_TIMING.gentle.doors);
  assert.ok(first((f) => f.configuration === 'inside') >= cutTime('gentle') - STEP);
  const end = frames[frames.length - 1];
  assert.deepEqual([end.done, end.configuration, end.fade, end.lampsLit, end.hideMenuBackdrop, end.hideReader], [true, 'inside', 0, LAMP_COUNT, true, false]);
  // The reader's screen is kept out of the way only while the portal stands where it would.
  for (const f of frames) assert.equal(f.hideReader, f.configuration === 'outside');
});

test('comfort: the room changes place only while the view is fully faded, and the visitor is never moved', () => {
  for (const style of ['gentle', 'still', 'short', 'full'] as const) {
    const frames = run(style);
    let previous = libraryPlacement(POSE, frames[0].configuration === 'outside' ? 'outside' : 'inside', 3);
    let shown = frames[0].configuration !== 'hidden';
    for (const f of frames) {
      if (f.configuration === 'hidden') continue;
      const placement = libraryPlacement(POSE, f.configuration, 3);
      if (shown && JSON.stringify(placement) !== JSON.stringify(previous)) assert.ok(f.fade >= 0.999, `${style}: moved at ${f.t} ms with the view at ${f.fade}`);
      previous = placement; shown = true;
    }
    // The visitor's frame is the recentred pose and nothing in the clock changes it.
    assert.deepEqual(visitorFrame(POSE), { position: [0.3, 0, -0.2], yaw: 0.4 });
  }
  const source = ['immersive-library.ts', 'library-scene.ts'].map((file) => readFileSync(new URL(`./library-entrance/${file}`, import.meta.url), 'utf8')).join('\n');
  assert.doesNotMatch(source, /\.player\b|xrOrigin|camera\.position\.(set|copy)|view\.position\.(set|copy)/u, 'the library never moves the rig or the camera');
});

test('comfort: the fade is the only change over the whole view, brief, and only when arriving (or the menu dim)', () => {
  const frames = run('gentle');
  const faded = frames.filter((f) => f.fade > 0);
  assert.ok(faded.every((f) => f.phase === 'arrive'));
  const ms = faded.length * STEP;
  assert.ok(ms >= 250 && ms <= 420, `the arrive fade lasts ${ms} ms`);
  assert.ok(Math.abs(ENTRANCE_TIMING.gentle.arrive * (ARRIVE_FADE.out + ARRIVE_FADE.hold + ARRIVE_FADE.in) - 360) < 1e-6);
  // The night round the portal rises only in the doors phase and holds; it is never over the room inside.
  for (const f of frames) {
    if (f.phase !== 'doors' && f.configuration !== 'inside') assert.equal(f.night, 1);
    if (f.configuration === 'inside') assert.equal(f.night, 0);
  }
});

test('comfort: the doors only turn about their hinges, inward, away from the visitor, and never close while opening', () => {
  let last = 0;
  for (const f of run('gentle')) {
    if (f.configuration !== 'outside') continue;
    assert.ok(f.doorOpen >= last - 1e-9); last = f.doorOpen;
  }
  for (const side of ['left', 'right'] as const) {
    const closed = leafPose(side, 0), open = leafPose(side, 1);
    assert.deepEqual(open.hinge, closed.hinge, 'the hinge never moves');
    // The free edge, a leaf's width from the hinge (local x = dir * width), turned about +y as Three turns it,
    // swings toward -z: into the room, away from the visitor.
    const x = (side === 'left' ? 1 : -1) * LIBRARY.leaf.width;
    const z = closed.hinge[2] - x * Math.sin(open.rotationY);
    assert.ok(z < closed.hinge[2], `${side} leaf swings inward`);
    assert.ok(Math.abs(open.rotationY) <= LIBRARY.leaf.openAngle + 1e-9);
  }
  // In the leaf's own frame every vertex is on its side of the hinge line (x = 0), so a turn of its pivot is all.
  for (const side of ['left', 'right'] as const) {
    const oak = new MeshWriter(), metal = new MeshWriter();
    buildLeaf(side, oak, metal);
    const xs = [...oak.positions, ...metal.positions].filter((_, i) => i % 3 === 0);
    if (side === 'left') assert.ok(Math.min(...xs) > -0.04); else assert.ok(Math.max(...xs) < 0.04);
  }
});

test('reduced motion: no doors, no dust, no shafts; a fade straight into the room', () => {
  const frames = run('still');
  assert.ok(frames.every((f) => f.configuration !== 'outside' && f.doorOpen === 0 && f.dust === 0 && f.shafts === 0));
  assert.equal(frames[frames.length - 1].configuration, 'inside');
  assert.deepEqual(libraryCues('enter', 'still').map((c) => c.name), ['arrive']);
});

test('a press skips through the fade, never by a cut in plain view; leaving fades the room away', () => {
  assert.equal(skipTo('enter', 'gentle', 300), arriveStart('gentle'));
  assert.equal(skipTo('enter', 'gentle', arriveStart('gentle') + 50), arriveStart('gentle') + 50);
  assert.equal(libraryEntranceFrame('gentle', arriveStart('gentle')).configuration, 'outside');
  const before = libraryExitFrame('gentle', exitCutTime('gentle') - 1), after = libraryExitFrame('gentle', exitCutTime('gentle') + 1);
  assert.equal(before.configuration, 'inside'); assert.equal(after.configuration, 'hidden');
  assert.ok(before.fade > 0.99 && after.fade > 0.99);
  assert.equal(libraryExitFrame('gentle', EXIT_TIMING.gentle).done, true);
  assert.equal(libraryExitFrame('gentle', EXIT_TIMING.gentle).hideMenuBackdrop, false);
  assert.deepEqual(libraryCues('exit', 'gentle').map((c) => c.name), ['close']);
});

test('the cues come at the doors, the lamps, and the arrival, in order', () => {
  const cues = libraryCues('enter', 'gentle');
  assert.deepEqual(cues.map((c) => [c.name, c.place]), [['doors-open', 'doors'], ['hall-reveal', 'hall'], ['arrive', 'case']]);
  assert.ok(cues.every((cue, i) => i === 0 || cue.at > cues[i - 1].at));
  const open = libraryEntranceFrame('gentle', cues[0].at + 20);
  assert.ok(open.doorOpen > 0);
  assert.equal(libraryEntranceFrame('gentle', cues[1].at + 1).lampsLit, 1);
});

test('the room: six sections round the visitor, the doors and the window between; inside, the asked-for one ahead', () => {
  const sides = SECTIONS.map((s) => SECTION_SIDES[s]);
  assert.equal(new Set(sides).size, 6);
  assert.ok(!sides.includes(DOOR_SIDE) && !sides.includes(WINDOW_SIDE));
  for (const shelf of SECTIONS) {
    const side = SECTION_SIDES[shelf], { yaw } = roomOffset('inside', side), a = sideAngle(side);
    // The side's outward direction, turned by the room's yaw, points ahead (-z).
    const x = Math.sin(a) * Math.cos(yaw) + Math.cos(a) * Math.sin(yaw), z = -Math.sin(a) * Math.sin(yaw) + Math.cos(a) * Math.cos(yaw);
    assert.ok(Math.abs(x) < 1e-9 && Math.abs(z + 1) < 1e-9, shelf);
    assert.equal(facedSection(Math.sin(a), Math.cos(a)), shelf);
    assert.equal(facedSection(Math.sin(a + 0.3), Math.cos(a + 0.3)), shelf);
  }
  assert.equal(facedSection(0, 1), null);
  assert.equal(facedSection(0, -1), null);
  assert.equal(roomOffset('inside', 3).position.join(), '0,0,0', 'inside, the room is centred on the visitor');
  assert.ok(Math.abs(roomOffset('outside', 3).position[2] + LIBRARY.portalDistance + FACADE_Z) < 1e-9);
});

test('every visible article is one book on its own section, fitting its shelf, none overlapping', () => {
  const slots = layoutBooks(items);
  const articles = slots.filter((s) => s.article);
  assert.equal(articles.length, items.length);
  assert.equal(new Set(articles.map((s) => s.article!.id)).size, items.length);
  for (const slot of articles) assert.equal(slot.section, slot.article!.shelf);
  for (const section of SECTIONS) {
    const ranks = articles.filter((s) => s.section === section).map((s) => s.rank).sort((a, b) => a - b);
    assert.deepEqual(ranks, ranks.map((_, i) => i), section);
  }
  const rows = new Map<string, typeof slots>();
  for (const slot of slots) {
    const half = CASES[slot.level].width / 2;
    assert.ok(slot.x - slot.width / 2 >= -half - 1e-6 && slot.x + slot.width / 2 <= half + 1e-6);
    assert.ok(slot.height <= shelfSpace(slot.level, slot.shelf).height);
    const key = `${slot.side}/${slot.level}/${slot.shelf}`;
    rows.set(key, [...(rows.get(key) ?? []), slot]);
  }
  for (const row of rows.values()) {
    const sorted = [...row].sort((a, b) => a.x - b.x);
    for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i - 1].x + sorted[i - 1].width / 2 <= sorted[i].x - sorted[i].width / 2 + 1e-6);
  }
  // Deterministic: the same catalogue shelves the same way; the books of the Prologue join their sections.
  assert.deepEqual(layoutBooks(items).map((s) => s.x), slots.map((s) => s.x));
});

test('the desk is beside the visitor within reach, its controls hand-sized, and never in front of the reader', () => {
  for (const posture of ['standing', 'seated'] as const) {
    const desk = deskPose(posture), eye = LIBRARY.eye[posture];
    const reach = Math.hypot(desk.position[0], desk.top - (eye - 0.2), desk.position[2]);
    assert.ok(reach < 0.85, `${posture}: the desk is ${reach.toFixed(2)} m from the shoulder`);
    assert.ok(desk.top < eye - 0.4);
    // The reader stands ahead (half-width 0.96 m at 1.2 m at least, about 39 degrees); the desk is further round.
    assert.ok(Math.atan2(desk.position[0] - DESK.width / 2 * Math.cos(desk.yaw), -desk.position[2]) > 0.4);
  }
  assert.equal(DESK_CONTROLS.filter((c) => c.kind === 'exit').length, 1, 'Exit VR is always on the desk');
  assert.ok(DESK_CONTROLS.some((c) => c.kind === 'atlas') && DESK_CONTROLS.some((c) => c.kind === 'list'));
  DESK_CONTROLS.forEach((_, i) => { const p = deskControlPlace(i); assert.ok(Math.min(p.w, p.h) >= 0.06, 'a fingertip target'); });
});

test('a taken book comes to reading distance, opens, then hands over; it goes back; reduced motion skips the flight', () => {
  let travel = 0, open = 0, handed = -1;
  for (let t = 0; t < 3; t += 0.01) {
    const f = takenBook(t, true);
    assert.ok(f.travel >= travel - 1e-9 && f.open >= open - 1e-9);
    travel = f.travel; open = f.open;
    if (f.handedOver && handed < 0) handed = t;
    assert.ok(f.slotEmpty);
  }
  assert.ok(handed > 0 && travel === 1 && open === 1);
  assert.deepEqual(takenBook(0, false), { phase: 'reading', travel: 1, open: 1, settle: 1, slotEmpty: true, handedOver: true });
  assert.equal(returningBook(5, true).phase, 'shelved');
  assert.equal(returningBook(0, false).slotEmpty, false);
  for (const posture of ['standing', 'seated'] as const) assert.ok(Math.hypot(...readingPlace(posture).position.map((v, i) => i === 1 ? v - LIBRARY.eye[posture] : v) as [number, number, number]) >= 0.45);
});

test('candles: grouped along the Morton curve, every candle inside its group, the desk candle on its own', () => {
  const writers = buildArchitecture();
  const glows = buildFittings(writers);
  const points = glows.flames.map((f) => ({ position: f.base, lamp: f.lamp, seed: f.seed }));
  const desk = { position: [0.5, 1, -0.3] as const, lamp: -2, seed: 0 };
  const clusters = clusterCandles(points, [desk]);
  assert.equal(clusters.order.length % GROUP_SIZE, 0);
  assert.equal(clusters.order.filter((c) => c.lamp !== -3).length, points.length + 1);
  clusters.order.forEach((candle, i) => {
    if (candle.lamp === -3) return;
    const g = clusters.groups[Math.floor(i / GROUP_SIZE)], d2 = (candle.position[0] - g[0]) ** 2 + (candle.position[1] - g[1]) ** 2 + (candle.position[2] - g[2]) ** 2;
    assert.ok(Math.sqrt(d2) + CANDLE_REACH <= Math.sqrt(g[3]) + 1e-6);
  });
  assert.equal(clusters.order[clusters.order.length - GROUP_SIZE], desk);
  assert.ok(clusters.groups.length <= 12, 'the shaders take twelve groups');
  assert.equal(mortonKey(0, 0, 0), mortonKey(0, 0, 0));
  assert.ok(glows.flames.every((f) => f.lamp >= -1 && f.lamp < LAMP_COUNT));
});

test('the room stays inside the Quest budget and every vertex is finite', () => {
  const writers = buildArchitecture();
  buildFittings(writers);
  let triangles = 0;
  for (const surface of SURFACES) {
    triangles += writers[surface].triangleCount;
    assert.ok(writers[surface].positions.every(Number.isFinite), surface);
  }
  assert.ok(triangles < 40000, `${triangles} static triangles`);
  const books = layoutBooks(items).length;
  assert.ok(books < 3200 && books * 8 + triangles < 70000, `${books} books`);
});

test('the doors carry the four powers, drawn from the desktop library devices', () => {
  const art = readFileSync(new URL('../../../main game/src/chronicles/library/art.ts', import.meta.url), 'utf8');
  for (const [shelf, path] of Object.entries(DEVICE_PATHS)) assert.ok(art.includes(`${JSON.stringify(shelf).replace(/^"(\w+)"$/u, '$1')}: "${path}"`) || art.includes(`"${shelf}": "${path}"`), shelf);
  assert.deepEqual([...DOOR_DEVICES].sort(), ['aethelgard', 'korvenia', 'kwind-09', 'solforiz']);
  for (const path of Object.values(DEVICE_PATHS)) {
    const lines = flattenPath(path);
    assert.ok(lines.length > 0);
    for (const line of lines) for (const [x, y] of line) assert.ok(x > 0 && x < 24 && y > 0 && y < 24, path);
  }
});

// ---------------------------------------------------------------- picking a book at 2.5 m (targeting.ts)

const articleSlots = layoutBooks(items).filter((slot) => slot.article);
/** A ray from the standing visitor's eyes (the room is centred on them) to a point on a spine, in the room's frame. */
const rayTo = (slot: BookSlot, x: number, v = 0.5, slide = 0) => {
  const eye = [0, LIBRARY.eye.standing, 0];
  const p = sectionToRoom(slot.side, x, slot.y + slot.height * v, slot.z + slide);
  const d = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], n = Math.hypot(...d);
  return [eye[0], eye[1], eye[2], d[0] / n, d[1] / n, d[2] / n] as const;
};

test('a hovered spine slides 4 cm out of its row and its hit box widens 1.5 cm a side', () => {
  // A book near the middle of an eye-level row with a neighbour close on its right.
  const index = articleSlots.findIndex((slot, i) => {
    const next = articleSlots[i + 1];
    return slot.level === 'lower' && slot.shelf === 3 && Math.abs(slot.x) < 0.5 && next?.shelf === 3 && next.side === slot.side
      && next.x - next.width / 2 - (slot.x + slot.width / 2) < 0.005;
  });
  assert.ok(index >= 0);
  const slot = articleSlots[index], plain = shelfHitBox(slot, false), hovered = shelfHitBox(slot, true);
  assert.equal(HOVER.slide, 0.04); assert.equal(HOVER.widen, 0.015);
  assert.ok(Math.abs(hovered[5] - plain[5] - 0.04) < 1e-9 && Math.abs(hovered[2] - plain[2] - 0.04) < 1e-9, 'the box comes out with the spine');
  assert.ok(Math.abs((hovered[3] - hovered[0]) - (plain[3] - plain[0]) - 0.03) < 1e-9, 'and is 3 cm wider');
  // Pointing 1 cm past its right edge: the neighbour, unless this book is the one pointed at.
  const edge = slot.x + slot.width / 2 + 0.01;
  const [ox, oy, oz, dx, dy, dz] = rayTo(slot, edge, 0.5, 0.04);
  assert.notEqual(pickShelf(articleSlots, -1, ox, oy, oz, dx, dy, dz)?.index, index);
  assert.equal(pickShelf(articleSlots, index, ox, oy, oz, dx, dy, dz)?.index, index, 'the widened box holds a wandering ray');
  // 2.5 cm past the edge is past the widening: the neighbour takes over.
  const far = rayTo(slot, slot.x + slot.width / 2 + 0.025, 0.5, 0.04);
  assert.equal(pickShelf(articleSlots, index, ...far)?.index, index + 1);
  // Squarely on a book: that book, hovered or not, and a skipped (taken) book is passed through.
  const centre = rayTo(slot, slot.x);
  assert.equal(pickShelf(articleSlots, -1, ...centre)?.index, index);
  assert.notEqual(pickShelf(articleSlots, -1, ...centre, undefined, 0, Infinity, (i) => i === index)?.index, index);
  // The drawn book moves with it: its matrix slides 4 cm toward the room's centre.
  const mesh = new InstancedMesh(bookGeometry(), new MeshBasicMaterial(), 1);
  const at = (slide: number) => { writeSlot(mesh, 0, slot, false, slide); const m = new Matrix4(); mesh.getMatrixAt(0, m); return new Vector3().setFromMatrixPosition(m); };
  const rest = at(0), out = at(HOVER.slide);
  const slid = sectionToRoom(slot.side, slot.x, slot.y, slot.z + HOVER.slide);
  assert.ok(Math.hypot(out.x - slid[0], out.y - slid[1], out.z - slid[2]) < 1e-6, 'straight out of the case, toward the centre');
  assert.ok(Math.abs(rest.distanceTo(out) - 0.04) < 1e-6);
  assert.deepEqual([rest.x, rest.y, rest.z].map((v) => +v.toFixed(6)), slotPlacement(slot).position.map((v) => +v.toFixed(6)));
});

test('a pinch takes the book pointed at 100 ms before it began, so drift while pinching does not mis-pick', () => {
  assert.equal(LATCH.delay, 0.1);
  const history = new HoverHistory(8);
  history.record(0.0, 5);
  history.record(0.5, 5); // the same book again: no new entry
  history.record(1.06, 6); // the pinch's own pull drags the ray onto the neighbour...
  assert.equal(history.latch(1.12), 5, '...but the pinch at 1.12 s takes the book held at 1.02 s');
  history.record(1.3, 6);
  assert.equal(history.latch(1.5), 6, 'a book pointed at for longer is taken');
  // The ray slipped off just before the pinch: the book pointed at within half a second is still the one.
  history.record(2.0, 7); history.record(2.32, -1);
  assert.equal(history.latch(2.36), 7);
  assert.equal(history.latch(3.2), -1, 'long after, nothing');
  // A ray that only just arrived on a book (nothing before it) takes that book.
  const fresh = new HoverHistory(4);
  fresh.record(10, 3);
  assert.equal(fresh.latch(10.02), 3);
  // The ring wraps without losing the latest moments.
  const ring = new HoverHistory(4);
  for (let i = 0; i < 40; i++) ring.record(i * 0.05, i % 3);
  assert.equal(ring.at(39 * 0.05), 0); assert.equal(ring.latch(39 * 0.05 + 0.02), 37 % 3);
  // The runtime freezes the shown target on the latched one while the pinch is held (immersive-library.ts).
  const source = readFileSync(new URL('./library-entrance/immersive-library.ts', import.meta.url), 'utf8');
  assert.match(source, /addEventListener\('pointerdown'/u);
  assert.match(source, /setPointerCapture\?\.\(event\.pointerId\)/u, 'the press is captured, so its release comes back');
  assert.match(source, /addEventListener\('pointerup', \(event\) => this\.pointerUp/u);
  assert.match(source, /const latched = touch \? target : state\.history\.latch\(this\.now\(\)\);/u, 'a ray latches the moment before; a fingertip what it touches');
  assert.match(source, /if \(state\.latched >= 0\) return;/u);
});

test('the tray brings a page of the faced section within a fingertip: about 12 spines, hand-sized, within 0.6 m, paged', () => {
  assert.equal(TRAY.maxBooks, 12);
  for (const section of SECTIONS) {
    const books = articleSlots.filter((slot) => slot.section === section).sort((a, b) => a.rank - b.rank);
    const pages = trayPages(books.map((b) => b.width));
    // Every book once, in shelf order, page after page.
    assert.deepEqual(pages.flatMap((p) => p.cells.map((c) => c.index)), books.map((_, i) => i), section);
    pages.forEach((page, k) => {
      assert.ok(page.count <= TRAY.maxBooks);
      if (k < pages.length - 1) assert.ok(page.count >= 9, `${section} page ${k} holds ${page.count}`);
      const cells = page.cells;
      for (let i = 1; i < cells.length; i++) assert.ok(Math.abs(cells[i].cellLeft - cells[i - 1].cellRight) < 1e-9, 'the cells tile the trough');
      assert.ok(cells[0].cellLeft >= TRAY.left - 1e-9 && cells[cells.length - 1].cellRight <= TRAY.right + 1e-9);
      for (const cell of cells) {
        assert.ok(cell.x - cell.width / 2 >= TRAY.left - 1e-9 && cell.x + cell.width / 2 <= TRAY.right + 1e-9, 'every book stands in the trough');
        const book = books[cell.index];
        for (const posture of ['standing', 'seated'] as const) {
          // The spine's middle within 0.6 m of the reaching shoulder; the cell at least a fingertip (3.5 cm) and 3 degrees.
          const p = deskTopToVisitor(posture, cell.x, TRAY.front, TRAY.floor + book.height * 0.45), o = reachOrigin(posture), eye = [0, LIBRARY.eye[posture], 0];
          assert.ok(Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]) <= 0.6, `${section}: a tray book ${Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]).toFixed(2)} m away`);
          const width = cell.cellRight - cell.cellLeft;
          assert.ok(width >= 0.035);
          assert.ok(2 * Math.atan(width / 2 / Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2])) >= 3 * Math.PI / 180);
        }
        // Hovered, it comes forward with its box.
        const rest = trayHitBox(cell, book.height, book.depth, false), lifted = trayHitBox(cell, book.height, book.depth, true);
        assert.ok(Math.abs(rest[1] - lifted[1] - TRAY.slide) < 1e-9);
      }
    });
    assert.equal(trayPageOf(pages, books.length - 1), pages.length - 1);
    assert.equal(trayPageOf(pages, 0), 0);
  }
  // Every desk control (the six section devices, List, the tray's plate, Return to the Atlas, Exit VR and the tray's
  // page turners) is on the desk within 0.6 m of the reaching shoulder and hand-sized; the turners and the tray clear
  // the plates. (The Previous turner stood 0.68 m away before the desk was turned and raised.)
  for (const posture of ['standing', 'seated'] as const) {
    const o = reachOrigin(posture);
    DESK_CONTROLS.forEach((control, i) => {
      const place = deskControlPlace(i), p = deskTopToVisitor(posture, place.x, place.y, 0.01);
      const reach = Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]);
      assert.ok(reach <= 0.6, `${posture}: ${control.kind}${control.kind === 'section' ? ` ${control.section}` : ''} is ${reach.toFixed(3)} m from the shoulder`);
      // And ahead of the shoulder's plane: a hand reaches it without turning back (an emulated arm would not).
      assert.ok(p[2] <= -0.015, `${posture}: ${control.kind} stands ${p[2].toFixed(3)} m from the shoulder's plane`);
    });
    // A book held while the tray is out stays clear of the desk top (its middle off the desk, or its foot above it).
    const held = heldReadingPlace(posture), desk = deskPose(posture);
    const dx = held.position[0] - desk.position[0], dz = held.position[2] - desk.position[2], c = Math.cos(desk.yaw), s = Math.sin(desk.yaw);
    const lx = c * dx - s * dz, lz = s * dx + c * dz;
    assert.ok(Math.abs(lx) > DESK.width / 2 || Math.abs(lz) > DESK.depth / 2 || held.position[1] - 0.2 > desk.top, `${posture}: the held book clears the desk`);
    for (const kind of ['tray', 'exit', 'atlas'] as const) assert.ok(platePlace(kind).w >= 0.06);
  }
  // The section devices keep a fingertip's gap between their hit areas, and their names do not run into each other.
  const dials = DESK_CONTROLS.map((c, i) => [c, deskControlPlace(i)] as const).filter(([c]) => c.kind === 'section').map(([, p]) => p);
  for (let i = 1; i < dials.length; i++) assert.ok(dials[i].x - dials[i - 1].x - dials[i].w >= 0.01 - 1e-9, 'a gap between section devices');
  // The turners stand clear of the trough's cheeks (furniture.ts buildTrayTrough, 0.318 from the middle).
  DESK_CONTROLS.forEach((control, i) => {
    if (control.kind === 'tray-next' || control.kind === 'tray-previous') assert.ok(Math.abs(deskControlPlace(i).x) - deskControlPlace(i).w / 2 > 0.318);
  });
  const plateTop = Math.max(...(['list', 'tray', 'atlas', 'exit'] as const).map((kind) => platePlace(kind).y + platePlace(kind).h / 2));
  DESK_CONTROLS.forEach((control, i) => {
    const place = deskControlPlace(i);
    assert.ok(Math.min(place.w, place.h) >= 0.06);
    if (control.kind === 'tray-next' || control.kind === 'tray-previous') {
      assert.ok(place.y - place.h / 2 >= plateTop - 1e-9, 'a turner clears the plates');
      assert.ok(Math.abs(place.x) - place.w / 2 >= TRAY.right, 'and stands beyond the tray\'s books');
    }
  });
  assert.ok(TRAY.front - TRAY.slide - 0.01 >= plateTop, 'a hovered tray book clears the plates');
  assert.equal(trayCaption('Aethelgard', { cells: [], first: 12, count: 11 }, 44), 'Aethelgard · 13–23 of 44');
  // Looking down at the desk faces the section behind it: the tray (and List) mean the shelf last looked at.
  const runtime = readFileSync(new URL('./library-entrance/immersive-library.ts', import.meta.url), 'utf8');
  assert.match(runtime, /if \(v\.y > SHELF_GAZE && faced\) this\.shelfFaced = faced;/u);
  assert.match(runtime, /this\.bringTray\(this\.shelfFaced \?\? this\.state\.faced/u);
});

test('colour: a cloth\'s hex reaches the book shader as its linear value, whatever three\'s colour management says', () => {
  // #7a2026 (Aethelgard's base cloth): sRGB 122/255, 32/255, 38/255 decoded by the sRGB transfer function.
  const expected = [0.194618, 0.014444, 0.019382];
  clothLinear('#7a2026').forEach((v, i) => assert.ok(Math.abs(v - expected[i]) < 2e-6, `channel ${i}: ${v}`));
  assert.deepEqual(clothLinear('#ffffff'), [1, 1, 1]);
  assert.deepEqual(clothLinear('#000000'), [0, 0, 0]);
  const slot = { ...articleSlots[0], cloth: '#7a2026', light: false };
  for (const enabled of [true, false]) {
    const before = ColorManagement.enabled;
    ColorManagement.enabled = enabled;
    try {
      const geometry = bookGeometry();
      geometry.setAttribute('book', new InstancedBufferAttribute(new Float32Array(4), 4));
      const mesh = new InstancedMesh(geometry, new MeshBasicMaterial(), 1);
      fillBooks(mesh, [slot]);
      const colour = Array.from(mesh.instanceColor!.array.slice(0, 3));
      colour.forEach((v, i) => assert.ok(Math.abs(v - expected[i]) < 2e-6, `instance colour ${i} = ${v} (management ${enabled})`));
      assert.equal((geometry.getAttribute('book') as InstancedBufferAttribute).getW(0), 0, 'a dark cloth is lettered cream');
    } finally { ColorManagement.enabled = before; }
  }
  // Every shared cloth: its look's `light` decides the lettering, as on the desktop.
  for (const cloths of Object.values(SHELF_CLOTH)) for (const cloth of cloths) assert.ok(clothLinear(cloth).every((v) => v >= 0 && v <= 1));
  assert.equal(articleSlots.every((s) => s.light === bookLook(s.article!).light), true);
  // The shader takes the instance colour as it is (no second decode) and lights it with the desktop's key colour.
  const material = bookMaterial(createUniforms(), new Texture());
  assert.match(material.fragmentShader, /vec3 albedo = vCloth;/u);
  assert.doesNotMatch(material.fragmentShader, /sRGBToLinear|SRGBToLinear|pow\(vCloth/u);
  assert.match(material.vertexShader, /vCloth = instanceColor;/u);
  assert.equal(CLOTH_KEY.color, '#ffd2a0', 'the key the desktop lights its faced case with (hall-lights.ts)');
  const hallLights = readFileSync(new URL('../../../main game/src/chronicles/library/hall/hall-lights.ts', import.meta.url), 'utf8');
  assert.match(hallLights, /key\.color\.set\(0xffd2a0\)/u);
  assert.ok(BOOK_SCALE > 0);
});

void createLibraryFrame;

test('Show on the shelf: the room turns under the fade, the book slides out lit and labelled, the tray when it is hard to point at', () => {
  // The rim pulses a few times from full and then stays lit; with motion reduced it is lit steadily from the start.
  assert.equal(markGlow(0, true), 1);
  assert.ok(Math.abs(markGlow(SHOW.period / 2, true) - SHOW.low) < 1e-9, 'half a period: the low of a pulse');
  for (let t = 0; t < SHOW.period * SHOW.pulses; t += 0.05) { const g = markGlow(t, true); assert.ok(g >= SHOW.low - 1e-9 && g <= 1 + 1e-9); }
  for (const t of [SHOW.period * SHOW.pulses, 10, 1000]) assert.equal(markGlow(t, true), SHOW.hold);
  for (const t of [0, 0.3, 0.6, 5]) assert.equal(markGlow(t, false), SHOW.hold, 'reduced motion: steady');
  assert.ok(SHOW.period >= 1 && SHOW.pulses <= 3, 'slow (about 1.2 s), no flashing');
  // Hard to point at: off the comfortable band, on the gallery, or narrower than a ray's wander.
  const at = (y: number, width = 0.06, level: 'lower' | 'upper' = 'lower') => ({ x: 0, y, z: -0.03, width, height: 0.25, level });
  for (const posture of ['standing', 'seated'] as const) {
    const eye = LIBRARY.eye[posture];
    assert.equal(hardToPoint(at(eye - 0.125), posture), false, 'at eye height, wide enough');
    assert.equal(hardToPoint(at(eye + 0.7), posture), true, 'far up a case');
    assert.equal(hardToPoint(at(eye - 1.3), posture), true, 'down by the floor');
    assert.equal(hardToPoint(at(eye - 0.125, 0.06, 'upper'), posture), true, 'on the gallery');
    assert.equal(hardToPoint(at(eye - 0.125, 0.03), posture), true, 'a narrow spine');
    assert.ok(Math.abs(bookSight(at(eye - 0.125), posture).elevation) < 1e-9);
  }
  // Every article's verdict is a property of its place and width; some, never all, need the tray.
  for (const posture of ['standing', 'seated'] as const) {
    const hard = articleSlots.filter((slot) => hardToPoint(slot, posture)).length;
    assert.ok(hard > 0 && hard < articleSlots.length / 2, `${posture}: ${hard} of ${articleSlots.length}`);
  }
  // The runtime: the turn is the desk dial's, under the fade (the rig is never moved); the slide is the hover's; the
  // tray opens on the book's page; a book taken ends it; the rim only lights an article (not a volume that shares the
  // instance number); the label clears the book.
  const runtime = readFileSync(new URL('./library-entrance/immersive-library.ts', import.meta.url), 'utf8');
  assert.match(runtime, /if \(side !== this\.facingSide\) this\.turn = \{ t: 0, side, applied: false \};/u);
  assert.match(runtime, /on = target === this\.hovered \|\| target === this\.markTarget\(\) \? 1 : 0/u);
  assert.match(runtime, /const tray = hardToPoint\(slot, this\.pose\.posture\);/u);
  assert.match(runtime, /else this\.bringTray\(slot\.section, index\);/u);
  assert.match(runtime, /\/\/ A book taken down ends the reader's "Show on the shelf"\.\n\s+this\.setMark\(-1\);/u);
  assert.match(runtime, /if \(this\.run\?\.mode === 'enter'\) \{ this\.pendingShow = articleId; return true; \}/u, 'waits for the arrival');
  assert.doesNotMatch(runtime, /xr\.getReferenceSpace|setReferenceSpace|player\.position|camera\.position\.set/u, 'nothing moves the visitor');
  const material = bookMaterial(createUniforms(), new Texture());
  assert.match(material.vertexShader, /vMark = abs\(float\(gl_InstanceID\) - uMark\) < \.5 \? article \* uMarkGlow : 0\.;/u);
  assert.match(material.vertexShader, /float article = book\.y >= 0\. \? 1\. : 0\.;/u);
  assert.match(runtime, /v\.y = Math\.max\(v\.y \+ 0\.06, top \+ LABEL_HALF_HEIGHT \+ 0\.015\);/u);
});

test('the portal at night: a baked moon key from the upper left, a warm graze on the lintel, gilt, oak and bronze, no new lights', () => {
  const { moon, graze } = PORTAL_LIGHT;
  assert.ok(moon.direction[0] < 0 && moon.direction[1] > 0 && moon.direction[2] > 0, 'from the upper left, in front');
  const lights = portalLights();
  assert.ok(lights.every((light) => light.channel === 'static'), 'baked once into the vertices: no real-time light');
  // The graze lights only what is above it (the frieze and its name), never the doors below; the moon not the reveal.
  for (const light of lights.slice(1)) {
    assert.ok(light.position[1] < 4.36 && light.position[1] > 3.96, 'between the capitals and the frieze');
    assert.equal(lightWeight(light, [light.position[0], 2.0, FACADE_Z], [0, 0, 1]), 0, 'the doors are not lit by it');
    assert.ok(lightWeight(light, [light.position[0], 4.5, FACADE_Z + 0.22], [0, 0, 1]) > 0, 'the frieze is');
  }
  assert.equal(lights.length, 1 + graze.xs.length);
  assert.equal(lights[0].clip!([0.95 + 0.2, 2, FACADE_Z - 0.3]), false, 'the moon stays out of the doorway\'s reveal');
  // Outside the portal the bake brightens the stone, the oak and the bronze, and gilds the name; inside nothing changes.
  const base = { lights: [], ambient: () => [0.012, 0.013, 0.018] as const, occlusion: () => 1 };
  const one = (surface: string, p: readonly [number, number, number], n: readonly [number, number, number], leaf?: { hinge: readonly [number, number, number] }) => {
    const writer = new MeshWriter(); writer.vertex(p[0], p[1], p[2], n[0], n[1], n[2], 0, 0);
    const c = bake(writer, portalBake(surface, base, leaf)).color; return c[0] + c[1] + c[2];
  };
  const plain = (p: readonly [number, number, number], n: readonly [number, number, number]) => { const w = new MeshWriter(); w.vertex(p[0], p[1], p[2], n[0], n[1], n[2], 0, 0); const c = bake(w, base).color; return c[0] + c[1] + c[2]; };
  const wall: [number, number, number] = [-3, 2, FACADE_Z], out: [number, number, number] = [0, 0, 1];
  assert.ok(one('stone', wall, out) > 3 * plain(wall, out), 'the facade reads under the moon');
  assert.ok(one('text', [0, 4.6, FACADE_Z + 0.223], out) > one('dressed', [0, 4.6, FACADE_Z + 0.223], out), 'the name is gilded');
  assert.ok(one('bronze', [0.3, 2, FACADE_Z], out) > one('stone', [0.3, 2, FACADE_Z], out) * 0.9);
  const hinge = [0.9, 0, FACADE_Z - 0.16] as const;
  assert.ok(one('oak', [-0.4, 1.5, 0.05], out, { hinge }) > 4 * plain([-0.4, 1.5, 0.05], out), 'the door oak reads');
  assert.equal(one('oak', [-0.4, 1.5, -0.05], [0, 0, -1], { hinge }), plain([-0.4, 1.5, -0.05], [0, 0, -1]), 'the leaf\'s inner face keeps the room\'s light');
  assert.equal(one('stone', [0, 1.5, -1], out), plain([0, 1.5, -1], out), 'inside the room nothing changes');
  // The wall lanterns' hotspots are cut by 30%; the library adds no real-time light anywhere.
  assert.equal(PORTAL_LIGHT.lantern, 0.7);
  const runtime = readFileSync(new URL('./library-entrance/immersive-library.ts', import.meta.url), 'utf8');
  assert.match(runtime, /candle\.lamp === -1 \? \(outside \? f\.reveal \* PORTAL_LIGHT\.lantern : 0\)/u);
  for (const file of ['immersive-library.ts', 'library-scene.ts', 'materials.ts', 'portal-light.ts']) {
    const text = readFileSync(new URL(`./library-entrance/${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(text, /new (PointLight|SpotLight|DirectionalLight|HemisphereLight|AmbientLight|RectAreaLight)\b/u, file);
  }
});
