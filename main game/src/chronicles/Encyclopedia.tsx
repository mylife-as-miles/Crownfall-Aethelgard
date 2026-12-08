// The encyclopedia on desktop: a library inside Chronicles. Each shelf is a bookcase of
// cloth-bound books; a book taken down opens to its bookplate and offers two ways in: the full
// page, with numbered paragraphs, marks and notes, or the book itself, whose leaves turn. A
// notebook keeps every mark and note. Every word of the lore comes from the shared catalogue,
// and unapproved articles carry their marker on the cover, the page and in the notebook.
import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CHRONICLE_LABELS } from "../../../shared/chronicles/content";
import {
  BOOK_FILTERS, BOOK_SORTS, bookState, notebookMarkdown, passesFilter, runsOf, sortBooks, type BookFilter, type BookSort,
} from "../../../shared/chronicles/encyclopedia/books";
import { ENCYCLOPEDIA_SHELVES, loadEncyclopediaArticle, shelfNation } from "../../../shared/chronicles/encyclopedia/catalogue";
import {
  categoryTitle, ENCYCLOPEDIA_COPY as COPY, ENCYCLOPEDIA_ERAS, SHELF_DESCRIPTIONS, SHELF_TITLES, subcategoryTitle,
} from "../../../shared/chronicles/encyclopedia/interface";
import { ENCYCLOPEDIA_KEYPAD, typeKey } from "../../../shared/chronicles/encyclopedia/keypad";
import { isBookmarked, marksOf, progressOf, type EncyclopediaMark, type MarkColor } from "../../../shared/chronicles/encyclopedia/library";
import type { EncyclopediaPage } from "../../../shared/chronicles/encyclopedia/navigation";
import { readingPassages, resolveAnchor, trimSelection, type MarkAnchor, type ReadingPassage } from "../../../shared/chronicles/encyclopedia/passages";
import { formatSpan, screenPage, readingMinutes } from "../../../shared/chronicles/encyclopedia/text";
import type { EncyclopediaArticle, EncyclopediaShelf, EncyclopediaSummary } from "../../../shared/chronicles/encyclopedia/types";
import { ENCYCLOPEDIA_REPLAYS, type EncyclopediaReplayId } from "../../../shared/chronicles/encyclopedia/replays";
import { CHRONICLES_CONTENT_POLICY, getCanonMarker } from "../../../shared/chronicles/status";
import type { Direction } from "../settings-types";
import { Bookcase, type BookRun } from "./library/Bookcase";
import { BookInHand, type BookInHandHandle } from "./library/BookInHand";
import { LibraryWalk, type LibraryWalkHandle } from "./library/LibraryWalk";
import { showList, useHallStatus, useWalk, walkWhenReady } from "./library/hall";
import { FlipBook, type FlipBookHandle } from "./library/FlipBook";
import { anchorIn, MarkCard, SelectionBar, type Anchor } from "./library/MarkTools";
import { Passage, textOffset, type MarkPaint } from "./library/Passage";
import type { EncyclopediaController } from "./useEncyclopedia";
import "./Encyclopedia.css";
import "./library/Library.css";

export interface EncyclopediaHandle {
  move(direction: Direction): void;
  edge(last: boolean): void;
  activate(): void;
  /** Back inside the encyclopedia; true when something happened. */
  cancel(): boolean;
  cycle(step: 1 | -1): void;
  focus(): void;
}

interface EncyclopediaProps {
  readonly controller: EncyclopediaController;
  readonly reducedMotion: boolean;
  /**
   * Shown in a headset, drawn onto a panel that a ray or pinch presses (the Quest app's desktop
   * screen). A pinch cannot scroll and there is no keyboard, so the full page turns a screen at
   * a time, search has an on-screen keypad, a paragraph is marked by pressing its number, and
   * type and targets are larger.
   */
  readonly projected?: boolean;
  /** Play the game an article carries (`replay`) on the board, in Showcase; Back returns to the article. */
  readonly onWatch?: (replay: EncyclopediaReplayId, articleId: string) => void;
  /**
   * In a headset with the Quest's immersive library around the visitor: "Show on the shelf" asks the room to show the
   * book (it turns to the book's section and marks it); true when the room took it. Absent, or false, and the reader
   * opens the book's shelf in its own bookcase with the book marked.
   */
  readonly showInRoom?: (articleId: string) => boolean;
}

const POLICY = CHRONICLES_CONTENT_POLICY;
const pageKey = (page: EncyclopediaPage) => (page.kind === "article" ? `article:${page.id}:${page.mode ?? "full"}` : page.kind === "category" ? `category:${page.shelf}:${page.category}`
  : page.kind === "portal" ? `portal:${page.shelf}` : page.kind);
const fullPage = (id: string, section = -1): EncyclopediaPage => ({ kind: "article", id, section, page: 0 });
const bookPage = (id: string, page = 0): EncyclopediaPage => ({ kind: "article", id, section: -1, page, mode: "book" });

/** The shelf a page belongs to, for the shelf list and the breadcrumb. */
function pageShelf(page: EncyclopediaPage, summary: (id: string) => EncyclopediaSummary | undefined): EncyclopediaShelf | null {
  if (page.kind === "portal" || page.kind === "category") return page.shelf;
  if (page.kind === "article") return summary(page.id)?.shelf ?? null;
  return null;
}

function Marker({ item }: { item: EncyclopediaSummary }) {
  const marker = getCanonMarker(item.canonStatus, POLICY);
  return marker ? <span className="enc-marker">{marker}</span> : null;
}

function Label({ item }: { item: EncyclopediaSummary }) {
  const label = CHRONICLE_LABELS[item.label];
  return <span className={`enc-label enc-label--${item.label}`} title={label.meaning}>{label.name}</span>;
}

/** The nearest control in a direction, by where things are drawn: for shelves of books and the book's leaves. */
function nearest(list: readonly HTMLElement[], from: HTMLElement | null, direction: Direction): HTMLElement | null {
  if (!from) return list[0] ?? null;
  const a = from.getBoundingClientRect();
  const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best: HTMLElement | null = null, score = Infinity;
  for (const element of list) {
    if (element === from) continue;
    const b = element.getBoundingClientRect();
    if (!b.width && !b.height) continue;
    const dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay;
    const along = direction === "left" ? -dx : direction === "right" ? dx : direction === "up" ? -dy : dy;
    const across = direction === "left" || direction === "right" ? Math.abs(dy) : Math.abs(dx);
    if (along <= 4) continue;
    const value = along + across * 2.2;
    if (value < score) { score = value; best = element; }
  }
  return best;
}

