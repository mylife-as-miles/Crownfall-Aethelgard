// The lesson plate's drawn parts (quest-lesson-plate.ts composes them on its canvas): the input glyphs of rich text
// (keycaps, controller buttons, hand gestures, mouse), the narrator's medallion and ribbon nameplate (as the desktop
// card's NarratorMedallion), the step diamonds, the rules and the corner ornaments. Crownfall's palette: gold, ivory and
// bronze on dark glass. Everything here draws once per change; nothing animates on the canvas.

import type { RichGlyph } from '../../../shared/lessons/rich-text';
import type { RichLine } from './quest-lesson-plate-layout';
import { glyphUnits, keyLegend } from './quest-lesson-plate-glyph-units.js';

export const PLATE_COLORS = {
  glass: 'rgba(16, 12, 8, 0.90)', glassDeep: 'rgba(9, 7, 5, 0.94)', glassAr: 'rgba(14, 11, 7, 0.97)',
  gold: '#e0a948', amber: '#bf791a', bronze: '#8a520f', ivory: '#f1e8d4', parchment: '#d9c7a0', quiet: '#b9ad94',
  how: '#ecd09a', mark: '#f2c879', passed: '#b7dc8f', edge: 'rgba(224, 169, 72, 0.55)', button: '#1d1810', buttonHover: '#3a2a14',
} as const;
export const PLATE_FONT = '"Barlow", "Noto Sans", "Noto Sans CJK SC", "Noto Sans CJK JP", system-ui, sans-serif';
export const PLATE_CONDENSED = '"Barlow Condensed", "Barlow", "Noto Sans", "Noto Sans CJK SC", "Noto Sans CJK JP", system-ui, sans-serif';

type G = CanvasRenderingContext2D;
const C = PLATE_COLORS;

export function roundRect(g: G, x: number, y: number, w: number, h: number, r: number): void {
  const k = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + k, y);
  g.arcTo(x + w, y, x + w, y + h, k);
  g.arcTo(x + w, y + h, x, y + h, k);
  g.arcTo(x, y + h, x, y, k);
  g.arcTo(x, y, x + w, y, k);
  g.closePath();
}

/** Letter spacing where the canvas supports it (Chromium does); ignored elsewhere. */
export function spacing(g: G, value: string): void {
  const target = g as G & { letterSpacing?: string };
  if ('letterSpacing' in target) target.letterSpacing = value;
}

// ---- Glyphs: the desktop card's own (main game/src/lessons/glyphs/Glyph.tsx), drawn from the same paths on a 24-unit
// grid: a dark bronze body, a fine gold edge, an ivory legend or line art. ----

const G_BODY = '#1b140b', G_TOP = '#2c2113', G_EDGE = '#e0a948', G_EDGE_SOFT = 'rgba(191, 121, 26, 0.6)', G_INK = '#fbf1dc', G_ART = '#f1e2bf';
/** The pad's face buttons keep a muted hint of their usual colours. */
const FACE_TINT: Readonly<Record<string, string>> = { A: '#9fd08a', B: '#ec8f80', X: '#93b8ec', Y: '#ecd27a' };

