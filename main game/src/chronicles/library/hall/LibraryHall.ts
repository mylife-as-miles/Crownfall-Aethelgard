// The Chronicles Library in real time (docs/chronicles/ENCYCLOPEDIA.md, "The entrance" and "The hall"). This
// module puts the library together and drives it; its parts are built in their own modules:
//   hall-portal.ts      the carved front, its niches and guardians, the oak doors on their pivots;
//   hall-shell.ts       the hall: floor, walls, vault, end wall and rose, the reading bay, the ladder, the stair;
//   hall-shelves.ts     the books: each section's articles by subject under their labels, the archive's volumes;
//   hall-lights.ts      the fittings and their flames, and the few real lights;
//   hall-interaction.ts the visitor: steps on the floor and the gallery, the reticle, a book taken, the ladder;
//   hall-held-book.ts   the book in the hands, whose cover opens and leaves turn;
//   hall-journey.ts     the entrance's way in: the glide down the hall timed by its distance, the turn, the flare cut;
// with hall-geometry.ts, hall-materials.ts, hall-art.ts, hall-effects.ts, hall-candles.ts and hall-flames.ts below.
//
// Two drivers share it. The entrance (LibraryEntrance) asks it for the run's own timing (plan) and hands it frames
// of the shared clock: the doors open on their weight, light pours out over the steps, the view glides in and comes
// to stand before the section asked for (or, a later time, cuts there on a flare of light).
// The walk (LibraryWalk) then hands it the visitor's pose each frame, asks it what is under the reticle, which
// way a step may go, and to bring a book down from its shelf. This module never keeps time.
import * as THREE from "three";
import { bookLook, hashOf, seeded } from "../../../../../shared/chronicles/encyclopedia/books";
import { ENCYCLOPEDIA_SHELVES, type EncyclopediaCatalogue } from "../../../../../shared/chronicles/encyclopedia/catalogue";
import { doorSwing, swingStart, type EntranceRunTiming, type EntranceStyle } from "../../../../../shared/chronicles/encyclopedia/entrance";
import { ENCYCLOPEDIA_COPY, SHELF_TITLES } from "../../../../../shared/chronicles/encyclopedia/interface";
import type { EncyclopediaLibrary } from "../../../../../shared/chronicles/encyclopedia/library";
import type { EncyclopediaShelf } from "../../../../../shared/chronicles/encyclopedia/types";
import { LIBRARY_ART } from "../../../../../shared/chronicles/archive/library-surfaces";
import { scaledPixelRatio } from "../../../effects/render-controls";
import type { ThreeLevelQuality as Quality } from "../../../settings-types";
import { createArchiveEnvironment } from "../../scene/archive-environment";
import { drawGlow, drawInscription, drawLabels, drawPlaque, drawRoseWindow, drawSpineAtlas, loadHallFonts, noiseData, type SpineAtlas } from "./hall-art";
import { createCandleLights } from "./hall-candles";
import { beam, bookMaterial, finish, motes, unitBook, type Beam, type Finish, type Motes } from "./hall-effects";
import { createFlames } from "./hall-flames";
import { at, ball, banner, bay, deviceRelief, DOOR, endZ, HALL, merge, resetPieces, ribAndPiers, ribZ, ring, rod } from "./hall-geometry";
import { BOOK_ASPECT, createHeldBook, READ_LAYER, type HeldBookText } from "./hall-held-book";
import { typesetBook } from "../../../../../shared/chronicles/encyclopedia/book-pages";
import type { ReadingPassage } from "../../../../../shared/chronicles/encyclopedia/passages";
import { createHands, floorPlan, pickAt, poseFor, rowPitch, stepOn, type FloorPlan } from "./hall-interaction";
import { arrivalPose, insideAt, newView, planJourney, type Journey } from "./hall-journey";
import {
  bayCentre, CASE_HALF, clamp01, EYE, FLOOR, LADDER, MAX_OPEN, PIVOT, PIXEL, POSTS, ROSE_Y, SECTIONS, seg, smooth, STAIR, tmp, yieldToBrowser,
} from "./hall-layout";
import { createLighting, fittings, ROSE_LIGHT, type CandleSource } from "./hall-lights";
import { createHallMaterials, loadHallPictures, picture, weathered, type HallMaterials } from "./hall-materials";
import { loadHallModel, modelParts } from "./hall-models";
import { placeGuardians, portalGeometry, portalMeshes, type PortalGeometry } from "./hall-portal";
import { shellGeometry, type ShellParts } from "./hall-shell";
import { bannerCanvas, bannerPlaces, fillBooks, fillVolumes, instancedBooks, placeIn, recordMarks, shelveSection, type SectionLayout } from "./hall-shelves";

export { SECTIONS } from "./hall-layout";

// ---------------------------------------------------------------- what the drivers hand in and get back

export interface HallRun { readonly mode: "enter" | "exit"; readonly style: Extract<EntranceStyle, "full" | "short">; readonly shelf: EncyclopediaShelf }

export interface HallPose {
  /** 0 closed, 1 open. */
  readonly swing: number;
  readonly seam: number;
  readonly spill: number;
  readonly dust: number;
  /** Lamps lit down the hall, continuous, out of `lamps`. */
  readonly glow: number;
  readonly lamps: number;
  /** The wall lanterns, 0..1. */
  readonly lanterns: number;
}

export interface HallFrame {
  /** "doors", "open", "hall", "arrive", or "closing". */
  readonly phase: string;
  readonly progress: number;
  /** Milliseconds into the run (the clock's, so a held frame is drawn the same every time). */
  readonly elapsed: number;
  readonly pose: HallPose;
  /** A capture is holding this moment: draw at full resolution. */
  readonly held: boolean;
}

export interface HallReport {
  /** Metres the view has travelled from where it stood. */
  readonly travel: number;
  /** How fast the view is moving, metres a second. */
  readonly speed: number;
  readonly lit: number;
  readonly swing: number;
  /** The inscription's box on screen, in CSS pixels: x, y, width, height. */
  readonly lintel: readonly [number, number, number, number] | null;
}

/** Where the visitor stands and looks: yaw 0 looks down the hall (-z), positive turns left; `y` is the height climbed. */
export interface WalkPose { x: number; z: number; yaw: number; pitch: number; y?: number }

export type HallPick =
  | { readonly kind: "book"; readonly id: string; readonly distance: number }
  | { readonly kind: "ladder"; readonly distance: number }
  /** An unlettered archive volume (seen, not taken). */
  | { readonly kind: "volume"; readonly distance: number }
  | { readonly kind: "floor"; readonly x: number; readonly z: number; readonly distance: number }
  | { readonly kind: "none" };

export interface WalkFrame {
  readonly pose: WalkPose;
  /** Seconds, for flicker and drift. */
  readonly time: number;
  /** Head height offset (the step's bob), metres. */
  readonly bob: number;
  /** The book under the reticle, drawn a little out from its shelf. */
  readonly hover: string | null;
}

