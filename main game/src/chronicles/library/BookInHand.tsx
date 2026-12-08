// A book taken off the shelf. It comes out spine first, turns to show its cover as it
// reaches the reader, and opens: a bookplate inside the cover, and on the first page what the
// article is, how far the reader has come, and the two ways in: read it in full, or turn its
// pages. Back or Escape puts it back where it stood. A book taken in the real-time hall has already come to the
// visitor and opened there (hall/hall-held-book.ts), on the same bookplate and title page this book shows
// (`firstPages`, painted into the hall's book): its spine is the walk's proxy (.lib-walk-spine), the open book's
// box on screen. The reader's book appears over it at that same box in a 200 ms cross-fade, then settles where it
// reads; the hall stays behind, blurred and dimmed (Library.css). Putting it back returns it to that box and fades
// it out for the hall's book to close and go back to its shelf.
import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CHRONICLE_LABELS } from "../../../../shared/chronicles/content";
import { bookLook, bookState, shelfMark } from "../../../../shared/chronicles/encyclopedia/books";
import { categoryTitle, ENCYCLOPEDIA_COPY as COPY, SHELF_TITLES } from "../../../../shared/chronicles/encyclopedia/interface";
import type { EncyclopediaLibrary } from "../../../../shared/chronicles/encyclopedia/library";
import { formatSpan, readingMinutes } from "../../../../shared/chronicles/encyclopedia/text";
import type { EncyclopediaSummary } from "../../../../shared/chronicles/encyclopedia/types";
import { CHRONICLES_CONTENT_POLICY, getCanonMarker } from "../../../../shared/chronicles/status";
import { deviceArt, plateArt } from "./art";
import { Spine } from "./Bookcase";
import type { HeldBookText } from "./hall/hall-held-book";

const ASPECT = 1.42;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";

/** The front of a book: its cloth, the engraved plate, and its title. Sized by its container. */
export function Cover({ item }: { item: EncyclopediaSummary }) {
  const look = bookLook(item);
  const marker = getCanonMarker(item.canonStatus, CHRONICLES_CONTENT_POLICY);
  return <div className="cover" data-light={look.light || undefined} style={{ background: look.cloth, color: look.ink }}>
    <div className="cover-plate"><img src={plateArt(item.shelf, item.id)} alt="" draggable={false} /></div>
    <div className="cover-type">
      <p className="cover-kicker"><img src={deviceArt(item.shelf)} alt="" width={14} height={14} /><span>{SHELF_TITLES[item.shelf]}</span>
        {item.timeline.length > 0 && <span>{formatSpan(item.timeline[0])}</span>}</p>
      <p className="cover-title">{item.title}</p>
      <p className="cover-sub">{categoryTitle(item.category)}{marker ? ` · ${marker}` : ""}</p>
    </div>
    <span className="cover-hinge" aria-hidden="true" />
  </div>;
}

interface Geometry { W: number; H: number; D: number; wide: boolean; vw: number; vh: number; left: number; top: number }

function measure(room: HTMLElement, item: EncyclopediaSummary, projected: boolean): Geometry {
  const box = room.getBoundingClientRect();
  const vw = box.width, vh = box.height;
  const wide = vw >= 760;
  const cap = projected ? 420 : 340;
  const W = Math.round(wide ? Math.min(cap, (vw - 140) / 2, (vh - 90) / ASPECT) : Math.min(vw - 40, 360, (vh - 110) / ASPECT));
  const H = Math.round(W * ASPECT);
  const look = bookLook(item);
  return { W, H, D: Math.max(18, Math.round((look.width * H) / look.height)), wide, vw, vh, left: box.left, top: box.top };
}

/** The reader's open book's page, in CSS pixels, for a room (what the hall's book paints its title page at). */
export function pageSize(room: HTMLElement, item: EncyclopediaSummary, projected = false): { width: number; height: number } {
  const g = measure(room, item, projected);
  return { width: g.W - 9, height: g.H - 12 };
}

/** The words of the book's first pages, as this book shows them: for the hall's book to carry the same. */
export function firstPages(item: EncyclopediaSummary, library: EncyclopediaLibrary, page: { width: number; height: number }): HeldBookText {
  const state = bookState(library, item.id);
  const percent = Math.round(state.progress * 100);
  const span = item.timeline.length ? formatSpan({ from: Math.min(...item.timeline.map((s) => s.from)), to: Math.max(...item.timeline.map((s) => s.to ?? s.from)) }) : null;
  return {
    kicker: `${SHELF_TITLES[item.shelf]} · ${categoryTitle(item.category)}`,
    title: item.title,
    label: CHRONICLE_LABELS[item.label].name,
    marker: getCanonMarker(item.canonStatus, CHRONICLES_CONTENT_POLICY),
    facts: [span, COPY.minutes(readingMinutes(item.words))].filter(Boolean).join(" · "),
    dek: item.summary,
    status: `${state.finished ? COPY.readThrough : state.reading ? COPY.percentRead(percent) : COPY.notStarted}${state.marks > 0 ? ` · ${COPY.marksCount(state.marks)}` : ""}`,
    progress: state.finished ? 1 : state.progress,
    read: state.finished ? COPY.readAgain : state.reading ? COPY.continueReading : COPY.startReading,
    turn: COPY.turnPages,
    bookmark: state.bookmarked ? COPY.bookmarked : COPY.bookmark,
    putBack: COPY.putBack,
    plateHead: COPY.bookplate,
    plateName: SHELF_TITLES[item.shelf],
    plateMark: COPY.shelfMark(shelfMark(item.id)),
    page,
  };
}

