// The Chronicles Library's sound, as data. First the entrance's cue sheet (docs/chronicles/ENCYCLOPEDIA.md, "The
// entrance"); then the library itself (below): footsteps paced to walking speed, books taken, opened and put back,
// a hover tick, and the hall's ambience. Each style of the
// entrance (entrance.ts) and its exit has one list of cues: what sounds, when, how loud and how much of the
// hall's stone it carries. Every time is worked out from the run's timing (ENTRANCE_TIMING, or a run's own
// lengths: the desktop hall times its walk by distance) and EXIT_TIMING at the moment the
// picture reaches it (the latch just before the doors move, the creak as they swing, the steps as the view goes
// down the hall, the book as the shelf becomes the bookcase, the thud as the doors meet), so a change to the
// clock moves the sound with it. Both platforms play this sheet through entrance-sound.ts.
//
// Pure data and arithmetic: no DOM, no Web Audio, no clock of its own, no randomness of its own (a caller that
// wants variety passes numbers in 0..1).
import {
  ARRIVE_STOP, ENTRANCE_PHASES, entranceTiming, EXIT_TIMING, swingStart, type EntrancePhase, type EntranceRunTiming, type EntranceStyle,
} from "./entrance";

export type EntranceCueMode = "enter" | "exit";

/** A recorded clip, made from Kenney's "RPG Audio" (CC0) by scripts/chronicles/audio/make-entrance-sounds.mjs. */
export type EntranceClip = "latch" | "doors-open" | "step-1" | "step-2" | "step-3" | "step-4" | "settle" | "doors-shut"
  | "book-take" | "book-open" | "book-return" | "page-1" | "page-2";
/** A sound made at run time: the hall's low room tone, the air moving as the doors open or close, the soft tick of
 * a book under the pointer, and the candles' crackle. */
export type EntranceSynth = "room" | "air" | "tick" | "crackle";
export type EntranceSound = EntranceClip | EntranceSynth;

/** Where each clip is served (under the app's public folder), its length and where its main impact falls, in ms. */
export const ENTRANCE_CLIPS: Readonly<Record<EntranceClip, { readonly path: string; readonly duration: number; readonly hit: number }>> = Object.freeze({
  latch: Object.freeze({ path: "audio/chronicles/latch.mp3", duration: 620, hit: 56 }),
  "doors-open": Object.freeze({ path: "audio/chronicles/doors-open.mp3", duration: 2500, hit: 60 }),
  "step-1": Object.freeze({ path: "audio/chronicles/step-1.mp3", duration: 340, hit: 20 }),
  "step-2": Object.freeze({ path: "audio/chronicles/step-2.mp3", duration: 340, hit: 20 }),
  "step-3": Object.freeze({ path: "audio/chronicles/step-3.mp3", duration: 340, hit: 20 }),
  "step-4": Object.freeze({ path: "audio/chronicles/step-4.mp3", duration: 340, hit: 20 }),
  settle: Object.freeze({ path: "audio/chronicles/settle.mp3", duration: 600, hit: 228 }),
  "doors-shut": Object.freeze({ path: "audio/chronicles/doors-shut.mp3", duration: 1450, hit: 424 }),
  "book-take": Object.freeze({ path: "audio/chronicles/book-take.mp3", duration: 620, hit: 190 }),
  "book-open": Object.freeze({ path: "audio/chronicles/book-open.mp3", duration: 620, hit: 66 }),
  "book-return": Object.freeze({ path: "audio/chronicles/book-return.mp3", duration: 750, hit: 345 }),
  "page-1": Object.freeze({ path: "audio/chronicles/page-1.mp3", duration: 900, hit: 690 }),
  "page-2": Object.freeze({ path: "audio/chronicles/page-2.mp3", duration: 850, hit: 48 }),
});

