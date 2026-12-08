// Picking a book at 2.5 m with a hand ray, and the tray that brings a shelf within a fingertip's reach. Pure numbers
// (no Three, no DOM), so Node tests check what the headset picks.
//
// At the cases' distance a spine is 0.9 to 2 degrees wide, about what a tracked hand's ray wanders by, and a pinch
// pulls the ray as the fingers close. Three things keep the pick on the book the visitor meant:
// - the book pointed at slides out of its row (HOVER.slide) and its hit box widens on both sides (HOVER.widen), so a
//   small wander keeps it, and its neighbours have to be pointed at squarely to take over;
// - a pinch takes the book that was pointed at a moment before the fingers began to close (HoverHistory, LATCH);
// - "Bring this shelf to the desk" sets a page of the faced section's books upright in a tray on the desk, within a
//   fingertip's reach, each a hand-sized target (trayLayout).
import { LIBRARY, SIDE_ANGLE, ROOM, type LibraryPosture } from './plan.js';
import { deskPose, type BookSlot } from './room.js';
import { deskTopFrame } from './furniture.js';

/** A hovered spine slides out of its row by `slide` metres, its hit box `widen` metres wider on each side; `seconds` to slide. */
export const HOVER = Object.freeze({ slide: 0.04, widen: 0.015, seconds: 0.12 });
/** A pinch takes the book hovered this long before the pinch began (the pinch itself pulls the ray). */
export const LATCH = Object.freeze({ delay: 0.1, keep: 0.5 });

// ---------------------------------------------------------------- the hover history

/**
 * What one pointer has hovered over the last moments, as a ring of (time, target) changes, so a pinch can latch the
 * target hovered `LATCH.delay` before it. Fixed size, no allocation after construction.
 */
export class HoverHistory {
  private readonly times: Float64Array;
  private readonly targets: Int32Array;
  private head = 0;
  private size = 0;

  constructor(capacity = 32) {
    this.times = new Float64Array(capacity);
    this.targets = new Int32Array(capacity);
  }

  /** The pointer is over `target` (-1 for nothing) from `time` (seconds). Repeats of the current target are ignored. */
  record(time: number, target: number): void {
    if (this.size > 0 && this.targets[(this.head - 1 + this.times.length) % this.times.length] === target) return;
    this.times[this.head] = time;
    this.targets[this.head] = target;
    this.head = (this.head + 1) % this.times.length;
    this.size = Math.min(this.size + 1, this.times.length);
  }

  /** The target hovered at `time`, or -1 (nothing, or older than the history holds). */
  at(time: number): number {
    for (let k = 1; k <= this.size; k++) {
      const i = (this.head - k + this.times.length) % this.times.length;
      if (this.times[i] <= time) return this.targets[i];
    }
    return -1;
  }

  /** The latest target, or -1. */
  current(): number { return this.size ? this.targets[(this.head - 1 + this.times.length) % this.times.length] : -1; }

  /**
   * The target a pinch at `time` takes: the one hovered `delay` before, unless the pointer only arrived on it later
   * (then the one under it now). A target hovered within `keep` seconds is preferred to nothing, so a pinch begun
   * just after the ray slipped off a book still takes it.
   */
  latch(time: number, delay: number = LATCH.delay, keep: number = LATCH.keep): number {
    const before = this.at(time - delay);
    if (before >= 0) return before;
    const now = this.current();
    if (now >= 0) return now;
    for (let k = 1; k <= this.size; k++) {
      const i = (this.head - k + this.times.length) % this.times.length;
      if (time - this.times[i] > keep) break;
      if (this.targets[i] >= 0) return this.targets[i];
    }
    return -1;
  }

  clear(): void { this.size = 0; this.head = 0; }
}

// ---------------------------------------------------------------- rays and boxes

export type V3 = [number, number, number];
/** An axis-aligned box: min x, y, z then max x, y, z. */
export type Box = [number, number, number, number, number, number];

/** Where a ray (origin, unit direction) enters a box: the distance and the entered face's axis and sign, or null. */
const rayHit = { t: 0, axis: -1, sign: 0 };
/**
 * Where a ray (origin, unit direction) enters a box between `near` and `far`: the distance and the entered face's axis
 * and sign (the normal), or null. The result is shared: copy what you keep.
 */
