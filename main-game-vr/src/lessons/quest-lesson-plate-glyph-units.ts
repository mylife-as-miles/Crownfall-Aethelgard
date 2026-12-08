// The glyphs' widths, as the desktop card draws them (main game/src/lessons/glyphs/Glyph.tsx): a 24-unit grid where a
// round glyph is 24 wide, a shoulder button or trigger 32, and a keycap fits its legend. Pure, for the plate's layout.
import type { RichGlyph } from '../../../shared/lessons/rich-text';

const KEY_WORDS: Readonly<Record<string, string>> = { Escape: 'Esc', ' ': 'Space', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' };

/** A keycap's legend: the token's own words, else its key name in short form. */
export function keyLegend(glyph: RichGlyph): string { const text = glyph.worded ? glyph.label : glyph.name; return KEY_WORDS[text] ?? text; }

/** Width of a legend in the cap's 24-unit grid (wide characters count double), as the desktop keycap. */
export function legendUnits(text: string): number {
  let units = 0;
  for (const ch of text) units += /[ᄀ-￿]/.test(ch) && !/[←→↑↓−]/.test(ch) ? 13 : /[A-Z0-9]/.test(ch) ? 8.4 : 7.2;
  return units;
}

/** The glyph's art width in grid units (24 is square). */
export function glyphUnits(glyph: RichGlyph): number {
  if (glyph.kind === 'key') return Math.max(24, Math.round(legendUnits(keyLegend(glyph)) + 12));
  if (glyph.kind === 'pad' && ['LB', 'RB', 'LT', 'RT'].includes(glyph.name)) return 32;
  return 24;
}

