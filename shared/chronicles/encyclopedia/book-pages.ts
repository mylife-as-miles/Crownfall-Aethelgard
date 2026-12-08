// The article's own pages for a book read in the hands, set in type on canvas: on desktop the book taken from a
// shelf in the hall (main game/src/chronicles/library/hall/hall-held-book.ts), in the headset the book taken in the
// Quest's library room (main-game-vr/src/chronicles/library-entrance/reading-book.ts); its leaves turned one at a time.
// The pages are the reader's own book's (Proofline's leaves: main game/src/chronicles/library/Flip.css, FlipBook.tsx)
// drawn the same way: the paper and inks of the light page theme, the text in Geist Serif at the reader's size, justified,
// a line and seven tenths apart, each paragraph's first line indented (not after a heading), headings a fifth larger in
// the darkest ink, quotations italic beside a rule, claims in their panel, list items hung, links in the pen's red; the
// running head and the folio in small spaced capitals; the gutter's shade and the stacked leaves' edge. A heading is
// kept with the lines that follow it and a paragraph carried over between words. Each page knows how much of the
// article comes before it.
import type { ReadingPassage } from "./passages";
import type { EncyclopediaInline } from "./types";

/** The light page theme (main game/src/chronicles/library/Library.css: --pg-*). */
const PAPER = "#f1e5ca", INK = "#2a2118", INK_2 = "#43382b", INK_3 = "#7d6e57", RULE = "#d3c19c", PEN = "#9a3a1a", CLAIM = "#8a7a60";
/** The reader's faces (loaded by each app before its pages are set; the fallbacks draw until then). */
const SERIF = `"Geist Serif", Georgia, serif`;
const SANS = `Barlow, Arial, sans-serif`;
/** The reader's text size on a page of the reader's book's full height (Library.css --bk-read, FlipBook's 820 px). */
const READ_SIZE = 16.5, READ_HEIGHT = 820, LEADING = 1.7;

const canvasOf = (w: number, h: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext("2d")! };
};

type Style = "plain" | "em" | "strong" | "link" | "head" | "table" | "tableHead" | "source";

interface Word { readonly text: string; readonly style: Style; x: number; readonly width: number; readonly space: boolean }
interface Line {
  readonly words: readonly Word[];
  /** Left of the line's measure (its indent from the text block), its baseline below the line's top, its height. */
  readonly indent: number;
  readonly ascent: number;
  readonly height: number;
  /** A list item's bullet or number, hung before its first line. */
  readonly marker?: string;
  /** A quotation's rule beside it. */
  readonly rule?: boolean;
  /** The claim panel the line sits in (its block's number). */
  readonly panel?: number;
  /** Characters of the article this line carries, for the share of the text before a page. */
  readonly chars: number;
}
interface Placed { readonly line: Line; readonly y: number }

export interface TypesetPage {
  readonly lines: readonly Placed[];
  /** How much of the article comes before this page, 0 to 1. */
  readonly share: number;
  /** The page's number, from 1. */
  readonly folio: number;
}

export interface TypesetBook {
  readonly pages: readonly TypesetPage[];
  /** The page in CSS pixels (drawn at `scale`). */
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly title: string;
}

const inlineText = (parts: readonly EncyclopediaInline[]): { text: string; style: Style }[] =>
  parts.map((part) => (typeof part === "string" ? { text: part, style: "plain" as const }
    : { text: part.c, style: part.k === "em" ? "em" as const : part.k === "strong" ? "strong" as const : "link" as const }));

/** The reader's book's metrics for a page `height` px tall. */
function metrics(width: number, height: number) {
  const body = Math.max(14, Math.min(20, (READ_SIZE * height) / READ_HEIGHT));
  const head = body * 1.2, small = body * 0.8, caps = Math.max(9, body * (10.5 / READ_SIZE));
  // FlipBook's page padding; the running head's 18 px and its 14 px margin above the text.
  const pad = Math.round(Math.max(20, Math.min(42, width * 0.09)));
  const font: Record<Style, string> = {
    plain: `${body}px ${SERIF}`, em: `italic ${body}px ${SERIF}`, strong: `600 ${body}px ${SERIF}`, link: `${body}px ${SERIF}`,
    head: `400 ${head}px ${SERIF}`, table: `${small}px ${SANS}`, tableHead: `600 ${small}px ${SANS}`, source: `italic ${small}px ${SANS}`,
  };
  const size: Record<Style, number> = { plain: body, em: body, strong: body, link: body, head, table: small, tableHead: small, source: small };
  return { body, head, small, caps, pad, font, size, top: pad + 32, bottom: height - pad };
}

