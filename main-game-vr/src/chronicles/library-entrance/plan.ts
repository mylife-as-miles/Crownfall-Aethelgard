// The immersive entrance to the Chronicles Library, as numbers: the library's measurements, where it stands
// around the visitor, and what every part of it does at a moment of the shared clock
// (shared/chronicles/encyclopedia/entrance.ts). Pure, so Node tests check the comfort rules on exactly what the
// headset draws: the visitor is never moved, the doors only turn about their hinges, the hall changes place only
// while the view is fully faded, and the fade is the only change over the whole view. No Three, no DOM.
import {
  doorSwing, entranceAt, ENTRANCE_TIMING, EXIT_TIMING, lampsLit, type EntrancePhase, type EntranceStyle,
} from '../../../../shared/chronicles/encyclopedia/entrance';

/** Metres. The room's own frame: a round reading room (an octagon) about the origin, floor at y = 0 (the
 * threshold), its door side toward +z. The visitor first stands outside the door and looks down -z. */
export const LIBRARY = Object.freeze({
  /** Eye height above the floor when the session gives no floor. */
  eye: Object.freeze({ standing: 1.6, seated: 1.2 }),
  /** The portal's outer face, ahead of the visitor's eyes, before the doors open. */
  portalDistance: 3.6,
  /** Basalt steps up to the threshold. */
  steps: Object.freeze({ count: 3, rise: 0.15, tread: 0.36, width: 6.2 }),
  doorway: Object.freeze({ width: 1.8, height: 3.2 }),
  /** A door leaf; the two meet in the middle and turn about hinges at the doorway's jambs. */
  leaf: Object.freeze({ width: 0.9, height: 3.2, thickness: 0.09, openAngle: (96 * Math.PI) / 180, inset: 0.16 }),
  room: Object.freeze({
    sides: 8,
    /** Bookcase fronts, from the centre (the polygon's apothem), and their depth. */
    apothem: 2.5, caseDepth: 0.4,
    /** The door side's inner face and the facade's outer face. */
    doorWall: 2.9, facade: 3.5,
    /** The drum wall behind the galleries. */
    drum: 3.6,
    lower: Object.freeze({ height: 2.45, shelves: 5, plinth: 0.1 }),
    gallery: Object.freeze({ floor: 2.45, thickness: 0.14, inner: 2.38, rail: 0.95 }),
    upper: Object.freeze({ front: 3.2, depth: 0.36, top: 4.5, shelves: 4 }),
    drumTop: 6.3, domeRise: 2.2,
    pier: 0.34,
  }),
  rose: Object.freeze({ radius: 1.0, height: 4.0 }),
  chandelier: Object.freeze({ height: 3.35 }),
  lanterns: Object.freeze({ x: 2.45, y: 2.85 }),
});

export const ROOM = LIBRARY.room;
/** The facade's outer face, in the room's frame. */
export const FACADE_Z = ROOM.facade;
/** The doors hang near the facade and swing inward, into the room, away from the visitor. */
export const LEAF_Z = FACADE_Z - LIBRARY.leaf.inset;
export const STEP_HEIGHT = LIBRARY.steps.count * LIBRARY.steps.rise;

/** The room's eight sides by index: 0 the doors (+z), 4 the rose window (-z), the six sections between. */
export const SIDE_ANGLE = (Math.PI * 2) / ROOM.sides;
export const DOOR_SIDE = 0;
export const WINDOW_SIDE = 4;
/** Each side's outward direction in the room frame: (sin a, 0, cos a). */
export const sideAngle = (side: number): number => side * SIDE_ANGLE;
/** A side's width at an apothem. */
export const sideWidth = (apothem: number): number => 2 * apothem * Math.tan(SIDE_ANGLE / 2);

/** The lamps lit one by one as the doors open: the six corner lanterns from the doors inward, the lectern's
 * candelabrum under the window, then the chandelier over the centre. */
export const LAMP_COUNT = 8;

export type LibraryPosture = 'standing' | 'seated';
export type LibraryConfiguration = 'hidden' | 'outside' | 'inside';

/** Where the library is placed: the recentred head pose (world, yaw only), as the archive is placed. */
export interface LibraryPose {
  head: readonly [number, number, number];
  yaw: number;
  posture: LibraryPosture;
  /** The reader's distance from the eyes (the menu panel's `panelDistance`). */
  panelDistance: number;
  /** The world floor's height (0 in a floor-level reference space); otherwise the eye height for the posture is used. */
  floorY?: number;
}

