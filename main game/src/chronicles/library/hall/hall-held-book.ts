// The book in the visitor's hands. Taken from its shelf it is a real book: boards in its own cloth, its spine
// from the atlas, a front cover tooled in gilt with its shelf's device and its title, a block of leaves; before
// the eyes its cover swings open on its hinge, a few leaves lift and turn, bending as paper does (each leaf is
// bent in the vertex shader along an arc whose curl rises and falls as it turns), and the book lies open as the
// reader's own book does: the bookplate on the left (the last leaf's back), the title page on the right, both
// painted from the same words and laid out as BookInHand lays them out. The book is then read where it is: the
// article's pages (shared/chronicles/encyclopedia/book-pages.ts) are drawn as they are needed, and one more leaf, both its sides pages, turns
// between them, bent as the opening leaves are.
import * as THREE from "three";
import { SHELF_CLOTH } from "../../../../../shared/chronicles/encyclopedia/books";
import { ENCYCLOPEDIA_COPY, SHELF_TITLES } from "../../../../../shared/chronicles/encyclopedia/interface";
import type { EncyclopediaShelf } from "../../../../../shared/chronicles/encyclopedia/types";
import { devicePath } from "../art";
import { canvasOf, SANS, SERIF, type AtlasSlot } from "./hall-art";
import { drawTypesetPage, type TypesetBook } from "../../../../../shared/chronicles/encyclopedia/book-pages";

export const LEAVES = 4;
/** A leaf's turn while the book is read: the reader's own book turns a leaf in 680 ms (FlipBook, after Proofline). */
const TURN_MS = 680;
/** The reader's book is 1.42 times as tall as it is wide (BookInHand); the book in the hands is made the same. */
export const BOOK_ASPECT = 1.42;

/** What the book's first pages say: the reader's bookplate and title page for this article (BookInHand's words). */
export interface HeldBookText {
  readonly kicker: string;
  readonly title: string;
  readonly label: string;
  readonly marker: string | null;
  readonly facts: string;
  readonly dek: string;
  readonly status: string;
  /** 0..1, the bar under the summary. */
  readonly progress: number;
  readonly read: string;
  readonly turn: string;
  readonly bookmark: string;
  readonly putBack: string;
  readonly plateHead: string;
  readonly plateName: string;
  readonly plateMark: string;
  /** The reader's page in CSS pixels, so the type is set at the size it will be on screen. */
  readonly page: { readonly width: number; readonly height: number };
}

export interface HeldBookLook {
  readonly id: string;
  readonly title: string;
  readonly shelf: EncyclopediaShelf;
  readonly cloth: string;
  readonly ink: string;
  readonly slot: AtlasSlot;
  /** Cover width (spine to fore-edge), height and thickness, metres. */
  readonly size: THREE.Vector3;
  /** Kept for the warm-up's dress; the pages are the reader's own now (`text`). */
  readonly page: number;
  /** The first pages' words; without them, blank paper and the shelf's bookplate. */
  readonly text?: HeldBookText;
}

export interface HeldBook {
  readonly group: THREE.Group;
  /** Builds the book for `look`, closed. */
  dress(look: HeldBookLook): void;
  /** Cover open 0..1; each leaf's turn 0..1. */
  pose(cover: number, leaves: readonly number[]): void;
  /** The open spread's corners, in the book's frame: for its box on screen. */
  spread(): THREE.Vector3[];
  readonly width: number;
  readonly height: number;
  /** The article's pages to read in the hands (shared/chronicles/encyclopedia/book-pages.ts), opened at the title page; null closes them again. */
  read(book: TypesetBook | null): void;
  /** Turns a leaf forward or back; false when there is none that way (or one is turning). `instant` with reduced motion. */
  turn(step: 1 | -1, now: number, instant: boolean): boolean;
  /** A leaf held by a drag: `progress` 0..1 of its turn forward or back (as Proofline's leaf follows the pointer). */
  drag(step: 1 | -1, progress: number): boolean;
  /** The dragged leaf let go: it completes its turn, or falls back. */
  release(complete: boolean, now: number): void;
  /** The open spread: 0 the bookplate and the title page, then the article's pages two by two. */
  readonly spreadIndex: number;
  readonly spreads: number;
  /** How much of the article the open spread has come to, 0 to 1. */
  readonly share: number;
  /** Each frame: a leaf turning. */
  tick(now: number): void;
  readonly materials: THREE.Material[];
  dispose(): void;
}