export const ENTRANCE_CLIP_NAMES = Object.freeze(Object.keys(ENTRANCE_CLIPS) as EntranceClip[]);
const STEPS: readonly EntranceClip[] = ["step-1", "step-2", "step-3", "step-4"];

/** What a cue is, in the story of the entrance. */
export type EntranceCueName = "room" | "latch" | "doors" | "air" | "step" | "halt" | "settle" | "shut"
  | "take" | "open" | "return" | "hover" | "page" | "crackle";

export interface EntranceCue {
  readonly name: EntranceCueName;
  readonly sound: EntranceSound;
  /** When the sound begins, in ms after the entrance (or exit) began. Never negative. */
  readonly at: number;
  /** Where in the clip it begins, in ms: set when its impact must land sooner than the clip's lead-in allows. */
  readonly offset: number;
  /** When its moment lands (a clip's impact, the air at its strongest, the room tone at full), in ms after the start. */
  readonly hit: number;
  /** Its length in ms after `at`: a synthesized sound's whole length, or where a clip is cut (0 plays the clip through). */
  readonly length: number;
  /** Fades at its ends, in ms: the room tone rises and falls; a cut clip fades out. */
  readonly fadeIn: number;
  readonly fadeOut: number;
  /** Linear gain into the effects bus, before the visitor's own volume. */
  readonly gain: number;
  /** Playback rate: under 1 is lower and slower. */
  readonly rate: number;
  /** Stereo place, -1 left to 1 right. */
  readonly pan: number;
  /** How much of it is sent to the hall's reverb, 0..1. */
  readonly reverb: number;
}

// ---------------------------------------------------------------- the picture's moments, as fractions of a phase
// These follow the picture: the desktop's real-time hall (main game/src/chronicles/library/hall/LibraryHall.ts, which
// draws the full and short doors in WebGL), its CSS doors (LibraryEntrance.tsx: gentle, still and the fallbacks), the
// Quest's immersive room (main-game-vr/src/chronicles/library-entrance/plan.ts) and the Quest panel's
// encyclopedia-entrance.ts. Fractions of a phase, never fixed times, so the sheet moves with the clock.
// Checked against the WebGL doors (22 November 2026, the cinematic pass): after the latch's 90 ms hold
// (swingStart) the left leaf starts, the right 40 ms later, both on doorSwing's smootherstep and settling with a
// small rebound over the last 0.28; closing, both follow the exit pose (`doorSwing(seg(t, 0, SHUT_AT))`) and meet at
// SHUT_AT. So the creak is on the first leaf's start and the thud where the leaves meet. The view glides at an even
// pace from the hall phase until it comes to rest at ARRIVE_STOP of the arrive phase: the steps are even, and the
// last of them is the halt.
/** The latch lifts in the last fifth of the doors phase, just before they move. */
const LATCH_LEAD = 0.2;
/** Light and air spill from the hall from here, strongest about halfway through the open phase. */
const AIR_START = 0.04;
const AIR_PEAK = 0.5;
/** Where a style that does not walk (a hall cut to a flare) gives its one step, settling, into the arrive phase. */
const HALT_AT = 0.1;
/** In a headset or under reduced motion, the reader's book settles halfway through arriving. */
const SETTLE_AT = 0.5;
/** Leaving: the doors meet at this fraction of the exit (`doorSwing(seg(t, 0, SHUT_AT))`). */
export const SHUT_AT = 0.62;
/** A comfortable stride through the hall: about one step for every 400 ms of travel. */
const STRIDE = 400;
/** How long the room tone lingers after the last frame, in ms. */
const ROOM_TAIL = 600;
/** A clip that would run past the entrance's end is cut this long after it, with a fade. */
const CLIP_TAIL = 450;

/** Where each phase begins, in ms, for a style (and a run's own lengths). */
export function phaseStarts(style: EntranceStyle, run?: EntranceRunTiming): Readonly<Record<EntrancePhase, number>> {
  const timing = entranceTiming(style, run);
  const starts = {} as Record<EntrancePhase, number>;
  let at = 0;
  for (const phase of ENTRANCE_PHASES) { starts[phase] = at; at += timing[phase]; }
  return starts;
}

