// An article as the reader lays it out: a run of numbered passages (the paragraphs, claims,
// quotations and list items, each with a ¶ number), the section headings between them, and
// the tables. Both reading modes (the full page and the turning book), the reader's marks and
// the notebook all address text by passage key and character offset, so a mark made on the
// full page shows on the book's leaf and in the notebook. Pure functions.
import type { ChronicleLabel } from "../types";
import { inlineText } from "./text";
import type { EncyclopediaArticle, EncyclopediaBlock, EncyclopediaInline } from "./types";

export type PassageKind = "heading" | "p" | "claim" | "quote" | "li" | "table";

export interface ReadingPassage {
  /** Stable within an article: "o.2" is the opening's third block, "s4.1.3" the fourth item of a list. */
  readonly key: string;
  readonly kind: PassageKind;
  /** The section: -1 for the opening. */
  readonly section: number;
  /** The paragraph number readers cite (¶). Headings and tables have none. */
  readonly n: number | null;
  readonly inline: readonly EncyclopediaInline[];
  /** The passage as plain text: the coordinates every mark uses. */
  readonly text: string;
  readonly label?: ChronicleLabel;
  readonly source?: string;
  readonly ordered?: boolean;
  /** A list item's position within its list, from 0. */
  readonly item?: number;
  readonly head?: readonly (readonly EncyclopediaInline[])[];
  readonly rows?: readonly (readonly (readonly EncyclopediaInline[])[])[];
}

const PASSAGES = new WeakMap<object, readonly ReadingPassage[]>();

/** The article's passages in reading order; computed once per article object. */
export function readingPassages(article: Pick<EncyclopediaArticle, "lead" | "sections">): readonly ReadingPassage[] {
  const known = PASSAGES.get(article);
  if (known) return known;
  const out: ReadingPassage[] = [];
  let n = 0;
  const blocks = (prefix: string, section: number, list: readonly EncyclopediaBlock[]) => list.forEach((block, index) => {
    const key = `${prefix}.${index}`;
    switch (block.t) {
      case "p": case "quote":
        out.push(Object.freeze({ key, kind: block.t, section, n: ++n, inline: block.c, text: inlineText(block.c) }));
        break;
      case "claim":
        out.push(Object.freeze({ key, kind: "claim", section, n: ++n, inline: block.c, text: inlineText(block.c), label: block.label, ...(block.source ? { source: block.source } : {}) }));
        break;
      case "list":
        block.items.forEach((item, position) => out.push(Object.freeze({
          key: `${key}.${position}`, kind: "li", section, n: ++n, inline: item, text: inlineText(item), ordered: block.ordered, item: position,
        })));
        break;
      case "table":
        out.push(Object.freeze({ key, kind: "table", section, n: null, inline: [], text: "", head: block.head, rows: block.rows }));
        break;
    }
  });
  blocks("o", -1, article.lead);
  article.sections.forEach((section, index) => {
    out.push(Object.freeze({ key: `s${index}`, kind: "heading", section: index, n: null, inline: [section.heading], text: section.heading }));
    blocks(`s${index}`, index, section.blocks);
  });
  const frozen = Object.freeze(out);
  PASSAGES.set(article, frozen);
  return frozen;
}

/** Whether a passage can carry the reader's marks: anything with a ¶ number. */
export const markable = (passage: ReadingPassage): boolean => passage.n !== null && passage.text.length > 0;

// ---------------------------------------------------------------- runs

/** A piece of a passage with one look: emphasis, a link, and the marks that cover it. */
export interface InlineRun {
  readonly text: string;
  /** Where the run starts in the passage's text. */
  readonly from: number;
  readonly em?: boolean;
  readonly strong?: boolean;
  readonly link?: string;
  /** Ids of the marks over this run, oldest first. */
  readonly marks: readonly string[];
}

export interface MarkSpan { readonly id: string; readonly from: number; readonly to: number }