const LEAF_VERTEX_COMMON = /* glsl */`
attribute vec4 aLeaf; // x: turn angle (0 lying on the block, PI on the left), y: curl, z: the hinge's z, w: the leaf's length
uniform float uHinge;
uniform float uBackAll;
varying float vLeafA;
varying float vTopLeaf;`;
/** The last leaf to turn lies uppermost on the left: its back is the bookplate (mirrored, as a back is seen). */
const LEAF_FRAGMENT_COMMON = /* glsl */`
uniform sampler2D uBack;
varying float vTopLeaf;`;
const LEAF_MAP = /* glsl */`
#ifdef USE_MAP
  vec4 sampledDiffuseColor = (!gl_FrontFacing && vTopLeaf > 0.5) ? texture2D(uBack, vec2(1.0 - vMapUv.x, vMapUv.y)) : texture2D(map, vMapUv);
  diffuseColor *= sampledDiffuseColor;
#endif`;
const LEAF_NORMAL = /* glsl */`
float leafS = clamp(position.x, 0.0, aLeaf.w);
float leafA = aLeaf.x + aLeaf.y * leafS / aLeaf.w;
vec2 leafP = abs(aLeaf.y) < 1e-3 ? leafS * vec2(cos(aLeaf.x), sin(aLeaf.x))
  : aLeaf.w / aLeaf.y * vec2(sin(leafA) - sin(aLeaf.x), cos(aLeaf.x) - cos(leafA));
vec3 objectNormal = vec3(-sin(leafA), 0.0, cos(leafA));
vLeafA = leafA;
#ifdef USE_TANGENT
vec3 objectTangent = vec3(cos(leafA), 0.0, sin(leafA));
#endif`;
/** The leaf's place without its normal, for the unlit copy drawn while the book is read. */
const LEAF_POSITION = /* glsl */`
float leafS = clamp(position.x, 0.0, aLeaf.w);
float leafA = aLeaf.x + aLeaf.y * leafS / aLeaf.w;
vec2 leafP = abs(aLeaf.y) < 1e-3 ? leafS * vec2(cos(aLeaf.x), sin(aLeaf.x))
  : aLeaf.w / aLeaf.y * vec2(sin(leafA) - sin(aLeaf.x), cos(aLeaf.x) - cos(leafA));
vLeafA = leafA;`;
/** The layer the book being read is drawn on, after the hall's finish, so its pages keep the reader's own paper and ink. */
export const READ_LAYER = 3;
const LEAF_BEGIN = /* glsl */`vec3 transformed = vec3(uHinge + leafP.x, position.y, aLeaf.z + leafP.y);
vTopLeaf = (gl_InstanceID == ${LEAVES - 1} || uBackAll > 0.5) ? 1.0 : 0.0;`;

/** Paper with faint ruled writing, for the leaves that turn (both sides). */
function leafCanvas(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(256, 384);
  ctx.fillStyle = "#efe3c6";
  ctx.fillRect(0, 0, 256, 384);
  const edge = ctx.createRadialGradient(128, 192, 120, 128, 192, 260);
  edge.addColorStop(0, "rgba(120,80,30,0)");
  edge.addColorStop(1, "rgba(120,80,30,0.22)");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, 256, 384);
  let s = 7;
  const random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  ctx.fillStyle = "rgba(60,40,24,0.42)";
  for (let y = 44; y < 350; y += 11) {
    let x = 30;
    while (x < 222) {
      const w = 6 + random() * 22;
      if (x + w > 226) break;
      ctx.fillRect(x, y, w, 2.2);
      x += w + 4 + random() * 3;
    }
  }
  ctx.fillStyle = "rgba(150,40,30,0.75)";
  ctx.fillRect(30, 38, 16, 16);
  return canvas;
}

