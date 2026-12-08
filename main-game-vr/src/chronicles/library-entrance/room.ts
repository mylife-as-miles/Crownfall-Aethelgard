// The reading room the visitor stands in after the entrance: the library's six sections on the sides of an
// octagon around them (the doors behind one side, the rose window over another), each section's books on its
// shelves, the lamps, the desk beside the visitor with the section dial and the room's controls, and the
// state of a book taken down to read. Pure numbers, so Node tests check the layout, the selection and the
// comfort rules on exactly what the headset draws. No Three, no DOM.
import { bookLook, hashOf, seeded, sortBooks } from '../../../../shared/chronicles/encyclopedia/books';
import { ENCYCLOPEDIA_SHELVES } from '../../../../shared/chronicles/encyclopedia/catalogue';
import type { EncyclopediaShelf, EncyclopediaSummary } from '../../../../shared/chronicles/encyclopedia/types';
import { LIBRARY, ROOM, SIDE_ANGLE, sideAngle, sideWidth, type LibraryPosture } from './plan.js';

/** The side each section stands on. The four powers face each other across the room; the shared history and
 * the sources stand nearest the doors. */
export const SECTION_SIDES: Readonly<Record<EncyclopediaShelf, number>> = Object.freeze({
  aethelgard: 3, korvenia: 2, solforiz: 1, 'kwind-09': 7, shared: 6, sources: 5,
});
export const SECTIONS: readonly EncyclopediaShelf[] = ENCYCLOPEDIA_SHELVES;
export const sectionAt = (side: number): EncyclopediaShelf | null =>
  SECTIONS.find((shelf) => SECTION_SIDES[shelf] === ((side % ROOM.sides) + ROOM.sides) % ROOM.sides) ?? null;

/** A side's outward direction, the visitor's right when facing it from the centre, in the room frame. */
export function sideAxes(side: number): { out: [number, number, number]; right: [number, number, number]; yaw: number } {
  const a = sideAngle(side);
  return { out: [Math.sin(a), 0, Math.cos(a)], right: [-Math.cos(a), 0, Math.sin(a)], yaw: a + Math.PI };
}

/** A point in a section's own frame (x to the right, y up, z toward the centre from the case front) in the room frame. */
export function sectionToRoom(side: number, x: number, y: number, z: number, apothem: number = ROOM.apothem): [number, number, number] {
  const { out, right } = sideAxes(side);
  return [out[0] * (apothem - z) + right[0] * x, y, out[2] * (apothem - z) + right[2] * x];
}

// ---------------------------------------------------------------- shelves and books

/**
 * A cloth's colour as the book shaders take it: the shared look's sRGB hex (books.ts `bookLook`, the colour the
 * desktop draws) decoded to linear light by the sRGB transfer function, since the shaders light and tone in linear
 * light and three encodes their output to sRGB. Explicit, so it never depends on three's colour-management switch.
 */
