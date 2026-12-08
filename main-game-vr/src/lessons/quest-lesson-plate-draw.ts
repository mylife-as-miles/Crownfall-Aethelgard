// The lesson plate's drawing (quest-lesson-plate.ts puts it on a canvas texture in the scene): the whole plate for one
// model, in either shape, for VR or Mixed Reality. Apart from the scene so the proofs can draw it in a page.

import type { QuestLessonButton, QuestLessonPlateModel } from './quest-lessons.js';
import { layoutRich, PLATE_FONTS, type PlateLayout, type PlateShape, type RichStyle } from './quest-lesson-plate-layout.js';
import { drawDiamonds, drawGlyph, drawMedallion, drawMotif, drawPanel, drawRibbon, drawRichLines, drawRule, PLATE_COLORS as C, PLATE_CONDENSED, PLATE_FONT, roundRect, spacing } from './quest-lesson-plate-art.js';
import { resolveAction, type RichAction, type RichInput } from '../../../shared/lessons/rich-text';

/** The action each prompt stands for, so it shows that action's glyph for the input in use. */
export const BUTTON_ACTION: Readonly<Record<QuestLessonButton, RichAction>> = { show: 'select', later: 'back', repeat: 'hear', 'skip-step': 'skip', 'skip-lesson': 'back' };

export interface PlateDrawState { hovered: number; mixedReality: boolean; poster: CanvasImageSource | null }

