// The entrance to the Chronicles Library (shared/chronicles/encyclopedia/entrance.ts). Opening the
// encyclopedia is walking into a library: the archive dims, two carved doors stand closed under a
// lintel bearing the library's name, they swing inward on lamplight and drifting dust, the hall of
// bookcases lies beyond with its lamps lit one by one as the view goes in, and the shelf that was
// asked for comes forward and becomes the bookcase, the reader's controls fading in around it.
// Leaving closes the doors on the hall before the archive returns.
//
// The full and short walks are drawn in real time (hall/, three.js) when the hall was built ahead of the
// click; otherwise, and always for the gentle and still styles, in CSS 3D and inline SVG (entrance-art.ts).
// Both run on the shared clock: every frame asks entranceAt(style, elapsed) where it stands. The reader is mounted
// underneath from the first frame, so the end state is the reader exactly as it lays itself out;
// the entrance only veils it, then leaves the DOM. Any click, key, Escape or gamepad press goes
// straight in. In a headset (`gentle`) nothing travels toward the visitor: the doors open, the
// lamps light and the reader fades in where the doors stood; when the Quest app draws the library around the
// visitor (`immersive`, from the embedded VR menu's `immersiveLibrary`), this reader skips its own doors.
//
// The library's sound (entrance-audio.ts) lives here too, on the menu's effects bus: the entrance's sheet as each
// run starts (immersive runs included: in the headset this bus is the one sounding), cut short by a skip; the hall's
// ambience while the visitor is in the library; footsteps and books from the hall's cues (`crownfall:library-cue`);
// and, in the headset, the Quest room's book sounds sent over the bridge (`librarySound`).
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { bookLook, sortBooks } from "../../../../shared/chronicles/encyclopedia/books";
import { ENCYCLOPEDIA_SHELVES, type EncyclopediaCatalogue } from "../../../../shared/chronicles/encyclopedia/catalogue";
import {
  doorSwing, entranceAt, entranceStyle, entranceTiming, EXIT_TIMING, lampsLit, swingStart, type EntranceFrame, type EntranceRunTiming, type EntranceStyle,
} from "../../../../shared/chronicles/encyclopedia/entrance";
import { ENCYCLOPEDIA_COPY as COPY, SHELF_TITLES } from "../../../../shared/chronicles/encyclopedia/interface";
import type { EncyclopediaPage } from "../../../../shared/chronicles/encyclopedia/navigation";
import type { EncyclopediaShelf, EncyclopediaSummary } from "../../../../shared/chronicles/encyclopedia/types";
import { InputPrompt } from "../../InputPrompt";
import type { ThreeLevelQuality as Quality } from "../../settings-types";
import { deviceArt } from "./art";
import { Spine } from "./Bookcase";
import { bayArt, doorArt, doorBackArt, endWallArt, facadeArt, lanternArt, prewarmEntranceArt, ribArt } from "./entrance-art";
import { libraryCueAction, walkPace, WALK_STOP_AFTER } from "../../../../shared/chronicles/encyclopedia/entrance-cues";
import type { EmbeddedLibrarySound } from "../../../../shared/play/embedded-vr-menu";
import { useEntranceAudio, type EntranceAudioOutput } from "./entrance-audio";
import { WALK_CUE_EVENT } from "./LibraryWalk";
import { adoptWalk, disposeHalls, hallStatus, onHallStatus, prepareHall, releaseHall, rememberWanted, returnWalk, takeHall, walkState, type LibraryHall } from "./hall";
import "./Library.css";
import "./Entrance.css";

export interface LibraryEntranceHandle {
  /** Goes straight in: true when an entrance was playing (the press is spent on it). */
  skip(): boolean;
  /** The doorway is near the pointer or has focus: build the hall now if it is not built. */
  prewarm(): void;
  /** A sound of the Quest's immersive room, sent over the embedded VR menu's bridge (played on this app's bus). */
  librarySound(sound: EmbeddedLibrarySound): void;
}

interface LibraryEntranceProps {
  /** Whether the reader is open: true plays the entrance, false the doors closing. */
  readonly reading: boolean;
  readonly page: EncyclopediaPage;
  readonly catalogue: EncyclopediaCatalogue;
  /** The Chronicles screen: the reader (.enc-room) is found inside it. */
  readonly screen: RefObject<HTMLElement | null>;
  readonly reducedMotion: boolean;
  readonly projected: boolean;
  /** The menu's quality and render scale, as the archive's stage takes them. */
  readonly quality?: Quality;
  readonly renderScale?: number;
  /** Whether an entrance (or the doors closing) is on screen, so the archive's stage can rest. */
  readonly onPlaying?: (playing: boolean) => void;
  /** The menu's sound-effects bus (useMenuAudio's `effectsOutput`); without it the library is silent. */
  readonly effectsOutput?: EntranceAudioOutput;
  /** False while the menu is paused (the headset's Pause): the ambience and footsteps stand down. */
  readonly active?: boolean;
  /** The Quest app draws the doors and the room around the visitor: no doors here, only their sound. */
  readonly immersive?: boolean;
}

interface Run {
  readonly id: number; readonly mode: "enter" | "exit"; readonly style: EntranceStyle; readonly shelf: EncyclopediaShelf;
  /** The real-time hall that draws this run, or null for the CSS doors. */
  readonly hall: LibraryHall | null;
  /** The run's own phase lengths (the hall times its walk by distance, and cuts the short style on a flare). */
  readonly timing?: EntranceRunTiming;
}

