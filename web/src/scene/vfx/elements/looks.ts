/**
 * How each element spell looks when a kingdom casts it in the match: the block's controls, set in code.
 *
 * The Patch block patch/elements (Ultra Elements by Humpalumps, MIT) has a demo with controls: size, intensity,
 * speed, one of each spell's three named looks, own colours, the shared `tune.*` multipliers, the particle budget,
 * camera shake and wind; and every spell has its own settings (spells.json in the library). The creator: "Set those
 * controls in code to match what I want." This file is that: for every spell, for each kingdom, rank and moment that
 * casts it (docs/play/ELEMENTS.md and the contract's who-gets-what table), the values that make it
 *  - read on Crownfall's board at the board's scale, in the match camera and in the spell shot;
 *  - never hide the victim's death or the squares for long (short holds, low smoke, small floor marks);
 *  - wear its kingdom: Korvenia occult violet, Kwind-09 arc and plague, Solforiz sun and fire, Aethelgard cold
 *    witchfire;
 *  - stay inside the runtime's cost budget at each quality tier (`particles`; the library's own tier already scales
 *    emission by the match's tier, so nothing here scales it again);
 *  - never clip to white on the match's grade: the library's auto exposure is not used in the match (runtime NOTES), so
 *    the brightest spells (Judgment, Supernova, Tsunami's foam, the Aegis) are set darker than the demo shows them.
 * A Queen's spell is larger than a Bishop's; a check's Aegis is quieter than a mate's shattering one.
 *
 * Scale. The library is built for a training ground in metres, its dummies 1.9 m tall, seen from about 12 m. The
 * runtime draws one library metre as BOARD_SCALE board units (shared/play/elements-runtime.ts: a dummy about as tall
 * as a piece), so a square is {@link LOOK_METRES_PER_SQUARE} library metres and the whole board (16 m) sits inside the
 * library's 18 m floor, the match camera at about the demo's distance. Lengths below (radius, reach, height) are
 * library metres at that scale.
 *
 * How the values combine (the library's tuning.js `settingsFor`, then `params`, as the runtime applies them): a spell's
 * own settings start from its defaults, then its named look (`look`); every setting tuning.js lists under Size is
 * multiplied by `size`, every one under Intensity by `intensity`, every shared one by its `tune.*`; then `params` set
 * their settings outright (a param is never scaled again), and own colours set the main and second. The node test
 * (shared/play/elements-looks.test.ts) holds every control inside the block's range and every resulting setting inside
 * its own range in spells.json, so nothing here depends on being clamped.
 *
 * Pure data and arithmetic with no Three.js, so the node tests reach it.
 */
import type { PieceKind } from "../../../core/types";
import type { QualityPreset } from "../../quality";
import type { VfxArmy } from "../wiring";
import type { ElementControls, ElementTuneKey } from "./index";
import { BOARD_SCALE, BOARD_TILE, ELEMENT_SPELL_IDS, type ElementSpellId } from "../../../../../shared/play/elements-runtime";

export { ELEMENT_SPELL_IDS };
export type { ElementControls, ElementSpellId, ElementTuneKey };

/** When a spell is cast. */
export type ElementMoment =
  /** A Bishop's or Queen's capture (and Solforiz's Phoenix, the Queen taking a Pawn). */
  | "capture"
  /** Korvenia's Guarded Aegis over a defended piece as the blow comes; the blow breaks it. */
  | "guard"
  /** The Aegis round a King in check, held while the check lasts. */
  | "check"
  /** Checkmate: the King's Aegis shattering, Solforiz's Supernova, Aethelgard's Blizzard (and Starfall or Thunderstorm if used). */
  | "mate"
  /** Aethelgard's Ice Wall as the King castles. */
  | "castle"
  /** Aurora Veil as a Pawn is crowned. */
  | "promote"
  /** A Knight's or Rook's blow (Wind Slash, Dust Devils, Upheaval, Fissure, Meteor). */
  | "flourish";

export interface LookContext {
  army: VfxArmy;
  /** The rank that casts: the caster for a capture, a guard or a flourish; the King for check, mate and castling; the rank a Pawn is crowned as. */
  rank: PieceKind;
  moment: ElementMoment;
  /** The piece the spell is over: the guarded piece under a Guarded Aegis (the dome is sized to it). */
  victim?: PieceKind;
  /** The quality tier. Not used for the particle budget: the library's own tier scales emission (runtime NOTES). */
  tier?: QualityPreset;
  /** The photosensitive option: no shake, and nothing brighter than the spell's own. */
  reduced?: boolean;
}

/** Library metres to one square, at which these looks were judged (see the file's comment). */
export const LOOK_METRES_PER_SQUARE = BOARD_TILE / BOARD_SCALE;

