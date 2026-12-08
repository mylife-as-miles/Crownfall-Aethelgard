// The entrance to the Chronicles Library (docs/chronicles/ENCYCLOPEDIA.md, "The entrance"). Opening the
// encyclopedia is walking into a library: the archive dims, two carved doors stand closed under a lintel
// that bears the library's name, they swing open on lamplight, the hall of shelves lies beyond, and the view
// goes in to the shelf that was asked for, which becomes the bookcase. Leaving closes the doors again.
//
// Pure data and arithmetic, shared so every picture of it plays the same sequence on the same clock. On the desktop,
// the full and short styles are drawn in WebGL (main game/src/chronicles/library/hall/: real doors, the hall's
// candles, the walk to the section, ending with the visitor standing in the walkable hall); the gentle and still
// styles, and the fallbacks (a hall not built in time, or one that fails), are drawn in CSS 3D and inline SVG
// (LibraryEntrance.tsx). The real-time hall gives each of its runs its own phase lengths (entranceAt's `run`): the walk
// timed by its distance at a steady 4 m/s, the short style's hall cut to a flare of light; the CSS doors, the sound
// sheet without a run and the Quest keep the style's timing. In a headset the Quest app draws the doors and the reading
// room around the visitor (main-game-vr/src/chronicles/library-entrance/), the projected reader then skipping its own; where that room is not
// ready the projected reader keeps its CSS doors, and the Quest's native panel draws an honest flat adaptation (the
// doors part, the lamps rise). No DOM, no clock of its own.

/** How the entrance is played. */
export type EntranceStyle =
  /** The first opening in a session: the whole walk in. */
  | "full"
  /** Later openings: the doors open and the hall is entered at once. */
  | "short"
  /** In a headset (the projected reader and the native panel): the doors and the light, no travel through the
   * hall, so nothing in the visitor's view moves toward them (stationary comfort). */
  | "gentle"
  /** Reduced motion: a cross-fade, nothing moves. */
  | "still";

export type EntrancePhase =
  /** The archive dims and the doors stand closed under the lintel. */
  | "doors"
  /** The doors swing open; light spills from the hall. */
  | "open"
  /** Through the doorway: the hall of shelves, lamps lit one by one, the view going in. */
  | "hall"
  /** The shelf asked for comes forward and becomes the bookcase; the reader's controls fade in. */
  | "arrive";

export const ENTRANCE_PHASES: readonly EntrancePhase[] = ["doors", "open", "hall", "arrive"];

/** Each phase's length in milliseconds, by style. A phase of 0 is skipped. */
export const ENTRANCE_TIMING: Readonly<Record<EntranceStyle, Readonly<Record<EntrancePhase, number>>>> = Object.freeze({
  full: Object.freeze({ doors: 700, open: 1100, hall: 1500, arrive: 700 }),
  short: Object.freeze({ doors: 200, open: 650, hall: 450, arrive: 450 }),
  gentle: Object.freeze({ doors: 500, open: 1000, hall: 0, arrive: 600 }),
  still: Object.freeze({ doors: 0, open: 0, hall: 0, arrive: 350 }),
});

/** Closing: the doors swing shut on the hall and the archive returns. */
export const EXIT_TIMING: Readonly<Record<EntranceStyle, number>> = Object.freeze({ full: 650, short: 650, gentle: 650, still: 250 });

/**
 * A run's own phase lengths, where they differ from its style's. The desktop's real-time hall times its walk by
 * the distance it covers (hallLength) and cuts the short style's hall to a flare of light (SHORT_CUT); every
 * other caller passes nothing and plays the style's own timing.
 */
export type EntranceRunTiming = Readonly<Partial<Record<EntrancePhase, number>>>;

/** Each phase's length in milliseconds for one run: the style's timing, with the run's own lengths where it has them. */
export function entranceTiming(style: EntranceStyle, run?: EntranceRunTiming): Readonly<Record<EntrancePhase, number>> {
  if (!run) return ENTRANCE_TIMING[style];
  const timing = { ...ENTRANCE_TIMING[style] };
  for (const phase of ENTRANCE_PHASES) {
    const length = run[phase];
    if (length !== undefined && Number.isFinite(length)) timing[phase] = Math.max(0, Math.round(length));
  }
  return timing;
}