// The full walk is played once a session; later openings are short.
const SESSION_KEY = "crownfall.chronicles.library-entered";
let enteredThisSession = false;
const enteredBefore = () => {
  if (enteredThisSession) return true;
  try { return window.sessionStorage.getItem(SESSION_KEY) === "1"; } catch { return false; }
};
const markEntered = () => {
  enteredThisSession = true;
  try { window.sessionStorage.setItem(SESSION_KEY, "1"); } catch { /* the module flag still holds */ }
};

// ---------------------------------------------------------------- the hall, in world units
// The eye at (0, 0) looks down -z; the floor is y = 430; the doorway is 500 wide and 680 tall.
const P = 1000;          // perspective
const FLOOR = 430;
const Z0 = -40;          // the first arch, just inside the doorway
const BAY = 440;         // a bay's length along the hall
const SIDE = 600;        // the bookcase walls, either side of the aisle
const CASE = { w: 800, h: 600, y: 130 } as const; // the bookcase asked for, on the end wall
const DESIGN = { h: 900 } as const;
/** Bays down the hall: fewer where the view never goes in (a headset, and the doors closing). */
const bayCount = (style: EntranceStyle, mode: "enter" | "exit") => (style === "gentle" || mode === "exit" ? 4 : 8);
/** The longest step the clock takes in one frame: a slow frame slows the entrance rather than skipping it. */
const MAX_STEP = 64;
const endZ = (bays: number) => Z0 - BAY * bays - 10;
const SPINE_SCALE = 0.8;
const CROWN = 78;        // the case's carved crown, above its shelves

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** The shelf a page belongs to; pages of no shelf go in to the shared history. */
function shelfOf(page: EncyclopediaPage, catalogue: EncyclopediaCatalogue): EncyclopediaShelf {
  if (page.kind === "portal" || page.kind === "category") return page.shelf;
  if (page.kind === "article") return catalogue.summary(page.id)?.shelf ?? "shared";
  return "shared";
}

/**
 * A plane centred at (x, y, z), `w` by `h` in world units. `res` lays it out at that fraction of its
 * size and scales it back up: a 3D plane's picture is drawn at its laid-out size, so half size costs
 * a quarter of the memory (and twice the size keeps text sharp as it comes close).
 */
const place = (x: number, y: number, z: number, w: number, h: number, after = "", res = 1) => ({
  left: (-w * res) / 2, top: (-h * res) / 2, width: w * res, height: h * res,
  transform: `translate3d(${x}px, ${y}px, ${z}px)${after ? ` ${after}` : ""}${res !== 1 ? ` scale(${1 / res})` : ""}`,
});
interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
/** A plane showing the `part` of a picture drawn over `full` (both in world units), facing the view at depth z. */
const crop = (art: string, full: Box, part: Box, z: number, res: number) => ({
  ...place(part.x + part.w / 2, part.y + part.h / 2, z, part.w, part.h, "", res),
  backgroundImage: art,
  backgroundSize: `${full.w * res}px ${full.h * res}px`,
  backgroundPosition: `${(full.x - part.x) * res}px ${(full.y - part.y) * res}px`,
});
const FACADE: Box = { x: -1300, y: -900, w: 2600, h: 1460 };
const RIB: Box = { x: -630, y: -1010, w: 1260, h: 1440 };

/** A lantern and the halo it throws, facing the view. */
function Lamp({ x, y, z, lamp, lit, outside }: { x: number; y: number; z: number; lamp?: number; lit?: boolean; outside?: boolean }) {
  const role = outside ? "lantern" : lamp !== undefined ? "lamp" : undefined;
  const state = `${lit ? " is-lit" : ""}${outside ? " is-outside" : ""}`;
  return <>
    <div className={`ent-plane ent-halo${state}`} data-e={role} data-lamp={lamp} data-z={z} style={place(x, y, z - 1, 320, 320, "", 0.5)} />
    <div className={`ent-plane ent-lantern${state}`} data-e={role} data-lamp={lamp} data-z={z} style={{ ...place(x, y, z, 56, 100), backgroundImage: lanternArt() }}>
      <span className="ent-lamp-flame" />
    </div>
  </>;
}

/** Everything a frame sets. */
interface Pose {
  veil: number; scene: number; swing: number; seam: number; lanterns: boolean; spill: number; dust: number;
  camX: number; camY: number; camZ: number; lit: number; overlay: number;
  room: number; ui: number; main: number; archive: boolean;
  /** The lamps as a continuous count (lit = its floor) and the wall lanterns' level, for the real-time hall. */
  glow: number; lanternLevel: number;
}

/** The camera's journey for one run, measured against the reader's page. */
interface Journey { hallEnd: number; arrive: number; centre: { x: number; y: number }; target: { x: number; y: number }; scale: number }

function measureJourney(root: HTMLElement, room: HTMLElement | null, bays: number, scale: number): Journey {
  const box = root.getBoundingClientRect();
  const centre = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  const main = room?.querySelector<HTMLElement>(".enc-main")?.getBoundingClientRect();
  const shelf = room?.querySelector<HTMLElement>(".enc-main .bookcase")?.getBoundingClientRect();
  const caseZ = endZ(bays) + 4;
  // On arriving, the case's shelves cover the reader's bookcase (or its page, where there is none).
  let fit = 1.4, target = centre;
  if (shelf && shelf.width > 0) {
    fit = shelf.width / (scale * CASE.w);
    const top = shelf.top - CROWN * fit * scale;
    target = { x: shelf.left + shelf.width / 2, y: top + (CASE.h * fit * scale) / 2 };
  } else if (main && main.width > 0) {
    fit = Math.min(main.width / (scale * CASE.w), main.height / (scale * CASE.h));
    target = { x: main.left + main.width / 2, y: main.top + main.height / 2 };
  }
  fit = Math.min(3, Math.max(0.6, fit));
  const arrive = P - P / fit - caseZ;
  // At the end of the hall the case stands a quarter larger than drawn, always short of where it arrives.
  const hallEnd = Math.min(P - P / 1.25 - caseZ, arrive - 80);
  return { hallEnd, arrive, centre, target, scale };
}

