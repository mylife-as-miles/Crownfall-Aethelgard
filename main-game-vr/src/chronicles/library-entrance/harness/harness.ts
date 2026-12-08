// Development-only harness: draws the immersive library with the Quest app's own Three from a visitor's eyes at
// the key moments, without an IWSDK World (a minimal stand-in places the entities). Each shot is rendered on
// request from the capture script: window.__library.shot(name) returns the draw calls and triangles.
import {
  CanvasTexture, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene, SRGBColorSpace, TextureLoader, WebGLRenderer,
  type Object3D,
} from '@iwsdk/core';
import type { World, Entity } from '@iwsdk/core';
import { getEncyclopedia, loadEncyclopediaArticle, ENCYCLOPEDIA_LOCKED } from '../../../../../shared/chronicles/encyclopedia/catalogue';
import { CHRONICLES_CONTENT_POLICY, getCanonMarker } from '../../../../../shared/chronicles/status';
import { ENCYCLOPEDIA_SHELVES } from '../../../../../shared/chronicles/encyclopedia/catalogue';
import { createImmersiveLibraryEntrance, type ImmersiveLibrary } from '../immersive-library';
import { LIBRARY, type LibraryPosture } from '../plan';
import { DESK_CONTROLS, sectionToRoom, type BookSlot } from '../room';
import { hardToPoint } from '../targeting';
import { Vector3 } from '@iwsdk/core';
import type { EncyclopediaShelf } from '../../../../../shared/chronicles/encyclopedia/types';

const WIDTH = 800, HEIGHT = 600;
const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(WIDTH, HEIGHT);
renderer.setPixelRatio(1);
renderer.outputColorSpace = SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const scene = new Scene();
const camera = new PerspectiveCamera(90, WIDTH / HEIGHT, 0.02, 200);
scene.add(camera);

const entity = (object: Object3D): Entity => ({ object3D: object, addComponent() { return this; }, dispose() { object.removeFromParent(); } }) as unknown as Entity;
const world = {
  renderer,
  createTransformEntity(object: Object3D, options?: { parent?: Entity }) {
    (options?.parent?.object3D ?? scene).add(object);
    return entity(object);
  },
} as unknown as World;

const catalogue = getEncyclopedia(CHRONICLES_CONTENT_POLICY, ENCYCLOPEDIA_LOCKED);
const items = ENCYCLOPEDIA_SHELVES.flatMap((shelf) => catalogue.shelf(shelf));
const cues: string[] = [];
let library: ImmersiveLibrary;

// A stand-in for the reader: the projected desktop screen at its normal place.
function readerQuad(): Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 1280; canvas.height = 720;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#ece0c4'; g.fillRect(0, 0, 1280, 720);
  g.fillStyle = '#3a2a18'; g.fillRect(0, 0, 1280, 70);
  g.fillStyle = '#efe3c8'; g.font = '600 34px Georgia, serif'; g.fillText('The Chronicles Library  ›  Aethelgard', 40, 47);
  g.fillStyle = '#2a2119'; g.font = '600 52px Georgia, serif'; g.fillText('Aethelgard, the Blood-Throne', 80, 170);
  g.font = '28px Georgia, serif';
  for (let i = 0; i < 12; i++) g.fillRect(80, 220 + i * 38, 1000 - (i % 3) * 120, 12);
  g.fillStyle = '#7a2026'; g.fillText('(placeholder for the projected reader)', 80, 690);
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace;
  const mesh = new Mesh(new PlaneGeometry(1.92, 1.08), new MeshBasicMaterial({ map: texture, toneMapped: false }));
  mesh.visible = false;
  scene.add(mesh);
  return mesh;
}
const reader = readerQuad();

const state = { posture: 'standing' as LibraryPosture };
function eye(): number { return LIBRARY.eye[state.posture]; }
function look(yawDeg: number, pitchDeg: number): void {
  camera.position.set(0, eye(), 0);
  camera.rotation.set(pitchDeg * Math.PI / 180, yawDeg * Math.PI / 180, 0, 'YXZ');
  camera.updateMatrixWorld();
}
function advance(ms: number, motion = true): void {
  let left = ms;
  while (left > 0) { const step = Math.min(50, left); library.update(step / 1000, motion); left -= step; }
}
function place(): void {
  library.place({ head: [0, eye(), 0], yaw: 0, posture: state.posture, panelDistance: 1.5, floorY: 0 });
  reader.position.set(0, eye() - 0.2, -1.5);
}