/** The whole entrance, in milliseconds. */
export const entranceLength = (style: EntranceStyle, run?: EntranceRunTiming): number => {
  const timing = entranceTiming(style, run);
  return ENTRANCE_PHASES.reduce((sum, phase) => sum + timing[phase], 0);
};

export interface EntranceFrame {
  readonly phase: EntrancePhase;
  /** 0..1 through the current phase. */
  readonly progress: number;
  /** 0..1 through the whole entrance. */
  readonly overall: number;
  readonly done: boolean;
}

/** Where the entrance stands `elapsed` milliseconds after it began; `run` gives a run's own phase lengths. */
export function entranceAt(style: EntranceStyle, elapsed: number, run?: EntranceRunTiming): EntranceFrame {
  const timing = entranceTiming(style, run);
  const total = ENTRANCE_PHASES.reduce((sum, phase) => sum + timing[phase], 0);
  const t = Math.max(0, elapsed);
  let start = 0;
  for (const phase of ENTRANCE_PHASES) {
    const length = timing[phase];
    if (length > 0 && t < start + length) return { phase, progress: (t - start) / length, overall: total ? t / total : 1, done: false };
    start += length;
  }
  return { phase: "arrive", progress: 1, overall: 1, done: true };
}

// ---------------------------------------------------------------- the walk through the hall
/**
 * The walk down the hall: a steady glide at a walking-to-brisk pace, never faster. The hall phase lasts as long as
 * its distance takes at this speed, within bounds (a near section is not rushed past, a far one is not a slog).
 * Speeds in metres a second, lengths in milliseconds.
 */
export const HALL_WALK = Object.freeze({ speed: 4, min: 1800, max: 6000 });

/** How long the hall phase lasts to cover `distance` metres at the walk's speed, within its bounds. */
export const hallLength = (distance: number): number =>
  Math.round(Math.min(HALL_WALK.max, Math.max(HALL_WALK.min, (Math.max(0, distance) / HALL_WALK.speed) * 1000)));

/** The short style's hall: no walk, a flare of white-gold light that the view cuts on, to stand at the section. */
export const SHORT_CUT = 150;

/** The view comes to rest this far into the arrive phase of a moving style; the rest is the visitor standing still. */
export const ARRIVE_STOP = 0.75;

// ---------------------------------------------------------------- the doors
/** The latch: after it lifts, the doors hold this long before they move (ms), as heavy doors do. */
export const LATCH_HOLD = 90;
/** In a headset and under reduced motion the swing starts this far into the open phase (the Quest room's own figure). */
const GENTLE_SWING = 0.06;

/** Where the first leaf starts to swing, as a fraction of the open phase: after the latch's hold for the walked styles. */
export function swingStart(style: EntranceStyle, run?: EntranceRunTiming): number {
  if (style !== "full" && style !== "short") return GENTLE_SWING;
  const open = entranceTiming(style, run).open;
  return open > 0 ? Math.min(0.25, LATCH_HOLD / open) : 0;
}

/** Which style an opening uses. The full walk once a session; a headset never travels; reduced motion fades. */
export function entranceStyle(options: { readonly reducedMotion: boolean; readonly headset: boolean; readonly enteredBefore: boolean }): EntranceStyle {
  if (options.reducedMotion) return "still";
  if (options.headset) return "gentle";
  return options.enteredBefore ? "short" : "full";
}

/**
 * Eased progress for the doors' swing (smootherstep): a heavy leaf gathers way slowly from rest, and slows to rest
 * again, with no jolt at either end. Callers start it after the latch's hold (swingStart).
 */
export const doorSwing = (progress: number): number => {
  const t = Math.min(1, Math.max(0, progress));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

/** How many of `count` lamps along the hall are lit at `progress` through the hall phase, or the open phase for a
 * style without a hall (all once it ends). */
export const lampsLit = (count: number, progress: number): number => Math.min(count, Math.floor(Math.max(0, progress) * (count + 1)));