/** Each army's colours: `main` and `second` are spellLook.ts SPELL_LOOK's flame and core; `deep` and `accent` are for the spells that take a third. */
export const ARMY_PALETTE: Readonly<Record<VfxArmy, { main: string; second: string; deep: string; accent: string }>> = {
  /** Korvenia: occult violet, a lilac-white heart, a near-black violet, an orchid accent. */
  empire: { main: "#b43cff", second: "#f3dcff", deep: "#3a0f7a", accent: "#ff5ae0" },
  /** Kwind-09: the arc's blue-violet, its white, a dark indigo, and the plague's green. */
  kwind: { main: "#6b40ff", second: "#e6e0ff", deep: "#241a7a", accent: "#a8ff2a" },
  /** Solforiz: red-orange flame, gold core, a deep ember red, a molten orange. */
  sun: { main: "#ff4a14", second: "#ffd772", deep: "#a01e00", accent: "#ff8a2c" },
  /** Aethelgard: pale cyan witchfire, its white, a cold blue, a spectral teal. */
  ivory: { main: "#7fe6ff", second: "#f2feff", deep: "#2f7fd6", accent: "#5fffd8" },
};

/** Each army's two spell colours. */
export const ARMY_COLOURS: Readonly<Record<VfxArmy, { main: string; second: string }>> = {
  empire: { main: ARMY_PALETTE.empire.main, second: ARMY_PALETTE.empire.second },
  kwind: { main: ARMY_PALETTE.kwind.main, second: ARMY_PALETTE.kwind.second },
  sun: { main: ARMY_PALETTE.sun.main, second: ARMY_PALETTE.sun.second },
  ivory: { main: ARMY_PALETTE.ivory.main, second: ARMY_PALETTE.ivory.second },
};


export type Who = { army: VfxArmy | "every"; ranks: readonly PieceKind[]; moments: readonly ElementMoment[] };
interface Variant { when: { rank?: PieceKind; moment?: ElementMoment; victim?: readonly PieceKind[] }; controls: ElementControls }
export interface LookRow {
  /** Who casts it, by the contract's table. */
  who: Who;
  /** Why it looks as it does, in a line. */
  why: string;
  base: ElementControls;
  /** A spell every kingdom casts: its colours (and anything else) by army. */
  armies?: Partial<Record<VfxArmy, ElementControls>>;
  /** Changes for one rank, moment or victim, applied in order over the base and the army's. */
  variants?: readonly Variant[];
}

const P = ARMY_PALETTE;
const BISHOP: readonly PieceKind[] = ["b"], QUEEN: readonly PieceKind[] = ["q"];
const cap = (army: VfxArmy, ranks: readonly PieceKind[]): Who => ({ army, ranks, moments: ["capture"] });

/** The wind each kingdom's dust and air is tinted with (wind-slash `air`, dust devils' `air` and `sand`, earth's rock and dust). */
const AIR: Readonly<Record<VfxArmy, { air: string; sand: string; rock: string; dust: string }>> = {
  empire: { air: "#cfa6ff", sand: "#5c4d6a", rock: "#4a3d58", dust: "#7a6c88" },
  kwind: { air: "#b8acff", sand: "#4e5a6a", rock: "#454a44", dust: "#7a8070" },
  sun: { air: "#ffd29a", sand: "#a8784a", rock: "#3d2f25", dust: "#8a6e52" },
  ivory: { air: "#b0eeff", sand: "#b9cbd4", rock: "#8fa3ad", dust: "#b3c6ce" },
};
const byArmy = (make: (army: VfxArmy) => ElementControls): Record<VfxArmy, ElementControls> =>
  ({ empire: make("empire"), kwind: make("kwind"), sun: make("sun"), ivory: make("ivory") });

/**
 * The table: every spell, who casts it and its controls. Lengths are library metres (one square is
 * {@link LOOK_METRES_PER_SQUARE}); times are seconds before `speed`.
 */
