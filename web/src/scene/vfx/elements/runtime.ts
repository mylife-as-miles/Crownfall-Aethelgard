/**
 * The element spells' runtime, in its own chunk (index.ts loadElementsRuntime): the library's world (world.ts) inside
 * the match, the one object that draws it into the match's frame (compositor.ts), and the handles the match ticks.
 *
 * What it promises the match (docs/play/ELEMENTS.md):
 * - A blow lands on the plan's clock (shared/play/elements-runtime.ts), never the GPU's, so nothing in a game waits on
 *   a spell. A spell that is not warm, over budget at the tier, or asked for under reduced motion or in a headset is
 *   not ready, and a cast of it draws nothing and still lands on time.
 * - The world is built, under the loading screen, for the spells the kingdoms in play can draw, and nothing else.
 * - It draws only while a spell plays (and its smoke settles): otherwise the match's frame is untouched.
 */
import * as THREE from "three";
import type { SpellCast, SpellEffect, SpellGlow } from "../spells/spell";
import {
  defaultElementControls, registerElementEffectMaker,
  type ElementCast, type ElementControls, type ElementHandle, type ElementLookFor, type ElementsHost, type ElementsRuntime,
  type ElementSpellId, type ElementState, type QualityTier,
} from "./index";
import {
  BOARD_SCALE, chooseCopy, colourKey, elementSettings, elementSpellInfo, glowFromLight, libraryTier, modulesFor, planElementCast, shakeFor, warmOrder, withinBudget,
} from "../../../../../shared/play/elements-runtime";
import { ElementsWorld } from "./world";
import { ElementsCompositor } from "./compositor";

/** How long after the last cast ends the world keeps drawing, for its smoke and embers to settle (seconds). */
const SETTLE = 6;

interface Live {
  record: any;
  seed: number;
  module: string;
  /** Which copy of the module draws it (two for the modules both sides cast: each side's colours their own). */
  copy: number;
  settings: Record<string, number | string>;
  emission: number;
  shake: number;
  reduced: boolean;
  /** Where the cast is, in library metres, for its light. */
  at: THREE.Vector3;
}