/** Lays the article out in pages of `width` by `height` CSS pixels, as the reader's book lays out its leaves. */
export function typesetBook(title: string, passages: readonly ReadingPassage[], width: number, height: number, scale = 2): TypesetBook {
  const { ctx } = canvasOf(8, 8);
  const { body, size, font, pad, top, bottom } = metrics(width, height);
  const measure = width - 2 * pad;

  /** Words in runs, wrapped to `room` after `indent` (the first line `first` further in), justified unless `ragged`. */
  const wrap = (runs: { text: string; style: Style }[], indent: number, room: number, lineHeight: number,
    options: { first?: number; ragged?: boolean; extra?: Partial<Line> } = {}): Line[] => {
    const lines: Line[] = [];
    let words: Word[] = [], x = 0, chars = 0, gap = false;
    const spaceOf = (style: Style) => { ctx.font = font[style]; return ctx.measureText(" ").width; };
    const flush = (last: boolean) => {
      if (!words.length) return;
      const start = lines.length ? 0 : options.first ?? 0;
      // Justified: the line's slack shared out between its words (never the last line of the block).
      if (!last && !options.ragged) {
        const end = words[words.length - 1].x + words[words.length - 1].width;
        const spaces = words.filter((word, i) => i > 0 && word.space).length;
        const slack = room - end;
        if (spaces > 0 && slack > 0 && slack < room * 0.25) {
          let shift = 0;
          words.forEach((word, i) => { if (i > 0 && word.space) shift += slack / spaces; word.x += shift; });
        }
      }
      const tallest = Math.max(...words.map((word) => size[word.style]));
      const extra = options.extra ?? {};
      lines.push({ words, indent: indent + start, ascent: Math.round(lineHeight / 2 + tallest * 0.34), height: lineHeight, chars, ...(lines.length ? { rule: extra.rule, panel: extra.panel } : extra) });
      words = []; x = 0; chars = 0;
    };
    for (const run of runs) {
      ctx.font = font[run.style];
      for (const piece of run.text.split(/(\s+)/u)) {
        if (!piece) continue;
        if (/^\s+$/u.test(piece)) { if (words.length) { x += spaceOf(run.style); gap = true; } chars += 1; continue; }
        const w = ctx.measureText(piece).width;
        const lineRoom = room - (lines.length ? 0 : options.first ?? 0);
        if (x + w > lineRoom && words.length) { flush(false); gap = false; }
        words.push({ text: piece, style: run.style, x, width: w, space: gap });
        gap = false;
        x += w; chars += piece.length;
      }
    }
    flush(true);
    return lines;
  };

  interface Block { readonly lines: Line[]; readonly before: number; readonly after: number; readonly keep: boolean; readonly heading: boolean }
  const blocks: Block[] = [];
  const total = Math.max(1, passages.reduce((sum, passage) => sum + passage.text.length, 0));
  const lh = Math.round(body * LEADING);
  const gapAfter = Math.round(body * 0.82);
  let afterHeading = true;
  passages.forEach((passage, index) => {
    switch (passage.kind) {
      case "heading": {
        const hh = Math.round(size.head * 1.24);
        blocks.push({ lines: wrap(inlineText(passage.inline).map((run) => ({ ...run, style: "head" })), 0, measure, hh, { ragged: true }),
          before: Math.round(size.head * 1.15), after: Math.round(size.head * 0.55), keep: true, heading: true });
        afterHeading = true;
        return;
      }
      case "li": {
        const marker = passage.ordered ? `${(passage.item ?? 0) + 1}.` : "•";
        const indent = Math.round(body * 1.5);
        blocks.push({ lines: wrap(inlineText(passage.inline), indent, measure - indent, lh, { ragged: true, extra: { marker } }), before: 0, after: Math.round(body * 0.45), keep: false, heading: false });
        break;
      }
      case "quote": {
        const indent = Math.round(body * 1.1);
        blocks.push({ lines: wrap(inlineText(passage.inline).map((run) => ({ ...run, style: run.style === "plain" ? "em" : run.style })), indent, measure - indent, lh, { extra: { rule: true } }),
          before: 0, after: gapAfter, keep: false, heading: false });
        break;
      }
      case "table": {
        const th = Math.round(size.table * 1.5);
        const cells = (row: readonly (readonly EncyclopediaInline[])[]) => row.map((cell) => inlineText(cell).map((run) => run.text).join("")).join("  ·  ");
        const lines: Line[] = [];
        if (passage.head?.length) lines.push(...wrap([{ text: cells(passage.head), style: "tableHead" }], 0, measure, th, { ragged: true }));
        for (const row of passage.rows ?? []) lines.push(...wrap([{ text: cells(row), style: "table" }], 0, measure, th, { ragged: true }));
        blocks.push({ lines, before: 0, after: gapAfter, keep: false, heading: false });
        break;
      }
      case "claim": {
        // The claim's panel: .7em above and .75em below its text, .95em in from its border (3 px at the left).
        const inset = Math.round(body * 0.95) + 3;
        const lines = wrap(inlineText(passage.inline), inset, measure - inset - Math.round(body * 0.95), lh, { ragged: true, extra: { panel: index } });
        if (passage.source) lines.push(...wrap([{ text: `— ${passage.source}`, style: "source" }], inset, measure - 2 * inset, Math.round(size.source * 1.5), { ragged: true, extra: { panel: index } }));
        blocks.push({ lines, before: Math.round(body * 0.7), after: gapAfter + Math.round(body * 0.75), keep: false, heading: false });
        break;
      }
      default: {
        // A paragraph's first line is indented, except straight after a heading (or at the article's start).
        blocks.push({ lines: wrap(inlineText(passage.inline), 0, measure, lh, { first: afterHeading ? 0 : Math.round(body * 1.15) }), before: 0, after: gapAfter, keep: false, heading: false });
      }
    }
    afterHeading = false;
  });

  // Into pages: a heading never stands alone at a page's foot (it goes over with two lines of what follows).
  const pages: TypesetPage[] = [];
  let lines: Placed[] = [], y = top, done = 0, pageStart = 0, pending = 0;
  const newPage = () => { pages.push({ lines, share: pageStart / total, folio: pages.length + 1 }); lines = []; y = top; pageStart = done; pending = 0; };
  blocks.forEach((block, index) => {
    // The space owed after the last block, and this one's own space before it (a heading's at a page's top is none).
    const gap = lines.length ? pending + block.before : (block.heading ? 0 : block.before);
    if (block.keep) {
      const next = blocks[index + 1];
      const need = block.lines.reduce((sum, line) => sum + line.height, 0) + block.after + (next ? next.before + next.lines.slice(0, 2).reduce((sum, line) => sum + line.height, 0) : 0);
      if (lines.length && y + gap + need > bottom) newPage();
    }
    y += lines.length ? pending + block.before : (block.heading ? 0 : block.before);
    for (const line of block.lines) {
      if (y + line.height > bottom && lines.length) newPage();
      lines.push({ line, y });
      y += line.height;
      done += line.chars;
    }
    pending = block.after;
  });
  if (lines.length) newPage();
  return { pages, width, height, scale, title };
}

