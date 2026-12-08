// The encyclopedia as a library of books: every article a bound book on its shelf, in its
// shelf's cloth, as thick as it is long to read. How the books look, how they are sorted and
// filtered, and how the reader's notebook is written out. Pure functions: a book's look comes
// from its id, so it is the same on every visit and on both platforms.
import { CHRONICLE_LABELS } from "../content";
import { getCanonMarker } from "../status";
import type { ContentPolicy } from "../status";
import { categoryTitle, ENCYCLOPEDIA_COPY, ENCYCLOPEDIA_ERAS, SHELF_TITLES } from "./interface";
import { isBookmarked, isFinished, marksOf, progressOf } from "./library";
import type { EncyclopediaLibrary, EncyclopediaMark } from "./library";
import type { ReadingPassage } from "./passages";
import { formatSpan, readingMinutes } from "./text";
import type { EncyclopediaShelf, EncyclopediaSummary } from "./types";

/** Four cloths per shelf: the base, a lighter, a deeper and a pale one, so a shelf reads as a set. */
export const SHELF_CLOTH: Readonly<Record<EncyclopediaShelf, readonly [string, string, string, string]>> = Object.freeze({
  aethelgard: ["#7a2026", "#a4453d", "#4c1519", "#d8a593"],
  korvenia: ["#3d3163", "#6b5c96", "#241c3f", "#b8add6"],
  solforiz: ["#a3662a", "#c99448", "#6a3f18", "#e8cf9f"],
  "kwind-09": ["#2d5a5e", "#4c8889", "#1a393c", "#a7cdc8"],
  shared: ["#4b5b2f", "#788a4b", "#2e3a1c", "#c4cf9c"],
  sources: ["#5d402b", "#8b6747", "#3a281a", "#d7c09f"],
});

export type SpineStyle = "bands" | "label" | "plain" | "foil";
const STYLES: readonly SpineStyle[] = ["bands", "label", "plain", "foil"];

export interface BookLook {
  readonly cloth: string;
  /** Lettering and rules on the cloth. */
  readonly ink: string;
  readonly light: boolean;
  readonly style: SpineStyle;
  /** The spine's width and height on the shelf, in pixels at regular size. */
  readonly width: number;
  readonly height: number;
}

/** A 32-bit hash of a string (FNV-1a). */
export function hashOf(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) { hash ^= value.charCodeAt(i); hash = Math.imul(hash, 16777619); }
  return hash >>> 0;
}