export function createElementsRuntime(host: ElementsHost): ElementsRuntime {
  let world: ElementsWorld | null = null;
  let building: Promise<ElementsWorld | null> | null = null;
  let wanted = new Set<string>();
  let disposed = false;
  const live = new Map<number, Live>();   // by cast record index
  /** When casts reached their impact phase (seconds of their own clock at speed 1): for checking the plan's blow times. */
  const impacts: { module: string; form: string; age: number }[] = [];
  let owner = new Map<object, number>();  // which cast's settings each module copy holds now
  /** Per module: the colour key each copy last drew in, and when it was last cast (chooseCopy). */
  const copyState = new Map<string, { keys: (string | null)[]; used: number[] }>();
  let castCount = 0;
  let lastDraw = performance.now(), settleUntil = 0, shakeGiven = false;
  /** The spells' part of the picture, brighter or dimmer (setExposure): one knob if the hall's lighting changes. */
  let exposure = 1;
  /** The match's time each live handle has been ticked since the world last stepped (frames drawn or not). */
  const unconsumed = new Map<object, number>();
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();

  const tierOf = (tier?: QualityTier) => tier ?? host.tier();
  const blocked = () => disposed || host.reducedMotion() || (host.inXR?.() ?? false) || (compositor?.failed ?? false);

  const client = {
    wants(camera: THREE.Camera) {
      if (!world || camera !== host.camera || host.inXR?.()) return false;
      const on = world.liveCasts() > 0 || performance.now() < settleUntil;
      // nothing left to draw: the object leaves the frame until the next cast
      if (!on) compositor.mesh.visible = false;
      return on;
    },
    draw(camera: THREE.PerspectiveCamera, scene: THREE.WebGLRenderTarget, work: THREE.WebGLRenderTarget) {
      if (!world) return null;
      const now = performance.now(), wall = Math.min(0.05, (now - lastDraw) / 1000);
      lastDraw = now;
      // The match's clock when a cast was ticked this frame (slow motion slows the spells); the wall clock while only
      // what they left settles.
      let ticked = 0;
      for (const v of unconsumed.values()) ticked = Math.max(ticked, v);
      const dt = unconsumed.size ? ticked : wall;
      for (const key of unconsumed.keys()) unconsumed.set(key, 0);
      shakeGiven = false;
      world.setSize(scene.width, scene.height);
      world.setView(camera);
      // frames the match ticked without drawing (a hitch, a capture tool) are made up in steps of at most 50 ms, up to 1 s
      const steps = Math.min(20, Math.max(1, Math.ceil(dt / 0.05)));
      // (a flash fades on the same clock as the spells, so a capture that draws every quarter-second sees it as briefly)
      for (let i = 0; i < steps; i++) world.step(Math.min(dt, 1) / steps, Math.min(dt, 1) / steps);
      if (world.liveCasts() > 0) settleUntil = now + SETTLE * 1000;
      for (const [index, cast] of live) if (!cast.record.alive || cast.record.seed !== cast.seed) live.delete(index);
      return world.render(scene, work);
    },
    exposure() { return exposure; },
    lensing() { return world?.lensing ?? false; },
    gain() {
      if (!world) return 1;
      const p = world.post.params;
      // a storm's deck dims the frame, briefly and back again when it clears, never below 0.7; a flash lifts it, at most 1.4x
      return Math.max(0.7, Math.min(1, p.keyValue ?? 1)) * (1 + 0.4 * Math.max(-0.4, Math.min(1, p.flash ?? 0)));
    },
  };
  const compositor = new ElementsCompositor(host.renderer, client);
  host.scene.add(compositor.mesh);

  /** The settings of the cast a module's next call is for, put on the module first (several casts may share one). */
  function wrapModule(id: string, module: any): void {
    const copy = (module.copy as number | undefined) ?? 0;
    const inst = module.inst;
    if (!inst || inst.__crownfall) return;
    inst.__crownfall = true;
    const Q = world!.Q;
    const around = (fn: (...args: any[]) => unknown) => function (this: unknown, c: any, ...rest: any[]) {
      const cast = live.get(c.index);
      if (cast && cast.record === c && cast.seed === c.seed) {
        if (owner.get(module) !== c.index) {
          owner.set(module, c.index);
          for (const [k, v] of Object.entries(cast.settings)) world!.setParam(id, k, v, copy);
        }
        const prev = Q.auto.emission;
        Q.auto.emission = prev * cast.emission;
        world!.fx.setReduced(cast.reduced);
        if (fn === phase && rest[0] === "impact") impacts.push({ module: id, form: c.form, age: c.age / (c.timeScale ?? 1) });
        try { return fn.call(inst, c, ...rest); } catch (error) { world!.fail(id, error); return undefined; } finally { Q.auto.emission = prev; }
      }
      try { return fn.call(inst, c, ...rest); } catch (error) { world!.fail(id, error); return undefined; }
    };
    const phase = inst.phase;
    if (typeof inst.update === "function") inst.update = around(inst.update);
    if (typeof phase === "function") inst.phase = around(phase);
  }

  async function build(): Promise<ElementsWorld | null> {
    const tier = libraryTier(host.tier());
    if (!tier) return null;
    try {
      const made = await ElementsWorld.create({
        renderer: host.renderer, modules: [...wanted], tier, scale: BOARD_SCALE, boardTop: host.boardTop, sky: "dusk",
      });
      if (disposed) { made.dispose(); return null; }
      world = made;
      const key = keyLight(host);
      if (key) made.setSunDirection(key.direction);
      made.setSunColour(key?.colour ?? null);
      for (const [id, list] of made.copies) for (const m of list) wrapModule(id, m);
      return made;
    } catch (error) {
      console.warn("[elements] the library's world could not be built; element spells fall back", error);
      return null;
    }
  }

  function standFor(index: number, board: THREE.Vector3 | null, height: number): void {
    if (!world) return;
    world.placeStand(index, board ? world.toLibrary(tmp2, board) : null, height / BOARD_SCALE);
  }

  /** A handle that draws nothing and lands on the plan's clock. */
  function idleHandle(blowAt: number, duration: number, fade: number, held: boolean): ElementHandle {
    let t = 0, released = !held, end = duration;
    return {
      blowAt, duration,
      update(seconds) { t += seconds; return { struck: t >= blowAt, done: released && t >= end, shake: 0, glow: null }; },
      release() { if (!released) { released = true; end = t + fade; } },
      dispose() { released = true; end = 0; },
    };
  }

  const runtime: ElementsRuntime = {
    ready(spell, tier) {
      if (blocked() || !world) return false;
      const info = elementSpellInfo(spell);
      return world.isWarm(info.module) && withinBudget(spell, tierOf(tier));
    },

    async warm(spells, onProgress) {
      for (const m of modulesFor(spells)) wanted.add(m);
      if (!world) {
        building ??= build();
        await building;
      }
      const w = world as ElementsWorld | null;
      if (!w || disposed) { onProgress?.(1); return; }
      const missing = modulesFor(spells).filter((m) => !w.modules.has(m));
      if (missing.length) console.warn(`[elements] built before these were asked for, so they fall back: ${missing.join(", ")}`);
      const size = host.renderer.getDrawingBufferSize(new THREE.Vector2());
      const { scene, work } = compositor.targetsFor(Math.max(2, size.x), Math.max(2, size.y));
      w.setSize(scene.width, scene.height);
      w.setView(host.camera);
      // most needed first (the moments, then the flourishes, then the pages): each is ready the moment it is warm
      const mods = warmOrder(spells).filter((m) => w.modules.has(m));
      let done = 0;
      const step = () => onProgress?.(++done / (mods.length + 1));
      try {
        await compositor.warm(scene.width, scene.height, host.camera, host.scene);
        await w.warmCore(scene, work);
        await w.gpuFence();
        step();
        for (const m of mods) {
          if (disposed) return;
          // one spell's warm-up failing leaves it cold (it falls back), never the others
          try { await w.warmModule(m, work); } catch (error) { console.warn(`[elements] ${m} did not warm; its spells fall back`, error); }
          await w.gpuFence();
          step();
        }
      } catch (error) {
        console.warn("[elements] warm-up failed; element spells fall back", error);
      }
      host.renderer.setRenderTarget(null);
    },

    cast(c: ElementCast): ElementHandle {
      const info = elementSpellInfo(c.spell);
      const at = world ? world.toLibrary(new THREE.Vector3(), c.at) : new THREE.Vector3(c.at.x / BOARD_SCALE, (c.at.y - host.boardTop) / BOARD_SCALE, c.at.z / BOARD_SCALE);
      const from = c.from ? (world ? world.toLibrary(new THREE.Vector3(), c.from) : null) : null;
      const module = world?.modules.get(info.module);
      const settings = module ? elementSettings({ id: module.id, defaults: module.defaults, ranges: module.ranges, presets: module.presets }, c.controls) : {};
      const flight = typeof settings.speed === "number" ? settings.speed : info.speed;
      const plan = planElementCast(c.spell, { from, to: at, speed: c.controls.speed, held: c.held, flightSpeed: flight });
      if (!world || !module || !runtime.ready(c.spell, c.tier)) return idleHandle(plan.blowAt, plan.duration, plan.fade, c.held ?? false);
      const w = world;
      // the stand-ins: the victim (or the square) first, followed for as long as the cast lives
      const height = c.target ? targetHeight(c.target, host.boardTop) : Math.max(0.8, (c.at.y - host.boardTop) * 1.7);
      standFor(0, c.target ? c.target.getWorldPosition(tmp) : c.at, height);
      const near = host.standsNear?.(c.at) ?? [];
      standFor(1, near[0] ?? null, 1); standFor(2, near[1] ?? null, 1);
      // where it comes from: the hand, else a step towards the camera and above the stone
      const source = from ?? defaultSource(w, at);
      // the copy of the module in these colours (another side's cast keeps the other copy and its own colours)
      const count = w.copyCount(info.module);
      let state = copyState.get(info.module);
      if (!state || state.keys.length !== count) copyState.set(info.module, (state = { keys: Array(count).fill(null), used: Array(count).fill(0) }));
      const busy = state.keys.map((_, i) => [...live.values()].some((l) => l.module === info.module && l.copy === i && l.record.alive && l.record.seed === l.seed));
      const copy = count > 1 ? chooseCopy(colourKey(c.controls.color), state.keys, busy, state.used) : 0;
      state.keys[copy] = colourKey(c.controls.color);
      state.used[copy] = ++castCount;
      // its settings on that copy before it starts: the charge phase reads them
      for (const [k, v] of Object.entries(settings)) w.setParam(info.module, k, v, copy);
      w.fx.setReduced(c.reduced);
      const record = w.cast(info.module, info.form, at, {
        from: source, target: 0, held: c.held, seed: c.seed >>> 0, timeScale: plan.speed, copy,
      });
      if (!record) return idleHandle(plan.blowAt, plan.duration, plan.fade, c.held ?? false);
      if (c.controls.wind) w.setWind(c.controls.wind.speed, c.controls.wind.direction);
      const cast: Live = {
        record, seed: record.seed, module: info.module, copy, settings, emission: Math.min(2, Math.max(0.1, c.controls.particles ?? 1)),
        shake: c.controls.shake ?? 1, reduced: c.reduced, at,
      };
      live.set(record.index, cast);
      settleUntil = performance.now() + SETTLE * 1000;
      compositor.mesh.visible = true;
      owner.set(w.copies.get(info.module)![copy], record.index);
      return castHandle(w, cast, c, plan);
    },

    setExposure(value: number) {
      exposure = Number.isFinite(value) ? Math.min(4, Math.max(0, value)) : 1;
    },

    clear() {
      world?.clear();
      live.clear();
      owner = new Map();
      settleUntil = 0;
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      runtime.clear();
      compositor.dispose();
      world?.dispose();
      world = null;
      wanted = new Set();
    },
  };

  // For the proof and the cost table: what the runtime is doing now.
  Object.assign(runtime, {
    stats: () => ({ impacts: impacts.slice(-4), impactCount: impacts.length, built: !!world, live: live.size, casts: world?.liveCasts() ?? 0, frames: compositor.frames, failed: compositor.failed, lensing: world?.lensing ?? false }),
    world: () => world,
  });

  function castHandle(w: ElementsWorld, cast: Live, c: ElementCast, plan: ReturnType<typeof planElementCast>): ElementHandle {
    let t = 0, released = !c.held, end = plan.duration, gone = false;
    const glow: SpellGlow = { position: { x: 0, y: 0, z: 0 }, colour: 0xffffff, intensity: 0, reach: 1 };
    const colour = new THREE.Color();
    const state: ElementState = { struck: false, done: false, shake: 0, glow: null };
    const mine = () => cast.record.alive && cast.record.seed === cast.seed;
    return {
      blowAt: plan.blowAt, duration: plan.duration,
      update(seconds) {
        t += seconds;
        unconsumed.set(this, (unconsumed.get(this) ?? 0) + seconds);
        if (c.target && mine()) standFor(0, c.target.getWorldPosition(tmp), targetHeight(c.target, host.boardTop));
        if (!released && mine()) holdOn(cast.record);
        state.struck = t >= plan.blowAt;
        const over = !mine() && t >= plan.blowAt;
        // over when the library's cast is; the plan's end (with room: some spells set their own linger) only if it never says
        state.done = gone || (released && (over || t >= end * 1.5 + 2));
        // the shake the world asked for this frame goes to one cast
        state.shake = 0;
        if (!shakeGiven && w.rig.shake > 0) { state.shake = shakeFor(w.rig.shake, cast.shake, cast.reduced); shakeGiven = true; }
        // the one light: the library's brightest near where the cast is
        state.glow = null;
        if (mine()) {
          let best: { pos: THREE.Vector3; range: number; color: THREE.Color; intensity: number } | null = null;
          const near = cast.record.pos ?? cast.at;
          for (const l of w.lights()) {
            if (!l.active || l.intensity <= 0.01) continue;
            if (l.pos.distanceTo(near) > 6 && l.pos.distanceTo(cast.at) > 6) continue;
            if (!best || l.intensity * l.range > best.intensity * best.range) best = l;
          }
          if (best) {
            const g = glowFromLight(best);
            w.toBoard(tmp, best.pos);
            glow.position.x = tmp.x; glow.position.y = tmp.y; glow.position.z = tmp.z;
            glow.colour = colour.copy(best.color).getHex();
            glow.intensity = g.intensity; glow.reach = g.reach;
            state.glow = glow;
          }
        }
        return state;
      },
      release() {
        if (released) return;
        released = true;
        end = t + plan.fade;
        if (mine()) { w.letGo(cast.record); letDissolve(cast.record); }
      },
      strike(at, strength = 1) {
        if (!mine()) return;
        const hit = w.copies.get(cast.module)?.[cast.copy]?.inst?.hit;
        if (typeof hit === "function") hit(at ? w.toLibrary(tmp, at) : (cast.record.pos ?? cast.at).clone(), 2 * strength);
      },
      dispose() {
        if (gone) return;
        gone = true;
        // a cast cut short (a rebuilt board) ends now; one that ran its course has nothing left to end
        if (mine() && t < end) w.end(cast.record);
        live.delete(cast.record.index);
        unconsumed.delete(this);
      },
    };
  }

  // A capture's effect, for SpellStage (index.ts elementSpellEntry).
  registerElementEffectMaker((id: ElementSpellId, spell: SpellCast, look: ElementLookFor | undefined): SpellEffect => {
    const controls: ElementControls = look?.(spell) ?? defaultElementControls(spell);
    const origin = spell.origin(new THREE.Vector3());
    const handle = runtime.cast({
      spell: id, at: new THREE.Vector3(spell.target.x, spell.target.y, spell.target.z), from: origin, target: null,
      controls, seed: spell.seed, tier: spell.quality, reduced: spell.brief,
    });
    const object = new THREE.Group();
    object.name = `element:${id}`;
    return {
      object, strikeAt: handle.blowAt, duration: handle.duration,
      update(seconds) { return handle.update(seconds); },
      setGain() {},
      dispose() { handle.dispose(); },
    };
  });

  return runtime;
}