/** The open spread's box in the room, and the transform that lays it over `box` (a box on screen) instead. */
function matched(g: Geometry, shift: number, box: DOMRect): { origin: string; transform: string } {
  const sx = g.vw / 2 + shift - g.W / 2, sy = g.vh / 2;
  const fx = box.left + box.width / 2 - g.left, fy = box.top + box.height / 2 - g.top;
  const k = Math.max(0.2, Math.min(3, box.height / g.H));
  return { origin: `${sx}px ${sy}px`, transform: `translate(${fx - sx}px, ${fy - sy}px) scale(${k})` };
}

const T = (x: number, y: number, s: number, z: number, ry: number, rx = 0, rz = 0) =>
  `translate3d(${x}px, ${y}px, 0) scale3d(${s}, ${s}, ${s}) translateZ(${z}px) rotateY(${ry}deg) rotateX(${rx}deg) rotateZ(${rz}deg)`;

/** The flight from the shelf to the reader's hands, as keyframes. */
function flight(g: Geometry, spine: HTMLElement): Keyframe[] {
  const r = spine.getBoundingClientRect();
  const dx = r.left + r.width / 2 - (g.left + g.vw / 2);
  const dy = r.top + r.height / 2 - (g.top + g.vh / 2);
  const k = Math.max(0.05, r.height / g.H);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  return [
    { offset: 0, transform: T(dx, dy, k, -g.W / 2, 90), easing: EASE },
    // Tipped out from the top, toward the reader, as a book is taken from a shelf.
    { offset: 0.2, transform: T(dx, dy - 22, k, -g.W / 2 + 70, 90, -7), easing: "cubic-bezier(0.45, 0, 0.2, 1)" },
    { offset: 0.62, transform: T(dx * 0.22, dy * 0.22 - 14, lerp(k, 1, 0.8), lerp(-g.W / 2, -g.D / 2, 0.6) + 40, 34, -5, -1.5), easing: EASE },
    { offset: 1, transform: T(0, 0, 1, -g.D / 2, 0) },
  ];
}

export interface BookInHandHandle { focusFirst(): void; close(): void; focusables(): HTMLElement[] }

export interface BookInHandProps {
  readonly item: EncyclopediaSummary;
  readonly spine: HTMLElement;
  readonly room: HTMLElement;
  readonly library: EncyclopediaLibrary;
  readonly reducedMotion: boolean;
  readonly projected: boolean;
  readonly onClose: () => void;
  readonly onRead: (item: EncyclopediaSummary, mode: "full" | "book", fromStart: boolean) => void;
  readonly onBookmark: (id: string) => void;
  /** The book's game, played on the board, where it has one. */
  readonly onWatch?: () => void;
}