function enterPose(style: EntranceStyle, frame: EntranceFrame, lamps: number, journey: Journey): Pose {
  const { phase, progress: p } = frame;
  const moving = style === "full" || style === "short";
  const pose: Pose = {
    veil: 1, scene: 1, swing: 0, seam: 0, lanterns: true, spill: 0, dust: 0,
    camX: 0, camY: 0, camZ: 0, lit: 0, overlay: 1, room: 0, ui: 0, main: moving ? 0 : 1, archive: false, glow: 0, lanternLevel: 1,
  };
  if (style === "still") {
    // A cross-fade over the archive: nothing moves.
    return { ...pose, veil: 0, scene: 0, lanterns: false, overlay: 0, room: smooth(p), ui: 1, main: 1, archive: true };
  }
  if (phase === "doors") {
    pose.veil = smooth(seg(p, 0, 0.5)) * 0.92;
    pose.scene = easeOut(seg(p, 0.18, 0.85));
    pose.seam = seg(p, 0.35, 0.95);
    pose.lanterns = p > 0.3;
    pose.lanternLevel = smooth(seg(p, 0.22, 0.42));
    pose.camZ = moving ? lerp(-110, 0, easeOut(p)) : 0;
    pose.archive = true;
    return pose;
  }
  if (phase === "open") {
    const swing = doorSwing(seg(p, swingStart(style), 1));
    pose.swing = swing;
    pose.seam = 1 - seg(p, 0.08, 0.45);
    pose.spill = smooth(seg(p, 0.04, 0.55));
    pose.dust = seg(p, 0.12, 0.6);
    pose.camZ = moving ? lerp(0, 140, easeInOut(p)) : 0;
    pose.lit = moving ? Math.min(1, lampsLit(lamps, 0)) : lampsLit(lamps, seg(p, 0.3, 1));
    pose.glow = moving ? pose.lit : Math.min(lamps, seg(p, 0.3, 1) * (lamps + 1));
    return pose;
  }
  if (phase === "hall") {
    const e = easeInOut(p);
    pose.swing = 1;
    pose.camZ = lerp(140, journey.hallEnd, e);
    pose.spill = 1 - seg(e, 0, 0.22);
    pose.dust = 1 - seg(e, 0.08, 0.4);
    // The lamps light a little ahead of the view, so it always goes in toward lit shelves.
    pose.lit = lampsLit(lamps, Math.min(1, easeOut(p) * 1.12));
    pose.glow = Math.min(lamps, Math.min(1, easeOut(p) * 1.12) * (lamps + 1));
    return pose;
  }
  // Arrive: the shelf comes forward and becomes the bookcase; the reader's controls fade in.
  pose.swing = 1;
  pose.lit = lamps;
  pose.glow = lamps;
  pose.room = 1;
  if (moving) {
    const e = easeInOut(seg(p, 0, 0.8));
    pose.camZ = lerp(journey.hallEnd, journey.arrive, e);
    pose.overlay = 1 - smooth(seg(p, 0.42, 1));
    pose.ui = smooth(seg(p, 0.5, 1));
    pose.main = easeOut(seg(p, 0.35, 1));
  } else {
    pose.overlay = 1 - smooth(seg(p, 0.1, 0.9));
    pose.ui = smooth(seg(p, 0.35, 1));
  }
  return pose;
}

/** Leaving: the doors swing shut on the lit hall, light shows at the seam, then the archive. */
function exitPose(style: EntranceStyle, t: number, lamps: number): Pose {
  const pose: Pose = {
    veil: 1, scene: 1, swing: 1, seam: 0, lanterns: true, spill: 0, dust: 0,
    camX: 0, camY: 0, camZ: 0, lit: lamps, overlay: 1, room: 0, ui: 0, main: 1, archive: true, glow: lamps, lanternLevel: 1,
  };
  if (style === "still") return { ...pose, scene: 0, lanterns: false, overlay: 1 - smooth(t) };
  const shut = doorSwing(seg(t, 0, 0.62));
  pose.swing = 1 - shut;
  pose.spill = 1 - shut;
  pose.seam = shut >= 0.98 ? 1 - seg(t, 0.72, 1) * 0.6 : 0;
  pose.dust = seg(t, 0.55, 0.7) * (1 - seg(t, 0.8, 1));
  pose.overlay = 1 - smooth(seg(t, 0.68, 1));
  return pose;
}