export const LOOKS: Readonly<Record<ElementSpellId, LookRow>> = {
  // ---------------------------------------------------------------- Korvenia: the occult, violet
  "arcane-barrage": {
    who: cap("empire", BISHOP),
    why: "Seven violet plasma knots corkscrewing in from a rune circle: the void-swarm look in Korvenia's violet, fewer missiles so each streak reads; the circle dimmed (filmed: it clipped white in the shoulder shot).",
    base: {
      size: 0.85, intensity: 0.75, speed: 1.1, look: "third", color: { main: "#c050ff", second: P.empire.deep },
      tune: { flight: 0.9 }, particles: 0.8, shake: 0.3,
      params: { missiles: 7, weave: 1.1, homing: 5, core: "#e2b8ff" },
    },
  },
  rift: {
    who: cap("empire", BISHOP),
    why: "A jagged violet tear over the victim with a lilac-white edge; held briefly, so the death shows through the shards.",
    base: {
      size: 0.8, intensity: 1, speed: 1.1, look: "own", color: { main: P.empire.main, second: P.empire.second },
      tune: { hold: 0.6 }, particles: 0.8, shake: 0.35,
      params: { corruption: 1.3, lensing: 0.8, temperature: 9000 },
    },
  },
  portal: {
    who: cap("empire", BISHOP),
    why: "Two small violet rings, motes poured through: small (half a square) and quick so the far ring never stands between the camera and the kill; a lilac core so the stream reads violet, not white (filmed).",
    base: {
      size: 0.6, intensity: 0.85, speed: 1.25, look: "own", color: { main: P.empire.main, second: "#d9a8ff" },
      particles: 0.8, shake: 0.3,
      params: { reach: 0.65, corruption: 1.3, knockback: 0.7, clarity: 0.85, ripple: 1.2 },
    },
  },
  starfall: {
    who: { army: "empire", ranks: QUEEN, moments: ["capture", "mate"] },
    why: "A pocket of violet night over a square and a half, fourteen stars down, the last on the victim: the twilight look, tightened to the board; its floor circle dimmed and smaller (filmed: it read near white across three squares).",
    base: {
      size: 0.7, intensity: 0.55, speed: 1.15, look: "third", color: { main: "#b45cff", second: "#4a1fd6" },
      particles: 0.9, shake: 0.6,
      params: { stars: 14, duration: 1.4, height: 7.5, core: "#f6e8ff", night: 1.2 },
    },
    variants: [{ when: { moment: "mate" }, controls: { size: 0.85, intensity: 0.9, shake: 0.8, params: { stars: 18, duration: 1.5, height: 8, core: "#f6e8ff", night: 1.4 } } }],
  },
  singularity: {
    who: cap("empire", QUEEN),
    why: "A small black hole with a violet disk, drifting in and collapsing on the victim; held short so its lensing bends the board only for a moment; a cooler disk and a softer collapse (filmed: the collapse blew the shot out white).",
    base: {
      size: 0.7, intensity: 0.75, speed: 1.1, look: "second", color: { main: "#c070ff", second: "#9a6cff" },
      tune: { hold: 0.7 }, particles: 0.85, shake: 0.7,
      params: { temperature: 7000, lensing: 0.8, corruption: 1.2, tendrils: 1, collapse: 0.55 },
    },
  },
  "black-flame": {
    who: cap("empire", QUEEN),
    why: "A column of light-drinking black fire with a violet skin round the victim, kept to about a square so the squares beside it stay clear.",
    base: {
      size: 0.8, intensity: 1.1, speed: 1.2, look: "own", color: { main: P.empire.main, second: "#efdcff" },
      tune: { smoke: 0.6, embers: 1.1 }, particles: 0.85, shake: 0.5,
      params: { absorb: 1.1, corruption: 1.4, knockback: 0.6, swirl: 1.2 },
    },
  },

  // ---------------------------------------------------------------- Kwind-09: the arc and the plague
  "chain-arc": {
    who: cap("kwind", BISHOP),
    why: "A thick ultraviolet arc snapping to the victim, its lilac core reading against the dark arena (filmed: a whiter core read as plain white).",
    base: {
      size: 0.8, intensity: 0.95, speed: 1, look: "second", color: { main: "#7448ff", second: "#d4c8ff" },
      tune: { sparks: 0.9 }, particles: 0.8, shake: 0.3,
      params: { branches: 6, jag: 0.1, restrikes: 2 },
    },
  },
  "ball-lightning": {
    who: cap("kwind", BISHOP),
    why: "A small violet plasma ball drifting quickly in (twice the library's speed, so a long diagonal still lands in time) and bursting into a fan of bolts; a smaller, dimmer burst (filmed: the detonation clipped to a white star).",
    base: {
      size: 0.75, intensity: 0.75, speed: 1.1, look: "own", color: { main: "#8a6bff", second: P.kwind.main },
      tune: { flight: 2.2, sparks: 0.9 }, particles: 0.8, shake: 0.4,
      params: { wander: 0.6, instability: 1.2, blast: 0.7, bolts: 9, arcs: 1.2, core: "#d8ccff" },
    },
  },
  "toxic-bloom": {
    who: cap("kwind", BISHOP),
    why: "A lobbed blob of plague-green acid with an oily violet sheen and violet-grey fumes; a small pool that eats one square.",
    base: {
      size: 0.75, intensity: 1, speed: 1.1, look: "own", color: { main: "#a6ff2e", second: "#b9b4d6" },
      tune: { flight: 1.2 }, particles: 0.8, shake: 0.2,
      params: { iridescence: 0.5, corrosion: 0.8, fog: 0.8 },
    },
  },
  "corrosion-cloud": {
    who: cap("kwind", BISHOP),
    why: "A slumping carpet of plague-green gas over the victim, gone in three and a half seconds so the squares come back (filmed: the paler gas read cream under the hall's light).",
    base: {
      size: 0.75, intensity: 0.9, speed: 1.1, look: "own", color: { main: "#a8ff2a", second: "#8f93b8" },
      particles: 0.75, shake: 0.2, wind: { speed: 1.2, direction: 20 },
      params: { cloudTime: 3.5, fog: 0.7, cloudColor: "#86b840", corrosion: 0.9 },
    },
  },
  thunderstrike: {
    who: cap("kwind", QUEEN),
    why: "The Queen's strike: a white-violet return stroke with four restrikes and heavy sparks, the brightest thing Kwind-09 throws, held under white (filmed: into a guard dome the stroke clipped the frame).",
    base: {
      size: 1.1, intensity: 1.05, speed: 1, look: "own", color: { main: "#7a4dff", second: "#e4dcff" },
      tune: { sparks: 1.3 }, particles: 1, shake: 0.8,
      params: { branches: 8, restrikes: 4, jag: 0.1, damp: 1 },
    },
  },
  thunderstorm: {
    who: { army: "kwind", ranks: QUEEN, moments: ["capture", "mate"] },
    why: "The storm at its smallest (radius 5 m, under three squares) and shortest: a violet-lit deck, a little rain, strikes for three seconds.",
    base: {
      size: 1, intensity: 1.2, speed: 1.15, look: "own", color: { main: P.kwind.main, second: "#ebe6ff" },
      particles: 0.75, shake: 0.6,
      params: { radius: 5, duration: 3.2, height: 8, strikes: 1.2, rain: 0.5, sheets: 0.6, wind: 0.8, darkness: 0.7, wetness: 0.6, spin: 1.2, cloud: "#5d5a70" },
    },
    variants: [{ when: { moment: "mate" }, controls: { intensity: 1.4, shake: 0.8, params: { radius: 5.5, duration: 4, height: 8.5, strikes: 1.5, rain: 0.6, sheets: 0.8, wind: 1, darkness: 0.9, wetness: 0.7, spin: 1.4, cloud: "#4f4c63" } } }],
  },
  "plague-swarm": {
    who: cap("kwind", QUEEN),
    why: "Thousands of plague-green lanterns flashing in violet waves, wrapping the victim for two seconds; fewer insects for the budget; a cooler green, and the lanterns brighter than the library's (filmed twice: what reads is the wings glinting gold in the hall's warm light, so only the lanterns can carry the green).",
    base: {
      size: 0.85, intensity: 1.4, speed: 1.3, look: "own", color: { main: "#5cff4a", second: "#8f6bff" },
      tune: { hold: 0.67 }, particles: 0.8, shake: 0.2,
      params: { count: 0.8, sync: 0.8, chitin: "#121018", turbulence: 1.1 },
    },
  },
  cyclone: {
    who: cap("kwind", QUEEN),
    why: "A grey-violet ash funnel walking onto the victim and roping out in under three seconds; ion-tinted air.",
    base: {
      size: 0.8, intensity: 1, speed: 1.1, look: "own", color: { main: "#c9c0ff", second: "#4e4a66" },
      tune: { duration: 0.75, dust: 0.8 }, particles: 0.85, shake: 0.5,
      params: { drift: 4.5, debris: 1 },
    },
  },

  // ---------------------------------------------------------------- Solforiz: sun and fire
  fireball: {
    who: cap("sun", BISHOP),
    why: "A golden-hot fireball (2300 K) with a thin smoke tail, so the burst reads gold to orange and clears quickly.",
    base: {
      size: 0.8, intensity: 1.1, speed: 1, look: "own", color: { main: "#fff1d6", second: P.sun.second },
      tune: { flight: 1.1, smoke: 0.7, haze: 0.8, scorch: 0.8 }, particles: 0.85, shake: 0.45, wind: { speed: 1.5, direction: 20 },
      params: { temperature: 2300, soot: 0.6 },
    },
  },
  "ember-swarm": {
    who: cap("sun", BISHOP),
    why: "A ribbon of sun-gold embers winding round the victim; gold where the library is magenta, a shorter hold, little smoke; far dimmer and cooler than the library's (filmed: the shell round the victim whited out the whole frame for a second and a half).",
    base: {
      size: 0.85, intensity: 0.4, speed: 1.3, look: "own", color: { main: P.sun.second, second: "#2a2420" },
      tune: { hold: 0.75, smoke: 0.5, scorch: 0.7 }, particles: 0.75, shake: 0.2,
      params: { count: 0.5, temperature: 1500, arcane: 0.25 },
    },
  },
  "radiant-lance": {
    who: cap("sun", BISHOP),
    why: "A held beam of sunlight, gold sheath and white core, slimmer than the library's so it reads as a lance across the board; its sigil smaller and dimmer (filmed: the sigil at the hand clipped white and hid the beam).",
    base: {
      size: 0.65, intensity: 0.6, speed: 1.1, look: "own", color: { main: "#ffa21e", second: "#fff4d0" },
      tune: { dust: 0.6 }, particles: 0.85, shake: 0.35,
      params: { motes: 1.2, molten: 0.8 },
    },
  },
  "lava-geyser": {
    who: cap("sun", BISHOP),
    why: "A fountain of golden lava under the victim, two units tall and two seconds long, few bombs so the squares round it stay clean.",
    base: {
      size: 0.9, intensity: 0.75, speed: 1.1, look: "own", color: { main: "#ffe6c8", second: P.sun.second },
      tune: { haze: 0.8 }, particles: 0.8, shake: 0.5,
      params: { height: 4, width: 0.3, duration: 2.2, temperature: 1500, bombs: 0.6, plume: 0.6, spatter: 0.8, rim: 5 },
    },
  },
  judgment: {
    who: cap("sun", QUEEN),
    why: "The sky's hole tearing open and a slim shaft of gold landing on the victim; a lighter storm deck so the board stays lit; a deep gold core and low intensity so the hottest lanes stay gold, not white (filmed four times).",
    base: {
      size: 0.85, intensity: 0.4, speed: 1.1, look: "own", color: { main: "#ff8a10", second: "#ffb648" },
      tune: { dust: 0.6 }, particles: 0.9, shake: 0.8,
      params: { tilt: 12, rays: 0.55, scatter: 0.25, storm: 0.6, feathers: 1, molten: 0.9 },
    },
  },
  inferno: {
    who: cap("sun", QUEEN),
    why: "A roaring golden fire column on the victim, more embers than smoke, carried off by a light wind.",
    base: {
      size: 1, intensity: 1.25, speed: 1.1, look: "own", color: { main: "#ffe4c0", second: P.sun.second },
      tune: { height: 1.2, smoke: 0.8, embers: 1.1, haze: 1.1, scorch: 0.9 }, particles: 0.9, shake: 0.7, wind: { speed: 1.5, direction: 20 },
      params: { temperature: 2100, soot: 0.7 },
    },
  },
  "solar-flare": {
    who: cap("sun", QUEEN),
    why: "A miniature sun in Solforiz's red-orange and gold, flying fast and erupting into an arcade of loops over the victim.",
    base: {
      size: 0.9, intensity: 0.8, speed: 1, look: "own", color: { main: P.sun.main, second: P.sun.second },
      tune: { flight: 1.4, haze: 0.8 }, particles: 0.9, shake: 0.6,
      params: { loops: 1.2, corona: 1.2, flare: 1.1, granules: 9 },
    },
  },
  "fire-tornado": {
    who: cap("sun", QUEEN),
    why: "A golden fire funnel that stays on the victim (little wander) and fails after three seconds.",
    base: {
      size: 0.8, intensity: 1.15, speed: 1.1, look: "own", color: { main: "#ffe0b8", second: P.sun.second },
      tune: { duration: 0.67, smoke: 0.7, dust: 0.6, scorch: 0.8, embers: 1.3 }, particles: 0.85, shake: 0.6,
      params: { spin: 1.3, wander: 0.4, temperature: 2000 },
    },
  },
  phoenix: {
    who: cap("sun", QUEEN),
    why: "The sun-phoenix look, small for a Pawn and on a lower, quicker arc, bursting into burning feathers.",
    base: {
      size: 0.75, intensity: 1, speed: 1, look: "first", color: { main: "#ffe8c4", second: P.sun.second },
      tune: { flight: 1.3, scorch: 0.7 }, particles: 0.8, shake: 0.4,
      params: { arc: 0.8, feathers: 1.2, smoke: 0.4 },
    },
  },
  supernova: {
    who: { army: "sun", ranks: ["k"], moments: ["mate"] },
    why: "Solforiz's checkmate: a golden star swells over the King, collapses and blows out (the kilonova look, gold), the finale at full time; the star at 1.3 (the kilonova look's 0.8 times 1.6: filmed in the wide hold at 0.72 it was a spark over the King's head and its blast barely showed).",
    base: {
      size: 1.6, intensity: 0.85, speed: 1, look: "third", color: { main: P.sun.second, second: "#ffcf7a" },
      tune: { smoke: 0.6, sparks: 1 }, particles: 0.9, shake: 1.1,
      params: { soot: 0.9, pulsar: 0.5, collapse: 1.2, blast: 1.1, fireball: 0.9, rays: 0.9, lensing: 0.7 },
    },
  },

  // ---------------------------------------------------------------- Aethelgard: cold witchfire, ice and water
  "glacial-spike": {
    who: cap("ivory", BISHOP),
    why: "A clear cyan crystal flung at the victim, a ring of six ice spikes and a small frost nova round its square.",
    base: {
      size: 0.8, intensity: 1, speed: 1, look: "own", color: { main: "#b8f2ff", second: P.ivory.main },
      tune: { frost: 0.8, mist: 0.8, glints: 1.3 }, particles: 0.85, shake: 0.35,
      params: { spikes: 6, clarity: 1.4 },
    },
  },
  "tidal-lance": {
    who: cap("ivory", BISHOP),
    why: "A glass-clear jet of cold teal water, a short whip and little floor water.",
    base: {
      size: 0.8, intensity: 1, speed: 1, look: "own", color: { main: "#4fd8f0", second: P.ivory.second },
      tune: { mist: 0.9 }, particles: 0.85, shake: 0.35,
      params: { whip: 0.6, wetness: 0.6, clarity: 1.3 },
    },
  },
  geyser: {
    who: cap("ivory", BISHOP),
    why: "A cold teal geyser two units tall under the victim; a deeper tint, murkier water, fewer droplets and less splash and mist. (Filmed four times: the splash now takes the tint, but the column itself, the library's glass stream, still reads white up close whatever these settings.)",
    base: {
      size: 0.8, intensity: 0.6, speed: 1, look: "own", color: { main: "#14a0b8", second: P.ivory.second },
      tune: { mist: 0.5 }, particles: 0.85, shake: 0.4,
      params: { wetness: 0.7, clarity: 0.6, droplets: 0.4, splash: 0.6 },
    },
  },
  "absolute-zero": {
    who: cap("ivory", QUEEN),
    why: "A bell of freezing fog dropping on the victim's square and a square round it, held a moment and burst; less colour drained so the board stays readable; thinner, smaller and shorter (filmed: the white fog hid the victim and three squares for a second and a half).",
    base: {
      size: 0.65, intensity: 0.85, speed: 1.1, look: "own", color: { main: "#a8e4ff", second: P.ivory.main },
      tune: { hold: 0.5, mist: 0.5, dust: 0.6, haze: 0.5 }, particles: 0.85, shake: 0.6,
      params: { desaturate: 0.7, cracks: 1.2 },
    },
  },
  tsunami: {
    who: cap("ivory", QUEEN),
    why: "A wave under one and a half units tall and three squares wide curling over the victim: a clear teal body with white foam at its crest, little water left behind. (Filmed five times. Once the runtime gave the spray and mist the water's tint, the cloud still covered half the frame, so spray and mist are set outright low and the foam kept: the crash reads as a translucent teal haze with the victim in sight.)",
    base: {
      size: 0.47, intensity: 0.5, speed: 1.15, look: "own", color: { main: "#109aa8", second: "#d4eef0" },
      particles: 0.75, shake: 0.8,
      params: { wetness: 0.5, clarity: 0.7, foam: 0.5, spray: 0.15, mist: 0.2 },
    },
  },
  "frozen-lightning": {
    who: cap("ivory", QUEEN),
    why: "A witchfire bolt that freezes into a cyan lattice and shatters; the lattice held a little shorter.",
    base: {
      size: 1, intensity: 0.8, speed: 1, look: "own", color: { main: "#5fd8ff", second: "#a8e8ff" },
      tune: { hold: 0.7, mist: 0.8, frost: 0.8 }, particles: 0.9, shake: 0.7,
      params: { shatter: 1.2, core: P.ivory.second },
    },
  },
  blizzard: {
    who: { army: "ivory", ranks: ["k"], moments: ["mate"] },
    why: "Aethelgard's checkmate: driven snow round the mated King for three and a half seconds, a thinner whiteout so the King stays in sight.",
    base: {
      size: 0.75, intensity: 1.1, speed: 1, look: "own", color: { main: P.ivory.main, second: "#e2f6ff" },
      tune: { frost: 0.8 }, particles: 0.85, shake: 0.3, wind: { speed: 3, direction: 25 },
      params: { duration: 3.5, visibility: 0.6, spindrift: 0.8, hail: 0.4, refraction: 0.8 },
    },
  },
  "ice-wall": {
    who: { army: "ivory", ranks: ["k"], moments: ["castle"] },
    why: "A low, clear wall of seven ice spikes rising as the King castles: shorter than the King and clear enough to see the castling through.",
    base: {
      size: 0.7, intensity: 0.9, speed: 1, look: "own", color: { main: "#bff0ff", second: P.ivory.main },
      tune: { frost: 0.7 }, particles: 0.8, shake: 0.25,
      params: { wallSpikes: 7, clarity: 1.6 },
    },
  },

  // ---------------------------------------------------------------- Every kingdom, in its own colours
  aegis: {
    who: { army: "every", ranks: ["k", "b", "q"], moments: ["check", "guard", "mate"] },
    why: "A soap-film dome round the King in check: quiet (low hex, slow pulse, little distortion), as tall as the King and held; at mate it burns bright and ripples hard before it breaks; Korvenia's guard dome is sized to the piece it covers.",
    base: {
      size: 2, intensity: 0.4, speed: 1, look: "own", particles: 0.6, shake: 0,
      params: { hex: 0.6, distortion: 0.5, pulse: 0.4, duration: 20, anchor: "target" },
    },
    armies: {
      empire: { color: { main: P.empire.main, second: P.empire.deep }, params: { core: P.empire.second } },
      kwind: { color: { main: "#7a5cff", second: P.kwind.deep }, params: { core: P.kwind.second } },
      sun: { color: { main: "#ffb54a", second: "#ff6a1a" }, params: { core: "#fff4dc" } },
      ivory: { color: { main: "#4fc8ff", second: P.ivory.deep }, params: { core: P.ivory.second } },
    },
    variants: [
      { when: { moment: "mate" }, controls: { intensity: 1, particles: 0.9, shake: 1, params: { hex: 1.6, distortion: 1.6, pulse: 1.8, duration: 4 } } },
      { when: { moment: "guard" }, controls: { size: 1.4, intensity: 0.7, particles: 0.8, shake: 0.4, params: { hex: 1.2, distortion: 1.2, pulse: 1, duration: 3 } } },
      // The guard dome is as tall as the piece under it (PIECE_HEIGHT in pieces.ts, at the look scale).
      { when: { moment: "guard", victim: ["p"] }, controls: { size: 1.1 } },
      { when: { moment: "guard", victim: ["n", "b", "r"] }, controls: { size: 1.4 } },
      { when: { moment: "guard", victim: ["q"] }, controls: { size: 1.85 } },
    ],
  },
  "aurora-veil": {
    who: { army: "every", ranks: ["q", "r", "b", "n"], moments: ["promote"] },
    why: "Two short curtains of aurora in the kingdom's colours over the crowned Pawn, four and a half squares long and three seconds; three curtains for a Queen; kept dim enough that pale kingdoms do not wash to white (filmed: Aethelgard's read near white).",
    base: {
      size: 0.5, intensity: 0.7, speed: 1.2, look: "own", particles: 0.8, shake: 0,
      params: { curtains: 2, duration: 3, fold: 1.2, rays: 1.2, base: 2.6 },
    },
    armies: {
      empire: { color: { main: "#c46bff", second: "#4a1a9c" }, params: { fringe: P.empire.accent } },
      kwind: { color: { main: P.kwind.main, second: P.kwind.deep }, params: { fringe: "#b8ff4a" } },
      sun: { color: { main: "#ffb02e", second: P.sun.main }, params: { fringe: "#fff0b0" } },
      ivory: { color: { main: P.ivory.main, second: "#3f7fff" }, params: { fringe: P.ivory.second } },
    },
    variants: [{ when: { rank: "q" }, controls: { intensity: 0.85, params: { curtains: 3 } } }],
  },
  "wind-slash": {
    who: { army: "every", ranks: ["n"], moments: ["flourish"] },
    why: "The Knight's cut: a low pressure blade, a shear of stone dust in the kingdom's tint, a score in the floor; stronger and larger than the library's (filmed: at its own strength it was all but invisible at board scale).",
    base: {
      size: 1.6, intensity: 2.2, speed: 1, look: "own", particles: 1, shake: 0.3,
      params: { slashSpeed: 28, scratch: 1.2, tilt: 40, refraction: 1.8 },
    },
    armies: byArmy((army) => ({ color: { main: AIR[army].air, second: AIR[army].dust } })),
  },
  "dust-devils": {
    who: { army: "every", ranks: ["n"], moments: ["flourish"] },
    why: "Three small dust devils round the Knight's landing square, braiding and blowing out in two seconds, light tracks.",
    base: {
      size: 0.55, intensity: 0.9, speed: 1.1, look: "own", particles: 0.75, shake: 0.2,
      tune: { debris: 0.5 }, params: { duration: 2, weave: 1.2, tracks: 0.4, grit: 0.8 },
    },
    armies: byArmy((army) => ({ color: { main: AIR[army].sand, second: AIR[army].air } })),
  },
  upheaval: {
    who: { army: "every", ranks: ["r"], moments: ["flourish"] },
    why: "The Rook's blow: a line of five rock spikes from the Rook to the victim, a unit tall, crumbling in a second and a half (filmed: at 0.7 the spikes were lost among the figures).",
    base: {
      size: 1, intensity: 1.2, speed: 1.1, look: "own", particles: 0.85, shake: 0.6,
      tune: { hold: 0.5, dust: 1.3 }, params: { spikes: 5, crack: 1.3 },
    },
    armies: byArmy((army) => ({
      color: { main: AIR[army].rock, second: AIR[army].dust },
      ...(army === "sun" ? { params: { heat: 0.5, glow: 0.7 } } : {}),
    })),
  },
  fissure: {
    who: { army: "every", ranks: ["r"], moments: ["flourish"] },
    why: "The Rook's blow: a crack unzipping to the victim and splitting under it, magma in the kingdom's colour (the hottest the library allows, so the tint shows through the blackbody: filmed at 2200 K it read orange whoever cast it), closing in two seconds.",
    base: {
      size: 0.5, intensity: 1, speed: 1.1, look: "own", particles: 0.8, shake: 0.6,
      tune: { hold: 0.45, dust: 0.8, haze: 0.8, debris: 0.8 }, params: { lips: 3, lipHeight: 0.3, steam: 0.8 },
    },
    armies: {
      empire: { color: { main: "#b07cff", second: "#b07cff" }, params: { temperature: 2600 } },
      kwind: { color: { main: "#7f9cff", second: "#7f9cff" }, params: { steam: 1, temperature: 2600 } },
      sun: { color: { main: "#ffd8a8", second: "#ffd8a8" }, params: { temperature: 1500 } },
      ivory: { color: { main: "#8fe0ff", second: "#8fe0ff" }, params: { steam: 1.2, temperature: 2600 } },
    },
  },
  meteor: {
    who: { army: "every", ranks: ["r"], moments: ["flourish"] },
    why: "The Rook's long-range take: a boulder torn from the floor, lobbed on a low arc and cratering the victim's square; the heaviest shake of the flourishes.",
    base: {
      size: 0.9, intensity: 1.1, speed: 1.1, look: "own", particles: 0.85, shake: 0.8,
      params: { arc: 3, rim: 5, meteorHeat: 0.5 },
    },
    armies: byArmy((army) => ({
      color: { main: AIR[army].rock, second: AIR[army].dust },
      params: { meteorHeat: army === "sun" ? 1 : 0.5 },
    })),
  },
};

