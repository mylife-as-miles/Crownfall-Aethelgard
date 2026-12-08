/**
 * The arithmetic of the element spells (Ultra Elements by Humpalumps, MIT) in the gambit match, with no Three.js, so
 * the node tests reach it (shared/play/elements-runtime.test.ts). The drawing is web/src/scene/vfx/elements/.
 *
 * - The 39 spells as the block lists them (block.json's `spell` choice), and how each sits in the match: the library
 *   module and form that draws it, its shape and phase timing (spells.json), the mark it leaves, the death it gives.
 * - The board mapping: the library is built for a flat floor at y = 0 inside an 18 m wall, around training dummies
 *   1.9 m tall; the board is 8 squares of {@link BOARD_TILE} at {@link BOARD_TOP_DEFAULT} with pieces about 1 unit
 *   tall. One library metre is {@link BOARD_SCALE} board units, so a dummy stands as tall as a piece.
 * - When the blow lands (a fixed time from the cast, never the GPU's), and when nothing is left.
 */

/** The 39 spells, as block.json's `spell` choice names them, in its order. */
export const ELEMENT_SPELL_IDS = [
  "thunderstrike", "chain-arc", "ball-lightning", "thunderstorm",
  "fireball", "inferno", "phoenix", "ember-swarm",
  "tidal-lance", "geyser", "tsunami",
  "glacial-spike", "ice-wall", "absolute-zero", "blizzard",
  "upheaval", "meteor", "fissure", "lava-geyser",
  "cyclone", "wind-slash", "dust-devils",
  "singularity", "rift", "portal",
  "judgment", "radiant-lance", "solar-flare", "aurora-veil", "supernova",
  "toxic-bloom", "corrosion-cloud", "plague-swarm",
  "arcane-barrage", "aegis", "starfall",
  "frozen-lightning", "fire-tornado", "black-flame",
] as const;
export type ElementSpellId = (typeof ELEMENT_SPELL_IDS)[number];

export type ElementGroup = "Lightning" | "Fire" | "Water" | "Ice" | "Earth" | "Wind" | "Void" | "Light" | "Acid" | "Arcane" | "Two at once";

/** How a spell travels (cast.js): a projectile flies, a beam is held, the rest land where they are cast. */
export type ElementShape = "projectile" | "beam" | "strike" | "area" | "self";

/** The library's phase clock for a spell (spells.json `timing`), in seconds at speed 1. */
export interface ElementTiming {
  charge: number;
  impact: number;
  linger: number;
  /** A beam's hold, or a projectile's longest flight. */
  sustain?: number;
}

export interface ElementSpellInfo {
  id: ElementSpellId;
  name: string;
  group: ElementGroup;
  /** The library module (spells.json `id`) and, where it has several, the form. */
  module: string;
  form: string;
  shape: ElementShape;
  timing: ElementTiming;
  /** A projectile's speed in library metres a second (its `speed` setting), when it has one. */
  speed?: number;
  /** What the match lays on the stone (spells/spell.ts SpellMark). */
  mark: "burn" | "thaw" | "none";
  /**
   * How a piece dies under it (spells/spell.ts SpellDeath): `burn` for fire, light and lightning; `pierce` for what runs
   * it through (ice spikes, arcane missiles, the wind's blade: the library reports no pin, so the body falls at once);
   * `fall` for the rest (water, cold, wind, earth, void, acid), struck down with no fire. Elements carry no blood of
   * their own. The spells that never kill (Aegis, Aurora Veil, Ice Wall) keep the default; no capture casts them.
   */
  death: "burn" | "pierce" | "fall";
  /** How much air over the piece its shot keeps, in board units (spells/spell.ts SpellEntry.air). */
  air?: number;
  /** Its travel from the hand is the show (spells/spell.ts SpellEntry.travels). */
  travels?: boolean;
  /**
   * Seconds after the impact phase begins that the blow reads as landing: the wave's crash, the first star's fall.
   * 0 for a spell that hits as its impact begins.
   */
  blowIntoImpact: number;
  /** A travel that does not follow the distance (a meteor's fall, a rift's hold, a lance's channel), in seconds. */
  travel?: number;
  /** How much longer than a straight line a projectile's path is (the Phoenix's curve): its flight is that much longer. */
  pathFactor?: number;
}

