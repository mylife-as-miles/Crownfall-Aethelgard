/**
 * Ultra Elements' world (Humpalumps, MIT), built inside the gambit match instead of around it.
 *
 * vendor/elements.js builds the same world and then draws the whole frame: its own HDR target, passes and post, the
 * training ground, a sky. Here the match keeps its renderer, camera, post, shadows and lights. This builds only the
 * library's systems (particles, the combustion and FLIP fluids, volumes, bolts, ribbons, spikes, sigils, lensing, the
 * reaction field) and the spells a match can draw, and draws them through {@link ElementsWorld.render} into targets of
 * its own, over a copy of the match's frame, with no grade of its own: the match's bloom and grade run once, after.
 *
 * The library's world is in metres with the floor at y = 0; the board is a few units wide. One library metre is
 * BOARD_SCALE board units (shared/play/elements-runtime.ts): the library is drawn through a camera placed in its own
 * world where the match camera is in the board's, with the same picture and the near and far planes scaled, so every
 * pixel and every depth lands where the board point would. The three training dummies are stand-ins that follow real
 * pieces (the victim first), so the spells that look for targets find them.
 */
import * as THREE from "three";
import * as L from "./vendor/index.js";
import type { SpellModule, TierName } from "./vendor/index.js";
import { finishPrograms, materialsOf } from "../../programWarm";
import { elementCopies } from "../../../../../shared/play/elements-runtime";

const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** A training dummy's stand-in: where a piece stands, and the statuses spells set on it (never drawn). */
export interface Stand {
  pos: THREE.Vector3;
  status: Record<"frozen" | "shock" | "wet" | "burn" | "dissolve" | "corrupt", number>;
  hit(direction: THREE.Vector3, strength?: number): void;
  /** Its capsule in the world's occluders, so particles and shadows meet the piece. */
  occluder: L.Occluder | null;
  /** The piece's height in library metres. */
  height: number;
  /** The dummy's sway, read by the swarms (never moved here: the piece's own figure moves). */
  group: THREE.Group;
}

/** What the camera rig of the library would have done this frame, for the match to do (or not) its own way. */
export interface RigRequests {
  /** Trauma (0..1) wanted now, summed. */
  shake: number;
}

export interface WorldOptions {
  renderer: THREE.WebGLRenderer;
  /** The spell modules (spells.json ids) this match may draw; only these are built. */
  modules: readonly string[];
  tier: TierName;
  /** The light the library's own materials see (its sky): the match's arenas are at dusk. */
  sky?: "dusk" | "noon" | "night";
  /** Board units per library metre, and the board's top. */
  scale: number;
  boardTop: number;
  onProgress?(fraction: number): void;
}

// Every pass a system draws off-scene: its quads, meshes and bare materials, found on its own fields (elements.js).
const passCam = new THREE.Camera();
const passGeometry = new THREE.BufferGeometry();
passGeometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
function passesOf(system: Record<string, unknown>, into = new Set<THREE.Object3D>()): Set<THREE.Object3D> {
  for (const v of Object.values(system) as Array<{ isMesh?: boolean; isPoints?: boolean; mesh?: THREE.Mesh; isMaterial?: boolean } | null>) {
    if (v?.isMesh || v?.isPoints) into.add(v as unknown as THREE.Object3D);
    else if (v?.mesh?.isMesh) into.add(v.mesh);
    else if (v?.isMaterial) {
      const m = new THREE.Mesh(passGeometry, v as unknown as THREE.Material);
      m.frustumCulled = false;
      into.add(m);
    }
  }
  return into;
}

type Scenes = { opaque: THREE.Scene; refract: THREE.Scene; lines: THREE.Scene; fx: THREE.Scene };

export class ElementsWorld {
  readonly renderer: THREE.WebGLRenderer;
  readonly scale: number;
  readonly boardTop: number;
  /** The library's camera: the match camera's picture, placed in the library's world. */
  readonly camera = new THREE.PerspectiveCamera();
  readonly scenes: Scenes = { opaque: new THREE.Scene(), refract: new THREE.Scene(), lines: new THREE.Scene(), fx: new THREE.Scene() };
  /** The `fx` object every spell is given: the library's systems, and Crownfall's stand-ins for what it leaves out. */
  readonly fx: any;
  readonly stands: Stand[];
  /** Each built module's first copy. */
  readonly modules = new Map<string, SpellModule>();
  /** Every copy of each built module (two for the modules both sides cast). */
  readonly copies = new Map<string, SpellModule[]>();
  readonly rig: RigRequests = { shake: 0 };
  /** The library's post, as the spells see it: they set a flash and an exposure key, which the match's frame takes. */
  readonly post = { params: { flash: 0, droplets: 0, keyValue: 1, exposure: 1 } };
  private readonly casts: any;
  private readonly particles: any;
  private readonly ground: any;
  private readonly trails: any;
  private readonly bolts: any;
  private readonly volumes: any;
  private readonly shocks: any;
  private readonly spikes: any;
  private readonly sigils: any;
  private readonly metaballs: any;
  private readonly fxTarget: any;
  private readonly lens: any;
  private readonly sky: any;
  private readonly hall!: THREE.WebGLCubeRenderTarget;
  private readonly wind: any;
  private elapsed = 0;
  private simTime = 0;
  private seed = 1;
  private warmCoreDone: Promise<void> | null = null;
  private warmHdr: THREE.WebGLRenderTarget | null = null;
  private warmFx: THREE.WebGLRenderTarget | null = null;
  private readonly shakeQueue: { t: number; trauma: number }[] = [];
  private readonly probePts = Array.from({ length: 16 }, () => [0, 0] as [number, number]);
  private readonly probeXZ = Array.from({ length: 16 }, () => new THREE.Vector2());
  private probeN = 0;
  private probeReadN = 0;
  private readonly probeOut = new Float32Array(8);
  private readonly probeList: [number, number][] = [];
  private disposed = false;
  private _empty: THREE.Scene | null = null;

