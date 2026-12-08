// The lesson plate's layout (quest-lesson-plate.ts draws it), apart from the scene and the canvas so it can be tested on
// its own: where every block sits on the plate's canvas in each of its two shapes, and how a line of rich text (words,
// highlighted keywords and input glyphs, shared/lessons/rich-text.ts) breaks into lines with each glyph placed.
//
// Two shapes, as the references ask: `wide` (text on the left, the demonstration picture on the right, a title rule above
// and a footer rule with the prompts below) and `tall` (the picture on top, then the title, the words, and the prompts
// stacked at the foot). Sizes are canvas pixels; the plate's physical size keeps every word at least about 1.2 degrees
// of view at the distance it is placed (PLATE_MM_PER_PX, PLATE_REFERENCE_DISTANCE).

import { parseRichText, segmentGlyph, type RichGlyph, type RichInput, type RichSegment } from '../../../shared/lessons/rich-text';
import { glyphUnits } from './quest-lesson-plate-glyph-units.js';

export type PlateShape = 'wide' | 'tall';
export type Rect = readonly [x: number, y: number, w: number, h: number];

/** Metres of plate per canvas pixel at the reference distance; the plate scales with its distance from the eye. */
export const PLATE_REFERENCE_DISTANCE = 1.2;
export const PLATE_M_PER_PX = 0.00066;
/** The smallest type on the plate, canvas pixels: at the reference distance this is about 1.2 degrees of view. */
export const PLATE_MIN_FONT = 38;

/** The visual angle, degrees, of `px` canvas pixels on a plate placed `distance` metres away (the plate scales with
 * distance, so this holds at any distance it is placed). */
export function plateDegrees(px: number, distance = PLATE_REFERENCE_DISTANCE): number {
  const metres = px * PLATE_M_PER_PX * (distance / PLATE_REFERENCE_DISTANCE);
  return (2 * Math.atan(metres / 2 / distance) * 180) / Math.PI;
}

export const PLATE_FONTS = {
  caption: { size: 44, line: 56 },
  headline: { size: 58, line: 66 },
  how: { size: 40, line: 52 },
  eyebrow: { size: 38 },
  ribbon: { size: 40 },
  button: { size: 38 },
} as const;

export interface PlateLayout {
  shape: PlateShape;
  width: number;
  height: number;
  /** The panel itself (inside the canvas margin, where the outer glow is drawn). */
  panel: Rect;
  /** The demonstration picture, when there is one. */
  poster: Rect | null;
  /** The narrator's medallion: centre and radius. */
  medallion: readonly [x: number, y: number, r: number];
  /** The ribbon nameplate (the lesson title) to the right of the medallion. */
  ribbon: Rect;
  /** The step's count and its diamonds. */
  eyebrow: Rect;
  /** The rule under the title (wide) or the ornament line under the words (tall). */
  rule: number;
  /** George's words, and the how-to line under them. */
  caption: Rect;
  captionLines: number;
  how: Rect;
  howLines: number;
  /** The rule over the prompts, and the prompts (pressable buttons) themselves. */
  footer: number;
  buttons: Rect[];
}

const M = 14; // the canvas margin round the panel, for its outer glow

