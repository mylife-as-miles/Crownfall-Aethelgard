// The reader's own library: bookmarks, what has been read and how far, the marks and notes
// made in the margins, and how the reader likes the page set. Pure operations over a small
// record; each platform passes its storage in. Nothing here reads the clock: callers stamp
// reads and marks with the time they have.
import type { MarkAnchor } from "./passages";

export const ENCYCLOPEDIA_LIBRARY_KEY = "crownfall.chronicles.encyclopedia.v1";
export const ENCYCLOPEDIA_RECENT_LIMIT = 12;
const LIMIT = 500;
/** Marks kept per article, and in all. */
export const ENCYCLOPEDIA_MARK_LIMIT = 200;
const MARK_TOTAL = 2000;
const QUOTE_LIMIT = 1200;
export const ENCYCLOPEDIA_NOTE_LIMIT = 1000;
/** Reading past this share of a text counts as having read it through. */
export const ENCYCLOPEDIA_FINISHED = 0.97;

export const MARK_COLORS = Object.freeze(["gold", "rose", "sage", "sky"] as const);
export type MarkColor = (typeof MARK_COLORS)[number];

export interface EncyclopediaMark extends MarkAnchor {
  readonly id: string;
  readonly color: MarkColor;
  /** The reader's note, or empty. */
  readonly note: string;
  /** When it was made, in milliseconds. */
  readonly at: number;
}

export type ReaderTheme = "parchment" | "night";
export interface ReaderSettings {
  readonly theme: ReaderTheme;
  /** Reading type: 0 small, 1 regular, 2 large. */
  readonly size: 0 | 1 | 2;
  /** The book as a two-page spread when the window is wide enough. */
  readonly spread: boolean;
}
export const DEFAULT_READER_SETTINGS: ReaderSettings = Object.freeze({ theme: "parchment", size: 1, spread: true });

export interface EncyclopediaLibrary {
  /** Bookmarked article ids, most recent first. */
  readonly bookmarks: readonly string[];
  /** Article id to the time it was last opened, in milliseconds. */
  readonly read: Readonly<Record<string, number>>;
  /** Recently opened article ids, most recent first. */
  readonly recent: readonly string[];
  /** How far through each article the reader is, from 0 to 1. */
  readonly progress: Readonly<Record<string, number>>;
  /** Articles read through to the end. */
  readonly finished: readonly string[];
  /** The reader's marks, by article, in reading order. */
  readonly marks: Readonly<Record<string, readonly EncyclopediaMark[]>>;
  readonly settings: ReaderSettings;
}

export interface EncyclopediaStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/u;
const PASSAGE = /^(o|s\d{1,3})(\.\d{1,4}){0,2}$/u;
const MARK_ID = /^m[0-9a-z]{1,16}$/u;
export const EMPTY_LIBRARY: EncyclopediaLibrary = Object.freeze({
  bookmarks: Object.freeze([]), read: Object.freeze({}), recent: Object.freeze([]),
  progress: Object.freeze({}), finished: Object.freeze([]), marks: Object.freeze({}), settings: DEFAULT_READER_SETTINGS,
});

const ids = (value: unknown, limit: number): string[] =>
  Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === "string" && KEBAB.test(id)))].slice(0, limit) : [];
const record = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {});
const clampShare = (value: number) => Math.max(0, Math.min(1, value));
const isColor = (value: unknown): value is MarkColor => typeof value === "string" && (MARK_COLORS as readonly string[]).indexOf(value) >= 0;

/** One stored mark, or null when any part of it is malformed. */
export function parseMark(value: unknown): EncyclopediaMark | null {
  const item = record(value);
  const { id, passage, from, to, quote, color, note, at } = item;
  if (typeof id !== "string" || !MARK_ID.test(id) || typeof passage !== "string" || !PASSAGE.test(passage)) return null;
  if (!Number.isInteger(from) || !Number.isInteger(to) || (from as number) < 0 || (to as number) <= (from as number)) return null;
  if (typeof quote !== "string" || quote.length === 0 || quote.length > QUOTE_LIMIT || !isColor(color)) return null;
  if (typeof at !== "number" || !Number.isFinite(at) || at < 0) return null;
  return Object.freeze({
    id, passage, from: from as number, to: to as number, quote, color,
    note: typeof note === "string" ? note.slice(0, ENCYCLOPEDIA_NOTE_LIMIT) : "", at,
  });
}

const order = (marks: readonly EncyclopediaMark[], keys?: readonly string[]) => {
  const rank = new Map((keys ?? []).map((key, index) => [key, index]));
  return [...marks].sort((a, b) => (rank.get(a.passage) ?? 1e6) - (rank.get(b.passage) ?? 1e6) || a.from - b.from || a.at - b.at);
};