/** Aegis's dissolve, in the library (arcane.js DISSOLVE_TIME). */
const AEGIS_DISSOLVE = 0.8;

/**
 * A held cast stays up for as long as it is held. The library's Aegis takes its life from its `duration` setting (20 s
 * at most) when it forms; held, its end and its cast's linger are kept ahead of it, so a check that lasts a minute keeps
 * its dome. Beams are held by the library itself (cast.js holds a beam while `held`).
 */
function holdOn(record: any): void {
  const sh = record.data?.sh;
  if (record.form === "Aegis" && sh && sh.cast === record) {
    sh.end = Math.max(sh.end, sh.t + AEGIS_DISSOLVE + 2);
    if (record.phase === "linger") record.durations.linger = Math.max(record.durations.linger, record.t + 3);
  }
}

/** A held cast let go: Aegis dissolves now (its burning holes, then gone), whatever its duration said. */
function letDissolve(record: any): void {
  const sh = record.data?.sh;
  if (record.form === "Aegis" && sh && sh.cast === record) {
    sh.end = Math.min(sh.end, sh.t + AEGIS_DISSOLVE + 0.05);
    if (record.phase === "linger") record.durations.linger = Math.min(record.durations.linger, record.t + AEGIS_DISSOLVE + 0.6);
  }
}