/** Where everything sits for a plate of `shape`, with `buttons` prompts and with or without a picture. */
export function plateLayout(shape: PlateShape, options: { poster: boolean; buttons: number }): PlateLayout {
  const count = Math.max(0, Math.min(3, options.buttons));
  if (shape === 'wide') {
    const width = 1280, height = 640, pad = 56;
    const panel: Rect = [M, M, width - M * 2, height - M * 2];
    const poster: Rect | null = options.poster ? [width - pad - 480, 162, 480, 270] : null;
    const textRight = poster ? poster[0] - 36 : width - pad;
    const footer = 520;
    const row = { y: footer + 18, h: 70, gap: 20 };
    const rowWidth = width - pad * 2;
    const each = count ? (rowWidth - row.gap * (count - 1)) / count : 0;
    return {
      shape, width, height, panel, poster,
      medallion: [M + 72, M + 70, 50],
      ribbon: [M + 132, M + 42, 600, 56],
      eyebrow: [width / 2 + 90, M + 42, width / 2 - 90 - pad, 56],
      rule: 142,
      caption: [pad, 162, textRight - pad, PLATE_FONTS.caption.line * 4], captionLines: 4,
      how: [pad, 162 + PLATE_FONTS.caption.line * 4 + 14, textRight - pad, PLATE_FONTS.how.line * 2], howLines: 2,
      footer,
      buttons: Array.from({ length: count }, (_, i) => [pad + i * (each + row.gap), row.y, each, row.h] as Rect),
    };
  }
  const width = 720, height = 1200, pad = 44;
  const panel: Rect = [M, M, width - M * 2, height - M * 2];
  const poster: Rect | null = options.poster ? [M + 10, M + 10, width - (M + 10) * 2, Math.round((width - (M + 10) * 2) * 9 / 16)] : null;
  const top = poster ? poster[1] + poster[3] : M + 24;
  const medallion: readonly [number, number, number] = [M + 74, top + (poster ? 12 : 56), 50];
  const ribbonY = medallion[1] - 28;
  const eyebrowY = medallion[1] + 62;
  const captionY = eyebrowY + 74;
  const captionLines = poster ? 4 : 6;
  const howY = captionY + PLATE_FONTS.caption.line * captionLines + 14;
  const buttonH = 70, gap = 12;
  const footer = height - M - 24 - count * buttonH - Math.max(0, count - 1) * gap - 18;
  return {
    shape, width, height, panel, poster, medallion,
    ribbon: [medallion[0] + 58, ribbonY, width - pad - (medallion[0] + 58), 56],
    eyebrow: [pad, eyebrowY, width - pad * 2, 52],
    rule: footer,
    caption: [pad, captionY, width - pad * 2, PLATE_FONTS.caption.line * captionLines], captionLines,
    how: [pad, howY, width - pad * 2, PLATE_FONTS.how.line * 2], howLines: 2,
    footer,
    buttons: Array.from({ length: count }, (_, i) => [pad, footer + 18 + i * (buttonH + gap), width - pad * 2, buttonH] as Rect),
  };
}

// ---- Rich text, laid out in lines. ----

/** What the layout needs from a canvas: the width of a run of text in a font. */
export type Measure = (text: string, font: string) => number;

export interface RichStyle {
  /** The font of words and keywords (CSS font shorthand). */
  font: string;
  markFont?: string;
  /** Glyph height, canvas pixels (keycaps, buttons and gestures are drawn this tall). */
  glyph: number;
  /** The font of a keycap's legend and of a glyph's words. */
  glyphFont: string;
}

export type RichAtom =
  | { kind: 'text' | 'mark'; text: string; x: number; w: number }
  | { kind: 'glyph'; glyph: RichGlyph; x: number; w: number };

export interface RichLine { atoms: RichAtom[]; width: number }

const CJK = /[぀-ヿ㐀-鿿＀-￯]/;

/** How wide a glyph is drawn: as the desktop card's glyphs, a keycap fits its legend on a 24-unit grid, a shoulder button
 * or trigger is 32 units, the rest are round (with their words beside them, for a gesture or mouse that gave them). */
export function glyphWidth(glyph: RichGlyph, style: RichStyle, measure: Measure): number {
  const h = style.glyph, art = (glyphUnits(glyph) / 24) * h;
  return glyph.worded && (glyph.kind === 'hand' || glyph.kind === 'mouse') ? art + h * 0.28 / 1.32 + measure(glyph.label, style.glyphFont) : art;
}

type Piece = { kind: 'text' | 'mark'; text: string; space: boolean } | { kind: 'glyph'; glyph: RichGlyph; space: false };

