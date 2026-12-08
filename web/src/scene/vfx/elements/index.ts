/**
 * Ultra Elements (Humpalumps, MIT) in the gambit match: what the rest of the match sees of the 39 element spells.
 *
 * This module is small and loads with the match. The library itself (vendor/) and the adapter that runs it inside the
 * match's own renderer (runtime.ts) are a separate chunk, fetched by {@link loadElementsRuntime} only when a match
 * starts with a kingdom that casts them. Until it has loaded, and warmed the spells a match can draw, every spell here
 * reports not ready, and the caller plays what it plays today.
 *
 * - {@link ElementsRuntime}: cast a spell at a board point, for the moments (check, castling, promotion...), and tick it.
 * - {@link elementSpellEntry}: one spell as a library spell (spells/spell.ts), for a capture, staged by SpellStage like
 *   the eight built spells.
 *
 * Elements never change a move or a result: the blow lands on the plan's clock (shared/play/elements-runtime.ts), not
 * the GPU's, and a spell that cannot be drawn draws nothing.
 */
import * as THREE from "three";
import type { QualityPreset } from "../../quality";
import type { SpellCast, SpellEntry, SpellGlow } from "../spells/spell";
import type { VfxArmy } from "../wiring";
import {
  ELEMENT_SPELL_IDS, elementSpellInfo, type ElementSpellId,
} from "../../../../../shared/play/elements-runtime";

export { ELEMENT_SPELL_IDS, elementSpellInfo, type ElementSpellId };
export type { ElementSpellInfo, ElementGroup } from "../../../../../shared/play/elements-runtime";

/** The quality tier a cast is drawn at: the match's own preset. */
export type QualityTier = QualityPreset;

/** The shared multipliers of block.json's `tune.*` controls. */
export type ElementTuneKey =
  | "height" | "duration" | "hold" | "flight" | "haze" | "smoke" | "dust" | "mist" | "sparks" | "embers" | "debris" | "scorch" | "frost" | "glints";

/**
 * The block's controls (block.json), set in code for one use of a spell (looks.ts). Anything left out is the
 * library's own value, never the demo's sliders.
 */
export interface ElementControls {
  /** 0.4 to 2: how big (each spell's own size settings, tuning.js SIZE). */
  size?: number;
  /** 0.25 to 2.5: how strong and bright (tuning.js POWER). */
  intensity?: number;
  /** 0.1 to 2: how fast it plays. */
  speed?: number;
  /** One of the spell's three named looks (spells.json presets), or its own. */
  look?: "own" | "first" | "second" | "third";
  /** The spell's main and second colours (block.json `color.on` with `color.main`/`color.second`). */
  color?: { main: string; second: string };
  tune?: Partial<Record<ElementTuneKey, number>>;
  /** 0.1 to 2: how many particles it emits. */
  particles?: number;
  /** 0 to 2: how much its impacts shake the camera (0 under reduced motion whatever this says). */
  shake?: number;
  /** A steady wind, m/s in the library's world and degrees. */
  wind?: { speed: number; direction: number };
  /** Any of the spell module's own settings (spells.json), by name. Applied last. */
  params?: Record<string, number | string>;
}

/** One cast of an element spell, in the match's world (board units). */
export interface ElementCast {
  spell: ElementSpellId;
  /** Where it lands: the victim's chest, or the square for a moment. */
  at: THREE.Vector3;
  /** Where it leaves from (a caster's hand); the spell's default when absent. */
  from?: THREE.Vector3;
  /** The real victim, followed for as long as the spell lives (Chain Arc, Aegis, the targets a spell looks for). */
  target?: THREE.Object3D | null;
  /** A held spell (Aegis round a checked King) lasts until {@link ElementHandle.release}. */
  held?: boolean;
  controls: ElementControls;
  seed: number;
  tier: QualityTier;
  /** The photosensitive form: at most three flashes a second, no shake, no hitstop, no FOV punch. */
  reduced: boolean;
}

/** What a cast is doing this frame (SpellState's shape). */
export interface ElementState {
  /** True from the frame the blow lands (the plan's clock). */
  struck: boolean;
  /** True once nothing is left to draw. */
  done: boolean;
  /** Camera shake to add this frame; 0 in the reduced form. */
  shake: number;
  /** The one light it asks the match for, or null. */
  glow: SpellGlow | null;
}

export interface ElementHandle {
  /** Seconds from the cast to the blow, fixed when cast. */
  readonly blowAt: number;
  /** Seconds from the cast until nothing is left (a held cast: until released, plus its fade). */
  readonly duration: number;
  /** Advances the cast on the caller's clock (the fight's, so slow motion slows it). */
  update(seconds: number): ElementState;
  /** Ends a held cast: it plays its end and fades (Aegis dissolves). */
  release(): void;
  /**
   * A blow on the spell itself, where it has one: Aegis takes a hard ripple at `at` (board units; its middle when not
   * given), as when a mating blow breaks it. Then release() for the dissolve.
   */
  strike?(at?: THREE.Vector3, strength?: number): void;
  /** Takes it away at once. */
  dispose(): void;
}