const download = (name: string, text: string) => {
  const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url; link.download = name; link.rel = "noopener";
  document.body.appendChild(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export default forwardRef<EncyclopediaHandle, EncyclopediaProps>(function Encyclopedia({ controller, reducedMotion, projected = false, onWatch, showInRoom }, ref) {
  const { catalogue, state, library, article: load, send, back } = controller;
  const { page } = state;
  const settings = library.settings;
  const rootRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const bookRef = useRef<FlipBookHandle>(null);
  const handRef = useRef<BookInHandHandle>(null);
  const shelf = pageShelf(page, catalogue.summary) ?? null;
  const [query, setQuery] = useState(page.kind === "search" ? page.query : "");
  const [sort, setSort] = useState<BookSort>("category");
  const [filter, setFilter] = useState<BookFilter>("all");
  // A book in the hands: taken from a bookcase, the reader's own book (BookInHand) opens from its spine; taken from a
  // shelf in the hall (`hall`), it is read where it is, in the hall, its leaves turned (LibraryWalk), with no card.
  const [inHand, setInHand] = useState<{ item: EncyclopediaSummary; spine: HTMLElement; hall?: false } | { item: EncyclopediaSummary; hall: true } | null>(null);
  // The real-time hall, once the entrance has brought the visitor into it (library/LibraryWalk.tsx).
  const walk = useWalk();
  const walkRef = useRef<LibraryWalkHandle>(null);
  const walking = !!walk.hall && !walk.list && page.kind === "portal" && !projected;
  const hallStatus = useHallStatus();
  const walkHere = () => {
    if (walk.hall) { showList(false); return; }
    if (shelf) walkWhenReady((hall) => hall.sectionPose(shelf));
  };
  // "Show on the shelf" (search results and the indexes): in the hall, the visitor goes to the book (LibraryWalk's
  // `find`); in a headset with the Quest's immersive room, the room shows it (`showInRoom`, over the bridge); without
  // either (not built, refused, or the projected reader with no room), the reader's own bookcase opens at the book's
  // shelf with the book found on it.
  const [find, setFind] = useState<{ id: string; at: number } | null>(null);
  const seek = useRef<string | null>(null);
  const showOnShelf = (item: EncyclopediaSummary) => {
    closePen();
    if (projected && showInRoom?.(item.id)) return;
    if (walk.hall && !projected) {
      showList(false);
      setFind({ id: item.id, at: performance.now() });
    } else {
      setFilter("all");
      seek.current = item.id;
    }
    go({ kind: "portal", shelf: item.shelf });
  };
  const [selection, setSelection] = useState<{ articleId: string; anchor: MarkAnchor; at: Anchor } | null>(null);
  const [card, setCard] = useState<{ articleId: string; markId: string; at: Anchor; editing: boolean } | null>(null);
  const [pageSettings, setPageSettings] = useState(false);
  /** An article to open where the reader stopped, rather than at its start. */
  const resume = useRef<string | null>(null);
  /** A mark to bring into view once its article has drawn. */
  const pendingMark = useRef<string | null>(null);
  const cap = <T,>(items: readonly T[], limit: number) => (projected ? items.slice(0, limit) : items);
  const book = page.kind === "article" && page.mode === "book";
  const layout = book ? "book" : page.kind === "portal" || page.kind === "category" || page.kind === "bookmarks" ? "wide" : "reader";

  // The projected full page turns a screen at a time.
  const [sheet, setSheet] = useState({ page: 0, pages: 1 });
  const measureSheet = () => {
    const main = mainRef.current;
    if (!main) return;
    const { page, pages } = screenPage(main.scrollTop, main.scrollHeight, main.clientHeight);
    setSheet((value) => (value.page === page && value.pages === pages ? value : { page, pages }));
  };
  const turnSheet = (direction: 1 | -1) => {
    const main = mainRef.current;
    if (!main) return;
    const { page, step, end } = screenPage(main.scrollTop, main.scrollHeight, main.clientHeight);
    main.scrollTo({ top: Math.max(0, Math.min(end, (page + direction) * step)), behavior: "auto" });
    measureSheet();
  };
  const press = (key: string) => {
    const next = typeKey(query, key);
    setQuery(next);
    send({ type: page.kind === "search" ? "replace" : "go", page: { kind: "search", query: next } });
  };

  const go = (next: EncyclopediaPage) => send({ type: "go", page: next });
  const showButton = (item: EncyclopediaSummary) => <button type="button" className="enc-chip enc-show-shelf" data-show-shelf={item.id}
    aria-label={COPY.showOnShelfOf(item.title)} onClick={() => showOnShelf(item)}>{COPY.showOnShelf}</button>;
  const open = (id: string) => go(book ? bookPage(id) : fullPage(id));
  const closePen = () => { setSelection(null); setCard(null); };

  // ------------------------------------------------------------------ the open article
  const ready = page.kind === "article" && load.status === "ready" && load.article.id === page.id ? load.article : null;
  const passages = useMemo(() => (ready ? readingPassages(ready) : []), [ready]);
  const articleMarks = page.kind === "article" ? marksOf(library, page.id) : [];
  const { paints, placed } = useMemo(() => {
    const paints = new Map<string, MarkPaint[]>();
    const placed = new Map<string, MarkAnchor>();
    if (!ready) return { paints, placed };
    for (const mark of articleMarks) {
      // A mark whose words are gone from the article is detached: listed, never drawn.
      const anchor = resolveAnchor(passages, mark);
      if (!anchor) continue;
      placed.set(mark.id, anchor);
      const list = paints.get(anchor.passage) ?? [];
      list.push({ id: mark.id, from: anchor.from, to: anchor.to, color: mark.color, note: mark.note.length > 0 });
      paints.set(anchor.passage, list);
    }
    return { paints, placed };
  }, [ready, passages, articleMarks]);

  // A new page starts at its top, at the section a link named, or where the reader stopped.
  const key = pageKey(page);
  useLayoutEffect(() => {
    const main = mainRef.current;
    closePen();
    setPageSettings(false);
    if (!main || book) return;
    if (page.kind === "article" && ready) {
      if (page.section >= 0) {
        const target = main.querySelector<HTMLElement>(`[data-p="s${page.section}"]`);
        if (target) { main.scrollTo({ top: target.offsetTop - 12, behavior: reducedMotion ? "auto" : "smooth" }); return; }
      }
      const markId = pendingMark.current;
      if (markId) {
        pendingMark.current = null;
        const target = main.querySelector<HTMLElement>(`.pg-mark[data-m="${markId}"]`);
        if (target) { target.scrollIntoView({ block: "center" }); target.classList.add("is-found"); return; }
      }
      if (resume.current === page.id) {
        resume.current = null;
        const share = progressOf(library, page.id);
        if (share > 0.02 && share < 0.97) { main.scrollTo({ top: share * (main.scrollHeight - main.clientHeight) }); return; }
      }
    }
    main.scrollTo({ top: 0 });
  }, [key, page.kind === "article" ? page.section : -2, ready?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (page.kind === "search") setQuery(page.query); }, [page]);
  // A book sought on its shelf in the reader's own bookcase: brought into view, focused and lit (Library.css).
  useEffect(() => {
    const id = seek.current;
    if (!id || page.kind !== "portal") return;
    seek.current = null;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const spine = mainRef.current?.querySelector<HTMLElement>(`.bk[data-book="${CSS.escape(id)}"]`);
        if (!spine) return;
        spine.scrollIntoView({ block: "center", inline: "center", behavior: "auto" });
        spine.focus({ preventScroll: true });
        spine.classList.remove("is-sought"); void spine.offsetWidth; spine.classList.add("is-sought");
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (projected && !book) measureSheet(); });
  useEffect(() => { if (page.kind === "search" && !projected) searchRef.current?.focus({ preventScroll: true }); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reading progress on the full page follows the scroll.
  const onScroll = () => {
    if (projected) measureSheet();
    const main = mainRef.current;
    if (!main || !ready || book) return;
    const room = main.scrollHeight - main.clientHeight;
    if (room > 40) controller.setProgress(ready.id, main.scrollTop / room);
    // The pen stays by its words; once they have scrolled well away, it is put down.
    if ((selection || card) && Math.abs(main.scrollTop - penScroll.current) > 48) closePen();
  };
  const penScroll = useRef(0);
  useEffect(() => { if (selection || card) penScroll.current = mainRef.current?.scrollTop ?? 0; }, [selection, card]);

  // ------------------------------------------------------------------ marks
  const passageOf = (key: string) => passages.find((item) => item.key === key);
  const markById = (articleId: string, id: string) => marksOf(library, articleId).find((item) => item.id === id);

  const readSelection = () => {
    const chosen = window.getSelection();
    if (!ready || !chosen || chosen.isCollapsed || !chosen.rangeCount || !mainRef.current) { setSelection(null); return; }
    const range = chosen.getRangeAt(0);
    if (!mainRef.current.contains(range.commonAncestorContainer)) { setSelection(null); return; }
    const start = textOffset(range.startContainer, range.startOffset);
    const end = textOffset(range.endContainer, range.endOffset);
    if (!start) { setSelection(null); return; }
    const passage = passageOf(start.key);
    if (!passage) { setSelection(null); return; }
    // A selection that runs past its paragraph marks to the paragraph's end.
    const anchor = trimSelection(passage, start.at, end && end.key === start.key ? end.at : passage.text.length);
    if (!anchor) { setSelection(null); return; }
    setCard(null);
    setSelection({ articleId: ready.id, anchor, at: anchorIn(rootRef.current!, range.getBoundingClientRect()) });
  };

  const makeMark = (color: MarkColor, note: boolean) => {
    if (!selection || !ready) return;
    const mark = controller.addMark(ready, selection.anchor, color);
    window.getSelection()?.removeAllRanges();
    setSelection(null);
    if (mark && note) setCard({ articleId: ready.id, markId: mark.id, at: selection.at, editing: true });
  };

  /** Links, marks and paragraph numbers in the text. True when the click was one of them. */
  const onTextClick = (event: React.MouseEvent): boolean => {
    const target = event.target as HTMLElement;
    const link = target.closest<HTMLElement>("[data-link]");
    if (link) { event.preventDefault(); closePen(); open(link.dataset.link!); return true; }
    const number = target.closest<HTMLElement>("[data-pnum]");
    if (number && ready) {
      const passage = passageOf(number.dataset.pnum!);
      if (!passage) return true;
      const whole = paints.get(passage.key)?.find((paint) => paint.from === 0 && paint.to >= passage.text.trimEnd().length - 1);
      const at = anchorIn(rootRef.current!, number.getBoundingClientRect());
      if (whole) { setSelection(null); setCard({ articleId: ready.id, markId: whole.id, at, editing: false }); return true; }
      const anchor = trimSelection(passage, 0, passage.text.length);
      const mark = anchor ? controller.addMark(ready, anchor, "gold") : null;
      if (mark) { setSelection(null); setCard({ articleId: ready.id, markId: mark.id, at, editing: false }); }
      return true;
    }
    const marked = target.closest<HTMLElement>("[data-m]");
    if (marked && ready && !window.getSelection()?.toString()) {
      setSelection(null);
      setCard({ articleId: ready.id, markId: marked.dataset.m!, at: anchorIn(rootRef.current!, marked.getBoundingClientRect()), editing: false });
      return true;
    }
    return false;
  };

  // ------------------------------------------------------------------ taking a book down
  const takeDown = (item: EncyclopediaSummary, spine: HTMLElement) => { closePen(); setInHand({ item, spine }); };
  /** A book taken down in the hall: it stays in the hands, in the hall, and is read there (LibraryWalk turns its leaves). */
  const takeFromHall = (item: EncyclopediaSummary) => { closePen(); setInHand({ item, hall: true }); };
  const readInHall = !!inHand?.hall;
  const loadForHall = useCallback((id: string) => loadEncyclopediaArticle(id, POLICY, controller.access), [controller.access]);
  useEffect(() => { if (!inHand) rootRef.current?.querySelector(".lib-walk-spine")?.remove(); }, [inHand]);
  const readBook = (item: EncyclopediaSummary, mode: "full" | "book", fromStart: boolean) => {
    setInHand(null);
    if (fromStart) controller.setProgress(item.id, 0); else resume.current = item.id;
    go(mode === "book" ? bookPage(item.id) : fullPage(item.id));
  };
  const switchMode = () => {
    if (page.kind !== "article") return;
    resume.current = page.id;
    send({ type: "replace", page: book ? fullPage(page.id) : bookPage(page.id) });
  };

  // ------------------------------------------------------------------ gamepad and keyboard
  const focusables = (zone: Element | null) => (zone ? [...zone.querySelectorAll<HTMLElement>("button:not([disabled]), input, textarea, [data-enc-focus]")]
    .filter((element) => element.offsetParent !== null || element.getClientRects().length > 0) : []);
  const zoneOf = (element: Element | null): HTMLElement | null => (element && navRef.current?.contains(element) ? navRef.current : mainRef.current);
  const activeIn = (zone: Element | null) => (document.activeElement instanceof HTMLElement && zone?.contains(document.activeElement) ? document.activeElement : null);
  useImperativeHandle(ref, () => ({
    move(direction) {
      // A book read in the hall's hands: left and right turn its leaves.
      if (readInHall) { if (direction === "left" || direction === "right") walkRef.current?.turn(direction === "left" ? -1 : 1); return; }
      // In the hall the walk takes its keys and sticks itself; with its Menu shown, the arrows move through the bar and shelves.
      if (walking && !inHand) {
        if (!walkRef.current?.menuShown()) return;
        const list = [...focusables(navRef.current), ...focusables(rootRef.current?.querySelector(".enc-bar") ?? null)];
        const active = activeIn(rootRef.current);
        (nearest(list, active && list.includes(active) ? active : null, direction) ?? list[0])?.focus();
        return;
      }
      if (inHand) {
        const list = handRef.current?.focusables() ?? [];
        const active = activeIn(rootRef.current);
        (nearest(list, active && list.includes(active) ? active : null, direction) ?? list[0])?.focus();
        return;
      }
      const popup = rootRef.current?.querySelector(".pen-card, .pen-bar, .pg-settings");
      if (popup) {
        const list = focusables(popup);
        const active = activeIn(popup);
        (nearest(list, active, direction) ?? list[0])?.focus();
        return;
      }
      if (book && (direction === "left" || direction === "right")) { bookRef.current?.turn(direction === "left" ? -1 : 1); return; }
      const active = activeIn(rootRef.current);
      if (layout !== "reader" || book) {
        // Shelves of books and the book's leaves: by where things are drawn.
        const list = [...focusables(navRef.current), ...focusables(mainRef.current), ...(book ? [] : focusables(rootRef.current?.querySelector(".enc-bar") ?? null))];
        const target = nearest(list, active, direction) ?? (active ? null : list.find((element) => mainRef.current?.contains(element)) ?? list[0]);
        target?.focus();
        target?.scrollIntoView({ block: "nearest" });
        return;
      }
      if (direction === "left" || direction === "right") {
        const zone = direction === "left" ? navRef.current : mainRef.current;
        const list = focusables(zone);
        const current = list.find((item) => item.classList.contains("is-current")) ?? list[0];
        current?.focus();
        current?.scrollIntoView({ block: "nearest" });
        return;
      }
      const zone = zoneOf(active) ?? mainRef.current;
      const list = focusables(zone);
      const index = active ? list.indexOf(active) : -1;
      const target = list[Math.max(0, Math.min(list.length - 1, direction === "down" ? index + 1 : index - 1))];
      if (zone === mainRef.current && mainRef.current) {
        // Long text between links scrolls a page at a time before focus jumps past it.
        const main = mainRef.current, view = main.getBoundingClientRect();
        const rect = target?.getBoundingClientRect();
        const far = !rect || (direction === "down" ? rect.top > view.bottom : rect.bottom < view.top);
        if (far || target === active) { main.scrollBy({ top: (direction === "down" ? 1 : -1) * view.height * 0.7, behavior: reducedMotion ? "auto" : "smooth" }); return; }
      }
      target?.focus();
      target?.scrollIntoView({ block: "nearest" });
    },
    edge(last) {
      if (book) { for (let i = 0; i < 400 && bookRef.current?.turn(last ? 1 : -1); i++) { /* to the first or last leaf */ } return; }
      const main = mainRef.current;
      main?.scrollTo({ top: last ? main.scrollHeight : 0 });
    },
    activate() {
      if (readInHall) { walkRef.current?.turn(1); return; }
      if (walking && !inHand && !(document.activeElement instanceof HTMLElement && rootRef.current?.querySelector(".enc-bar, .enc-nav")?.contains(document.activeElement))) {
        walkRef.current?.take();
        return;
      }
      const active = document.activeElement;
      if (active instanceof HTMLElement && rootRef.current?.contains(active)) active.click();
      else if (inHand) handRef.current?.focusFirst();
      else focusables(mainRef.current)[0]?.focus();
    },
    cancel() {
      // The book read in the hall goes back to its shelf (LibraryWalk puts it back when it is no longer held).
      if (readInHall) { setInHand(null); return true; }
      if (inHand) { handRef.current?.close(); return true; }
      if (selection || card || pageSettings) { closePen(); setPageSettings(false); return true; }
      if (walking && walkRef.current?.hideMenu()) return true;
      return back();
    },
    cycle(step) {
      if (book) { bookRef.current?.turn(step); return; }
      if (readInHall) { walkRef.current?.turn(step); return; }
      // E takes the book under the reticle; with a book in the hands, Q and E leave the shelf as it is.
      if (inHand) return;
      if (walking && step > 0 && walkRef.current?.take()) return;
      const shelves = catalogue.shelves();
      const index = shelf ? shelves.indexOf(shelf) : -1;
      const next = shelves[((index + step) % shelves.length + shelves.length) % shelves.length];
      if (next) go({ kind: "portal", shelf: next });
    },
    focus() {
      if (readInHall) return;
      if (inHand) { handRef.current?.focusFirst(); return; }
      (focusables(mainRef.current)[0] ?? focusables(navRef.current)[0])?.focus({ preventScroll: true });
    },
  }));

  // ------------------------------------------------------------------ the bookcase
  const visibleBooks = (items: readonly EncyclopediaSummary[]) => items.filter((item) => passesFilter(bookState(library, item.id), filter));
  const shelfTools = () => <div className="lib-tools" role="group">
    <span className="lib-tools-label">{COPY.sortBy}</span>
    {BOOK_SORTS.map((option) => <button key={option.key} type="button" className={`enc-chip${sort === option.key ? " is-on" : ""}`} aria-pressed={sort === option.key} onClick={() => setSort(option.key)}>{option.label}</button>)}
    <span className="lib-tools-label">{COPY.show}</span>
    {BOOK_FILTERS.map((option) => <button key={option.key} type="button" className={`enc-chip${filter === option.key ? " is-on" : ""}`} aria-pressed={filter === option.key} onClick={() => setFilter(option.key)}>{option.label}</button>)}
    {!projected && ((walk.hall && walk.list) || (!walk.hall && hallStatus !== "failed")) && <button type="button" className="enc-chip lib-walk-back"
      aria-busy={!walk.hall && hallStatus === "preparing" ? true : undefined} onClick={walkHere}>{COPY.walkHall}</button>}
  </div>;

  const portal = (target: EncyclopediaShelf) => {
    const runs = runsOf(sortBooks(visibleBooks(catalogue.shelf(target)), sort), sort);
    return <>
      <header className="enc-page-head lib-head">
        <p className="enc-kicker">{COPY.library}</p>
        <h2 className="enc-page-title">{SHELF_TITLES[target]}</h2>
        <p className="enc-page-lede">{SHELF_DESCRIPTIONS[target]}</p>
      </header>
      {shelfTools()}
      <Bookcase runs={runs} library={library} openId={inHand?.item.id ?? null} onOpen={takeDown} reducedMotion={reducedMotion}
        onLabel={sort === "category" ? (category) => go({ kind: "category", shelf: target, category }) : undefined} />
    </>;
  };

  const category = (target: EncyclopediaShelf, name: string) => {
    const group = catalogue.categories(target).find((item) => item.category === name);
    const books = sortBooks(visibleBooks(group?.articles ?? []), sort);
    // By subject, a category's books stand in runs by subcategory.
    const runs: BookRun[] = sort === "category"
      ? runsOf(books, sort).flatMap((run) => {
        const subs = new Map<string, EncyclopediaSummary[]>();
        for (const item of run.books) subs.set(item.subcategory, [...(subs.get(item.subcategory) ?? []), item]);
        return [...subs].map(([sub, items]) => ({ group: { key: sub, label: subcategoryTitle(sub) }, books: items }));
      })
      : runsOf(books, sort);
    return <>
      <header className="enc-page-head lib-head">
        <p className="enc-kicker">{SHELF_TITLES[target]}</p>
        <h2 className="enc-page-title">{categoryTitle(name)}</h2>
        <p className="enc-page-lede">{COPY.categories(group?.articles.length ?? 0)}</p>
      </header>
      {shelfTools()}
      <Bookcase runs={runs} library={library} openId={inHand?.item.id ?? null} onOpen={takeDown} reducedMotion={reducedMotion} />
    </>;
  };

  // ------------------------------------------------------------------ the full page
  const pageSettingsPanel = () => pageSettings && <div className="pg-settings" role="group" aria-label={COPY.settings}>
    <div className="pg-settings-row">{(["parchment", "night"] as const).map((theme) => <button key={theme} type="button" className={`enc-chip${settings.theme === theme ? " is-on" : ""}`} aria-pressed={settings.theme === theme}
      onClick={() => controller.setSettings({ theme })}>{theme === "parchment" ? COPY.themeParchment : COPY.themeNight}</button>)}</div>
    <div className="pg-settings-row"><span>{COPY.typeSize}</span>{([0, 1, 2] as const).map((size) => <button key={size} type="button" className={`enc-chip pg-size-${size}${settings.size === size ? " is-on" : ""}`} aria-pressed={settings.size === size}
      onClick={() => controller.setSettings({ size })}>A</button>)}</div>
    {book && <div className="pg-settings-row"><button type="button" className={`enc-chip${settings.spread ? " is-on" : ""}`} aria-pressed={settings.spread} onClick={() => controller.setSettings({ spread: !settings.spread })}>{COPY.spread}</button></div>}
  </div>;

  /** The article's game, played on the board (replays.ts), where it has one and the host can show it. */
  const watchFor = (id: string) => {
    const replay = catalogue.summary(id)?.replay;
    return replay && onWatch ? () => onWatch(replay, id) : undefined;
  };
  const articleTools = (id: string) => {
    const marked = isBookmarked(library, id);
    const watch = watchFor(id), replay = catalogue.summary(id)?.replay;
    return <div className="pg-tools">
      {watch && replay && <button type="button" className="enc-chip pg-watch" data-replay={replay} title={COPY.watchHint(ENCYCLOPEDIA_REPLAYS[replay].moves)} onClick={watch}>
        <span aria-hidden="true">▶</span>{COPY.watch}</button>}
      <button type="button" className="enc-chip pg-mode" onClick={switchMode}>{book ? COPY.fullMode : COPY.bookMode}</button>
      <button type="button" className={`enc-chip enc-bookmark${marked ? " is-on" : ""}`} aria-pressed={marked} onClick={() => controller.toggleBookmark(id)}>
        {marked ? `★ ${COPY.bookmarked}` : `☆ ${COPY.bookmark}`}
      </button>
      <button type="button" className={`enc-chip${pageSettings ? " is-on" : ""}`} aria-expanded={pageSettings} onClick={() => setPageSettings((value) => !value)}>{COPY.settings}</button>
      {pageSettingsPanel()}
    </div>;
  };

  const facts = (summary: EncyclopediaSummary) => <div className="enc-article-meta">
    <Marker item={summary} /><Label item={summary} />
    {summary.timeline.length > 0 && <span className="enc-meta-item">{formatSpan({
      from: Math.min(...summary.timeline.map((span) => span.from)),
      to: Math.max(...summary.timeline.map((span) => span.to ?? span.from)),
    })}</span>}
    <span className="enc-meta-item">{COPY.minutes(readingMinutes(summary.words))}</span>
  </div>;

  const visible = useCallback((id: string) => catalogue.visible(id), [catalogue]);
  const titleOf = useCallback((id: string) => catalogue.summary(id)?.title, [catalogue]);

  const articlePage = (id: string) => {
    const summary = catalogue.summary(id);
    if (!summary) return null;
    if (load.status === "failed" && load.id === id) return <div className="enc-status" role="alert">{COPY.failed} <button type="button" className="enc-chip" onClick={controller.retry}>{COPY.retry}</button></div>;
    let firstText = true, afterHeading = true;
    return <article className="pg-sheet" aria-labelledby="enc-article-title" data-article={id}
      onMouseUp={() => window.setTimeout(readSelection, 0)} onKeyUp={(event) => { if (event.shiftKey) readSelection(); }}>
      <header className="pg-head">
        <p className="enc-kicker">{SHELF_TITLES[summary.shelf]} · {categoryTitle(summary.category)}</p>
        <h2 id="enc-article-title" className="pg-title">{summary.title}</h2>
        {facts(summary)}
        {articleTools(id)}
      </header>
      {!ready ? <p className="enc-status" aria-busy="true">{COPY.loading}</p> : <>
        <div className="pg-body">
          {passages.map((passage) => {
            const flush = afterHeading;
            const initial = firstText && passage.kind === "p";
            if (passage.kind !== "heading") { if (passage.kind === "p") firstText = false; afterHeading = false; } else afterHeading = true;
            return <Passage key={passage.key} passage={passage} marks={paints.get(passage.key)} visible={visible} titleOf={titleOf} flush={flush} initial={initial}
              gutter={(item: ReadingPassage) => (item.n === null ? null : <button type="button" className="pg-num" data-pnum={item.key}
                aria-label={COPY.markParagraph(item.n)} title={COPY.markParagraph(item.n)}>{item.n}</button>)} />;
          })}
        </div>
        <footer className="enc-article-foot">{connections(id)}</footer>
      </>}
    </article>;
  };

  // Related reading, sources and backlinks: in the margin when there is room, under the article when not.
  const connections = (id: string) => {
    const list = (title: string, items: readonly EncyclopediaSummary[]) => items.length > 0 && <section className="enc-aside-block">
      <h3>{title}</h3>
      <ul>{cap(items, 6).map((item) => <li key={item.id}><button type="button" className="enc-aside-link" onClick={() => open(item.id)}>{item.title}</button></li>)}</ul>
    </section>;
    return <>
      {list(COPY.related, catalogue.related(id))}
      {list(COPY.sources, catalogue.sources(id))}
      {list(COPY.backlinks, catalogue.backlinks(id))}
    </>;
  };

  const showMark = (mark: EncyclopediaMark) => {
    const element = mainRef.current?.querySelector<HTMLElement>(`.pg-mark[data-m="${mark.id}"]`);
    if (!element) return;
    element.scrollIntoView({ block: "center", behavior: reducedMotion ? "auto" : "smooth" });
    element.classList.remove("is-found"); void element.offsetWidth; element.classList.add("is-found");
  };

  const articleAside = (id: string) => {
    const summary = catalogue.summary(id);
    if (!summary) return null;
    return <>
      {summary.headings.length > 0 && <nav className="enc-aside-block enc-toc" aria-label={COPY.contents}>
        <h3>{COPY.contents}</h3>
        <ol>{summary.headings.map((heading, index) => <li key={index}>
          <button type="button" className={`enc-aside-link${page.kind === "article" && page.section === index ? " is-current" : ""}`}
            onClick={() => send({ type: "replace", page: { kind: "article", id, section: index, page: 0 } }) || mainRef.current?.querySelector<HTMLElement>(`[data-p="s${index}"]`)?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" })}>{heading}</button>
        </li>)}</ol>
      </nav>}
      {summary.timeline.length > 0 && <section className="enc-aside-block">
        <h3>{COPY.timeline}</h3>
        <ul className="enc-spans">{summary.timeline.map((span, index) => <li key={index}><span>{formatSpan(span)}</span>{span.note && <small>{span.note}</small>}</li>)}</ul>
      </section>}
      {articleMarks.length > 0 && <section className="enc-aside-block">
        <h3>{COPY.marks}</h3>
        <ul className="pg-margin">{articleMarks.map((mark) => <li key={mark.id} data-c={mark.color}>
          <button type="button" className="pg-margin-quote" disabled={!placed.has(mark.id)} onClick={() => showMark(mark)}>{mark.quote.length > 140 ? `${mark.quote.slice(0, 140)}…` : mark.quote}</button>
          {mark.note && <p className="pg-margin-note">{mark.note}</p>}
          {!placed.has(mark.id) && <p className="pg-margin-note">{COPY.detached}</p>}
        </li>)}</ul>
      </section>}
      {connections(id)}
    </>;
  };

  // ------------------------------------------------------------------ the book
  const bookView = (id: string) => {
    const summary = catalogue.summary(id);
    if (!summary) return null;
    if (load.status === "failed" && load.id === id) return <div className="enc-status" role="alert">{COPY.failed} <button type="button" className="enc-chip" onClick={controller.retry}>{COPY.retry}</button></div>;
    return <div className="bk-room" onMouseUp={() => window.setTimeout(readSelection, 0)}>
      <header className="bk-top">
        <div className="bk-top-title"><p className="enc-kicker">{SHELF_TITLES[summary.shelf]} · {categoryTitle(summary.category)}</p>
          <h2 id="enc-article-title" className="bk-title">{summary.title}</h2>{facts(summary)}</div>
        {articleTools(id)}
      </header>
      {!ready ? <p className="enc-status" aria-busy="true">{COPY.loading}</p>
        : <FlipBook ref={bookRef} article={ready} passages={passages} marks={paints} settings={settings} projected={projected} reducedMotion={reducedMotion}
          page={resume.current === id ? null : page.kind === "article" ? page.page : 0} resume={progressOf(library, id)}
          related={catalogue.related(id)} visible={visible} titleOf={titleOf}
          onPage={(leaf, share) => {
            if (resume.current === id) resume.current = null;
            controller.setProgress(id, share);
            send({ type: "replace", page: bookPage(id, leaf) });
          }}
          onOpenLink={(target) => go(bookPage(target))} onFull={switchMode} onTextClick={onTextClick} />}
    </div>;
  };

  // ------------------------------------------------------------------ search, chronology, notebook
  const entryButton = (item: EncyclopediaSummary, detail?: ReactNode) => <div key={item.id} className="enc-entry-row">
    <button type="button" className="enc-entry" onClick={() => open(item.id)}>
      <span className="enc-entry-title">{item.title}</span>
      <span className="enc-entry-meta"><Label item={item} /><Marker item={item} />{library.read[item.id] !== undefined && <span className="enc-read">{COPY.read}</span>}</span>
      {detail !== undefined ? detail : <span className="enc-entry-summary">{item.summary}</span>}
    </button>
    {showButton(item)}
  </div>;

  const results = useMemo(() => (page.kind === "search" && query.trim() ? controller.search.search(query, { limit: 60, accept: catalogue.visible }) : []), [page.kind, query, controller.search, catalogue]);
  const searchPage = () => <>
    <header className="enc-page-head">
      <p className="enc-kicker">{COPY.title}</p>
      <h2 className="enc-page-title">{COPY.search}</h2>
      <p className="enc-page-lede" role="status">{query.trim() ? COPY.results(results.length) : COPY.searchHint}{!controller.fullText && query.trim() ? ` ${(controller.fullTextFailed ? COPY.searchUnavailable : COPY.searchLoading)}` : ""}</p>
    </header>
    {projected && <div className="enc-keypad" role="group" aria-label={COPY.search}>
      <output className="enc-keypad-query" aria-live="polite">{query || " "}<span aria-hidden="true">_</span></output>
      {ENCYCLOPEDIA_KEYPAD.map((item) => <button key={item} type="button" className={`enc-key enc-key--${item.length > 1 ? "wide" : "letter"}`} data-key={item} onClick={() => press(item)}>
        {item === "space" ? COPY.space : item === "delete" ? COPY.delete : item === "clear" ? COPY.clear : item.toUpperCase()}
      </button>)}
    </div>}
    {query.trim() && results.length === 0 && controller.fullText && <p className="enc-status">{COPY.searchEmpty}</p>}
    <div className="enc-entries">{results.map((hit) => { const item = catalogue.summary(hit.id); return item ? entryButton(item, <span className="enc-entry-summary">{hit.excerpt}</span>) : null; })}</div>
  </>;

  const chronology = () => {
    const dated = catalogue.articles.filter((item) => item.timeline.length > 0)
      .map((item) => ({ item, from: Math.min(...item.timeline.map((span) => span.from)) }))
      .sort((a, b) => a.from - b.from || a.item.title.localeCompare(b.item.title));
    return <>
      <header className="enc-page-head">
        <p className="enc-kicker">{COPY.title}</p>
        <h2 className="enc-page-title">{COPY.chronology}</h2>
      </header>
      {ENCYCLOPEDIA_ERAS.map((era) => {
        const items = dated.filter((entry) => entry.from >= era.from && entry.from <= era.to);
        return items.length > 0 && <section key={era.title} className="enc-group">
          <h3 className="enc-group-title">{era.title}</h3>
          <ol className="enc-chronology">{items.map(({ item }) => <li key={item.id}>
            <span className="enc-chronology-year">{formatSpan(item.timeline[0])}</span>
            <button type="button" className="enc-aside-link" onClick={() => open(item.id)}>{item.title}</button>
            {showButton(item)}
          </li>)}</ol>
        </section>;
      })}
    </>;
  };

  // The notebook needs the marked articles' text for ¶ numbers; it loads them as it opens.
  const markedIds = useMemo(() => Object.keys(library.marks).filter((id) => catalogue.visible(id)), [library.marks, catalogue]);
  const visibleBookmarks = useMemo(() => library.bookmarks.flatMap((id) => {
    const item = catalogue.summary(id);
    return item ? [item] : [];
  }), [library.bookmarks, catalogue]);
  const visibleMarkCount = markedIds.reduce((sum, id) => sum + marksOf(library, id).length, 0);
  const [notebookTexts, setNotebookTexts] = useState<ReadonlyMap<string, EncyclopediaArticle>>(new Map());
  useEffect(() => {
    if (page.kind !== "bookmarks") return;
    const missing = markedIds.filter((id) => !notebookTexts.has(id));
    if (!missing.length) return;
    let live = true;
    Promise.all(missing.map((id) => loadEncyclopediaArticle(id, POLICY, controller.access).catch(() => undefined))).then((loaded) => {
      if (!live) return;
      setNotebookTexts((value) => { const next = new Map(value); for (const item of loaded) if (item) next.set(item.id, item); return next; });
    });
    return () => { live = false; };
  }, [page.kind, markedIds]); // eslint-disable-line react-hooks/exhaustive-deps

  const notebookPage = () => {
    const recent = library.recent.map((id) => catalogue.summary(id)).filter((item): item is EncyclopediaSummary => !!item);
    const entries = markedIds.map((id) => {
      const text = notebookTexts.get(id);
      return { summary: catalogue.summary(id)!, marks: marksOf(library, id), passages: text ? readingPassages(text) : null };
    }).filter((entry) => entry.summary && entry.marks.length);
    return <>
      <header className="enc-page-head lib-head">
        <p className="enc-kicker">{COPY.library}</p>
        <h2 className="enc-page-title">{COPY.notebook}</h2>
        <p className="enc-page-lede">{[COPY.marksCount(visibleMarkCount), `${visibleBookmarks.length} ${COPY.bookmarked.toLowerCase()}`].join(" · ")}</p>
        {!projected && entries.length > 0 && <button type="button" className="enc-chip" onClick={() => download("crownfall-notebook.md", notebookMarkdown(entries, POLICY))}>{COPY.exportNotebook}</button>}
      </header>
      {visibleBookmarks.length > 0 && <section className="enc-group"><h3 className="enc-group-title">{COPY.bookmarks}</h3>
        <Bookcase runs={[{ group: { key: "bookmarks", label: COPY.bookmarks }, books: visibleBookmarks }]} library={library} openId={inHand?.item.id ?? null} onOpen={takeDown} reducedMotion={reducedMotion} />
      </section>}
      <section className="enc-group"><h3 className="enc-group-title">{COPY.marks}</h3>
        {entries.length === 0 ? <p className="enc-status">{COPY.notebookEmpty}</p> : entries.map(({ summary, marks, passages: list }) => <article key={summary.id} className="nb-entry">
          <h4><button type="button" className="enc-aside-link" onClick={() => open(summary.id)}>{summary.title}</button></h4>
          <p className="nb-meta">{SHELF_TITLES[summary.shelf]} · {categoryTitle(summary.category)} <Marker item={summary} /></p>
          <ul>{marks.map((mark) => {
            const where = list ? resolveAnchor(list, mark) : null;
            const passage = where && list ? list.find((item) => item.key === where.passage) : null;
            return <li key={mark.id} className="nb-mark" data-c={mark.color}>
              <blockquote>{mark.quote}</blockquote>
              {mark.note && <p className="nb-note">{mark.note}</p>}
              <p className="nb-foot">{passage?.n ? `¶${passage.n}` : list && !where ? COPY.detached : ""}
                {(!list || where) && <button type="button" className="enc-chip" onClick={() => { pendingMark.current = mark.id; go(fullPage(summary.id)); }}>{COPY.jumpToMark}</button>}
                <button type="button" className="enc-chip" onClick={() => controller.removeMark(summary.id, mark.id)}>{COPY.removeMark}</button></p>
            </li>;
          })}</ul>
        </article>)}
      </section>
      {recent.length > 0 && <section className="enc-group"><h3 className="enc-group-title">{COPY.recent}</h3>
        <div className="enc-entries">{recent.map((item) => entryButton(item))}</div></section>}
    </>;
  };

  // ------------------------------------------------------------------ frame
  const crumb = (() => {
    const parts: { label: string; page?: EncyclopediaPage }[] = [{ label: COPY.title, page: shelf ? { kind: "portal", shelf } : undefined }];
    if (shelf) parts.push({ label: SHELF_TITLES[shelf], page: { kind: "portal", shelf } });
    if (page.kind === "category") parts.push({ label: categoryTitle(page.category) });
    if (page.kind === "article") {
      const summary = catalogue.summary(page.id);
      if (summary && shelf) parts.push({ label: categoryTitle(summary.category), page: { kind: "category", shelf, category: summary.category } }, { label: summary.title });
    }
    if (page.kind === "search") parts.push({ label: COPY.search });
    if (page.kind === "chronology") parts.push({ label: COPY.chronology });
    if (page.kind === "bookmarks") parts.push({ label: COPY.notebook });
    return parts;
  })();
  const nation = shelf ? shelfNation(shelf) : undefined;
  const cardMark = card ? markById(card.articleId, card.markId) : undefined;
  const notebookCount = visibleBookmarks.length + visibleMarkCount;

  return <div ref={rootRef} className={`enc-room${reducedMotion ? " enc-room--still" : ""}${projected ? " enc-room--projected" : ""}`}
    data-page={page.kind} data-layout={layout} data-shelf={shelf ?? ""} data-nation={nation ?? ""} data-theme={settings.theme} data-size={settings.size}
    data-holding={inHand ? "" : undefined} data-walk={walking ? "" : undefined} role="region" aria-label={COPY.title}>
    {walk.hall && !projected && <LibraryWalk ref={walkRef} hall={walk.hall} active={walking && (!inHand || readInHall)} shelf={shelf} catalogue={catalogue} library={library}
      reducedMotion={reducedMotion} holding={inHand?.item.id ?? null} find={find} onTake={takeFromHall}
      reading={readInHall} loadArticle={loadForHall} onProgress={controller.setProgress} />}
    <div className="enc-bar">
      <div className="enc-history">
        <button type="button" className="enc-icon" aria-label={COPY.back} title={COPY.back} onClick={() => back()}>‹</button>
        <button type="button" className="enc-icon" aria-label={COPY.forward} title={COPY.forward} disabled={state.forward.length === 0} onClick={() => send({ type: "forward" })}>›</button>
      </div>
      <nav className="enc-crumbs" aria-label="Breadcrumb">
        <ol>{crumb.map((part, index) => <li key={index}>{part.page && index < crumb.length - 1
          ? <button type="button" className="enc-crumb" onClick={() => go(part.page!)}>{part.label}</button>
          : <span aria-current={index === crumb.length - 1 ? "page" : undefined}>{part.label}</span>}</li>)}</ol>
      </nav>
      <form className="enc-search" role="search" onSubmit={(event) => { event.preventDefault(); const first = results[0]; if (first) open(first.id); }}>
        <input ref={searchRef} type="search" value={query} placeholder={COPY.searchPlaceholder} aria-label={COPY.search} readOnly={projected}
          onFocus={() => { if (page.kind !== "search") go({ kind: "search", query }); }}
          onChange={(event) => { setQuery(event.target.value); send({ type: page.kind === "search" ? "replace" : "go", page: { kind: "search", query: event.target.value } }); }}
          onKeyDown={(event) => { if (event.key === "ArrowDown") { event.preventDefault(); focusables(mainRef.current).find((item) => item.classList.contains("enc-entry"))?.focus(); } }} />
      </form>
      <button type="button" className={`enc-chip${page.kind === "chronology" ? " is-on" : ""}`} onClick={() => go({ kind: "chronology" })}>{COPY.chronology}</button>
      <button type="button" className={`enc-chip enc-notebook${page.kind === "bookmarks" ? " is-on" : ""}`} onClick={() => go({ kind: "bookmarks" })}>{COPY.notebook}{notebookCount > 0 && <span className="enc-count">{notebookCount}</span>}</button>
      <button type="button" className="enc-chip enc-close" onClick={() => send({ type: "close" })}>{COPY.toAtlas}</button>
    </div>

    <nav ref={navRef} className="enc-nav" aria-label={COPY.title}>
      <ul className="enc-shelves">{ENCYCLOPEDIA_SHELVES.filter((item) => catalogue.shelf(item).length > 0).map((item) => <li key={item}>
        <button type="button" className={`enc-shelf${item === shelf ? " is-current" : ""}`} data-shelf={item} aria-current={item === shelf ? "true" : undefined} onClick={() => go({ kind: "portal", shelf: item })}>
          <span>{SHELF_TITLES[item]}</span><small>{catalogue.shelf(item).length}</small>
        </button>
        {item === shelf && !projected && <ul className="enc-categories">{catalogue.categories(item).map((group) => {
          const current = (page.kind === "category" && page.category === group.category) || (page.kind === "article" && catalogue.summary(page.id)?.category === group.category);
          return <li key={group.category}><button type="button" className={`enc-category${current ? " is-current" : ""}`} onClick={() => go({ kind: "category", shelf: item, category: group.category })}>
            {categoryTitle(group.category)}<small>{group.articles.length}</small>
          </button></li>;
        })}</ul>}
      </li>)}</ul>
    </nav>

    <main ref={mainRef} className="enc-main" tabIndex={-1} onScroll={onScroll}
      onClick={(event) => { if (!book) onTextClick(event); }}>
      {page.kind === "portal" && portal(page.shelf)}
      {page.kind === "category" && category(page.shelf, page.category)}
      {page.kind === "article" && (book ? bookView(page.id) : articlePage(page.id))}
      {page.kind === "search" && searchPage()}
      {page.kind === "chronology" && chronology()}
      {page.kind === "bookmarks" && notebookPage()}
    </main>

    {projected && !book && <div className="enc-pager">
      <button type="button" className="enc-chip enc-pager-turn" disabled={sheet.page <= 0} onClick={() => turnSheet(-1)}>{COPY.previousPage}</button>
      <span className="enc-pager-label">{COPY.page(sheet.page, sheet.pages)}</span>
      <button type="button" className="enc-chip enc-pager-turn" disabled={sheet.page >= sheet.pages - 1} onClick={() => turnSheet(1)}>{COPY.nextPage}</button>
    </div>}

    {layout === "reader" && <aside className="enc-aside" aria-label={COPY.related}>
      {page.kind === "article" ? articleAside(page.id) : <section className="enc-aside-block">
        <h3>{COPY.recent}</h3>
        {library.recent.length === 0 ? <p className="enc-aside-note">{COPY.searchHint}</p>
          : <ul>{cap(library.recent, 8).map((id) => catalogue.summary(id)).filter((item): item is EncyclopediaSummary => !!item).map((item) => <li key={item.id}>
            <button type="button" className="enc-aside-link" onClick={() => open(item.id)}>{item.title}</button></li>)}</ul>}
      </section>}
    </aside>}

    {selection && ready?.id === selection.articleId && <SelectionBar anchor={selection.at} room={rootRef.current} projected={projected} onMark={(color) => makeMark(color, false)} onNote={() => makeMark("gold", true)} />}
    {card && cardMark && catalogue.visible(card.articleId) && <MarkCard key={card.markId} mark={cardMark} anchor={card.at} room={rootRef.current} projected={projected} editing={card.editing}
      onColor={(color) => controller.updateMark(card.articleId, card.markId, { color })}
      onNote={(note) => controller.updateMark(card.articleId, card.markId, { note })}
      onRemove={() => { controller.removeMark(card.articleId, card.markId); setCard(null); }}
      onClose={() => setCard(null)} />}
    {inHand && !inHand.hall && catalogue.visible(inHand.item.id) && rootRef.current && <BookInHand ref={handRef} item={inHand.item} spine={inHand.spine} room={rootRef.current} library={library}
      reducedMotion={reducedMotion} projected={projected} onClose={() => setInHand(null)} onRead={readBook} onBookmark={controller.toggleBookmark} onWatch={watchFor(inHand.item.id)} />}
  </div>;
});