type Row = Omit<ElementSpellInfo, "id" | "mark" | "death" | "blowIntoImpact"> & Partial<Pick<ElementSpellInfo, "mark" | "death" | "blowIntoImpact">>;

const T = (charge: number, impact: number, linger: number, sustain?: number): ElementTiming => (sustain === undefined ? { charge, impact, linger } : { charge, impact, linger, sustain });

const ROWS: Readonly<Record<ElementSpellId, Row>> = {
  thunderstrike: { name: "Thunderstrike", group: "Lightning", module: "lightning", form: "Thunderstrike", shape: "strike", timing: T(0.6, 0.8, 1.6, 1.8), mark: "burn", air: 1.6 },
  "chain-arc": { name: "Chain Arc", group: "Lightning", module: "lightning", form: "Chain Arc", shape: "strike", timing: T(0.6, 0.8, 1.6, 1.8), mark: "burn", travels: true },
  "ball-lightning": { name: "Ball Lightning", group: "Lightning", module: "ball-lightning", form: "", shape: "projectile", timing: T(0.9, 0.5, 2.6, 8), speed: 3.6, mark: "burn", travels: true },
  thunderstorm: { name: "Thunderstorm", group: "Lightning", module: "thunderstorm", form: "", shape: "area", timing: T(1.6, 0.3, 11), mark: "burn", air: 3 },
  fireball: { name: "Fireball", group: "Fire", module: "fire", form: "Fireball", shape: "projectile", timing: T(0.7, 0.25, 5, 2.6), speed: 18, mark: "burn", travels: true },
  // Inferno and Upheaval rise where they are cast (fire.js and earth.js travel return at once).
  inferno: { name: "Inferno", group: "Fire", module: "fire", form: "Inferno", shape: "strike", timing: T(0.7, 0.25, 5, 2.6), speed: 18, mark: "burn", air: 1.2 },
  phoenix: { name: "Phoenix", group: "Fire", module: "phoenix", form: "", shape: "projectile", timing: T(0.9, 0.35, 3.6, 6), speed: 9, pathFactor: 1.73, mark: "burn", travels: true },
  "ember-swarm": { name: "Ember Swarm", group: "Fire", module: "ember-swarm", form: "", shape: "area", timing: T(2.6, 1.6, 6.8), mark: "burn", air: 1 },
  "tidal-lance": { name: "Tidal Lance", group: "Water", module: "water", form: "Tidal Lance", shape: "beam", timing: T(0.6, 0.35, 3, 1.4), speed: 32, mark: "none", travels: true , death: "fall" },
  geyser: { name: "Geyser", group: "Water", module: "water", form: "Geyser", shape: "beam", timing: T(0.6, 0.35, 3, 1.4), mark: "none", air: 1.6 , death: "fall" },
  tsunami: { name: "Tsunami", group: "Water", module: "tsunami", form: "", shape: "area", timing: T(1, 2.8, 3.2), mark: "none", air: 2, blowIntoImpact: 1.6 , death: "fall" },
  "glacial-spike": { name: "Glacial Spike", group: "Ice", module: "ice", form: "Glacial Spike", shape: "projectile", timing: T(0.8, 0.3, 6.5), speed: 24, mark: "thaw", travels: true , death: "pierce" },
  // The wall runs along the stone at 30 m/s to just short of its target (ice.js travel).
  "ice-wall": { name: "Ice Wall", group: "Ice", module: "ice", form: "Ice Wall", shape: "projectile", timing: T(0.8, 0.3, 6.5), speed: 30, pathFactor: 0.85, mark: "thaw" },
  "absolute-zero": { name: "Absolute Zero", group: "Ice", module: "absolute-zero", form: "", shape: "area", timing: T(1.3, 0.25, 6), mark: "thaw", air: 1 , death: "fall" },
  blizzard: { name: "Blizzard", group: "Ice", module: "blizzard", form: "", shape: "area", timing: T(1, 0.35, 7.6), mark: "thaw", air: 2 , death: "fall" },
  upheaval: { name: "Upheaval", group: "Earth", module: "earth", form: "Upheaval", shape: "strike", timing: T(0.5, 0.35, 4.3), mark: "burn" , death: "fall" },
  // Meteor charges for a second, then falls from the sky in about 1.4 s, wherever it was cast from (earth.js).
  meteor: { name: "Meteor", group: "Earth", module: "earth", form: "Meteor", shape: "projectile", timing: T(1, 0.35, 4.3), travel: 1.4, mark: "burn", air: 2.4 },
  fissure: { name: "Fissure", group: "Earth", module: "fissure", form: "", shape: "area", timing: T(0.9, 0.35, 6), mark: "burn" , death: "fall" },
  "lava-geyser": { name: "Lava Geyser", group: "Earth", module: "lava-geyser", form: "", shape: "area", timing: T(1.1, 0.3, 8), mark: "burn", air: 2 },
  // Cyclone drifts to its target (about 4.2 m/s); Wind Slash charges in 0.35 s and flies at about 15 m/s (wind.js).
  cyclone: { name: "Cyclone", group: "Wind", module: "wind", form: "Cyclone", shape: "projectile", timing: T(0.9, 0.3, 3.5, 8), speed: 4.2, mark: "none", air: 1.4 , death: "fall" },
  "wind-slash": { name: "Wind Slash", group: "Wind", module: "wind", form: "Wind Slash", shape: "projectile", timing: T(0.35, 0.15, 1, 8), speed: 15.3, mark: "none", travels: true , death: "pierce" },
  "dust-devils": { name: "Dust Devils", group: "Wind", module: "dust-devils", form: "", shape: "area", timing: T(0.9, 0.4, 7.2), mark: "none", air: 1.2 , death: "fall" },
  singularity: { name: "Singularity", group: "Void", module: "void", form: "Singularity", shape: "projectile", timing: T(1, 0.55, 3.2), speed: 6, mark: "burn", travels: true , death: "fall" },
  // Rift charges in 0.6 s and holds open for its `hold` (2.6 s) before it closes on the piece (void.js).
  rift: { name: "Rift", group: "Void", module: "void", form: "Rift", shape: "projectile", timing: T(0.6, 0.55, 3.2), travel: 2.6, mark: "burn", travels: true , death: "fall" },
  portal: { name: "Portal", group: "Void", module: "portal", form: "", shape: "area", timing: T(1.2, 2.4, 2), mark: "burn", air: 1.4, blowIntoImpact: 1 , death: "fall" },
  // Judgment strikes (light.js formShapes): no held beam, the column comes down as its impact begins.
  judgment: { name: "Judgment", group: "Light", module: "light", form: "Judgment", shape: "strike", timing: T(1.3, 0.55, 3.4, 2), mark: "burn", air: 2.4, blowIntoImpact: 0.15 },
  // The lance channels for 1.2 s before its blow (measured; light.js sets its own channel per form).
  "radiant-lance": { name: "Radiant Lance", group: "Light", module: "light", form: "Radiant Lance", shape: "beam", timing: T(1.3, 0.55, 3.4, 2), travel: 1.2, mark: "burn", travels: true },
  "solar-flare": { name: "Solar Flare", group: "Light", module: "solar-flare", form: "", shape: "projectile", timing: T(0.9, 0.5, 2.8), speed: 8, mark: "burn", travels: true },
  "aurora-veil": { name: "Aurora Veil", group: "Light", module: "aurora-veil", form: "", shape: "area", timing: T(1.2, 1, 5.5), mark: "none", air: 2.4 },
  supernova: { name: "Supernova", group: "Light", module: "supernova", form: "", shape: "area", timing: T(1.8, 1.4, 3.4), mark: "burn", air: 2, blowIntoImpact: 0.3 },
  "toxic-bloom": { name: "Toxic Bloom", group: "Acid", module: "acid", form: "Toxic Bloom", shape: "projectile", timing: T(0.6, 0.3, 6), speed: 10, mark: "burn", travels: true , death: "fall" },
  "corrosion-cloud": { name: "Corrosion Cloud", group: "Acid", module: "acid", form: "Corrosion Cloud", shape: "projectile", timing: T(0.6, 0.3, 6), speed: 10, mark: "burn", air: 1.2 , death: "fall" },
  "plague-swarm": { name: "Plague Swarm", group: "Acid", module: "plague-swarm", form: "", shape: "area", timing: T(2, 1.8, 8), mark: "burn", air: 1.2 , death: "fall" },
  "arcane-barrage": { name: "Arcane Barrage", group: "Arcane", module: "arcane", form: "Arcane Barrage", shape: "projectile", timing: T(0.55, 0.12, 1.1), speed: 24, pathFactor: 2.2, mark: "burn", travels: true , death: "pierce" },
  // Aegis has no flight (arcane.js travel returns at once) and sets its own clock as it charges: 0.4 s to rise, 0.35 to
  // form, then its `duration` (6 s by default) and 2 s more.
  aegis: { name: "Aegis", group: "Arcane", module: "arcane", form: "Aegis", shape: "self", timing: T(0.4, 0.35, 8), mark: "none" },
  starfall: { name: "Starfall", group: "Arcane", module: "starfall", form: "", shape: "area", timing: T(1.1, 2, 2.4), speed: 30, mark: "burn", air: 3, blowIntoImpact: 0.5 },
  "frozen-lightning": { name: "Frozen Lightning", group: "Two at once", module: "frozen-lightning", form: "", shape: "strike", timing: T(0.8, 2, 2.4), mark: "thaw", air: 1.6 , death: "pierce" },
  "fire-tornado": { name: "Fire Tornado", group: "Two at once", module: "fire-tornado", form: "", shape: "area", timing: T(1, 0.3, 4.5), mark: "burn", air: 2 },
  "black-flame": { name: "Black Flame", group: "Two at once", module: "black-flame", form: "", shape: "area", timing: T(1, 3, 2.2), mark: "burn", air: 1.6, blowIntoImpact: 0.6 },
};

