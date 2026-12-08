// Browsing state for the encyclopedia, shared by desktop and Quest. Pure and total like the
// scene reducer: an event it cannot apply returns the same state object.
//
// Pages: a shelf's portal, one of its categories, an article (with the section and page in
// view), a search, the chronology, and the bookmarks. Going to a page pushes the page you
// leave onto the back stack; Back pops it, and Back from the first page closes the
// encyclopedia so the Atlas shows again. Section, page and query changes replace the current
// page in place, so Back never steps through pages of one article or letters of one search.
import type { EncyclopediaCatalogue } from "./catalogue";
import type { EncyclopediaShelf } from "./types";

export type EncyclopediaPage =
  | { readonly kind: "portal"; readonly shelf: EncyclopediaShelf }
  | { readonly kind: "category"; readonly shelf: EncyclopediaShelf; readonly category: string }
  /** An article: read in full (the default), or as a book whose leaves turn (`mode: "book"`). */
  | { readonly kind: "article"; readonly id: string; readonly section: number; readonly page: number; readonly mode?: "book" }
  | { readonly kind: "search"; readonly query: string }
  | { readonly kind: "chronology" }
  | { readonly kind: "bookmarks" };

export interface EncyclopediaState {
  readonly open: boolean;
  readonly page: EncyclopediaPage;
  readonly back: readonly EncyclopediaPage[];
  readonly forward: readonly EncyclopediaPage[];
}

export type EncyclopediaEvent =
  | { readonly type: "open"; readonly page?: EncyclopediaPage }
  | { readonly type: "go"; readonly page: EncyclopediaPage }
  | { readonly type: "replace"; readonly page: EncyclopediaPage }
  | { readonly type: "back" }
  | { readonly type: "forward" }
  | { readonly type: "close" };

/** History kept in each direction. */
export const ENCYCLOPEDIA_HISTORY_LIMIT = 50;

const FIRST_PAGE: EncyclopediaPage = Object.freeze({ kind: "portal", shelf: "aethelgard" } as const);

export function createEncyclopediaState(): EncyclopediaState {
  return Object.freeze({ open: false, page: FIRST_PAGE, back: Object.freeze([]), forward: Object.freeze([]) });
}

export function samePage(a: EncyclopediaPage, b: EncyclopediaPage): boolean {
  if (a.kind !== b.kind) return false;
  switch (a.kind) {
    case "portal": return a.shelf === (b as typeof a).shelf;
    case "category": return a.shelf === (b as typeof a).shelf && a.category === (b as typeof a).category;
    case "article": return a.id === (b as typeof a).id;
    case "search": return true;
    default: return true;
  }
}

const identical = (a: EncyclopediaPage, b: EncyclopediaPage) => JSON.stringify(a) === JSON.stringify(b);

/** A page the catalogue can show, normalised; null when it names something hidden or unknown. */
export function validPage(page: EncyclopediaPage | undefined, catalogue: EncyclopediaCatalogue): EncyclopediaPage | null {
  if (!page || typeof page !== "object") return null;
  switch (page.kind) {
    case "portal":
      return catalogue.shelves().indexOf(page.shelf) >= 0 ? Object.freeze({ kind: "portal", shelf: page.shelf }) : null;
    case "category":
      return catalogue.categories(page.shelf).some((group) => group.category === page.category)
        ? Object.freeze({ kind: "category", shelf: page.shelf, category: page.category }) : null;
    case "article": {
      if (typeof page.id !== "string" || !catalogue.visible(page.id)) return null;
      const section = Number.isInteger(page.section) && page.section >= -1 ? page.section : -1;
      const index = Number.isInteger(page.page) && page.page >= 0 ? page.page : 0;
      return Object.freeze(page.mode === "book" ? { kind: "article", id: page.id, section, page: index, mode: "book" as const } : { kind: "article", id: page.id, section, page: index });
    }
    case "search":
      return typeof page.query === "string" ? Object.freeze({ kind: "search", query: page.query.slice(0, 80) }) : null;
    case "chronology": return Object.freeze({ kind: "chronology" });
    case "bookmarks": return Object.freeze({ kind: "bookmarks" });
    default: return null;
  }
}

const trim = (pages: readonly EncyclopediaPage[]) => Object.freeze(pages.slice(Math.max(0, pages.length - ENCYCLOPEDIA_HISTORY_LIMIT)));

/** Whether Back has a page to return to inside the encyclopedia. When false, Back closes it. */
export function canGoBack(state: EncyclopediaState): boolean {
  return state.open && state.back.length > 0;
}

export function reduceEncyclopedia(state: EncyclopediaState, event: EncyclopediaEvent, catalogue: EncyclopediaCatalogue): EncyclopediaState {
  if (!event || typeof event !== "object") return state;
  switch (event.type) {
    case "open": {
      const first = catalogue.shelves()[0];
      const page = validPage(event.page, catalogue) ?? (first ? validPage({ kind: "portal", shelf: first }, catalogue) : null);
      if (!page) return state;
      return Object.freeze({ open: true, page, back: Object.freeze([]), forward: Object.freeze([]) });
    }
    case "go": {
      const page = validPage(event.page, catalogue);
      if (!state.open || !page || identical(page, state.page)) return state;
      // Following a link to the article already open only moves within it.
      if (samePage(page, state.page) && page.kind === "article") return Object.freeze({ ...state, page });
      return Object.freeze({ open: true, page, back: trim([...state.back, state.page]), forward: Object.freeze([]) });
    }
    case "replace": {
      const page = validPage(event.page, catalogue);
      if (!state.open || !page || identical(page, state.page) || page.kind !== state.page.kind) return state;
      if (page.kind === "article" && !samePage(page, state.page)) return state;
      return Object.freeze({ ...state, page });
    }
    case "back": {
      if (!state.open) return state;
      if (state.back.length === 0) return Object.freeze({ ...state, open: false });
      // Pages that have become hidden since are skipped.
      const back = state.back.slice();
      while (back.length) {
        const page = validPage(back.pop(), catalogue);
        if (page) return Object.freeze({ open: true, page, back: Object.freeze(back), forward: Object.freeze([state.page, ...state.forward].slice(0, ENCYCLOPEDIA_HISTORY_LIMIT)) });
      }
      return Object.freeze({ ...state, open: false, back: Object.freeze([]) });
    }
    case "forward": {
      if (!state.open || state.forward.length === 0) return state;
      const [next, ...rest] = state.forward;
      const page = validPage(next, catalogue);
      if (!page) return Object.freeze({ ...state, forward: Object.freeze(rest) });
      return Object.freeze({ open: true, page, back: trim([...state.back, state.page]), forward: Object.freeze(rest) });
    }
    case "close":
      return state.open ? Object.freeze({ ...state, open: false }) : state;
    default:
      return state;
  }
}