  private constructor(options: WorldOptions, built: Record<string, any>) {
    this.renderer = options.renderer;
    this.scale = options.scale;
    this.boardTop = options.boardTop;
    Object.assign(this, built);
    this.fx = built.fx;
    this.stands = built.stands;
    this.casts = built.casts;
    this.wind = built.wind;
  }

  /** Builds the world for these spell modules, a part at a time between frames. Throws where it cannot run. */
  static async create(options: WorldOptions): Promise<ElementsWorld> {
    const { renderer } = options;
    if (!renderer.capabilities.isWebGL2 || !renderer.extensions.has("EXT_color_buffer_float")) throw new Error("this device can not render to float textures");
    L.setTier(options.tier);
    const Q = L.Q;
    L.configureWorldFetch(renderer);
    const prevTarget = renderer.getRenderTarget();
    const scenes: Scenes = { opaque: new THREE.Scene(), refract: new THREE.Scene(), lines: new THREE.Scene(), fx: new THREE.Scene() };
    const sky = new L.SkySystem(renderer);
    sky.setPreset(options.sky ?? "dusk");
    L.bakeNoise(renderer, Q);
    const ground = new L.GroundField(renderer, Q.groundSize);
    (L.U.uSunDir.value as THREE.Vector3).copy(sky.lightDir);
    (L.U.uSunColor.value as THREE.Vector3).copy(sky.lightRadiance);
    (L.U.uAmbient.value as THREE.Vector3).copy(sky.ambient);
    // What the library's water, ice and liquids reflect: not its open dusk sky (a bright HDR horizon that turned Tsunami's
    // wave into a white mass in the hall), but a dim, neutral room at the sky's own average light (U.uAmbient), brighter
    // overhead and darker below. The library's particles keep lighting themselves by uAmbient and the sun, as tuned.
    const hall = hallCube(renderer, sky.ambient);
    scenes.opaque.environment = hall.texture;
    scenes.refract.environment = hall.texture;
    L.U.uSkyCube.value = hall.texture;
    renderer.setRenderTarget(prevTarget);
    options.onProgress?.(0.15);
    await breathe();

    const particles = new L.Particles(renderer, { ground });
    const trails = new L.TrailRibbons({ max: 64, points: 48 });
    const bolts = new L.Bolts();
    const volumes = new L.Volumes();
    const shocks = new L.Shockwaves();
    const spikes = new L.Spikes({ max: 48 });
    const sigils = new L.Sigils({ max: 8 });
    const metaballs = new L.Metaballs({ max: 4 });
    const fxTarget = new L.FxTarget(renderer);
    const lens = new L.Lens(renderer);

    const camera = new THREE.PerspectiveCamera(50, 1, 0.2, 520);
    camera.matrixAutoUpdate = false;
    camera.matrixWorldAutoUpdate = false;
    const rigRequests: RigRequests = { shake: 0 };
    const shakeQueue: { t: number; trauma: number }[] = [];
    const post = { params: { flash: 0, droplets: 0, keyValue: 1, exposure: 1 } };
    let seed = 1;
    const reduced = { on: false };
    // The camera rig: shake is passed on to the match (which skips it under reduced motion); a FOV punch and hitstop
    // are the match camera's to give, so they are dropped.
    const rig = {
      reduced: false, amount: 1,
      shake(trauma: number, _freq = 15, delay = 0) {
        if (!(trauma > 0) || reduced.on) return;
        if (delay > 0) shakeQueue.push({ t: delay, trauma });
        else rigRequests.shake = Math.min(1, rigRequests.shake + trauma);
      },
      punch() {}, hitstop() {}, timeScale: 1,
    };
    // The training ground's caster orb and pool are not in the match: what spells tell them is let fall.
    const arena = {
      focus: { color: new THREE.Color(1, 0.72, 0.42), intensity: 1 },
      orb: { visible: false, position: new THREE.Vector3() },
      setFocus(color: THREE.Color, intensity = 1) { arena.focus.color.copy(color); arena.focus.intensity = intensity; },
      group: new THREE.Group(), refractGroup: new THREE.Group(), pool: null as unknown,
    };
    const pool = { ripple() {}, swirl() {}, flash() {} };
    arena.pool = pool;
    const stands: Stand[] = [0, 1, 2].map((i) => {
      const pos = new THREE.Vector3(i * 3 - 3, 0, 40);
      const status = { frozen: 0, shock: 0, wet: 0, burn: 0, dissolve: 0, corrupt: 0 };
      return { pos, status, hit() {}, occluder: null, height: L.ARENA.dummyHeight, group: new THREE.Group() };
    });
    const fx: any = {
      renderer, camera, scenes, U: L.U, Q, ARENA: L.ARENA, sky, arena, ground, particles, trails, bolts, volumes, shocks, spikes, sigils, metaballs,
      lights: L.lights, forces: L.forces, impacts: L.impacts, occluders: L.occluders, rig, post, lens, fxTarget, AnalyticRibbons: L.AnalyticRibbons,
      dummies: stands, pool, spells: {}, systems: [] as any[],
      get reduced() { return reduced.on; },
      rand() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; },
      reseed(n: number) { seed = n >>> 0 || 1; },
      _flashes: [] as number[],
      // At most three flashes a second under the reduced form, and none bright (the library's own rule).
      flash(amount: number) {
        const now = performance.now();
        fx._flashes = fx._flashes.filter((t: number) => now - t < 1000);
        if (reduced.on && (fx._flashes.length >= 3 || amount > 0.3)) amount = Math.min(amount, 0.15);
        fx._flashes.push(now);
        post.params.flash = Math.min(2, Math.max(post.params.flash ?? 0, amount));
      },
      setReduced(on: boolean) { reduced.on = on; rig.reduced = on; },
    };
    fx.groundAt = () => null;   // replaced below, once the probes exist