/** A small seeded generator (mulberry32), the same sequence for the same seed everywhere. */
export function seeded(seed: number): () => number {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const channel = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

const LOOKS = new Map<string, BookLook>();

export function bookLook(item: Pick<EncyclopediaSummary, "id" | "shelf" | "words">): BookLook {
  const known = LOOKS.get(item.id);
  if (known) return known;
  const random = seeded(hashOf(item.id));
  const cloths = SHELF_CLOTH[item.shelf];
  const pick = random();
  // Mostly the base and deep cloths; the lighter and pale ones now and then, for rhythm.
  const cloth = cloths[pick < 0.4 ? 0 : pick < 0.72 ? 2 : pick < 0.9 ? 1 : 3];
  const light = luminance(cloth) > 0.3;
  const look: BookLook = Object.freeze({
    cloth, light, ink: light ? "#2a2119" : "#f3e9d2",
    style: STYLES[Math.floor(random() * STYLES.length)],
    width: Math.round(Math.min(64, Math.max(28, 16 + Math.sqrt(readingMinutes(item.words)) * 9))),
    height: Math.round(198 + random() * 52),
  });
  LOOKS.set(item.id, look);
  return look;
}

/** The number on a book's bookplate: three digits, the same for the same book. */
export const shelfMark = (id: string): number => 100 + (hashOf(id) % 900);

// ---------------------------------------------------------------- sorting and grouping

export type BookSort = "category" | "title" | "chronology" | "length";
export const BOOK_SORTS: readonly { readonly key: BookSort; readonly label: string }[] = Object.freeze([
  { key: "category", label: "Subject" },
  { key: "title", label: "Title" },
  { key: "chronology", label: "Era" },
  { key: "length", label: "Length" },
]);

/** The year an article's account begins, or null when it has no dates. */
export const firstYear = (item: EncyclopediaSummary): number | null =>
  item.timeline.length ? Math.min(...item.timeline.map((span) => span.from)) : null;

/** A title as a library files it: without a leading "The", "A" or "An", and without accents. */
export const filingTitle = (title: string): string => title.replace(/^(the|a|an)\s+/iu, "").normalize("NFKD").replace(/[\u0300-\u036f]/gu, "");

/**
 * Books in shelf order. By subject, each category stands together, categories in the order
 * they first appear in the catalogue and books in catalogue order within them.
 */
export function sortBooks(items: readonly EncyclopediaSummary[], sort: BookSort): EncyclopediaSummary[] {
  const books = items.slice();
  const index = new Map(items.map((item, position) => [item.id, position]));
  const tie = (a: EncyclopediaSummary, b: EncyclopediaSummary) => (index.get(a.id) ?? 0) - (index.get(b.id) ?? 0);
  if (sort === "category") {
    const rank = new Map<string, number>();
    for (const item of items) if (!rank.has(item.category)) rank.set(item.category, rank.size);
    books.sort((a, b) => (rank.get(a.category) ?? 0) - (rank.get(b.category) ?? 0) || tie(a, b));
  }
  if (sort === "title") books.sort((a, b) => filingTitle(a.title).localeCompare(filingTitle(b.title), "en") || tie(a, b));
  if (sort === "length") books.sort((a, b) => a.words - b.words || tie(a, b));
  if (sort === "chronology") books.sort((a, b) => {
    const x = firstYear(a), y = firstYear(b);
    if (x === null || y === null) return x === y ? tie(a, b) : x === null ? 1 : -1;
    return x - y || tie(a, b);
  });
  return books;
}

export interface BookGroup { readonly key: string; readonly label: string }

/** The label under a run of books on the shelf: a subject, a letter, an era or a length. */
export function groupOf(item: EncyclopediaSummary, sort: BookSort): BookGroup {
  if (sort === "category") return { key: item.category, label: categoryTitle(item.category) };
  if (sort === "title") {
    const letter = filingTitle(item.title).charAt(0).toUpperCase();
    return { key: letter, label: letter };
  }
  if (sort === "chronology") {
    const year = firstYear(item);
    const era = year === null ? null : ENCYCLOPEDIA_ERAS.find((entry) => year >= entry.from && year <= entry.to);
    return era ? { key: era.title, label: era.title } : { key: "undated", label: ENCYCLOPEDIA_COPY.undated };
  }
  const minutes = readingMinutes(item.words);
  if (minutes < 5) return { key: "short", label: ENCYCLOPEDIA_COPY.lengthShort };
  if (minutes < 10) return { key: "sitting", label: ENCYCLOPEDIA_COPY.lengthSitting };
  return { key: "long", label: ENCYCLOPEDIA_COPY.lengthLong };
}

/** Consecutive books under one label make a run. */
export function runsOf(items: readonly EncyclopediaSummary[], sort: BookSort): { readonly group: BookGroup; readonly books: readonly EncyclopediaSummary[] }[] {
  const runs: { group: BookGroup; books: EncyclopediaSummary[] }[] = [];
  for (const item of items) {
    const group = groupOf(item, sort);
    const last = runs[runs.length - 1];
    if (last && last.group.key === group.key) last.books.push(item); else runs.push({ group, books: [item] });
  }
  return runs;
}

// ---------------------------------------------------------------- filters

export type BookFilter = "all" | "reading" | "bookmarked" | "marked" | "finished" | "unread";
export const BOOK_FILTERS: readonly { readonly key: BookFilter; readonly label: string }[] = Object.freeze([
  { key: "all", label: "All" },
  { key: "reading", label: "Reading now" },
  { key: "bookmarked", label: "Bookmarked" },
  { key: "marked", label: "Marked" },
  { key: "finished", label: "Read through" },
  { key: "unread", label: "Not opened" },
]);

export interface BookState {
  /** How far through the reader is, from 0 to 1. */
  readonly progress: number;
  readonly reading: boolean;
  readonly finished: boolean;
  readonly bookmarked: boolean;
  readonly marks: number;
  readonly opened: boolean;
}

export function bookState(library: EncyclopediaLibrary, id: string): BookState {
  const progress = progressOf(library, id);
  const finished = isFinished(library, id);
  return Object.freeze({
    progress, finished, reading: !finished && progress > 0.02,
    bookmarked: isBookmarked(library, id), marks: marksOf(library, id).length, opened: library.read[id] !== undefined,
  });
}

export function passesFilter(state: BookState, filter: BookFilter): boolean {
  switch (filter) {
    case "reading": return state.reading;
    case "bookmarked": return state.bookmarked;
    case "marked": return state.marks > 0;
    case "finished": return state.finished;
    case "unread": return !state.opened;
    default: return true;
  }
}

// ---------------------------------------------------------------- notebook

export interface NotebookEntry {
  readonly summary: EncyclopediaSummary;
  readonly marks: readonly EncyclopediaMark[];
  /** The article's passages when its text is loaded, for ¶ numbers; null shows marks without them. */
  readonly passages: readonly ReadingPassage[] | null;
}

/**
 * The reader's marks and notes as Markdown: one heading per article, each mark as a quotation
 * with its ¶ number and the reader's note under it. Unapproved articles keep their marker, so
 * an exported notebook never passes a working proposal off as settled.
 */
export function notebookMarkdown(entries: readonly NotebookEntry[], policy: ContentPolicy): string {
  const lines: string[] = [`# ${ENCYCLOPEDIA_COPY.notebook}`, ""];
  for (const { summary, marks, passages } of entries) {
    if (!marks.length) continue;
    const marker = getCanonMarker(summary.canonStatus, policy);
    lines.push(`## ${summary.title}`, "");
    const meta = [SHELF_TITLES[summary.shelf], categoryTitle(summary.category), CHRONICLE_LABELS[summary.label].name];
    if (summary.timeline.length) meta.push(formatSpan(summary.timeline[0]));
    if (marker) meta.push(marker);
    lines.push(`*${meta.join(" · ")}*`, "");
    for (const mark of marks) {
      const passage = passages ? passages.find((item) => item.key === mark.passage) : undefined;
      const at = passage && passage.n !== null ? ` (¶${passage.n})` : "";
      lines.push(...mark.quote.split("\n").map((line) => `> ${line}`), `> — ${summary.title}${at}`, "");
      if (mark.note.trim()) lines.push(mark.note.trim(), "");
    }
  }
  return lines.join("\n").replace(/\n{3,}/gu, "\n\n").trimEnd() + "\n";
}