/** The floor under the visitor's eyes in world space. A floor implausibly far from the eyes falls back to the posture. */
export function floorUnder(pose: LibraryPose): number {
  const fallback = pose.head[1] - LIBRARY.eye[pose.posture];
  if (pose.floorY === undefined) return fallback;
  const eye = pose.head[1] - pose.floorY;
  return eye > 0.7 && eye < 2.3 ? pose.floorY : fallback;
}

/**
 * The room in the visitor's frame (origin on the floor under the eyes, -z ahead): outside, its facade stands
 * `portalDistance` ahead with the floor at the top of the steps; inside, its centre is under the visitor, turned so
 * the side `facing` stands ahead.
 */
export function roomOffset(configuration: LibraryConfiguration, facing: number): { position: [number, number, number]; yaw: number } {
  if (configuration === 'inside') return { position: [0, 0, 0], yaw: Math.PI - sideAngle(facing) };
  return { position: [0, STEP_HEIGHT, -(LIBRARY.portalDistance + FACADE_Z)], yaw: 0 };
}

/** The visitor's frame in world space: on the floor under the recentred eyes, turned by its yaw. */
export function visitorFrame(pose: LibraryPose): { position: [number, number, number]; yaw: number } {
  return { position: [pose.head[0], floorUnder(pose), pose.head[2]], yaw: pose.yaw };
}

/** Composes a placement in the visitor's frame into world space. */
export function toWorld(pose: LibraryPose, local: { position: readonly [number, number, number]; yaw: number }): { position: [number, number, number]; yaw: number } {
  const frame = visitorFrame(pose), [x, y, z] = local.position;
  const cos = Math.cos(frame.yaw), sin = Math.sin(frame.yaw);
  return { position: [frame.position[0] + x * cos + z * sin, frame.position[1] + y, frame.position[2] - x * sin + z * cos], yaw: frame.yaw + local.yaw };
}

/** The room in world space for a configuration and the side faced inside. */
export function libraryPlacement(pose: LibraryPose, configuration: LibraryConfiguration, facing = 1): { position: [number, number, number]; yaw: number } {
  return toWorld(pose, roomOffset(configuration, facing));
}

/** A leaf's hinge in the room frame and its turn about +y. Left leaf hinged at -x; both swing into the room. */
export function leafPose(side: 'left' | 'right', openness: number): { hinge: [number, number, number]; rotationY: number } {
  const x = (side === 'left' ? -1 : 1) * LIBRARY.doorway.width / 2;
  const angle = LIBRARY.leaf.openAngle * Math.min(1, Math.max(0, openness));
  // Swinging inward (toward -z): the left leaf's free edge goes from +x toward -z, a turn of +angle about +y.
  return { hinge: [x, 0, LEAF_Z], rotationY: side === 'left' ? angle : -angle };
}

// ---------------------------------------------------------------- the clock

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const smooth = (t: number) => { const c = clamp(t); return c * c * (3 - 2 * c); };

/** The doors phase: the menu dims away over its first part, then the portal kindles out of the dark. */
export const DIM_END = 0.35;
/** The doors start to swing this far into the open phase (as the desktop doors and the sound sheet). */
export const SWING_START = 0.06;
/** The arrive fade through warm dark, as fractions of the arrive (or exit) phase: out, held at black, back in. */
export const ARRIVE_FADE = Object.freeze({ out: 0.2, hold: 0.08, in: 0.32 });
export const STILL_FADE = Object.freeze({ out: 0.4, hold: 0.1, in: 0.5 });
export const EXIT_FADE = Object.freeze({ out: 0.35, hold: 0.1, in: 0.55 });

export type LibraryMode = 'enter' | 'exit';

export interface LibraryFrame {
  /** Still playing; false once over. */
  active: boolean;
  done: boolean;
  phase: EntrancePhase | 'exit';
  /** Which arrangement is shown: nothing, the portal ahead with the hall beyond it, or the hall around the visitor. */
  configuration: LibraryConfiguration;
  /** The head-locked comfort fade to warm dark, 0..1: the one change over the whole view. */
  fade: number;
  /** The dark around the portal (a sphere beyond arm's reach, so hands stay visible), 0..1. */
  night: number;
  /** The menu's own backdrop dim (the menu system's scene dim), 0..1. */
  backdropDim: number;
  /** The menu's backdrop (sorcerer, atmosphere) is replaced by the library. */
  hideMenuBackdrop: boolean;
  /** The reader's screen (or panel) would stand between the visitor and the portal: keep it hidden. */
  hideReader: boolean;
  /** The portal's light, out of the dark, 0..1. */
  reveal: number;
  /** The doors, 0 closed .. 1 open (eased), and the angle each leaf turns about its hinge. */
  doorOpen: number;
  doorAngle: number;
  /** Lamplight pouring out of the doorway onto the steps, the shafts in it and the dust. */
  spill: number;
  shafts: number;
  dust: number;
  /** Lamps lit, continuous for the light's rise (0..LAMP_COUNT), and as a count. */
  lit: number;
  lampsLit: number;
}