/** The front cover: cloth, a gilt double rule with corner pieces, the shelf's device and the title in gilt. */
function drawCover(look: HeldBookLook): HTMLCanvasElement {
  const w = 512, h = Math.round((w * look.size.y) / look.size.x);
  const { canvas, ctx } = canvasOf(w, h);
  const [, , deep] = SHELF_CLOTH[look.shelf];
  const cloth = ctx.createLinearGradient(0, 0, w, h);
  cloth.addColorStop(0, look.cloth);
  cloth.addColorStop(1, deep);
  ctx.fillStyle = cloth;
  ctx.fillRect(0, 0, w, h);
  let s = 11;
  const random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = random() < 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.06)";
    ctx.fillRect(random() * w, random() * h, 1 + random() * 3, 1);
  }
  const gilt = ctx.createLinearGradient(0, 0, w, h);
  gilt.addColorStop(0, "#f2d58e");
  gilt.addColorStop(0.5, "#c99a48");
  gilt.addColorStop(1, "#ecc77c");
  ctx.strokeStyle = gilt;
  ctx.lineWidth = 5;
  ctx.strokeRect(26, 26, w - 52, h - 52);
  ctx.lineWidth = 2;
  ctx.strokeRect(40, 40, w - 80, h - 80);
  ctx.fillStyle = gilt;
  for (const [x, y] of [[40, 40], [w - 40, 40], [40, h - 40], [w - 40, h - 40]]) {
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  const size = w * 0.4;
  ctx.translate(w / 2 - size / 2, h * 0.5 - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = gilt;
  ctx.lineWidth = 1.25;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(devicePath(look.shelf)));
  ctx.restore();
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.5, size * 0.62, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = gilt;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let font = 46;
  ctx.font = `${font}px ${SERIF}`;
  const lines = wrap(ctx, look.title, w - 120);
  while (lines.length > 3 && font > 26) { font -= 4; ctx.font = `${font}px ${SERIF}`; lines.splice(0, lines.length, ...wrap(ctx, look.title, w - 120)); }
  lines.slice(0, 3).forEach((line, index) => ctx.fillText(line, w / 2, h * 0.16 + index * font * 1.12));
  ctx.font = `600 20px ${SERIF}`;
  ctx.fillText(SHELF_TITLES[look.shelf].toUpperCase(), w / 2, h * 0.86);
  return canvas;
}

/** The inside of the front board: a marbled endpaper in the shelf's cloth and a brown. */
function drawEndpaper(look: HeldBookLook): HTMLCanvasElement {
  const w = 512, h = Math.round((w * look.size.y) / look.size.x);
  const { canvas, ctx } = canvasOf(w, h);
  ctx.fillStyle = "#d9c79f";
  ctx.fillRect(0, 0, w, h);
  let s = 23;
  const random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const [base] = SHELF_CLOTH[look.shelf];
  // A combed marbling: fine wavy veins in the shelf's cloth and a brown, across the sheet.
  ctx.lineWidth = 2;
  for (let row = 0; row < h; row += 7) {
    ctx.strokeStyle = row % 21 === 0 ? `${base}66` : "rgba(110,80,46,0.22)";
    ctx.beginPath();
    const phase = random() * Math.PI * 2, amplitude = 3 + random() * 4;
    for (let x = 0; x <= w; x += 8) ctx.lineTo(x, row + Math.sin(x * 0.045 + phase) * amplitude + Math.sin(x * 0.11 + row) * 1.5);
    ctx.stroke();
  }
  return canvas;
}

/** Twice the CSS pixels, so the type is crisp where the book stands before the eyes. */
const PAGE_SCALE = 2;
const PAPER = "#f1e5ca", PAPER_2 = "#e7d8b6", INK = "#2a2118", INK_2 = "#43382b", INK_3 = "#7d6e57", RULE = "#d3c19c";

/** The shelf's device on a cream disc, `size` CSS px across, as `deviceArt` draws it for the reader. */
function drawDevice(ctx: CanvasRenderingContext2D, shelf: EncyclopediaShelf, x: number, y: number, size: number) {
  const ink = SHELF_CLOTH[shelf][2];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.beginPath();
  ctx.arc(12, 12, 11.3, 0, Math.PI * 2);
  ctx.fillStyle = "#f3e9d2";
  ctx.fill();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(devicePath(shelf)));
  ctx.restore();
}

/** Letter-spaced capitals, as the reader's kickers set them. */
function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number, align: "left" | "center" = "left") {
  const upper = text.toUpperCase();
  const width = [...upper].reduce((sum, ch) => sum + ctx.measureText(ch).width + spacing, -spacing);
  let at = align === "center" ? x - width / 2 : x;
  const was = ctx.textAlign;
  ctx.textAlign = "left";
  for (const ch of upper) { ctx.fillText(ch, at, y); at += ctx.measureText(ch).width + spacing; }
  ctx.textAlign = was;
}