export interface LibraryHall {
  /** Puts the canvas in `host` (the entrance, then the walk) and sizes it. */
  attach(host: HTMLElement): void;
  /** Sizes the canvas to its host again. */
  resize(): void;
  /**
   * The run's own phase lengths (entranceAt's `run`): the full walk timed by its distance, the short style's hall cut
   * to a flare. Pure: the same run always gives the same timing. Nothing for the doors closing.
   */
  plan(run: HallRun): EntranceRunTiming | undefined;
  /** Prepares an entrance run: the doors' journey to the section asked for, or the doors closing. */
  begin(run: HallRun): void;
  frame(frame: HallFrame): HallReport;
  /** Where the visitor stands before a section, looking at its books. */
  sectionPose(shelf: EncyclopediaShelf): WalkPose;
  walk(frame: WalkFrame): void;
  /** What is under a point of the view (normalised device coordinates), within reach. */
  pick(ndcX: number, ndcY: number): HallPick;
  /** A step from one place toward another, stopped by walls, cases and furniture; up and down the stair. */
  step(from: { x: number; z: number; y?: number }, to: { x: number; z: number }): { x: number; z: number; y: number };
  /** The reader's record: ribbons, bookmarks, books read through. */
  setLibrary(library: EncyclopediaLibrary): void;
  /** Takes a book down: it comes to the visitor and opens; resolves with its box on screen (CSS px in the host). Its
   * first pages carry `text` (the reader's bookplate and title page). */
  take(id: string, text?: HeldBookText): Promise<DOMRect | null>;
  /** The book goes back to its place on the shelf. */
  putBack(): void;
  readonly holding: string | null;
  /** Reads the book in the hands where it is: the article's passages set as its pages (shared/chronicles/encyclopedia/book-pages.ts), and the book
   * drawn nearer. False when no book is open in the hands. */
  read(title: string, passages: readonly ReadingPassage[]): boolean;
  /** Turns a leaf of the book being read; false at either end, while a leaf turns, or with no book being read. */
  turnPage(step: 1 | -1): boolean;
  /** A leaf of the book being read held by a drag, `progress` 0..1 of its turn (Proofline's leaf follows the pointer). */
  dragPage(step: 1 | -1, progress: number): boolean;
  /** The dragged leaf let go: it completes its turn, or falls back. */
  releasePage(complete: boolean): void;
  /** The book being read: its open spread (0 the title page), how many there are, and how far through the article. */
  readonly reading: { readonly spread: number; readonly spreads: number; readonly share: number } | null;
  /** Rolls the ladder along its rail; false if it is already rolling. */
  useLadder(): boolean;
  /** Where the ladder stands along its rail (z, metres). */
  readonly ladder: number;
  /** A book's spine on screen, and how far it is. */
  screenOf(id: string): { x: number; y: number; distance: number } | null;
  /** Releases every GPU resource and the canvas. */
  end(): void;
  readonly inscription: string;
  readonly quality: Quality;
  /** Milliseconds per drawn frame, a running mean. */
  readonly frameTime: number;
  stats(): { calls: number; triangles: number };
  onFailure: (() => void) | null;
  // ---- the walk's wayfinding hooks (LibraryWalk.tsx; implemented in the "wayfinding hooks" block below)
  /** A second press while a book comes down: it is open before the eyes at once. False when none is coming. */
  skipTake(): boolean;
  /** Where to stand to read a book: before its section, opposite it, looking at its row. Null for an unknown book. */
  bookPose(id: string): WalkPose | null;
  /** A book asked for from the reader stands 3 cm out with a warm rim (pulsing, or still); null clears it. */
  highlight(id: string | null, pulse?: boolean): void;
  /** The pitch of the row of books within about 4 degrees of the reticle at `pose`, or null (the aim assist). */
  rowPitch(pose: WalkPose): number | null;
}

export interface HallOptions {
  readonly quality: Quality;
  readonly renderScale: number;
  readonly catalogue: EncyclopediaCatalogue;
  readonly reducedMotion: boolean;
  /** Set to stop a build midway. */
  readonly cancelled: () => boolean;
}

// ---------------------------------------------------------------- what is kept between builds (CPU only)

interface Kept {
  key: string;
  atlas: SpineAtlas;
  inscription: ReturnType<typeof drawInscription>;
  noise: Uint8Array;
  glow: HTMLCanvasElement;
  rose: HTMLCanvasElement | null;
  plaques: Map<EncyclopediaShelf, ReturnType<typeof drawPlaque>>;
  portal: PortalGeometry;
  shell: ShellParts;
  geometry: Record<string, THREE.BufferGeometry>;
  section: SectionLayout;
  flames: THREE.Vector3[];
  lights: CandleSource[];
  flameLamps: number[];
  flameStrength: number[];
  plan: FloorPlan;
  banners: { shelf: EncyclopediaShelf; matrix: THREE.Matrix4 }[];
}

let kept: Kept | null = null;

const catalogueKey = (catalogue: EncyclopediaCatalogue) => `${catalogue.articles.length}:${hashOf(catalogue.articles.map((item) => item.id).join("|"))}`;

function keep(catalogue: EncyclopediaCatalogue, candlestick: boolean, mark: (label: string) => void = () => {}): Kept {
  const key = `${catalogueKey(catalogue)}:${candlestick ? "candlestick" : "candelabrum"}`;
  if (kept?.key === key) {
    // A fresh plan: the ladder's box moves with the ladder in each build.
    Object.assign(kept.plan.ladder, { z0: LADDER.start - 0.35, z1: LADDER.start + 0.35 });
    return kept;
  }
  resetPieces();
  const atlas = drawSpineAtlas(catalogue.articles, key);
  mark("spine atlas");
  const inscription = drawInscription(ENCYCLOPEDIA_COPY.title, 6.3 / 0.6);
  mark("inscription");
  const portal = portalGeometry();
  const lit = fittings();
  const random = seeded(hashOf(`hall:${catalogueKey(catalogue)}`));
  const volumes: SectionLayout["volumes"] = [];
  const shell = shellGeometry(atlas, random, volumes, candlestick);
  for (const f of shell.flames) { lit.flames.push(f); lit.flameLamps.push(-1); lit.flameStrength.push(2.6); }
  if (candlestick) { lit.flames.push(shell.candlestick.flame.clone()); lit.flameLamps.push(-1); lit.flameStrength.push(3.2); }
  const g: Record<string, THREE.BufferGeometry> = { ...shell.geometry };
  g.oak = merge(shell.oak);
  g.oakDark = merge(shell.oakDark);
  g.bronze = merge([...shell.bronze, ...lit.brass]);
  g.pages = merge(shell.pages);
  g.sand = merge(shell.sand);
  g.ink = merge(shell.ink);
  g.iron = merge(lit.iron);
  g.wax = merge([...lit.wax, ...shell.wax]);
  g.glass = merge(lit.glass);
  const bayParts = bay();
  g.bayOak = bayParts.oak; g.bayDark = bayParts.oakDark; g.bayBronze = bayParts.bronze; g.bayDressed = bayParts.dressed;
  // The last bay's right side: its balustrade opens where the stair's landing meets the gallery.
  g.bayOakGap = bay([bayCentre(5) - STAIR.top, bayCentre(5) - STAIR.landing]).oak;
  g.rib = ribAndPiers();
  g.book = unitBook();
  g.banner = banner(0.78, 1.6);

  // ---- the sections, and every other case's volumes
  const section: SectionLayout = { books: [], volumes, labels: [], spines: new Map() };
  const sectioned = new Set<string>();
  for (const shelf of ENCYCLOPEDIA_SHELVES) {
    if (!catalogue.shelf(shelf).length) continue;
    shelveSection(shelf, catalogue, atlas, section, random);
    sectioned.add(`${SECTIONS[shelf].bay}:${SECTIONS[shelf].side}`);
  }
  for (let k = 0; k < HALL.bays; k++) for (const side of [-1, 1] as const) {
    const levels = [...(sectioned.has(`${k}:${side}`) ? [] : Array.from({ length: HALL.rows }, (_, r) => HALL.plinth + r * HALL.pitch)),
      ...Array.from({ length: HALL.upperRows }, (_, r) => HALL.upperBase + r * HALL.pitch)];
    // The stair stands before the last bay's right cases: their lower shelves stay behind it, filled all the same.
    for (const level of levels) for (let c = 0; c < 3; c++) {
      fillVolumes(POSTS[c] + CASE_HALF + 0.04, POSTS[c + 1] + CASE_HALF - 0.04, FLOOR + level, random, atlas, placeIn(k, side), volumes, level < HALL.upperBase + HALL.pitch * 2);
    }
  }
  const plaques = new Map<EncyclopediaShelf, ReturnType<typeof drawPlaque>>();
  for (const shelf of ENCYCLOPEDIA_SHELVES) plaques.set(shelf, drawPlaque(shelf, SHELF_TITLES[shelf]));

  kept = {
    key, atlas, inscription, noise: noiseData(128), glow: drawGlow(), rose: null, plaques, portal, shell, geometry: g, section,
    flames: lit.flames, lights: lit.lights, flameLamps: lit.flameLamps, flameStrength: lit.flameStrength,
    plan: floorPlan(shell.blocks), banners: bannerPlaces(),
  };
  return kept;
}