export function rayBox(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, box: Readonly<Box>, near = 0, far = Infinity): { t: number; axis: number; sign: number } | null {
  let t0 = near, t1 = far, axis = -1, sign = 0;
  for (let a = 0; a < 3; a++) {
    const o = a === 0 ? ox : a === 1 ? oy : oz, d = a === 0 ? dx : a === 1 ? dy : dz, lo = box[a], hi = box[a + 3];
    if (Math.abs(d) < 1e-12) { if (o < lo || o > hi) return null; continue; }
    let ta = (lo - o) / d, tb = (hi - o) / d, s = -1;
    if (ta > tb) { const swap = ta; ta = tb; tb = swap; s = 1; }
    if (ta > t0) { t0 = ta; axis = a; sign = s; }
    if (tb < t1) t1 = tb;
    if (t0 > t1) return null;
  }
  rayHit.t = t0; rayHit.axis = axis; rayHit.sign = sign;
  return rayHit;
}

/** The squared distance from a point to a box (0 inside). */
export function pointBoxDistance2(px: number, py: number, pz: number, box: Readonly<Box>): number {
  const dx = Math.max(box[0] - px, 0, px - box[3]), dy = Math.max(box[1] - py, 0, py - box[4]), dz = Math.max(box[2] - pz, 0, pz - box[5]);
  return dx * dx + dy * dy + dz * dz;
}

// ---------------------------------------------------------------- the shelves

/** Each side's frame in the room: `out` (from the centre through the side) and `right` (the visitor's right facing it). */
const SIDE_FRAMES = Array.from({ length: ROOM.sides }, (_, side) => {
  const a = side * SIDE_ANGLE;
  return { out: [Math.sin(a), Math.cos(a)] as const, right: [-Math.cos(a), Math.sin(a)] as const };
});

/**
 * A shelved book's hit box in its section's frame (x across, y up, z toward the room's centre from the case front):
 * the book itself, or, while it is hovered, the book slid out by `HOVER.slide` and `HOVER.widen` wider on each side.
 */
export function shelfHitBox(slot: Pick<BookSlot, 'x' | 'y' | 'z' | 'width' | 'height' | 'depth'>, hovered: boolean, out: Box = [0, 0, 0, 0, 0, 0]): Box {
  const widen = hovered ? HOVER.widen : 0, slide = hovered ? HOVER.slide : 0;
  out[0] = slot.x - slot.width / 2 - widen; out[1] = slot.y; out[2] = slot.z - slot.depth + slide;
  out[3] = slot.x + slot.width / 2 + widen; out[4] = slot.y + slot.height; out[5] = slot.z + slide;
  return out;
}

export interface ShelfPick { index: number; t: number; /** The entered face's normal in the room frame. */ normal: V3 }

const pickBox: Box = [0, 0, 0, 0, 0, 0];
/**
 * The book a ray (in the room frame) points at: the nearest hit among `slots`, the hovered one by its widened, slid
 * box, skipping those `skip` names (a book taken down, or standing in the tray). `hovered` is an index into `slots` or
 * -1. Writes `out` and returns it, or null; allocation-free.
 */
export function pickShelf(slots: readonly BookSlot[], hovered: number, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number,
  out: ShelfPick = { index: -1, t: 0, normal: [0, 0, 0] }, near = 0, far = Infinity, skip?: (index: number) => boolean): ShelfPick | null {
  let side = -1, found = false, best = far;
  let sox = 0, soz = 0, sdx = 0, sdz = 0;
  const apothem = ROOM.apothem;
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    if (skip?.(i)) continue;
    if (slot.side !== side) {
      side = slot.side;
      const f = SIDE_FRAMES[side];
      // Section frame: x = p . right, z = apothem - p . out.
      sox = ox * f.right[0] + oz * f.right[1]; soz = apothem - (ox * f.out[0] + oz * f.out[1]);
      sdx = dx * f.right[0] + dz * f.right[1]; sdz = -(dx * f.out[0] + dz * f.out[1]);
    }
    const hit = rayBox(sox, oy, soz, sdx, dy, sdz, shelfHitBox(slot, i === hovered, pickBox), near, best);
    if (!hit || hit.t >= best) continue;
    best = hit.t; found = true;
    const f = SIDE_FRAMES[slot.side];
    // Back to the room frame: section x is `right`, section z is -`out`.
    const nx = hit.axis === 0 ? hit.sign : 0, ny = hit.axis === 1 ? hit.sign : 0, nz = hit.axis === 2 ? hit.sign : 0;
    out.index = i; out.t = hit.t;
    out.normal[0] = nx * f.right[0] - nz * f.out[0]; out.normal[1] = ny; out.normal[2] = nx * f.right[1] - nz * f.out[1];
  }
  return found ? out : null;
}

