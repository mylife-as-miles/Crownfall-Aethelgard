// Walking the Chronicles Library (docs/chronicles/ENCYCLOPEDIA.md, "The hall"). After the entrance the visitor
// stands in the real-time hall (hall/LibraryHall.ts) before the section asked for, and walks it in the first
// person: W A S D or the arrows to walk (Shift, or a click of the gamepad's left stick, to hurry), the mouse to
// look (dragged, or held by pointer lock after a click on the hall; Escape lets it go), R and F or Page Up and Page
// Down to look up and down, a gamepad's sticks, or a click on the floor to walk there. The stair in the last bay
// climbs to the right gallery, whose walk runs the hall's length. Aimed by keys or a stick, the reticle settles on
// the nearest row of the catalogue's books within a few degrees. The reticle is a filled gold dot over a book that
// can be taken (the card names it, its reliability and any proposal marker) and a hollow ring over the archive's
// unlettered volumes. E, a click or the gamepad's A takes a book down: it comes to the visitor, its cover opens and
// a few leaves turn to the bookplate and title page; a second press skips to the open book, and after the third
// book of a session the movement is shorter. It is then read there, in the hands (`reading`): it comes nearer, the
// visitor stands still, and its leaves turn through the article's own pages (shared/chronicles/encyclopedia/book-pages.ts) on the arrows, A
// and D, Page Up and Down, Space, a click on either half, or the menu's Q and E and shoulder buttons; the reader's
// place is kept as they turn. Esc or B puts it back: the book goes back to its place and the visitor stands where
// they stood. Over the rolling ladder
// in the first bay, the same press rolls it along its rail.
//
// The reader's bar and shelves fade away while the visitor walks: they come back at a third strength behind a
// scrim after two seconds still (full under the pointer or focus), at once with the gamepad's Start (the Menu, which
// Start or B puts away again), and with the whole reader on Tab or the gamepad's Y ("List view", the reader's own
// bookcase: the full accessible path). The key hints follow the last device used (keys, or a gamepad's own glyphs)
// and rest while the visitor moves. Changing shelf, or "Show on the shelf" from search and the indexes, moves the
// visitor there: a short move walks, a longer one blinks (a 150 ms fade, the new place, a 200 ms fade in; a cut with
// reduced motion), and the section's name is set in the lower third for 2.5 s, as on arrival. A book shown on the
// shelf stands out with a warm rim. The "Now playing" toast keeps quiet while the hall is walked.
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CHRONICLE_LABELS } from "../../../../shared/chronicles/content";
import type { EncyclopediaCatalogue } from "../../../../shared/chronicles/encyclopedia/catalogue";
import { categoryTitle, ENCYCLOPEDIA_COPY as COPY, SHELF_TITLES } from "../../../../shared/chronicles/encyclopedia/interface";
import type { EncyclopediaLibrary } from "../../../../shared/chronicles/encyclopedia/library";
import { readingPassages } from "../../../../shared/chronicles/encyclopedia/passages";
import type { EncyclopediaArticle, EncyclopediaShelf, EncyclopediaSummary } from "../../../../shared/chronicles/encyclopedia/types";
import { CHRONICLES_CONTENT_POLICY, getCanonMarker } from "../../../../shared/chronicles/status";
import { connectedGamepads } from "../../gamepads";
import { InputPrompt, useInputPrompts } from "../../InputPrompt";
import type { InputDevice } from "../../input-prompts";
import { quietNowPlaying } from "../../now-playing-state";
import { isTypingTarget } from "../input";
import { firstPages, pageSize } from "./BookInHand";
import { rememberPose, showList, walkState, type LibraryHall, type WalkPose } from "./hall";

/** Sounds the walk asks for (the sound layer listens): steps with their pace, a book under the reticle, taken,
 * opened, put back, and the ladder rolling. */
export type WalkCue = "step" | "hover" | "take-book" | "book-open" | "book-return" | "page-turn" | "ladder";
export const WALK_CUE_EVENT = "crownfall:library-cue";

/** The reader's bar and shelves while the hall is walked: away, faint behind a scrim, or shown (the Menu). */
export type WalkChrome = "hidden" | "peek" | "shown";

export interface LibraryWalkHandle {
  /** E, a click or the gamepad's A: takes down the book under the reticle (or skips one coming down); true when it did. */
  take(): boolean;
  /** The bar and shelves are shown over the hall (the gamepad's Start): the menu's arrows move through them. */
  menuShown(): boolean;
  /** Puts the bar and shelves away again (Back); true when they were shown. */
  hideMenu(): boolean;
  /** The book read in the hands: turns a leaf forward or back; true when one turned. */
  turn(step: 1 | -1): boolean;
}

interface LibraryWalkProps {
  readonly hall: LibraryHall;
  /** The hall is shown (a shelf's page, not the list). */
  readonly active: boolean;
  /** The shelf the reader is on: changing it moves the visitor to its section. */
  readonly shelf: EncyclopediaShelf | null;
  readonly catalogue: EncyclopediaCatalogue;
  readonly library: EncyclopediaLibrary;
  readonly reducedMotion: boolean;
  /** The book the reader holds, if any. */
  readonly holding: string | null;
  /** "Show on the shelf": the book to stand before and mark (a new `at` for each request). */
  readonly find?: { readonly id: string; readonly at: number } | null;
  /** The book has come to the visitor and lies open in the hands, where it is read (`reading`). */
  readonly onTake: (item: EncyclopediaSummary, from: DOMRect) => void;
  /** The book taken here is being read in the hands: the visitor stands still, and its leaves turn. */
  readonly reading?: boolean;
  /** The article behind a book, for its pages. */
  readonly loadArticle?: (id: string) => Promise<EncyclopediaArticle | null | undefined>;
  /** How far through the article the open spread has come (0 to 1), as its leaves turn. */
  readonly onProgress?: (id: string, share: number) => void;
  readonly onCue?: (cue: WalkCue, detail?: { speed?: number }) => void;
}