interface Shot { calls: number; triangles: number; cues: string[]; state: unknown; swatches?: unknown }
const TRAY = 100000;
type Lib = {
  hover(i: number): void; take(i: number): void; returnBook(): void; state: { browsing: boolean };
  pointerOver?(pointer: number, target: number): void; press?(control: unknown): void;
  objects: { articleSlots: BookSlot[]; room: { matrixWorld: import('@iwsdk/core').Matrix4 } };
};
const control = (kind: string) => DESK_CONTROLS.find((c) => c.kind === kind);

/** Reads the rendered colour of each faced article's bare cloth (below its lower rules, left of centre), per cloth. */
function swatches(lib: Lib, section: EncyclopediaShelf): Record<string, { n: number; rgb: number[] }> {
  const gl = renderer.getContext(), out: Record<string, { n: number; sum: number[] }> = {}, px = new Uint8Array(4 * 9);
  const v = new Vector3();
  for (const slot of lib.objects.articleSlots) {
    if (slot.section !== section || slot.level !== 'lower' || (slot.shelf !== 3 && slot.shelf !== 2)) continue;
    v.set(...sectionToRoom(slot.side, slot.x - slot.width * 0.05, slot.y + slot.height * 0.09, slot.z + 0.002)).applyMatrix4(lib.objects.room.matrixWorld).project(camera);
    if (Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.95 || v.z > 1) continue;
    const x = Math.round((v.x + 1) / 2 * WIDTH), y = Math.round((v.y + 1) / 2 * HEIGHT);
    gl.readPixels(x - 1, y - 1, 3, 3, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const entry = out[slot.cloth] ??= { n: 0, sum: [0, 0, 0] };
    for (let k = 0; k < 9; k++) { entry.sum[0] += px[k * 4]; entry.sum[1] += px[k * 4 + 1]; entry.sum[2] += px[k * 4 + 2]; }
    entry.n += 9;
  }
  return Object.fromEntries(Object.entries(out).map(([cloth, e]) => [cloth, { n: e.n / 9, rgb: e.sum.map((c) => Math.round(c / e.n)) }]));
}

async function shot(name: string): Promise<Shot> {
  cues.length = 0;
  reader.visible = false;
  state.posture = name.includes('seated') ? 'seated' : 'standing';
  place();
  const lib = library as unknown as Lib;
  const enterAt = (ms: number, shelf: EncyclopediaShelf = 'aethelgard') => { library.enter('gentle', shelf); advance(ms); };
  const tray = () => { look(0, -2); advance(50); lib.press!(control('tray')); advance(600); };
  const zoomed = (fov: number) => {
    camera.fov = fov; camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    camera.fov = 90; camera.updateProjectionMatrix();
    const info = renderer.info.render;
    return { calls: info.calls, triangles: info.triangles, cues: [...cues], state: { ...library.state } };
  };
  switch (name) {
    case 'dim': enterAt(150); look(0, 3); break;
    case 'doors': enterAt(499); look(0, 6); break;
    case 'opening': enterAt(1050); look(0, 6); break;
    case 'open': enterAt(1495); look(0, 6); break;
    case 'fade': enterAt(1560); look(0, 6); break;
    case 'inside-reader': enterAt(4000); reader.visible = true; look(0, -2); break;
    case 'inside-ahead': case 'inside-seated': enterAt(4000); look(0, 2); break;
    case 'inside-left': enterAt(4000); look(70, 8); break;
    case 'inside-right': enterAt(4000); look(-110, 5); break;
    case 'inside-up': enterAt(4000); look(-20, 52); break;
    case 'inside-back': enterAt(4000); look(180, 4); break;
    case 'hover': {
      enterAt(4000); look(0, -4); advance(400);
      lib.hover(9); break;
    }
    case 'desk': enterAt(4000); look(-48, -38); advance(400); break;
    case 'zoom': {
      enterAt(4000); look(-2, 1); advance(400); lib.hover(9);
      camera.fov = 30; camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      camera.fov = 90; camera.updateProjectionMatrix();
      const info = renderer.info.render;
      return { calls: info.calls, triangles: info.triangles, cues: [...cues], state: { ...library.state } };
    }
    case 'take': { enterAt(4000); look(0, -12); advance(300); lib.take(9); advance(1000); break; }
    // The pointed-at spine slides out of its row (through the pointer path, as a hand ray drives it).
    case 'hover-side': case 'hover-side-none': case 'hover-slide': case 'hover-none': {
      // The eye-level article nearest straight ahead, seen a little from the side so its slide shows.
      enterAt(4000); look(0, 0); advance(300);
      const ahead = lib.objects.articleSlots.reduce((best, slot, i) => slot.section === 'aethelgard' && slot.level === 'lower' && slot.shelf === 3
        && (best < 0 || Math.abs(slot.x - 0.12) < Math.abs(lib.objects.articleSlots[best].x - 0.12)) ? i : best, -1);
      lib.pointerOver!(7, name === 'hover-slide' || name === 'hover-side' ? ahead : -1); advance(250);
      if (name.startsWith('hover-side')) {
        // From beside the row (not a visitor's view: the visitor never moves), so the 4 cm slide shows in profile.
        const p = new Vector3(...sectionToRoom(lib.objects.articleSlots[ahead].side, lib.objects.articleSlots[ahead].x, 0, 0)).applyMatrix4(lib.objects.room.matrixWorld);
        camera.position.set(p.x - 0.55, 1.55, p.z + 0.45);
        camera.lookAt(p.x, 1.45, p.z); camera.updateMatrixWorld();
        return zoomed(40);
      }
      look(-3, -4); return zoomed(16);
    }
    case 'tray-top': {
      enterAt(4000); advance(300); tray();
      // From above the desk, looking straight down at its top (a check of the layout, not a visitor's view).
      camera.position.set(0.5, 2.1, -0.25); camera.rotation.set(-Math.PI / 2, 0, 0, 'YXZ'); camera.updateMatrixWorld();
      return zoomed(50);
    }
    case 'tray': { enterAt(4000); advance(300); tray(); look(-52, -42); break; }
    case 'tray-near': { enterAt(4000); advance(300); tray(); look(-58, -48); return zoomed(55); }
    case 'tray-hover': { enterAt(4000); advance(300); tray(); lib.pointerOver!(8, TRAY + 4); advance(250); look(-58, -48); return zoomed(55); }
    case 'tray-next': { enterAt(4000); advance(300); tray(); lib.press!(control('tray-next')); advance(400); look(-58, -48); return zoomed(55); }
    case 'tray-take': { enterAt(4000); advance(300); tray(); lib.take(TRAY + 4); advance(500); look(-30, -34); break; }
    case 'tray-reading': { enterAt(4000); advance(300); tray(); reader.visible = true; lib.take(TRAY + 4); advance(2400); look(-14, -18); break; }
    case 'shelf-gap': { enterAt(4000); advance(300); tray(); look(-2, 1); return zoomed(30); }
    case 'swatch': {
      const all: Record<string, unknown> = {};
      for (const shelf of ['aethelgard', 'korvenia', 'solforiz', 'kwind-09', 'shared', 'sources'] as const) {
        enterAt(4000, shelf); look(0, -2); advance(300);
        camera.fov = 40; camera.updateProjectionMatrix();
        renderer.render(scene, camera);
        all[shelf] = swatches(lib, shelf);
      }
      camera.fov = 90; camera.updateProjectionMatrix();
      const info = renderer.info.render;
      return { calls: info.calls, triangles: info.triangles, cues: [...cues], state: { ...library.state }, swatches: all };
    }
    case 'korvenia': { enterAt(4000, 'korvenia'); look(0, -2); advance(300); return zoomed(40); }
    case 'reading': { enterAt(4000); reader.visible = true; look(-10, -16); advance(300); lib.take(9); advance(2400); break; }
    // Read where it is held (HARNESS_QUERY=read): the book open with its first spread, a leaf turning, two leaves on.
    case 'read-open': case 'read-turning': case 'read-turned': {
      type Reading = { readingBook: { reading: boolean; share: number } | null; turnPage(step: 1 | -1): void };
      const reading = lib as unknown as Reading;
      enterAt(4000); look(0, -30); advance(300); lib.take(9); advance(2400);
      for (let i = 0; i < 100 && !reading.readingBook?.reading; i++) { await new Promise((resolve) => setTimeout(resolve, 50)); advance(20); }
      advance(900);
      if (name !== 'read-open') { reading.turnPage(1); advance(name === 'read-turning' ? 300 : 800); }
      if (name === 'read-turned') { reading.turnPage(1); advance(800); }
      renderer.render(scene, camera);
      const info = renderer.info.render;
      return { calls: info.calls, triangles: info.triangles, cues: [...cues], state: { ...library.state, reading: reading.readingBook?.reading ?? false, share: reading.readingBook?.share ?? 0 } };
    }
    case 'still': library.enter('still', 'korvenia'); advance(160); look(0, 4); break;
    case 'still-done': library.enter('still', 'korvenia'); advance(1000); look(0, 4); break;
    // "Show on the shelf": from Aethelgard, a Korvenia book at eye height (the turn, half faded; then the marked spine
    // and its label), and a narrow Solforiz book that also comes to the desk's tray on its page.
    case 'show-turn': case 'show': case 'show-unlit': case 'show-still': case 'show-tray': case 'show-tray-shelf': {
      const motion = name !== 'show-still';
      library.enter(motion ? 'gentle' : 'still', 'aethelgard'); advance(4000, motion);
      const tray = name.startsWith('show-tray');
      const candidates = lib.objects.articleSlots.filter((s) => s.article && hardToPoint(s, state.posture) === tray && (tray || s.shelf === 3));
      const slot = candidates.find((s) => s.section === (tray ? 'solforiz' : 'korvenia') && s.rank > 8) ?? candidates.find((s) => s.section !== 'aethelgard')!;
      look(-30, -10);
      advance(100, motion);
      library.show(slot!.article!.id);
      if (name === 'show-turn') { advance(60, motion); look(-30, -10); break; }
      advance(motion ? 900 : 100, motion);
      if (name === 'show-tray') { look(-58, -48); return zoomed(55); }
      look(0, 2);
      // For comparison: the same frame with the shown book's light off (its slide and label kept).
      if (name === 'show-unlit') (lib as unknown as { objects: { bookMaterial: { uniforms: { uMarkGlow: { value: number } } } } }).objects.bookMaterial.uniforms.uMarkGlow.value = 0;
      return zoomed(50);
    }
  }
  renderer.render(scene, camera);
  const info = renderer.info.render;
  return { calls: info.calls, triangles: info.triangles, cues: [...cues], state: { ...library.state } };
}

async function main(): Promise<void> {
  const loader = new TextureLoader();
  library = createImmersiveLibraryEntrance(world, {
    view: camera, items, quality: 'medium',
    markerOf: (item) => getCanonMarker(item.canonStatus, CHRONICLES_CONTENT_POLICY),
    publicUrl: (path) => `/${path.replace(/^\/+/, '')}`,
    loadTexture: (url) => loader.loadAsync(url),
    onCue: (name) => cues.push(name),
    skipOnPress: false,
    ...(new URLSearchParams(location.search).has('read') ? { loadArticle: (id: string) => loadEncyclopediaArticle(id, CHRONICLES_CONTENT_POLICY, ENCYCLOPEDIA_LOCKED) } : {}),
  });
  place();
  await library.prepare();
  (window as unknown as { __library: unknown; __lib: unknown; __camera: unknown }).__lib = library;
  (window as unknown as { __camera: unknown }).__camera = camera;
  (window as unknown as { __library: unknown }).__library = { ready: true, shot, stats: () => library.stats() };
}
main().catch((error) => { (window as unknown as { __library: unknown }).__library = { ready: false, error: String(error?.stack ?? error) }; });