/** The reader's first page (BookInHand's .ob-page): kicker, title, label, years and reading time, summary, progress and the ways in. */
function drawTitlePage(look: HeldBookLook): HTMLCanvasElement {
  const text = look.text;
  const pw = text?.page.width ?? 331, ph = text?.page.height ?? 471;
  const { canvas, ctx } = canvasOf(Math.round(pw * PAGE_SCALE), Math.round(ph * PAGE_SCALE));
  ctx.scale(PAGE_SCALE, PAGE_SCALE);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, pw, ph);
  // The gutter's shadow along the spine.
  const gutter = ctx.createLinearGradient(0, 0, 14, 0);
  gutter.addColorStop(0, "rgba(0,0,0,0.22)");
  gutter.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gutter;
  ctx.fillRect(0, 0, 14, ph);
  if (!text) return canvas;
  const left = 24, width = pw - 48;
  ctx.textBaseline = "alphabetic";
  let y = 22;
  // Kicker: the device and SHELF · SUBJECT.
  drawDevice(ctx, look.shelf, left, y, 16);
  ctx.fillStyle = INK_3;
  ctx.font = `11px ${SANS}`;
  spaced(ctx, text.kicker, left + 23, y + 12, 1.3);
  y += 16 + 10 + 2;
  // The title.
  ctx.fillStyle = INK;
  ctx.font = `26px ${SERIF}`;
  for (const line of wrap(ctx, text.title, width).slice(0, 3)) { y += 26 * 1.12; ctx.fillText(line, left, y - 6); }
  y += 10;
  // Label and marker.
  ctx.font = `12px ${SANS}`;
  let x = left;
  const chip = (label: string, fill: string | null, stroke: string | null, ink: string) => {
    const w = ctx.measureText(label).width + 14;
    ctx.beginPath();
    ctx.roundRect(x, y, w, 20, 10);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.fillStyle = ink;
    ctx.fillText(label, x + 7, y + 14);
    x += w + 6;
  };
  chip(text.label, PAPER_2, null, INK_2);
  if (text.marker) chip(text.marker, null, "#b58d4f", "#8a5a1c");
  y += 20 + 10;
  ctx.fillStyle = INK_3;
  ctx.font = `12.5px ${SANS}`;
  ctx.fillText(text.facts, left, y + 12);
  y += 16 + 12;
  // The summary, up to six lines.
  ctx.fillStyle = INK_2;
  ctx.font = `15px ${SERIF}`;
  const dek = wrap(ctx, text.dek, width);
  dek.slice(0, 6).forEach((line, index) => {
    const last = index === 5 && dek.length > 6;
    ctx.fillText(last ? `${line.replace(/\s+\S*$/u, "")}…` : line, left, y + 15 + index * 22.5);
  });
  // From the foot up: the way on (the book is read here, its leaves turned), then the progress. The reader's own
  // buttons are not painted: nothing on a page in the hands is pressed.
  let foot = ph - 26;
  ctx.fillStyle = INK_3;
  ctx.font = `11px ${SANS}`;
  ctx.textAlign = "left";
  spaced(ctx, `${ENCYCLOPEDIA_COPY.turnToBegin} →`, left + width / 2, foot, 1.6, "center");
  ctx.strokeStyle = RULE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(left + width * 0.3, foot - 22);
  ctx.lineTo(left + width * 0.7, foot - 22);
  ctx.stroke();
  foot -= 40;
  ctx.font = `12px ${SANS}`;
  ctx.fillStyle = INK_3;
  ctx.fillText(text.status, left, foot);
  ctx.fillStyle = PAPER_2;
  ctx.beginPath();
  ctx.roundRect(left, foot - 21, width, 4, 2);
  ctx.fill();
  if (text.progress > 0) {
    ctx.fillStyle = "#b1302a";
    ctx.beginPath();
    ctx.roundRect(left, foot - 21, width * Math.min(1, text.progress), 4, 2);
    ctx.fill();
  }
  return canvas;
}