/**
 * The footfalls of a walk lasting `length` ms (from the hall phase until the view comes to rest), in ms after it
 * begins: an even stride, the last of them the halt, half a stride before the view stops. None for a walk shorter
 * than a stride (the short style's cut).
 */
export function hallSteps(length: number): number[] {
  if (length < STRIDE) return [];
  const count = Math.max(1, Math.round(length / STRIDE)), spacing = length / count;
  return Array.from({ length: count }, (_, k) => Math.round(spacing * (k + 0.5)));
}

const round = (value: number) => Math.round(value);
function cue(partial: Partial<EntranceCue> & Pick<EntranceCue, "name" | "sound" | "hit" | "gain">): EntranceCue {
  const clip = partial.sound in ENTRANCE_CLIPS ? ENTRANCE_CLIPS[partial.sound as EntranceClip] : null;
  // A clip starts its lead-in before the moment; when that would be before the start, it begins partway in.
  const rate = partial.rate ?? 1;
  const lead = clip ? clip.hit / rate : partial.hit - (partial.at ?? partial.hit);
  const begin = partial.hit - lead;
  return Object.freeze({
    offset: begin < 0 ? round(-begin * rate) : 0, rate: 1, pan: 0, reverb: 0.25,
    ...partial,
    at: round(Math.max(0, begin)), hit: round(partial.hit),
    length: round(partial.length ?? 0), fadeIn: round(partial.fadeIn ?? 0), fadeOut: round(partial.fadeOut ?? 0),
  });
}

function enterCues(style: EntranceStyle, run?: EntranceRunTiming): EntranceCue[] {
  const timing = entranceTiming(style, run), start = phaseStarts(style, run);
  const total = ENTRANCE_PHASES.reduce((sum, phase) => sum + timing[phase], 0);
  const walked = style === "full" || style === "short";
  if (style === "still") {
    // Reduced motion: a cross-fade, and one soft sound as the reader comes in.
    return [cue({ name: "settle", sound: "settle", hit: start.arrive + SETTLE_AT * timing.arrive, gain: 0.32, reverb: 0.12 })];
  }
  const heavy = style === "short" ? 0.78 : 1;
  const swing = start.open + swingStart(style, run) * timing.open;
  // Where the view comes to rest, and the book settles as the shelf becomes the bookcase: the walked styles stop at
  // ARRIVE_STOP of arriving, the headset's reader halfway through.
  const rest = start.arrive + (walked ? ARRIVE_STOP : SETTLE_AT) * timing.arrive;
  const cues: EntranceCue[] = [
    // The hall's low room tone, rising as the doors open and falling away as the reader comes in.
    cue({ name: "room", sound: "room", at: 0, hit: timing.doors + timing.open / 2, length: total + ROOM_TAIL,
      fadeIn: timing.doors + timing.open / 2, fadeOut: total + ROOM_TAIL - start.arrive, gain: 0.16, reverb: 0 }),
    cue({ name: "latch", sound: "latch", hit: start.open - LATCH_LEAD * timing.doors, gain: 0.36 * heavy, reverb: 0.22, rate: 0.96 }),
    cue({ name: "doors", sound: "doors-open", hit: swing, gain: 0.6 * heavy, reverb: 0.3 }),
    cue({ name: "air", sound: "air", at: start.open + AIR_START * timing.open, hit: start.open + AIR_PEAK * timing.open,
      length: Math.max(500, timing.open * 0.95), gain: 0.34 * heavy, reverb: 0.2 }),
  ];
  if (timing.hall > 0) {
    // Down the hall: footsteps on stone at an even pace while the view glides, the last of them the halt as it comes
    // to rest before the section. A hall cut to a flare (shorter than a stride) is not walked: one step, settling.
    const steps = hallSteps(rest - start.hall);
    const walk = steps.slice(0, -1), halt = steps.length ? start.hall + steps[steps.length - 1] : start.arrive + HALT_AT * timing.arrive;
    walk.forEach((t, k) => {
      cues.push(cue({ name: "step", sound: STEPS[k % STEPS.length], hit: start.hall + t, gain: (k % 2 ? 0.4 : 0.46) * heavy,
        rate: [1, 0.97, 1.02, 0.98][k % 4], pan: k % 2 ? 0.12 : -0.12, reverb: 0.55 }));
    });
    cues.push(cue({ name: "halt", sound: STEPS[walk.length % STEPS.length], hit: halt,
      gain: 0.32 * heavy, rate: 0.96, pan: walk.length % 2 ? 0.08 : -0.08, reverb: 0.55 }));
  }
  cues.push(cue({ name: "settle", sound: "settle", hit: rest, gain: 0.42 * heavy, reverb: 0.3 }));
  return cues.map((item) => cutAt(item, total + CLIP_TAIL));
}

