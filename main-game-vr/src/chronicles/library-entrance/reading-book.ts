// The book taken in the headset's library room, read where it is held (as the desktop hall's book is: main game/src/
// chronicles/library/hall/hall-held-book.ts). Once the taken book lies open, its spread carries the article's own
// pages (shared/chronicles/encyclopedia/book-pages.ts: the reader's passages set in type), and a leaf turns between
// them: a pinch or a fingertip on the right page turns on, on the left page back. A plate under the book, "Put it
// back", returns it to its shelf. The visitor never moves; the book grows a little as it is read, so its type is
// large enough at the distance it is held, and shrinks again as it goes back.
//
// The pages sit on the open hero book (library-scene.ts, buildHeroBook) in its own frame: x out of the paper toward
// the eyes, y up, z across (the spine at z = 0, the right page toward -z, the left toward +z), in metres of the
// taken book's own size. Only the pages near the open spread are kept as textures.
import {
  CanvasTexture, Color, DoubleSide, BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, SRGBColorSpace,
} from '@iwsdk/core';
import type { Texture } from '@iwsdk/core';
import { drawTypesetPage, type TypesetBook } from '../../../../shared/chronicles/encyclopedia/book-pages';

/** A leaf's turn: the reader's own book turns one in 680 ms (FlipBook, after Proofline). */
const TURN_SECONDS = 0.68;
/** The pages are drawn unlit in the reader's own paper and ink (Proofline's leaves), untinted, so they read as clearly. */
const PAPER_TINT = new Color(1, 1, 1);
/** Where the pages lie over the hero's paper, in units of the book's thickness (the hero's own x). */
const RIGHT_X = 0.42, LEFT_X = 0.47;

export interface ReadingSize { readonly thickness: number; readonly height: number; readonly width: number }

export interface ReadingBook {
  readonly group: Group;
  /** The pressable surfaces: a page each side, and the plate. */
  readonly left: Mesh;
  readonly right: Mesh;
  readonly back: Mesh;
  /** The article's pages, opened at the title leaf and the first page; the size of the book taken. */
  open(book: TypesetBook, size: ReadingSize, kicker: string): void;
  close(): void;
  readonly reading: boolean;
  /** Turns a leaf forward or back; false at either end or while one turns. `instant` with reduced motion. */
  turn(step: 1 | -1, instant: boolean): boolean;
  /** How far through the article the open spread has come, 0 to 1. */
  readonly share: number;
  update(dt: number): void;
  dispose(): void;
}

const LEAF_VERTEX = /* glsl */ `
  uniform float uTurn;
  uniform float uCurl;
  uniform vec3 uLeaf; // x: the hinge's height above the paper, y: the leaf's length across, z: its height
  varying vec2 vUv;
  void main() {
    float s = uv.x * uLeaf.y;
    float a0 = uTurn * 3.14159265, k = uCurl;
    float a = a0 + k * uv.x;
    // The leaf rises from the right page toward the eyes and lies over on the left, its free edge lagging.
    vec2 p = abs(k) < 1e-3 ? s * vec2(sin(a0), -cos(a0))
      : (uLeaf.y / k) * vec2(cos(a0) - cos(a), sin(a0) - sin(a));
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(uLeaf.x + p.x, uv.y * uLeaf.z, p.y, 1.0);
  }
`;
const LEAF_FRAGMENT = /* glsl */ `
  uniform sampler2D uFront;
  uniform sampler2D uBack;
  uniform vec3 uTint;
  varying vec2 vUv;
  void main() {
    vec4 c = gl_FrontFacing ? texture2D(uFront, vUv) : texture2D(uBack, vec2(1.0 - vUv.x, vUv.y));
    gl_FragColor = vec4(c.rgb * uTint, 1.0);
    #include <colorspace_fragment>
  }
`;