/** A library from stored text; anything malformed is dropped rather than trusted. */
export function parseLibrary(text: string | null | undefined): EncyclopediaLibrary {
  if (!text) return EMPTY_LIBRARY;
  try {
    const value = record(JSON.parse(text));
    const read: Record<string, number> = {};
    for (const [id, time] of Object.entries(record(value.read)).slice(0, LIMIT)) {
      if (KEBAB.test(id) && typeof time === "number" && Number.isFinite(time) && time >= 0) read[id] = time;
    }
    const progress: Record<string, number> = {};
    for (const [id, share] of Object.entries(record(value.progress)).slice(0, LIMIT)) {
      if (KEBAB.test(id) && typeof share === "number" && Number.isFinite(share)) progress[id] = clampShare(share);
    }
    const marks: Record<string, readonly EncyclopediaMark[]> = {};
    let total = 0;
    for (const [id, list] of Object.entries(record(value.marks))) {
      if (!KEBAB.test(id) || !Array.isArray(list)) continue;
      const seen = new Set<string>();
      const kept: EncyclopediaMark[] = [];
      for (const raw of list) {
        const mark = parseMark(raw);
        if (!mark || seen.has(mark.id) || kept.length >= ENCYCLOPEDIA_MARK_LIMIT || total >= MARK_TOTAL) continue;
        seen.add(mark.id); kept.push(mark); total++;
      }
      if (kept.length) marks[id] = Object.freeze(kept);
    }
    const settings = record(value.settings);
    return Object.freeze({
      bookmarks: Object.freeze(ids(value.bookmarks, LIMIT)), read: Object.freeze(read),
      recent: Object.freeze(ids(value.recent, ENCYCLOPEDIA_RECENT_LIMIT)),
      progress: Object.freeze(progress), finished: Object.freeze(ids(value.finished, LIMIT)), marks: Object.freeze(marks),
      settings: Object.freeze({
        theme: settings.theme === "night" ? "night" : "parchment",
        size: settings.size === 0 || settings.size === 2 ? settings.size : 1,
        spread: settings.spread !== false,
      }),
    });
  } catch {
    return EMPTY_LIBRARY;
  }
}

export function serializeLibrary(library: EncyclopediaLibrary): string {
  const { bookmarks, read, recent, progress, finished, marks, settings } = library;
  return JSON.stringify({ bookmarks, read, recent, progress, finished, marks, settings });
}

export function isBookmarked(library: EncyclopediaLibrary, id: string): boolean {
  return library.bookmarks.indexOf(id) >= 0;
}

export function toggleBookmark(library: EncyclopediaLibrary, id: string): EncyclopediaLibrary {
  if (!KEBAB.test(id)) return library;
  const bookmarks = isBookmarked(library, id) ? library.bookmarks.filter((item) => item !== id) : [id, ...library.bookmarks].slice(0, LIMIT);
  return Object.freeze({ ...library, bookmarks: Object.freeze(bookmarks) });
}

/** Marks an article read at `time`, and moves it to the front of the recent list. */
export function markRead(library: EncyclopediaLibrary, id: string, time: number): EncyclopediaLibrary {
  if (!KEBAB.test(id) || !Number.isFinite(time)) return library;
  if (library.recent[0] === id && library.read[id] === time) return library;
  const recent = [id, ...library.recent.filter((item) => item !== id)].slice(0, ENCYCLOPEDIA_RECENT_LIMIT);
  return Object.freeze({ ...library, read: Object.freeze({ ...library.read, [id]: time }), recent: Object.freeze(recent) });
}

// ---------------------------------------------------------------- progress

/** How far through an article the reader is, from 0 to 1. */
export const progressOf = (library: EncyclopediaLibrary, id: string): number => library.progress[id] ?? 0;
export const isFinished = (library: EncyclopediaLibrary, id: string): boolean => library.finished.indexOf(id) >= 0;

/** Where the reader is now. Reaching the end marks the article read through; that stays. */
export function setProgress(library: EncyclopediaLibrary, id: string, share: number): EncyclopediaLibrary {
  if (!KEBAB.test(id) || !Number.isFinite(share)) return library;
  const value = Math.round(clampShare(share) * 1000) / 1000;
  const done = value >= ENCYCLOPEDIA_FINISHED && !isFinished(library, id);
  if (library.progress[id] === value && !done) return library;
  return Object.freeze({
    ...library,
    progress: Object.freeze({ ...library.progress, [id]: value }),
    finished: done ? Object.freeze([id, ...library.finished].slice(0, LIMIT)) : library.finished,
  });
}

// ---------------------------------------------------------------- marks

const NO_MARKS: readonly EncyclopediaMark[] = Object.freeze([]);
export const marksOf = (library: EncyclopediaLibrary, id: string): readonly EncyclopediaMark[] => library.marks[id] ?? NO_MARKS;
export const markCount = (library: EncyclopediaLibrary): number => Object.values(library.marks).reduce((sum, list) => sum + list.length, 0);