/** The bookplate as the reader's book shows it inside the cover (.ex-libris on the cloth). */
function drawBookplate(look: HeldBookLook): HTMLCanvasElement {
  const text = look.text;
  const pw = text ? text.page.width + 9 : 340, ph = text ? text.page.height + 12 : 483;
  const { canvas, ctx } = canvasOf(Math.round(pw * PAGE_SCALE), Math.round(ph * PAGE_SCALE));
  ctx.scale(PAGE_SCALE, PAGE_SCALE);
  ctx.fillStyle = look.cloth;
  ctx.fillRect(0, 0, pw, ph);
  const cw = pw * 0.72, ch = 22 + 64 + 10 + 12 + 6 + 26 + 21 + 14 + 18;
  const cx = (pw - cw) / 2, cy = (ph - ch) / 2;
  ctx.shadowColor = "rgba(0,0,0,0.4)";
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1;
  ctx.fillStyle = "#efe3c8";
  ctx.fillRect(cx, cy, cw, ch);
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "rgba(42,33,25,0.33)";
  ctx.lineWidth = 1;
  ctx.strokeRect(cx + 5.5, cy + 5.5, cw - 11, ch - 11);
  let y = cy + 22;
  drawDevice(ctx, look.shelf, pw / 2 - 32, y, 64);
  y += 64 + 10;
  ctx.textAlign = "center";
  ctx.fillStyle = "#6d5d44";
  ctx.font = `10px ${SANS}`;
  spaced(ctx, text?.plateHead ?? ENCYCLOPEDIA_COPY.bookplate, pw / 2, y + 10, 2, "center");
  y += 12 + 6;
  ctx.fillStyle = "#2a2119";
  ctx.font = `22px ${SERIF}`;
  ctx.fillText(text?.plateName ?? SHELF_TITLES[look.shelf], pw / 2, y + 20);
  y += 26 + 10;
  ctx.fillStyle = "rgba(42,33,25,0.33)";
  ctx.fillRect(pw / 2 - cw * 0.2, y, cw * 0.4, 1);
  y += 11;
  if (text) {
    ctx.fillStyle = "#6d5d44";
    ctx.font = `11px ${SANS}`;
    spaced(ctx, text.plateMark, pw / 2, y + 11, 0.9, "center");
  }
  ctx.textAlign = "left";
  return canvas;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const words = text.split(/\s+/u), lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export function createHeldBook(options: { atlas: THREE.Texture; manuscripts: THREE.Texture | null; anisotropy: number; lit: <T extends THREE.MeshStandardMaterial>(m: T) => T }): HeldBook {
  const group = new THREE.Group();
  group.visible = false;
  const textures: THREE.Texture[] = [];
  const canvasTexture = (canvas: HTMLCanvasElement) => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = options.anisotropy;
    textures.push(t);
    return t;
  };
  const leafTexture = canvasTexture(leafCanvas());
  const coverTexture = canvasTexture(canvasOf(4, 4).canvas);
  const endTexture = canvasTexture(canvasOf(4, 4).canvas);
  const spineTexture = options.atlas.clone();
  spineTexture.wrapS = spineTexture.wrapT = THREE.ClampToEdgeWrapping;
  textures.push(spineTexture);
  // The title page and the bookplate, painted for each book from the reader's own words (no illuminated plate: a
  // manuscript page chosen at random said nothing about the article).
  const pageTexture = canvasTexture(canvasOf(4, 4).canvas);
  const plateTexture = canvasTexture(canvasOf(4, 4).canvas);
  const cloth = options.lit(new THREE.MeshStandardMaterial({ color: 0x5a2a20, roughness: 0.72 }));
  const coverFace = options.lit(new THREE.MeshStandardMaterial({ map: coverTexture, roughness: 0.62, metalness: 0.05 }));
  const endpaper = options.lit(new THREE.MeshStandardMaterial({ map: endTexture, roughness: 0.9 }));
  const spine = options.lit(new THREE.MeshStandardMaterial({ map: spineTexture, roughness: 0.7 }));
  const block = options.lit(new THREE.MeshStandardMaterial({ color: 0xe4d6b4, roughness: 0.92 }));
  const page = options.lit(new THREE.MeshStandardMaterial({ map: pageTexture, roughness: 0.88 }));
  const hinge = { value: 0 };
  // The leaves that open the book (the last one's back is the left page), and the one leaf turned while the book is
  // read (both its sides pages). One program serves both, the same code under the same key: only uniforms differ.
  const leafMaterial = (map: THREE.Texture, back: { value: THREE.Texture }, backAll: number) => {
    const material = new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uHinge = hinge;
      shader.uniforms.uBack = back;
      shader.uniforms.uBackAll = { value: backAll };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${LEAF_VERTEX_COMMON}`)
        .replace("#include <beginnormal_vertex>", LEAF_NORMAL)
        .replace("#include <begin_vertex>", LEAF_BEGIN);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${LEAF_FRAGMENT_COMMON}`)
        .replace("#include <map_fragment>", LEAF_MAP);
    };
    material.customProgramCacheKey = () => "library-held-leaf-plate";
    return options.lit(material);
  };
  const leftPage: { value: THREE.Texture } = { value: plateTexture };
  const leaf = leafMaterial(leafTexture, leftPage, 0);
  const turningBack: { value: THREE.Texture } = { value: plateTexture };
  const turningLeaf = leafMaterial(pageTexture, turningBack, 1);
  // Read, the pages are drawn unlit and after the hall's finish (READ_LAYER): no candlelight, tone mapping, adaptation
  // or grade between the reader's paper and ink and the screen, so they read as clearly as the reader's own book.
  const basicLeaf = (map: THREE.Texture, back: { value: THREE.Texture }, backAll: number) => {
    const material = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, toneMapped: false, fog: false });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uHinge = hinge;
      shader.uniforms.uBack = back;
      shader.uniforms.uBackAll = { value: backAll };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${LEAF_VERTEX_COMMON}`)
        .replace("#include <begin_vertex>", `${LEAF_POSITION}\n${LEAF_BEGIN}`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${LEAF_FRAGMENT_COMMON}`)
        .replace("#include <map_fragment>", LEAF_MAP);
    };
    material.customProgramCacheKey = () => "library-held-leaf-read";
    return material;
  };
  const readPage = new THREE.MeshBasicMaterial({ map: pageTexture, toneMapped: false, fog: false });
  const readLeaf = basicLeaf(leafTexture, leftPage, 0);
  const readTurning = basicLeaf(pageTexture, turningBack, 1);
  const materials = [cloth, coverFace, endpaper, spine, block, page, leaf, turningLeaf, readPage, readLeaf, readTurning];
  let rightPage: THREE.Mesh | null = null;
  /** The right page's picture, on both its lit and its unlit material. */
  const setRight = (texture: THREE.Texture) => { page.map = texture; readPage.map = texture; };
  const setTurning = (texture: THREE.Texture) => { turningLeaf.map = texture; readTurning.map = texture; };

  const leafData = new Float32Array(LEAVES * 4);
  const leafAttribute = new THREE.InstancedBufferAttribute(leafData, 4);
  leafAttribute.setUsage(THREE.DynamicDrawUsage);
  const turnData = new Float32Array(4);
  const turnAttribute = new THREE.InstancedBufferAttribute(turnData, 4);
  turnAttribute.setUsage(THREE.DynamicDrawUsage);
  let parts: THREE.Mesh[] = [];
  let coverPivot = new THREE.Group();
  let leaves: THREE.InstancedMesh | null = null;
  let turner: THREE.InstancedMesh | null = null;

  // ---------------------------------------------------------------- reading: the article's pages, two by two
  let reading: TypesetBook | null = null;
  let spreadIndex = 0;
  /** A leaf turning: how far (0..1 from `from` toward `to`), where it is going (1 on, 0 back; null while dragged). */
  let turn: { from: number; to: number; p: number; target: number | null; last: number } | null = null;
  /** The pages drawn so far, a few either side of the open spread (each a canvas texture). */
  const pageTextures = new Map<string, THREE.CanvasTexture>();
  // A page past the article's end: blank paper.
  const paper = canvasOf(4, 4);
  paper.ctx.fillStyle = PAPER;
  paper.ctx.fillRect(0, 0, 4, 4);
  const blank = canvasTexture(paper.canvas);
  const spreadsOf = (book: TypesetBook | null) => (book ? 1 + Math.ceil(book.pages.length / 2) : 1);
  const textureOf = (index: number, side: "left" | "right"): THREE.Texture => {
    if (!reading || index < 0 || index >= reading.pages.length) return blank;
    const key = `${index}:${side}`;
    let texture = pageTextures.get(key);
    if (!texture) {
      texture = new THREE.CanvasTexture(drawTypesetPage(reading, index, side));
      texture.colorSpace = THREE.SRGBColorSpace;
      // Drawn at about one of its pixels to one of the screen's, so no mipmaps to soften the type.
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      pageTextures.set(key, texture);
    }
    return texture;
  };
  const leftOf = (s: number) => (s === 0 ? plateTexture : textureOf(2 * s - 2, "left"));
  const rightOf = (s: number) => (s === 0 ? pageTexture : textureOf(2 * s - 1, "right"));
  /** Only the pages near the open spread are kept on the GPU. */
  const prune = () => {
    for (const [key, texture] of pageTextures) {
      const index = Number(key.split(":")[0]), s = Math.floor(index / 2) + 1;
      if (Math.abs(s - spreadIndex) > 2) { texture.dispose(); pageTextures.delete(key); }
    }
  };
  const clearPages = () => { for (const texture of pageTextures.values()) texture.dispose(); pageTextures.clear(); };
  /** The open spread's pages: the left on the last opening leaf's back, the right on the block. */
  const showSpread = (s: number) => {
    leftPage.value = leftOf(s);
    setRight(rightOf(s));
    if (turner) turner.visible = false;
  };
  /** Read or not: the pages' materials and layer. */
  const crisp = (on: boolean) => {
    if (rightPage) { rightPage.material = on ? readPage : page; rightPage.layers.set(on ? READ_LAYER : 0); }
    if (leaves) { leaves.material = on ? readLeaf : leaf; leaves.layers.set(on ? READ_LAYER : 0); }
    if (turner) { turner.material = on ? readTurning : turningLeaf; turner.layers.set(on ? READ_LAYER : 0); }
  };
  /** Sets the leaf turning `step` from the open spread; false when there is none that way. */
  const startTurn = (step: 1 | -1, now: number): boolean => {
    if (turn || !reading || !turner) return false;
    const to = spreadIndex + step;
    if (to < 0 || to >= spreadsOf(reading)) return false;
    // Forward, the right page lifts away (its back the next left page) and the next right lies beneath it; back,
    // the left page lifts from the left (its front the last right page) and the last left lies beneath it.
    if (step > 0) { setTurning(rightOf(spreadIndex)); turningBack.value = leftOf(to); setRight(rightOf(to)); }
    else { setTurning(rightOf(to)); turningBack.value = leftOf(spreadIndex); leftPage.value = leftOf(to); }
    turner.visible = true;
    turn = { from: spreadIndex, to, p: 0, target: null, last: now };
    placeTurner(step > 0 ? 0 : 1);
    return true;
  };
  /** The turning leaf's place, as the opening leaves are placed (pose): flat on the block, or above them on the left. */
  const placeTurner = (t: number) => {
    const { x: W, z: T } = size;
    const c = board, length = W - 0.014, blockTop = T / 2 - c;
    const angle = Math.PI * (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    const curl = -Math.sin(Math.PI * t) * 1.15 * Math.min(1, angle / 0.6);
    const flat = blockTop + 0.0011, left = T / 2 + 0.0012 + LEAVES * 0.0006;
    const lift = angle / Math.PI;
    turnData[0] = Math.max(0.0005, angle);
    turnData[1] = curl;
    turnData[2] = flat + (left - flat) * lift * lift * (3 - 2 * lift);
    turnData[3] = length;
    turnAttribute.needsUpdate = true;
  };
  let size = new THREE.Vector3(0.2, 0.3, 0.04), board = 0.004;
  const clear = () => {
    for (const mesh of parts) { mesh.geometry.dispose(); mesh.removeFromParent(); }
    leaves?.dispose();
    turner?.dispose();
    turner = null;
    parts = [];
    coverPivot.removeFromParent();
  };
  const part = (geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D = group) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    parent.add(mesh);
    parts.push(mesh);
    return mesh;
  };

  return {
    group, materials,
    get width() { return size.x; },
    dress(look) {
      clear();
      // As tall for its width as the reader's book, so the two open spreads match.
      size = look.size.clone();
      size.x = size.y / BOOK_ASPECT;
      const { x: W, y: H, z: T } = size;
      board = Math.min(0.0045, T * 0.14);
      const c = board;
      cloth.color.set(look.cloth);
      coverTexture.image = drawCover(look);
      coverTexture.needsUpdate = true;
      endTexture.image = drawEndpaper(look);
      endTexture.needsUpdate = true;
      pageTexture.image = drawTitlePage(look);
      pageTexture.needsUpdate = true;
      plateTexture.image = drawBookplate(look);
      plateTexture.needsUpdate = true;
      // The back board and the spine, the spine's face from the atlas.
      part(new THREE.BoxGeometry(W, H, c).translate(0, 0, -T / 2 + c / 2), cloth);
      part(new THREE.BoxGeometry(c * 1.6, H, T).translate(-W / 2 - c * 0.8, 0, 0), cloth);
      const face = new THREE.PlaneGeometry(T * 0.98, H * 0.995);
      face.rotateY(-Math.PI / 2);
      face.translate(-W / 2 - c * 1.6 - 0.0004, 0, 0);
      const uv = face.getAttribute("uv") as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, look.slot.u + uv.getX(i) * look.slot.w, look.slot.v + uv.getY(i) * look.slot.h);
      part(face, spine);
      // The block of leaves, and the title page on top of it.
      const blockDepth = T - 2 * c;
      part(new THREE.BoxGeometry(W - 0.008, H - 0.01, blockDepth).translate(0.0015, 0, 0), block);
      // The right page the size of a leaf, from the hinge, so the open spread's two pages match.
      rightPage = part(new THREE.PlaneGeometry(W - 0.014, H - 0.016).translate(-W / 2 + (W - 0.014) / 2, 0, blockDepth / 2 + 0.0006), page);
      // The front board on its hinge: the tooled cover outside, the endpaper inside.
      coverPivot = new THREE.Group();
      coverPivot.position.set(-W / 2, 0, T / 2 - c / 2);
      group.add(coverPivot);
      part(new THREE.BoxGeometry(W, H, c).translate(W / 2, 0, 0), cloth, coverPivot);
      part(new THREE.PlaneGeometry(W, H).translate(W / 2, 0, c / 2 + 0.0004), coverFace, coverPivot);
      const inside = new THREE.PlaneGeometry(W - 0.004, H - 0.004);
      inside.rotateY(Math.PI);
      part(inside.translate(W / 2, 0, -c / 2 - 0.0004), endpaper, coverPivot);
      // The leaves that turn: strips hinged at the spine, bent in the shader.
      const strip = new THREE.PlaneGeometry(W - 0.014, H - 0.016, 14, 1).translate((W - 0.014) / 2, 0, 0);
      strip.setAttribute("aLeaf", leafAttribute);
      leaves = new THREE.InstancedMesh(strip, leaf, LEAVES);
      leaves.frustumCulled = false;
      group.add(leaves);
      parts.push(leaves);
      // The leaf turned while the book is read: the same strip, its own place.
      const turnStrip = new THREE.PlaneGeometry(W - 0.014, H - 0.016, 14, 1).translate((W - 0.014) / 2, 0, 0);
      turnStrip.setAttribute("aLeaf", turnAttribute);
      turner = new THREE.InstancedMesh(turnStrip, turningLeaf, 1);
      turner.frustumCulled = false;
      turner.visible = false;
      group.add(turner);
      parts.push(turner);
      hinge.value = -W / 2;
      this.read(null);
      this.pose(0, Array.from({ length: LEAVES }, () => 0));
    },
    get height() { return size.y; },
    read(book) {
      turn = null;
      reading = book;
      spreadIndex = 0;
      clearPages();
      showSpread(0);
      crisp(!!book);
    },
    turn(step, now, instant) {
      if (turn || !reading || !turner) return false;
      if (instant) {
        const to = spreadIndex + step;
        if (to < 0 || to >= spreadsOf(reading)) return false;
        spreadIndex = to; showSpread(to); prune(); return true;
      }
      if (!startTurn(step, now)) return false;
      turn!.target = 1;
      return true;
    },
    drag(step, progress) {
      if (!turn && !startTurn(step, performance.now())) return false;
      if (!turn || Math.sign(turn.to - turn.from) !== step) return false;
      turn.p = Math.min(1, Math.max(0, progress));
      turn.target = null;
      placeTurner(step > 0 ? turn.p : 1 - turn.p);
      return true;
    },
    release(complete, now) {
      if (!turn || turn.target !== null) return;
      turn.target = complete ? 1 : 0;
      turn.last = now;
    },
    get spreadIndex() { return spreadIndex; },
    get spreads() { return spreadsOf(reading); },
    get share() {
      if (!reading || spreadIndex === 0) return 0;
      return reading.pages[2 * spreadIndex]?.share ?? 1;
    },
    tick(now) {
      if (!turn || turn.target === null) return;
      // Toward its end at the reader's own pace (a whole leaf in 680 ms), from wherever the drag let it go.
      const step = (now - turn.last) / TURN_MS;
      turn.last = now;
      turn.p = turn.target > turn.p ? Math.min(turn.target, turn.p + step) : Math.max(turn.target, turn.p - step);
      placeTurner(turn.to > turn.from ? turn.p : 1 - turn.p);
      if (turn.p !== turn.target) return;
      if (turn.target === 1) spreadIndex = turn.to;
      turn = null;
      showSpread(spreadIndex);
      prune();
      // The next leaf either way is drawn now, not as it turns.
      if (spreadIndex + 1 < spreadsOf(reading)) { leftOf(spreadIndex + 1); rightOf(spreadIndex + 1); }
      if (spreadIndex > 1) { leftOf(spreadIndex - 1); rightOf(spreadIndex - 1); }
    },
    pose(cover, turns) {
      const { x: W, z: T } = size;
      const c = board, length = W - 0.014;
      coverPivot.rotation.y = -Math.PI * cover;
      const blockTop = T / 2 - c;
      turns.forEach((turn, i) => {
        const t = Math.min(1, Math.max(0, turn));
        const angle = Math.PI * (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
        // The free edge lags as the leaf lifts and turns, then lies flat on the left.
        const curl = -Math.sin(Math.PI * t) * 1.15 * Math.min(1, angle / 0.6);
        const flat = blockTop + 0.0008 + (LEAVES - 1 - i) * 0.0006;
        const left = T / 2 + 0.0012 + i * 0.0006;
        const lift = angle / Math.PI;
        leafData[i * 4] = Math.max(0.0005, angle);
        leafData[i * 4 + 1] = curl;
        leafData[i * 4 + 2] = flat + (left - flat) * lift * lift * (3 - 2 * lift);
        leafData[i * 4 + 3] = length;
      });
      leafAttribute.needsUpdate = true;
      if (leaves) leaves.visible = cover > 0.02;
    },
    spread() {
      const { x: W, y: H, z: T } = size;
      return [new THREE.Vector3(-W / 2 - W, -H / 2, T / 2), new THREE.Vector3(W / 2, -H / 2, T / 2), new THREE.Vector3(W / 2, H / 2, T / 2), new THREE.Vector3(-W / 2 - W, H / 2, T / 2)];
    },
    dispose() {
      clear();
      clearPages();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