export function createLibraryFrame(): LibraryFrame {
  return {
    active: false, done: true, phase: 'arrive', configuration: 'hidden', fade: 0, night: 0, backdropDim: 0,
    hideMenuBackdrop: false, hideReader: false, reveal: 0, doorOpen: 0, doorAngle: 0, spill: 0, shafts: 0, dust: 0, lit: 0, lampsLit: 0,
  };
}

/** When the arrive phase begins, in ms. */
export const arriveStart = (style: EntranceStyle): number => {
  const timing = ENTRANCE_TIMING[style];
  return timing.doors + timing.open + timing.hall;
};
const fadeFor = (style: EntranceStyle) => (ENTRANCE_TIMING[style].open > 0 ? ARRIVE_FADE : STILL_FADE);
/** The moment the view is fully faded and the hall is placed around the visitor, in ms after the entrance began. */
export const cutTime = (style: EntranceStyle): number => arriveStart(style) + ENTRANCE_TIMING[style].arrive * fadeFor(style).out;
/** The exit's cut: the hall is taken away and the menu returns. */
export const exitCutTime = (style: EntranceStyle): number => EXIT_TIMING[style] * EXIT_FADE.out;

/** Out, held, back in: the fade's opacity at a fraction of its phase. */
function fadeAt(progress: number, fade: { out: number; hold: number; in: number }): number {
  if (progress < fade.out) return smooth(progress / fade.out);
  if (progress < fade.out + fade.hold) return 1;
  return 1 - smooth((progress - fade.out - fade.hold) / fade.in);
}

function set(out: LibraryFrame, configuration: LibraryConfiguration, values: Partial<LibraryFrame>): LibraryFrame {
  out.configuration = configuration;
  out.fade = 0; out.night = 0; out.backdropDim = 0; out.reveal = 0; out.doorOpen = 0; out.spill = 0; out.shafts = 0; out.dust = 0;
  out.lit = 0; out.lampsLit = 0;
  Object.assign(out, values);
  out.doorAngle = LIBRARY.leaf.openAngle * out.doorOpen;
  out.hideMenuBackdrop = configuration !== 'hidden';
  out.hideReader = configuration === 'outside';
  return out;
}

const INSIDE: Partial<LibraryFrame> = Object.freeze({ reveal: 1, lit: LAMP_COUNT, lampsLit: LAMP_COUNT });

/**
 * The library `elapsed` ms after the entrance began. Doors: the menu dims, the portal kindles. Open: the doors
 * swing in on their hinges while the hall's lamps are lit bay by bay. Arrive: the view fades through warm dark,
 * the hall is placed around the visitor at black, and the view returns inside with the reader in front of the
 * asked-for case. Under `still` only the fade plays.
 */