/** How long a clip cue sounds, in ms after it begins. */
export function clipSpan(item: EntranceCue): number {
  const clip = ENTRANCE_CLIPS[item.sound as EntranceClip];
  return clip ? (clip.duration - item.offset) / item.rate : item.length;
}

/** A clip that would sound past `end` is cut there, fading out over the tail it is given past the entrance. */
function cutAt(item: EntranceCue, end: number): EntranceCue {
  if (!(item.sound in ENTRANCE_CLIPS) || item.at + clipSpan(item) <= end) return item;
  return Object.freeze({ ...item, length: round(end - item.at), fadeOut: CLIP_TAIL });
}

function exitCues(style: EntranceStyle): EntranceCue[] {
  const length = EXIT_TIMING[style], shut = SHUT_AT * length;
  if (style === "still") {
    // Reduced motion: the closed doors fade in; one soft, distant close.
    return [cue({ name: "shut", sound: "doors-shut", hit: shut, gain: 0.26, reverb: 0.15 })];
  }
  return [
    // The hall's room tone, already there, falling away as the doors close on it.
    cue({ name: "room", sound: "room", at: 0, hit: 0, length: length + ROOM_TAIL, fadeIn: 60, fadeOut: length + ROOM_TAIL - shut / 2, gain: 0.16, reverb: 0 }),
    cue({ name: "air", sound: "air", at: 0, hit: shut * 0.6, length: shut + 80, gain: 0.26, reverb: 0.2 }),
    // The last of the swing on the hinge, and the deep thud as the leaves meet.
    cue({ name: "shut", sound: "doors-shut", hit: shut, gain: 0.44, reverb: 0.45 }),
  ];
}

const byTime = (a: EntranceCue, b: EntranceCue) => a.at - b.at || a.hit - b.hit;
const STYLES: readonly EntranceStyle[] = ["full", "short", "gentle", "still"];
const sheet = (mode: EntranceCueMode, make: (style: EntranceStyle) => EntranceCue[]) =>
  Object.freeze(Object.fromEntries(STYLES.map((style) => [style, Object.freeze(make(style).sort(byTime))])) as Record<EntranceStyle, readonly EntranceCue[]>);

/** Every cue, by mode and style, in the order they begin. */
export const ENTRANCE_CUE_SHEET: Readonly<Record<EntranceCueMode, Readonly<Record<EntranceStyle, readonly EntranceCue[]>>>> = Object.freeze({
  enter: sheet("enter", enterCues),
  exit: sheet("exit", exitCues),
});

/**
 * The cues for one entrance or exit, in the order they begin. A run with its own phase lengths (the desktop hall's
 * walk, timed by distance) has its own sheet; without one, the style's sheet, the same object on both platforms.
 */
