// The Chronicles Library in a headset: the entrance (the doors in front of the visitor, opening on the lamplit
// room) and the reading room the visitor then stands in, its six sections around them, books taken down to
// read. Driven by the shared clock (shared/chronicles/encyclopedia/entrance.ts) through plan.ts and room.ts.
//
// Comfort: the visitor is never moved. The library is placed from the recentred head pose and only ever changes
// place while the view is fully faded (the arrive fade, a section turn from the desk dial, leaving). The doors
// only turn about their hinges, away from the visitor; the dust drifts across, never toward them. Nothing here
// reads or writes the XR rig. Hands-first: the cases stand 2.5 m away, beyond any fingertip, so a book on a shelf is
// taken by a hand ray and a pinch (the book pointed at slides out and holds the ray, and the pinch takes the book
// pointed at just before it: targeting.ts); "Bring this shelf to the desk" sets a page of the faced section's books
// in a tray on the desk, within a fingertip's reach, to take by touch or ray. The desk's controls (sections, List,
// the tray, Return to the Atlas, Exit VR) are within reach and take a fingertip or a ray.
import {
  AssetManager, BackSide, CanvasTexture, Color, LinearSRGBColorSpace, Matrix4, Mesh, MeshBasicMaterial, PokeInteractable, Quaternion,
  Ray, RayInteractable, SphereGeometry, SRGBColorSpace, Vector3,
} from '@iwsdk/core';
import type { Entity, InstancedBufferAttribute, Object3D, Raycaster, Sphere, Texture, World } from '@iwsdk/core';
import type { EntranceStyle } from '../../../../shared/chronicles/encyclopedia/entrance';
import type { EncyclopediaArticle, EncyclopediaShelf, EncyclopediaSummary } from '../../../../shared/chronicles/encyclopedia/types';
import { readingPassages } from '../../../../shared/chronicles/encyclopedia/passages';
import { typesetBook } from '../../../../shared/chronicles/encyclopedia/book-pages';
import { categoryTitle, ENCYCLOPEDIA_COPY } from '../../../../shared/chronicles/encyclopedia/interface';
import { createReadingBook, type ReadingBook } from './reading-book.js';
import { CHRONICLE_LABELS } from '../../../../shared/chronicles/content';
import { texturePath } from '../../../../shared/chronicles/archive/materials';
import {
  createLibraryFrame, libraryCues, libraryFrame, roomOffset, skipTo, visitorFrame, floorUnder,
  type LibraryCueName, type LibraryFrame, type LibraryMode, type LibraryPose,
} from './plan.js';
import {
  DESK_BOOK, DESK_CONTROLS, SECTION_SIDES, clothLinear, deskPose, facedSection, heldReadingPlace, layoutBooks, readingPlace, returningBook,
  slotPlacement, takenBook, type BookFrame, type BookSlot, type DeskControl,
} from './room.js';
import {
  HOVER, HoverHistory, TRAY, hardToPoint, markGlow, pickShelf, pointBoxDistance2, rayBox, trayCaption, trayHitBox, trayPageOf, trayPages,
  type Box, type ShelfPick, type TrayPage,
} from './targeting.js';
import { deskTopFrame, type Flame } from './furniture.js';
import { PORTAL_LIGHT } from './portal-light.js';
import { CANDLE_STRENGTH, candleFlicker, clusterCandles, type CandleClusters, type CandlePoint } from './candles.js';
import {
  DEFAULT_LABELS, TRAY_ATLAS, canvasTexture, createCanvas, createUniforms, drawBookLabel, drawSpines, drawTextAtlas, drawTrayCaption, loadSerif,
  oakTexture, roseTexture, rugTexture, NIGHT, type ControlLabels, type LibraryUniforms,
} from './materials.js';
import { buildLibraryObjects, whiteTexture, writeSlot, fillBooks, setCloth, trayMatrix, type LibraryObjects, type SurfaceTextures } from './library-scene.js';
import { SHELF_TITLES } from '../../../../shared/chronicles/encyclopedia/interface';
import type { Surface } from './architecture.js';

export type LibraryCue = LibraryCueName | 'take-book' | 'book-open' | 'book-return' | 'book-hover' | 'page-turn';
export type LibraryQuality = 'low' | 'medium' | 'high';

export interface ImmersiveLibraryOptions {
  /** The camera: the head-locked comfort fade hangs from it, and the faced section is read from it. */
  view: Object3D;
  quality?: LibraryQuality;
  /** The visible articles (the catalogue for the visitor's story: Year 12 books only after the Prologue). */
  items?: readonly EncyclopediaSummary[];
  /** The "Working proposal" (or placeholder) marker for an article, or null (status.ts `getCanonMarker`). */
  markerOf?(item: EncyclopediaSummary): string | null;
  labels?: Partial<ControlLabels>;
  /** A sound cue at a place in the world (the doors' creak at the doors, the arrival at the asked-for section...). */
  onCue?(name: LibraryCue, position: Vector3): void;
  /** The taken book is open: hand over to the reader at this article (only without `loadArticle`). */
  onTakeBook?(item: EncyclopediaSummary): void;
  /** The article behind a book: given, a taken book is read where it is held, its leaves turned (reading-book.ts),
   * as the desktop hall's book is; without it the reader takes over as before. */
  loadArticle?(id: string): Promise<EncyclopediaArticle | null | undefined>;
  /** How far through the article the book being read has come (0 to 1), as its leaves turn. */
  onProgress?(id: string, share: number): void;
  /** List: open the reader's own shelf view of a section. */
  onList?(shelf: EncyclopediaShelf): void;
  onReturnToAtlas?(): void;
  onExitVR?(): void;
  /** A press skipped the entrance (the lead may also skip a projected reader's own entrance). */
  onSkip?(): void;
  /** Any pinch or press during the entrance skips it (XR select and squeeze, and the canvas in the browser). Default true. */
  skipOnPress?: boolean;
  /** Resolves a public path (defaults to Vite's BASE_URL). */
  publicUrl?(path: string): string;
  /** Loads a texture by URL (defaults to IWSDK's AssetManager). */
  loadTexture?(url: string): Promise<Texture>;
  /** Interaction components to add to pressable entities (defaults to RayInteractable and PokeInteractable). */
  interactive?(entity: Entity): void;
  /** Seconds, for the hover history a pinch latches from (defaults to performance.now()). */
  now?(): number;
}

export interface LibraryState extends LibraryFrame {
  /** An entrance or exit is playing. */
  mode: LibraryMode | null;
  /** The visitor stands in the room and can take books (no entrance, turn or exit playing). */
  browsing: boolean;
  /** The section the visitor faces, or null for the doors and the window. */
  faced: EncyclopediaShelf | null;
  /** The section in front of the visitor's recentred forward direction. */
  facing: EncyclopediaShelf;
  /** The book pointed at, the book taken down and where it is. */
  hovered: string | null;
  taken: string | null;
  book: BookFrame['phase'];
  /** The section whose books stand in the tray on the desk (null: no tray), the page shown and the pages. */
  tray: EncyclopediaShelf | null;
  trayPage: number;
  trayPages: number;
  /** The target the last pinch latched (a book's id), and what was under the ray when it began. */
  latched: string | null;
  pinchedOver: string | null;
  /** The book shown from the reader ("Show on the shelf"), until a book is taken or the visitor leaves. */
  marked: string | null;
}

export interface ImmersiveLibrary {
  readonly state: Readonly<LibraryState>;
  readonly ready: boolean;
  /** Builds the room and loads its textures; resolves when `enter` can play. Call when Chronicles opens. */
  prepare(): Promise<void>;
  /** Places the library from the recentred head pose; call before `enter`, and again after a recentre. */
  place(pose: LibraryPose): void;
  setItems(items: readonly EncyclopediaSummary[]): void;
  /** Plays the entrance in `style` onto the room with `shelf`'s section ahead. False when not ready (use the flat doors). */
  enter(style: EntranceStyle, shelf: EncyclopediaShelf): boolean;
  /** Goes straight in: true when an entrance was playing. */
  skip(): boolean;
  /** Leaves: the view fades, the room is taken away at black, the menu returns. */
  exit(): void;
  /** The reader has closed: the taken book goes back to its shelf. */
  returnBook(): void;
  /** Turns the room under a short fade so a section stands ahead (the desk dial does this too). */
  face(shelf: EncyclopediaShelf): void;
  /**
   * "Show on the shelf": turns the room under the fade so the book's section stands ahead, slides the book out of its
   * row, lit and labelled; a book hard to point at (targeting.ts `hardToPoint`) also comes to the desk in the tray, on
   * the page that holds it. During the entrance it waits for the arrival. False when the room cannot (not built, not
   * shown or leaving, or no such book on its shelves).
   */
  show(articleId: string): boolean;
  /** The reader was asked for again: the shown book goes back into its row, unlit, and its label goes (it would
   * otherwise stand over the reader's screen). */
  endShow(): void;
  /** Allocation-free per-frame work. `motion` false holds every flame and drift still. */
  update(delta: number, motion?: boolean): void;
  /** What the room draws: meshes (draw calls), triangles and instanced books. Not for per-frame use. */
  stats(): { drawCalls: number; triangles: number; books: number; articles: number };
  dispose(): void;
}

const publicUrlDefault = (path: string): string => `${import.meta.env?.BASE_URL ?? '/'}${path.replace(/^\/+/, '')}`;
const QUEST_SIZE = (quality: LibraryQuality) => (quality === 'low' ? 256 : 512);
/** The surfaces' textures in order of preference: the library's own (Poly Haven CC0 wood, sandstone and
 * flagstone, and the creator's rose window glass, prepared by the desktop library under assets/chronicles/library
 * and mirrored to Quest by the asset sync), then the archive's baked Quest textures, then canvases. */