/** The height of a piece, in board units, from its world bounds (once per cast; cached on the object). */
function targetHeight(target: THREE.Object3D, boardTop: number): number {
  const cached = target.userData.__elementsHeight as number | undefined;
  if (cached) return cached;
  const box = new THREE.Box3().setFromObject(target);
  const height = Number.isFinite(box.max.y) ? Math.max(0.5, Math.min(2.2, box.max.y - boardTop)) : 1;
  target.userData.__elementsHeight = height;
  return height;
}

/** Where a cast with no hand comes from: a few metres towards the camera from where it lands, and up. */
function defaultSource(world: ElementsWorld, at: THREE.Vector3): THREE.Vector3 {
  const eye = world.camera.position;
  const dir = new THREE.Vector3(eye.x - at.x, 0, eye.z - at.z);
  if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
  dir.normalize().multiplyScalar(3);
  return new THREE.Vector3(at.x + dir.x, 1.8, at.z + dir.z);
}

/**
 * The match's key light: its brightest directional or spot light that does not ride the camera (the camera's lamp is
 * fill), as a unit vector from the board towards the light, and its colour. Null when the match has none.
 */
function keyLight(host: ElementsHost): { direction: THREE.Vector3; colour: THREE.Color } | null {
  let best: THREE.DirectionalLight | THREE.SpotLight | null = null;
  host.scene.traverse((o) => {
    const light = o as THREE.DirectionalLight | THREE.SpotLight;
    if (!(light as THREE.DirectionalLight).isDirectionalLight && !(light as THREE.SpotLight).isSpotLight) return;
    if (!light.visible || !(light.intensity > 0)) return;
    for (let p: THREE.Object3D | null = light.parent; p; p = p.parent) if (p === host.camera) return;
    if (!best || light.intensity > best.intensity) best = light;
  });
  const light = best as THREE.DirectionalLight | THREE.SpotLight | null;
  if (!light) return null;
  light.updateWorldMatrix(true, false);
  light.target.updateWorldMatrix(true, false);
  const from = light.getWorldPosition(new THREE.Vector3()), to = light.target.getWorldPosition(new THREE.Vector3());
  const dir = from.sub(to);
  return dir.lengthSq() > 1e-8 ? { direction: dir.normalize(), colour: light.color.clone() } : null;
}
