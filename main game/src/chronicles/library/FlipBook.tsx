// Adapted from Proofline (github.com/mylife-as-miles/proofline), original work by Osita Miles, MIT (licenses/Proofline-Contributions-MIT.txt).
//
// An article as a bound book (Proofline's src/components/flip/FlipBook.tsx): a board in the book's
// cloth, leaves of text measured in the real type, and a board at the end. The leaves are real pages of
// the page-flip library (react-pageflip, HTML mode): a leaf curls over the spine with its shadows when
// the reader drags a corner or a margin, presses a turn button, an arrow key or the shoulder buttons, or
// clicks the outer half of a page. The text block itself is kept for reading: words selected there can
// be marked, and the marks made on the full page show on the leaves. Two leaves face each other when
// there is room, one when there is not. Reduced motion turns a leaf without the movement; in a headset
// (projected) the leaves turn from the large buttons or a press on a page, with no drag.
import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import HTMLFlipBook from "react-pageflip";
import { ENCYCLOPEDIA_COPY as COPY, categoryTitle, SHELF_TITLES } from "../../../../shared/chronicles/encyclopedia/interface";
import type { ReaderSettings } from "../../../../shared/chronicles/encyclopedia/library";
import type { ReadingPassage } from "../../../../shared/chronicles/encyclopedia/passages";
import type { EncyclopediaArticle, EncyclopediaSummary } from "../../../../shared/chronicles/encyclopedia/types";
import { bookLook } from "../../../../shared/chronicles/encyclopedia/books";
import { CHRONICLES_CONTENT_POLICY, getCanonMarker } from "../../../../shared/chronicles/status";
import { deviceArt } from "./art";
import { boardPlate } from "./flip-art";
import { Leaf } from "./FlipPage";
import { leafAt, paginate, readTo, type Leaf as TextLeaf } from "./paginate";
import { Passage, type MarkPaint } from "./Passage";
import "./Flip.css";

export interface FlipBookHandle {
  /** Turns a leaf: true when there was one to turn. */
  turn(step: 1 | -1): boolean;
  /** The buttons and links on the open spread, for the gamepad. */
  focusables(): HTMLElement[];
}

export interface FlipBookProps {
  readonly article: EncyclopediaArticle;
  readonly passages: readonly ReadingPassage[];
  readonly marks: ReadonlyMap<string, readonly MarkPaint[]>;
  readonly settings: ReaderSettings;
  readonly projected: boolean;
  readonly reducedMotion: boolean;
  /** The page to open at; null opens where the reader stopped (`resume`, a share of the text). */
  readonly page: number | null;
  readonly resume: number;
  readonly related: readonly EncyclopediaSummary[];
  readonly visible: (id: string) => boolean;
  readonly titleOf: (id: string) => string | undefined;
  /** The page now open, and how far through the text the reader has come (0 to 1). */
  readonly onPage: (page: number, share: number) => void;
  readonly onOpenLink: (id: string) => void;
  readonly onFull: () => void;
  /** A click on the text: links and marks are handled by the reader around the book. */
  readonly onTextClick: (event: React.MouseEvent) => boolean;
}

interface Geometry { w: number; h: number; pad: number; spread: boolean }

function measure(box: HTMLElement, settings: ReaderSettings, projected: boolean): Geometry {
  const vw = box.clientWidth, vh = box.clientHeight;
  // Two leaves face each other only when each can still hold a comfortable measure.
  const spread = settings.spread && (vw - 130) / 2 >= 340;
  const room = Math.max(240, vh - 74);
  const h = Math.round(Math.min(room, projected ? 640 : 820));
  const w = Math.round(spread ? Math.min(h * 0.72, (vw - 130) / 2) : Math.min(h * 0.7, vw - 110));
  const pad = Math.round(Math.max(20, Math.min(42, w * 0.09)));
  return { w, h, pad, spread };
}

/** Proofline's turn: 680 ms for a whole leaf, its shadow at most 0.3. */
const TURN_MS = 680;