function textureCandidates(quality: LibraryQuality): Record<Surface, { path: string; tile: number }[]> {
  const size = QUEST_SIZE(quality), archive = (id: string) => texturePath(id, size).replace(/^\//, '');
  return {
    stone: [{ path: 'assets/chronicles/library/sandstone-albedo-512.webp', tile: 2.0 }, { path: archive('limestone-quest'), tile: 2.4 }],
    dressed: [{ path: archive('limestone-dressed-quest'), tile: 1.2 }],
    carved: [{ path: archive('limestone-carved-quest'), tile: 1.2 }],
    basalt: [{ path: archive('basalt-quest'), tile: 1.6 }],
    floor: [{ path: 'assets/chronicles/library/flagstone-albedo-512.webp', tile: 2.5 }, { path: archive('floor-stone-quest'), tile: 3.2 }],
    bronze: [{ path: archive('bronze-quest'), tile: 0.8 }],
    oak: [{ path: 'assets/chronicles/library/wood-albedo-512.webp', tile: 1.0 }],
    rose: [{ path: 'assets/chronicles/library/rose-glass-1024.webp', tile: 1 }],
    emissive: [], rug: [], text: [],
  };
}

export function createImmersiveLibraryEntrance(world: World, options: ImmersiveLibraryOptions): ImmersiveLibrary {
  return new QuestLibrary(world, options);
}
export const createImmersiveLibrary = createImmersiveLibraryEntrance;

const FADE_TURN = { out: 0.12, in: 0.16 } as const;

class QuestLibrary implements ImmersiveLibrary {
  readonly state: LibraryState = {
    ...createLibraryFrame(), mode: null, browsing: false, faced: null, facing: 'shared', hovered: null, taken: null, book: 'shelved',
    tray: null, trayPage: 0, trayPages: 0, latched: null, pinchedOver: null, marked: null,
  };
  private objects: LibraryObjects | null = null;
  private preparing: Promise<void> | null = null;
  private readonly uniforms: LibraryUniforms = createUniforms();
  private clusters: CandleClusters | null = null;
  private deskSlot = -1;
  private readonly frame: LibraryFrame = createLibraryFrame();
  private pose: LibraryPose | null = null;
  private items: readonly EncyclopediaSummary[];
  private run: { mode: LibraryMode; style: EntranceStyle; elapsed: number; cue: number } | null = null;
  private facingSide = SECTION_SIDES.shared;
  private turn: { t: number; side: number; applied: boolean } | null = null;
  private time = 0;
  private motion = true;
  private entities: Entity[] = [];
  private root: Entity | null = null;
  private readonly fade: Mesh;
  private readonly fadeMaterial: MeshBasicMaterial;
  private readonly textCanvas = createCanvas(1024, 1024);
  private readonly spineCanvas = createCanvas(1024, 1024);
  private readonly labelCanvas = createCanvas(768, 224);
  private textTexture: CanvasTexture | null = null;
  private spineTexture: CanvasTexture | null = null;
  private labelTexture: CanvasTexture | null = null;
  private ownedTextures: Texture[] = [];
  private readonly trayCanvas = createCanvas(TRAY_ATLAS.width, TRAY_ATLAS.height);
  private readonly captionCanvas = createCanvas(1024, 64);
  private trayTexture: CanvasTexture | null = null;
  private captionTexture: CanvasTexture | null = null;
  private spineSection: EncyclopediaShelf | null = null;
  private spineDue = 0;
  /** The target shown as pointed at: a shelved article's slot index, TRAY_TARGET + a tray cell, or -1. */
  private hovered = -1;
  /** Each pointer's hover history (a hand ray, a fingertip, the browser's pointer) and the target its pinch latched. */
  private readonly pointers = new Map<number, { history: HoverHistory; target: number; latched: number }>();
  private lastPointer = -1;
  /** How far each shelved article and tray book has slid out (0..1), and those still moving. */
  private readonly slides = new Float32Array(ARTICLE_CAPACITY);
  private readonly traySlides = new Float32Array(TRAY.maxBooks);
  private readonly sliding = new Int32Array(ARTICLE_CAPACITY + TRAY.maxBooks);
  private slidingCount = 0;
  /** The tray: its section, its books (article slot indices, shelf order), its pages, the page shown, how far risen. */
  private trayState: { section: EncyclopediaShelf; books: number[]; pages: TrayPage[]; page: number; rise: number } | null = null;
  /** Articles standing in the tray, so missing from their shelf. */
  private readonly inTray = new Uint8Array(ARTICLE_CAPACITY);
  private readonly pick: ShelfPick = { index: -1, t: 0, normal: [0, 0, 0] };
  private readonly ray = new Ray();
  private readonly box: Box = [0, 0, 0, 0, 0, 0];
  /** Each desk control's place on the desk top, in the top's own tilted frame (for the hover glow). */
  private deskPlaces: { x: number; y: number }[] = [];
  /** The book taken down: its article slot, where it came from (its shelf, or tray cell `cell`), its clock. */
  private taken: { index: number; slot: BookSlot; item: EncyclopediaSummary; t: number; back: boolean; handed: boolean; cell: number; held: boolean } | null = null;
  /** Reading the taken book where it is held: its pages (reading-book.ts), the article on its way, the book's growth
   * while read (1 on the shelf), and the share of the article last reported. */
  private readingBook: ReadingBook | null = null;
  private article: { id: string; text: Promise<EncyclopediaArticle | null | undefined> } | null = null;
  private readScale = 1;
  private readFlat = 0;
  private readShare = -1;
  /** The section last faced while looking at the shelves rather than down at the desk. */
  private shelfFaced: EncyclopediaShelf | null = null;
  /** The last shelved article pointed at (the tray opens on its page when it is in the faced section). */
  private lastShelfHover = -1;
  /** The book shown from the reader (an article slot, or -1), how long since, and one asked for during the entrance. */
  private marked = -1;
  private markTime = 0;
  private pendingShow: string | null = null;
  /** The target the label stands over (the hovered one, else the shown one), and whether it waits for the turn. */
  private labelTarget = -1;
  private skipCleanup: (() => void) | null = null;
  private disposed = false;
  private readonly temp = { v: new Vector3(), w: new Vector3(), q: new Quaternion(), r: new Quaternion(), m: new Matrix4(), n: new Matrix4(), p: new Vector3(), s: new Vector3(1, 1, 1), eye: new Vector3() };
  private readonly poses = { slot: new Matrix4(), read: new Matrix4(), desk: new Matrix4(), top: new Matrix4() };
  private readonly cuePosition = new Vector3();

  constructor(private readonly world: World, private readonly options: ImmersiveLibraryOptions) {
    this.items = options.items ?? [];
    this.fadeMaterial = new MeshBasicMaterial({ color: NIGHT, side: BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false });
    this.fade = new Mesh(new SphereGeometry(0.3, 16, 8), this.fadeMaterial);
    this.fade.name = 'Library_Fade'; this.fade.renderOrder = 1e6; this.fade.frustumCulled = false; this.fade.visible = false;
    this.fade.raycast = () => undefined;
    options.view.add(this.fade);
  }

  get ready(): boolean { return !!this.objects; }

  prepare(): Promise<void> {
    this.preparing ??= this.build();
    return this.preparing;
  }

  private url(path: string): string { return (this.options.publicUrl ?? publicUrlDefault)(path); }
  private get labels(): ControlLabels { return { ...DEFAULT_LABELS, ...this.options.labels }; }
  private now(): number { return this.options.now?.() ?? performance.now() / 1000; }

  private async loadFirst(candidates: { path: string; tile: number }[]): Promise<{ map: Texture; tile: number } | null> {
    const load = this.options.loadTexture ?? ((url: string) => AssetManager.loadTexture(url));
    for (const candidate of candidates) {
      try {
        const map = await load(this.url(candidate.path));
        map.colorSpace = SRGBColorSpace;
        map.wrapS = map.wrapT = 1000; // RepeatWrapping
        map.anisotropy = 4;
        map.needsUpdate = true;
        return { map, tile: candidate.tile };
      } catch { /* the next candidate */ }
    }
    return null;
  }

  private async build(): Promise<void> {
    const quality = this.options.quality ?? 'medium';
    await loadSerif(this.url('fonts/GeistSerif-Regular.ttf'));
    const candidates = textureCandidates(quality);
    const white = whiteTexture();
    this.ownedTextures.push(white);
    const loaded = await Promise.all((Object.keys(candidates) as Surface[]).map(async (surface) => [surface, await this.loadFirst(candidates[surface])] as const));
    drawTextAtlas(this.textCanvas, this.labels);
    this.textTexture = canvasTexture(this.textCanvas);
    this.spineTexture = canvasTexture(this.spineCanvas);
    this.labelTexture = canvasTexture(this.labelCanvas);
    this.trayTexture = canvasTexture(this.trayCanvas);
    this.captionTexture = canvasTexture(this.captionCanvas);
    const oak = oakTexture(), rug = rugTexture(), rose = roseTexture();
    this.ownedTextures.push(this.textTexture, this.spineTexture, this.labelTexture, this.trayTexture, this.captionTexture, oak, rug, rose);
    const textures = Object.fromEntries(loaded.map(([surface, result]) => [surface, result ?? { map: white, tile: 1 }])) as SurfaceTextures;
    if (!loaded.find(([s, r]) => s === 'oak' && r)) textures.oak = { map: oak, tile: 1.2, tint: new Color(1.15, 1.05, 0.95) };
    textures.bronze.tint = new Color(1.25, 1.1, 0.85);
    textures.stone.tint = new Color(0.78, 0.74, 0.7);
    textures.dressed.tint = new Color(0.9, 0.86, 0.8);
    textures.rug = { map: rug, tile: 1 };
    textures.text = { map: this.textTexture, tile: 1 };
    if (!loaded.find(([s, r]) => s === 'rose' && r)) textures.rose = { map: rose, tile: 1 };
    textures.emissive = { map: white, tile: 1 };
    if (this.disposed) return;
    const posture = this.pose?.posture ?? 'standing';
    const objects = buildLibraryObjects(this.uniforms, textures, this.spineTexture, posture, this.labelTexture, { spines: this.trayTexture, caption: this.captionTexture });
    this.objects = objects;
    if (this.options.loadArticle) this.readingBook = createReadingBook(ENCYCLOPEDIA_COPY.putBack);
    this.mount(objects);
    this.setItems(this.items);
    this.clusterCandles(objects);
    this.apply(this.frame);
    if (this.pose) this.place(this.pose);
    await this.warm(objects, Object.values(textures).map((surface) => surface.map));
  }

  /**
   * The room's programs built and its pictures uploaded while Chronicles is still the panels, as the desktop hall and
   * the arenas do theirs: on the driver's own threads where it has KHR_parallel_shader_compile, then finished, because
   * three only asks the driver whether a program linked on the first frame that draws with it, and that frame would
   * wait for every one of the room's shaders at once, the first time the doors open around the visitor. Without a
   * renderer (the tests' world) nothing is built ahead.
   */
  private async warm(objects: LibraryObjects, textures: readonly Texture[]): Promise<void> {
    const renderer = this.world.renderer as (World['renderer'] & { compileAsync?: unknown }) | undefined;
    const camera = this.world.camera, scene = this.world.scene;
    if (!renderer || typeof renderer.compileAsync !== 'function' || !camera || !scene) return;
    const shown = objects.visitor.visible;
    objects.visitor.visible = true;
    let built: Promise<unknown> = Promise.resolve();
    try { built = renderer.compileAsync(objects.visitor, camera, scene); } catch { /* built as each is first drawn */ } finally { objects.visitor.visible = shown; }
    for (const texture of new Set([...textures, ...this.ownedTextures])) { try { renderer.initTexture(texture); } catch { /* uploaded when first drawn */ } }
    await built.catch(() => undefined);
    if (this.disposed) return;
    const materials = new Set<{ uuid: string }>();
    objects.visitor.traverse((node) => {
      const material = (node as Mesh).material as Mesh['material'] | undefined;
      if (Array.isArray(material)) for (const entry of material) materials.add(entry); else if (material) materials.add(material);
    });
    for (const material of materials) (renderer.properties.get(material) as { programs?: Map<string, { getUniforms(): unknown }> }).programs?.forEach((program) => program.getUniforms());
  }

  /** Entities: the room under the visitor's frame, the articles, the tray's books and the desk controls pressable. */
  private mount(objects: LibraryObjects): void {
    const world = this.world;
    const interactive = this.options.interactive ?? ((entity: Entity) => { entity.addComponent(RayInteractable); entity.addComponent(PokeInteractable); });
    const root = world.createTransformEntity(objects.visitor);
    this.root = root;
    objects.visitor.visible = false;
    const books = world.createTransformEntity(objects.articles, { parent: world.createTransformEntity(objects.room, { parent: root }) });
    interactive(books);
    this.entities.push(books);
    const desk = world.createTransformEntity(objects.desk, { parent: root });
    // An entity's object is put under its parent entity's object, which would drop the desk top's tilted frame and
    // leave the controls' hit areas below the floor: that frame is baked into each one first, and each is kept
    // directly under the desk whatever the world does with it.
    this.deskPlaces = [];
    for (const hit of objects.deskHits) {
      const frame = hit.parent;
      this.deskPlaces.push({ x: hit.position.x, y: hit.position.y });
      if (frame && frame !== objects.desk) {
        hit.updateMatrix();
        hit.matrix.premultiply(frame.matrix);
        hit.matrix.decompose(hit.position, hit.quaternion, hit.scale);
        objects.desk.add(hit);
      }
      const entity = world.createTransformEntity(hit, { parent: desk });
      if (hit.parent !== objects.desk) objects.desk.add(hit);
      interactive(entity);
      this.entities.push(entity);
    }
    const tray = world.createTransformEntity(objects.tray.books, { parent: desk });
    if (objects.tray.books.parent !== objects.desk) objects.desk.add(objects.tray.books);
    interactive(tray);
    this.entities.push(tray);
    // The book read where it is held: its pages turn by a pinch or a fingertip (right on, left back), and its plate
    // puts it back. The group follows the taken book each frame (updateBook).
    const reading = this.readingBook;
    if (reading) {
      const group = world.createTransformEntity(reading.group, { parent: root });
      this.entities.push(group);
      const pressed = (mesh: Object3D, act: () => void) => {
        const entity = world.createTransformEntity(mesh, { parent: group });
        if (mesh.parent !== reading.group) reading.group.add(mesh);
        interactive(entity);
        this.entities.push(entity);
        (mesh as unknown as { addEventListener(type: string, listener: () => void): void }).addEventListener('click', act);
      };
      pressed(reading.right, () => this.turnPage(1));
      pressed(reading.left, () => this.turnPage(-1));
      pressed(reading.back, () => this.returnBook());
    }
    // Picking: the shelves by the hit boxes of targeting.ts (the book pointed at slid out and wider); out of a
    // fingertip's reach, so never by touch. The tray by its cells, which tile the trough, by ray or touch.
    const articles = objects.articles as unknown as { raycast(raycaster: Raycaster, out: unknown[]): void; spherecast(sphere: Sphere, out: unknown[]): void };
    articles.raycast = (raycaster, out) => this.raycastShelf(raycaster, out);
    articles.spherecast = () => undefined;
    const trayBooks = objects.tray.books as unknown as typeof articles;
    trayBooks.raycast = (raycaster, out) => this.raycastTray(raycaster, out);
    trayBooks.spherecast = (sphere, out) => this.spherecastTray(sphere, out);
    type PointerEvent = { instanceId?: number; pointerId?: number; pointerType?: string; intersection?: { instanceId?: number } };
    // Each pointer (a hand ray, a fingertip, the browser's pointer) keeps its own hover history.
    const instanceOf = (event: PointerEvent) => event.instanceId ?? event.intersection?.instanceId ?? -1;
    const listen = (object: Object3D, target: (instance: number) => number) => {
      const source = object as unknown as { addEventListener(type: string, listener: (event: PointerEvent) => void): void };
      const over = (event: PointerEvent) => this.pointerOver(event.pointerId ?? 0, target(instanceOf(event)));
      source.addEventListener('pointermove', over);
      source.addEventListener('pointerover', over);
      source.addEventListener('pointerout', (event) => this.pointerOver(event.pointerId ?? 0, -1));
      source.addEventListener('pointerleave', (event) => this.pointerOver(event.pointerId ?? 0, -1));
      // The press is captured, so its release comes back here however far the ray wanders while the fingers are
      // closed; the release takes what the press latched (a held pinch too: no click time limit).
      source.addEventListener('pointerdown', (event) => {
        const capturing = object as unknown as { setPointerCapture?(id: number): void };
        if (event.pointerId !== undefined) capturing.setPointerCapture?.(event.pointerId);
        this.pointerDown(event.pointerId ?? 0, target(instanceOf(event)), event.pointerType === 'touch');
      });
      source.addEventListener('pointerup', (event) => this.pointerUp(event.pointerId ?? 0));
      source.addEventListener('pointercancel', (event) => this.pointerRelease(event.pointerId ?? 0));
    };
    listen(objects.articles, (instance) => instance);
    listen(objects.tray.books, (instance) => instance >= 0 ? TRAY_TARGET + instance : -1);
    objects.deskHits.forEach((hit, index) => {
      const target = hit as unknown as { addEventListener(type: string, listener: () => void): void };
      target.addEventListener('pointerover', () => this.hotDesk(index));
      target.addEventListener('pointerout', () => this.hotDesk(-1));
      target.addEventListener('click', () => this.press(DESK_CONTROLS[index]));
    });
  }

  setItems(items: readonly EncyclopediaSummary[]): void {
    this.items = items;
    const objects = this.objects;
    if (!objects) return;
    if (this.taken) this.settleTaken();
    this.closeTray(false);
    this.setMark(-1);
    const slots = layoutBooks(items);
    objects.articleSlots = slots.filter((slot) => slot.article).slice(0, objects.articles.instanceMatrix.count);
    objects.volumeSlots = slots.filter((slot) => !slot.article).slice(0, objects.volumes.instanceMatrix.count);
    fillBooks(objects.articles, objects.articleSlots);
    fillBooks(objects.volumes, objects.volumeSlots);
    this.slides.fill(0); this.slidingCount = 0;
    this.spineSection = null;
  }

  place(pose: LibraryPose): void {
    this.pose = pose;
    const objects = this.objects;
    if (!objects) return;
    const frame = visitorFrame(pose);
    objects.visitor.position.set(...frame.position);
    objects.visitor.rotation.set(0, frame.yaw, 0);
    objects.night.position.set(0, pose.head[1] - floorUnder(pose), 0);
    const desk = deskPose(pose.posture);
    objects.desk.position.set(...desk.position);
    objects.desk.rotation.set(0, desk.yaw, 0);
    this.placeRoom();
  }

  /** The room in the visitor's frame for the shown configuration; only called at black or while hidden. */
  private placeRoom(): void {
    const objects = this.objects;
    if (!objects) return;
    const offset = roomOffset(this.frame.configuration === 'outside' ? 'outside' : 'inside', this.facingSide);
    objects.room.position.set(...offset.position);
    objects.room.rotation.set(0, offset.yaw, 0);
    objects.room.updateMatrix();
    for (const mesh of objects.surfaces) mesh.updateMatrix();
    // The desk candle's light follows the desk into the room's frame.
    const { m, n, v } = this.temp;
    objects.desk.updateMatrix();
    n.copy(objects.room.matrix).invert();
    v.set(-0.32, deskPose(this.pose?.posture ?? 'standing').top + 0.2, -0.21).applyMatrix4(objects.desk.matrix).applyMatrix4(n);
    if (this.clusters && this.deskSlot >= 0) {
      const flame = objects.deskFlames[0];
      v.set(flame.base[0], flame.base[1] + flame.scale * 0.09, flame.base[2]).applyMatrix4(objects.desk.matrix).applyMatrix4(n);
      this.uniforms.uCandles.value[this.deskSlot].x = v.x; this.uniforms.uCandles.value[this.deskSlot].y = v.y; this.uniforms.uCandles.value[this.deskSlot].z = v.z;
      const group = this.uniforms.uCandleGroups.value[this.clusters.groups.length - 1];
      group.set(v.x, v.y, v.z, group.w);
    }
    m.multiplyMatrices(n, objects.desk.matrix);
    for (const material of objects.deskMaterials) (material.uniforms.uToRoom.value as Matrix4).copy(m);
  }

  enter(style: EntranceStyle, shelf: EncyclopediaShelf): boolean {
    if (!this.objects || !this.pose) return false;
    if (this.taken) this.settleTaken();
    this.closeTray(false);
    this.setMark(-1); this.pendingShow = null;
    this.facingSide = SECTION_SIDES[shelf];
    this.state.facing = shelf;
    this.shelfFaced = null;
    this.start('enter', style);
    return true;
  }

  exit(): void {
    if (!this.objects) return;
    if (this.taken) this.settleTaken();
    this.closeTray(false);
    this.setMark(-1); this.pendingShow = null;
    const style = this.run?.style ?? 'gentle';
    this.start('exit', style === 'still' ? 'still' : 'gentle');
  }

  private start(mode: LibraryMode, style: EntranceStyle): void {
    this.run = { mode, style, elapsed: 0, cue: 0 };
    this.turn = null;
    this.hover(-1);
    if (mode === 'enter') this.listenForSkip(); else this.stopListening();
    this.step(0);
  }

  skip(): boolean {
    const run = this.run;
    if (!run || run.mode !== 'enter') return false;
    run.elapsed = skipTo(run.mode, run.style, run.elapsed);
    this.stopListening();
    this.options.onSkip?.();
    return true;
  }

  private listenForSkip(): void {
    this.stopListening();
    if (this.options.skipOnPress === false) return;
    const press = () => { this.skip(); };
    const session = this.world.renderer?.xr?.getSession?.();
    session?.addEventListener('selectstart', press);
    session?.addEventListener('squeezestart', press);
    const canvas = this.world.renderer?.domElement;
    canvas?.addEventListener('pointerdown', press);
    this.skipCleanup = () => {
      session?.removeEventListener('selectstart', press);
      session?.removeEventListener('squeezestart', press);
      canvas?.removeEventListener('pointerdown', press);
    };
  }
  private stopListening(): void { this.skipCleanup?.(); this.skipCleanup = null; }

  face(shelf: EncyclopediaShelf): void {
    if (!this.state.browsing) return;
    const side = SECTION_SIDES[shelf];
    if (side === this.facingSide) return;
    this.turn = { t: 0, side, applied: false };
    this.hover(-1);
  }

  show(articleId: string): boolean {
    const objects = this.objects;
    if (!objects || !this.pose) return false;
    const index = objects.articleSlots.findIndex((slot) => slot.article?.id === articleId);
    if (index < 0 || this.run?.mode === 'exit') return false;
    // Still coming in: shown once the visitor stands in the room.
    if (this.run?.mode === 'enter') { this.pendingShow = articleId; return true; }
    if (this.frame.configuration !== 'inside') return false;
    this.pendingShow = null;
    if (this.taken) this.settleTaken();
    const slot = objects.articleSlots[index];
    const tray = hardToPoint(slot, this.pose.posture);
    if (this.trayState && (!tray || this.trayState.section !== slot.section)) this.closeTray(false);
    this.hover(-1);
    // The desk's List and tray now mean this section; the tray opens on this book's page.
    this.shelfFaced = slot.section;
    this.lastShelfHover = index;
    const side = SECTION_SIDES[slot.section];
    if (side !== this.facingSide) this.turn = { t: 0, side, applied: false };
    else if (this.turn) this.turn.side = side;
    this.setMark(index);
    if (tray) {
      if (this.trayState) {
        const near = this.trayState.books.indexOf(index);
        this.trayState.page = near >= 0 ? trayPageOf(this.trayState.pages, near) : this.trayState.page;
        this.showTrayPage();
      } else this.bringTray(slot.section, index);
    }
    this.cue('book-hover', 'visitor');
    return true;
  }

  endShow(): void { this.pendingShow = null; this.setMark(-1); }

  /** Marks a shelved article as shown (or -1: none). Its slide and its label follow; the rim is set each frame. */
  private setMark(index: number): void {
    const objects = this.objects;
    const previous = this.marked;
    if (previous === index) { this.markTime = 0; return; }
    const before = this.markTarget();
    this.marked = index; this.markTime = 0;
    this.state.marked = index >= 0 ? objects?.articleSlots[index]?.article?.id ?? null : null;
    if (before >= 0) this.startSlide(before);
    const after = this.markTarget();
    if (after >= 0) this.startSlide(after);
    if (objects && index < 0) { objects.bookMaterial.uniforms.uMark.value = -1; objects.tray.material.uniforms.uMark.value = -1; }
    this.showLabel(true);
  }

  /** The shown book as a target: its tray cell while it stands in the tray, otherwise its shelf slot, or -1. */
  private markTarget(): number {
    const marked = this.marked;
    if (marked < 0) return -1;
    if (!this.inTray[marked]) return marked;
    const tray = this.trayState, page = tray?.pages[tray.page];
    if (!tray || !page) return -1;
    for (let k = 0; k < page.cells.length; k++) if (tray.books[page.cells[k].index] === marked) return TRAY_TARGET + k;
    return -1;
  }

  returnBook(): void {
    const taken = this.taken;
    if (!taken || taken.back) return;
    this.readingBook?.close();
    this.article = null;
    taken.back = true; taken.t = 0;
    if (!this.motion) this.settleTaken();
  }

  update(delta: number, motion = true): void {
    this.motion = motion;
    if (!this.objects) return;
    const dt = Math.min(0.1, Math.max(0, delta));
    this.time += motion ? dt : 0;
    if (this.run) this.step(dt * 1000);
    this.readingBook?.update(dt);
    let turnFade = 0;
    if (this.turn) {
      const turn = this.turn;
      turn.t += dt;
      if (!motion || turn.t >= FADE_TURN.out) {
        if (!turn.applied) {
          turn.applied = true; this.facingSide = turn.side; this.placeRoom();
          this.state.facing = sectionAtSide(turn.side);
          // A section turned to for a shown book keeps meaning that section; a dial's turn leaves it to the gaze.
          const shown = this.marked >= 0 ? this.objects.articleSlots[this.marked]?.section ?? null : null;
          this.shelfFaced = shown && SECTION_SIDES[shown] === turn.side ? shown : null;
          this.showLabel(true);
        }
        turnFade = motion ? 1 - Math.min(1, (turn.t - FADE_TURN.out) / FADE_TURN.in) : 0;
        if (turnFade <= 0) this.turn = null;
      } else turnFade = turn.t / FADE_TURN.out;
    }
    const fade = Math.max(this.frame.fade, turnFade);
    this.fadeMaterial.opacity = fade * fade * (3 - 2 * fade);
    this.fade.visible = fade > 0.001;
    this.updateLights();
    this.updateBook(dt);
    this.updateFacing(dt);
    this.state.browsing = this.frame.configuration === 'inside' && !this.run && !this.turn;
    if (!this.state.browsing && this.hovered >= 0) this.hover(-1);
    if (this.pendingShow && this.state.browsing) { const id = this.pendingShow; this.pendingShow = null; this.show(id); }
    this.updateMark(dt);
    this.updateSlides(dt);
    this.updateTray(dt);
    this.syncTargets();
  }

  /** Advances the entrance or exit clock, fires cues, and applies the frame. */
  private step(ms: number): void {
    const run = this.run!;
    const before = run.elapsed;
    run.elapsed += ms;
    const previous = this.frame.configuration;
    libraryFrame(run.mode, run.style, run.elapsed, this.frame);
    const cues = libraryCues(run.mode, run.style);
    while (run.cue < cues.length && cues[run.cue].at <= run.elapsed) {
      const cue = cues[run.cue++];
      if (cue.at >= before || before === 0) this.cue(cue.name, cue.place);
    }
    if (previous !== this.frame.configuration) this.placeRoom();
    this.apply(this.frame);
    if (this.frame.done) {
      this.run = null;
      this.stopListening();
      this.state.mode = null;
    } else this.state.mode = run.mode;
  }

  private cue(name: LibraryCue, place: 'doors' | 'hall' | 'case' | 'visitor' | 'book'): void {
    const objects = this.objects, emit = this.options.onCue;
    if (!objects || !emit) return;
    const p = this.cuePosition;
    if (place === 'doors') p.set(0, 1.6, ROOM_FACADE - 0.2).applyMatrix4(objects.room.matrixWorld);
    else if (place === 'hall') p.set(0, 2.2, 0).applyMatrix4(objects.room.matrixWorld);
    else if (place === 'case') {
      objects.room.updateMatrixWorld();
      const a = this.facingSide * Math.PI / 4;
      p.set(Math.sin(a) * 2.4, 1.5, Math.cos(a) * 2.4).applyMatrix4(objects.room.matrixWorld);
    } else if (place === 'book') objects.hero.getWorldPosition(p);
    else this.options.view.getWorldPosition(p);
    emit(name, p);
  }

  /** Visibility and uniforms for a frame of the clock. */
  private apply(frame: LibraryFrame): void {
    const o = this.objects;
    Object.assign(this.state, frame);
    if (!o) return;
    const inside = frame.configuration === 'inside', outside = frame.configuration === 'outside';
    o.visitor.visible = frame.configuration !== 'hidden' || frame.night > 0;
    o.room.visible = inside || outside;
    o.night.visible = frame.night > 0.001 && !inside;
    (o.night.material as MeshBasicMaterial).opacity = frame.night;
    o.desk.visible = inside;
    o.shafts.visible = outside && frame.shafts > 0.001;
    o.dust.visible = outside && frame.dust > 0.001;
    o.roomDust.visible = inside && this.motion;
    ((o.roomDust.material as unknown as { uniforms: { uDust: { value: number } } }).uniforms.uDust).value = 0.8;
    ((o.shafts.material as unknown as { uniforms: { uShaft: { value: number } } }).uniforms.uShaft).value = frame.shafts;
    ((o.dust.material as unknown as { uniforms: { uDust: { value: number } } }).uniforms.uDust).value = frame.dust;
    const angle = inside ? 0 : frame.doorAngle;
    o.leaves.left.rotation.y = angle; o.leaves.right.rotation.y = -angle;
    o.leaves.left.updateMatrix(); o.leaves.right.updateMatrix();
    const [l0, l1, r0, r1] = o.leaves.materials;
    for (const [material, pivot] of [[l0, o.leaves.left], [l1, o.leaves.left], [r0, o.leaves.right], [r1, o.leaves.right]] as const) (material.uniforms.uToRoom.value as Matrix4).copy(pivot.matrix);
    const u = this.uniforms;
    u.uReveal.value = inside ? 1 : frame.reveal;
    u.uLit.value = frame.lit;
    u.uLantern.value = outside ? frame.reveal : 0;
    u.uDesk.value = inside ? 1 : 0;
  }

  /** Every flame is a candle light: grouped once along the Morton curve (the room's flames never move in its
   * frame); the desk's candle keeps a group of its own and follows the desk. */
  private clusterCandles(objects: LibraryObjects): void {
    const point = (flame: Flame): CandlePoint => ({ position: [flame.base[0], flame.base[1] + flame.scale * 0.09, flame.base[2]], lamp: flame.lamp, seed: flame.seed, power: flame.power });
    const clusters = clusterCandles(objects.roomFlames.map(point), objects.deskFlames.map(point));
    const u = this.uniforms;
    if (clusters.order.length > u.uCandles.value.length || clusters.groups.length > u.uCandleGroups.value.length) throw new Error('The library has more candles than its shaders take.');
    clusters.order.forEach((candle, i) => u.uCandles.value[i].set(candle.position[0], candle.position[1], candle.position[2], 0));
    clusters.groups.forEach((group, i) => u.uCandleGroups.value[i].set(group[0], group[1], group[2], group[3]));
    this.clusters = clusters;
    this.deskSlot = objects.deskFlames.length ? clusters.order.length - 4 : -1;
  }

  private updateLights(): void {
    const u = this.uniforms, f = this.frame, t = this.motion ? this.time : 0, clusters = this.clusters;
    const outside = f.configuration === 'outside', inside = f.configuration === 'inside';
    if (clusters) {
      for (let i = 0; i < clusters.order.length; i++) {
        const candle = clusters.order[i];
        const on = candle.lamp === -3 ? 0 : candle.lamp === -2 ? (inside ? 1 : 0) : candle.lamp === -1 ? (outside ? f.reveal * PORTAL_LIGHT.lantern : 0) : Math.min(1, Math.max(0, f.lit - candle.lamp));
        u.uCandles.value[i].w = on > 0 ? CANDLE_STRENGTH * (candle.power ?? 1) * on * candleFlicker(t, candle.seed * 6.2831) : 0;
      }
    }
    u.uSpill.value.set(0, 1.7, ROOM_FACADE - 0.9, outside ? f.spill * 1.7 : 0);
    u.uTime.value = this.time;
    u.uMotion.value = this.motion ? 1 : 0;
  }

  // ---------------------------------------------------------------- pointing at books

  /** A pointer is over `target` (or nothing). While its pinch is held the shown target stays the latched one. */
  private pointerOver(pointer: number, target: number): void {
    const state = this.pointerState(pointer);
    state.history.record(this.now(), target);
    state.target = target;
    if (state.latched >= 0) return;
    this.lastPointer = pointer;
    this.hover(target);
  }

  /**
   * A pinch began: it latches the target pointed at a moment before (targeting.ts). A fingertip's press latches what it
   * touches: on its way in it passes over the neighbours' cells, so the moment before would be the wrong book.
   */
  private pointerDown(pointer: number, target: number, touch = false): void {
    const state = this.pointerState(pointer);
    state.history.record(this.now(), target);
    const latched = touch ? target : state.history.latch(this.now());
    state.latched = latched;
    this.state.latched = this.targetId(latched);
    this.state.pinchedOver = this.targetId(target);
    if (latched >= 0) { this.lastPointer = pointer; this.hover(latched); }
  }

  /** The pinch let go: take what it latched. */
  private pointerUp(pointer: number): void {
    const state = this.pointerState(pointer);
    const latched = state.latched;
    this.pointerRelease(pointer);
    if (latched >= 0) this.take(latched);
  }

  private pointerRelease(pointer: number): void {
    const state = this.pointerState(pointer);
    state.latched = -1;
    if (pointer === this.lastPointer) this.hover(state.target);
  }

  private pointerState(pointer: number): { history: HoverHistory; target: number; latched: number } {
    let state = this.pointers.get(pointer);
    if (!state) { state = { history: new HoverHistory(), target: -1, latched: -1 }; this.pointers.set(pointer, state); }
    return state;
  }

  /** The article a target names: a shelved slot index, or a tray cell. */
  private targetSlot(target: number): number {
    if (target < 0) return -1;
    if (target < TRAY_TARGET) return target;
    const tray = this.trayState, page = tray?.pages[tray.page], cell = page?.cells[target - TRAY_TARGET];
    return cell && tray ? tray.books[cell.index] : -1;
  }
  private targetId(target: number): string | null { return this.objects?.articleSlots[this.targetSlot(target)]?.article?.id ?? null; }

  /** What a ray, in world space, finds on the shelves (the room's frame is rigid, so distances carry over). */
  private raycastShelf(raycaster: Raycaster, out: unknown[]): void {
    const objects = this.objects;
    if (!objects || !this.state.browsing || !objects.articles.visible || !objects.room.visible) return;
    const { m, p } = this.temp, ray = this.ray;
    m.copy(objects.articles.matrixWorld).invert();
    ray.copy(raycaster.ray).applyMatrix4(m);
    const hovered = this.hovered >= 0 && this.hovered < TRAY_TARGET ? this.hovered : -1;
    const taken = this.taken?.cell === -1 ? this.taken.index : -1;
    const hit = pickShelf(objects.articleSlots, hovered, ray.origin.x, ray.origin.y, ray.origin.z, ray.direction.x, ray.direction.y, ray.direction.z,
      this.pick, raycaster.near, raycaster.far, (i) => i === taken || this.inTray[i] === 1);
    if (!hit) return;
    raycaster.ray.at(hit.t, p);
    const normal = new Vector3(hit.normal[0], hit.normal[1], hit.normal[2]).transformDirection(objects.articles.matrixWorld);
    out.push({ distance: hit.t, point: p.clone(), object: objects.articles, instanceId: hit.index, normal, face: { a: 0, b: 0, c: 0, materialIndex: 0, normal } });
  }

  /** A tray book's cell box in the desk top's frame (the books' own object frame). */
  private trayBox(cell: number): Box | null {
    const tray = this.trayState, page = tray?.pages[tray.page], c = page?.cells[cell], objects = this.objects;
    if (!tray || !c || !objects) return null;
    const slot = objects.articleSlots[tray.books[c.index]];
    if (this.taken?.cell === cell) return null;
    return trayHitBox(c, slot.height, slot.depth, this.hovered === TRAY_TARGET + cell, this.box);
  }

  private trayLive(): boolean {
    const objects = this.objects;
    return !!objects && !!this.trayState && this.state.browsing && objects.tray.books.visible && objects.desk.visible && this.trayState.rise >= 1;
  }

  private raycastTray(raycaster: Raycaster, out: unknown[]): void {
    const objects = this.objects, tray = this.trayState;
    if (!objects || !tray || !this.trayLive()) return;
    const books = objects.tray.books, { m, p } = this.temp, ray = this.ray;
    m.copy(books.matrixWorld).invert();
    ray.copy(raycaster.ray).applyMatrix4(m);
    let best = -1, bestT = raycaster.far, axis = 0, sign = 0;
    const count = tray.pages[tray.page].count;
    for (let k = 0; k < count; k++) {
      const box = this.trayBox(k);
      if (!box) continue;
      const hit = rayBox(ray.origin.x, ray.origin.y, ray.origin.z, ray.direction.x, ray.direction.y, ray.direction.z, box, raycaster.near, bestT);
      if (hit && hit.t < bestT) { best = k; bestT = hit.t; axis = hit.axis; sign = hit.sign; }
    }
    if (best < 0) return;
    raycaster.ray.at(bestT, p);
    const normal = new Vector3(axis === 0 ? sign : 0, axis === 1 ? sign : 0, axis === 2 ? sign : 0).transformDirection(books.matrixWorld);
    out.push({ distance: bestT, point: p.clone(), object: books, instanceId: best, normal, face: { a: 0, b: 0, c: 0, materialIndex: 0, normal } });
  }

  /** A fingertip's sphere against the tray's cells: the nearest cell it touches. */
  private spherecastTray(sphere: Sphere, out: unknown[]): void {
    const objects = this.objects, tray = this.trayState;
    if (!objects || !tray || !this.trayLive()) return;
    const books = objects.tray.books, { m, v, p } = this.temp;
    m.copy(books.matrixWorld).invert();
    v.copy(sphere.center).applyMatrix4(m);
    let best = -1, bestD = sphere.radius * sphere.radius;
    const count = tray.pages[tray.page].count;
    for (let k = 0; k < count; k++) {
      const box = this.trayBox(k);
      if (!box) continue;
      const d = pointBoxDistance2(v.x, v.y, v.z, box);
      if (d <= bestD) { best = k; bestD = d; }
    }
    if (best < 0) return;
    const box = this.trayBox(best)!;
    p.set(Math.min(Math.max(v.x, box[0]), box[3]), Math.min(Math.max(v.y, box[1]), box[4]), Math.min(Math.max(v.z, box[2]), box[5])).applyMatrix4(books.matrixWorld);
    const normal = new Vector3(0, -1, 0).transformDirection(books.matrixWorld);
    out.push({ distance: Math.sqrt(bestD), point: p.clone(), object: books, instanceId: best, normal, uv: undefined, face: { a: 0, b: 0, c: 0, materialIndex: 0, normal } });
  }

  // ---------------------------------------------------------------- books

  /** Shows `target` as pointed at: it slides out (the slide is in updateSlides), lights, and its label shows. */
  private hover(target: number): void {
    const objects = this.objects;
    if (!objects) return;
    if (target >= 0 && (!this.state.browsing || this.taken || this.targetSlot(target) < 0 || (target >= TRAY_TARGET && !this.trayLive()))) target = -1;
    if (target === this.hovered) return;
    const previous = this.hovered;
    this.hovered = target;
    if (target >= 0 && target < TRAY_TARGET) this.lastShelfHover = target;
    if (previous >= 0) this.startSlide(previous);
    if (target >= 0) this.startSlide(target);
    objects.bookMaterial.uniforms.uHover.value = target >= 0 && target < TRAY_TARGET ? target : -1;
    objects.tray.material.uniforms.uHover.value = target >= TRAY_TARGET ? target - TRAY_TARGET : -1;
    const slot = target >= 0 ? objects.articleSlots[this.targetSlot(target)] : null;
    this.state.hovered = slot?.article?.id ?? null;
    this.showLabel();
    if (!slot?.article) return;
    // A very quiet tick where the book stands (the sound layer spaces them out along a shelf).
    if (this.options.onCue) {
      if (target < TRAY_TARGET) {
        objects.room.updateMatrixWorld();
        const place = slotPlacement(slot);
        this.cuePosition.set(place.position[0], place.position[1] + slot.height / 2, place.position[2]).applyMatrix4(objects.room.matrixWorld);
      } else {
        objects.visitor.updateMatrixWorld();
        this.cuePosition.copy(objects.label.position).applyMatrix4(objects.visitor.matrixWorld);
      }
      this.options.onCue('book-hover', this.cuePosition);
    }
  }

  /**
   * The label over the book pointed at, or, with none, over the book shown from the reader: its title, its label and
   * any marker, a little toward the eyes and facing them. `force` places it again (the room turned, the tray moved).
   */
  private showLabel(force = false): void {
    const objects = this.objects;
    if (!objects) return;
    const target = this.hovered >= 0 ? this.hovered : this.markTarget();
    const slot = target >= 0 ? objects.articleSlots[this.targetSlot(target)] : null;
    objects.label.visible = !!slot?.article;
    if (!slot?.article) { this.labelTarget = -1; return; }
    if (target === this.labelTarget && !force) return;
    this.labelTarget = target;
    const item = slot.article;
    drawBookLabel(this.labelCanvas, item.title, CHRONICLE_LABELS[item.label]?.name ?? '', this.options.markerOf?.(item) ?? null);
    this.labelTexture!.needsUpdate = true;
    const { v, w, m } = this.temp;
    this.options.view.getWorldPosition(w);
    objects.visitor.updateMatrixWorld();
    m.copy(objects.visitor.matrixWorld).invert();
    w.applyMatrix4(m);
    if (target < TRAY_TARGET) {
      // Ahead of the book, a part of the way toward the eyes and above it, facing them: high enough that, seen from the
      // eyes, the label clears the book's top (the book stays in view, lit), whatever the shelf's height.
      const place = slotPlacement(slot);
      objects.room.updateMatrix();
      v.set(place.position[0], place.position[1] + slot.height, place.position[2]).applyMatrix4(objects.room.matrix);
      const top = w.y + (v.y - w.y) * (1 - LABEL_TOWARD_EYES);
      v.lerp(w, LABEL_TOWARD_EYES);
      v.y = Math.max(v.y + 0.06, top + LABEL_HALF_HEIGHT + 0.015);
      objects.label.scale.setScalar(1);
    } else {
      // Over the tray book, small: it is at arm's length.
      const cell = this.trayState!.pages[this.trayState!.page].cells[target - TRAY_TARGET];
      this.trayPoint(cell.x, TRAY.front - 0.02, TRAY.floor + slot.height + 0.07, v);
      objects.label.scale.setScalar(0.42);
    }
    objects.label.position.copy(v);
    objects.label.lookAt(this.options.view.getWorldPosition(w));
  }

  /** The shown book's rim, pulsing a few times then steady (steady with motion reduced): two uniform writes a frame. */
  private updateMark(dt: number): void {
    const objects = this.objects;
    if (!objects || this.marked < 0) return;
    this.markTime += dt;
    const glow = markGlow(this.markTime, this.motion), target = this.markTarget();
    const shelf = objects.bookMaterial.uniforms, tray = objects.tray.material.uniforms;
    shelf.uMark.value = target >= 0 && target < TRAY_TARGET ? target : -1;
    tray.uMark.value = target >= TRAY_TARGET ? target - TRAY_TARGET : -1;
    shelf.uMarkGlow.value = glow; tray.uMarkGlow.value = glow;
  }

  /** A point in the desk top's frame, in the visitor's frame. */
  private trayPoint(x: number, y: number, z: number, out: Vector3): Vector3 {
    const objects = this.objects!;
    objects.tray.books.updateMatrix();
    objects.desk.updateMatrix();
    return out.set(x, y, z).applyMatrix4(objects.tray.books.matrix).applyMatrix4(objects.desk.matrix);
  }

  private startSlide(target: number): void {
    for (let i = 0; i < this.slidingCount; i++) if (this.sliding[i] === target) return;
    if (this.slidingCount < this.sliding.length) this.sliding[this.slidingCount++] = target;
  }

  /** The pointed-at book slides out of its row (and the last one back), a few matrices a frame. */
  private updateSlides(dt: number): void {
    const objects = this.objects;
    if (!objects || this.slidingCount === 0) return;
    const step = this.motion ? dt / HOVER.seconds : 1;
    // The whole matrix buffer goes up while a book slides (40 kB, for a tenth of a second): partial ranges would race
    // the other writes (the tray's page, a book taken).
    let shelf = false, tray = false;
    for (let i = this.slidingCount - 1; i >= 0; i--) {
      const target = this.sliding[i], on = target === this.hovered || target === this.markTarget() ? 1 : 0;
      const slides = target >= TRAY_TARGET ? this.traySlides : this.slides, k = target >= TRAY_TARGET ? target - TRAY_TARGET : target;
      if (k >= slides.length) { this.sliding[i] = this.sliding[--this.slidingCount]; continue; }
      const next = on ? Math.min(1, slides[k] + step) : Math.max(0, slides[k] - step);
      slides[k] = next;
      const eased = next * next * (3 - 2 * next);
      if (target < TRAY_TARGET) {
        const slot = objects.articleSlots[k];
        if (slot && !(this.taken?.cell === -1 && this.taken.index === k) && !this.inTray[k]) {
          writeSlot(objects.articles, k, slot, false, HOVER.slide * eased);
          shelf = true;
        }
      } else if (this.trayState) { this.writeTrayBook(k, eased); tray = true; }
      if (next === on) this.sliding[i] = this.sliding[--this.slidingCount];
    }
    if (shelf) objects.articles.instanceMatrix.needsUpdate = true;
    if (tray) objects.tray.books.instanceMatrix.needsUpdate = true;
  }

  /** Takes the book a target names down to read: from its shelf, or from the tray. */
  private take(target: number): void {
    const objects = this.objects;
    const index = this.targetSlot(target);
    if (!objects || !this.state.browsing || this.taken || index < 0 || index >= objects.articleSlots.length) return;
    const slot = objects.articleSlots[index];
    if (!slot.article) return;
    const cell = target >= TRAY_TARGET ? target - TRAY_TARGET : -1;
    if (cell >= 0 && !this.trayLive()) return;
    this.hover(-1);
    // A book taken down ends the reader's "Show on the shelf".
    this.setMark(-1);
    // The pose it leaves from, in the visitor's frame, before it is hidden there.
    this.fromPose(index, cell, this.poses.top);
    this.taken = { index, slot, item: slot.article, t: 0, back: false, handed: false, cell, held: !!this.trayState };
    this.hideTaken(this.taken, true);
    const hero = objects.heroMaterial.uniforms;
    (hero.uSize.value as { set(x: number, y: number, z: number, w: number): void }).set(slot.width, slot.height, slot.depth, 0);
    const [r, g, b] = clothLinear(slot.cloth);
    (hero.uCloth.value as Color).setRGB(r, g, b, LinearSRGBColorSpace);
    objects.hero.visible = true;
    this.state.taken = slot.article.id;
    this.cue('take-book', 'book');
    // Read where it is held: the article is fetched as the book comes down.
    const load = this.options.loadArticle;
    if (load && this.readingBook) { this.article = { id: slot.article.id, text: load(slot.article.id).catch(() => null) }; this.readShare = -1; }
  }

  /** The book read where it is held: a leaf turned forward or back, with its sound. */
  private turnPage(step: 1 | -1): void {
    const taken = this.taken, reading = this.readingBook;
    if (!taken || taken.back || !reading?.reading) return;
    if (reading.turn(step, !this.motion)) this.cue('page-turn', 'book');
  }

  /** The taken book lies open: its pages are set from the article and it is read there. */
  private openReading(taken: NonNullable<QuestLibrary['taken']>): void {
    const article = this.article, reading = this.readingBook;
    if (!article || !reading || article.id !== taken.item.id) return;
    void article.text.then((loaded) => {
      if (!loaded || this.taken !== taken || taken.back || this.disposed) return;
      const passages = readingPassages(loaded);
      if (!passages.length) return;
      // The reader's own page proportions for this book's page, 820 px tall, set at 1.25x for the headset.
      const height = 820, width = Math.round(height * (taken.slot.depth / taken.slot.height));
      const book = typesetBook(loaded.title, passages, width, height, 1.25);
      reading.open(book, { thickness: taken.slot.width, height: taken.slot.height, width: taken.slot.depth },
        `${SHELF_TITLES[taken.item.shelf]} · ${categoryTitle(taken.item.category)}`);
    });
  }

  /** Hides (or shows again) a taken book where it stood. */
  private hideTaken(taken: NonNullable<QuestLibrary['taken']>, hidden: boolean): void {
    const objects = this.objects;
    if (!objects) return;
    if (taken.cell >= 0) {
      if (this.trayState) { this.writeTrayBook(taken.cell, 0, hidden); objects.tray.books.instanceMatrix.needsUpdate = true; }
      return;
    }
    if (taken.index < objects.articleSlots.length && !this.inTray[taken.index]) {
      this.slides[taken.index] = 0;
      writeSlot(objects.articles, taken.index, taken.slot, hidden);
      objects.articles.instanceMatrix.needsUpdate = true;
    }
  }

  /** Puts a taken book straight back (leaving, a new catalogue, or reduced motion). */
  private settleTaken(): void {
    const objects = this.objects, taken = this.taken;
    if (!objects || !taken) return;
    this.taken = null;
    this.hideTaken(taken, false);
    objects.hero.visible = false;
    this.readingBook?.close();
    this.article = null;
    this.readScale = 1;
    this.readFlat = 0;
    objects.heroMaterial.uniforms.uFlat.value = 0;
    this.state.taken = null; this.state.book = 'shelved';
    this.cue('book-return', 'visitor');
  }

  /** Where a book stands before it is taken (unit scale, the visitor's frame): on its shelf, or in its tray cell. */
  private fromPose(index: number, cell: number, out: Matrix4): Matrix4 {
    const objects = this.objects!, { v, q, s, n } = this.temp;
    if (cell >= 0 && this.trayState) {
      const c = this.trayState.pages[this.trayState.page].cells[cell];
      trayMatrix(c, objects.articleSlots[index], 0, out);
      // Drop the book's size: the hero carries it in uSize.
      out.decompose(v, q, this.temp.w);
      out.compose(v, q, s);
      objects.tray.books.updateMatrix(); objects.desk.updateMatrix();
      n.multiplyMatrices(objects.desk.matrix, objects.tray.books.matrix);
      return out.premultiply(n);
    }
    const place = slotPlacement(objects.articleSlots[index]);
    return out.compose(v.set(...place.position), q.setFromAxisAngle(UP, place.yaw), s).premultiply(objects.room.matrix);
  }

  private updateBook(dt: number): void {
    const objects = this.objects, taken = this.taken;
    if (!objects || !taken || !this.pose) return;
    taken.t += dt;
    const frame = taken.back ? returningBook(taken.t, this.motion) : takenBook(taken.t, this.motion);
    // Read where it is held, the book stays before the eyes: it never settles onto the desk for the reader.
    const readHere = !!this.readingBook && !!this.options.loadArticle;
    if (readHere && !taken.back) frame.settle = 0;
    this.state.book = frame.phase;
    if (!taken.back && frame.handedOver && !taken.handed) {
      taken.handed = true;
      this.cue('book-open', 'book');
      if (readHere) this.openReading(taken); else this.options.onTakeBook?.(taken.item);
    }
    // Read, the book grows (over about half a second) until its page stands about 34 cm tall, and shrinks again as
    // it goes back: its type is then large enough where it is held, and the visitor never moves.
    const grown = readHere && !taken.back && this.readingBook!.reading ? Math.min(1.6, Math.max(1, 0.34 / taken.slot.height)) : 1;
    this.readScale = this.motion ? this.readScale + (grown - this.readScale) * Math.min(1, dt * 6) : grown;
    const k = this.readScale;
    // The sheets settle flat under the pages as the book grows to be read, and fan again as it goes back.
    const flat = readHere && !taken.back && this.readingBook!.reading ? 1 : 0;
    this.readFlat = this.motion ? this.readFlat + (flat - this.readFlat) * Math.min(1, dt * 6) : flat;
    objects.heroMaterial.uniforms.uFlat.value = this.readFlat;
    (objects.heroMaterial.uniforms.uSize.value as { set(x: number, y: number, z: number, w: number): void }).set(taken.slot.width * k, taken.slot.height * k, taken.slot.depth * k, 0);
    if (taken.back && frame.phase === 'shelved') { this.settleTaken(); return; }
    // The three poses in the visitor's frame: where it stood, held to read, lying open on the desk (or, with the tray
    // on the desk, held a little lower, toward it).
    const { v, q, r, s, m } = this.temp, poses = this.poses;
    // It goes back where it came from: its tray cell while that page is shown, otherwise its shelf.
    const fromTray = taken.cell >= 0 && !!this.trayState && this.trayState.pages[this.trayState.page].cells[taken.cell] !== undefined
      && this.trayState.books[this.trayState.pages[this.trayState.page].cells[taken.cell].index] === taken.index;
    if (!fromTray && taken.cell >= 0) { taken.cell = -1; this.hideTaken(taken, true); }
    this.fromPose(taken.index, fromTray ? taken.cell : -1, poses.slot);
    const trayOut = taken.held;
    const reading = trayOut ? heldReadingPlace(this.pose.posture) : readingPlace(this.pose.posture);
    readingBasis(m, reading.pitch);
    q.setFromRotationMatrix(m);
    v.set(reading.position[0], reading.position[1] - Math.cos(reading.pitch) * taken.slot.height * k / 2, reading.position[2] + Math.sin(reading.pitch) * taken.slot.height * k / 2);
    poses.read.compose(v, q, s);
    if (trayOut) poses.desk.copy(poses.read);
    else {
      const deskTop = deskTopFrame(deskPose(this.pose.posture).top);
      readingBasis(m, Math.PI / 2 - 0.12);
      q.setFromRotationMatrix(m);
      m.set(deskTop.rotation[0], deskTop.rotation[1], deskTop.rotation[2], deskTop.origin[0], deskTop.rotation[3], deskTop.rotation[4], deskTop.rotation[5], deskTop.origin[1], deskTop.rotation[6], deskTop.rotation[7], deskTop.rotation[8], deskTop.origin[2], 0, 0, 0, 1);
      v.set(DESK_BOOK.x, DESK_BOOK.y - taken.slot.height / 2, 0.012).applyMatrix4(m).applyMatrix4(objects.desk.matrix);
      objects.desk.updateMatrix();
      r.setFromAxisAngle(UP, objects.desk.rotation.y).multiply(q);
      poses.desk.compose(v, r, s);
    }
    // Blend: where it stood -> reading place by travel (with a small lift), then -> desk by settle.
    const a = HELD.a, b = HELD.b;
    decompose(poses.read, a); decompose(poses.desk, b);
    a.position.lerp(b.position, frame.settle); a.quaternion.slerp(b.quaternion, frame.settle);
    decompose(poses.slot, b);
    b.position.lerp(a.position, frame.travel); b.position.y += Math.sin(Math.PI * frame.travel) * (fromTray ? 0.03 : 0.06);
    b.quaternion.slerp(a.quaternion, frame.travel);
    objects.hero.position.copy(b.position); objects.hero.quaternion.copy(b.quaternion);
    objects.hero.updateMatrix();
    objects.heroMaterial.uniforms.uOpen.value = frame.open;
    (objects.heroMaterial.uniforms.uToRoom.value as Matrix4).copy(objects.room.matrix).invert().multiply(objects.hero.matrix);
    // The pages lie on the open book, at its size.
    const readingBook = this.readingBook;
    if (readingBook?.reading) {
      readingBook.group.position.copy(objects.hero.position);
      readingBook.group.quaternion.copy(objects.hero.quaternion);
      readingBook.group.scale.setScalar(k);
      const share = readingBook.share;
      if (share !== this.readShare) { this.readShare = share; if (share > 0) this.options.onProgress?.(taken.item.id, share); }
    }
  }

  // ---------------------------------------------------------------- the tray

  /** Brings the faced section's books to the desk, on the page holding the last book pointed at there. */
  private openTray(): void {
    if (!this.objects || !this.state.browsing) return;
    this.bringTray(this.shelfFaced ?? this.state.faced ?? sectionAtSide(this.facingSide), this.lastShelfHover);
  }

  /** Brings `section`'s books to the desk, on the page holding article slot `near` (when it is one of them). */
  private bringTray(section: EncyclopediaShelf, near: number): void {
    const objects = this.objects;
    if (!objects) return;
    const books: number[] = [];
    objects.articleSlots.forEach((slot, i) => { if (slot.section === section && slot.article) books.push(i); });
    books.sort((a, b) => objects.articleSlots[a].rank - objects.articleSlots[b].rank);
    if (!books.length) return;
    // A book being read leaves the desk top to the tray: it is held instead, below the reader's screen.
    if (this.taken) this.taken.held = true;
    this.hover(-1);
    const pages = trayPages(books.map((i) => objects.articleSlots[i].width));
    const at = books.indexOf(near);
    this.trayState = { section, books, pages, page: at >= 0 ? trayPageOf(pages, at) : 0, rise: this.motion ? 0 : 1 };
    this.showTrayPage();
    this.cue('take-book', 'visitor');
  }

  /** Puts the tray's books back on their shelf. `sound` false for a silent tidy (leaving, a new catalogue). */
  private closeTray(sound = true): void {
    const objects = this.objects;
    if (!this.trayState || !objects) { this.trayState = null; return; }
    // A book taken from the tray goes back to its shelf instead.
    if (this.taken && this.taken.cell >= 0) this.taken.cell = -1;
    this.restoreShelf();
    if (this.taken) this.hideTaken(this.taken, true);
    this.trayState = null;
    if (this.hovered >= TRAY_TARGET) this.hover(-1);
    this.traySlides.fill(0);
    // A shown book that stood in the tray is shown on its shelf again.
    if (this.marked >= 0) { this.startSlide(this.marked); this.showLabel(true); }
    objects.tray.group.visible = false; objects.tray.books.visible = false;
    objects.dials.visible = true;
    objects.trayLabel.geometry.setDrawRange(0, 6);
    objects.turners.previous.visible = objects.turners.next.visible = false;
    this.state.tray = null; this.state.trayPage = 0; this.state.trayPages = 0;
    if (sound) this.cue('book-return', 'visitor');
  }

  private turnTrayPage(step: number): void {
    const tray = this.trayState;
    if (!tray || !this.state.browsing) return;
    const page = tray.page + step;
    if (page < 0 || page >= tray.pages.length) return;
    if (this.taken && this.taken.cell >= 0) return;
    this.hover(-1);
    tray.page = page;
    this.showTrayPage();
    this.cue('book-hover', 'visitor');
  }

  /** The shelf gets back the books the tray holds. */
  private restoreShelf(): void {
    const objects = this.objects;
    if (!objects) return;
    let changed = false;
    for (let i = 0; i < objects.articleSlots.length; i++) {
      if (!this.inTray[i]) continue;
      this.inTray[i] = 0;
      if (!(this.taken?.cell === -1 && this.taken.index === i)) writeSlot(objects.articles, i, objects.articleSlots[i]);
      changed = true;
    }
    if (changed) objects.articles.instanceMatrix.needsUpdate = true;
  }

  /** Shows the tray's page: those books leave their shelf and stand in the trough, titled and captioned. */
  private showTrayPage(): void {
    const objects = this.objects, tray = this.trayState;
    if (!objects || !tray) return;
    this.restoreShelf();
    const page = tray.pages[tray.page];
    const books = objects.tray.books, attribute = books.geometry.getAttribute('book') as InstancedBufferAttribute;
    const titles: string[] = [];
    books.count = page.count;
    page.cells.forEach((cell, k) => {
      const index = tray.books[cell.index], slot = objects.articleSlots[index];
      this.inTray[index] = 1;
      this.slides[index] = 0;
      writeSlot(objects.articles, index, slot, true);
      setCloth(books, k, slot.cloth);
      attribute.setXYZW(k, slot.style, k, SECTION_SIDES[tray.section], slot.light ? 1 : 0);
      titles[k] = slot.article?.title ?? '';
      this.traySlides[k] = 0;
      this.writeTrayBook(k, 0);
    });
    objects.articles.instanceMatrix.needsUpdate = true;
    books.instanceMatrix.needsUpdate = true;
    if (books.instanceColor) books.instanceColor.needsUpdate = true;
    attribute.needsUpdate = true;
    drawSpines(this.trayCanvas, titles, { width: TRAY_ATLAS.width, height: TRAY_ATLAS.height, cellWidth: TRAY_ATLAS.width / TRAY_ATLAS.columns, cellHeight: TRAY_ATLAS.height, columns: TRAY_ATLAS.columns, rows: TRAY_ATLAS.rows });
    this.trayTexture!.needsUpdate = true;
    objects.tray.material.uniforms.uFaced.value = SECTION_SIDES[tray.section];
    const caption = this.labels.trayCaption.replace('{section}', SHELF_TITLES[tray.section]).replace('{first}', String(page.first + 1))
      .replace('{last}', String(page.first + page.count)).replace('{count}', String(tray.books.length));
    drawTrayCaption(this.captionCanvas, caption === this.labels.trayCaption ? trayCaption(SHELF_TITLES[tray.section], page, tray.books.length) : caption);
    this.captionTexture!.needsUpdate = true;
    objects.tray.group.visible = true; objects.tray.books.visible = true;
    objects.dials.visible = false;
    objects.trayLabel.geometry.setDrawRange(6, 6);
    objects.turners.previous.visible = tray.page > 0;
    objects.turners.next.visible = tray.page < tray.pages.length - 1;
    this.state.tray = tray.section; this.state.trayPage = tray.page; this.state.trayPages = tray.pages.length;
    // A shown book on this page stands out of the tray's row, lit and labelled, as it would on its shelf.
    const mark = this.markTarget();
    if (mark >= TRAY_TARGET) this.startSlide(mark);
    if (this.marked >= 0) this.showLabel(true);
  }

  /** Writes tray book `k`'s matrix: risen by the tray's rise, slid forward by `slide` (0..1) of TRAY.slide. */
  private writeTrayBook(k: number, slide: number, hidden = false): void {
    const objects = this.objects, tray = this.trayState;
    if (!objects || !tray) return;
    const cell = tray.pages[tray.page].cells[k];
    if (!cell) return;
    const slot = objects.articleSlots[tray.books[cell.index]], m = this.temp.m;
    if (hidden || (this.taken?.cell === k && this.taken.index === tray.books[cell.index])) m.makeScale(0, 0, 0);
    else {
      trayMatrix(cell, slot, TRAY.slide * slide, m);
      // Rising out of the trough as the tray comes: from below the desk top.
      const rise = tray.rise * tray.rise * (3 - 2 * tray.rise);
      m.elements[14] -= (1 - rise) * (slot.height + TRAY.floor + 0.04);
    }
    objects.tray.books.setMatrixAt(k, m);
  }

  private updateTray(dt: number): void {
    const objects = this.objects, tray = this.trayState;
    if (!objects) return;
    // The tray's books are lit where the desk stands in the room.
    if (tray) {
      const { m } = this.temp;
      objects.tray.books.updateMatrix();
      m.copy(this.deskToRoom()).multiply(objects.tray.books.matrix);
      (objects.tray.material.uniforms.uToRoom.value as Matrix4).copy(m);
    }
    if (!tray || tray.rise >= 1) return;
    tray.rise = this.motion ? Math.min(1, tray.rise + dt / TRAY_RISE) : 1;
    for (let k = 0; k < tray.pages[tray.page].count; k++) this.writeTrayBook(k, this.traySlides[k]);
    objects.tray.books.instanceMatrix.needsUpdate = true;
  }

  /** The desk's frame in the room's (the desk materials' uToRoom). */
  private deskToRoom(): Matrix4 { return this.objects!.deskMaterials[0].uniforms.uToRoom.value as Matrix4; }

  /** What can be pressed right now: the devices without the tray, the page turners with it, the tray only when risen. */
  private syncTargets(): void {
    const objects = this.objects;
    if (!objects) return;
    const tray = !!this.trayState;
    DESK_CONTROLS.forEach((control, index) => {
      const hit = objects.deskHits[index] as unknown as { pointerEvents?: string };
      const live = control.kind === 'section' ? !tray
        : control.kind === 'tray-previous' ? tray && objects.turners.previous.visible
        : control.kind === 'tray-next' ? tray && objects.turners.next.visible : true;
      const wanted = live ? 'auto' : 'none';
      if (hit.pointerEvents !== wanted) hit.pointerEvents = wanted;
    });
    const books = objects.tray.books as unknown as { pointerEvents?: string };
    const wanted = tray ? 'auto' : 'none';
    if (books.pointerEvents !== wanted) books.pointerEvents = wanted;
  }

  // ---------------------------------------------------------------- facing and the desk

  private updateFacing(dt: number): void {
    const objects = this.objects;
    if (!objects || this.frame.configuration !== 'inside') { this.state.faced = null; return; }
    const { v, m } = this.temp;
    this.options.view.getWorldDirection(v);
    objects.room.updateMatrixWorld();
    m.copy(objects.room.matrixWorld).invert();
    v.transformDirection(m);
    const faced = facedSection(v.x, v.z);
    this.state.faced = faced;
    // The shelf the visitor last looked at, not down at the desk (which stands before another section): the one the
    // desk's List and tray mean.
    if (v.y > SHELF_GAZE && faced) this.shelfFaced = faced;
    const wanted = faced ?? this.spineSection;
    if (wanted && wanted !== this.spineSection) {
      this.spineDue += dt;
      if (this.spineDue > 0.2 || !this.spineSection) this.drawSpines(wanted);
    } else this.spineDue = 0;
  }

  private drawSpines(section: EncyclopediaShelf): void {
    const objects = this.objects;
    if (!objects) return;
    this.spineSection = section; this.spineDue = 0;
    const titles: string[] = [];
    for (const slot of objects.articleSlots) if (slot.section === section && slot.article) titles[slot.rank] = slot.article.title;
    drawSpines(this.spineCanvas, titles.map((title) => title ?? ''));
    this.spineTexture!.needsUpdate = true;
    objects.bookMaterial.uniforms.uFaced.value = SECTION_SIDES[section];
  }

  private hotDesk(index: number): void {
    const objects = this.objects;
    if (!objects) return;
    const glow = objects.deskGlow;
    glow.visible = index >= 0 && this.state.browsing;
    if (!glow.visible) return;
    const hit = objects.deskHits[index], place = this.deskPlaces[index] ?? hit.position;
    glow.position.set(place.x, place.y, 0.009);
    const geometry = hit.geometry as unknown as { parameters: { width: number; height: number } };
    glow.scale.set(geometry.parameters.width + 0.02, geometry.parameters.height + 0.02, 1);
  }

  private press(control: DeskControl): void {
    // Exit VR is always honoured; the rest wait for the room to be still.
    if (control.kind === 'exit') { this.options.onExitVR?.(); return; }
    if (!this.state.browsing) return;
    if (control.kind === 'section') { if (!this.trayState) this.face(control.section); }
    else if (control.kind === 'list') this.options.onList?.(this.shelfFaced ?? this.state.faced ?? sectionAtSide(this.facingSide));
    else if (control.kind === 'tray') { if (this.trayState) this.closeTray(); else this.openTray(); }
    else if (control.kind === 'tray-previous') this.turnTrayPage(-1);
    else if (control.kind === 'tray-next') this.turnTrayPage(1);
    else this.options.onReturnToAtlas?.();
  }

  stats(): { drawCalls: number; triangles: number; books: number; articles: number } {
    const o = this.objects;
    if (!o) return { drawCalls: 0, triangles: 0, books: 0, articles: 0 };
    const books = o.articles.count + o.volumes.count + (this.trayState ? o.tray.books.count : 0);
    return { drawCalls: o.counts.meshes + 2 + 3, triangles: o.counts.triangles + books * 8, books, articles: o.articles.count };
  }

  dispose(): void {
    this.disposed = true;
    this.stopListening();
    this.options.view.remove(this.fade);
    this.fade.geometry.dispose(); this.fadeMaterial.dispose();
    const objects = this.objects;
    if (objects) {
      for (const geometry of objects.geometries) geometry.dispose();
      for (const material of objects.materials) material.dispose();
    }
    for (const texture of this.ownedTextures) texture.dispose();
    this.readingBook?.dispose();
    this.readingBook = null;
    for (const entity of this.entities) entity.dispose();
    this.root?.dispose();
    this.entities = []; this.root = null; this.objects = null;
  }
}

const ROOM_FACADE = 3.5;
/** The book label's place between a shelved book and the eyes, and its half height (library-scene.ts, 0.46 m wide). */
const LABEL_TOWARD_EYES = 0.4;
const LABEL_HALF_HEIGHT = (0.46 * 224) / 768 / 2;
/** The articles instanced mesh's capacity (library-scene.ts). */
const ARTICLE_CAPACITY = 640;
/** Pointer targets at and above this are tray cells. */
const TRAY_TARGET = 100000;
/** A view this far down (the sine of its pitch: about 25 degrees) looks at the desk, not the shelves. */
const SHELF_GAZE = -0.42;
/** Seconds for the tray's books to rise into the trough. */
const TRAY_RISE = 0.3;
const UP = new Vector3(0, 1, 0);
const HELD = { a: { position: new Vector3(), quaternion: new Quaternion(), scale: new Vector3() }, b: { position: new Vector3(), quaternion: new Quaternion(), scale: new Vector3() } };
const decompose = (m: Matrix4, out: { position: Vector3; quaternion: Quaternion; scale: Vector3 }) => m.decompose(out.position, out.quaternion, out.scale);
const sectionAtSide = (side: number): EncyclopediaShelf => (Object.keys(SECTION_SIDES) as EncyclopediaShelf[]).find((shelf) => SECTION_SIDES[shelf] === side) ?? 'shared';

/** A book held open toward the eyes: its cover (+x) toward the visitor, tilted up by `pitch`, spine upright. */
function readingBasis(out: Matrix4, pitch: number): Matrix4 {
  const s = Math.sin(pitch), c = Math.cos(pitch);
  // Columns: book x -> (0, s, c), book y -> (0, c, -s), book z -> (-1, 0, 0).
  return out.set(0, 0, -1, 0, s, c, 0, 0, c, -s, 0, 0, 0, 0, 0, 1);
}
