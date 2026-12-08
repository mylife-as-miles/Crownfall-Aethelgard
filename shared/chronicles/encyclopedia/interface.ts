// Interface wording for the encyclopedia reader, shared so desktop and Quest say the same
// things. These are controls and headings, not lore. The creator approved the name "The Chronicles
// Library" and the library's wording on 21 November 2026 (docs/chronicles/ENCYCLOPEDIA.md).
import type { EncyclopediaShelf } from "./types";

export const ENCYCLOPEDIA_COPY = Object.freeze({
  title: "The Chronicles Library",
  open: "Open the Chronicles Library",
  openNation: (nation: string) => `Open ${nation} in the Chronicles Library`,
  search: "Search",
  searchPlaceholder: "Search names, places, events…",
  searchEmpty: "No article matches.",
  searchHint: "Type a name, a place, an office or an event.",
  searchLoading: "Reading the full texts…",
  searchUnavailable: "Full text is unavailable. Titles and summaries are searchable.",
  results: (count: number) => (count === 1 ? "1 article" : `${count} articles`),
  contents: "Contents",
  overview: "Overview",
  related: "Related reading",
  backlinks: "Mentioned in",
  sources: "Sources",
  timeline: "When",
  chronology: "Chronology",
  bookmarks: "Bookmarks",
  bookmark: "Bookmark",
  bookmarked: "Bookmarked",
  noBookmarks: "No bookmarks yet. Bookmark an article to keep it here.",
  recent: "Recently read",
  read: "Read",
  back: "Back",
  forward: "Forward",
  close: "Close",
  toAtlas: "Return to the Atlas",
  previous: "Previous",
  next: "Next",
  previousPage: "Previous page",
  nextPage: "Next page",
  links: "Links on this page",
  page: (part: number, parts: number) => `${part + 1} of ${parts}`,
  minutes: (minutes: number) => `${minutes} min read`,
  loading: "Opening the book…",
  failed: "This article could not be loaded. Try again.",
  retry: "Try again",
  categories: (count: number) => (count === 1 ? "1 article" : `${count} articles`),
  space: "Space",
  delete: "Delete",
  clear: "Clear",
  // The library of books
  library: "Library",
  sortBy: "Shelve by",
  show: "Show",
  shelfEmpty: "No book on this shelf matches.",
  undated: "Undated",
  lengthShort: "Under five minutes",
  lengthSitting: "One sitting",
  lengthLong: "A long evening",
  startReading: "Start reading",
  continueReading: "Continue reading",
  readAgain: "Read again",
  turnPages: "Turn the pages",
  readFull: "Read in full",
  putBack: "Put it back",
  notStarted: "Not opened",
  readThrough: "Read through",
  percentRead: (percent: number) => `${percent}% read`,
  marksCount: (count: number) => (count === 1 ? "1 mark" : `${count} marks`),
  shelfMark: (mark: number) => `Shelf mark ${mark}`,
  bookplate: "From the shelves of",
  turnToBegin: "Turn the page to begin",
  theEnd: "The end",
  fullMode: "Full page",
  bookMode: "Book",
  contentsOf: (count: number) => (count === 1 ? "1 part" : `${count} parts`),
  // Marks and the notebook
  notebook: "Notebook",
  noMarks: "No marks in this article yet.",
  notebookEmpty: "Nothing marked yet. Select words in an article, or press a paragraph's number, to mark it here.",
  mark: "Mark",
  marks: "Marks",
  markParagraph: (n: number) => `Mark paragraph ${n}`,
  addNote: "Add a note",
  editNote: "Edit the note",
  notePlaceholder: "Your note…",
  saveNote: "Keep the note",
  removeMark: "Remove the mark",
  detached: "The words this marked are no longer in the article.",
  exportNotebook: "Export the notebook",
  jumpToMark: "Show it on the page",
  color: (name: string) => `Mark in ${name}`,
  colors: Object.freeze({ gold: "gold", rose: "rose", sage: "sage", sky: "sky" }),
  // How the page is set
  settings: "Page",
  themeParchment: "Parchment",
  themeNight: "Night",
  typeSize: "Type",
  spread: "Two pages",
  // A game an article plays on the board (replays.ts). Proposed 21 November 2026, awaiting approval.
  watch: "Watch the Gambit",
  watchHint: (moves: number) => `All ${moves} moves, played on the board`,
  watchInHeadset: "Enter VR and open this article to watch the Gambit.",
  watchUnavailable: "The Gambit plays on the desktop screen, which this build does not include.",
  // The library's entrance (entrance.ts): the hint under the doors. Proposed 21 November 2026, awaiting approval.
  enterAtOnce: "Go straight in",
  // Walking the library's hall (desktop, main game/src/chronicles/library/LibraryWalk.tsx; the Quest native panel keeps
  // its flat shelves). Proposed 21 November 2026, awaiting approval.
  walkList: "List view",
  walkHall: "Walk the library",
  walkMove: "Walk",
  walkLook: "Look",
  walkTake: "Take the book",
  // The hall's key hints, wayfinding and "Show on the shelf" (LibraryWalk.tsx, Encyclopedia.tsx). Proposed 22 November
  // 2026, awaiting approval. The hints are short action words beside each key or button.
  walkHintTilt: "Look up or down",
  walkHintHurry: "Hurry",
  walkHintBook: "Take a book",
  walkHintMenu: "Menu",
  walkHintOut: "Step out",
  walkHintTurn: "Turn the page",
  walkVolume: "A volume of the archive",
  walkVolumes: (count: number) => (count === 1 ? "1 volume" : `${count} volumes`),
  showOnShelf: "Show on the shelf",
  showOnShelfOf: (title: string) => `Show ${title} on the shelf`,
});