// ------------------------------------------------------------------ the page-flip instance
// The parts of page-flip's PageFlip this book drives. Two of its internals are adjusted once it starts
// (see `fit`): which presses it takes, and drawing only while something moves.
interface PageFlipApi {
  flipNext(corner?: "top" | "bottom"): void;
  flipPrev(corner?: "top" | "bottom"): void;
  turnToPage(page: number): void;
  getCurrentPageIndex(): number;
  getRender(): unknown;
  getUI(): unknown;
}
interface FlipEvent<T> { data: T; object: PageFlipApi }

interface RenderInternals {
  drawFrame(): void;
  leftPage: unknown; rightPage: unknown; bottomPage: unknown; flippingPage: unknown;
  animation: unknown; orientation: unknown; boundsRect: unknown; shadow: unknown;
}
interface UiInternals { checkTarget(target: EventTarget): boolean; removeHandlers(): void }

const FITTED = new WeakSet<object>();

/**
 * Fits a page-flip instance to the reader, once:
 * - presses on the text block, on links and on buttons stay the reader's (to select words, follow a link,
 *   press Read in full); the margins, corners and boards are the leaf's, to drag or click over;
 * - the library redraws every page's style on every animation frame even at rest, which would keep a
 *   headset's picture of this page redrawing; it now draws only while a leaf moves or the spread changes.
 */
function fit(flip: PageFlipApi): void {
  if (FITTED.has(flip)) return;
  FITTED.add(flip);
  const ui = flip.getUI() as UiInternals;
  ui.checkTarget = (target) => !(target instanceof Element && target.closest(".bk-text, button, a"));
  const render = flip.getRender() as RenderInternals;
  const draw = render.drawFrame.bind(render);
  let last: unknown[] = [];
  render.drawFrame = () => {
    const now = [render.leftPage, render.rightPage, render.bottomPage, render.flippingPage, render.animation, render.orientation, render.boundsRect, render.shadow];
    if (!render.flippingPage && !render.animation && now.every((value, index) => value === last[index])) return;
    last = now;
    draw();
  };
}

/** A book put away: page-flip never stops its frame loop or its window listeners by itself. */
function retire(flip: PageFlipApi | undefined): void {
  if (!flip) return;
  try { (flip.getUI() as UiInternals).removeHandlers(); } catch { /* never started */ }
  try { (flip.getRender() as RenderInternals).drawFrame = () => undefined; } catch { /* never started */ }
}