// ---------------------------------------------------------------- the tray on the desk

/**
 * The tray in the desk top's frame (x across, y up the slope away from the visitor, z out of the surface): a low oak
 * trough across the front of the top, where the section devices are, its books standing in it with their spines
 * toward the visitor; the page turners at its two ends. `maxBooks` a page.
 */
export const TRAY = Object.freeze({
  /** Book space across the trough (metres), and the gap between books. */
  left: -0.305, right: 0.305, gap: 0.004,
  /** The spines' faces (desk-top y) and the trough's floor above the top. */
  front: -0.15, floor: 0.012,
  maxBooks: 12,
  /** A tray book's hover: it slides toward the visitor. */
  slide: 0.02,
  /** The books lean back from the top's normal by this (radians), against the trough's back. */
  lean: 0.2,
});

/** A book's place in the tray (desk-top frame): its spine centre across, its width, and the cell a fingertip finds it by. */
export interface TrayCell { index: number; x: number; width: number; cellLeft: number; cellRight: number }
export interface TrayPage { cells: TrayCell[]; first: number; count: number }

/**
 * Splits a section's books (their spine widths, in shelf order) into tray pages: as many books as stand in the trough,
 * at most `TRAY.maxBooks`, centred; each book's touch cell is its share of the trough (half the gap either side).
 */
export function trayPages(widths: readonly number[]): TrayPage[] {
  const pages: TrayPage[] = [];
  const span = TRAY.right - TRAY.left;
  let i = 0;
  while (i < widths.length) {
    const start = i;
    let used = 0;
    while (i < widths.length && i - start < TRAY.maxBooks && used + widths[i] + (i > start ? TRAY.gap : 0) <= span) { used += widths[i] + (i > start ? TRAY.gap : 0); i++; }
    if (i === start) i++; // a book wider than the trough still gets a page of its own
    let cursor = (TRAY.left + TRAY.right) / 2 - used / 2;
    const cells: TrayCell[] = [];
    for (let k = start; k < i; k++) {
      const width = widths[k];
      cells.push({ index: k, x: cursor + width / 2, width, cellLeft: cursor - (k > start ? TRAY.gap / 2 : 0), cellRight: cursor + width + (k + 1 < i ? TRAY.gap / 2 : 0) });
      cursor += width + TRAY.gap;
    }
    // The first and last cells reach to the trough's ends, so a fingertip near an end still finds a book.
    if (cells.length) { cells[0].cellLeft = Math.min(cells[0].cellLeft, TRAY.left); cells[cells.length - 1].cellRight = Math.max(cells[cells.length - 1].cellRight, TRAY.right); }
    pages.push({ cells, first: start, count: i - start });
  }
  return pages;
}

/** The page holding the book at `index` of the section, or 0. */
export function trayPageOf(pages: readonly TrayPage[], index: number): number {
  const page = pages.findIndex((p) => index >= p.first && index < p.first + p.count);
  return page < 0 ? 0 : page;
}

/**
 * A tray cell's hit box in the desk-top frame: the whole cell across (so the cells tile the trough and no fingertip
 * falls between books), the book's height up, from the spine face back half the book's depth; a hovered book's
 * box comes forward with it.
 */
export function trayHitBox(cell: TrayCell, height: number, depth: number, hovered: boolean, out: Box = [0, 0, 0, 0, 0, 0]): Box {
  // Desk-top frame: y up the slope (the spine face at TRAY.front, the book behind it at larger y), z out of the top.
  const forward = hovered ? TRAY.slide : 0;
  // Leaning back, a book's top stands `height * sin(lean)` further up the slope than its foot: the box takes both.
  out[0] = cell.cellLeft; out[1] = TRAY.front - forward - 0.01; out[2] = TRAY.floor;
  out[3] = cell.cellRight; out[4] = TRAY.front - forward + depth / 2 + height * Math.sin(TRAY.lean); out[5] = TRAY.floor + depth * Math.sin(TRAY.lean) + height * Math.cos(TRAY.lean);
  return out;
}