/** A strip of the leaf: across (uv.x) in 16 steps, so it can bend. */
function leafGeometry(): BufferGeometry {
  const columns = 16, positions: number[] = [], uvs: number[] = [], index: number[] = [];
  for (let i = 0; i <= columns; i++) for (let j = 0; j <= 1; j++) { positions.push(0, 0, 0); uvs.push(i / columns, j); }
  for (let i = 0; i < columns; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    index.push(a, c, b, b, c, d);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(index);
  return geometry;
}

const canvasOf = (w: number, h: number) => { const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; return { canvas, ctx: canvas.getContext('2d')! }; };
const textureOf = (canvas: HTMLCanvasElement) => { const t = new CanvasTexture(canvas); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; };

/** The leaf facing the first page: the shelf and the subject, and the article's title. */
function drawTitleLeaf(book: TypesetBook, kicker: string): HTMLCanvasElement {
  const { width: w, height: h, scale } = book;
  const { canvas, ctx } = canvasOf(Math.round(w * scale), Math.round(h * scale));
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = '#f1e5ca';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7d6e57';
  ctx.font = `${Math.round(h * 0.016)}px Barlow, Arial, sans-serif`;
  ctx.fillText(kicker.toUpperCase(), w / 2, h * 0.36);
  ctx.fillStyle = '#2a2118';
  let size = Math.round(h * 0.045);
  ctx.font = `${size}px "Geist Serif", Georgia, serif`;
  const words = book.title.split(/\s+/u), lines: string[] = [];
  let line = '';
  for (const word of words) { const next = line ? `${line} ${word}` : word; if (ctx.measureText(next).width > w * 0.78 && line) { lines.push(line); line = word; } else line = next; }
  if (line) lines.push(line);
  if (lines.length > 3) { size = Math.round(size * 0.78); ctx.font = `${size}px "Geist Serif", Georgia, serif`; }
  lines.slice(0, 4).forEach((text, i) => ctx.fillText(text, w / 2, h * 0.44 + i * size * 1.2));
  ctx.fillStyle = '#cdb994';
  ctx.fillRect(w * 0.4, h * 0.44 + Math.min(4, lines.length) * size * 1.2, w * 0.2, 1);
  const gutter = ctx.createLinearGradient(w - 18, 0, w, 0);
  gutter.addColorStop(0, 'rgba(0,0,0,0)'); gutter.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = gutter; ctx.fillRect(w - 18, 0, 18, h);
  return canvas;
}

/** The plate under the book: "Put it back", in the desk plates' gilt on dark wood. */
function drawPlate(label: string): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(512, 128);
  ctx.fillStyle = '#2a1a10';
  ctx.beginPath(); ctx.roundRect(4, 4, 504, 120, 28); ctx.fill();
  ctx.strokeStyle = '#c99a48'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#f2d58e';
  ctx.font = `600 52px "Geist Serif", Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 68);
  return canvas;
}

export function createReadingBook(putBack: string): ReadingBook {
  const group = new Group();
  group.name = 'Library_Reading_Book';
  group.visible = false;
  // A page past the article's end: blank paper.
  const paper = canvasOf(4, 4);
  paper.ctx.fillStyle = '#f1e5ca'; paper.ctx.fillRect(0, 0, 4, 4);
  const blank = textureOf(paper.canvas);
  const pageMaterial = () => new MeshBasicMaterial({ map: blank, color: PAPER_TINT, toneMapped: false });
  const leftMaterial = pageMaterial(), rightMaterial = pageMaterial();
  const left = new Mesh(new PlaneGeometry(1, 1), leftMaterial);
  const right = new Mesh(new PlaneGeometry(1, 1), rightMaterial);
  left.name = 'Library_Reading_Left_Page'; right.name = 'Library_Reading_Right_Page';
  // Laid in the hero's frame facing +x (its paper's normal): a plane's +z turned to +x, its own x running toward -z.
  for (const page of [left, right]) { page.rotation.y = Math.PI / 2; group.add(page); }
  const leafMaterial = new ShaderMaterial({
    uniforms: { uTurn: { value: 0 }, uCurl: { value: 0 }, uLeaf: { value: [0, 1, 1] }, uFront: { value: blank }, uBack: { value: blank }, uTint: { value: PAPER_TINT } },
    vertexShader: LEAF_VERTEX, fragmentShader: LEAF_FRAGMENT, side: DoubleSide, toneMapped: false,
  });
  const leaf = new Mesh(leafGeometry(), leafMaterial);
  leaf.name = 'Library_Reading_Leaf';
  leaf.frustumCulled = false;
  leaf.visible = false;
  leaf.raycast = () => undefined;
  group.add(leaf);
  const plateTexture = textureOf(drawPlate(putBack));
  const back = new Mesh(new PlaneGeometry(1, 0.25), new MeshBasicMaterial({ map: plateTexture, transparent: true, toneMapped: false }));
  back.name = 'Library_Reading_Put_Back';
  back.rotation.y = Math.PI / 2;
  group.add(back);

  let reading: TypesetBook | null = null, kicker = '';
  let spread = 0, turning: { from: number; to: number; t: number } | null = null;
  const textures = new Map<string, Texture>();
  // Spread 0: the title leaf on the left, the first page on the right; then the pages two by two.
  const spreads = () => (reading ? 1 + Math.ceil((reading.pages.length - 1) / 2) : 0);
  const page = (index: number, side: 'left' | 'right'): Texture => {
    if (!reading) return blank;
    const key = `${index}:${side}`;
    let texture = textures.get(key);
    if (!texture) {
      if (index === -1) texture = textureOf(drawTitleLeaf(reading, kicker));
      else if (index < 0 || index >= reading.pages.length) return blank;
      else texture = textureOf(drawTypesetPage(reading, index, side));
      textures.set(key, texture);
    }
    return texture;
  };
  const leftOf = (s: number) => page(2 * s - 1, 'left');
  const rightOf = (s: number) => page(2 * s, 'right');
  const show = (s: number) => { leftMaterial.map = leftOf(s); rightMaterial.map = rightOf(s); leaf.visible = false; };
  const prune = () => {
    for (const [key, texture] of textures) {
      const index = Number(key.split(':')[0]);
      if (Math.abs(Math.floor((index + 1) / 2) - spread) > 1) { texture.dispose(); textures.delete(key); }
    }
  };
  const clearTextures = () => { for (const texture of textures.values()) texture.dispose(); textures.clear(); };
  const pose = (t: number) => {
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    leafMaterial.uniforms.uTurn.value = e;
    leafMaterial.uniforms.uCurl.value = -Math.sin(Math.PI * t) * 1.1 * Math.min(1, e * 3);
  };

  return {
    group, left, right, back,
    open(book, size, shelfKicker) {
      clearTextures();
      reading = book; kicker = shelfKicker; spread = 0; turning = null;
      const w = size.width * 0.94, h = size.height * 0.94, y = size.height / 2;
      right.scale.set(w, h, 1); right.position.set(size.thickness * RIGHT_X, y, -size.width * 0.49);
      left.scale.set(w, h, 1); left.position.set(size.thickness * LEFT_X, y, size.width * 0.49);
      leafMaterial.uniforms.uLeaf.value = [size.thickness * (RIGHT_X + 0.02), w, h];
      leaf.position.set(0, size.height * 0.03, 0);
      back.scale.setScalar(size.width * 0.62);
      back.position.set(size.thickness * RIGHT_X, -size.width * 0.12, 0);
      show(0);
      group.visible = true;
    },
    close() { reading = null; turning = null; group.visible = false; clearTextures(); show(0); },
    get reading() { return !!reading; },
    turn(step, instant) {
      if (!reading || turning) return false;
      const to = spread + step;
      if (to < 0 || to >= spreads()) return false;
      if (instant) { spread = to; show(to); prune(); return true; }
      if (step > 0) {
        leafMaterial.uniforms.uFront.value = rightOf(spread);
        leafMaterial.uniforms.uBack.value = leftOf(to);
        rightMaterial.map = rightOf(to);
        pose(0);
      } else {
        leafMaterial.uniforms.uFront.value = rightOf(to);
        leafMaterial.uniforms.uBack.value = leftOf(spread);
        leftMaterial.map = leftOf(to);
        pose(1);
      }
      leaf.visible = true;
      turning = { from: spread, to, t: 0 };
      return true;
    },
    get share() {
      if (!reading) return 0;
      return reading.pages[2 * spread + 1]?.share ?? 1;
    },
    update(dt) {
      if (!turning) return;
      turning.t = Math.min(1, turning.t + dt / TURN_SECONDS);
      pose(turning.to > turning.from ? turning.t : 1 - turning.t);
      if (turning.t < 1) return;
      spread = turning.to;
      turning = null;
      show(spread);
      prune();
    },
    dispose() {
      clearTextures();
      blank.dispose(); plateTexture.dispose();
      for (const mesh of [left, right, leaf, back]) { mesh.geometry.dispose(); (mesh.material as MeshBasicMaterial).dispose(); }
    },
  };
}