export function entranceCues(style: EntranceStyle, mode: EntranceCueMode, run?: EntranceRunTiming): readonly EntranceCue[] {
  if (!run || mode === "exit") return ENTRANCE_CUE_SHEET[mode][style];
  return Object.freeze(enterCues(style, run).sort(byTime));
}

/** The clips a sheet uses, so they can be fetched ahead of it. */
export function entranceClipsFor(style: EntranceStyle, mode: EntranceCueMode): EntranceClip[] {
  const clips = new Set<EntranceClip>();
  for (const item of entranceCues(style, mode)) if (item.sound in ENTRANCE_CLIPS) clips.add(item.sound as EntranceClip);
  return [...clips];
}

// ================================================================ the library itself
// While the visitor is in the library (after the entrance): their steps as they walk the desktop hall, the books
// they take, open and put back, a tick as the pointer finds a book, and the hall's ambience. A Quest visitor stands
// still (stationary comfort), so the Quest plays no footsteps; its book sounds are placed where the book is.

/** Something done with a book. `hover` is the pointer (or a hand's ray) coming onto one. */
export type LibraryBookAction = "take" | "open" | "return" | "hover" | "page";

/** The sound of each book action, played at once (`at` 0): a layered clip, or for hover a very quiet tick. */
export const BOOK_CUES: Readonly<Record<LibraryBookAction, EntranceCue>> = Object.freeze({
  take: cue({ name: "take", sound: "book-take", at: 0, hit: ENTRANCE_CLIPS["book-take"].hit, gain: 0.42, reverb: 0.2 }),
  open: cue({ name: "open", sound: "book-open", at: 0, hit: ENTRANCE_CLIPS["book-open"].hit, gain: 0.38, reverb: 0.15 }),
  return: cue({ name: "return", sound: "book-return", at: 0, hit: ENTRANCE_CLIPS["book-return"].hit, gain: 0.42, reverb: 0.25 }),
  hover: cue({ name: "hover", sound: "tick", at: 0, hit: 0, length: 45, gain: 0.05, reverb: 0.06 }),
  /** A leaf of the book in the hands turned (the desktop hall's book read where it is). */
  page: cue({ name: "page", sound: "page-2", at: 0, hit: ENTRANCE_CLIPS["page-2"].hit, gain: 0.3, reverb: 0.12 }),
});
/** Hover ticks closer together than this (ms) are left out: sweeping the pointer along a shelf is not a rattle. */
export const HOVER_GAP = 90;

/** Footsteps while the desktop visitor walks: a stride from slow to brisk, louder as the pace quickens. */
export const WALK = Object.freeze({
  /** Under this speed (0..1) the visitor is standing: no steps. */
  least: 0.08,
  /** Ms between steps at the slowest walk and at full speed. */
  slow: 760, brisk: 470,
  /** Gain at the slowest and at full speed. */
  soft: 0.3, firm: 0.5,
  /** The first step comes this soon after setting off. */
  lead: 60,
  /** Each step's pitch varies by up to this much either way (playback rate). */
  pitch: 0.045,
  /** Left and right feet, this far either side; stone carries them into the hall. */
  pan: 0.1, reverb: 0.5,
});

const clamp01 = (value: number) => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));

/** Ms between footsteps at `speed` (0..1), or null while standing. */
export function strideAt(speed: number): number | null {
  const pace = clamp01(speed);
  if (pace < WALK.least) return null;
  const t = (pace - WALK.least) / (1 - WALK.least);
  return Math.round(WALK.slow + (WALK.brisk - WALK.slow) * t);
}

/**
 * The `index`-th footstep of a walk at `speed`: the feet alternate, no recording follows itself, and `unit` (0..1,
 * the caller's randomness) sets its pitch within `WALK.pitch`.
 */