/** Letter-spaced capitals, centred. */
function spacedCaps(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  const upper = text.toUpperCase();
  const width = [...upper].reduce((sum, ch) => sum + ctx.measureText(ch).width + spacing, -spacing);
  let at = x - width / 2;
  ctx.textAlign = "left";
  for (const ch of upper) { ctx.fillText(ch, at, y); at += ctx.measureText(ch).width + spacing; }
}

/** Page `index` of the book, drawn: `side` is where it lies in the open book (its gutter towards the spine). */
export function drawTypesetPage(book: TypesetBook, index: number, side: "left" | "right", into?: HTMLCanvasElement): HTMLCanvasElement {
  const { width: w, height: h, scale } = book;
  const canvas = into ?? canvasOf(Math.round(w * scale), Math.round(h * scale)).canvas;
  if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) { canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale); }
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const { body, caps, pad, font } = metrics(w, h);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, w, h);
  // The page's own fine rule round its edge.
  ctx.strokeStyle = "rgba(211,193,156,0.7)";
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  // The shade gathered in the gutter (46 px: a fifth of the ink at the fold, a twentieth at 45%, then none).
  const gx = side === "right" ? 0 : w - 46;
  const gutter = ctx.createLinearGradient(side === "right" ? 0 : w, 0, side === "right" ? 46 : w - 46, 0);
  gutter.addColorStop(0, "rgba(42,33,24,0.2)");
  gutter.addColorStop(0.45, "rgba(42,33,24,0.05)");
  gutter.addColorStop(1, "rgba(42,33,24,0)");
  ctx.fillStyle = gutter;
  ctx.fillRect(gx, 0, 46, h);
  // The stacked leaves' edge at the outer side.
  ctx.fillStyle = "rgba(42,33,24,0.1)";
  const ex = side === "right" ? w - 8 : 3;
  for (let x = 0; x < 5; x += 3) ctx.fillRect(ex + x, 9, 1, h - 18);
  const page = book.pages[index];
  if (!page) return canvas;
  // The running head and the folio.
  ctx.fillStyle = INK_3;
  ctx.font = `${caps}px ${SANS}`;
  ctx.textBaseline = "alphabetic";
  const head = book.title.length > 52 ? `${book.title.slice(0, 50)}…` : book.title;
  spacedCaps(ctx, head, w / 2, pad + 13, caps * 0.18);
  spacedCaps(ctx, String(page.folio), w / 2, h - 12 - caps * 0.2, caps * 0.16);
  // The claims' panels behind their lines.
  const panels = new Map<number, { top: number; bottom: number }>();
  for (const { line, y } of page.lines) {
    if (line.panel === undefined) continue;
    const box = panels.get(line.panel) ?? { top: y, bottom: y + line.height };
    box.top = Math.min(box.top, y); box.bottom = Math.max(box.bottom, y + line.height);
    panels.set(line.panel, box);
  }
  for (const box of panels.values()) {
    const top = box.top - body * 0.7, height = box.bottom - box.top + body * 1.45;
    ctx.fillStyle = "rgba(231,216,182,0.55)";
    ctx.fillRect(pad, top, w - 2 * pad, height);
    ctx.strokeStyle = RULE;
    ctx.strokeRect(pad + 0.5, top + 0.5, w - 2 * pad - 1, height - 1);
    ctx.fillStyle = CLAIM;
    ctx.fillRect(pad, top, 3, height);
  }
  ctx.textAlign = "left";
  for (const { line, y } of page.lines) {
    const base = y + line.ascent;
    if (line.marker) {
      ctx.font = font.plain;
      ctx.fillStyle = INK_3;
      ctx.textAlign = "right";
      ctx.fillText(line.marker, pad + line.indent - body * 0.5, base);
      ctx.textAlign = "left";
    }
    if (line.rule) {
      ctx.fillStyle = RULE;
      ctx.fillRect(pad, y, 2, line.height);
    }
    for (const word of line.words) {
      ctx.font = font[word.style];
      ctx.fillStyle = word.style === "head" || word.style === "tableHead" ? INK : word.style === "link" ? PEN : word.style === "table" || word.style === "source" ? INK_3 : INK_2;
      const x = pad + line.indent + word.x;
      ctx.fillText(word.text, x, base);
      if (word.style === "link") { ctx.fillStyle = "rgba(154,58,26,0.4)"; ctx.fillRect(x, base + Math.max(2, body * 0.18), word.width, 1); }
    }
  }
  return canvas;
}