const INFO = Object.fromEntries(ELEMENT_SPELL_IDS.map((id) => {
  const row = ROWS[id];
  return [id, { id, mark: "burn", death: "burn", blowIntoImpact: 0, ...row } satisfies ElementSpellInfo];
})) as Readonly<Record<ElementSpellId, ElementSpellInfo>>;

export function isElementSpellId(value: string): value is ElementSpellId {
  return (ELEMENT_SPELL_IDS as readonly string[]).includes(value);
}

/** Everything the match needs to know about one spell. */
export function elementSpellInfo(id: ElementSpellId): ElementSpellInfo {
  return INFO[id];
}

// --- the board in the library's world ------------------------------------------------------------------------------

/** Board units per library metre: a training dummy (1.9 m) stands about as tall as a piece (0.78 to 1.2). */
export const BOARD_SCALE = 0.5;
/** The match's board (web/src/scene/board.ts), for the tests; the runtime is given the real ones. */
export const BOARD_TILE = 1.02;
export const BOARD_TOP_DEFAULT = 0;
/** The library's world ends at a wall 18 m from its middle (vfx/common.js ARENA.radius). */
export const LIBRARY_RADIUS = 18;

export interface XYZ { x: number; y: number; z: number }

/** A point on the board (board units) in the library's world (metres, floor at y = 0, board centre at the origin). */
export function toLibrary(point: XYZ, boardTop = BOARD_TOP_DEFAULT, scale = BOARD_SCALE): XYZ {
  return { x: point.x / scale, y: (point.y - boardTop) / scale, z: point.z / scale };
}