export const BookInHand = forwardRef<BookInHandHandle, BookInHandProps>(function BookInHand({ item, spine, room, library, reducedMotion, projected, onClose, onRead, onBookmark, onWatch }, ref) {
  const [g] = useState(() => measure(room, item, projected));
  const [phase, setPhase] = useState<"in" | "open" | "out" | "leaving">("in");
  const stageRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<HTMLDivElement>(null);
  const shiftRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const readRef = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);
  const look = bookLook(item);
  const shift = g.wide ? g.W / 2 : 0;
  const coverZ = `translateZ(${g.D / 2}px)`;
  const still = reducedMotion;
  const fromHall = spine.classList.contains("lib-walk-spine");

  // The book is out of its place while it is in the reader's hands.
  useLayoutEffect(() => {
    spine.style.visibility = "hidden";
    return () => { spine.style.visibility = ""; };
  }, [spine]);

  useLayoutEffect(() => {
    const book = bookRef.current!, cover = coverRef.current!, slide = shiftRef.current!;
    if (still || fromHall) {
      book.style.transform = T(0, 0, 1, -g.D / 2, 0);
      cover.style.transform = `${coverZ} rotateY(-180deg)`;
      slide.style.transform = `translateX(${shift}px)`;
      setPhase("open");
      if (!still) {
        // At the hall's book's own box, a 200 ms cross-fade; then it settles where it reads.
        const world = worldRef.current!, at = matched(g, shift, spine.getBoundingClientRect());
        world.style.transformOrigin = at.origin;
        stageRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "linear" });
        world.animate([{ transform: at.transform, offset: 0 }, { transform: at.transform, offset: 0.4, easing: EASE }, { transform: "none", offset: 1 }], { duration: 500 });
      }
      return;
    }
    const fly = book.animate(flight(g, spine), { duration: 820, fill: "forwards" });
    // The cover starts to open just before the book lands, so the two read as one movement.
    const options: KeyframeAnimationOptions = { duration: 760, delay: 680, easing: EASE_IN_OUT, fill: "forwards" };
    cover.animate([{ transform: `${coverZ} rotateY(0deg)` }, { transform: `${coverZ} rotateY(-180deg)` }], options);
    slide.animate([{ transform: "translateX(0px)" }, { transform: `translateX(${shift}px)` }], options);
    const timer = setTimeout(() => setPhase("open"), 980);
    return () => { clearTimeout(timer); fly.cancel(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const close = useCallback(async () => {
    if (closing.current) return;
    closing.current = true;
    setPhase("out");
    if (still) { onClose(); return; }
    if (fromHall) {
      // Back to the hall's book's box (the hall comes back into focus behind), then the cross-fade to it.
      const world = worldRef.current!, at = matched(g, shift, spine.getBoundingClientRect());
      world.style.transformOrigin = at.origin;
      room.classList.add("is-returning");
      await world.animate([{ transform: "none" }, { transform: at.transform }], { duration: 260, easing: EASE_IN_OUT, fill: "forwards" }).finished.catch(() => undefined);
      await stageRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: "linear", fill: "forwards" }).finished.catch(() => undefined);
      onClose();
      return;
    }
    const book = bookRef.current!, cover = coverRef.current!, slide = shiftRef.current!;
    const options: KeyframeAnimationOptions = { duration: 520, easing: EASE_IN_OUT, fill: "forwards" };
    cover.getAnimations().forEach((animation) => animation.commitStyles?.());
    cover.animate([{ transform: `${coverZ} rotateY(-180deg)` }, { transform: `${coverZ} rotateY(0deg)` }], options);
    slide.animate([{ transform: `translateX(${shift}px)` }, { transform: "translateX(0px)" }], options);
    // Back to where it stood, measured again in case the shelf moved.
    const back = flight(measure(room, item, projected), spine).map((frame) => ({ ...frame, offset: 1 - (frame.offset as number) })).reverse()
      .map((frame, index, all) => ({ ...frame, easing: index < all.length - 1 ? EASE : undefined }));
    const fly = book.animate(back, { duration: 720, delay: 340, fill: "forwards" });
    await fly.finished.catch(() => undefined);
    onClose();
  }, [coverZ, fromHall, g, item, onClose, projected, room, shift, spine, still]);
  useEffect(() => () => room.classList.remove("is-returning"), [room]);

  useEffect(() => { if (phase === "open") readRef.current?.focus({ preventScroll: true }); }, [phase]);

  const leave = (mode: "full" | "book", fromStart: boolean) => {
    if (closing.current) return;
    closing.current = true;
    setPhase("leaving");
    setTimeout(() => onRead(item, mode, fromStart), still ? 0 : 320);
  };

  useImperativeHandle(ref, () => ({
    focusFirst: () => readRef.current?.focus({ preventScroll: true }),
    close: () => { void close(); },
    focusables: () => [...(stageRef.current?.querySelectorAll<HTMLElement>(".ob-page button:not([disabled])") ?? [])],
  }), [close]);

  const state = bookState(library, item.id);
  const marker = getCanonMarker(item.canonStatus, CHRONICLES_CONTENT_POLICY);
  const label = CHRONICLE_LABELS[item.label];
  const percent = Math.round(state.progress * 100);
  const span = item.timeline.length ? formatSpan({ from: Math.min(...item.timeline.map((s) => s.from)), to: Math.max(...item.timeline.map((s) => s.to ?? s.from)) }) : null;
  const status = state.finished ? COPY.readThrough : state.reading ? COPY.percentRead(percent) : COPY.notStarted;

  return createPortal(<div ref={stageRef} className={`ob-stage${projected ? " is-projected" : ""}${fromHall ? " is-from-hall" : ""}`} data-phase={phase} role="dialog" aria-modal="true" aria-label={item.title}>
    <div className="ob-backdrop" onClick={() => void close()} />
    <div ref={worldRef} className="ob-world">
      <div ref={shiftRef} className="ob-shift">
        <div ref={bookRef} className="ob-book" style={{ width: g.W, height: g.H, marginLeft: -g.W / 2, marginTop: -g.H / 2, transform: still || fromHall ? undefined : flight(g, spine)[0].transform as string }}>
          {/* The back board, the spine and the edges of the leaves. */}
          <div className="ob-face ob-back" style={{ transform: `rotateY(180deg) translateZ(${g.D / 2}px)`, background: look.cloth }} />
          <div className="ob-face ob-spine" style={{ width: g.D, left: (g.W - g.D) / 2, transform: `rotateY(-90deg) translateZ(${g.W / 2}px)` }}>
            <div style={{ transform: `scale(${g.H / look.height})`, transformOrigin: "0 0", width: look.width, height: look.height }}>
              <Spine item={item} look={look} progress={state.progress} bookmarked={state.bookmarked} />
            </div>
          </div>
          <div className="ob-face ob-edge" style={{ width: g.D - 6, height: g.H - 8, top: 4, left: (g.W - g.D + 6) / 2, transform: `rotateY(90deg) translateZ(${g.W / 2 - 4}px)` }} />
          <div className="ob-face ob-edge is-top" style={{ width: g.W - 6, height: g.D - 6, left: 2, top: (g.H - g.D + 6) / 2, transform: `rotateX(90deg) translateZ(${g.H / 2 - 4}px)` }} />
          <div className="ob-face ob-edge is-top" style={{ width: g.W - 6, height: g.D - 6, left: 2, top: (g.H - g.D + 6) / 2, transform: `rotateX(-90deg) translateZ(${g.H / 2 - 4}px)` }} />
          <div className="ob-face ob-board" style={{ transform: `translateZ(${g.D / 2 - 6}px)`, background: look.cloth }} />

          {/* The first page. */}
          <div className="ob-face ob-page" style={{ width: g.W - 9, height: g.H - 12, top: 6, left: 1, transform: `translateZ(${g.D / 2 - 2}px)` }}>
            <div className="ob-page-in">
              <p className="ob-kicker"><img src={deviceArt(item.shelf)} alt="" width={16} height={16} /><span>{SHELF_TITLES[item.shelf]} · {categoryTitle(item.category)}</span></p>
              <h2 className="ob-title">{item.title}</h2>
              <p className="ob-meta">
                <span className={`enc-label enc-label--${item.label}`} title={label.meaning}>{label.name}</span>
                {marker && <span className="enc-marker">{marker}</span>}
              </p>
              <p className="ob-facts">{[span, COPY.minutes(readingMinutes(item.words))].filter(Boolean).join(" · ")}</p>
              <p className="ob-dek">{item.summary}</p>
              <div className="ob-progress">
                <span className="ob-bar" aria-hidden="true"><span style={{ width: `${state.finished ? 100 : percent}%` }} /></span>
                <span>{status}{state.marks > 0 ? ` · ${COPY.marksCount(state.marks)}` : ""}</span>
              </div>
              <div className="ob-actions">
                <button ref={readRef} type="button" className="ob-read" onClick={() => leave("full", state.finished)}>
                  {state.finished ? COPY.readAgain : state.reading ? COPY.continueReading : COPY.startReading}<span aria-hidden="true">→</span>
                </button>
                <button type="button" className="ob-flip" onClick={() => leave("book", state.finished)}>{COPY.turnPages}</button>
                {onWatch && <button type="button" className="ob-flip ob-watch" onClick={onWatch}><span aria-hidden="true">▶</span>{COPY.watch}</button>}
                <div className="ob-sub">
                  <button type="button" className={`ob-link${state.bookmarked ? " is-on" : ""}`} aria-pressed={state.bookmarked} onClick={() => onBookmark(item.id)}>
                    {state.bookmarked ? `★ ${COPY.bookmarked}` : `☆ ${COPY.bookmark}`}
                  </button>
                  <button type="button" className="ob-link" onClick={() => void close()}>{COPY.putBack}{!projected && <kbd>Esc</kbd>}</button>
                </div>
              </div>
            </div>
          </div>

          {/* The front board: the cover outside, a bookplate inside. */}
          <div ref={coverRef} className="ob-cover" style={{ transform: still || fromHall ? `${coverZ} rotateY(-180deg)` : `${coverZ} rotateY(0deg)` }}>
            <div className="ob-face ob-cover-front"><Cover item={item} /></div>
            <div className="ob-face ob-cover-inside" style={{ ["--c" as string]: look.cloth }}>
              <div className="ex-libris">
                <div className="ex-art"><img src={deviceArt(item.shelf)} alt="" width={64} height={64} /></div>
                <p className="ex-head">{COPY.bookplate}</p>
                <p className="ex-name">{SHELF_TITLES[item.shelf]}</p>
                <span className="ex-rule" aria-hidden="true" />
                <p className="ex-meta">{COPY.shelfMark(shelfMark(item.id))}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>, room);
});