export interface ElementsRuntime {
  /** True when this spell can be cast now at this tier: loaded, warm, within budget, and not under reduced motion. */
  ready(spell: ElementSpellId, tier?: QualityTier): boolean;
  /** Builds and warms these spells, a slice at a time between frames; never stalls a frame. */
  warm(spells: readonly ElementSpellId[], onProgress?: (done: number) => void): Promise<void>;
  /** Casts a spell. A spell that is not ready returns a handle that draws nothing and lands on time. */
  cast(cast: ElementCast): ElementHandle;
  /** Ends every cast (a rebuilt board). */
  clear(): void;
  /**
   * How bright the spells' part of the match's frame is drawn, 0 to 4 (default 1: as the library draws it): one knob for
   * every spell, should the hall's lighting change. The match's own pixels are never changed by it.
   */
  setExposure?(value: number): void;
  dispose(): void;
}

/** What the runtime needs of the match, given once when it is loaded. */
export interface ElementsHost {
  renderer: THREE.WebGLRenderer;
  /** The match's scene: the runtime adds one object to it, drawn last, that draws every cast. */
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** The match's tier now (it may change mid-match). */
  tier(): QualityTier;
  /** Reduced motion: no element spell at all. */
  reducedMotion(): boolean;
  /** The photosensitive option: the reduced form. */
  photosensitive?(): boolean;
  /** True while the match is drawn in a headset: elements are off there. */
  inXR?(): boolean;
  /** The board: the height of the stone and the width of a square. */
  boardTop: number;
  tile: number;
  /**
   * Up to two pieces standing near a point (board units), for the spells that reach past their target (Chain Arc hops
   * to them, a storm strikes them). Optional: without it those spells keep to their target.
   */
  standsNear?(at: THREE.Vector3): THREE.Vector3[];
}

let live: ElementsRuntime | null = null;
let loading: Promise<ElementsRuntime | null> | null = null;

/** The runtime, if it has loaded. */
export function elementsRuntime(): ElementsRuntime | null {
  return live;
}

/**
 * Fetches the library's chunk and builds the runtime in the match. Resolves null where it cannot run (no float
 * render targets, a failed load); the match then plays what it plays today. Call once per match, under the loading
 * screen, only when a kingdom in play casts element spells; then {@link ElementsRuntime.warm} with that kingdom's.
 */
export function loadElementsRuntime(host: ElementsHost): Promise<ElementsRuntime | null> {
  if (live) return Promise.resolve(live);
  loading ??= import("./runtime").then(
    (module) => { live = module.createElementsRuntime(host); return live; },
    (error) => { console.warn("[elements] the library did not load; spells fall back", error); return null; },
  ).finally(() => { loading = null; });
  return loading;
}

/** Forgets the runtime (the match is going): its dispose has been called by the owner. */
export function releaseElementsRuntime(): void {
  live?.dispose();
  live = null;
}

/** True when this spell can be cast now (see {@link ElementsRuntime.ready}). */
export function elementReady(spell: ElementSpellId, tier?: QualityTier): boolean {
  return live?.ready(spell, tier) ?? false;
}

/** The controls one capture uses, from who casts it (looks.ts elementLook, wired by the caster's side). */
export type ElementLookFor = (cast: SpellCast) => ElementControls;

/** Each army's own two colours, the default when no look is given. */
const ARMY_COLOURS: Readonly<Record<VfxArmy, { main: string; second: string }>> = {
  empire: { main: "#b43cff", second: "#f3dcff" },
  kwind: { main: "#6b40ff", second: "#e6e0ff" },
  sun: { main: "#ff4a14", second: "#ffd772" },
  ivory: { main: "#7fe6ff", second: "#f2feff" },
};

/** The default controls for a capture when no look is given: the caster's colours, a Queen's larger. */
export function defaultElementControls(cast: Pick<SpellCast, "army" | "power">): ElementControls {
  return { color: ARMY_COLOURS[cast.army], size: cast.power > 1.2 ? 1.15 : 1 };
}

/**
 * One element spell as a library spell (spells/spell.ts): SpellStage stages it like the eight built ones. Ask
 * {@link elementReady} before choosing it; one made while not ready draws nothing and lands on the plan's clock.
 */
export function elementSpellEntry(id: ElementSpellId, look?: ElementLookFor): SpellEntry {
  const info = elementSpellInfo(id);
  return {
    id: `element:${id}`,
    name: info.name,
    mark: info.mark,
    death: info.death,
    air: info.air,
    travels: info.travels,
    make: (cast) => makeElementEffect(id, cast, look),
  };
}

// Filled in by runtime.ts when it loads; until then a cast draws nothing (and the caller should not have cast it).
let effectMaker: ((id: ElementSpellId, cast: SpellCast, look: ElementLookFor | undefined) => ReturnType<SpellEntry["make"]>) | null = null;

/** runtime.ts registers how a capture's effect is made. */
export function registerElementEffectMaker(maker: typeof effectMaker): void {
  effectMaker = maker;
}

function makeElementEffect(id: ElementSpellId, cast: SpellCast, look: ElementLookFor | undefined): ReturnType<SpellEntry["make"]> {
  if (effectMaker) return effectMaker(id, cast, look);
  return idleEffect(id);
}

/** An effect that draws nothing and lands when the plan says: what a cast gets before the library is in. */
function idleEffect(id: ElementSpellId): ReturnType<SpellEntry["make"]> {
  const strikeAt = elementSpellInfo(id).timing.charge, duration = strikeAt + 0.4;
  const object = new THREE.Group();
  object.name = `element:${id} (not ready)`;
  let t = 0;
  return {
    object, strikeAt, duration,
    update(seconds) { t += seconds; return { struck: t >= strikeAt, done: t >= duration, shake: 0, glow: null }; },
    setGain() {},
    dispose() {},
  };
}