const HAND_PATHS: Readonly<Record<string, string>> = {
  pinch: 'M7.2 19.6 C5 17.4 5 14.6 6.4 12.6 L9.2 9.2 M9.2 9.2 C10.4 6.8 13.6 6.4 15 8.4 C16.2 10.2 15 12.6 12.6 12.6 C11 12.6 10 11.4 10.2 10.2 M13.6 13.2 L16.6 14.4 M13 15.2 L15.8 16.8 M7.2 19.6 C9 21.2 12.4 21.2 14.4 19.2 L15.8 16.8',
  palm: 'M8 20.4 C5.8 18.6 5.4 16 5.4 13.4 V10.8 M8.2 12.4 V5.4 M11 11.6 V3.8 M13.8 11.8 V4.8 M16.6 12.8 V7 M5.4 10.8 C5.4 9.6 7.4 9.4 7.6 10.8 L8.2 12.4 M8.2 5.4 C8.2 4 11 4 11 5 M11 3.8 C11 2.6 13.8 2.6 13.8 4 M13.8 4.8 C13.8 3.6 16.6 3.8 16.6 5.4 V7 M16.6 12.8 V15 C16.6 18.4 14.6 21 11.4 21 C10 21 8.9 20.9 8 20.4',
  grab: 'M6.4 11.2 C6.4 8.8 8 8 9.2 8.4 C9.6 6.8 11.8 6.6 12.6 7.8 C13.4 6.8 15.4 7 15.8 8.6 C17.2 8.4 18.4 9.6 18 11.6 L17.4 15.4 C16.8 18.8 14.6 20.6 11.6 20.6 C8.6 20.6 6.4 18.4 6.4 15.4 Z M9.2 8.4 V11.2 M12.6 7.8 V11 M15.8 8.6 V11.2 M6.4 12.6 C8.4 12.2 10.4 13 10.6 14.8',
  point: 'M9.6 12.8 V4.6 C9.6 3 12.2 3 12.2 4.6 V11.2 M12.2 10.6 C12.6 9.4 14.6 9.4 14.8 10.8 M14.8 10.8 C15.2 9.8 17.2 10 17.2 11.6 V14.6 C17.2 18.6 15 21 11.8 21 C9.2 21 7.4 19.4 6.6 17.2 L5.4 14 C5 12.6 6.8 11.6 7.8 12.8 L9.6 15',
  poke: 'M10 13.6 V6.4 C10 4.8 12.6 4.8 12.6 6.4 V12 M12.6 11.4 C13 10.2 15 10.2 15.2 11.6 M15.2 11.6 C15.6 10.6 17.6 10.8 17.6 12.4 V15.2 C17.6 19 15.4 21.2 12.2 21.2 C9.8 21.2 8 19.8 7.2 17.8 L6 14.8 C5.6 13.4 7.4 12.4 8.4 13.6 L10 15.6 M8.2 3.6 C9.8 1.6 12.8 1.6 14.4 3.6',
};