// Motes of dust in the light, placed once.
const MOTES = Array.from({ length: 30 }, (_, i) => {
  const r = (k: number) => ((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
  return { x: -280 + r(1) * 560, y: -180 + r(2) * 620, size: 1.6 + r(3) * 3.2, drift: 8 + r(4) * 14, delay: -r(5) * 9, duration: 6 + r(6) * 7 };
});

export const LibraryEntrance = forwardRef<LibraryEntranceHandle, LibraryEntranceProps>(function LibraryEntrance({ reading, page, catalogue, screen, reducedMotion, projected, quality = "medium", renderScale = 100, onPlaying, effectsOutput, active = true, immersive = false }, ref) {
  const sound = useEntranceAudio(effectsOutput);
  const [run, setRun] = useState<Run | null>(null);
  const runs = useRef(0);
  const was = useRef(false);
  const finishRef = useRef<(() => void) | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef(page);
  pageRef.current = page;
  const onPlayingRef = useRef(onPlaying);
  onPlayingRef.current = onPlaying;
  // The real-time library is for the desktop screen: the headset's projected reader keeps the CSS doors and the
  // reader's bookcase. With reduced motion the doors cross-fade, and the hall is walked without easing or bob.
  const hallWanted = !projected;
  const wanted = useRef({ quality, renderScale, catalogue, reducedMotion });
  wanted.current = { quality, renderScale, catalogue, reducedMotion };

  // The doors' pictures are drawn while the archive is idle, ahead of the first opening.
  useEffect(() => {
    if (reducedMotion) return;
    const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 400));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const handle = idle(() => prewarmEntranceArt());
    return () => cancel(handle);
  }, [reducedMotion]);

  // The hall is built while nothing plays: on idle after Chronicles opens, and again after every run (which
  // released the last one). Its state is on the screen for checks (data-library-hall).
  useEffect(() => { rememberWanted(wanted.current); }, [quality, renderScale, catalogue, reducedMotion]);
  // With reduced motion the walk is asked for from the reader, and the hall is built then (walkWhenReady).
  useEffect(() => {
    if (!hallWanted || reducedMotion || run || walkState().hall) return;
    const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 600));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const handle = idle(() => prepareHall(wanted.current), { timeout: 2500 });
    return () => cancel(handle);
  }, [hallWanted, run, quality, renderScale, catalogue, reducedMotion]);
  useEffect(() => {
    const host = screen.current;
    if (!host) return;
    const show = (status: string) => { host.dataset.libraryHall = hallWanted ? status : "off"; };
    show(hallStatus());
    const stop = onHallStatus(show);
    return () => { stop(); delete host.dataset.libraryHall; };
  }, [hallWanted, screen]);
  useEffect(() => () => disposeHalls(), []);

  // ---------------------------------------------------------------- sound
  // The clips are fetched as the Chronicles screen shows (decoded once the menu's audio is unlocked by a gesture).
  useEffect(() => { sound.preload(); }, [sound]);
  // The hall's ambience while the visitor is in the library; leaving (or a pause) fades it and stops the steps.
  const inLibrary = reading && active;
  useEffect(() => {
    sound.ambience(inLibrary);
    if (!inLibrary) sound.walk(0);
  }, [sound, inLibrary]);
  useEffect(() => () => sound.ambience(false), [sound]);
  // The hall's cues: a step (with its speed, metres a second) keeps the footsteps going at that pace until the steps
  // stop coming; a book taken, opened, put back or pointed at sounds at once.
  useEffect(() => {
    let stop = 0;
    const onCue = (event: Event) => {
      const detail = (event as CustomEvent<{ cue?: unknown; speed?: unknown; pace?: unknown } | null>).detail ?? {};
      if (detail.cue === "step") {
        const pace = typeof detail.pace === "number" ? Math.min(1, Math.max(0, detail.pace)) : walkPace(typeof detail.speed === "number" ? detail.speed : 0);
        sound.walk(pace);
        window.clearTimeout(stop);
        stop = window.setTimeout(() => sound.walk(0), WALK_STOP_AFTER);
        return;
      }
      const action = libraryCueAction(detail.cue);
      if (action) sound.book(action);
    };
    window.addEventListener(WALK_CUE_EVENT, onCue);
    return () => { window.removeEventListener(WALK_CUE_EVENT, onCue); window.clearTimeout(stop); sound.walk(0); };
  }, [sound]);

  // The reader opening or closing starts the entrance or the doors closing, before the first paint.
  useLayoutEffect(() => {
    if (reading === was.current) return;
    was.current = reading;
    const before = enteredBefore();
    const style = entranceStyle({ reducedMotion, headset: projected, enteredBefore: reading ? before : true });
    if (reading) markEntered();
    sound.start(style, reading ? "enter" : "exit");
    // In the headset's immersive library the Quest app draws the doors and the room: the reader comes in at once.
    if (immersive) return;
    runs.current += 1;
    // The walk in takes the hall only if it is already built: the click never waits for one. With reduced motion the
    // doors cross-fade onto the hall at once. Leaving, the walk gives the hall back for the doors to close on it.
    const shelf = shelfOf(pageRef.current, catalogue);
    const moving = style === "full" || style === "short";
    let hall: LibraryHall | null = null;
    if (reading && hallWanted) {
      // With reduced motion the doors cross-fade onto the reader's bookcase; the hall is walked only when asked.
      hall = moving ? takeHall(quality, renderScale, catalogue) : null;
    } else if (!reading) {
      hall = returnWalk();
      if (hall && !moving) { releaseHall(hall); hall = null; }
    }
    // The hall's walk is timed by its distance (and the short style cut on a flare): the clock and the sound follow it.
    // Its sheet takes the style's place before anything of it has sounded (a start cuts what has not begun).
    const timing = hall && reading && moving ? hall.plan({ mode: "enter", style, shelf }) : undefined;
    if (timing) sound.start(style, "enter", timing);
    setRun({ id: runs.current, mode: reading ? "enter" : "exit", style, shelf, hall, timing });
  }, [reading]); // eslint-disable-line react-hooks/exhaustive-deps

  useImperativeHandle(ref, () => ({
    skip() {
      if (!run) return false;
      finishRef.current?.();
      return run.mode === "enter";
    },
    prewarm() {
      if (hallWanted && !reducedMotion && !run && !walkState().hall) prepareHall(wanted.current);
    },
    librarySound(command) {
      if ("skip" in command) sound.skip();
      else sound.book(command.book, command.place);
    },
  }), [run, hallWanted, reducedMotion, sound]);
  useEffect(() => {
    onPlayingRef.current?.(!!run);
  }, [run]);

  const bays = run ? bayCount(run.style, run.mode) : 8;
  const lamps = bays + 1;

  // The books: the shelf asked for stands on the end wall as the bookcase shows it; the hall's
  // bays carry the other shelves' books.
  const caseRows = useMemo(() => {
    if (!run || run.style === "still") return [];
    const books = sortBooks(catalogue.shelf(run.shelf), "category");
    const rows: EncyclopediaSummary[][] = [];
    const room = (CASE.w - 52) / SPINE_SCALE - 40;
    let index = 0;
    for (let r = 0; r < 2; r++) {
      const row: EncyclopediaSummary[] = [];
      let used = 0;
      while (index < books.length) {
        const width = bookLook(books[index]).width;
        if (used + width + 3 > room) break;
        row.push(books[index]); used += width + 3; index++;
      }
      rows.push(row);
    }
    return rows;
  }, [run, catalogue]);
  const bayShelves = useMemo(() => {
    if (!run) return [];
    const others = ENCYCLOPEDIA_SHELVES.filter((shelf) => shelf !== run.shelf && catalogue.shelf(shelf).length > 0);
    const list = others.length ? others : [run.shelf];
    return Array.from({ length: bays }, (_, k) => [list[(k * 2) % list.length], list[(k * 2 + 1) % list.length]] as const);
  }, [run, catalogue, bays]);

  // ---------------------------------------------------------------- the clock
  useLayoutEffect(() => {
    const root = rootRef.current, host = screen.current;
    if (!run || !root || !host) return;
    const room = host.querySelector<HTMLElement>(".enc-room");
    const q = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-e="${name}"]`);
    const all = (name: string) => [...root.querySelectorAll<HTMLElement>(`[data-e="${name}"]`)];
    const world = q("world"), cameras = all("camera"), veil = q("veil");
    const doors = all("door"), seam = all("seam"), spill = all("spill"), dust = q("dust"), lanterns = all("lantern");
    const facade = all("facade");
    const lampEls = all("lamp");
    const depthEls = [...root.querySelectorAll<HTMLElement>("[data-z]")].map((element) => ({ element, z: Number(element.dataset.z), lamp: Number(element.dataset.lamp ?? -1) }));
    // The world is drawn in design units, scaled so the front fits the height (and the doorway the width).
    const fitWorld = () => {
      const box = root.getBoundingClientRect();
      const value = Math.max(0.2, Math.min(box.height / DESIGN.h, box.width / 700));
      if (world) {
        const w = box.width / value, h = box.height / value;
        Object.assign(world.style, { width: `${w}px`, height: `${h}px`, marginLeft: `${-w / 2}px`, marginTop: `${-h / 2}px`, transform: `scale(${value})` });
      }
      return value;
    };
    let scale = fitWorld();
    let journey = measureJourney(root, room, bays, scale);
    const caseZ = endZ(bays) + 4;

    // The reader is laid out underneath from the start, veiled until the entrance gives way to it.
    // The reader's own parts, styled inline while the entrance plays (React sets no style on them) and
    // handed back exactly as they were. Each value is written only when it changes.
    const readerParts = run.mode === "enter" && room ? {
      room, main: room.querySelector<HTMLElement>(":scope > .enc-main"),
      top: [...room.querySelectorAll<HTMLElement>(":scope > .enc-bar, :scope > .enc-pager")],
      left: [...room.querySelectorAll<HTMLElement>(":scope > .enc-nav")],
      right: [...room.querySelectorAll<HTMLElement>(":scope > .enc-aside")],
    } : null;
    const saved = new Map<HTMLElement, string | null>();
    const write = (element: HTMLElement | null, property: "opacity" | "transform", value: string) => {
      if (!element) return;
      if (!saved.has(element)) saved.set(element, element.getAttribute("style"));
      if (element.style[property] !== value) element.style[property] = value;
    };
    const unstyled = <T,>(measure: () => T): T => {
      const main = readerParts?.main;
      const before = main?.style.transform ?? "";
      if (main) main.style.transform = "";
      const value = measure();
      if (main) main.style.transform = before;
      return value;
    };
    if (readerParts) room!.dataset.entering = "";
    host.dataset.entrance = run.mode === "enter" ? "doors" : "leaving";

    // The real-time hall: its canvas goes in the entrance; arriving, it is handed to the walk.
    const hall = run.hall;
    let lost = false, handed = false;
    if (hall && (run.style === "full" || run.style === "short")) {
      hall.onFailure = () => { lost = true; finish(); };
      hall.attach(q<HTMLElement>("hall") ?? root);
      hall.begin({ mode: run.mode, style: run.style, shelf: run.shelf });
      root.dataset.inscription = hall.inscription;
      root.dataset.quality = hall.quality;
    }

    let elapsed = 0, last = -1, raf = 0, archive = false, lastLit = -1, lastPhase = "", over = false;
    const apply = (pose: Pose, phase: string) => {
      if (phase !== lastPhase) { lastPhase = phase; root.dataset.phase = phase; if (run.mode === "enter") host.dataset.entrance = phase; }
      // Walking in, the hall stays on screen to the end and becomes the library: nothing fades out over it.
      root.style.opacity = hall && run.mode === "enter" ? "1" : String(pose.overlay);
      if (veil) veil.style.opacity = String(pose.veil);
      if (pose.archive !== archive) {
        archive = pose.archive;
        if (archive) host.dataset.entranceArchive = ""; else delete host.dataset.entranceArchive;
      }
      if (room && run.mode === "enter") {
        const ui = pose.ui, rest = 1 - ui;
        write(readerParts?.room ?? null, "opacity", pose.room < 1 ? pose.room.toFixed(3) : "");
        for (const element of readerParts?.top ?? []) { write(element, "opacity", ui < 1 ? ui.toFixed(3) : ""); write(element, "transform", rest > 0 ? `translate3d(0, ${(-12 * rest).toFixed(2)}px, 0)` : ""); }
        for (const element of readerParts?.left ?? []) { write(element, "opacity", ui < 1 ? ui.toFixed(3) : ""); write(element, "transform", rest > 0 ? `translate3d(${(-18 * rest).toFixed(2)}px, 0, 0)` : ""); }
        for (const element of readerParts?.right ?? []) { write(element, "opacity", ui < 1 ? ui.toFixed(3) : ""); write(element, "transform", rest > 0 ? `translate3d(${(18 * rest).toFixed(2)}px, 0, 0)` : ""); }
        write(readerParts?.main ?? null, "transform", pose.main < 1 ? `scale(${(0.965 + 0.035 * pose.main).toFixed(4)})` : "");
      }
      if (!cameras.length) return;
      // On arriving, the bookcase's centre glides to the reader's page while the view goes in.
      let { camX, camY } = pose;
      if (run.mode === "enter" && (run.style === "full" || run.style === "short") && phase === "arrive") {
        const k = P / (P - (caseZ + pose.camZ));
        const k0 = P / (P - (caseZ + journey.hallEnd));
        const e = clamp((pose.camZ - journey.hallEnd) / Math.max(1, journey.arrive - journey.hallEnd));
        const fromY = journey.centre.y + journey.scale * k0 * CASE.y;
        const x = lerp(journey.centre.x, journey.target.x, e), y = lerp(fromY, journey.target.y, e);
        camX = (x - journey.centre.x) / (journey.scale * k);
        camY = (y - journey.centre.y) / (journey.scale * k) - CASE.y;
      }
      const view = `translate3d(${camX.toFixed(2)}px, ${camY.toFixed(2)}px, ${pose.camZ.toFixed(2)}px)`;
      for (const camera of cameras) camera.style.transform = view;
      const angle = pose.swing * 104;
      doors.forEach((door) => {
        door.style.transform = `${door.dataset.base} rotateY(${door.dataset.side === "left" ? angle : -angle}deg)`;
        door.style.setProperty("--swing", pose.swing.toFixed(3));
      });
      // Planes the view has gone past fade and leave the picture before they reach the eye.
      const facadeFade = 1 - seg(pose.camZ, 520, 820);
      // The scene fades in as a whole (a group), so the closed doors never show the hall through them.
      if (world) world.style.opacity = String(pose.scene);
      facade.forEach((element) => { element.style.opacity = facadeFade < 1 ? facadeFade.toFixed(3) : ""; element.style.visibility = facadeFade > 0 ? "" : "hidden"; });
      for (const item of depthEls) {
        const near = item.z + pose.camZ;
        const fade = 1 - seg(near, 640, 880);
        item.element.style.opacity = fade < 1 ? fade.toFixed(3) : "";
        item.element.style.visibility = fade > 0 ? "" : "hidden";
      }
      seam.forEach((element) => { element.style.opacity = String(pose.seam); });
      lanterns.forEach((element) => element.classList.toggle("is-lit", pose.lanterns));
      spill.forEach((element) => { element.style.opacity = String(pose.spill); });
      if (dust) dust.style.opacity = String(pose.dust);
      if (pose.lit !== lastLit) {
        lastLit = pose.lit;
        lampEls.forEach((element) => element.classList.toggle("is-lit", Number(element.dataset.lamp) < pose.lit));
        for (const item of depthEls) if (item.lamp >= 0) item.element.classList.toggle("is-lit", item.lamp < pose.lit);
      }
    };
    const pose = (elapsed: number): { pose: Pose; phase: string; progress: number; done: boolean } => {
      if (run.mode === "enter") {
        const frame = entranceAt(run.style, elapsed, run.timing);
        return { pose: enterPose(run.style, frame, lamps, journey), phase: frame.phase, progress: frame.progress, done: frame.done };
      }
      const t = clamp(elapsed / EXIT_TIMING[run.style]);
      return { pose: exitPose(run.style, t, lamps), phase: "closing", progress: t, done: t >= 1 };
    };
    // Each frame of the hall, and what it reports for checks.
    let drawnAt = -1;
    const drawHall = (state: { pose: Pose; phase: string; progress: number }, held: boolean) => {
      if (!hall || lost) return;
      // A held moment is drawn once, at full resolution, and left on screen for the capture.
      if (held && drawnAt === elapsed) return;
      drawnAt = held ? elapsed : -1;
      const { pose: p } = state;
      const report = hall.frame({
        phase: state.phase, progress: state.progress, elapsed, held,
        pose: { swing: p.swing, seam: p.seam, spill: p.spill, dust: p.dust, glow: p.glow, lamps, lanterns: p.lanternLevel },
      });
      root.dataset.swing = report.swing.toFixed(3);
      root.dataset.lit = String(report.lit);
      root.dataset.travel = report.travel.toFixed(2);
      root.dataset.speed = report.speed.toFixed(2);
      root.dataset.frameMs = hall.frameTime.toFixed(1);
      if (report.lintel) root.dataset.lintel = report.lintel.map((value) => value.toFixed(1)).join(",");
      else delete root.dataset.lintel;
      const canvas = q<HTMLElement>("hall");
      if (canvas) canvas.style.opacity = p.scene < 1 ? p.scene.toFixed(3) : "";
    };
    const cleanup = () => {
      if (room) {
        delete room.dataset.entering;
        for (const [element, style] of saved) {
          if (style === null) element.removeAttribute("style"); else element.setAttribute("style", style);
        }
        saved.clear();
      }
      delete host.dataset.entrance;
      delete host.dataset.entranceArchive;
    };
    const finish = () => {
      if (over) return;
      over = true;
      cancelAnimationFrame(raf);
      // Arrived (or gone straight in): the visitor stands before the section asked for, and walks from there.
      if (hall && !lost && run.mode === "enter") { handed = true; adoptWalk(hall, hall.sectionPose(run.shelf)); }
      cleanup();
      setRun((current) => (current?.id === run.id ? null : current));
    };
    // A press (a key, a click, the gamepad, the reader's skip) goes straight in: what has not sounded is cancelled.
    const skip = () => { if (!over) sound.skip(); finish(); };
    finishRef.current = skip;
    const tick = (now: number) => {
      // A capture can hold the entrance at a moment (data-hold, in milliseconds).
      const hold = root.dataset.hold;
      if (hold !== undefined && hold !== "" && Number.isFinite(Number(hold))) elapsed = Number(hold);
      else if (last >= 0) elapsed += Math.min(MAX_STEP, Math.max(0, now - last));
      last = now;
      const state = pose(elapsed);
      apply(state.pose, state.phase);
      drawHall(state, hold !== undefined && hold !== "");
      if (state.done) { finish(); return; }
      raf = requestAnimationFrame(tick);
    };
    tick(performance.now());

    // Any key, click or press goes straight in; leaving gives way to the archive at once.
    const onKey = (event: KeyboardEvent) => {
      if (run.mode === "enter" && !event.ctrlKey && !event.metaKey && !event.altKey && !/^F\d+$/u.test(event.key)) {
        event.preventDefault();
        event.stopPropagation();
      }
      skip();
    };
    const onPointer = (event: PointerEvent) => { if (run.mode === "exit" || !root.contains(event.target as Node)) skip(); };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointer, true);
    const resize = new ResizeObserver(() => {
      scale = fitWorld();
      journey = unstyled(() => measureJourney(root, room, bays, scale));
      if (hall && !lost && !handed) hall.resize();
    });
    resize.observe(root);
    return () => {
      over = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPointer, true);
      resize.disconnect();
      if (finishRef.current === skip) finishRef.current = null;
      cleanup();
      if (hall) { hall.onFailure = null; if (!handed) releaseHall(hall, lost); }
    };
  }, [run]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!run) return null;
  const { style, mode, shelf } = run;
  // The run's phase lengths, for checks that hold a moment of it (data-hold): doors, open, hall, arrive.
  const phases = mode === "enter" ? Object.values(entranceTiming(style, run.timing)).join(",") : String(EXIT_TIMING[style]);
  if (run.hall) {
    // Drawn in real time: the veil over the archive, the hall's canvas, and the hint.
    return <div ref={rootRef} className={`ent ent--${style} ent--${mode} ent--webgl`} data-style={style} data-mode={mode} data-shelf={shelf} data-timing={phases} data-renderer="webgl" aria-hidden="true"
      onMouseDown={(event) => event.preventDefault()} onClick={() => finishRef.current?.()}>
      <div className="ent-veil" data-e="veil" />
      <div className="ent-hall" data-e="hall" />
      {run.hall.quality === "low" && <div className="ent-vignette" />}
      {mode === "enter" && <p className="ent-skip"><span className="controller-key" aria-hidden="true"><InputPrompt action="select" /></span>{COPY.enterAtOnce}</p>}
    </div>;
  }
  const scene = style !== "still";
  const zEnd = endZ(bays);
  const bayFloor = FLOOR - 1430 / 2; // a bay's drawing runs from y = -1000 to the floor

  return <div ref={rootRef} className={`ent ent--${style} ent--${mode}`} data-style={style} data-mode={mode} data-shelf={shelf} data-timing={phases} data-renderer="css" aria-hidden="true"
    onMouseDown={(event) => event.preventDefault()} onClick={() => finishRef.current?.()}>
    <div className="ent-veil" data-e="veil" />
    {scene && <div className="ent-world" data-e="world">
      <div className="ent-view">
        <div className="ent-camera" data-e="camera">
          {/* The hall: floor and bookcases bay by bay, the arches between them, their lamps. Large
              planes are laid out at half size and scaled up, so their pictures cost a quarter. */}
          {bayShelves.map(([left, right], k) => {
            const zc = Z0 - BAY * k - BAY / 2;
            const near = zc + BAY / 2 + (k === 0 ? -Z0 : 0);
            return <div key={k} className="ent-set">
              <div className="ent-plane ent-floor" data-z={near} data-lamp={k} style={place(0, FLOOR, k === 0 ? zc - Z0 / 2 : zc, SIDE * 2, k === 0 ? BAY - Z0 : BAY, "rotateX(90deg)", 0.5)}><span className="ent-shade" /></div>
              <div className="ent-plane ent-bay" data-z={near} data-lamp={k} style={{ ...place(-SIDE, bayFloor, zc, BAY, 1430, "rotateY(90deg)", 0.5), backgroundImage: bayArt(left, catalogue.shelf(left), k * 2) }}><span className="ent-shade" /></div>
              <div className="ent-plane ent-bay" data-z={near} data-lamp={k} style={{ ...place(SIDE, bayFloor, zc, BAY, 1430, "rotateY(-90deg)", 0.5), backgroundImage: bayArt(right, catalogue.shelf(right), k * 2 + 1) }}><span className="ent-shade" /></div>
            </div>;
          })}
          {Array.from({ length: lamps }, (_, k) => {
            const z = Z0 - BAY * k;
            return <div key={k} className="ent-set">
              <div className="ent-plane ent-rib" data-z={z} data-lamp={k} style={crop(ribArt(), RIB, { x: -630, y: -1010, w: 1260, h: 640 }, z, 0.5)}><span className="ent-shade" /></div>
              {[-1, 1].map((side) => <div key={side} className="ent-plane ent-rib" data-z={z} data-lamp={k} style={crop(ribArt(), RIB, { x: side < 0 ? -640 : 560, y: -402, w: 80, h: 832 }, z, 0.5)}><span className="ent-shade" /></div>)}
              {[-1, 1].map((side) => <Lamp key={side} x={side * 540} y={-230} z={z + 14} lamp={k} />)}
            </div>;
          })}
          {/* The end of the hall, and the shelf asked for on it. */}
          <div className="ent-plane ent-end" style={{ ...place(0, -570, zEnd, 2400, 2000, "", 0.5), backgroundImage: endWallArt() }} />
          <div className="ent-plane ent-rose" style={place(0, -600, zEnd + 2, 720, 720, "", 0.5)} />
          {[-1, 1].map((side) => <Lamp key={side} x={side * 530} y={-40} z={zEnd + 30} lit />)}
          {/* Laid out at twice its size and scaled down, so its spines stay sharp as it comes forward. */}
          <div className="ent-plane ent-case-plane" style={place(0, CASE.y, zEnd + 4, CASE.w, CASE.h, "", 2)}>
            <div className="ent-case" style={{ width: CASE.w, height: CASE.h }}>
              <div className="ent-case-crown">
                <div className="ent-plaque"><img src={deviceArt(shelf)} alt="" width={26} height={26} draggable={false} /><span>{SHELF_TITLES[shelf]}</span></div>
              </div>
              <div className="ent-case-rows">
                {caseRows.map((row, r) => <div key={r} className="ent-case-row">
                  <div className="ent-case-books" style={{ width: (CASE.w - 52) / SPINE_SCALE, transform: `scale(${SPINE_SCALE})` }}>
                    {row.map((item) => <Spine key={item.id} item={item} progress={0} bookmarked={false} />)}
                    <span className="ent-bookend" />
                  </div>
                </div>)}
              </div>
            </div>
          </div>

        </div>
      </div>
      {/* The front: stone, the lintel with the library's name, the lanterns and the doors. Its own 3D scene on the
          same camera, stacked over the hall's, so the wall always covers the hall and the hall shows only through
          the doorway: in one scene the compositor's depth sort let hall planes through the stone. */}
      <div className="ent-view ent-view--front">
        <div className="ent-camera" data-e="camera">
          {/* In five tiles of 520 units: a very large plane is drawn piecemeal by the compositor, and tiles this size draw whole. */}
          {/* The doorway's tile at full resolution; the stone on either side at 0.6, which keeps the raster small enough to draw whole. */}
          {[-1300, -780, -260, 260, 780].map((x) => <div key={x} className="ent-plane ent-facade" data-e="facade" style={crop(facadeArt(), FACADE, { x, y: -560, w: 520, h: 1120 }, 0, x === -260 ? 1 : 0.6)} />)}
          <div className="ent-plane ent-lintel" data-e="facade" style={place(0, -371, 2, 900, 60)}><span>{COPY.title}</span></div>
          {[-1, 1].map((side) => <Lamp key={side} x={side * 470} y={-96} z={8} outside />)}
          {(["left", "right"] as const).map((side) => {
            const base = `translate3d(${side === "left" ? -125 : 125}px, ${FLOOR - 340}px, 0px)`;
            return <div key={side} className={`ent-door is-${side}`} data-e="door" data-side={side} data-base={base}
              style={{ left: -125, top: -340, width: 250, height: 680, transform: base, transformOrigin: side === "left" ? "0 50%" : "100% 50%" }}>
              <div className="ent-door-face" data-e="facade" style={{ backgroundImage: doorArt(side) }} />
              <div className="ent-door-back" data-e="facade" style={{ backgroundImage: doorBackArt() }} />
              <div className={`ent-door-edge is-${side}`} data-e="facade" />
            </div>;
          })}
          <div className="ent-plane ent-seam" data-e="seam" style={place(0, FLOOR - 340, 3, 14, 680)} />
          <div className="ent-plane ent-sill" data-e="seam" style={place(0, FLOOR - 3, 3, 500, 10)} />
        </div>
      </div>
      <div className="ent-spill" data-e="spill" />
      <div className="ent-bloom" data-e="spill" />
      <div className="ent-dust" data-e="dust">
        {MOTES.map((mote, i) => <span key={i} style={{ left: `calc(50% + ${mote.x}px)`, top: `calc(50% + ${mote.y}px)`, width: mote.size, height: mote.size,
          ["--drift" as string]: `${mote.drift}px`, animationDuration: `${mote.duration}s`, animationDelay: `${mote.delay}s` }} />)}
      </div>
    </div>}
    <div className="ent-vignette" />
    {mode === "enter" && scene && <p className="ent-skip"><span className="controller-key" aria-hidden="true"><InputPrompt action="select" /></span>{COPY.enterAtOnce}</p>}
  </div>;
});