// ------------------------------------------------------------------ the book
export const FlipBook = forwardRef<FlipBookHandle, FlipBookProps>(function FlipBook(props, ref) {
  const { article, passages, marks, settings, projected, reducedMotion, related, visible, titleOf } = props;
  const boxRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const [geometry, setGeometry] = useState<Geometry | null>(null);
  const [leaves, setLeaves] = useState<TextLeaf[] | null>(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let timer = 0;
    const set = () => setGeometry((value) => {
      const next = measure(box, settings, projected);
      return value && value.w === next.w && value.h === next.h && value.spread === next.spread && value.pad === next.pad ? value : next;
    });
    set();
    const observer = new ResizeObserver(() => { window.clearTimeout(timer); timer = window.setTimeout(set, 140); });
    observer.observe(box);
    return () => { observer.disconnect(); window.clearTimeout(timer); };
  }, [settings, projected]);

  // The leaves are measured in the real type once the book face has loaded.
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!geometry || !host) return;
    let live = true;
    const lay = () => {
      if (!live) return;
      const next = paginate(passages, {
        width: geometry.w - geometry.pad * 2, height: geometry.h - geometry.pad * 2 - 34,
        host, className: "bk-text", visible, titleOf,
      });
      // The same layout twice (the fonts were already loaded) keeps the book as it is.
      setLeaves((value) => (value && same(value, next) ? value : next));
    };
    lay();
    void document.fonts?.ready.then(lay).catch(() => undefined);
    return () => { live = false; };
  }, [geometry, passages, settings.size, visible, titleOf]);

  // Pages: the cover, the leaves of text, and the end. In a spread the cover stands alone on the right,
  // then leaves face each other ([1, 2], [3, 4], …), as page-flip binds them.
  const count = leaves ? leaves.length + 2 : 0;
  const spread = geometry?.spread ?? false;
  const starts = useMemo(() => {
    const list = [0];
    for (let at = 1; at < count; at += spread ? 2 : 1) list.push(at);
    return list;
  }, [count, spread]);
  const spreadOf = useCallback((at: number) => {
    let index = 0;
    for (let i = 0; i < starts.length; i++) if (starts[i] <= at) index = i;
    return index;
  }, [starts]);
  const shown = (at: number): number[] => {
    const first = starts[spreadOf(at)];
    const next = starts[spreadOf(at) + 1] ?? count;
    return Array.from({ length: next - first }, (_, i) => first + i);
  };

  /** How far through the text the reader has come with a page open. */
  const progressAt = (at: number) => {
    if (!leaves || at <= 0) return 0;
    if (at >= count - 1) return 1;
    const last = Math.min(count - 2, shown(at).at(-1) ?? at);
    return readTo(leaves, last - 1);
  };

  // Where the book opens. A new book, or a page asked for from outside, opens there; laid out again (a
  // new type size, one leaf or two), it keeps the reader's place in the text.
  const [page, setPage] = useState(0);
  const [mount, setMount] = useState<{ start: number; generation: number } | null>(null);
  const placed = useRef<{ id: string; page: number | null; at: number } | null>(null);
  useEffect(() => {
    if (!leaves) return;
    const last = count - 1;
    const prior = placed.current;
    let start: number;
    if (prior && prior.id === article.id && (props.page === null || props.page === prior.page)) {
      start = prior.at < 0 ? 0 : prior.at > 1 ? last : 1 + leafAt(leaves, prior.at + 1e-6);
    } else if (props.page !== null) start = props.page;
    else start = props.resume > 0.02 && props.resume < 0.97 ? 1 + leafAt(leaves, props.resume) : 0;
    start = starts[spreadOf(Math.max(0, Math.min(last, start)))];
    setPage(start);
    setMount((value) => ({ start, generation: (value?.generation ?? 0) + 1 }));
  }, [leaves, geometry, reducedMotion]); // eslint-disable-line react-hooks/exhaustive-deps

  const report = useRef(props.onPage);
  report.current = props.onPage;
  useEffect(() => {
    if (!leaves || !mount) return;
    const share = progressAt(page);
    // The place kept through a new layout: the start of the first leaf shown (the boards stand apart).
    placed.current = { id: article.id, page, at: page <= 0 ? -1 : page >= count - 1 ? 2 : leaves[page - 1]?.share ?? 0 };
    report.current(page, share);
  }, [page, mount]); // eslint-disable-line react-hooks/exhaustive-deps

  // ------------------------------------------------------------------ turning
  const handleRef = useRef<{ pageFlip(): PageFlipApi | undefined } | null>(null);
  const api = () => handleRef.current?.pageFlip();
  /** The page the book will rest on once the turns asked for are done, and when that was asked. */
  const aim = useRef<{ page: number; at: number } | null>(null);
  const neighbour = (from: number, dir: 1 | -1): number | null => starts[spreadOf(from) + dir] ?? null;
  const go = (dir: 1 | -1): boolean => {
    const flip = api();
    if (!flip || !leaves) return false;
    const pending = aim.current && performance.now() - aim.current.at < TURN_MS * 2 ? aim.current.page : null;
    const from = pending ?? flip.getCurrentPageIndex();
    const to = neighbour(from, dir);
    if (to === null) return false;
    if (reducedMotion) { flip.turnToPage(to); return true; }
    if (dir > 0) flip.flipNext(); else flip.flipPrev();
    aim.current = { page: to, at: performance.now() };
    return true;
  };
  const goRef = useRef(go);
  goRef.current = go;

  useImperativeHandle(ref, () => ({
    turn: (dir) => goRef.current(dir),
    focusables: () => [...(boxRef.current?.querySelectorAll<HTMLElement>(".bk-spread button:not([disabled]), .bk-turn:not([disabled]), .bk-tools button") ?? [])]
      .filter((element) => element.getClientRects().length > 0),
  }), []);

  // page-flip binds its listeners when the leaves are loaded, so they call through refs to stay current.
  const onFlip = useCallback((event: FlipEvent<number>) => setPage(event.data), []);
  const onChangeState = useCallback((event: FlipEvent<string>) => { if (event.data === "read") aim.current = null; }, []);
  const onInit = useCallback((event: FlipEvent<unknown>) => fit(event.object), []);
  const full = useRef(props.onFull);
  full.current = props.onFull;
  const onFull = useCallback(() => full.current(), []);

  // A book laid out again, or put away, stops its old instance.
  useEffect(() => {
    if (!mount) return;
    const book = handleRef.current;
    return () => retire(book?.pageFlip());
  }, [mount]);

  // ------------------------------------------------------------------ the pages
  const headingOf = useMemo(() => {
    const map = new Map<number, string>();
    for (const passage of passages) if (passage.kind === "heading") map.set(passage.section, passage.text);
    return map;
  }, [passages]);
  const byKey = useMemo(() => new Map(passages.map((passage) => [passage.key, passage])), [passages]);
  const relatedKey = related.map((item) => item.id).join(" ");

  // The pages change only with their content, so a turn never asks page-flip to load them again.
  const pages = useMemo(() => {
    if (!leaves || !geometry) return null;
    const look = bookLook(article);
    const marker = getCanonMarker(article.canonStatus, CHRONICLES_CONTENT_POLICY);
    const out = [
      <Leaf key="cover" hard className="flip-cover is-cover" label={article.title}>
        <div className="flip-cover-in">
          <p className="flip-kicker"><img src={deviceArt(article.shelf, look.light ? look.ink : undefined)} alt="" width={16} height={16} draggable={false} /><span>{SHELF_TITLES[article.shelf]}</span></p>
          <div className="flip-mid">
            <img className="flip-plate" src={boardPlate(article.shelf, article.id)} alt="" draggable={false} />
            <h3 className="flip-cover-title">{article.title}</h3>
            <p className="flip-cover-by">{categoryTitle(article.category)}{marker ? ` · ${marker}` : ""}</p>
          </div>
          <p className="flip-kicker bk-cover-hint">{COPY.turnToBegin}</p>
        </div>
      </Leaf>,
    ];
    leaves.forEach((leaf, i) => {
      const index = i + 1;
      // In a spread odd pages stand on the left (the book's title), even on the right (the section's).
      const left = geometry.spread && index % 2 === 1;
      const head = left || !geometry.spread ? article.title : leaf.section >= 0 ? headingOf.get(leaf.section) ?? article.title : COPY.overview;
      out.push(<Leaf key={`leaf-${index}`} className={left ? "is-left" : "is-right"}>
        <p className="bk-head">{head}</p>
        <div className="bk-text">
          {leaf.items.map((item, n) => {
            const passage = byKey.get(item.key)!;
            return <Passage key={`${item.key}:${item.from}:${item.rowFrom ?? 0}:${n}`} passage={passage} slice={item} flush={item.flush}
              marks={marks.get(item.key)} visible={visible} titleOf={titleOf} />;
          })}
        </div>
        <span className="bk-folio">{index}</span>
      </Leaf>);
    });
    out.push(<Leaf key="end" hard className="flip-cover is-end" label={COPY.theEnd}>
      <div className="flip-cover-in bk-end">
        <div className="flip-mid">
          <p className="flip-kicker bk-end-kicker">{COPY.theEnd}</p>
          <h3 className="flip-cover-title bk-end-title">{article.title}</h3>
        </div>
        {related.length > 0 && <div className="bk-end-related"><p className="flip-kicker">{COPY.related}</p>
          <ul className="bk-end-list">{related.slice(0, projected ? 3 : 5).map((item) => <li key={item.id}><button type="button" className="pg-link" data-link={item.id}>{item.title}</button></li>)}</ul></div>}
        <button type="button" className="flip-end-link bk-end-full" onClick={onFull}>{COPY.readFull}</button>
      </div>
    </Leaf>);
    return out;
  }, [leaves, geometry, article, marks, relatedKey, projected, headingOf, byKey, visible, titleOf, onFull]); // eslint-disable-line react-hooks/exhaustive-deps

  // ------------------------------------------------------------------ the count and presses
  const open = leaves ? shown(page) : [];
  const folios = open.filter((index) => index > 0 && index < count - 1);
  const label = !leaves ? COPY.loading : page <= 0 ? article.title : page >= count - 1 && !folios.length ? COPY.theEnd
    : `${folios.length > 1 ? `${folios[0]}–${folios.at(-1)}` : folios[0] ?? page} / ${count - 2}`;

  const click = (event: React.MouseEvent) => {
    if (props.onTextClick(event)) return;
    const target = event.target as HTMLElement;
    if (target.closest("button, .pg-mark") || window.getSelection()?.toString()) return;
    const sideOf = target.closest<HTMLElement>(".bk-page");
    if (!sideOf) return;
    // On the desktop page-flip turns for a press outside the text block; in a headset it takes no presses.
    if (!projected && !target.closest(".bk-text")) return;
    // The outer half of a page turns it; on a single leaf, its left and right halves.
    const box = sideOf.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    if (spread && sideOf.classList.contains("--left")) { if (x < 0.5) go(-1); }
    else if (spread) { if (x > 0.5) go(1); }
    else go(x < 0.35 ? -1 : 1);
  };

  const ready = geometry && leaves && pages && mount;
  return <div ref={boxRef} className={`bk-stage${spread ? " is-spread" : ""}${projected ? " is-projected" : ""}`} data-size={settings.size}>
    <div ref={hostRef} className="bk-probe-host" aria-hidden="true" />
    {!ready ? <p className="enc-status" aria-busy="true">{COPY.loading}</p> : <div className="bk-row">
      <button type="button" className="bk-turn is-prev" aria-label={COPY.previousPage} disabled={page <= 0} onClick={() => go(-1)}>‹</button>
      <div className="bk-spread" onClick={click} aria-live="polite" aria-label={`${article.title}, ${label}`}
        style={{ width: spread ? geometry.w * 2 : geometry.w, height: geometry.h, ["--flip-pad" as string]: `${geometry.pad}px`,
          ["--cloth" as string]: bookLook(article).cloth, ["--cloth-ink" as string]: bookLook(article).ink }}>
        <HTMLFlipBook
          key={`${article.id}:${mount.generation}`}
          ref={handleRef as never}
          className="flip-book"
          style={{}}
          startPage={mount.start}
          size="fixed"
          width={geometry.w}
          height={geometry.h}
          minWidth={geometry.w}
          maxWidth={geometry.w}
          minHeight={geometry.h}
          maxHeight={geometry.h}
          usePortrait
          autoSize
          startZIndex={0}
          drawShadow
          flippingTime={reducedMotion ? 1 : TURN_MS}
          maxShadowOpacity={0.3}
          showCover
          mobileScrollSupport={false}
          clickEventForward
          // A finger or a mouse turns the leaves by a margin or a corner: drag, swipe or click. In a
          // headset presses come from the panel as clicks, and the buttons turn.
          useMouseEvents={!projected}
          swipeDistance={36}
          showPageCorners={!projected && !reducedMotion}
          disableFlipByClick={false}
          onFlip={onFlip}
          onChangeState={onChangeState}
          onInit={onInit}
        >
          {pages}
        </HTMLFlipBook>
      </div>
      <button type="button" className="bk-turn is-next" aria-label={COPY.nextPage} disabled={neighbour(page, 1) === null} onClick={() => go(1)}>›</button>
    </div>}
    {ready && <p className="bk-count">{label}</p>}
  </div>;
});

/** Two layouts that put the same words on the same leaves. */
function same(a: readonly TextLeaf[], b: readonly TextLeaf[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i].items, y = b[i].items;
    if (x.length !== y.length) return false;
    for (let j = 0; j < x.length; j++) {
      if (x[j].key !== y[j].key || x[j].from !== y[j].from || x[j].to !== y[j].to || x[j].rowFrom !== y[j].rowFrom || x[j].rowTo !== y[j].rowTo) return false;
    }
  }
  return true;
}