function pieces(segments: readonly RichSegment[], input: RichInput): Piece[] {
  const out: Piece[] = [];
  for (const segment of segments) {
    const glyph = segmentGlyph(segment, input);
    if (glyph) { out.push({ kind: 'glyph', glyph, space: false }); continue; }
    if (segment.type !== 'text' && segment.type !== 'mark') continue;
    const kind = segment.type;
    for (const token of segment.text.split(/(\s+)/)) {
      if (!token) continue;
      if (/^\s+$/.test(token)) { out.push({ kind, text: ' ', space: true }); continue; }
      if (CJK.test(token)) {
        // Chinese and Japanese break between characters; keep closing punctuation with the character before it.
        for (const ch of Array.from(token)) {
          const last = out[out.length - 1];
          if (/^[、。，．！？：；）」』,.!?:;)]$/.test(ch) && last && last.kind === kind && !last.space) last.text += ch;
          else out.push({ kind, text: ch, space: false });
        }
      } else out.push({ kind, text: token, space: false });
    }
  }
  return out;
}

/**
 * Breaks a line of rich text into at most `maxLines` lines of `maxWidth`, by words (by characters for Chinese and
 * Japanese), never splitting a glyph from the word it touches. Every atom gets its x within its line. A text that does
 * not fit ends its last line with an ellipsis.
 */
export function layoutRich(text: string | readonly RichSegment[], input: RichInput, style: RichStyle, measure: Measure, maxWidth: number, maxLines: number): RichLine[] {
  const segments = typeof text === 'string' ? parseRichText(text) : text;
  const fontOf = (kind: 'text' | 'mark') => (kind === 'mark' ? style.markFont ?? style.font : style.font);
  const widthOf = (piece: Piece): number => piece.kind === 'glyph' ? glyphWidth(piece.glyph, style, measure) : measure(piece.text, fontOf(piece.kind));
  const gap = (a: Piece, b: Piece): number => (a.kind === 'glyph' && !b.space) || (b.kind === 'glyph' && !a.space) ? style.glyph * 0.12 : 0;
  const lines: RichLine[] = [];
  let atoms: RichAtom[] = [], x = 0, prev: Piece | null = null, truncated = false;
  const close = () => {
    while (atoms.length && atoms[atoms.length - 1]!.kind !== 'glyph' && (atoms[atoms.length - 1] as { text: string }).text === ' ') atoms.pop();
    const last = atoms[atoms.length - 1];
    lines.push({ atoms, width: last ? last.x + last.w : 0 });
    atoms = []; x = 0; prev = null;
  };
  for (const piece of pieces(segments, input)) {
    if (piece.space && atoms.length === 0) continue;
    const w = widthOf(piece), g = prev ? gap(prev, piece) : 0;
    if (atoms.length && !piece.space && x + g + w > maxWidth) {
      close();
      if (lines.length === maxLines) { truncated = true; break; }
    }
    const at = atoms.length ? x + (prev ? gap(prev, piece) : 0) : 0;
    atoms.push(piece.kind === 'glyph' ? { kind: 'glyph', glyph: piece.glyph, x: at, w } : { kind: piece.kind, text: piece.text, x: at, w });
    x = at + w; prev = piece;
  }
  if (!truncated && atoms.length) close();
  if (truncated && lines.length) {
    // Drop atoms from the last line until an ellipsis fits after it.
    const line = lines[lines.length - 1]!;
    const ellipsis = measure('…', style.font);
    while (line.atoms.length > 1 && line.width + ellipsis > maxWidth) {
      line.atoms.pop();
      while (line.atoms.length > 1 && line.atoms[line.atoms.length - 1]!.kind !== 'glyph' && (line.atoms[line.atoms.length - 1] as { text: string }).text === ' ') line.atoms.pop();
      const last = line.atoms[line.atoms.length - 1]!;
      line.width = last.x + last.w;
    }
    const last = line.atoms[line.atoms.length - 1];
    const kind = last && last.kind !== 'glyph' ? last.kind : 'text';
    line.atoms.push({ kind, text: '…', x: line.width, w: ellipsis });
    line.width += ellipsis;
  }
  return lines;
}

/** The plain words of laid-out lines (what a screen reader of the plate would read), for tests. */
export function linesText(lines: readonly RichLine[]): string[] {
  return lines.map(line => line.atoms.map(atom => atom.kind === 'glyph' ? `[${atom.glyph.kind}:${atom.glyph.name}]` : atom.text).join(''));
}