export function libraryEntranceFrame(style: EntranceStyle, elapsed: number, out = createLibraryFrame()): LibraryFrame {
  const frame = entranceAt(style, elapsed);
  const timing = ENTRANCE_TIMING[style];
  const motion = style !== 'still';
  out.active = !frame.done; out.done = frame.done; out.phase = frame.phase;
  if (frame.done) return set(out, 'inside', INSIDE);
  const p = frame.progress;
  switch (frame.phase) {
    case 'doors': {
      const night = smooth(seg(p, 0, DIM_END));
      if (p < DIM_END) return set(out, 'hidden', { night, backdropDim: night });
      return set(out, 'outside', { night: 1, backdropDim: 1, reveal: 0.85 * smooth(seg(p, DIM_END, 1)) });
    }
    case 'open': {
      const spill = smooth(seg(p, 0.04, 0.7));
      const lampsInOpen = timing.hall === 0;
      return set(out, 'outside', {
        night: 1, backdropDim: 1, reveal: 0.85 + 0.15 * smooth(p), doorOpen: doorSwing(seg(p, SWING_START, 1)),
        spill, shafts: motion ? spill : 0, dust: motion ? spill : 0,
        lit: lampsInOpen ? Math.min(LAMP_COUNT, p * (LAMP_COUNT + 1)) : 0, lampsLit: lampsInOpen ? lampsLit(LAMP_COUNT, p) : 0,
      });
    }
    case 'hall':
      // Desktop styles only: the view stays at the doors here too (a headset never travels).
      return set(out, 'outside', {
        night: 1, backdropDim: 1, reveal: 1, doorOpen: 1, spill: 1, shafts: motion ? 1 : 0, dust: motion ? 1 : 0,
        lit: Math.min(LAMP_COUNT, p * (LAMP_COUNT + 1)), lampsLit: lampsLit(LAMP_COUNT, p),
      });
    case 'arrive': {
      const fade = fadeFor(style);
      const shade = fadeAt(p, fade);
      if (p < fade.out) {
        if (timing.open === 0) return set(out, 'hidden', { fade: shade });
        return set(out, 'outside', { fade: shade, night: 1, backdropDim: 1, reveal: 1, doorOpen: 1, spill: 1, shafts: motion ? 1 : 0, dust: motion ? 1 : 0, lit: LAMP_COUNT, lampsLit: LAMP_COUNT });
      }
      return set(out, 'inside', { ...INSIDE, fade: shade });
    }
  }
}

/** Leaving: the view fades through warm dark, the hall is taken away at black and the menu (the archive) returns. */
export function libraryExitFrame(style: EntranceStyle, elapsed: number, out = createLibraryFrame()): LibraryFrame {
  const length = EXIT_TIMING[style];
  const p = length > 0 ? clamp(elapsed / length) : 1;
  out.active = p < 1; out.done = p >= 1; out.phase = 'exit';
  if (p >= 1) return set(out, 'hidden', {});
  const shade = fadeAt(p, EXIT_FADE);
  return p < EXIT_FADE.out ? set(out, 'inside', { ...INSIDE, fade: shade }) : set(out, 'hidden', { fade: shade });
}

export function libraryFrame(mode: LibraryMode, style: EntranceStyle, elapsed: number, out = createLibraryFrame()): LibraryFrame {
  return mode === 'enter' ? libraryEntranceFrame(style, elapsed, out) : libraryExitFrame(style, elapsed, out);
}

/**
 * Where a press takes the clock: before the arrive fade, straight to its start, so the end state is reached through
 * the fade and never by a cut in plain view; once fading, the fade simply finishes.
 */
export function skipTo(mode: LibraryMode, style: EntranceStyle, elapsed: number): number {
  if (mode === 'exit') return elapsed;
  return Math.max(elapsed, arriveStart(style));
}

// ---------------------------------------------------------------- sound cues

export type LibraryCueName = 'doors-open' | 'hall-reveal' | 'arrive' | 'close';
/** Where a cue sounds: at the doors, in the hall beyond them, at the asked-for case ahead, or around the visitor. */
export type LibraryCuePlace = 'doors' | 'hall' | 'case' | 'visitor';
export interface LibraryCue { name: LibraryCueName; at: number; place: LibraryCuePlace }

/** The cues of a run, in order, in ms after it began. */
export function libraryCues(mode: LibraryMode, style: EntranceStyle): LibraryCue[] {
  if (mode === 'exit') return [{ name: 'close', at: 0, place: 'visitor' }];
  const timing = ENTRANCE_TIMING[style], cues: LibraryCue[] = [];
  if (timing.open > 0) {
    cues.push({ name: 'doors-open', at: timing.doors + timing.open * SWING_START, place: 'doors' });
    const lampPhase = timing.hall > 0 ? timing.doors + timing.open : timing.doors;
    const lampLength = timing.hall > 0 ? timing.hall : timing.open;
    cues.push({ name: 'hall-reveal', at: lampPhase + lampLength / (LAMP_COUNT + 1), place: 'hall' });
  }
  cues.push({ name: 'arrive', at: cutTime(style), place: 'case' });
  return cues;
}

// ---------------------------------------------------------------- flame

/** A lantern flame's brightness at `time` seconds (about 0.78..1.0): three unrelated slow waves, no randomness. */
export function flicker(time: number, seed: number): number {
  return 0.89 + 0.06 * Math.sin(time * 11.3 + seed * 5.1) + 0.035 * Math.sin(time * 23.9 + seed * 2.3) + 0.02 * Math.sin(time * 47.1 + seed * 7.7);
}