/**
 * The passage's text between `from` and `to`, cut at every change of emphasis, link or mark.
 * Offsets are over the plain text, so a mark lands on the same words in either reading mode.
 */
export function inlineRuns(inline: readonly EncyclopediaInline[], from = 0, to = Infinity, marks: readonly MarkSpan[] = []): InlineRun[] {
  const pieces: { start: number; end: number; piece: EncyclopediaInline }[] = [];
  let at = 0;
  for (const piece of inline) {
    const text = typeof piece === "string" ? piece : piece.c;
    pieces.push({ start: at, end: at + text.length, piece });
    at += text.length;
  }
  const end = Math.min(to, at);
  const start = Math.max(0, Math.min(from, end));
  const cuts = new Set<number>([start, end]);
  for (const item of pieces) { if (item.start > start && item.start < end) cuts.add(item.start); }
  for (const mark of marks) {
    if (mark.from > start && mark.from < end) cuts.add(mark.from);
    if (mark.to > start && mark.to < end) cuts.add(mark.to);
  }
  const sorted = [...cuts].sort((a, b) => a - b);
  const out: InlineRun[] = [];
  let index = 0;
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i], b = sorted[i + 1];
    while (index < pieces.length - 1 && pieces[index].end <= a) index++;
    const { piece, start: base } = pieces[index];
    const text = (typeof piece === "string" ? piece : piece.c).slice(a - base, b - base);
    if (!text) continue;
    const covering = marks.filter((mark) => mark.from <= a && mark.to >= b).map((mark) => mark.id);
    out.push(Object.freeze({
      text, from: a, marks: Object.freeze(covering),
      ...(typeof piece !== "string" && piece.k === "em" ? { em: true } : {}),
      ...(typeof piece !== "string" && piece.k === "strong" ? { strong: true } : {}),
      ...(typeof piece !== "string" && piece.k === "link" ? { link: piece.id } : {}),
    }));
  }
  return out;
}

/** Offsets where a passage may break between pages: after each run of spaces. */
export function breakPoints(text: string): number[] {
  const out: number[] = [];
  const pattern = /\s+/gu;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) { const at = match.index + match[0].length; if (at < text.length) out.push(at); }
  return out;
}

// ---------------------------------------------------------------- anchors

export interface MarkAnchor { readonly passage: string; readonly from: number; readonly to: number; readonly quote: string }

/**
 * Where a stored mark sits in the article as it reads now. The words it quoted are looked for
 * where they were, then elsewhere in the same passage, then anywhere in the article. If the
 * text has changed so that the words are gone, the mark is detached: shown in the notebook
 * with its quotation, but never drawn over words it did not mark.
 */
export function resolveAnchor(passages: readonly ReadingPassage[], anchor: MarkAnchor): MarkAnchor | null {
  if (!anchor.quote) return null;
  const home = passages.find((item) => item.key === anchor.passage);
  if (home && home.text.slice(anchor.from, anchor.to) === anchor.quote) return anchor;
  const within = (passage: ReadingPassage | undefined) => {
    if (!passage || !markable(passage)) return null;
    const at = passage.text.indexOf(anchor.quote);
    return at >= 0 ? Object.freeze({ passage: passage.key, from: at, to: at + anchor.quote.length, quote: anchor.quote }) : null;
  };
  const near = within(home);
  if (near) return near;
  for (const passage of passages) { const found = passage === home ? null : within(passage); if (found) return found; }
  return null;
}

/** A selection trimmed of the spaces at its ends, or null when nothing is left to mark. */
export function trimSelection(passage: ReadingPassage, from: number, to: number): MarkAnchor | null {
  let a = Math.max(0, Math.min(from, to)), b = Math.min(passage.text.length, Math.max(from, to));
  while (a < b && /\s/u.test(passage.text[a])) a++;
  while (b > a && /\s/u.test(passage.text[b - 1])) b--;
  if (b - a < 1 || !markable(passage)) return null;
  return Object.freeze({ passage: passage.key, from: a, to: b, quote: passage.text.slice(a, b) });
}