    scenes.lines.add(bolts.cores, trails.lines, sigils.mesh);
    scenes.opaque.add(spikes.opaque);
    scenes.refract.add(spikes.refract, metaballs.group);
    scenes.fx.add(bolts.glows, trails.fx, shocks.mesh, volumes.group);

    // Each world builds from its own copy of a spell module (its settings, its instance, its warm state), never the
    // module object the library exports: a world built after another (a new match with other kingdoms) must not share
    // the first one's instance or find it half-warmed. The copy keeps the module's own fields and methods.
    // A module both sides cast (shared/play/elements-runtime.ts elementCopies) is built twice: a module's colours live in
    // its materials and its particle kinds, shared by every cast of one copy, so each side's colours get a copy of their own.
    // The second copy sees the particle pool through a view that renames its kinds (`aegis.x` -> `arcane~1.x`).
    const chosen: SpellModule[] = [];
    const copies = new Map<string, SpellModule[]>();
    for (const m of L.SPELLS.filter((s) => options.modules.includes(s.id))) {
      m.defaults ??= { ...m.params };
      const list: SpellModule[] = [];
      for (let n = 0; n < elementCopies(m.id); n++) {
        const own = Object.assign(Object.create(Object.getPrototypeOf(m)), m) as SpellModule;
        own.defaults = { ...m.defaults };
        own.params = { ...own.defaults };
        own.copy = n;
        own.inst = null; own.systems = []; own.objects = []; own.roots = []; own.warm = false; own.linking = null; own.warming = null;
        list.push(own);
        chosen.push(own);
      }
      copies.set(m.id, list);
    }
    const modules = new Map<string, SpellModule>();
    // Every module's particle kinds, built or not: some spells emit another's (Ball Lightning the lightning's motes). They
    // are rows in one table, written once; nothing else of an unbuilt module is made.
    for (const s of L.SPELLS) for (const [k, def] of Object.entries(s.kinds ?? {})) particles.addKind(`${s.id}.${k}`, def);
    const rename = (id: string, n: number) => (name: unknown) => (n > 0 && typeof name === "string" && name.startsWith(`${id}.`) ? `${id}~${n}.${name.slice(id.length + 1)}` : name);
    const fxFor = (s: SpellModule): any => {
      const n = s.copy as number;
      if (!n) return fx;
      const to = rename(s.id, n);
      for (const [k, def] of Object.entries(s.kinds ?? {})) {
        const d = def as Record<string, unknown>;
        particles.addKind(to(`${s.id}.${k}`) as string, typeof d.morph === "string" ? { ...d, morph: to(d.morph) } : d);
      }
      const renamed: Record<string, (...args: any[]) => unknown> = {
        emitter: (kind: unknown, opts?: unknown) => particles.emitter(to(kind), opts),
        setKind: (kind: unknown, patch: unknown) => particles.setKind(to(kind), patch),
        kind: (kind: unknown) => particles.kind(to(kind)),
        fieldEmitter: (kind: unknown, opts?: unknown) => particles.fieldEmitter(to(kind), opts),
        addKind: (kind: unknown, def: unknown) => particles.addKind(to(kind), def),
      };
      const view = new Proxy(particles, { get: (t, k) => (typeof k === "string" && k in renamed ? renamed[k] : typeof t[k] === "function" ? t[k].bind(t) : t[k]) });
      return new Proxy(fx, { get: (t, k) => (k === "particles" ? view : t[k]) });
    };
    for (const s of chosen) if (!s.copy) { fx.spells[s.id] = s; modules.set(s.id, s); }
    // Every spell allocates in create(); what it added to the scenes is remembered, so it can be warmed on its own.
    const sceneObjects = () => { const set = new Set<THREE.Object3D>(); for (const sc of Object.values(scenes)) sc.traverse((o) => { set.add(o); }); return set; };
    let built = 0;
    for (const s of chosen) {
      const before = sceneObjects(), systems = fx.systems.length;
      try {
        s.inst = s.create(fxFor(s));
      } catch (error) {
        // one spell that cannot be built is left out alone (all its copies): the rest still build, and it falls back
        console.warn(`[elements] ${s.id} could not be built; its spells fall back`, error);
        for (const o of [...sceneObjects()].filter((o) => !before.has(o))) o.removeFromParent();
        fx.systems.length = systems;
        delete fx.spells[s.id];
        modules.delete(s.id);
        copies.delete(s.id);
        s.inst = null;
        continue;
      }
      s.systems = fx.systems.slice(systems);
      s.objects = [...sceneObjects()].filter((o) => !before.has(o));
      s.roots = s.objects.filter((o: THREE.Object3D) => o.parent && before.has(o.parent));
      s.warm = false;
      s.linking = null;
      s.warming = null;
      options.onProgress?.(0.15 + 0.75 * (++built / Math.max(1, chosen.length)));
      await breathe();
    }
    // what one spell asks of another's (Fire and Lightning of Aegis: is a dome over this point? take this blow) is asked of
    // every copy of it
    for (const [id, list] of copies) {
      if (list.length < 2 || !fx.spells[id]?.inst) continue;
      const first = list[0], insts = () => list.map((c) => c.inst).filter(Boolean);
      fx.spells[id] = Object.assign(Object.create(first), {
        inst: new Proxy(first.inst, {
          get: (t, k) => {
            if (k === "shieldOver") return (x: number, z: number, out: THREE.Vector3) => { for (const i of insts()) { const r = i.shieldOver?.(x, z, out) ?? 0; if (r > 0) return r; } return 0; };
            if (k === "hit") return (...args: unknown[]) => { for (const i of insts()) i.hit?.(...args); };
            const v = t[k];
            return typeof v === "function" ? v.bind(t) : v;
          },
        }),
      });
    }
    particles.build();
    scenes.lines.add(particles.glow);
    scenes.fx.add(particles.media);
    scenes.opaque.add(...particles.debris);
    scenes.refract.add(scenes.lines);   // drawn in the refract call, as in elements.js
    const casts = new L.Casts(fx);
    fx.casts = casts;
    // ambient wind: always force slot 0, pushes every responsive particle
    const wind = L.forces.acquire();
    Object.assign(wind, { type: 0, p: [0, 0.35, 0.25, 0] });
    wind.dir.set(1, 0, 0.3).normalize();
    renderer.setRenderTarget(prevTarget);
    options.onProgress?.(1);