/** Draws the whole plate for `model` on `g` (also used by the proofs, outside a headset). */
export function drawPlate(g: CanvasRenderingContext2D, layout: PlateLayout, model: QuestLessonPlateModel, state: PlateDrawState): void {
  const { width: W, height: H } = layout;
  const input: RichInput = model.input ?? 'hands';
  g.clearRect(0, 0, W, H);
  const [px, py, pw, ph] = layout.panel;
  drawPanel(g, px, py, pw, ph, state.mixedReality);

  // The picture: soft-edged on the right (wide), or across the top fading into the panel (tall).
  if (layout.poster && state.poster) drawPoster(g, state.poster, layout.poster, layout.shape, model);
  else if (layout.poster) { g.fillStyle = 'rgba(224, 169, 72, 0.06)'; roundRect(g, ...layout.poster, 12); g.fill(); }

  // The narrator: the medallion and the ribbon with the lesson's title.
  const [mx, my, mr] = layout.medallion;
  if (layout.shape === 'tall') drawMotif(g, W / 2 + 40, my, W * 0.8, 90);
  drawMedallion(g, mx, my, mr);
  const ribbon = model.ribbon ?? model.eyebrow;
  drawRibbon(g, layout.ribbon[0], layout.ribbon[1], layout.ribbon[2], layout.ribbon[3], ribbon, PLATE_FONTS.ribbon.size);

  // The step's count and its diamonds.
  const [ex, ey, ew, eh] = layout.eyebrow;
  const eyMid = ey + eh / 2;
  let countRight = ex + ew;
  if (model.dots.length) countRight = drawDiamonds(g, model.dots, ex + ew - 12, eyMid) - 10;
  if (model.count) {
    g.save(); g.font = `600 ${PLATE_FONTS.eyebrow.size}px ${PLATE_CONDENSED}`; spacing(g, '0.08em');
    g.fillStyle = C.quiet; g.textBaseline = 'middle';
    if (layout.shape === 'wide') { g.textAlign = 'right'; g.fillText(model.count.toUpperCase(), countRight, eyMid + 1, ew - (ex + ew - countRight)); }
    else { g.textAlign = 'left'; g.fillText(model.count.toUpperCase(), ex, eyMid + 1, countRight - ex - 16); }
    g.restore();
  }
  if (layout.shape === 'wide') drawRule(g, layout.panel[0] + 30, layout.rule, layout.panel[2] - 60);

  // The words: George's line (or the offer's title and summary), then the how-to line.
  const measure = (text: string, font: string) => { g.font = font; return g.measureText(text).width; };
  const [cx, cy, cw] = layout.caption;
  const headline = model.mode !== 'step';
  const captionStyle: RichStyle & { color: string; mark: string; markFont: string } = headline
    ? { font: `600 ${PLATE_FONTS.headline.size}px ${PLATE_CONDENSED}`, markFont: `600 ${PLATE_FONTS.headline.size}px ${PLATE_CONDENSED}`, glyph: 54, glyphFont: `700 30px ${PLATE_FONT}`, color: C.gold, mark: C.mark }
    : { font: `500 ${PLATE_FONTS.caption.size}px ${PLATE_FONT}`, markFont: `700 ${PLATE_FONTS.caption.size}px ${PLATE_FONT}`, glyph: 50, glyphFont: `700 28px ${PLATE_FONT}`, color: C.ivory, mark: C.mark };
  const captionText = headline ? (model.richText ?? model.text).toUpperCase() : model.richText ?? model.text;
  const captionLines = layoutRich(captionText, input, captionStyle, measure, cw, headline ? 1 : layout.captionLines);
  const captionLine = headline ? PLATE_FONTS.headline.line : PLATE_FONTS.caption.line;
  drawRichLines(g, captionLines, cx, cy, captionLine, captionStyle);
  const detail = model.richDetail ?? model.detail;
  if (detail) {
    const [hx, , hw] = layout.how;
    const top = cy + Math.max(1, captionLines.length) * captionLine + 14;
    const step = model.mode === 'step';
    const howStyle = { font: `500 ${PLATE_FONTS.how.size}px ${PLATE_FONT}`, markFont: `700 ${PLATE_FONTS.how.size}px ${PLATE_FONT}`, glyph: 46, glyphFont: `700 26px ${PLATE_FONT}`, color: step ? (model.passed ? C.passed : C.how) : C.parchment, mark: C.mark };
    const indent = step ? 40 : 0;
    const lines = layoutRich(detail, input, howStyle, measure, hw - indent, step ? layout.howLines : Math.max(layout.howLines, layout.captionLines - 1));
    if (step) {
      // A small lit diamond (or a tick once done) leads the how-to line.
      g.save(); g.translate(hx + 12, top + PLATE_FONTS.how.line / 2);
      if (model.passed) { g.strokeStyle = C.passed; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-9, 0); g.lineTo(-2, 8); g.lineTo(12, -9); g.stroke(); }
      else { g.rotate(Math.PI / 4); g.fillStyle = C.gold; g.fillRect(-7, -7, 14, 14); }
      g.restore();
    }
    drawRichLines(g, lines, hx + indent, top, PLATE_FONTS.how.line, howStyle);
  }

  // The prompts: a rule, then each button with its glyph for the input in use.
  if (model.buttons.length) {
    drawRule(g, layout.panel[0] + 30, layout.footer, layout.panel[2] - 60);
    model.buttons.forEach((button, index) => {
      const rect = layout.buttons[index];
      if (!rect) return;
      const [x, y, w, h] = rect, hover = state.hovered === index;
      g.save();
      if (button.primary) {
        const grad = g.createLinearGradient(0, y, 0, y + h);
        grad.addColorStop(0, hover ? '#e6a650' : '#d08f38'); grad.addColorStop(1, hover ? '#a8691d' : '#8f5714');
        g.fillStyle = grad;
        if (hover) { g.shadowColor = 'rgba(240, 180, 80, 0.8)'; g.shadowBlur = 18; }
      } else g.fillStyle = hover ? C.buttonHover : 'rgba(29, 24, 16, 0.92)';
      roundRect(g, x, y, w, h, 12); g.fill(); g.shadowBlur = 0;
      g.lineWidth = hover ? 3.5 : 2; g.strokeStyle = hover ? C.gold : button.primary ? 'rgba(255, 228, 170, 0.7)' : C.edge; g.stroke();
      const glyph = resolveAction(BUTTON_ACTION[button.id], input);
      const gh = 44;
      g.font = button.primary ? `600 ${PLATE_FONTS.button.size + 2}px ${PLATE_CONDENSED}` : `500 ${PLATE_FONTS.button.size}px ${PLATE_FONT}`;
      if (button.primary) spacing(g, '0.08em');
      const label = button.primary ? button.label.toUpperCase() : button.label;
      const gw = glyph.kind === 'key' ? Math.max(gh, measure(glyph.label, `700 24px ${PLATE_FONT}`) + gh * 0.5) : gh;
      g.font = button.primary ? `600 ${PLATE_FONTS.button.size + 2}px ${PLATE_CONDENSED}` : `500 ${PLATE_FONTS.button.size}px ${PLATE_FONT}`;
      const tw = Math.min(g.measureText(label).width, w - gw - 48);
      const start = x + (w - (gw + 14 + tw)) / 2;
      drawGlyph(g, glyph, start, y + h / 2, gw, gh, `700 24px ${PLATE_FONT}`);
      g.fillStyle = button.primary ? '#fff8ea' : C.ivory; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.font = button.primary ? `600 ${PLATE_FONTS.button.size + 2}px ${PLATE_CONDENSED}` : `500 ${PLATE_FONTS.button.size}px ${PLATE_FONT}`;
      if (button.primary) spacing(g, '0.08em');
      g.fillText(label, start + gw + 14, y + h / 2 + 1, w - gw - 48);
      g.restore();
    });
  }
}