const path = (g: G, d: string, fill: string | null, stroke: string | null, width = 1.2) => {
  const p = new Path2D(d);
  if (fill) { g.fillStyle = fill; g.fill(p); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(p); }
};
const disc = (g: G, r = 10.6) => { g.beginPath(); g.arc(12, 12, r, 0, Math.PI * 2); g.fillStyle = G_BODY; g.fill(); g.strokeStyle = G_EDGE; g.lineWidth = 1.2; g.stroke(); };
const legend = (g: G, text: string, x: number, y: number, size: number, color = G_INK, weight = 600) => {
  g.fillStyle = color; g.font = `${weight} ${size}px ${PLATE_CONDENSED}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(text, x, y);
};

/** Draws `glyph` with its left edge at x, centred on y, `h` tall (its art is h/24 per grid unit); a worded gesture or
 * mouse glyph shows its words after it in gold, in `font`. */
export function drawGlyph(g: G, glyph: RichGlyph, x: number, y: number, _w: number, h: number, font: string): void {
  const units = glyphUnits(glyph), k = h / 24;
  g.save();
  g.translate(x, y - h / 2); g.scale(k, k);
  g.shadowColor = 'rgba(0, 0, 0, 0.8)'; g.shadowBlur = 1.5; g.shadowOffsetY = 1;
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (glyph.kind === 'key') {
    const width = units, text = keyLegend(glyph);
    g.fillStyle = '#0d0905'; g.strokeStyle = G_EDGE_SOFT; g.lineWidth = 1; roundRect(g, 0.75, 1.5, width - 1.5, 21.75, 4); g.fill(); g.stroke();
    g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.fillStyle = G_TOP; g.strokeStyle = G_EDGE; g.lineWidth = 1.1; roundRect(g, 2.25, 1.5, width - 4.5, 18, 3); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255, 232, 184, 0.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(5, 3.4); g.lineTo(width - 5, 3.4); g.stroke();
    legend(g, text, width / 2, 14.6, 13);
  } else if (glyph.kind === 'pad') {
    const name = glyph.name;
    if (FACE_TINT[name]) {
      disc(g); g.shadowBlur = 0; g.shadowOffsetY = 0;
      g.beginPath(); g.arc(12, 12, 8.4, 0, Math.PI * 2); g.strokeStyle = G_EDGE_SOFT; g.lineWidth = 0.6; g.stroke();
      legend(g, name, 12, 16.1, 13.5, FACE_TINT[name], 700);
    } else if (name === 'LB' || name === 'RB') { path(g, 'M2 19 V12 Q2 5 10 5 H22 Q30 5 30 12 V19 Z', G_BODY, G_EDGE); g.shadowBlur = 0; legend(g, name, 16, 16.3, 13); }
    else if (name === 'LT' || name === 'RT') { path(g, 'M5 21 V9 Q5 2.5 12 2.5 H20 Q27 2.5 27 9 V21 Q16 18 5 21 Z', G_BODY, G_EDGE); g.shadowBlur = 0; legend(g, name, 16, 15.4, 13); }
    else if (name === 'LS' || name === 'RS') {
      disc(g); g.shadowBlur = 0; path(g, 'M12 5.4 A6.6 6.6 0 1 1 11.99 5.4 Z', null, G_ART, 1.4);
      g.beginPath(); g.arc(12, 12, 2.2, 0, Math.PI * 2); g.fillStyle = G_EDGE; g.fill();
      path(g, 'M12 2.6 V4.8 M12 19.2 V21.4 M2.6 12 H4.8 M19.2 12 H21.4', null, G_ART, 1.4); legend(g, name[0]!, 12, 9.2, 6.5, G_INK, 700);
    } else if (name === 'Dpad') { path(g, 'M8.5 1.8 H15.5 V8.5 H22.2 V15.5 H15.5 V22.2 H8.5 V15.5 H1.8 V8.5 H8.5 Z', G_BODY, G_EDGE); g.shadowBlur = 0; path(g, 'M12 4.2 L13.8 6.8 H10.2 Z M12 19.8 L10.2 17.2 H13.8 Z M4.2 12 L6.8 10.2 V13.8 Z M19.8 12 L17.2 13.8 V10.2 Z', G_EDGE, null); }
    else if (name === 'View') { disc(g); g.shadowBlur = 0; g.strokeStyle = G_ART; g.lineWidth = 1.4; roundRect(g, 6.8, 7.6, 7, 5.6, 1); g.stroke(); roundRect(g, 10.2, 10.8, 7, 5.6, 1); g.stroke(); }
    else if (name === 'Menu') { disc(g); g.shadowBlur = 0; path(g, 'M7.4 8.4 H16.6 M7.4 12 H16.6 M7.4 15.6 H16.6', null, G_ART, 1.4); }
    else if (name === 'trigger') { disc(g); g.shadowBlur = 0; path(g, 'M8.2 6.2 Q15.8 6.2 15.8 12.2 Q15.8 17.8 10.4 18.4', null, G_ART, 1.4); path(g, 'M9 9.4 Q13.2 9.6 13.2 12.6 Q13 15 10.8 15.6 Z', G_EDGE, null); }
    else { disc(g); g.shadowBlur = 0; path(g, 'M9.2 5.6 Q15.6 7.2 15.4 12.6 Q15.2 17.4 10.6 18.6', null, G_ART, 1.4); path(g, 'M7.6 8.4 H11 V15.8 H7.6 Q6.6 12 7.6 8.4 Z', G_EDGE, null); }
  } else if (glyph.kind === 'hand') {
    disc(g, 11.2); g.shadowBlur = 0; g.shadowOffsetY = 0;
    path(g, HAND_PATHS[glyph.name] ?? HAND_PATHS.point!, null, G_ART, 1.35);
  } else {
    disc(g, 11.2); g.shadowBlur = 0; g.shadowOffsetY = 0;
    if (glyph.name === 'left') path(g, 'M12 4.6 C9.4 4.6 7.6 6.6 7.6 9.2 V10.6 H12 Z', G_EDGE, null);
    if (glyph.name === 'right') path(g, 'M12 4.6 C14.6 4.6 16.4 6.6 16.4 9.2 V10.6 H12 Z', G_EDGE, null);
    path(g, 'M12 4.6 C9.4 4.6 7.6 6.6 7.6 9.2 V14.4 C7.6 17.2 9.6 19.4 12 19.4 C14.4 19.4 16.4 17.2 16.4 14.4 V9.2 C16.4 6.6 14.6 4.6 12 4.6 Z M7.6 10.6 H16.4 M12 4.6 V10.6', null, G_ART, 1.4);
    if (glyph.name === 'wheel') { g.fillStyle = G_EDGE; roundRect(g, 10.9, 6.4, 2.2, 3.6, 1.1); g.fill(); }
    if (glyph.name === 'drag') path(g, 'M2.6 12 H5.2 M3.8 10.8 L2.6 12 L3.8 13.2 M18.8 12 H21.4 M20.2 10.8 L21.4 12 L20.2 13.2', null, G_ART, 1.4);
  }
  g.restore();
  if (glyph.worded && (glyph.kind === 'hand' || glyph.kind === 'mouse')) {
    g.save(); g.fillStyle = G_EDGE; g.font = font; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(glyph.label, x + h + h * 0.28 / 1.32, y + 1); g.restore();
  }
}

/** Draws laid-out rich lines from (x, top), `lineHeight` apart: words in `color`, keywords in the mark colour. */
export function drawRichLines(g: G, lines: readonly RichLine[], x: number, top: number, lineHeight: number, style: { font: string; markFont: string; color: string; mark: string; glyph: number; glyphFont: string }): void {
  g.save();
  g.textBaseline = 'middle'; g.textAlign = 'left';
  lines.forEach((line, index) => {
    const mid = top + index * lineHeight + lineHeight / 2;
    for (const atom of line.atoms) {
      if (atom.kind === 'glyph') { drawGlyph(g, atom.glyph, x + atom.x, mid, atom.w, style.glyph, style.glyphFont); continue; }
      g.font = atom.kind === 'mark' ? style.markFont : style.font;
      g.fillStyle = atom.kind === 'mark' ? style.mark : style.color;
      if (atom.kind === 'mark') { g.shadowColor = 'rgba(224, 169, 72, 0.2)'; g.shadowBlur = 10; }
      g.fillText(atom.text, x + atom.x, mid + 1);
      g.shadowBlur = 0;
    }
  });
  g.restore();
}

// ---- The narrator's medallion and the ribbon nameplate (main game/src/lessons/card/NarratorMedallion.tsx). ----

export function drawMedallion(g: G, cx: number, cy: number, r: number): void {
  g.save();
  const field = g.createRadialGradient(cx, cy, 0, cx, cy, r);
  field.addColorStop(0, '#2a1d0d'); field.addColorStop(1, '#0e0a06');
  g.fillStyle = field; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = C.gold; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r - 1.5, 0, Math.PI * 2); g.stroke();
  const inner = r * 0.78;
  g.globalAlpha = 0.6; g.strokeStyle = C.amber; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, inner, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
  // Eight rune ticks in the band between the rings.
  g.fillStyle = C.bronze;
  const band = (r - 3 + inner) / 2, t = r * 0.06;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, x = cx + Math.cos(a) * band, y = cy + Math.sin(a) * band;
    g.beginPath(); g.moveTo(x, y - t); g.lineTo(x + t, y); g.lineTo(x, y + t); g.lineTo(x - t, y); g.closePath(); g.fill();
  }
  // The device: a small open crown with an empty centre (the Hollow King) behind a quill laid from lower left to upper right.
  const u = inner / 30;
  g.translate(cx, cy); g.scale(u, u);
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.fillStyle = C.bronze; g.fillRect(-14, 4, 28, 5);
  g.strokeStyle = C.amber; g.lineWidth = 2.2;
  g.beginPath(); g.moveTo(-14, 4); g.lineTo(-16, -12); g.lineTo(-7, -3); g.lineTo(0, -16); g.lineTo(7, -3); g.lineTo(16, -12); g.lineTo(14, 4); g.stroke();
  // The quill: vane in gold, the shaft's highlight in ivory, the nib at the lower left.
  g.rotate(-Math.PI / 4);
  g.fillStyle = C.gold;
  g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(4, -9, 24, -4); g.quadraticCurveTo(14, 2, 24, 4); g.quadraticCurveTo(6, 8, -6, 0); g.closePath(); g.fill();
  g.strokeStyle = C.ivory; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-22, 0); g.lineTo(23, 0); g.stroke();
  g.fillStyle = C.ivory; g.beginPath(); g.moveTo(-22, 0); g.lineTo(-15, -2.2); g.lineTo(-15, 2.2); g.closePath(); g.fill();
  g.restore();
}

/** The ribbon nameplate: a dark bar with a fine gold edge and a swallowtail notch at its right end, carrying `text`. */
export function drawRibbon(g: G, x: number, y: number, maxWidth: number, h: number, text: string, size: number): void {
  g.save();
  g.font = `600 ${size}px ${PLATE_CONDENSED}`; spacing(g, '0.12em');
  const label = text.toUpperCase();
  const w = Math.min(maxWidth, g.measureText(label).width + h * 1.4);
  const notch = h * 0.32;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w - notch, y + h / 2); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.closePath();
  g.fillStyle = 'rgba(16, 13, 8, 0.9)'; g.fill();
  g.strokeStyle = 'rgba(224, 169, 72, 0.33)'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = C.gold; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText(label, x + h * 0.4, y + h / 2 + 1, w - h * 0.4 - notch - 8);
  g.restore();
}

/** The step diamonds, right-aligned ending at `right`: done gold, the current one ivory and lit, the rest outlined. */
export function drawDiamonds(g: G, dots: readonly ('done' | 'now' | 'next')[], right: number, y: number, size = 11, step = 34): number {
  g.save();
  dots.forEach((dot, index) => {
    const x = right - (dots.length - 1 - index) * step;
    g.save(); g.translate(x, y); g.rotate(Math.PI / 4);
    if (dot === 'next') { g.strokeStyle = C.edge; g.lineWidth = 2; g.strokeRect(-size, -size, size * 2, size * 2); }
    else {
      if (dot === 'now') { g.shadowColor = 'rgba(255, 214, 140, 0.9)'; g.shadowBlur = 14; }
      g.fillStyle = dot === 'done' ? C.amber : '#fbf1dc'; g.fillRect(-size, -size, size * 2, size * 2);
    }
    g.restore();
  });
  g.restore();
  return right - (dots.length - 1) * step - size * 1.5;
}

/** A gold rule that fades at both ends, with a small diamond in its middle. */
export function drawRule(g: G, x: number, y: number, w: number): void {
  g.save();
  const grad = g.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, 'rgba(224, 169, 72, 0)'); grad.addColorStop(0.18, 'rgba(224, 169, 72, 0.7)'); grad.addColorStop(0.82, 'rgba(224, 169, 72, 0.7)'); grad.addColorStop(1, 'rgba(224, 169, 72, 0)');
  g.fillStyle = grad; g.fillRect(x, y - 1, w, 2);
  const cx = x + w / 2;
  g.fillStyle = '#120e09'; g.fillRect(cx - 18, y - 4, 36, 8);
  g.translate(cx, y); g.rotate(Math.PI / 4); g.fillStyle = C.gold; g.fillRect(-5, -5, 10, 10); g.strokeStyle = 'rgba(224, 169, 72, 0.6)'; g.lineWidth = 1.5; g.strokeRect(-9, -9, 18, 18);
  g.restore();
}

/** The panel: dark glass with a parchment-coloured inner edge, gold corner ornaments, and (in Mixed Reality) a denser
 * backing and a light outer rim so it reads against a bright room. */
export function drawPanel(g: G, x: number, y: number, w: number, h: number, mixedReality: boolean): void {
  g.save();
  // The outer glow: a soft dark halo in VR (it sits over the virtual scene), a soft light rim in Mixed Reality.
  g.shadowColor = mixedReality ? 'rgba(0, 0, 0, 0.55)' : 'rgba(0, 0, 0, 0.8)'; g.shadowBlur = 12;
  const glass = g.createLinearGradient(0, y, 0, y + h);
  glass.addColorStop(0, mixedReality ? C.glassAr : C.glass); glass.addColorStop(1, mixedReality ? C.glassAr : C.glassDeep);
  g.fillStyle = glass; roundRect(g, x, y, w, h, 18); g.fill();
  g.shadowBlur = 0;
  if (mixedReality) { g.strokeStyle = 'rgba(241, 232, 212, 0.55)'; g.lineWidth = 3; roundRect(g, x - 1.5, y - 1.5, w + 3, h + 3, 19.5); g.stroke(); }
  g.strokeStyle = C.edge; g.lineWidth = 2; roundRect(g, x, y, w, h, 18); g.stroke();
  // The parchment edge: a fine warm line inset from the border.
  g.strokeStyle = 'rgba(217, 199, 160, 0.22)'; g.lineWidth = 1.5; roundRect(g, x + 9, y + 9, w - 18, h - 18, 12); g.stroke();
  // Corner ornaments: a diamond and two short filigree strokes at each corner.
  for (const [cx, cy, sx, sy] of [[x + 9, y + 9, 1, 1], [x + w - 9, y + 9, -1, 1], [x + 9, y + h - 9, 1, -1], [x + w - 9, y + h - 9, -1, -1]] as const) {
    g.save(); g.translate(cx, cy); g.scale(sx, sy);
    g.strokeStyle = 'rgba(224, 169, 72, 0.8)'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(6, 0); g.quadraticCurveTo(22, 2, 34, -0.5); g.moveTo(0, 6); g.quadraticCurveTo(2, 22, -0.5, 34); g.stroke();
    g.rotate(Math.PI / 4); g.fillStyle = C.gold; g.fillRect(-4, -4, 8, 8);
    g.restore();
  }
  g.restore();
}

/** A faint filigree motif behind a title (the tall card), as the references set an ornament behind theirs. */
export function drawMotif(g: G, cx: number, cy: number, w: number, h: number): void {
  g.save();
  g.globalAlpha = 0.16; g.strokeStyle = C.gold; g.lineWidth = 1.4;
  for (const s of [1, -1]) {
    g.beginPath();
    g.moveTo(cx, cy);
    g.bezierCurveTo(cx + s * w * 0.18, cy - h * 0.5, cx + s * w * 0.32, cy + h * 0.5, cx + s * w * 0.5, cy);
    g.moveTo(cx + s * w * 0.12, cy);
    g.bezierCurveTo(cx + s * w * 0.2, cy + h * 0.42, cx + s * w * 0.34, cy - h * 0.42, cx + s * w * 0.42, cy + h * 0.06);
    g.stroke();
    for (const k of [0.25, 0.5]) { g.beginPath(); g.arc(cx + s * w * k * 0.9, cy + (k === 0.25 ? -h * 0.18 : h * 0.18), h * 0.12, 0, Math.PI * 2); g.stroke(); }
  }
  g.translate(cx, cy); g.rotate(Math.PI / 4); g.strokeRect(-h * 0.2, -h * 0.2, h * 0.4, h * 0.4);
  g.restore();
}