export function footstepCue(index: number, speed: number, unit: number): EntranceCue {
  const t = (clamp01(speed) - WALK.least) / (1 - WALK.least);
  // Four recordings in a shuffled order that never repeats one twice running: 0 2 1 3 0 2 1 3 ...
  const sound = STEPS[[0, 2, 1, 3][index % 4]];
  const rate = 1 + (clamp01(unit) * 2 - 1) * WALK.pitch;
  return cue({
    name: "step", sound, hit: ENTRANCE_CLIPS[sound].hit / rate, gain: WALK.soft + (WALK.firm - WALK.soft) * clamp01(t),
    rate, pan: index % 2 ? WALK.pan : -WALK.pan, reverb: WALK.reverb,
  });
}

/** The hall's ambience while the visitor is in the library: a low, warm room tone, candles, and pages far off. */
export const AMBIENCE = Object.freeze({
  /** It rises over this long when the visitor comes in, and falls over this long when they leave (ms). */
  fadeIn: 2200, fadeOut: 1400,
  room: 0.16,
  crackle: 0.05,
  /** A page turned somewhere in the hall, every so often, quiet and far off. */
  pages: Object.freeze(["page-1", "page-2"] as const),
  pageEvery: Object.freeze([7000, 16000] as const),
  pageGain: Object.freeze([0.1, 0.17] as const),
  pagePan: 0.65, pageReverb: 0.8,
});

/** The next distant page turn: how long after the last (ms), and its cue. Each `unit` is the caller's 0..1. */
export function pageTurn(units: { readonly delay: number; readonly pick: number; readonly gain: number; readonly pan: number }): { delay: number; cue: EntranceCue } {
  const [shortest, longest] = AMBIENCE.pageEvery, [quiet, loud] = AMBIENCE.pageGain;
  const sound = AMBIENCE.pages[clamp01(units.pick) < 0.5 ? 0 : 1];
  return {
    delay: Math.round(shortest + (longest - shortest) * clamp01(units.delay)),
    cue: cue({ name: "page", sound, hit: ENTRANCE_CLIPS[sound].hit / 0.96, gain: quiet + (loud - quiet) * clamp01(units.gain),
      pan: (clamp01(units.pan) * 2 - 1) * AMBIENCE.pagePan, rate: 0.96, reverb: AMBIENCE.pageReverb }),
  };
}

/** The desktop hall's quickest walk (Shift), in metres a second: its step cues give their speed in metres a second. */
export const HURRY_SPEED = 2.9;
/** No step for this long (ms) and the visitor has stopped: the footsteps stop. The hall cues a step every 0.72 m. */
export const WALK_STOP_AFTER = 650;

/** A walking speed for `walk()` (0..1) from a step cue's speed in metres a second. */
export function walkPace(speed: number): number {
  return Number.isFinite(speed) && speed > 0 ? Math.min(1, speed / HURRY_SPEED) : 0;
}

/**
 * The book sound for a cue from either library: the desktop hall's (`take-book`, `book-open`, `book-return`, and
 * `hover`) or the Quest room's (the same, and `book-hover`). Anything else (a step, the doors) is not a book: null.
 */
export function libraryCueAction(name: unknown): LibraryBookAction | null {
  switch (name) {
    case "take-book": case "take": return "take";
    case "book-open": case "open": return "open";
    case "book-return": case "return": return "return";
    case "book-hover": case "hover": return "hover";
    case "page-turn": case "page": return "page";
    default: return null;
  }
}

/** Every clip the library uses, entrance included, so they can all be fetched ahead. */
export function libraryClips(): EntranceClip[] {
  const clips = new Set<EntranceClip>();
  for (const mode of ["enter", "exit"] as const) for (const style of STYLES) for (const clip of entranceClipsFor(style, mode)) clips.add(clip);
  for (const item of Object.values(BOOK_CUES)) if (item.sound in ENTRANCE_CLIPS) clips.add(item.sound as EntranceClip);
  for (const clip of STEPS) clips.add(clip);
  for (const clip of AMBIENCE.pages) clips.add(clip);
  return [...clips];
}