export const SHELF_TITLES: Readonly<Record<EncyclopediaShelf, string>> = Object.freeze({
  aethelgard: "Aethelgard",
  korvenia: "Korvenia",
  solforiz: "Solforiz",
  "kwind-09": "Kwind-09",
  shared: "Between the Powers",
  sources: "Sources",
});

export const SHELF_DESCRIPTIONS: Readonly<Record<EncyclopediaShelf, string>> = Object.freeze({
  aethelgard: "The Blood-Throne: its Seven Great Houses, the First-Born and the marches.",
  korvenia: "The Grand Duchy: masks, bells, true names and the schools beneath the eclipse.",
  solforiz: "The Scorched Caliphate: the lost sea, the engines, the navigators and the ration.",
  "kwind-09": "The Kwind Zaibatsu: the Board, the combines, Cloud-side and the Sump.",
  shared: "The old order, the Crownfall, the Scavenger Wars, the Concord and the King's Gambit.",
  sources: "The chronicles, rolls and ledgers the histories are written from, and their biases.",
});

const CATEGORY_TITLES: Readonly<Record<string, string>> = Object.freeze({
  records: "Approved records",
  overview: "Overview",
  geography: "Lands and places",
  society: "Society",
  politics: "Government and law",
  houses: "Houses and lineages",
  arcana: "Arcana and technology",
  economy: "Economy",
  history: "History",
  people: "People",
  warfare: "Warfare",
  gambit: "The King's Gambit",
  faith: "Faith",
  culture: "Culture and language",
  historiography: "Sources and debates",
  diplomacy: "Diplomacy",
});

/** A category's heading; an unknown category shows its own name with a capital. */
export function categoryTitle(category: string): string {
  return CATEGORY_TITLES[category] ?? category.charAt(0).toUpperCase() + category.slice(1).replace(/-/gu, " ");
}

/** A subcategory as a readable phrase. */
export function subcategoryTitle(subcategory: string): string {
  const text = subcategory.replace(/-/gu, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Eras the chronology groups articles into, by the year their first span begins. */
export const ENCYCLOPEDIA_ERAS: readonly { readonly title: string; readonly from: number; readonly to: number }[] = Object.freeze([
  { title: "Before the Crowning", from: -100000, to: -642 },
  { title: "The old order", from: -641, to: -1 },
  { title: "Year 0: the Crownfall", from: 0, to: 0 },
  { title: "Years 1–12: the Scavenger Wars", from: 1, to: 12 },
  { title: "Years 13–19: the Parley Years and the Concord", from: 13, to: 19 },
  { title: "Years 20–33: the Concord and its failing", from: 20, to: 33 },
]);