const WALK = 1.45, HURRY = 2.9, TURN = 2.2, LOOK = 0.0024, PITCH = 1.1;
/** R and F, Page Up and Page Down: radians a second. */
const PITCH_RATE = 1.2;
/** Still this long, the bar and shelves come back faint and the key hints return. */
const IDLE_MS = 2000;
/** Moving this long, the key hints rest. */
const HINTS_REST_MS = 700;
/** A shelf change shorter than this walks (at under 3 m/s at its fastest); longer, the visitor blinks there. */
const GLIDE_MAX = 4;
const BLINK = { out: 150, in: 200 } as const;
/** The section's name in the lower third. */
const PLACE_MS = 2500;
/** A second press this soon after the first is the same press (the menu's gamepad poll and the walk's both see A). */
const SAME_PRESS_MS = 250;
/** The ladder's prompt: a desktop affordance of the hall alone (the Quest's library has no hall to walk). */
const LADDER_PROMPT = { kicker: "The library ladder", title: "Roll the ladder along its rail", act: "E or click" } as const;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** A gamepad's own glyphs for what the menu's InputPrompt does not name. */
const PAD_GLYPHS: Readonly<Record<Exclude<InputDevice, "keyboard">, { move: string; look: string; hurry: string; list: string; menu: string }>> = {
  xbox: { move: "LS", look: "RS", hurry: "L3", list: "Y", menu: "☰" },
  playstation: { move: "L", look: "R", hurry: "L3", list: "△", menu: "Options" },
  nintendo: { move: "L", look: "R", hurry: "L3", list: "X", menu: "+" },
};

function Key({ children, round = false }: { children: ReactNode; round?: boolean }) {
  return <kbd className={`lib-walk-key${round ? " is-round" : ""}`}>{children}</kbd>;
}

/** The key hints, for the device last used: the menu's own glyphs (InputPrompt) where it has them. */
function Hints({ device }: { device: InputDevice }) {
  if (device === "keyboard") {
    return <>
      <span className="lib-walk-hint"><Key>W</Key><Key>A</Key><Key>S</Key><Key>D</Key>{COPY.walkMove}</span>
      <span className="lib-walk-hint is-look"><Key>Mouse</Key>{COPY.walkLook}</span>
      <span className="lib-walk-hint"><Key>R</Key><Key>F</Key>{COPY.walkHintTilt}</span>
      <span className="lib-walk-hint"><Key>Shift</Key>{COPY.walkHintHurry}</span>
      <span className="lib-walk-hint"><Key><InputPrompt action="nextTab" /></Key>{COPY.walkHintBook}</span>
      <span className="lib-walk-hint"><Key><InputPrompt action="back" /></Key>{COPY.walkHintOut}</span>
    </>;
  }
  const glyph = PAD_GLYPHS[device];
  return <>
    <span className="lib-walk-hint"><Key round>{glyph.move}</Key>{COPY.walkMove}</span>
    <span className="lib-walk-hint"><Key round>{glyph.look}</Key>{COPY.walkLook}</span>
    <span className="lib-walk-hint"><Key round>{glyph.hurry}</Key>{COPY.walkHintHurry}</span>
    <span className="lib-walk-hint"><Key round><InputPrompt action="select" /></Key>{COPY.walkHintBook}</span>
    <span className="lib-walk-hint"><Key>{glyph.menu}</Key>{COPY.walkHintMenu}</span>
    <span className="lib-walk-hint"><Key round><InputPrompt action="back" /></Key>{COPY.walkHintOut}</span>
  </>;
}

/** Reading a book in the hands: its leaves turn, and it goes back to its shelf. */
function ReadingHints({ device }: { device: InputDevice }) {
  return <>
    <span className="lib-walk-hint">{device === "keyboard" ? <><Key>←</Key><Key>→</Key></> : <><Key><InputPrompt action="previousTab" /></Key><Key><InputPrompt action="nextTab" /></Key></>}{COPY.walkHintTurn}</span>
    <span className="lib-walk-hint"><Key round={device !== "keyboard"}><InputPrompt action="back" /></Key>{COPY.putBack}</span>
  </>;
}

interface Move { readonly to: WalkPose; readonly then?: () => void }