// ---------------------------------------------------------------- the build

export async function buildHall(options: HallOptions): Promise<LibraryHall> {
  const { quality, catalogue } = options;
  let stepAt = performance.now();
  const mark = (label: string) => {
    const now = performance.now();
    if ((globalThis as { __hallDebug?: boolean }).__hallDebug) console.info(`hall build ${label}: ${(now - stepAt).toFixed(0)} ms`);
    stepAt = now;
  };
  await loadHallFonts();
  const [candlestickModel, guardianModel] = await Promise.all([loadHallModel("candlestick"), loadHallModel("guardian"), loadHallPictures(quality)]);
  mark("pictures and models");
  if (options.cancelled()) throw new Error("cancelled");
  await yieldToBrowser();
  const assets = keep(catalogue, !!candlestickModel, mark);
  assets.rose ??= drawRoseWindow(1024, await picture(LIBRARY_ART.roseGlass));
  mark("geometry and canvases");
  const G = assets.geometry;
  await yieldToBrowser();
  if (options.cancelled()) throw new Error("cancelled");

  const canvas = document.createElement("canvas");
  canvas.className = "ent-hall-canvas";
  canvas.dataset.libraryHall = "";
  canvas.setAttribute("aria-hidden", "true");
  const post = quality !== "low";
  // Throws where WebGL is unavailable; the library then stays the reader's bookcase, behind CSS doors.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !post, powerPreference: "high-performance", alpha: false, stencil: false });
  const disposables: { dispose(): void }[] = [];
  let failed = false, ended = false;
  const hall = {} as LibraryHall;
  const onLost = (event: Event) => { event.preventDefault(); if (ended) return; failed = true; hall.onFailure?.(); };
  canvas.addEventListener("webglcontextlost", onLost);
  try {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = quality !== "low";
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.setClearColor(0x050302, 1);
    const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), quality === "high" ? 16 : quality === "medium" ? 8 : 4);

    const environment = createArchiveEnvironment(renderer, { sky: 1.6, stone: 0.3, stoneColor: "#b88a58", floor: 0.08, floorColor: "#3a2a1c" });
    disposables.push(environment);
    const materials: HallMaterials = await createHallMaterials(quality, anisotropy, environment.texture);
    disposables.push(materials);
    if (options.cancelled()) throw new Error("cancelled");
    mark("renderer and materials");
    const candles = createCandleLights(assets.flames.length + assets.lights.length, new THREE.Color("#ffc27e"));
    const lit = <T extends THREE.MeshStandardMaterial>(material: T) => candles.patch(material, material.metalness > 0.5 || !!material.metalnessMap);
    const textures: THREE.Texture[] = [...materials.textures];
    const texture = <T extends THREE.Texture>(t: T, srgb = true): T => {
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = anisotropy;
      textures.push(t);
      return t;
    };
    const noise = texture(new THREE.DataTexture(assets.noise, 128, 128), false);
    noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
    noise.needsUpdate = true;
    const extra: THREE.Material[] = [];
    const own = <T extends THREE.Material>(m: T): T => { extra.push(m); return m; };
    const stone = (id: Parameters<HallMaterials["surface"]>[0], color: string, weather: Parameters<typeof weathered>[2], normalScale?: number) =>
      lit(weathered(materials.surface(id, { color, normalScale }), noise, weather));

    const M = {
      limestone: stone("limestone", "#e4d9c6", { strength: 1, ground: 0.4, joints: 0.85, pitting: 1.6 }, 1.8),
      dressed: stone("limestone-dressed", "#efe6d6", { strength: 0.55, ground: 0.3, joints: 0.7 }),
      carved: stone("limestone-carved", "#efe6d6", { strength: 0.5, ground: 0, joints: 0.7 }),
      niche: stone("limestone", "#9d917f", { strength: 0.8, ground: 0.2, joints: 0.9 }),
      basalt: lit(materials.surface("basalt")),
      floor: lit(materials.surface("flagstone")),
      ground: lit(materials.surface("floor-stone", { color: "#a69a8c" })),
      oak: lit(materials.surface("wood", { color: "#e2d6ca" })),
      oakDoor: lit(materials.surface("wood", { color: "#d2c2b0", envMapIntensity: 0.7 })),
      oakDark: lit(materials.surface("wood", { color: "#a89482", roughness: 1.1 })),
      // The hall's walls: dressed blocks whose joints, tooling and pitting read under the candles close by.
      walls: stone("sandstone", "#d6c6ae", { strength: 0.6, ground: 0.2, joints: 0.9, pitting: 1.2 }, 1.7),
      carpet: lit(new THREE.MeshStandardMaterial({ map: materials.art.runner, roughness: 0.96 })),
      rug: lit(new THREE.MeshStandardMaterial({ map: materials.art.rug, roughness: 0.96 })),
      bronze: lit(materials.surface("bronze")),
      // The doors' bronze: cooler and smoother than the hall's, so the raised devices catch the room's reflections.
      doorBronze: own(lit(new THREE.MeshStandardMaterial({ color: 0xa48e66, metalness: 1, roughness: 0.3, envMap: environment.texture, envMapIntensity: 1.9 }))),
      patina: own(lit(new THREE.MeshStandardMaterial({ color: 0x3b3326, metalness: 0.55, roughness: 0.72, envMap: environment.texture, envMapIntensity: 0.8 }))),
      iron: lit(materials.surface("bronze", { color: "#2f2c2a", roughness: 1.55, envMapIntensity: 0.6 })),
      vault: stone("limestone", "#cdbca2", { strength: 0.6, ground: 0, joints: 0.8 }, 1.3),
      // The hall's ribs and piers: the dressed stone a shade deeper, so the bays' piers frame the books rather than glare.
      ribs: stone("limestone-dressed", "#c8baa3", { strength: 0.7, ground: 0.3, joints: 0.75 }),
      globe: lit(materials.surface("limestone-carved", { color: "#b08850", roughness: 0.6 })),
    };
    // The runner repeats every 8 m along its 2 m; the rug covers its 2 by 2.6 m once.
    materials.art.runner.repeat.set(1 / 2, 1 / 8);
    materials.art.rug.repeat.set(1 / 2, 1 / 2.6);
    const atlasTexture = texture(new THREE.CanvasTexture(assets.atlas.canvas));
    const glowTexture = texture(new THREE.CanvasTexture(assets.glow));
    const inscriptionColor = texture(new THREE.CanvasTexture(assets.inscription.color));
    const inscriptionNormal = texture(new THREE.CanvasTexture(assets.inscription.normal), false);
    const roseTexture = texture(new THREE.CanvasTexture(assets.rose!));

    const books = own(lit(bookMaterial(atlasTexture, environment.texture, materials.pages.covers)));
    const glassMaterial = own(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.78, 0.4) }));
    const waxMaterial = own(lit(new THREE.MeshStandardMaterial({ color: 0xeadcc0, roughness: 0.55, emissive: new THREE.Color(0.18, 0.1, 0.03) })));
    const seamMaterial = own(new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.2, 1.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    // The rose's glass, lit from behind by the night: cooler and more violet than the candlelit hall.
    const roseMaterial = own(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.95, 2.7), map: roseTexture }));
    const pagesMaterial = own(lit(new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.85 })));
    const illuminatedMaterial = own(lit(new THREE.MeshStandardMaterial({ map: materials.pages.manuscripts, color: materials.pages.manuscripts ? 0xffffff : 0xe8dcc0, roughness: 0.86, side: THREE.DoubleSide })));
    const sandMaterial = own(lit(new THREE.MeshStandardMaterial({ color: 0xc9a46a, roughness: 0.9 })));
    const inkMaterial = own(lit(new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.15, metalness: 0.2 })));
    // The name cut in the frieze and gilded: gold leaf in the cuts (metal, a soft polish), caught by the grazing light.
    const inscriptionMaterial = own(lit(new THREE.MeshStandardMaterial({ map: inscriptionColor, normalMap: inscriptionNormal, transparent: true, metalness: 1, roughness: 0.35,
      envMap: environment.texture, envMapIntensity: 1.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })));
    inscriptionMaterial.normalScale.set(1.4, 1.4);
    // The leaf holds a little light of its own, so the name reads as gold, not as shadowed cuts, from below.
    inscriptionMaterial.emissiveMap = inscriptionColor;
    inscriptionMaterial.emissive.setRGB(0.55, 0.4, 0.18);
    const haloMaterial = own(new THREE.SpriteMaterial({ map: glowTexture, color: 0xffc27e, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    // The guardians: weathered stone a shade darker than the front, so they keep watch without taking the eye.
    const guardianMaterial = own(lit(new THREE.MeshStandardMaterial({ color: 0x83796a, roughness: 0.9, vertexColors: true, envMap: environment.texture, envMapIntensity: 0.35 })));
    const brassMaterial = own(lit(new THREE.MeshStandardMaterial({ color: 0xd9b56c, metalness: 1, roughness: 0.24, envMap: environment.texture, envMapIntensity: 1.5 })));

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07090e);
    scene.fog = new THREE.FogExp2(0x0e0906, 0.026);
    const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.05, 90);

    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, options: { cast?: boolean; receive?: boolean } = {}) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = !!options.cast;
      mesh.receiveShadow = options.receive ?? true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      scene.add(mesh);
      return mesh;
    };
    // The front, its doors and its guardians.
    const portal = portalMeshes(scene, assets.portal, { ...M, inscription: inscriptionMaterial, seam: seamMaterial }, add);
    const leaves = portal.leaves, seam = portal.seam;
    placeGuardians(scene, guardianModel, guardianMaterial);

    // Fittings and their flames, each flame with a soft halo.
    add(G.iron, M.iron);
    add(G.wax, waxMaterial);
    add(G.glass, glassMaterial, { receive: false });
    const flames = createFlames(assets.flames);
    disposables.push(flames);
    scene.add(flames.flames, flames.halos);
    const lanternHalos = assets.lights.filter((source) => source.lamp === -2).map((source) => {
      const sprite = new THREE.Sprite(own(haloMaterial.clone()));
      sprite.position.copy(source.position).add(new THREE.Vector3(0, 0, -0.33));
      sprite.scale.setScalar(0.5);
      sprite.renderOrder = 12;
      scene.add(sprite);
      return sprite;
    });
    // The creator's candlestick on the reading table.
    if (candlestickModel) {
      const { at: standAt, scale } = assets.shell.candlestick;
      for (const [name, parts] of modelParts(candlestickModel)) {
        const geometry = merge(parts.map((part) => part.scale(scale, scale, scale).translate(standAt.x, standAt.y, standAt.z)));
        add(geometry, /wax/iu.test(name) ? waxMaterial : brassMaterial, { cast: false });
      }
    }

    // The hall.
    add(G.floor, M.floor);
    add(G.carpet, M.carpet);
    add(G.rug, M.rug);
    add(G.walls, M.walls);
    add(G.vault, M.vault);
    add(G.endWall, M.walls);
    add(G.rose, roseMaterial, { receive: false });
    add(G.roseFrame, M.dressed);
    add(G.oak, M.oak, { cast: true });
    add(G.oakDark, M.oakDark);
    add(G.bronze, M.bronze);
    add(G.pages, pagesMaterial);
    add(G.illuminated, illuminatedMaterial);
    add(G.sand, sandMaterial);
    add(G.ink, inkMaterial);
    add(G.globe, M.globe);
    const ribs = new THREE.InstancedMesh(G.rib, M.ribs, HALL.bays + 1);
    for (let k = 0; k <= HALL.bays; k++) ribs.setMatrixAt(k, new THREE.Matrix4().makeTranslation(0, FLOOR, ribZ(k)));
    ribs.receiveShadow = true;
    ribs.computeBoundingSphere();
    scene.add(ribs);
    const bayMatrix = (k: number, side: number) => new THREE.Matrix4().compose(new THREE.Vector3(0, FLOOR, bayCentre(k)),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), side < 0 ? 0 : Math.PI), new THREE.Vector3(1, 1, 1));
    for (const [geometry, material, gapped] of [[G.bayOak, M.oak, true], [G.bayDark, M.oakDark, false], [G.bayBronze, M.bronze, false], [G.bayDressed, M.dressed, false]] as const) {
      const places: THREE.Matrix4[] = [];
      for (let k = 0; k < HALL.bays; k++) for (const side of [-1, 1]) if (!(gapped && k === HALL.bays - 1 && side > 0)) places.push(bayMatrix(k, side));
      const mesh = new THREE.InstancedMesh(geometry, material, places.length);
      places.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      mesh.computeBoundingSphere();
      scene.add(mesh);
    }
    {
      const gap = add(G.bayOakGap, M.oak, { cast: true });
      gap.matrix.copy(bayMatrix(HALL.bays - 1, 1));
      gap.matrixWorldNeedsUpdate = true;
    }
    // The ladder, on its own so it can roll.
    const ladder = new THREE.Group();
    ladder.add(new THREE.Mesh(G.ladderOak, M.oak), new THREE.Mesh(G.ladderBronze, M.bronze));
    for (const part of ladder.children as THREE.Mesh[]) { part.castShadow = true; part.receiveShadow = true; }
    const ladderProxy = new THREE.Mesh(G.ladderProxy, M.oak);
    ladderProxy.visible = false;
    ladder.add(ladderProxy);
    ladder.position.z = LADDER.start;
    scene.add(ladder);

    const volumes = instancedBooks(G.book, books, assets.section.volumes.length);
    fillBooks(volumes, assets.section.volumes);
    scene.add(volumes);
    const articles = instancedBooks(G.book, books, assets.section.books.length);
    fillBooks(articles, assets.section.books);
    articles.castShadow = true;
    scene.add(articles);
    const articleIds = assets.section.books.map((book) => book.id!);

    // Section plaques on the gallery's fascia, a bronze device either side; banners on the piers.
    const plaqueParts: THREE.BufferGeometry[] = [];
    for (const shelf of ENCYCLOPEDIA_SHELVES) {
      const { bay: k, side } = SECTIONS[shelf];
      const plaque = assets.plaques.get(shelf)!;
      const material = own(lit(new THREE.MeshStandardMaterial({ map: texture(new THREE.CanvasTexture(plaque.color)), metalness: 0.75, roughness: 0.32, envMap: environment.texture, envMapIntensity: 1.3 })));
      const h = 0.17, w = h * plaque.aspect;
      // Two plates, one draw: on the gallery's fascia, and a smaller one on the central case's shelf above the
      // section's books, at eye level from where the visitor arrives (between the bay's two candle sconces).
      const turn = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      const low = { h: 0.13, y: FLOOR + HALL.plinth + 5 * HALL.pitch - 0.01, x: side * (HALL.caseFront - 0.022) };
      const plates = merge([
        at(new THREE.PlaneGeometry(w, h).rotateY(turn), side * (HALL.galleryEdge + 0.065), FLOOR + HALL.gallery - 0.06, bayCentre(k)),
        at(new THREE.PlaneGeometry(low.h * plaque.aspect, low.h).rotateY(turn), low.x, low.y, bayCentre(k)),
      ]);
      const plate = new THREE.Mesh(plates, material);
      plate.matrixAutoUpdate = false;
      scene.add(plate);
      for (const offset of [-1, 1]) {
        const disc = merge([at(rod(0.08, 0.02, 24), 0, 0, 0.01, Math.PI / 2), at(ring(0.08, 0.008, 24), 0, 0, 0.02), at(deviceRelief(shelf, 0.11, 0.005), 0, 0, 0.02)]);
        disc.rotateY(turn);
        plaqueParts.push(at(disc, side * (HALL.galleryEdge + 0.06), FLOOR + HALL.gallery - 0.06, bayCentre(k) + offset * (w / 2 + 0.14)));
        // Brass bosses fixing the lower plate.
        plaqueParts.push(at(ball(0.009, 8).scale(0.5, 1, 1).rotateY(turn + Math.PI / 2), low.x + side * 0.003, low.y, bayCentre(k) + offset * ((low.h * plaque.aspect) / 2 + 0.018)));
      }
    }
    if (plaqueParts.length) add(merge(plaqueParts), M.bronze);
    for (const { shelf, matrix } of assets.banners) {
      const material = own(lit(new THREE.MeshStandardMaterial({ map: texture(new THREE.CanvasTexture(bannerCanvas(shelf))), roughness: 0.9, side: THREE.DoubleSide, alphaTest: 0.5 })));
      const mesh = new THREE.Mesh(G.banner, material);
      mesh.applyMatrix4(matrix);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      scene.add(mesh);
    }
    // The subject labels, paper cards on the planks' fronts, faintly lit from within so they read from where one stands.
    const LABEL_HEIGHT = 0.03;
    const labelCards = drawLabels(assets.section.labels.map((label) => ({ text: label.text, count: 0, width: Math.min(272, Math.max(80, (label.width * 0.92) / PIXEL)), height: LABEL_HEIGHT / PIXEL })));
    const labelTexture = texture(new THREE.CanvasTexture(labelCards.canvas));
    const labelMaterial = own(lit(new THREE.MeshStandardMaterial({ map: labelTexture, emissiveMap: labelTexture, emissive: new THREE.Color(0.22, 0.2, 0.17), roughness: 0.9 })));
    {
      const cards: THREE.BufferGeometry[] = [];
      assets.section.labels.forEach((label, index) => {
        const uvBox = labelCards.boxes[index];
        if (!uvBox) return;
        const card = new THREE.PlaneGeometry(label.width * 0.92, LABEL_HEIGHT);
        const uv = card.getAttribute("uv") as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uvBox.u + uv.getX(i) * uvBox.w, uvBox.v + uv.getY(i) * uvBox.h);
        card.rotateY(label.yaw);
        cards.push(at(card, label.x, label.y, label.z));
      });
      if (cards.length) add(merge(cards), labelMaterial);
    }

    // The reader's record on the books.
    const marks = recordMarks(assets.section.books, {
      ribbon: own(lit(new THREE.MeshStandardMaterial({ color: 0x9e2420, roughness: 0.6 }))),
      gilt: own(lit(new THREE.MeshStandardMaterial({ color: 0xe0b860, metalness: 1, roughness: 0.28, envMap: environment.texture }))),
      band: own(lit(new THREE.MeshStandardMaterial({ color: 0xd8ae58, metalness: 1, roughness: 0.3, envMap: environment.texture }))),
    });
    for (const mesh of marks.meshes) scene.add(mesh);

    // Light in the air.
    const end = endZ();
    const doorSource = new THREE.Vector3(0, 6.6, -7.5);
    const doorBeam: Beam = beam(doorSource, [new THREE.Vector3(-PIVOT.x, FLOOR, -0.25), new THREE.Vector3(PIVOT.x, FLOOR, -0.25), new THREE.Vector3(PIVOT.x, FLOOR + DOOR.height, -0.25), new THREE.Vector3(-PIVOT.x, FLOOR + DOOR.height, -0.25)],
      1.45, noise, new THREE.Color(1, 0.72, 0.42));
    scene.add(doorBeam.mesh);
    // The rose window's light: violet-indigo, from high beyond the end wall, raking down the hall to the runner.
    const roseBeam: Beam = beam(new THREE.Vector3(0, 13.6, end - 6), [new THREE.Vector3(-1.2, ROSE_Y - 1.05, end + 0.1), new THREE.Vector3(1.2, ROSE_Y - 1.05, end + 0.1), new THREE.Vector3(1.2, ROSE_Y + 1.05, end + 0.1), new THREE.Vector3(-1.2, ROSE_Y + 1.05, end + 0.1)],
      1.9, noise, new THREE.Color(ROSE_LIGHT).multiplyScalar(1.5));
    scene.add(roseBeam.mesh);
    const dust: Motes = motes([
      [new THREE.Vector3(-2.6, 0.1, -0.4), new THREE.Vector3(2.6, 4.8, 6.5)],
      [new THREE.Vector3(-3.4, 0.6, end + 1), new THREE.Vector3(3.4, 6.5, -1.2)],
    ], quality === "high" ? 1400 : quality === "medium" ? 900 : 400, 3);
    dust.material.uniforms.uSource.value.copy(doorSource);
    dust.material.uniforms.uOpening.value.set(PIVOT.x, FLOOR, FLOOR + DOOR.height, -0.25);
    scene.add(dust.points);

    const lighting = createLighting({
      scene, renderer, quality, candles, flames, flamePoints: assets.flames, flameLamps: assets.flameLamps, flameStrength: assets.flameStrength,
      sources: assets.lights, lanternHalos, glass: glassMaterial, doorSource,
    });
    const { fill, moon, spill, key } = lighting;

    // The book in the visitor's hands, drawn on its own.
    const heldBook = createHeldBook({ atlas: atlasTexture, manuscripts: materials.pages.manuscripts, anisotropy, lit });
    /** The book being read in the hands (its id), from `read` until it is put back. */
    let readingId: string | null = null;
    disposables.push(heldBook);
    scene.add(heldBook.group);

    // The short style's flare: white-gold light filling the view, which the view cuts on (drawn over everything, in
    // the scene's light, so the bloom takes it).
    const flareMaterial = own(new THREE.ShaderMaterial({
      uniforms: { uFlare: { value: 0 }, uColor: { value: new THREE.Color(1.0, 0.74, 0.42) } },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      // Bursting from the doorway at the middle of the view: a white core in a gold field, the room still faintly there.
      fragmentShader: "uniform float uFlare; uniform vec3 uColor; varying vec2 vUv; void main() { vec2 d = (vUv - vec2(0.5, 0.5)) * vec2(1.6, 1.0); float k = uFlare * uFlare * (0.06 + 2.6 * exp(-dot(d, d) * 9.0)); gl_FragColor = vec4(uColor * k, 1.0); }",
      transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
    }));
    const flareMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), flareMaterial);
    flareMesh.frustumCulled = false;
    flareMesh.renderOrder = 1000;
    flareMesh.visible = false;
    scene.add(flareMesh);
    // The eye does not adapt to the flare: it is held where it was until the light has gone.
    const setFlare = (level: number) => { flareMaterial.uniforms.uFlare.value = level; flareMesh.visible = level > 0.002; if (effects) effects.adapt.frozen = level > 0.02; };

    const effects: Finish | null = post ? finish(renderer, scene, camera, quality) : null;
    mark("scene");

    // ---------------------------------------------------------------- sizes
    let host: HTMLElement | null = null;
    let size = { width: 1, height: 1 };
    let pixelRatio = scaledPixelRatio(window.devicePixelRatio, options.renderScale);
    let dynamicScale = 1;
    const applySize = () => {
      const ratio = pixelRatio * dynamicScale;
      renderer.setPixelRatio(ratio);
      renderer.setSize(size.width, size.height, false);
      effects?.setSize(size.width, size.height, ratio);
    };
    const resize = () => {
      if (!host) return;
      const rect = host.getBoundingClientRect();
      size = { width: Math.max(1, Math.round(rect.width)), height: Math.max(1, Math.round(rect.height)) };
      camera.aspect = size.width / size.height;
      // Keep the front's width in view in a narrow window.
      camera.fov = Math.max(46, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(27)) / camera.aspect)));
      camera.updateProjectionMatrix();
      applySize();
    };

    // ---------------------------------------------------------------- the room's mood: outside under the night, inside by candle
    const fogOutside = new THREE.Color(0x0a0c12), fogInside = new THREE.Color(0x0e0906);
    const skyOutside = new THREE.Color(0x07090e), skyInside = new THREE.Color(0x050302);
    function mood(inside: number, exposure: number) {
      renderer.toneMappingExposure = exposure;
      (scene.fog as THREE.FogExp2).color.copy(fogOutside).lerp(fogInside, inside);
      (scene.background as THREE.Color).copy(skyOutside).lerp(skyInside, inside);
      // A cool sky over the front; inside, a cool bounce from the vault so the cloths and the gilt keep their colour.
      fill.intensity = 0.26 + 0.16 * inside;
      fill.color.setRGB(0.5 - 0.02 * inside, 0.56 - 0.03 * inside, 0.74 - 0.12 * inside);
      fill.groundColor.setRGB(0.2 + 0.08 * inside, 0.15 + 0.05 * inside, 0.11 + 0.02 * inside);
      moon.intensity = 2.5 * (1 - inside);
      // The eye adapts inside; outside, the night is left dark.
      if (effects) effects.adapt.strength = inside;
    }

    // ---------------------------------------------------------------- the entrance's journey (hall-journey.ts)
    let run: HallRun | null = null;
    let journey: Journey | null = null;
    const journeys = new Map<string, Journey>();
    const journeyFor = (next: HallRun): Journey => {
      const key = `${next.style}:${next.shelf}`;
      let found = journeys.get(key);
      if (!found) { found = planJourney(next.style, next.shelf); journeys.set(key, found); }
      return found;
    };
    const sectionPose = (shelf: EncyclopediaShelf): WalkPose => arrivalPose(shelf);
    const aimSection = (shelf: EncyclopediaShelf) => { const { bay: k, side } = SECTIONS[shelf]; lighting.aim({ x: 0, z: bayCentre(k), side }); };
    const sight = newView();

    const view = { look: new THREE.Vector3(), q: new THREE.Quaternion(), m: new THREE.Matrix4(), up: new THREE.Vector3(0, 1, 0), position: new THREE.Vector3(), projected: new THREE.Vector3() };
    const poseQuaternion = (pose: WalkPose, out: THREE.Quaternion) => out.setFromEuler(tmp.euler.set(pose.pitch, pose.yaw, 0, "YXZ"));
    let lastNow = 0, mean = 16.7, frames = 0, lastSwing = -1, last = 16.7, steady = 0;
    const pace = (heldFrame: boolean) => {
      const now = performance.now();
      if (lastNow) { last = now - lastNow; mean = mean * 0.85 + last * 0.15; frames++; }
      lastNow = now;
      // Dynamic resolution: a slow GPU draws fewer pixels rather than slowing the visit; a held frame is full. One very
      // slow frame drops it at once; a run of slow ones steps it down; a run of quick ones lets it back up, a step every
      // ten frames (each step resizes the finish's buffers). The steps are proportional and always taken: at the floor
      // a 5% step was smaller than the change the resize waited for, so one stall left the hall at a third of its
      // resolution for the rest of the visit.
      steady = mean < 22 ? steady + 1 : 0;
      const wanted = heldFrame ? 1
        : last > 150 ? Math.max(0.35, dynamicScale * 0.6)
        : frames > 3 && mean > 42 ? Math.max(0.35, dynamicScale * 0.8)
        : steady >= 10 && dynamicScale < 1 ? Math.min(1, dynamicScale * 1.15) : dynamicScale;
      if (wanted !== dynamicScale) { dynamicScale = wanted; steady = 0; applySize(); }
    };
    const debug = () => (globalThis as { __hallDebug?: boolean }).__hallDebug;
    // Every pass's draw calls and triangles, counted together for a frame.
    renderer.info.autoReset = false;
    const lastStats = { calls: 0, triangles: 0 };
    const draw = (time: number, held = false) => {
      const start = performance.now();
      renderer.info.reset();
      if (effects) effects.render(time, held); else renderer.render(scene, camera);
      // The book being read, after the finish: its pages in the reader's own paper and ink, with no tone mapping,
      // adaptation or grade between them and the screen (READ_LAYER; the hall's own pass leaves them out).
      if (readingId && hands.holding === readingId) {
        // (No background: three clears to a colour background even without autoClear, which would wipe the hall.)
        const tone = renderer.toneMapping, clear = renderer.autoClear, mask = camera.layers.mask, background = scene.background;
        scene.background = null;
        renderer.setRenderTarget(null);
        renderer.autoClear = false;
        renderer.toneMapping = THREE.NoToneMapping;
        renderer.clearDepth();
        camera.layers.set(READ_LAYER);
        renderer.render(scene, camera);
        camera.layers.mask = mask;
        scene.background = background;
        renderer.autoClear = clear;
        renderer.toneMapping = tone;
      }
      lastStats.calls = renderer.info.render.calls;
      lastStats.triangles = renderer.info.render.triangles;
      if (debug()) {
        const adapted = effects?.adapt.read(renderer) ?? null;
        (globalThis as { __hallExposure?: unknown }).__hallExposure = adapted;
        console.info(`hall frame ${(performance.now() - start).toFixed(0)}ms cpu, calls ${renderer.info.render.calls}, tris ${renderer.info.render.triangles}${adapted ? `, level ${adapted.level.toFixed(2)}, ev ${adapted.ev.toFixed(2)}` : ""}`);
      }
    };
    const air = (time: number, dustLevel: number, open: number, inside: number) => {
      // The rose window's shaft: there from outside through the doorway, fuller once inside.
      roseBeam.material.uniforms.uIntensity.value = 0.08 * (0.55 + 0.45 * inside);
      roseBeam.material.uniforms.uTime.value = time;
      dust.material.uniforms.uTime.value = time;
      dust.material.uniforms.uIntensity.value = dustLevel;
      dust.material.uniforms.uOpen.value = open;
      dust.material.uniforms.uSize.value = 26 * pixelRatio * dynamicScale * (size.height / 900);
    };

    function entranceFrame(frame: HallFrame): HallReport {
      if (!run) return { travel: 0, speed: 0, lit: 0, swing: 0, lintel: null };
      pace(frame.held);
      const time = frame.elapsed / 1000;
      const { pose } = frame;
      const entering = run.mode === "enter" && !!journey;
      const openPhase = frame.phase === "open" ? frame.progress : frame.phase === "doors" ? 0 : 1;
      // The doors: after the latch's hold the left leaf gathers way (smootherstep), the right 40 ms behind it; both
      // run a little past and settle back on their stops.
      const settle = (p: number) => { const s = seg(p, 0.72, 1); return Math.sin(Math.PI * s) * (1 - s) * 0.035; };
      const start = entering ? swingStart(run.style, journey!.run) : 0, lag = entering ? 40 / Math.max(1, journey!.timing.open) : 0;
      const swingL = entering && frame.phase === "open" ? doorSwing(seg(openPhase, start, 1)) + settle(openPhase) : pose.swing;
      const swingR = entering && frame.phase === "open" ? doorSwing(seg(openPhase, start + lag, 1)) + settle(seg(openPhase, 0.04, 1)) : pose.swing;
      leaves[0].rotation.y = swingL * MAX_OPEN;
      leaves[1].rotation.y = -swingR * MAX_OPEN;
      const opening = clamp01((1 - Math.cos(Math.min(1, Math.max(swingL, swingR)) * MAX_OPEN)) * 1.05);

      let speed = 0, flare = 0, inside = 0, turned = 0;
      if (entering) {
        journey!.view(frame.elapsed, opening, sight);
        view.position.copy(sight.position);
        view.q.copy(sight.quaternion);
        speed = sight.speed; flare = sight.flare; inside = sight.inside; turned = sight.turn;
      } else {
        view.position.set(0, 1.62, 10.2 + smooth(frame.progress) * 0.6);
        view.look.set(0, 3.9, -2);
        view.m.lookAt(view.position, view.look, view.up);
        view.q.setFromRotationMatrix(view.m);
      }
      const sway = options.reducedMotion ? 0 : (1 - turned) * (entering ? 1 : 0.5);
      tmp.euler.set(Math.sin(time * 1.3) * 0.0022 * sway + Math.sin(time * 2.9) * 0.0009 * sway, Math.sin(time * 0.9 + 1) * 0.0026 * sway, Math.sin(time * 1.1 + 2) * 0.0016 * sway, "YXZ");
      camera.quaternion.copy(view.q).multiply(new THREE.Quaternion().setFromEuler(tmp.euler));
      camera.position.copy(view.position);
      camera.position.y += Math.sin(time * 2.2) * 0.006 * sway;
      camera.updateMatrixWorld();

      // The light from the doors pours out while the view is outside, and is left behind as it goes in.
      const behind = entering && frame.phase !== "doors" && frame.phase !== "open" ? 1 - insideAt(view.position.z) : 1;
      const spillLevel = entering ? Math.min(frame.phase === "doors" || frame.phase === "open" ? pose.spill : 1, behind) : pose.spill;
      const dustLevel = entering && frame.phase !== "doors" && frame.phase !== "open" ? Math.max(pose.dust, behind) : pose.dust;
      mood(entering ? inside : 0, entering ? 1.02 + 0.2 * inside - 0.05 * spillLevel * (1 - inside) : 1.02);
      const lamps = Math.max(1, pose.lamps);
      lighting.light(time, (k) => smooth(clamp01((pose.glow / lamps) * (HALL.bays + 1) - k)), pose.lanterns * (1 - inside * 0.6));
      // The key light: on the doors while the view is outside, then on the section asked for.
      const out = entering ? 1 - inside : 1;
      if (out > 0.4) { lighting.aim("doors"); key.intensity = 150 * Math.max(0.35, pose.lanterns) * out; }
      else { aimSection(run.shelf); key.intensity = entering ? 110 * smooth(seg(pose.glow / lamps, 0.4, 1)) : 0; }
      lighting.accent(entering ? inside : 0, pose.lanterns);
      spill.intensity = 700 * spillLevel * (0.3 + 0.7 * opening);
      seamMaterial.opacity = pose.seam;
      seam.visible = pose.seam > 0.01;
      doorBeam.material.uniforms.uIntensity.value = 0.07 * spillLevel;
      doorBeam.material.uniforms.uOpen.value = opening;
      doorBeam.material.uniforms.uTime.value = time;
      doorBeam.mesh.visible = spillLevel > 0.01;
      air(time, 0.35 + dustLevel * 0.9, opening, inside);
      setFlare(flare);
      if (Math.abs(lastSwing - (swingL + swingR)) > 1e-4) { renderer.shadowMap.needsUpdate = true; lastSwing = swingL + swingR; }
      draw(time, frame.held);

      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, hidden = false;
      for (const [x, y] of [[-3.15, 6.8], [3.15, 6.8], [3.15, 7.4], [-3.15, 7.4]]) {
        view.projected.set(x, y, 0.262).project(camera);
        if (view.projected.z > 1) hidden = true;
        const sx = (view.projected.x * 0.5 + 0.5) * size.width, sy = (0.5 - view.projected.y * 0.5) * size.height;
        minX = Math.min(minX, sx); maxX = Math.max(maxX, sx); minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
      }
      return { travel: entering ? sight.travel : 0, speed, lit: Math.min(lamps, Math.floor(pose.glow + 1e-6)), swing: (swingL + swingR) / 2, lintel: hidden ? null : [minX, minY, maxX - minX, maxY - minY] };
    }

    // ---------------------------------------------------------------- the walk
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let standing: WalkPose = { x: 0, z: -3, yaw: 0, pitch: 0, y: 0 };
    const hands = createHands({
      camera, size: () => size, articles, books: assets.section.books, ids: articleIds, held: heldBook, ladder, plan: assets.plan, reducedMotion: options.reducedMotion,
      look: (book, index) => {
        const item = catalogue.summary(book.id!)!;
        const scale = new THREE.Vector3();
        book.matrix.decompose(new THREE.Vector3(), new THREE.Quaternion(), scale);
        return { id: book.id!, title: item?.title ?? "", shelf: item?.shelf ?? "shared", cloth: book.cloth, ink: item ? bookLook(item).ink : "#f3e9d2", slot: book.slot, size: scale, page: (hashOf(book.id!) + index) % 4 };
      },
    });

    function walkFrame(frame: WalkFrame) {
      pace(false);
      const { pose } = frame;
      standing = pose;
      leaves[0].rotation.y = MAX_OPEN;
      leaves[1].rotation.y = -MAX_OPEN;
      camera.position.set(pose.x, FLOOR + EYE + (pose.y ?? 0) + frame.bob, pose.z);
      poseQuaternion(pose, camera.quaternion);
      camera.updateMatrixWorld();
      mood(1, 1.24);
      lighting.light(frame.time, () => 1, 0.4);
      spill.intensity = 0;
      seam.visible = false;
      doorBeam.mesh.visible = false;
      key.intensity = 85;
      air(frame.time, 0.35, 0, 1);
      lighting.accent(1, 0.4);
      setFlare(0);
      hands.hover(frame.hover ? articleIds.indexOf(frame.hover) : -1);
      hands.update(performance.now());
      draw(frame.time);
    }

    // ---------------------------------------------------------------- warm up: programs, textures, shadows
    renderer.setSize(64, 36, false);
    effects?.setSize(64, 36, 1);
    camera.aspect = 16 / 9;
    camera.updateProjectionMatrix();
    camera.position.set(0, 2.1, -6);
    camera.updateMatrixWorld();
    for (const t of textures) renderer.initTexture(t);
    mark("upload");
    run = { mode: "enter", style: "full", shelf: "aethelgard" };
    journey = journeyFor(run);
    if (assets.section.books.length) {
      const first = assets.section.books[0];
      heldBook.dress({ id: first.id!, title: "", shelf: "shared", cloth: first.cloth, ink: "#f3e9d2", slot: first.slot, size: new THREE.Vector3(0.2, 0.3, 0.04), page: 0 });
      heldBook.pose(0.5, [0.5, 0, 0, 0]);
      heldBook.group.position.set(0, 2.1, -6.6);
      heldBook.group.visible = true;
    }
    marks.warm(true);
    // Every program is built before the hall is offered, the way the arenas build theirs (web/src/scene/programWarm.ts):
    // on the driver's own threads where it has KHR_parallel_shader_compile, so the menu keeps drawing, and then
    // finished here, because three only asks the driver whether a program linked on the first frame that draws with it,
    // and that question waits for the whole compile on the main thread (on ANGLE a lit material under these lights
    // takes seconds). Both of the hall's draws go into a render target, the reflections' cube and the finish's buffers,
    // so the programs are built for one (three keys any render target the same: no tone mapping, the working colour
    // space), with shadows as each draws them. Built for the canvas, none of them was the one drawn, and the capture
    // and the first frame built them all again, one after another, freezing the page for half a minute or more.
    const scratch = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    disposables.push(scratch);
    const prebuild = async (shadows: boolean, intoTarget: boolean) => {
      const target = renderer.getRenderTarget(), shadowsWere = renderer.shadowMap.enabled;
      renderer.setRenderTarget(intoTarget ? scratch : null);
      renderer.shadowMap.enabled = shadows;
      let built: Promise<unknown> = Promise.resolve();
      try { built = renderer.compileAsync(scene, camera); } catch { /* built as each is first drawn */ } finally {
        renderer.setRenderTarget(target);
        renderer.shadowMap.enabled = shadowsWere;
      }
      await built.catch(() => undefined);
      const materials = new Set<THREE.Material>();
      scene.traverseVisible((object) => {
        const material = (object as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(material)) for (const entry of material) materials.add(entry); else if (material) materials.add(material);
      });
      for (const material of materials) (renderer.properties.get(material) as { programs?: Map<string, { getUniforms(): unknown }> }).programs?.forEach((program) => program.getUniforms());
      await yieldToBrowser();
    };
    const shadowsOn = renderer.shadowMap.enabled;
    // The room's own reflections: the hall captured once from the reading bay, every candle lit, and prefiltered,
    // for the bronze, the varnish and the polished stone to mirror (no shadows in the capture).
    {
      lighting.light(0, () => 1, 1);
      mood(1, 1.2);
      const generator = new THREE.PMREMGenerator(renderer);
      const shadows = renderer.shadowMap.enabled;
      dust.points.visible = doorBeam.mesh.visible = roseBeam.mesh.visible = heldBook.group.visible = false;
      const compileStart = performance.now();
      await prebuild(false, true);
      if (debug()) console.info(`hall capture programs in ${(performance.now() - compileStart).toFixed(0)}ms, programs ${renderer.info.programs?.length}`);
      if (options.cancelled()) throw new Error("cancelled");
      renderer.shadowMap.enabled = false;
      try {
        scene.updateMatrixWorld(true);
        const room = generator.fromScene(scene, 0, 0.1, 70, { size: quality === "low" ? 128 : 256, position: new THREE.Vector3(0, FLOOR + 2.2, bayCentre(2)) });
        disposables.push(room);
        const swap = (material: THREE.Material | undefined) => {
          const standard = material as THREE.MeshStandardMaterial | undefined;
          if (standard && "envMap" in standard && standard.envMap === environment.texture) { standard.envMap = room.texture; standard.needsUpdate = true; }
        };
        scene.traverse((object) => swap((object as THREE.Mesh).material as THREE.Material | undefined));
        for (const material of [books, ...extra, ...heldBook.materials]) swap(material);
      } finally {
        renderer.shadowMap.enabled = shadows;
        dust.points.visible = roseBeam.mesh.visible = true;
        generator.dispose();
      }
      mark("room reflections");
    }
    // Then everything the visit draws, as the finish draws it (into its buffers; straight to the canvas without one),
    // with the reflections in place: they are part of each program's key. The flare is built with the rest (at nothing),
    // so a later opening's cut never waits on a program; the held book and the door's beam too.
    {
      spill.intensity = 1;
      key.intensity = 1;
      lighting.aim("doors");
      setFlare(0);
      flareMesh.visible = heldBook.group.visible = doorBeam.mesh.visible = true;
      const compileStart = performance.now();
      try { await prebuild(shadowsOn, !!effects); } finally { flareMesh.visible = heldBook.group.visible = doorBeam.mesh.visible = false; }
      if (debug()) console.info(`hall compiled in ${(performance.now() - compileStart).toFixed(0)}ms, programs ${renderer.info.programs?.length}`);
      if (options.cancelled()) throw new Error("cancelled");
      mark("programs");
    }
    renderer.shadowMap.needsUpdate = true;
    draw(0);
    mark("first frame");
    marks.warm(false);
    run = null;
    journey = null;

    const release = () => {
      if (ended) return;
      ended = true;
      effects?.dispose();
      for (const t of textures) t.dispose();
      for (const m of extra) m.dispose();
      for (const d of disposables) d.dispose();
      scene.traverse((object) => {
        if ((object as THREE.Sprite).isSprite) return;
        const mesh = object as THREE.Mesh;
        if (mesh.isMesh || (object as THREE.Points).isPoints) mesh.geometry?.dispose();
        if ((object as THREE.InstancedMesh).isInstancedMesh) (object as THREE.InstancedMesh).dispose();
      });
      for (const material of [doorBeam.material, roseBeam.material, dust.material]) material.dispose();
      canvas.removeEventListener("webglcontextlost", onLost);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      host = null;
    };

    // Defined, not assigned, so the getters stay live.
    Object.defineProperties(hall, Object.getOwnPropertyDescriptors({
      attach(next: HTMLElement) {
        host = next;
        if (canvas.parentElement !== next) next.appendChild(canvas);
        pixelRatio = scaledPixelRatio(window.devicePixelRatio, options.renderScale);
        resize();
      },
      resize,
      plan: (next: HallRun) => (next.mode === "enter" ? journeyFor(next).run : undefined),
      begin(nextRun: HallRun) {
        run = nextRun;
        journey = nextRun.mode === "enter" ? journeyFor(nextRun) : null;
        frames = 0; lastNow = 0; mean = 16.7; dynamicScale = 1; steady = 0; lastSwing = -1;
        effects?.adapt.reset();
        applySize();
      },
      frame(frame: HallFrame) {
        if (failed || ended) return { travel: 0, speed: 0, lit: 0, swing: 0, lintel: null };
        return entranceFrame(frame);
      },
      sectionPose: (shelf: EncyclopediaShelf) => { aimSection(shelf); return sectionPose(shelf); },
      walk(frame: WalkFrame) { if (!failed && !ended) walkFrame(frame); },
      pick(x: number, y: number): HallPick {
        ndc.set(x, y);
        return pickAt(raycaster, camera, ndc, { articles, volumes, ids: articleIds, heldIndex: hands.heldIndex, ladder, level: standing.y ?? 0 });
      },
      step: (from: { x: number; z: number; y?: number }, to: { x: number; z: number }) => stepOn(assets.plan, from, to),
      setLibrary(library: EncyclopediaLibrary) { marks.set(library); },
      take: (id: string, text?: HeldBookText) => hands.take(id, text),
      putBack: () => { readingId = null; hands.putBack(); },
      get holding() { return hands.holding; },
      read(title: string, passages: readonly ReadingPassage[]) {
        if (!hands.holding || !passages.length) return false;
        // The page as tall as about four fifths of the view, set at the screen's own pixels (the pixel ratio and render
        // scale), so a pixel of the page is a pixel of the screen and the type is as sharp as the reader's own book.
        const height = Math.round(Math.max(520, Math.min(1000, size.height * 0.8)));
        heldBook.read(typesetBook(title, passages, Math.round(height / BOOK_ASPECT), height, Math.max(1, Math.min(2, pixelRatio))));
        hands.near(true);
        readingId = hands.holding;
        return true;
      },
      turnPage: (step: 1 | -1) => (readingId && hands.holding === readingId ? heldBook.turn(step, performance.now(), options.reducedMotion) : false),
      dragPage: (step: 1 | -1, progress: number) => (readingId && hands.holding === readingId ? heldBook.drag(step, progress) : false),
      releasePage(complete: boolean) { if (readingId && hands.holding === readingId) heldBook.release(complete, performance.now()); },
      get reading() {
        return readingId && hands.holding === readingId ? { spread: heldBook.spreadIndex, spreads: heldBook.spreads, share: heldBook.share } : null;
      },
      useLadder: () => hands.useLadder(),
      get ladder() { return ladder.position.z; },
      screenOf(id: string) {
        const spine = assets.section.spines.get(id);
        if (!spine) return null;
        const p = spine.clone();
        const distance = p.distanceTo(camera.position);
        p.project(camera);
        if (p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) return null;
        return { x: (p.x * 0.5 + 0.5) * size.width, y: (0.5 - p.y * 0.5) * size.height, distance };
      },
      end: release,
      get inscription() { return assets.inscription.text; },
      quality,
      get frameTime() { return mean; },
      stats() { return { ...lastStats }; },
      onFailure: null as (() => void) | null,
      // ---- wayfinding hooks for the walk (LibraryWalk.tsx): skip a take, stand before a book, mark it, row aim assist
      skipTake: () => hands.skip(),
      bookPose(id: string) {
        const spine = assets.section.spines.get(id), item = catalogue.summary(id);
        if (!spine || !item) return null;
        aimSection(item.shelf);
        return poseFor(spine, sectionPose(item.shelf), FLOOR + EYE);
      },
      highlight(id: string | null, pulse = true) { hands.find(id ? articleIds.indexOf(id) : -1, pulse); },
      rowPitch(pose: WalkPose) {
        tmp.position.set(pose.x, FLOOR + EYE + (pose.y ?? 0), pose.z);
        return rowPitch(tmp.position, pose.yaw, pose.pitch, assets.section.spines.values());
      },
      // ---- end of the wayfinding hooks
    } satisfies LibraryHall));
    return hall;
  } catch (error) {
    canvas.removeEventListener("webglcontextlost", onLost);
    for (const d of disposables) d.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    throw error;
  }
}