export function clothLinear(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  const decode = (byte: number) => { const c = byte / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return [decode((n >> 16) & 255), decode((n >> 8) & 255), decode(n & 255)];
}
/** Metres per pixel of the shared book look (spine widths 28..64 px, heights 198..250 px at regular size). */
export const BOOK_SCALE = 0.00135;
export const CASES = Object.freeze({
  lower: Object.freeze({ width: sideWidth(ROOM.apothem) - ROOM.pier, bottom: ROOM.lower.plinth, top: ROOM.lower.height - 0.05, shelves: ROOM.lower.shelves, front: 0 }),
  upper: Object.freeze({ width: sideWidth(ROOM.upper.front) - ROOM.pier, bottom: ROOM.gallery.floor + ROOM.gallery.thickness, top: ROOM.upper.top - 0.08, shelves: ROOM.upper.shelves, front: -(ROOM.upper.front - ROOM.apothem) }),
});
export const BOARD = 0.03;
export const DIVIDER = 0.03;
/** The order the lower shelves take the section's own books: eye height first. */
export const SHELF_PRIORITY: readonly number[] = [3, 2, 1, 4, 0];

export interface BookSlot {
  side: number;
  section: EncyclopediaShelf;
  level: 'lower' | 'upper';
  shelf: number;
  /** Spine centre across the case (section frame), the bottom, and the spine face's depth (z toward the centre). */
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  cloth: string;
  /** The cloth is light: its lettering is dark, as on the desktop's spines. */
  light: boolean;
  style: number;
  /** The article this book is, or null for one of the library's other volumes. */
  article: EncyclopediaSummary | null;
  /** Its place among its section's articles (its spine title cell), or -1. */
  rank: number;
}

/** The bottom of shelf `index` of a case, and the height free above its board. */
export function shelfSpace(level: 'lower' | 'upper', index: number): { bottom: number; height: number } {
  const c = CASES[level];
  const pitch = (c.top - c.bottom) / c.shelves;
  return { bottom: c.bottom + index * pitch + BOARD, height: pitch - BOARD };
}

const STYLE_INDEX = { bands: 0, label: 1, plain: 2, foil: 3 } as const;

interface Volume { width: number; height: number; depth: number; cloth: string; light: boolean; style: number; article: EncyclopediaSummary | null; rank: number }

/** Fills one shelf's two bays (either side of the divider) left to right from `peek`/`take`. A book that does not
 * fit what is left of a bay waits for the next bay. */
function fillShelf(level: 'lower' | 'upper', shelf: number, source: { peek(): Volume; take(): void }, side: number, section: EncyclopediaShelf, out: BookSlot[], random: () => number): void {
  const c = CASES[level], half = c.width / 2, space = shelfSpace(level, shelf);
  for (const [x0, x1] of [[-half + 0.02, -DIVIDER / 2 - 0.01], [DIVIDER / 2 + 0.01, half - 0.02]] as const) {
    let cursor = x0;
    for (;;) {
      const book = source.peek();
      if (cursor + book.width > x1) break;
      source.take();
      const height = Math.min(book.height, space.height - 0.035);
      out.push({ side, section, level, shelf, x: cursor + book.width / 2, y: space.bottom, z: c.front - 0.025 - random() * 0.012, width: book.width - 0.002, height, depth: book.depth, cloth: book.cloth, light: book.light, style: book.style, article: book.article, rank: book.rank });
      cursor += book.width;
    }
  }
}

/**
 * Every book in the room, deterministic for the same catalogue: each section's articles (sorted by subject, as
 * the reader shelves them) on its lower case from eye height, then the library's other volumes in the section's
 * cloths filling the rest and the gallery cases above.
 */
export function layoutBooks(items: readonly EncyclopediaSummary[]): BookSlot[] {
  const slots: BookSlot[] = [];
  for (const section of SECTIONS) {
    const side = SECTION_SIDES[section];
    const articles = sortBooks(items.filter((item) => item.shelf === section), 'category');
    const random = seeded(hashOf(`library-${section}`));
    let index = 0, filler = 0, volume: Volume | null = null;
    const nextVolume = (): Volume => {
      const look = bookLook({ id: `${section}:volume:${filler++}`, shelf: section, words: 400 + Math.floor(random() * 9000) });
      return { width: look.width * BOOK_SCALE, height: look.height * BOOK_SCALE, depth: 0.19 + random() * 0.06, cloth: look.cloth, light: look.light, style: STYLE_INDEX[look.style], article: null, rank: -1 };
    };
    const asArticle = (item: EncyclopediaSummary, rank: number): Volume => {
      const look = bookLook(item);
      return { width: look.width * BOOK_SCALE, height: look.height * BOOK_SCALE, depth: 0.2 + (hashOf(item.id) % 50) / 1000, cloth: look.cloth, light: look.light, style: STYLE_INDEX[look.style], article: item, rank };
    };
    const source = {
      peek: (): Volume => index < articles.length ? asArticle(articles[index], index) : (volume ??= nextVolume()),
      take: (): void => { if (index < articles.length) index++; else volume = null; },
    };
    for (const shelf of SHELF_PRIORITY) fillShelf('lower', shelf, source, side, section, slots, random);
    for (let shelf = 0; shelf < CASES.upper.shelves; shelf++) fillShelf('upper', shelf, source, side, section, slots, random);
  }
  return slots;
}

/** The room-frame placement of a book: its spine's bottom centre and the yaw that turns its spine to the centre. */
export function slotPlacement(slot: BookSlot): { position: [number, number, number]; yaw: number } {
  return { position: sectionToRoom(slot.side, slot.x, slot.y, slot.z), yaw: sideAxes(slot.side).yaw };
}

/** Titles are drawn for the section faced: a 1024 x 1024 atlas of 32 x 256 px cells. */
export const SPINE_ATLAS = Object.freeze({ size: 1024, cellWidth: 32, cellHeight: 256, columns: 32, rows: 4 });
export const SPINE_CELLS = SPINE_ATLAS.columns * SPINE_ATLAS.rows;

// ---------------------------------------------------------------- facing

/** The section a direction in the room frame looks toward (within half a side), or null for the doors and window. */
export function facedSection(dx: number, dz: number): EncyclopediaShelf | null {
  if (Math.hypot(dx, dz) < 1e-6) return null;
  const angle = Math.atan2(dx, dz);
  return sectionAt(Math.round(angle / SIDE_ANGLE));
}

// ---------------------------------------------------------------- lamps and lights

export const CANDLE = Object.freeze([1.0, 0.46, 0.12] as const);
/** The corner lanterns hang on the piers below the gallery, lit in order from the doors inward. */
export const cornerAngle = (corner: number): number => (corner + 0.5) * SIDE_ANGLE;
export const LANTERN_RADIUS = ROOM.apothem / Math.cos(SIDE_ANGLE / 2) - 0.26;

// ---------------------------------------------------------------- the desk beside the visitor

/**
 * The reading desk in the visitor's frame: to the right and ahead, its top at a standing lectern's height, turned about
 * 38 degrees toward the visitor's front so that its whole width lies ahead of the reaching (right) shoulder: every
 * control is in front of the body (at least 2 cm ahead of the shoulder's plane, where a hand reaches without turning
 * back) and within 0.6 m of that shoulder, and the desk's left end stays to the right of the reader's screen.
 */
export function deskPose(posture: LibraryPosture): { position: [number, number, number]; yaw: number; top: number } {
  return { position: [0.49, 0, -0.4], yaw: DESK_YAW, top: posture === 'seated' ? 0.64 : 1.0 };
}
/** The desk's turn (radians about +y): its front faces back-left, toward the visitor's front-right. */
export const DESK_YAW = -0.66;

export type DeskControl =
  | { kind: 'section'; section: EncyclopediaShelf } | { kind: 'list' } | { kind: 'tray' } | { kind: 'atlas' } | { kind: 'exit' }
  | { kind: 'tray-previous' } | { kind: 'tray-next' };
/**
 * The desk's controls: the six section devices in an arc; the labelled plates nearest the visitor's hands (List,
 * Bring this shelf to the desk, Return to the Atlas, Exit VR); the tray's two page turners, shown with the tray.
 */
export const DESK_CONTROLS: readonly DeskControl[] = [
  ...SECTIONS.map((section) => ({ kind: 'section', section }) as const),
  { kind: 'list' }, { kind: 'tray' }, { kind: 'atlas' }, { kind: 'exit' },
  { kind: 'tray-previous' }, { kind: 'tray-next' },
];
/** The labelled plates in order (their lettering's cells in the text atlas follow this order). */
export const PLATES = ['list', 'tray', 'atlas', 'exit'] as const;
export type PlateKind = (typeof PLATES)[number];
const PLATE_WIDTHS: Readonly<Record<PlateKind, number>> = { list: 0.15, tray: 0.2, atlas: 0.2, exit: 0.15 };
/** The section devices' row on the desk top: their pitch, their size (a disc, and its hit area) and their place up the slope. */
export const DIAL = Object.freeze({ pitch: 0.1, size: 0.088, y: -0.122 });
/** The page turners' distance from the tray's middle: clear of the trough's cheeks (furniture.ts, 0.318). */
const TURNER_X = 0.35;
/** The desk's size and the tilt of its top toward the visitor. */
export const DESK = Object.freeze({ width: 0.8, depth: 0.56, tilt: 0.12, thickness: 0.035 });
/**
 * A control's place on the desk top, in the top's own frame (x across, y up the slope away from the visitor, the
 * surface facing +z): the six section devices in a row, the four labelled plates nearest the visitor's hands, the
 * page turners at the ends of the tray (which stands where the devices are while it is out).
 */
export function deskControlPlace(index: number): { x: number; y: number; w: number; h: number } {
  const control = DESK_CONTROLS[index];
  if (control.kind === 'section') return { x: (index - (SECTIONS.length - 1) / 2) * DIAL.pitch, y: DIAL.y, w: DIAL.size, h: DIAL.size };
  // The page turners at the two ends of the tray's lip, just beyond its books.
  if (control.kind === 'tray-previous' || control.kind === 'tray-next') return { x: (control.kind === 'tray-next' ? 1 : -1) * TURNER_X, y: -0.181, w: 0.062, h: 0.06 };
  const k = PLATES.indexOf(control.kind), gap = 0.02;
  const total = PLATES.reduce((sum, kind) => sum + PLATE_WIDTHS[kind], 0) + gap * (PLATES.length - 1);
  let x = -total / 2;
  for (let i = 0; i < k; i++) x += PLATE_WIDTHS[PLATES[i]] + gap;
  return { x: x + PLATE_WIDTHS[control.kind] / 2, y: -0.243, w: PLATE_WIDTHS[control.kind], h: 0.062 };
}
/** A labelled plate's place (see deskControlPlace). */
export const platePlace = (kind: PlateKind) => deskControlPlace(DESK_CONTROLS.findIndex((c) => c.kind === kind));
/** Where the open book lies on the desk while it is read (desk-top frame). */
export const DESK_BOOK = Object.freeze({ x: 0, y: 0.1 });

// ---------------------------------------------------------------- a book taken down

export type BookPhase = 'shelved' | 'taking' | 'opening' | 'reading' | 'returning';
export const BOOK_TIMING = Object.freeze({ take: 0.75, open: 0.6, settle: 0.45, return: 0.7 });

export interface BookFrame {
  phase: BookPhase;
  /** 0..1 from the shelf to the reading place (0 on the shelf). */
  travel: number;
  /** 0..1 cover open. */
  open: number;
  /** 0..1 from the reading place down to the desk. */
  settle: number;
  /** The shelf slot is empty. */
  slotEmpty: boolean;
  /** The reader is handed the book: it is open at the article. */
  handedOver: boolean;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => { const c = clamp01(t); return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2; };

/**
 * A taken book `elapsed` seconds after the pinch: it leaves its shelf for a comfortable reading place in front of
 * the visitor, opens there (its cover turns, its pages bend), then settles onto the desk as the reader takes over.
 * With motion reduced it is simply there, open, and the reader takes over at once.
 */
export function takenBook(elapsed: number, motion: boolean): BookFrame {
  if (!motion) return { phase: 'reading', travel: 1, open: 1, settle: 1, slotEmpty: true, handedOver: true };
  const t = BOOK_TIMING;
  if (elapsed < t.take) return { phase: 'taking', travel: ease(elapsed / t.take), open: 0, settle: 0, slotEmpty: true, handedOver: false };
  if (elapsed < t.take + t.open) return { phase: 'opening', travel: 1, open: ease((elapsed - t.take) / t.open), settle: 0, slotEmpty: true, handedOver: false };
  return { phase: 'reading', travel: 1, open: 1, settle: ease((elapsed - t.take - t.open) / t.settle), slotEmpty: true, handedOver: true };
}

/** A book going back `elapsed` seconds after the reader closed: it closes and returns to its slot. */
export function returningBook(elapsed: number, motion: boolean): BookFrame {
  if (!motion || elapsed >= BOOK_TIMING.return) return { phase: 'shelved', travel: 0, open: 0, settle: 0, slotEmpty: false, handedOver: false };
  const p = elapsed / BOOK_TIMING.return;
  return { phase: 'returning', travel: 1 - ease(p), open: 1 - clamp01(p * 2.5), settle: 1 - ease(p * 2), slotEmpty: true, handedOver: false };
}

/** Where a taken book is read: in the visitor's frame, ahead and below the eyes, tilted toward them. */
export function readingPlace(posture: LibraryPosture): { position: [number, number, number]; pitch: number } {
  const eye = LIBRARY.eye[posture];
  return { position: [0, eye - 0.3, -0.46], pitch: 0.75 };
}

/**
 * Where a book is read while the tray stands on the desk (the desk top is taken): held a little lower and to the
 * right, toward the desk, well below the reader's screen, tilted up to the eyes.
 */
export function heldReadingPlace(posture: LibraryPosture): { position: [number, number, number]; pitch: number } {
  const eye = LIBRARY.eye[posture];
  // Ahead of the desk's near-left corner (clear of its top), well below the reader's screen.
  return { position: [0, eye - 0.42, -0.36], pitch: 0.95 };
}