const withMarks = (library: EncyclopediaLibrary, id: string, list: readonly EncyclopediaMark[]): EncyclopediaLibrary => {
  const marks = { ...library.marks };
  if (list.length) marks[id] = Object.freeze(list); else delete marks[id];
  return Object.freeze({ ...library, marks: Object.freeze(marks) });
};

/**
 * Adds a mark to an article, in reading order (`keys` are the article's passage keys). A mark
 * over exactly the words of an earlier one takes its place, keeping the earlier note.
 */
export function addMark(library: EncyclopediaLibrary, id: string, mark: EncyclopediaMark, keys?: readonly string[]): EncyclopediaLibrary {
  const valid = parseMark(mark);
  if (!KEBAB.test(id) || !valid) return library;
  const list = marksOf(library, id);
  const same = list.find((item) => item.passage === valid.passage && item.from === valid.from && item.to === valid.to);
  if (!same && (list.length >= ENCYCLOPEDIA_MARK_LIMIT || markCount(library) >= MARK_TOTAL)) return library;
  const next = same ? { ...valid, note: valid.note || same.note } : valid;
  return withMarks(library, id, order([...list.filter((item) => item !== same), Object.freeze(next)], keys));
}

export function updateMark(library: EncyclopediaLibrary, id: string, markId: string, change: { readonly color?: MarkColor; readonly note?: string }): EncyclopediaLibrary {
  const list = marksOf(library, id);
  const index = list.findIndex((item) => item.id === markId);
  if (index < 0) return library;
  const current = list[index];
  const color = isColor(change.color) ? change.color : current.color;
  const note = typeof change.note === "string" ? change.note.slice(0, ENCYCLOPEDIA_NOTE_LIMIT) : current.note;
  if (color === current.color && note === current.note) return library;
  const next = list.slice();
  next[index] = Object.freeze({ ...current, color, note });
  return withMarks(library, id, next);
}

export function removeMark(library: EncyclopediaLibrary, id: string, markId: string): EncyclopediaLibrary {
  const list = marksOf(library, id);
  return list.some((item) => item.id === markId) ? withMarks(library, id, list.filter((item) => item.id !== markId)) : library;
}

export function setReaderSettings(library: EncyclopediaLibrary, change: Partial<ReaderSettings>): EncyclopediaLibrary {
  const next = parseLibrary(JSON.stringify({ settings: { ...library.settings, ...change } })).settings;
  const same = next.theme === library.settings.theme && next.size === library.settings.size && next.spread === library.settings.spread;
  return same ? library : Object.freeze({ ...library, settings: next });
}

/** A new mark id from a time and a counter; marks made in one millisecond stay distinct. */
export const markId = (time: number, count: number): string => `m${Math.max(0, Math.floor(time)).toString(36)}${Math.max(0, count % 1296).toString(36)}`;

// ---------------------------------------------------------------- storage

/** Reads the library; a browser that refuses storage gives an empty one. */
export function loadLibrary(storage: EncyclopediaStorage | null | undefined): EncyclopediaLibrary {
  try { return parseLibrary(storage ? storage.getItem(ENCYCLOPEDIA_LIBRARY_KEY) : null); }
  catch { return EMPTY_LIBRARY; }
}

/** Saves the library; returns false when the browser refuses storage, which leaves reading unaffected. */
export function saveLibrary(storage: EncyclopediaStorage | null | undefined, library: EncyclopediaLibrary): boolean {
  try {
    if (!storage) return false;
    storage.setItem(ENCYCLOPEDIA_LIBRARY_KEY, serializeLibrary(library));
    return true;
  } catch {
    return false;
  }
}

/**
 * One reader's local view of the shared browser record. Rebase each edit onto the
 * current stored record so a delayed progress change cannot replace another view's marks.
 */
export function createLibrarySession(getStorage: () => EncyclopediaStorage | null) {
  let current = EMPTY_LIBRARY;
  let lastRead: string | null | undefined;
  const refresh = () => {
    try {
      const storage = getStorage();
      if (!storage) return current;
      const text = storage.getItem(ENCYCLOPEDIA_LIBRARY_KEY);
      if (text !== lastRead) {
        current = parseLibrary(text);
        lastRead = text;
      }
    } catch { /* The in-memory record remains readable. */ }
    return current;
  };
  return {
    refresh,
    update(change: (value: EncyclopediaLibrary) => EncyclopediaLibrary): EncyclopediaLibrary {
      const base = refresh();
      current = change(base);
      if (current === base) return current;
      try {
        const storage = getStorage();
        if (storage) {
          const text = serializeLibrary(current);
          storage.setItem(ENCYCLOPEDIA_LIBRARY_KEY, text);
          lastRead = text;
        }
      } catch { /* Keep the local edit when storage is unavailable. */ }
      return current;
    },
  };
}