/** A point in the library's world back on the board. */
export function toBoard(point: XYZ, boardTop = BOARD_TOP_DEFAULT, scale = BOARD_SCALE): XYZ {
  return { x: point.x * scale, y: point.y * scale + boardTop, z: point.z * scale };
}

/**
 * The library-to-board transform as a column-major 4x4 (three's Matrix4.elements order): a uniform scale and a lift to
 * the board top. The runtime draws the library's world through a camera whose view is the match camera's times this,
 * so every pixel lands where the board point would, and depth matches the match's depth buffer.
 */
export function libraryToBoardMatrix(boardTop = BOARD_TOP_DEFAULT, scale = BOARD_SCALE): number[] {
  return [scale, 0, 0, 0, 0, scale, 0, 0, 0, 0, scale, 0, 0, boardTop, 0, 1];
}

/** True when a library point is inside the library's wall with room for a spell `radius` metres across. */
export function insideLibrary(point: XYZ, radius = 0): boolean {
  return Math.hypot(point.x, point.z) + radius < LIBRARY_RADIUS - 0.7;
}

// --- timing -------------------------------------------------------------------------------------------------------

/** How long a projectile flies: the library's own speed over the distance, at least a tenth of a second. */
export function flightSeconds(info: ElementSpellInfo, from: XYZ | null, to: XYZ, speed = info.speed ?? 15): number {
  if (info.shape !== "projectile") return 0;
  if (info.travel !== undefined) return info.travel;
  if (!from) return 0;
  const d = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) * (info.pathFactor ?? 1);
  const seconds = d / Math.max(0.5, speed);
  return Math.max(0.1, Math.min(info.timing.sustain ?? 4, seconds));
}