const BLOCK: Readonly<Record<"size" | "intensity" | "speed" | "particles" | "shake", readonly [number, number]>> = {
  size: [0.4, 2], intensity: [0.25, 2.5], speed: [0.1, 2], particles: [0.1, 2], shake: [0, 2],
};
const clamp = (value: number, [low, high]: readonly [number, number]) => Math.min(high, Math.max(low, value));

function merge(into: ElementControls, from: ElementControls): ElementControls {
  const { tune, params, color, wind, ...rest } = from;
  Object.assign(into, rest);
  if (color) into.color = { ...color };
  if (wind) into.wind = { ...wind };
  if (tune) into.tune = { ...into.tune, ...tune };
  if (params) into.params = { ...into.params, ...params };
  return into;
}

function matches(variant: Variant, context: LookContext): boolean {
  const { rank, moment, victim } = variant.when;
  if (rank && rank !== context.rank) return false;
  if (moment && moment !== context.moment) return false;
  if (victim && !(context.victim && victim.includes(context.victim))) return false;
  return true;
}

/**
 * The controls for one cast. A spell asked for by someone the table does not list still gets its own look, in the
 * asking army's colours when the row has them per army, else the spell's own.
 */
export function elementLook(spell: ElementSpellId, context: LookContext): ElementControls {
  const row = LOOKS[spell];
  const out = merge({}, row.base);
  const army = row.armies?.[context.army];
  if (army) merge(out, army);
  for (const variant of row.variants ?? []) if (matches(variant, context)) merge(out, variant.controls);
  if (out.color === undefined && row.who.army === "every") out.color = { ...ARMY_COLOURS[context.army] };
  if (context.reduced) { out.shake = 0; if (out.intensity !== undefined) out.intensity = Math.min(out.intensity, 1); }
  for (const key of Object.keys(BLOCK) as (keyof typeof BLOCK)[]) if (out[key] !== undefined) out[key] = clamp(out[key]!, BLOCK[key]);
  return out;
}

/** Who casts a spell, for docs and the proof's table. */
export function lookWho(spell: ElementSpellId): Who {
  return LOOKS[spell].who;
}