    const world = new ElementsWorld(options, {
      fx, stands, casts, wind, particles, ground, trails, bolts, volumes, shocks, spikes, sigils, metaballs, fxTarget, lens, sky, hall,
    });
    Object.assign(world, { camera, scenes, rig: rigRequests, post, shakeQueue });
    for (const [id, m] of modules) if (copies.has(id)) world.modules.set(id, m);
    for (const [id, list] of copies) world.copies.set(id, list.filter((c) => c.inst));
    fx.groundAt = (x: number, z: number) => world.groundAt(x, z);
    world.seed = seed;
    return world;
  }

  get Q() { return L.Q; }

  /** True once this module's programs are built and drawn once. */
  isWarm(module: string): boolean {
    const list = this.copies.get(module);
    return !!list?.length && list.every((c) => c.warm === true) && !this.failed.has(module);
  }

  /** How many copies of a module are built. */
  copyCount(module: string): number { return this.copies.get(module)?.length ?? 0; }

  /** The cast records alive now. */
  liveCasts(): number { let n = 0; for (const c of this.casts.list) if (c.alive) n += 1; return n; }

  castRecord(index: number): any { return this.casts.list[index]; }

  // --- the camera ---------------------------------------------------------------------------------------------

  private readonly _p = new THREE.Vector3();
  private readonly _q = new THREE.Quaternion();
  private readonly _s = new THREE.Vector3();

  /** Places the library's camera where the match camera is, in the library's world. */
  setView(view: THREE.PerspectiveCamera): void {
    const c = this.camera, k = 1 / this.scale;
    view.matrixWorld.decompose(this._p, this._q, this._s);
    this._p.y -= this.boardTop;
    this._p.multiplyScalar(k);
    c.matrixWorld.compose(this._p, this._q, this._s.set(1, 1, 1));
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    c.position.copy(this._p);
    c.quaternion.copy(this._q);
    // the same picture: the projection with its fourth column over the scale is the near and far planes times 1/scale
    c.projectionMatrix.copy(view.projectionMatrix);
    const e = c.projectionMatrix.elements;
    e[12] *= k; e[13] *= k; e[14] *= k; e[15] *= k;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    c.near = view.near * k; c.far = view.far * k; c.fov = view.fov; c.aspect = view.aspect;
    (L.U.uNearFar.value as THREE.Vector2).set(c.near, c.far);
  }

  /**
   * The library's sun comes from where the match's key light does (a unit vector towards the light, board and library
   * alike: the mapping only scales and lifts). Kept a little above the horizon, as the library's lit media expect.
   */
  setSunDirection(towardsLight: THREE.Vector3): void {
    const d = (L.U.uSunDir.value as THREE.Vector3).copy(towardsLight);
    if (d.lengthSq() < 1e-8) return;
    d.normalize();
    if (d.y < 0.2) { d.y = 0.2; d.normalize(); }
  }

  /**
   * The library's sun in the match's light: its brightness as the library's dusk (what every spell is tuned to), its hue
   * the match's key light's, half way to white. The library's own dusk sun is deep orange: lit spray, mist and smoke took
   * its orange and lost their own colour (Geyser's spray read orange-white whatever its tint).
   */
  setSunColour(key: THREE.Color | null): void {
    const sun = L.U.uSunColor.value as THREE.Vector3;
    const lum = 0.2126 * sun.x + 0.7152 * sun.y + 0.0722 * sun.z;
    const hue = new THREE.Vector3(1, 1, 1);
    if (key) {
      const peak = Math.max(key.r, key.g, key.b, 1e-6);
      hue.set(key.r / peak, key.g / peak, key.b / peak).lerp(new THREE.Vector3(1, 1, 1), 0.5);
    }
    const hl = 0.2126 * hue.x + 0.7152 * hue.y + 0.0722 * hue.z;
    sun.copy(hue).multiplyScalar(lum / Math.max(hl, 1e-6));
  }

  /** A board point in the library's world. */
  toLibrary(out: THREE.Vector3, board: THREE.Vector3): THREE.Vector3 {
    return out.set(board.x / this.scale, (board.y - this.boardTop) / this.scale, board.z / this.scale);
  }

  /** A library point on the board. */
  toBoard(out: THREE.Vector3, lib: THREE.Vector3): THREE.Vector3 {
    return out.set(lib.x * this.scale, lib.y * this.scale + this.boardTop, lib.z * this.scale);
  }

  /** Puts a stand-in where a piece stands (library metres), with a capsule the height of the piece. */
  placeStand(index: number, at: THREE.Vector3 | null, height = L.ARENA.dummyHeight): void {
    const stand = this.stands[index];
    if (!stand) return;
    if (!at) {
      stand.pos.set(index * 3 - 3, 0, 40);
      stand.occluder?.release();
      stand.occluder = null;
      return;
    }
    stand.pos.set(at.x, 0, at.z);
    stand.height = height;
    const r = Math.min(0.5, 0.22 * height);
    if (!stand.occluder) stand.occluder = L.occluders.add(new THREE.Vector3(), new THREE.Vector3(), r, 1);
    if (stand.occluder) {
      stand.occluder.a.set(at.x, r, at.z);
      stand.occluder.b.set(at.x, Math.max(r, height - r), at.z);
      stand.occluder.radius = r;
    }
  }

  // --- casting ------------------------------------------------------------------------------------------------

  /** Modules that threw while running: left out from then on (their casts end, their spells report not ready). */
  readonly failed = new Set<string>();

  private ownerOf(system: unknown): string | null {
    for (const [id, list] of this.copies) for (const s of list) if ((s.systems as unknown[] | undefined)?.includes(system)) return id;
    return null;
  }

  /** One module failed: its casts end and it is out, and nothing else stops. */
  fail(module: string | null, error: unknown, system?: unknown): void {
    if (system) { const i = this.fx.systems.indexOf(system); if (i >= 0) this.fx.systems.splice(i, 1); }
    if (!module || this.failed.has(module)) return;
    this.failed.add(module);
    console.warn(`[elements] ${module} failed while drawing; its spells fall back from now on`, error);
    for (const c of this.casts.list) if (c.alive && c.spell?.id === module) { c.alive = false; c.phase = "done"; }
  }

  /** Sets one of a module's settings, as the library's setParam does. */
  setParam(module: string, key: string, value: number | string, copy = 0): void {
    const s = this.copies.get(module)?.[copy];
    if (!s || s.params[key] === value) return;
    s.params[key] = value;
    s.inst?.onParam?.(key, value);
  }

  /** Casts a module's form at a library point. Returns the cast record, or null when the module is not built. */
  cast(module: string, form: string, to: THREE.Vector3, options: { from?: THREE.Vector3; target?: number; held?: boolean; seed: number; timeScale?: number; copy?: number }): any {
    const s = this.copies.get(module)?.[options.copy ?? 0];
    if (!s) return null;
    return this.casts.cast(s, to, { form: form || s.forms?.[0] || "", target: options.target ?? -1, held: options.held ?? false, seed: options.seed, timeScale: options.timeScale ?? 1, ...(options.from ? { from: options.from } : {}) });
  }

  /** Ends a cast at once. */
  end(record: any): void {
    if (record?.alive) this.casts.enter(record, "done");
  }

  /** Lets a held cast go: it plays its end. */
  letGo(record: any): void {
    if (record) record.held = false;
  }

  /** Ends every cast and what they left. */
  clear(): void {
    this.casts.clear();
    this.ground.clear();
    L.impacts.clear();
    this.particles.clearState();
    for (const h of this.spikes.spikes) if (h.active) h.release();
    for (const d of this.stands) for (const k of Object.keys(d.status) as (keyof Stand["status"])[]) d.status[k] = 0;
    this.post.params.flash = 0;
  }

  /** The spell lights alive now (library metres), for the one light the match lends a spell. */
  lights(): readonly L.PoolLight[] { return L.lights.items; }

  setWind(speed: number, degrees: number): void {
    this.wind.p[0] = speed;
    this.wind.dir.set(Math.cos(THREE.MathUtils.degToRad(degrees)), 0, Math.sin(THREE.MathUtils.degToRad(degrees)));
  }

  // --- the frame ----------------------------------------------------------------------------------------------

  private groundAt(x: number, z: number): Float32Array | null {
    let best = -1, bd = 1;
    for (let i = 0; i < Math.min(this.probeReadN, this.ground.probeCount); i++) {
      const d = Math.hypot(this.probeXZ[i].x - x, this.probeXZ[i].y - z);
      if (d < bd) { bd = d; best = i; }
    }
    if (best < 0) return null;
    for (let k = 0; k < 8; k++) this.probeOut[k] = this.ground.probes[best * 8 + k];
    return this.probeOut;
  }

  private updateProbes(): void {
    this.probeReadN = this.probeN;
    for (let i = 0; i < this.probeN; i++) this.probeXZ[i].set(this.probePts[i][0], this.probePts[i][1]);
    this.probeN = 0;
    for (const d of this.stands) { this.probePts[this.probeN][0] = d.pos.x; this.probePts[this.probeN][1] = d.pos.z; this.probeN++; }
    for (const c of this.casts.list) if (c.alive && this.probeN < 16) { this.probePts[this.probeN][0] = c.to.x; this.probePts[this.probeN][1] = c.to.z; this.probeN++; }
    this.probeList.length = 0;
    for (let i = 0; i < this.probeN; i++) this.probeList.push(this.probePts[i]);
    this.ground.setProbes(this.probeList);
  }

  /**
   * Advances the simulation by `dt` seconds of the match's clock: the casts, every spell's tick, and the GPU
   * systems' steps (they draw into their own targets). Call {@link setView} first: spells read the camera.
   */
  step(dt: number, frameDt = dt): void {
    if (this.disposed) return;
    const U = L.U, Q = L.Q;
    this.elapsed += frameDt;
    const sdt = Math.max(0, Math.min(0.1, dt));
    this.simTime += sdt;
    U.uTime.value = this.simTime % 3600;
    U.uDt.value = sdt;
    U.uFrame.value++;
    this.rig.shake = 0;
    for (let i = this.shakeQueue.length - 1; i >= 0; i--) {
      const q = this.shakeQueue[i];
      q.t -= sdt;
      if (q.t <= 0) { this.rig.shake = Math.min(1, this.rig.shake + q.trauma); this.shakeQueue.splice(i, 1); }
    }
    const camera = this.camera;
    this.casts.update(sdt);
    for (const [id, list] of this.copies) {
      if (this.failed.has(id)) continue;
      for (const s of list) { try { s.inst.tick?.(sdt); } catch (error) { this.fail(id, error); } }
    }
    this.spikes.update(sdt);   // writes occluder capsules, so before packWorld
    this.sigils.update();
    L.packWorld(sdt, { maxLights: Q.maxLights, maxShadowed: Q.shadowLights });
    this.particles.update(sdt, this.simTime);
    this.updateProbes();
    this.ground.update(sdt);
    this.trails.update(sdt);
    this.bolts.update();
    this.volumes.update(camera);
    this.shocks.update(sdt);
    this.metaballs.update();
    for (const sys of [...this.fx.systems]) {
      try { sys.update(sdt, camera); } catch (error) { this.fail(this.ownerOf(sys), error, sys); }
    }
    this.post.params.flash = Math.max(0, (this.post.params.flash ?? 0) - frameDt * 6);
  }

  /** Sizes the world's own targets to the frame it draws over (drawing-buffer pixels of the match's target). */
  setSize(width: number, height: number): void {
    const U = L.U;
    (U.uResolution.value as THREE.Vector2).set(width, height);
    this.fxTarget.setSize(width, height, L.Q.fxScale);
    this.lens.setSize(width, height);
  }

  /**
   * Draws the library over the match's frame. `scene` is a copy of the frame (colour and depth) the library samples
   * (refraction, soft particles, distortion); `work` holds the same copy and takes the library's solid and refracted
   * things, its sparks and bolts. Returns the finished picture (work plus every translucent and the lensing), linear
   * HDR, ungraded.
   */
  render(scene: THREE.WebGLRenderTarget, work: THREE.WebGLRenderTarget): THREE.Texture {
    const r = this.renderer, U = L.U, camera = this.camera;
    const clear = r.autoClear;
    r.autoClear = false;
    U.uSceneColor.value = scene.texture;
    U.uSceneDepth.value = scene.depthTexture;
    r.setRenderTarget(work);
    r.render(this.scenes.opaque, camera);
    r.render(this.scenes.refract, camera);
    U.uSceneDepth.value = work.depthTexture;
    U.uSceneColor.value = work.texture;
    const debug = (globalThis as { __elementsDebug?: string }).__elementsDebug;
    if (debug === "scene") { r.autoClear = clear; return scene.texture; }
    if (debug === "work") { r.autoClear = clear; return work.texture; }
    let frame = this.fxTarget.render(debug === "emptyfx" ? (this._empty ??= new THREE.Scene()) : this.scenes.fx, camera, work.texture, null, null);
    if (this.lens.active) frame = this.lens.render(frame, work.depthTexture, camera);
    r.autoClear = clear;
    return frame;
  }

  /**
   * Waits, without blocking, until the GPU has done everything queued so far (elements.js gpuFence): the warm-up's
   * draws are queued, and the first frame after it would otherwise pay for all of them.
   */
  async gpuFence(limitMs = 60000): Promise<void> {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) return;
    gl.flush();
    const end = performance.now() + limitMs;
    while (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED && performance.now() < end) await new Promise((r) => setTimeout(r, 4));
    gl.deleteSync(sync);
  }

  /** True while a void spell bends light (the lens pass runs). */
  get lensing(): boolean { return this.lens.active === true; }

  // --- warm-up ------------------------------------------------------------------------------------------------

  private sceneOf(o: THREE.Object3D): THREE.Object3D | null { let p: THREE.Object3D | null = o; while (p && !(p as THREE.Scene).isScene) p = p.parent; return p; }

  private linkModule(s: SpellModule, target: THREE.WebGLRenderTarget): Promise<unknown> {
    if (s.linking) return s.linking;
    const r = this.renderer, prev = r.getRenderTarget();
    r.setRenderTarget(target);
    const jobs: Promise<unknown>[] = s.roots.map((o: THREE.Object3D) => r.compileAsync(o, this.camera, (this.sceneOf(o) ?? undefined) as THREE.Scene | undefined));
    r.setRenderTarget(prev);
    for (const sys of s.systems) if (sys.link) jobs.push(sys.link());
    return (s.linking = Promise.all(jobs));
  }

  private forceVisible(): void {
    for (const sc of Object.values(this.scenes)) sc.traverse((o) => {
      o.visible = true;
      const g = (o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry | undefined;
      if (g?.isInstancedBufferGeometry) g.instanceCount = Math.max(1, g.instanceCount);
    });
  }

  /**
   * The systems every spell shares, compiled and drawn once into the world's targets: the particles, the FX pass,
   * the lens, the reaction field. `scene` and `work` are targets like the ones {@link render} is given.
   */
  warmCore(scene: THREE.WebGLRenderTarget, work: THREE.WebGLRenderTarget): Promise<void> {
    return (this.warmCoreDone ??= (async () => {
      const r = this.renderer;
      const saved: [THREE.Object3D, boolean, number | null][] = [];
      const parked: [THREE.Object3D, THREE.Object3D][] = [];
      const park = () => { for (const list of this.copies.values()) for (const s of list) for (const o of s.roots as THREE.Object3D[]) { if (o.parent) { parked.push([o, o.parent]); o.parent.remove(o); } } };
      const unpark = () => { for (const [o, p] of parked) p.add(o); parked.length = 0; };
      const forced = () => {
        for (const sc of Object.values(this.scenes)) sc.traverse((o) => {
          const g = (o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry | undefined;
          saved.push([o, o.visible, g?.isInstancedBufferGeometry ? g.instanceCount : null]);
        });
        this.forceVisible();
      };
      const restore = () => { for (const [o, v, n] of saved.reverse()) { o.visible = v; if (n !== null) ((o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry).instanceCount = n; } saved.length = 0; };
      const prev = r.getRenderTarget();
      park();
      forced();
      r.setRenderTarget(work);
      const jobs: Promise<unknown>[] = Object.values(this.scenes).map((sc) => r.compileAsync(sc, this.camera));
      r.setRenderTarget(prev);
      restore();
      unpark();
      const offScene = new Set<THREE.Object3D>(this.particles.sims.map((q: { mesh: THREE.Mesh }) => q.mesh));
      for (const sys of [this.fxTarget, this.lens, this.ground]) passesOf(sys, offScene);
      // the particles' paint into the reaction field: drawn only once something paints, built here
      this.ground.paintScene?.traverse((o: THREE.Object3D) => { if ((o as THREE.Mesh).material) offScene.add(o); });
      const link = [...offScene].filter((m) => (m as THREE.Mesh).material);
      r.setRenderTarget(work);
      for (const m of link) jobs.push(r.compileAsync(m, passCam));
      r.setRenderTarget(prev);
      await Promise.all(jobs);
      // and finished, as a first draw would (no parallel compile on some drivers: the first frame would wait for it)
      const materials = new Set<THREE.Material>();
      for (const sc of Object.values(this.scenes)) for (const m of materialsOf(sc)) materials.add(m);
      for (const o of link) for (const m of materialsOf(o)) materials.add(m);
      finishPrograms(r, materials);
      await breathe();
      // one frame with everything forced on: every program's first draw, here rather than mid-match
      park();
      forced();
      this.particles.warm?.(true);
      this.lens.active = this.lens.warming = true;
      this.step(1 / 60);
      this.forceVisible();
      this.render(scene, work);
      restore();
      this.particles.warm?.(false);
      this.lens.active = this.lens.warming = false;
      unpark();
      r.setRenderTarget(prev);
    })());
  }

  /** One module's programs, compiled and drawn once into small targets with its meshes forced on. */
  async warmModule(id: string, work: THREE.WebGLRenderTarget): Promise<void> {
    for (const s of this.copies.get(id) ?? []) await this.warmCopy(id, s, work);
  }

  private async warmCopy(id: string, s: SpellModule, work: THREE.WebGLRenderTarget): Promise<void> {
    if (s.warm) return;
    return (s.warming ??= (async () => {
      const r = this.renderer;
      await this.linkModule(s, work);
      if (this.disposed) return;
      const materials = new Set<THREE.Material>();
      for (const o of s.roots as THREE.Object3D[]) for (const m of materialsOf(o)) materials.add(m);
      finishPrograms(r, materials);
      for (const sys of s.systems) await sys.prepare?.();
      if (id === "water" || id === "tsunami") await L.bakeFoam(r);
      if (this.disposed) return;
      if (s.objects.length) {
        await breathe();
        if (!this.warmHdr) { this.warmHdr = work.clone(); this.warmHdr.setSize(4, 4); }
        if (!this.warmFx) { this.warmFx = this.fxTarget.rt.clone(); this.warmFx!.setSize(4, 4); }
        const saved = (s.objects as THREE.Object3D[]).map((o) => {
          const g = (o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry | undefined;
          return [o, o.visible, g?.isInstancedBufferGeometry ? g.instanceCount : null, o.frustumCulled] as const;
        });
        const own = new Set(s.objects as THREE.Object3D[]), others: THREE.Object3D[] = [];
        for (const sc of Object.values(this.scenes)) sc.traverse((o) => { if ((o as THREE.Mesh).material && o.visible && !own.has(o)) { others.push(o); o.visible = false; } });
        for (const o of s.objects as THREE.Object3D[]) {
          o.visible = true; o.frustumCulled = false;
          const g = (o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry | undefined;
          if (g?.isInstancedBufferGeometry) g.instanceCount = Math.max(1, g.instanceCount);
        }
        const prev = r.getRenderTarget(), clear = r.autoClear;
        r.autoClear = false;
        r.setRenderTarget(this.warmHdr);
        r.render(this.scenes.opaque, this.camera);
        r.render(this.scenes.refract, this.camera);
        r.setRenderTarget(this.warmFx);
        r.render(this.scenes.fx, this.camera);
        r.setRenderTarget(prev);
        r.autoClear = clear;
        for (const [o, v, n, c] of saved) { o.visible = v; o.frustumCulled = c; if (n !== null) ((o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry).instanceCount = n; }
        for (const o of others) o.visible = true;
      }
      s.warm = true;
    })());
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    for (const s of this.stands) s.occluder?.release();
    this.warmHdr?.dispose();
    this.warmFx?.dispose();
    this.wind?.release?.();
    // The library's systems hold their GPU objects for the page's life (it has no dispose for most of them): their
    // targets and materials are freed with the scenes' geometry and materials here, which is what a match leaves.
    const seen = new Set<unknown>();
    for (const sc of Object.values(this.scenes)) sc.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry && !seen.has(m.geometry)) { seen.add(m.geometry); m.geometry.dispose(); }
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const mat of mats) if (!seen.has(mat)) { seen.add(mat); mat.dispose(); }
    });
    this.fxTarget.rt?.dispose(); this.fxTarget.comp?.dispose();
    this.lens.target?.dispose();
    this.ground.dispose?.();
    for (const rt of this.particles.rt ?? []) for (const t of rt.targets) t.dispose();
    this.sky.cubeRT?.dispose();
    this.hall?.dispose();
  }
}

/** A small HDR cube of a dim neutral room at the given average radiance: brighter overhead, darker below, with mips. */
function hallCube(renderer: THREE.WebGLRenderer, ambient: THREE.Vector3): THREE.WebGLCubeRenderTarget {
  const target = new THREE.WebGLCubeRenderTarget(32, {
    type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false,
  });
  const lum = 0.2126 * ambient.x + 0.7152 * ambient.y + 0.0722 * ambient.z;
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, toneMapped: false,
    uniforms: { uLight: { value: new THREE.Vector3(1, 0.96, 0.92).multiplyScalar(lum) } },
    vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 uLight; varying vec3 vDir; void main() { float y = normalize(vDir).y; float k = mix(mix(0.3, 1.0, smoothstep(-0.7, 0.0, y)), 1.3, smoothstep(0.0, 0.9, y)); gl_FragColor = vec4(uLight * k, 1.0); }",
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), material);
  const room = new THREE.Scene();
  room.add(box);
  const prev = renderer.getRenderTarget();
  new THREE.CubeCamera(0.1, 10, target).update(renderer, room);
  renderer.setRenderTarget(prev);
  box.geometry.dispose();
  material.dispose();
  return target;
}