export const LibraryWalk = forwardRef<LibraryWalkHandle, LibraryWalkProps>(function LibraryWalk(
  { hall, active, shelf, catalogue, library, reducedMotion, holding, find = null, onTake, reading = false, loadArticle, onProgress, onCue }, ref) {
  const rootRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const reticleRef = useRef<HTMLSpanElement>(null);
  const blinkRef = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<HTMLElement | null>(null);
  const [tip, setTip] = useState<{ item: EncyclopediaSummary | null; x: number; y: number; centred: boolean } | null>(null);
  const [locked, setLocked] = useState(false);
  const [place, setPlace] = useState<{ shelf: EncyclopediaShelf; key: number } | null>(null);
  const { device } = useInputPrompts();
  const state = useRef({
    pose: walkState().pose ?? (shelf ? hall.sectionPose(shelf) : { x: 0, z: -3, yaw: 0, pitch: 0 }) as WalkPose,
    keys: new Set<string>(),
    pointer: null as { x: number; y: number } | null,
    drag: null as { x: number; y: number; moved: number } | null,
    target: null as { x: number; z: number } | null,
    glide: null as { from: WalkPose; to: WalkPose; start: number; ms: number; then?: () => void } | null,
    blink: null as { to: WalkPose; start: number; moved: boolean; then?: () => void } | null,
    hover: null as string | null,
    ladder: false,
    centre: false,
    taking: false,
    takeAt: 0,
    stride: 0,
    bob: 0,
    last: 0,
    /** How the visitor last aimed: the aim assist helps keys and sticks, never the mouse. */
    lookBy: "keys" as "keys" | "pad" | "mouse" | "place",
    /** When the visitor last moved or turned, and since when they have been moving. */
    movedAt: 0,
    movingSince: 0,
    chrome: "hidden" as WalkChrome,
    quiet: false,
    /** A book shown on the shelf, and where the visitor stood to see it (the mark goes when they walk away). */
    found: null as { id: string; x: number; z: number } | null,
    padHurry: false,
    pad: { a: false, y: false, start: false, l3: false },
    /** The share of the article last told to the reader while a book is read here. */
    share: -1,
    /** A leaf of the book being read held by a drag: which way it turns, how far, and how fast it was last moving. */
    page: null as { step: 1 | -1; progress: number; speed: number; at: number } | null,
  });
  const props = useRef({ onTake, onCue, catalogue, library, reducedMotion, holding, active, reading, loadArticle, onProgress });
  props.current = { onTake, onCue, catalogue, library, reducedMotion, holding, active, reading, loadArticle, onProgress };

  const cue = (name: WalkCue, detail?: { speed?: number }) => {
    props.current.onCue?.(name, detail);
    window.dispatchEvent(new CustomEvent(WALK_CUE_EVENT, { detail: { cue: name, ...detail } }));
  };

  // ---------------------------------------------------------------- the reader's bar and shelves over the hall
  const setChrome = (next: WalkChrome) => {
    const s = state.current;
    if (s.chrome === next && room?.dataset.walkChrome === next) return;
    s.chrome = next;
    if (room && props.current.active) room.dataset.walkChrome = next;
    // Put away, the bar's focus must not stay on something unseen.
    if (next === "hidden" && document.activeElement instanceof HTMLElement && document.activeElement.closest(".enc-bar, .enc-nav")) document.activeElement.blur();
  };
  const showMenu = () => {
    setChrome("shown");
    const first = room?.querySelector<HTMLElement>(".enc-nav .enc-shelf.is-current") ?? room?.querySelector<HTMLElement>(".enc-nav button, .enc-bar button");
    first?.focus({ preventScroll: true });
  };
  /** "List view": the reader's own bookcase, focus on the way back into the hall. */
  const toList = () => {
    showList(true);
    requestAnimationFrame(() => requestAnimationFrame(() => room?.querySelector<HTMLElement>(".lib-walk-back, .enc-main .bk")?.focus({ preventScroll: true })));
  };

  const debug = (...args: unknown[]) => { if ((globalThis as { __hallDebug?: boolean }).__hallDebug) console.info("hall walk", ...args); };
  /** The book read in the hands: a leaf turned forward or back, with its sound. */
  const turnPage = (step: 1 | -1): boolean => {
    if (!hall.turnPage(step)) return false;
    cue("page-turn");
    return true;
  };
  const take = (): boolean => {
    const s = state.current;
    // A second press while the book comes down: at once open before the eyes. Either way the press is spent here
    // (E must not fall through to the next shelf).
    if (s.taking) {
      if (performance.now() - s.takeAt > SAME_PRESS_MS && hall.skipTake()) { if (hostRef.current) hostRef.current.dataset.skipped = "true"; }
      return true;
    }
    if (s.ladder && !s.hover) {
      const rolled = hall.useLadder();
      if (rolled) cue("ladder");
      return rolled;
    }
    const id = s.hover;
    debug("take", id, s.taking, props.current.holding);
    if (!id || props.current.holding) return false;
    const item = props.current.catalogue.summary(id);
    if (!item) return false;
    s.taking = true;
    s.takeAt = performance.now();
    if (hostRef.current) hostRef.current.dataset.skipped = "";
    if (s.found) { hall.highlight(null); s.found = null; }
    cue("take-book");
    // The hall's book carries the reader's own first pages, laid out at the size they will be on screen.
    const text = room ? firstPages(item, props.current.library, pageSize(room, item)) : undefined;
    // The article is fetched as the book comes down; its pages are set in the book once it lies open in the hands.
    const article = props.current.loadArticle?.(id).catch(() => null) ?? Promise.resolve(null);
    void hall.take(id, text).then((rect) => {
      debug("taken", id, rect && [rect.x, rect.y, rect.width, rect.height]);
      s.taking = false;
      if (!rect || !hostRef.current) return;
      const box = hostRef.current.getBoundingClientRect();
      cue("book-open");
      s.share = -1;
      props.current.onTake(item, new DOMRect(rect.x + box.left, rect.y + box.top, rect.width, rect.height));
      if (document.pointerLockElement === hostRef.current) document.exitPointerLock();
      void article.then((loaded) => {
        if (loaded && hall.holding === id) hall.read(item.title, readingPassages(loaded));
      });
    });
    return true;
  };
  useImperativeHandle(ref, () => ({
    take,
    menuShown: () => state.current.chrome === "shown",
    hideMenu: () => { if (state.current.chrome !== "shown") return false; setChrome("hidden"); return true; },
    turn: turnPage,
  }), [hall, room]); // eslint-disable-line react-hooks/exhaustive-deps

  // The canvas lives here while the library is walked; the room holds the bar's state and the card.
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    hall.attach(host);
    setRoom(host.closest<HTMLElement>(".enc-room"));
    const observer = new ResizeObserver(() => hall.resize());
    observer.observe(host);
    return () => observer.disconnect();
  }, [hall]);

  // The reader's record on the books.
  useEffect(() => { hall.setLibrary(library); }, [hall, library]);

  // The hall's own book in the hands (taken here, not from the list): the hall stays behind it, held still.
  const holdingHere = !!holding && hall.holding === holding;
  // The music's "Now playing" keeps quiet while the hall is walked (and while its book is in the hands).
  useEffect(() => { quietNowPlaying("library-walk", active || holdingHere); }, [active, holdingHere]);
  useEffect(() => () => quietNowPlaying("library-walk", false), []);

  // The bar and shelves: away as the walk begins.
  useEffect(() => {
    if (!room) return;
    // With the hall's book in the hands they stay away, so nothing but the book comes forward.
    if (active || holdingHere) { state.current.chrome = "hidden"; room.dataset.walkChrome = "hidden"; state.current.movedAt = performance.now(); }
    else delete room.dataset.walkChrome;
    return () => { delete room.dataset.walkChrome; };
  }, [active, holdingHere, room]);

  // The book comes back to its shelf when the reader no longer holds it.
  const held = useRef<string | null>(null);
  useEffect(() => {
    if (holding) { held.current = holding; return; }
    if (held.current && hall.holding) { hall.putBack(); cue("book-return"); }
    held.current = null;
  }, [holding, active]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------------------------------------------------------------- moving the visitor: a walk or a blink
  const showPlace = (where: EncyclopediaShelf) => setPlace({ shelf: where, key: performance.now() });
  const travel = (move: Move) => {
    const s = state.current;
    s.target = null; s.glide = null; s.blink = null;
    const now = performance.now();
    const from = s.pose, to = { ...move.to, y: move.to.y ?? 0 };
    const distance = Math.hypot(to.x - from.x, to.z - from.z), turn = Math.abs(wrap(to.yaw - from.yaw));
    const climb = Math.abs((from.y ?? 0) - to.y) > 0.01;
    // Reduced motion: a cut. The hall not yet on screen (the reader was showing): already there, the hall fading in.
    if (props.current.reducedMotion) { s.pose = to; move.then?.(); return; }
    if (!props.current.active) { s.pose = to; s.blink = { to, start: -1, moved: true }; move.then?.(); return; }
    if (distance < GLIDE_MAX && !climb) {
      // Eased in and out, so the fastest is twice the mean: a mean of 1.5 m/s peaks at 3 m/s; turning at most ~70°/s.
      const ms = Math.max(600, (distance / 1.5) * 1000, (turn / 1.2) * 1000);
      s.glide = { from: { ...from }, to, start: now, ms, then: move.then };
      return;
    }
    s.blink = { to, start: now, moved: false, then: move.then };
  };

  // Another shelf chosen from the bar: the visitor goes to its section. A book asked for: to it, and it is marked.
  const lastShelf = useRef(shelf);
  const lastFind = useRef(find?.at ?? 0);
  useEffect(() => {
    const s = state.current;
    const wanted = find && find.at !== lastFind.current ? find : null;
    if (wanted) {
      lastFind.current = wanted.at;
      lastShelf.current = shelf;
      const to = hall.bookPose(wanted.id), item = props.current.catalogue.summary(wanted.id);
      if (!to || !item) return;
      if (s.found) hall.highlight(null);
      s.found = null;
      travel({ to, then: () => {
        hall.highlight(wanted.id, !props.current.reducedMotion);
        s.found = { id: wanted.id, x: to.x, z: to.z };
        s.lookBy = "place";
        showPlace(item.shelf);
      } });
      return;
    }
    if (!shelf || shelf === lastShelf.current) return;
    lastShelf.current = shelf;
    const target = shelf;
    travel({ to: hall.sectionPose(target), then: () => showPlace(target) });
  }, [shelf, hall, find?.at]); // eslint-disable-line react-hooks/exhaustive-deps

  // Arriving in the hall from the entrance: the section's name in the lower third.
  const arrived = useRef<LibraryHall | null>(null);
  useEffect(() => {
    if (!active || !shelf || arrived.current === hall) return;
    arrived.current = hall;
    showPlace(shelf);
  }, [active, hall, shelf]);
  useEffect(() => {
    if (!place) return;
    const timer = window.setTimeout(() => setPlace(null), PLACE_MS + 600);
    return () => window.clearTimeout(timer);
  }, [place]);

  // ---------------------------------------------------------------- the card under the reticle, clear of the shelves
  const placeTip = (x: number, y: number, centred: boolean) => {
    const card = tipRef.current, host = hostRef.current;
    if (!card || !host || !room) return;
    const roomBox = room.getBoundingClientRect(), hostBox = host.getBoundingClientRect();
    const ox = hostBox.left - roomBox.left, oy = hostBox.top - roomBox.top;
    const width = card.offsetWidth, height = card.offsetHeight;
    // Clear of the shelves on the left while they are shown at all, and of the hints along the foot.
    const nav = state.current.chrome !== "hidden" ? room.querySelector(".enc-nav")?.getBoundingClientRect() : null;
    const minX = nav && nav.width ? nav.right - roomBox.left + 12 : 16;
    const maxX = roomBox.width - width - 16;
    let left = centred ? ox + x - width / 2 : ox + x + 18;
    left = Math.max(minX, Math.min(maxX, left));
    let top = oy + y + (centred ? 26 : 18);
    if (top + height > roomBox.height - 96) top = oy + y - height - 18;
    card.style.transform = `translate(${Math.round(left)}px, ${Math.round(Math.max(8, top))}px)`;
  };
  useLayoutEffect(() => { if (tip) placeTip(tip.x, tip.y, tip.centred); }); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------------------------------------------------------------- the loop, input and the reticle, while the hall is shown
  useEffect(() => {
    const host = hostRef.current;
    if (!active || !host) return;
    const s = state.current;
    let raf = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden) { s.last = now; return; }
      const dt = s.last ? Math.min(0.1, (now - s.last) / 1000) : 0;
      s.last = now;
      const menu = s.chrome === "shown";
      // Gamepad: the left stick walks (its click hurries), the right looks, A takes, Y the list, Start the menu.
      let padX = 0, padY = 0, lookX = 0, lookY = 0, padA = false, padList = false, padStart = false, padL3 = false;
      for (const pad of connectedGamepads()) {
        if (!pad) continue;
        const dead = (v: number) => (Math.abs(v) < 0.18 ? 0 : v);
        padX += dead(pad.axes[0] ?? 0); padY += dead(pad.axes[1] ?? 0);
        lookX += dead(pad.axes[2] ?? 0); lookY += dead(pad.axes[3] ?? 0);
        padA ||= !!pad.buttons[0]?.pressed;
        padList ||= !!pad.buttons[3]?.pressed;
        padStart ||= !!pad.buttons[9]?.pressed;
        padL3 ||= !!pad.buttons[10]?.pressed;
      }
      if (padStart && !s.pad.start) { if (menu) setChrome("hidden"); else showMenu(); }
      if (padList && !s.pad.y && !menu) toList();
      s.pad.start = padStart; s.pad.y = padList;
      // With the menu shown, the menu's own poll moves through it: the sticks do not walk. Reading a book in the hands,
      // the visitor stands still: the menu's own input turns its leaves and puts it back.
      const readingHere = !!props.current.reading;
      if (menu || readingHere) { padX = padY = lookX = lookY = 0; padA = false; padL3 = false; }
      if (readingHere) { s.keys.clear(); s.target = null; }
      if (padL3 && !s.pad.l3) s.padHurry = true;
      s.pad.l3 = padL3;
      if (!padX && !padY) s.padHurry = false;
      const pose = s.pose;
      if (lookX || lookY) { s.centre = true; s.lookBy = "pad"; pose.yaw = wrap(pose.yaw - lookX * TURN * dt); pose.pitch = Math.max(-PITCH, Math.min(PITCH, pose.pitch - lookY * TURN * 0.7 * dt)); }
      // Keys.
      const k = s.keys;
      const forward = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0) - padY;
      const strafe = (k.has("KeyD") ? 1 : 0) - (k.has("KeyA") ? 1 : 0) + padX;
      const turn = (k.has("ArrowLeft") ? 1 : 0) - (k.has("ArrowRight") ? 1 : 0);
      const tilt = (k.has("KeyR") || k.has("PageUp") ? 1 : 0) - (k.has("KeyF") || k.has("PageDown") ? 1 : 0);
      if (turn) pose.yaw = wrap(pose.yaw + turn * TURN * 0.8 * dt);
      if (tilt) pose.pitch = Math.max(-PITCH, Math.min(PITCH, pose.pitch + tilt * PITCH_RATE * dt));
      const speed = k.has("ShiftLeft") || k.has("ShiftRight") || s.padHurry ? HURRY : WALK;
      let mx = 0, mz = 0;
      if (forward || strafe) {
        s.target = null; s.glide = null;
        if (padX || padY) s.lookBy = "pad";
        const len = Math.min(1, Math.hypot(forward, strafe));
        const angle = Math.atan2(strafe, forward);
        mx = -Math.sin(pose.yaw - angle) * speed * len;
        mz = -Math.cos(pose.yaw - angle) * speed * len;
      } else if (s.target) {
        const dx = s.target.x - pose.x, dz = s.target.z - pose.z, d = Math.hypot(dx, dz);
        if (d < 0.08) s.target = null;
        else { const v = Math.min(WALK, d * 3); mx = (dx / d) * v; mz = (dz / d) * v; }
      }
      // A blink: out in 150 ms, the new place, in over 200 ms.
      let shade = 0;
      if (s.blink) {
        // Moved while the reader was showing: the fade in starts with the hall's first frame.
        if (s.blink.start < 0) s.blink.start = now - BLINK.out;
        const t = now - s.blink.start;
        if (!s.blink.moved && t >= BLINK.out) {
          s.pose = { ...s.blink.to };
          s.blink.moved = true;
          s.blink.then?.();
        }
        if (t < BLINK.out) shade = t / BLINK.out;
        else if (t - BLINK.out < BLINK.in) shade = 1 - (t - BLINK.out) / BLINK.in;
        else s.blink = null;
      }
      if (blinkRef.current) blinkRef.current.style.opacity = shade.toFixed(3);
      const at = s.pose;
      if (s.glide) {
        const t = Math.min(1, (now - s.glide.start) / s.glide.ms), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const { from, to } = s.glide;
        const next = { x: from.x + (to.x - from.x) * e, z: from.z + (to.z - from.z) * e };
        const moved = Math.hypot(next.x - at.x, next.z - at.z);
        at.x = next.x; at.z = next.z;
        at.yaw = from.yaw + wrap(to.yaw - from.yaw) * e;
        at.pitch = from.pitch + (to.pitch - from.pitch) * e;
        at.y = (from.y ?? 0) * (1 - e);
        s.stride += moved;
        if (t >= 1) { const then = s.glide.then; s.glide = null; then?.(); }
      } else if (mx || mz) {
        const next = hall.step({ x: at.x, z: at.z, y: at.y ?? 0 }, { x: at.x + mx * dt, z: at.z + mz * dt });
        const moved = Math.hypot(next.x - at.x, next.z - at.z);
        if (s.target && moved < 1e-4) s.target = null;
        at.x = next.x; at.z = next.z; at.y = next.y;
        s.stride += moved;
        if (!props.current.reducedMotion) s.bob = Math.sin(s.stride * Math.PI * 1.35) * 0.018 * Math.min(1, moved / Math.max(1e-4, dt) / WALK);
      } else s.bob *= 0.85;
      if (s.stride > 0.72) { cue("step", { speed: (Math.hypot(mx, mz) || WALK) }); s.stride = 0; }
      // The aim assist: aimed by keys or a stick and not pitching now, the reticle settles on the nearest row.
      if (!tilt && !lookY && !s.glide && !s.blink && !s.drag && s.centre && (s.lookBy === "keys" || s.lookBy === "pad")) {
        const row = hall.rowPitch(at);
        if (row !== null) at.pitch += (row - at.pitch) * Math.min(1, dt * 6);
      }
      // Moving, still: the bar and shelves away, then back faint; the hints rest while moving.
      const moving = !!(mx || mz || turn || tilt || lookX || lookY || s.glide || s.blink || (s.drag && s.drag.moved > 4));
      if (moving) {
        if (!s.movingSince) s.movingSince = now;
        s.movedAt = now;
        if (s.chrome === "peek" || (s.chrome === "shown" && (mx || mz) && !(padX || padY))) setChrome("hidden");
      } else s.movingSince = 0;
      if (!moving && !readingHere && s.chrome === "hidden" && now - s.movedAt > IDLE_MS) setChrome("peek");
      const quiet = moving ? now - s.movingSince > HINTS_REST_MS : s.quiet && now - s.movedAt < IDLE_MS;
      if (quiet !== s.quiet) { s.quiet = quiet; if (rootRef.current) rootRef.current.dataset.quiet = String(quiet); }
      // A book shown on the shelf keeps its mark until the visitor walks away from it.
      if (s.found && Math.hypot(at.x - s.found.x, at.z - s.found.z) > 1.5) { hall.highlight(null); s.found = null; }
      // What is pointed at: the reticle's centre, or the pointer when it moves free.
      const free = !locked && s.pointer && !s.centre;
      const rect = host.getBoundingClientRect();
      const pick = free ? hall.pick((s.pointer!.x / rect.width) * 2 - 1, -(s.pointer!.y / rect.height) * 2 + 1) : hall.pick(0, 0);
      // While a book comes down, nothing else is offered (its neighbour would show through its empty place).
      const busy = s.taking || !!props.current.holding;
      const hover = pick.kind === "book" && !busy ? pick.id : null;
      const ladder = pick.kind === "ladder" && !busy;
      if (reticleRef.current) reticleRef.current.dataset.aim = hover || ladder ? "book" : pick.kind === "volume" ? "volume" : "none";
      if (hover !== s.hover || ladder !== s.ladder) {
        if (hover && hover !== s.hover) cue("hover");
        s.hover = hover;
        s.ladder = ladder;
        const item = hover ? props.current.catalogue.summary(hover) : undefined;
        setTip(item || ladder ? { item: item ?? null, x: free ? s.pointer!.x : rect.width / 2, y: free ? s.pointer!.y : rect.height / 2, centred: !free } : null);
      } else if ((hover || ladder) && free) placeTip(s.pointer!.x, s.pointer!.y, false);
      host.style.cursor = pick.kind === "book" || pick.kind === "ladder" ? "pointer" : pick.kind === "floor" ? "crosshair" : "grab";
      if (padA && !s.pad.a) take();
      s.pad.a = padA;
      hall.walk({ pose: at, time: now / 1000, bob: s.bob, hover: props.current.holding ? null : hover });
      // The reader's place in the article, as the leaves of the book in the hands turn (not reset by opening it).
      const read = hall.reading, readId = props.current.holding;
      if (read && readId && read.share !== s.share) { s.share = read.share; if (read.share > 0) props.current.onProgress?.(readId, read.share); }
      rememberPose({ ...at });
      // For checks: where the visitor stands, and the nearest books in view.
      host.dataset.pose = `${at.x.toFixed(2)},${at.z.toFixed(2)},${at.yaw.toFixed(3)},${at.pitch.toFixed(3)},${(at.y ?? 0).toFixed(2)}`;
      host.dataset.pick = pick.kind;
      host.dataset.ladder = hall.ladder.toFixed(2);
      host.dataset.hover = hover ?? "";
      host.dataset.holding = hall.holding ?? "";
      host.dataset.found = s.found?.id ?? "";
      host.dataset.blink = s.blink ? "true" : "";
      host.dataset.frameMs = hall.frameTime.toFixed(1);
      const stats = hall.stats();
      host.dataset.calls = String(stats.calls);
      host.dataset.triangles = String(stats.triangles);
      if (shelf) {
        // Only books the pointer can reach: not under the bar, the shelves or a card.
        const reachable = (x: number, y: number) => !!document.elementFromPoint(rect.left + x, rect.top + y)?.closest(".lib-walk-view");
        const near = props.current.catalogue.shelf(shelf).slice(0, 60).map((item) => ({ id: item.id, at: hall.screenOf(item.id) }))
          .filter((entry) => entry.at && entry.at.distance < 3.6 && reachable(entry.at.x, entry.at.y)).slice(0, 6).map((entry) => `${entry.id}@${Math.round(entry.at!.x)},${Math.round(entry.at!.y)}`);
        host.dataset.near = near.join(" ");
      }
    };
    raf = requestAnimationFrame(tick);

    // Keys: the walk's own, captured before the menu's; everything else goes on as before.
    const WALK_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight", "KeyR", "KeyF", "PageUp", "PageDown"]);
    const inChrome = (target: EventTarget | null) => target instanceof Element && !!target.closest(".enc-bar, .enc-nav");
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
      if (document.querySelector(".ob-stage")) return;
      // Reading the book in the hands: right and left (D and A, Page Down and Up, Space) turn its leaves; the walk's
      // other keys do nothing. Escape, Q and E reach the menu (put it back, turn back, turn on).
      if (props.current.reading) {
        const step = ["ArrowRight", "KeyD", "PageDown", "Space"].includes(event.code) ? 1 : ["ArrowLeft", "KeyA", "PageUp"].includes(event.code) ? -1 : 0;
        if (!step && !WALK_KEYS.has(event.code)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (step && !event.repeat) turnPage(step);
        return;
      }
      // Tab: the reader's own bookcase, the full path by keyboard (Tab then moves through it as anywhere else).
      if (event.code === "Tab" && !inChrome(document.activeElement)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        toList();
        return;
      }
      if (!WALK_KEYS.has(event.code)) return;
      // In the bar and shelves the arrows are theirs.
      if (inChrome(document.activeElement) && event.code.startsWith("Arrow")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.code.startsWith("Shift")) {
        s.centre = true;
        // Turning or tilting by keys is aiming by keys; walking keeps how the visitor last aimed.
        if (/^(Arrow(Left|Right)|KeyR|KeyF|Page)/u.test(event.code) || s.lookBy === "place") s.lookBy = "keys";
      }
      s.keys.add(event.code);
    };
    const onKeyUp = (event: KeyboardEvent) => { s.keys.delete(event.code); };
    const onBlur = () => s.keys.clear();
    // For checks only (window.__hallChecks set): stand the visitor somewhere.
    const onPlace = (event: Event) => {
      if (!(globalThis as { __hallChecks?: boolean }).__hallChecks) return;
      const to = (event as CustomEvent<WalkPose>).detail;
      s.glide = null; s.target = null; s.blink = null;
      s.lookBy = "place";
      s.pose = { ...s.pose, ...to };
    };
    window.addEventListener("crownfall:library-place", onPlace);
    // The pointer: hover and click on books, click the floor to walk there, drag to look; a click elsewhere holds the pointer.
    const onPointerMove = (event: PointerEvent) => {
      // Reading: the view stays on the book; a drag across it holds a leaf that follows the pointer, as the reader's own
      // book's does (Proofline): leftward turns on, rightward back, a leaf's turn over about half the view's width.
      if (props.current.reading) {
        if (!s.drag) return;
        s.drag.moved += Math.abs(event.movementX) + Math.abs(event.movementY);
        const dx = event.clientX - s.drag.x;
        if (!s.page && Math.abs(dx) < 8) return;
        const rect = host.getBoundingClientRect();
        const step: 1 | -1 = s.page?.step ?? (dx < 0 ? 1 : -1);
        const progress = Math.min(1, Math.max(0, (-step * dx) / (rect.width * 0.45)));
        const now = performance.now();
        if (hall.dragPage(step, progress)) {
          const dt = s.page ? Math.max(1, now - s.page.at) : 16;
          s.page = { step, progress, speed: s.page ? (progress - s.page.progress) / dt : 0, at: now };
        }
        return;
      }
      if (document.pointerLockElement === host) {
        s.lookBy = "mouse";
        s.pose.yaw = wrap(s.pose.yaw - event.movementX * LOOK);
        s.pose.pitch = Math.max(-PITCH, Math.min(PITCH, s.pose.pitch - event.movementY * LOOK));
        if (event.movementX || event.movementY) s.movedAt = performance.now();
        return;
      }
      const rect = host.getBoundingClientRect();
      s.centre = false;
      s.pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      if (s.drag && event.buttons) {
        const dx = event.clientX - s.drag.x, dy = event.clientY - s.drag.y;
        s.drag.moved += Math.abs(dx) + Math.abs(dy);
        s.drag.x = event.clientX; s.drag.y = event.clientY;
        if (s.drag.moved > 4) {
          s.lookBy = "mouse";
          s.pose.yaw = wrap(s.pose.yaw + dx * LOOK * 1.4);
          s.pose.pitch = Math.max(-PITCH, Math.min(PITCH, s.pose.pitch + dy * LOOK * 1.4));
          s.glide = null;
        }
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      // Reading: the drag stays with the book wherever the pointer goes.
      if (props.current.reading) { try { host.setPointerCapture(event.pointerId); } catch { /* no capture: the drag ends at the edge */ } }
      if (s.chrome === "shown") setChrome("hidden");
      s.drag = { x: event.clientX, y: event.clientY, moved: 0 };
    };
    const onPointerUp = (event: PointerEvent) => {
      if (event.button !== 0 || !s.drag) return;
      const dragged = s.drag.moved > 6;
      s.drag = null;
      if (dragged) return;
      // Reading: a dragged leaf let go turns on past two fifths of its way (or flicked on), else falls back.
      if (props.current.reading && s.page) {
        const page = s.page;
        s.page = null;
        const complete = page.progress > 0.4 || page.speed > 0.0015;
        hall.releasePage(complete);
        if (complete) cue("page-turn");
        return;
      }
      // Reading: a click on the right half turns on, on the left half back.
      if (props.current.reading) {
        const rect = host.getBoundingClientRect();
        turnPage(event.clientX - rect.left > rect.width / 2 ? 1 : -1);
        return;
      }
      if (document.pointerLockElement === host) { take(); return; }
      // A second click while a book comes down skips to it, wherever it lands.
      if (s.taking) { take(); return; }
      const rect = host.getBoundingClientRect();
      const pick = hall.pick(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      if (pick.kind === "book") { s.hover = pick.id; take(); return; }
      if (pick.kind === "ladder") { s.hover = null; s.ladder = true; take(); return; }
      if (pick.kind === "floor") { s.target = { x: pick.x, z: pick.z }; s.glide = null; return; }
      host.requestPointerLock?.()?.catch?.(() => { /* look by dragging instead */ });
    };
    const onLock = () => { const on = document.pointerLockElement === host; setLocked(on); if (on) { s.centre = true; s.lookBy = "mouse"; } };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("blur", onBlur);
    host.addEventListener("pointermove", onPointerMove);
    host.addEventListener("pointerdown", onPointerDown);
    host.addEventListener("pointerup", onPointerUp);
    document.addEventListener("pointerlockchange", onLock);
    return () => {
      cancelAnimationFrame(raf);
      s.last = 0;
      s.keys.clear();
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("crownfall:library-place", onPlace);
      host.removeEventListener("pointermove", onPointerMove);
      host.removeEventListener("pointerdown", onPointerDown);
      host.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("pointerlockchange", onLock);
      if (document.pointerLockElement === host) document.exitPointerLock();
    };
  }, [active, hall, locked, shelf, room]); // eslint-disable-line react-hooks/exhaustive-deps

  const marker = tip?.item ? getCanonMarker(tip.item.canonStatus, CHRONICLES_CONTENT_POLICY) : null;
  const label = tip?.item ? CHRONICLE_LABELS[tip.item.label] : null;
  // The card renders at the room's level, over the bar and shelves, placed clear of them (placeTip).
  const card = active && tip && room ? createPortal(<div ref={tipRef} className={`lib-walk-tip${tip.centred ? " is-centred" : ""}${tip.item ? "" : " is-ladder"}`} role="status">
    {tip.item ? <>
      <p className="lib-walk-tip-kicker">{SHELF_TITLES[tip.item.shelf]} · {categoryTitle(tip.item.category)}</p>
      <p className="lib-walk-tip-title">{tip.item.title}</p>
      <p className="lib-walk-tip-meta">{label && <span className={`chronicles-label chronicles-label--${tip.item.label}`}>{label.name}</span>}{marker && <span className="lib-walk-tip-marker">{marker}</span>}</p>
      <p className="lib-walk-tip-act"><span className="lib-walk-key" aria-hidden="true">{device === "keyboard" ? <InputPrompt action="nextTab" /> : <InputPrompt action="select" />}</span>{COPY.walkTake}</p>
    </> : <>
      <p className="lib-walk-tip-kicker">{LADDER_PROMPT.kicker}</p>
      <p className="lib-walk-tip-title">{LADDER_PROMPT.title}</p>
      <p className="lib-walk-tip-act">{LADDER_PROMPT.act}</p>
    </>}
  </div>, room) : null;
  return <div ref={rootRef} className={`lib-walk${active ? " is-active" : ""}${locked ? " is-locked" : ""}${holdingHere ? " is-holding" : ""}${reading ? " is-reading" : ""}${reducedMotion ? " is-still" : ""}`}
    aria-hidden={!active} data-device={device === "keyboard" ? "keyboard" : "gamepad"} data-quiet="false">
    <div ref={hostRef} className="lib-walk-view" data-walk="" />
    {active && <>
      <div className="lib-walk-scrim" aria-hidden="true" />
      {!reading && <span ref={reticleRef} className={`lib-walk-reticle${tip ? " is-on" : ""}`} data-aim="none" aria-hidden="true" />}
      {!reading && card}
      {!reading && place && <p key={place.key} className="lib-walk-place" role="status">
        <span className="lib-walk-place-name">{SHELF_TITLES[place.shelf]}</span>
        <span className="lib-walk-place-dot" aria-hidden="true">·</span>
        <span className="lib-walk-place-count">{COPY.walkVolumes(catalogue.shelf(place.shelf).length)}</span>
      </p>}
      <div className="lib-walk-hints">
        <span className="lib-walk-hint-list" aria-hidden="true">{reading ? <ReadingHints device={device} /> : <Hints device={device} />}</span>
        {!reading && <button type="button" className="enc-chip lib-walk-list" onClick={toList}>
          <span className="lib-walk-key" aria-hidden="true">{device === "keyboard" ? "Tab" : PAD_GLYPHS[device].list}</span>{COPY.walkList}
        </button>}
      </div>
    </>}
    <div ref={blinkRef} className="lib-walk-blink" aria-hidden="true" />
  </div>;
});