/** The picture, cover-fitted round its focus, with soft edges (wide) or a soft foot that melts into the panel (tall). */
function drawPoster(g: CanvasRenderingContext2D, image: CanvasImageSource, rect: readonly [number, number, number, number], shape: PlateShape, model: QuestLessonPlateModel): void {
  const [x, y, w, h] = rect;
  const iw = (image as HTMLImageElement).naturalWidth || (image as HTMLCanvasElement).width, ih = (image as HTMLImageElement).naturalHeight || (image as HTMLCanvasElement).height;
  if (!iw || !ih) return;
  const off = document.createElement('canvas');
  off.width = Math.round(w); off.height = Math.round(h);
  const o = off.getContext('2d')!;
  const s = Math.max(w / iw, h / ih), dw = iw * s, dh = ih * s;
  o.drawImage(image, (w - dw) / 2, (h - dh) / 2, dw, dh);
  o.globalCompositeOperation = 'destination-in';
  const feather = shape === 'wide' ? 0.09 : 0.0;
  const horizontal = o.createLinearGradient(0, 0, w, 0);
  horizontal.addColorStop(0, `rgba(0,0,0,${shape === 'wide' ? 0 : 1})`); horizontal.addColorStop(Math.max(0.001, feather), 'rgba(0,0,0,1)'); horizontal.addColorStop(1 - Math.max(0.001, feather), 'rgba(0,0,0,1)'); horizontal.addColorStop(1, `rgba(0,0,0,${shape === 'wide' ? 0 : 1})`);
  o.fillStyle = horizontal; o.fillRect(0, 0, w, h);
  const vertical = o.createLinearGradient(0, 0, 0, h);
  if (shape === 'wide') { vertical.addColorStop(0, 'rgba(0,0,0,0)'); vertical.addColorStop(0.12, 'rgba(0,0,0,1)'); vertical.addColorStop(0.88, 'rgba(0,0,0,1)'); vertical.addColorStop(1, 'rgba(0,0,0,0)'); }
  else { vertical.addColorStop(0, 'rgba(0,0,0,1)'); vertical.addColorStop(0.72, 'rgba(0,0,0,1)'); vertical.addColorStop(1, 'rgba(0,0,0,0)'); }
  o.fillStyle = vertical; o.fillRect(0, 0, w, h);
  g.save();
  if (shape === 'tall') { roundRect(g, x, y, w, h, 12); g.clip(); }
  g.drawImage(off, x, y);
  g.restore();
  void model;
}