/** A tray page's caption: "Aethelgard · 1–11 of 44". */
export const trayCaption = (section: string, page: TrayPage, total: number): string =>
  `${section} · ${page.first + 1}–${page.first + page.count} of ${total}`;

// ---------------------------------------------------------------- the desk top in the visitor's frame

/** A point on the desk top (its own frame) in the visitor's frame (on the floor under the eyes, -z ahead). */
export function deskTopToVisitor(posture: LibraryPosture, x: number, y: number, z: number): V3 {
  const desk = deskPose(posture), frame = deskTopFrame(desk.top), r = frame.rotation;
  // Desk frame (x across, y up, z toward the visitor), then the desk's yaw and place.
  const px = r[0] * x + r[1] * y + r[2] * z + frame.origin[0];
  const py = r[3] * x + r[4] * y + r[5] * z + frame.origin[1];
  const pz = r[6] * x + r[7] * y + r[8] * z + frame.origin[2];
  const c = Math.cos(desk.yaw), s = Math.sin(desk.yaw);
  return [desk.position[0] + c * px + s * pz, desk.position[1] + py, desk.position[2] - s * px + c * pz];
}

/** The hand that reaches the desk: the right shoulder, in the visitor's frame. */
export const reachOrigin = (posture: LibraryPosture): V3 => [0.18, LIBRARY.eye[posture] - 0.25, 0];

// ---------------------------------------------------------------- "Show on the shelf"

/**
 * A book asked for from the reader ("Show on the shelf"): the room turns to its section under a short fade, and the book
 * slides out of its row (`HOVER.slide`), lit with a warm rim that pulses (`period` seconds, `pulses` times, between
 * `low` and full) and then stays lit at `hold`; with motion reduced it is lit steadily. A book outside the band that is
 * easy to point at (more than `up` above the eyes or `down` below them, or on the gallery case), or narrower than
 * `minWidth`, is also brought to the desk in the tray, on the page that holds it.
 */
export const SHOW = Object.freeze({
  period: 1.2, pulses: 3, low: 0.35, hold: 0.8,
  up: (12 * Math.PI) / 180, down: (20 * Math.PI) / 180, minWidth: (1.0 * Math.PI) / 180,
});

/** The rim's strength `t` seconds after a book was shown (0..1). Reduced motion: steady. */
export function markGlow(t: number, motion: boolean): number {
  if (!motion) return SHOW.hold;
  if (!(t >= 0)) return 1;
  if (t >= SHOW.period * SHOW.pulses) return SHOW.hold;
  const wave = 0.5 + 0.5 * Math.cos((2 * Math.PI * t) / SHOW.period);
  return SHOW.low + (1 - SHOW.low) * wave;
}

/**
 * How a shelved book looks from the centre of the room, where the visitor stands: the elevation of its spine's middle
 * above the eyes and the spine's width, both as angles (radians).
 */
export function bookSight(slot: Pick<BookSlot, 'x' | 'y' | 'z' | 'width' | 'height'>, posture: LibraryPosture): { elevation: number; width: number; distance: number } {
  const across = Math.hypot(ROOM.apothem - slot.z, slot.x), rise = slot.y + slot.height / 2 - LIBRARY.eye[posture];
  const distance = Math.hypot(across, rise);
  return { elevation: Math.atan2(rise, across), width: 2 * Math.atan(slot.width / 2 / distance), distance };
}

/** The book is hard to point at from where the visitor stands (see SHOW): show it in the tray as well. */
export function hardToPoint(slot: Pick<BookSlot, 'x' | 'y' | 'z' | 'width' | 'height' | 'level'>, posture: LibraryPosture): boolean {
  if (slot.level === 'upper') return true;
  const sight = bookSight(slot, posture);
  return sight.elevation > SHOW.up || sight.elevation < -SHOW.down || sight.width < SHOW.minWidth;
}