export interface ElementPlan {
  /** Seconds from the cast to the blow, on the match's clock. */
  blowAt: number;
  /** Seconds from the cast until nothing is left (a held cast: until it is released, then {@link ElementPlan.fade}). */
  duration: number;
  /** For a held cast, seconds from its release until nothing is left. */
  fade: number;
  /** The time scale the cast's clock runs at (the `speed` control). */
  speed: number;
}

/**
 * When a cast's blow lands and when it is over. `from` and `to` are in library metres. `speed` is the block's speed
 * control (0.1 to 2): everything plays that much faster. A beam is held for its sustain unless `held`.
 */
export function planElementCast(id: ElementSpellId, options: { from?: XYZ | null; to: XYZ; speed?: number; held?: boolean; flightSpeed?: number }): ElementPlan {
  const info = INFO[id];
  const speed = clamp(options.speed ?? 1, 0.1, 2);
  const t = info.timing;
  const travel = info.shape === "projectile" ? flightSeconds(info, options.from ?? null, options.to, options.flightSpeed)
    : info.shape === "beam" ? (info.travel ?? t.sustain ?? 0) : 0;
  const blow = t.charge + travel + info.blowIntoImpact;
  const whole = t.charge + travel + t.impact + t.linger;
  return { blowAt: blow / speed, duration: (options.held ? Infinity : whole) / speed, fade: (t.impact + t.linger) / speed, speed };
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

// --- the block's controls as each module's own settings (ported from the block's tuning.js, Patch, MIT) ------------

/** The settings that make each module bigger (tuning.js SIZE). */
export const SIZE_SETTINGS: Readonly<Record<string, readonly string[]>> = {
  "plague-swarm": ["size", "radius"], acid: ["size"], starfall: ["size", "radius"], arcane: ["shield", "spread"],
  fissure: ["width", "reach", "depth"], "lava-geyser": ["height", "width"], earth: ["size", "height", "meteorSize"],
  "ember-swarm": ["size", "radius"], phoenix: ["size"], fire: ["size"], "black-flame": ["size", "height"], "fire-tornado": ["size", "height"],
  "frozen-lightning": ["thickness", "spurs"], "absolute-zero": ["radius"], blizzard: ["radius"], ice: ["size", "wallHeight", "wallWidth"],
  "aurora-veil": ["height", "length"], "solar-flare": ["size"], supernova: ["size"], light: ["width", "sigil", "lance"],
  "ball-lightning": ["size", "reach"], thunderstorm: ["radius"], lightning: ["crawl", "cloud"], portal: ["size", "reach"], void: ["size"],
  tsunami: ["height", "width"], water: ["size", "height"], "dust-devils": ["size", "spread"], wind: ["size", "slashSize"],
};

/** The settings that make each module stronger (tuning.js POWER). */
export const POWER_SETTINGS: Readonly<Record<string, readonly string[]>> = {
  "plague-swarm": ["glow", "corrosion"], acid: ["glow", "drips", "bubbles"], starfall: ["intensity", "sparkles"], arcane: ["intensity", "sparkles"],
  fissure: ["intensity", "debris"], "lava-geyser": ["intensity", "surge", "bombs"], earth: ["debris", "dust", "crack", "shake"],
  "ember-swarm": ["glow", "exposure"], phoenix: ["intensity", "embers"], fire: ["intensity", "embers"], "black-flame": ["intensity", "embers"],
  "fire-tornado": ["intensity", "flames"], "frozen-lightning": ["intensity", "glints"], "absolute-zero": ["frost", "glints", "shards"],
  blizzard: ["strength", "snow", "streaks"], ice: ["glints", "shards", "mist", "nova"], "aurora-veil": ["intensity", "light"],
  "solar-flare": ["intensity", "sparks"], supernova: ["intensity", "sparks"], light: ["intensity", "glow"], "ball-lightning": ["intensity", "sparks"],
  thunderstorm: ["intensity", "strikes"], lightning: ["intensity", "sparks"], portal: ["stream", "sparks", "swirl"], void: ["gravity", "disk", "tendrils"],
  tsunami: ["foam", "spray", "mist"], water: ["droplets", "splash", "mist"], "dust-devils": ["strength", "dust", "streaks"], wind: ["strength", "dust", "streaks"],
};

/** The shared `tune.*` controls and the setting each multiplies (tuning.js SHARED). */
export const TUNE_SETTINGS: Readonly<Record<string, string>> = {
  height: "height", duration: "duration", hold: "hold", flight: "speed", haze: "haze", smoke: "smoke", dust: "dust", mist: "mist",
  sparks: "sparks", embers: "embers", debris: "debris", scorch: "scorch", frost: "frost", glints: "glints",
};

/** The settings that are each module's main colour and its second (tuning.js COLOURS). */
export const COLOUR_SETTINGS: Readonly<Record<string, readonly string[]>> = {
  "plague-swarm": ["color", "color2"], acid: ["color", "fogColor"], starfall: ["color", "glow"], arcane: ["color", "glow"], fissure: ["tint"],
  "lava-geyser": ["tint"], earth: ["rockColor", "dustColor"], "ember-swarm": ["arcaneColor", "ash"], phoenix: ["tint"], fire: ["tint"],
  "black-flame": ["rim", "core"], "fire-tornado": ["tint"], "frozen-lightning": ["glow", "tint"], "absolute-zero": ["tint", "glow"],
  blizzard: ["glow", "air"], ice: ["tint", "glow"], "aurora-veil": ["color", "top"], "solar-flare": ["color", "core"], supernova: ["star", "shock"],
  light: ["color", "core"], "ball-lightning": ["plasma", "glow"], thunderstorm: ["glow", "core"], lightning: ["glow", "core"], portal: ["rim", "core"],
  void: ["edge", "tint"], tsunami: ["tint", "foamColor"], water: ["tint"], "dust-devils": ["sand", "air"], wind: ["air", "dustColor"],
};

/** A module's settings as the library holds them: defaults, ranges ([min, max, step] for numbers), named looks. */
export interface ModuleSettings {
  id: string;
  defaults: Readonly<Record<string, number | string>>;
  ranges?: Readonly<Record<string, unknown>>;
  presets?: Readonly<Record<string, Readonly<Record<string, number | string>>>>;
}

/** The part of the block's controls that becomes settings (index.ts ElementControls). */
export interface SettingControls {
  size?: number;
  intensity?: number;
  look?: "own" | "first" | "second" | "third";
  color?: { main: string; second: string };
  tune?: Partial<Record<string, number>>;
  params?: Readonly<Record<string, number | string>>;
}

const LOOK_INDEX = { first: 0, second: 1, third: 2 } as const;

/**
 * Every setting of a module for one use of it: its defaults, the named look, Size, Intensity and the `tune.*`
 * multipliers (each setting kept to its own range, as tuning.js settingsFor), the two colours, then `params` as given.
 * The block's ranges for the controls themselves (size 0.4 to 2, intensity 0.25 to 2.5, tune 0.25 to 2.5) hold here too.
 */
export function elementSettings(module: ModuleSettings, controls: SettingControls): Record<string, number | string> {
  const look = controls.look && controls.look !== "own" ? Object.values(module.presets ?? {})[LOOK_INDEX[controls.look]] ?? null : null;
  const out: Record<string, number | string> = { ...module.defaults, ...(look ?? {}) };
  const size = clamp(controls.size ?? 1, 0.4, 2), power = clamp(controls.intensity ?? 1, 0.25, 2.5);
  const sized = SIZE_SETTINGS[module.id] ?? [], powered = POWER_SETTINGS[module.id] ?? [];
  for (const key of Object.keys(out)) {
    const value = out[key];
    if (typeof value !== "number") continue;
    let m = 1;
    if (sized.includes(key)) m *= size;
    if (powered.includes(key)) m *= power;
    for (const [tune, setting] of Object.entries(TUNE_SETTINGS)) if (setting === key && controls.tune?.[tune] !== undefined) m *= clamp(controls.tune[tune]!, 0.25, 2.5);
    if (m === 1) continue;
    const range = module.ranges?.[key];
    let next = value * m;
    if (Array.isArray(range) && typeof range[0] === "number" && typeof range[1] === "number") next = clamp(next, range[0], range[1]);
    out[key] = next;
  }
  if (controls.color) {
    const [main, second] = COLOUR_SETTINGS[module.id] ?? [];
    if (main) out[main] = controls.color.main;
    if (second) out[second] = controls.color.second;
  }
  if (controls.params) Object.assign(out, controls.params);
  return out;
}

// --- quality -----------------------------------------------------------------------------------------------------

export type MatchTier = "low" | "medium" | "high" | "ultra";

/**
 * The library tier a match tier builds (vendor quality.js TIERS). The library's own tiers are for a whole frame of
 * nothing but spells; in the match a spell is drawn over a full arena, so each match tier takes the library tier below.
 * Low draws no element spell at all (null): it is the tier of machines that cannot spare a frame for them.
 */
export function libraryTier(tier: MatchTier): "low" | "medium" | "high" | null {
  return tier === "low" ? null : tier === "medium" ? "low" : tier === "high" ? "medium" : "high";
}

/**
 * Each spell's worst quarter-second, in ms of GPU time, as Ultra Elements' own benchmark measured it (its README:
 * RTX 3060, High tier, 3.3 MP, fenced). The match budgets by it: the machine here has no GPU to measure on (see the
 * runtime's proof for the relative cost measured on the software renderer).
 */
export const ELEMENT_COST_MS: Readonly<Record<ElementSpellId, number>> = {
  thunderstrike: 2.5, "chain-arc": 2.43, "ball-lightning": 2.55, thunderstorm: 3.34,
  fireball: 3.07, inferno: 2.91, phoenix: 2.34, "ember-swarm": 2.7,
  "tidal-lance": 2.74, geyser: 3.18, tsunami: 2.83,
  "glacial-spike": 2.47, "ice-wall": 2.55, "absolute-zero": 2.71, blizzard: 2.47,
  upheaval: 2.91, meteor: 3.32, fissure: 2.99, "lava-geyser": 2.65,
  cyclone: 2.57, "wind-slash": 2.27, "dust-devils": 3.07,
  singularity: 2.57, rift: 2.23, portal: 2.45,
  judgment: 2.95, "radiant-lance": 2.29, "solar-flare": 2.23, "aurora-veil": 2.57, supernova: 2.52,
  "toxic-bloom": 2.31, "corrosion-cloud": 2.98, "plague-swarm": 2.51,
  "arcane-barrage": 2.25, aegis: 2.21, starfall: 2.83,
  "frozen-lightning": 2.44, "fire-tornado": 2.51, "black-flame": 2.33,
};

/** The most a spell may cost at each match tier, on that benchmark's scale. Medium keeps the lighter spells only. */
export const TIER_BUDGET_MS: Readonly<Record<MatchTier, number>> = { low: 0, medium: 2.75, high: 3.5, ultra: 4.5 };

/**
 * Spells kept off Medium whatever upstream's table says: the FLIP fluid's water beams. Measured on the software renderer
 * here (runtime proof cost table), Tidal Lance and Geyser cost five to six times any other spell's frame; upstream's GPU
 * table has Tidal Lance's single heaviest frame the highest of all (its README).
 */
export const MEDIUM_EXCLUDED: readonly ElementSpellId[] = ["tidal-lance", "geyser"];

/** True when a spell may be drawn at this match tier. A spell over budget falls back to what plays today. */
export function withinBudget(id: ElementSpellId, tier: MatchTier): boolean {
  if (libraryTier(tier) === null) return false;
  if (tier === "medium" && MEDIUM_EXCLUDED.includes(id)) return false;
  return ELEMENT_COST_MS[id] <= TIER_BUDGET_MS[tier];
}

// --- the one light a spell asks of the match ----------------------------------------------------------------------

/** The library's spell lights (range in metres, intensity in its units) as the match's one lent light, in board units. */
export function glowFromLight(light: { range: number; intensity: number }, scale = BOARD_SCALE): { reach: number; intensity: number } {
  return { reach: Math.max(0.5, light.range * scale), intensity: Math.min(6, light.intensity / 4) };
}

/** Camera shake for the match from the library's trauma (0..1), by the shake control; none in the reduced form. */
export function shakeFor(trauma: number, control = 1, reduced = false): number {
  if (reduced || !(trauma > 0)) return 0;
  return Math.min(0.6, trauma * 0.45 * clamp(control, 0, 2));
}

/** Which library modules a list of spells needs built. */
export function modulesFor(spells: readonly ElementSpellId[]): string[] {
  return [...new Set(spells.map((id) => INFO[id].module))];
}

// --- one module, two kingdoms -----------------------------------------------------------------------------------

/**
 * The spells every kingdom casts in its own colours (the approved table's "every kingdom" row: the check's and mate's
 * Aegis, the crowning's Aurora Veil, the Knights' Wind Slash and Dust Devils, the Rooks' Upheaval, Fissure and Meteor).
 * Both sides of any match can cast them, so their modules are built twice, one copy for each side's colours: a module's
 * colours live in its particle kinds and materials, which every cast of one copy shares.
 */
export const EVERY_KINGDOM_SPELLS: readonly ElementSpellId[] = ["aegis", "aurora-veil", "wind-slash", "dust-devils", "upheaval", "fissure", "meteor"];

/** How many copies of a library module a world builds: two for the modules both sides cast, else one. */
export function elementCopies(module: string): number {
  return EVERY_KINGDOM_SPELLS.some((id) => INFO[id].module === module) ? 2 : 1;
}

/**
 * Which copy of a module a new cast takes. `keys` are the colour keys each copy last drew in (null: never used),
 * `busy` whether a copy has a cast alive, `used` when each was last cast (larger is later). A cast takes the copy already
 * in its colours, else a free one (never used first), else the least recently cast: the later cast wins for that copy only.
 */
export function chooseCopy(key: string, keys: readonly (string | null)[], busy: readonly boolean[], used: readonly number[]): number {
  const same = keys.indexOf(key);
  if (same >= 0) return same;
  let best = -1;
  for (let i = 0; i < keys.length; i++) {
    if (busy[i]) continue;
    if (best < 0 || (keys[i] === null && keys[best] !== null) || ((keys[i] === null) === (keys[best] === null) && used[i] < used[best])) best = i;
  }
  if (best >= 0) return best;
  best = 0;
  for (let i = 1; i < used.length; i++) if (used[i] < used[best]) best = i;
  return best;
}

/** The key that tells two casts' colours apart (the controls' two colours, or the module's own). */
export function colourKey(color: { main: string; second: string } | undefined): string {
  return color ? `${color.main.toLowerCase()} ${color.second.toLowerCase()}` : "own";
}

// --- warm-up order --------------------------------------------------------------------------------------------------

/**
 * The order spells warm in, so the match can use each as soon as it is warm: the moments first (the check's and the
 * guard's Aegis, the crowning's Aurora Veil, the castling's Ice Wall), then the Knights' and Rooks' flourishes, then the
 * pages (in the order given). Spells sharing a module warm together, at the first of them.
 */
export const WARM_FIRST: readonly ElementSpellId[] = ["aegis", "aurora-veil", "ice-wall", "wind-slash", "dust-devils", "upheaval", "fissure", "meteor"];

/** The library modules to warm for these spells, most needed first. */
export function warmOrder(spells: readonly ElementSpellId[]): string[] {
  const asked = new Set(spells);
  const first = WARM_FIRST.filter((id) => asked.has(id));
  return modulesFor([...first, ...spells.filter((id) => !first.includes(id))]);
}
