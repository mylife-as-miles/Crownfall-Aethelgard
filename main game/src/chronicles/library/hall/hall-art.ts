// Pictures the library's hall draws on its surfaces, made on canvases from the library's own data: every
// book's spine (its cloth, spine style, title and its shelf's device, as the bookcase draws it) packed into
// one atlas; the name cut into the frieze; the brass plaque of each shelf; the paper labels under the runs.
// Nothing is fetched. CPU work only: the hall turns these into textures when it is built.
import { bookLook, seeded, SHELF_CLOTH } from "../../../../../shared/chronicles/encyclopedia/books";
import type { EncyclopediaShelf, EncyclopediaSummary } from "../../../../../shared/chronicles/encyclopedia/types";
import { devicePath } from "../art";

export const SERIF = `"Geist Serif", Georgia, serif`;
export const SANS = `Barlow, Arial, sans-serif`;

/** Where a book's spine lies in the atlas, in UV units (origin bottom-left, as WebGL samples it). */
export interface AtlasSlot { readonly u: number; readonly v: number; readonly w: number; readonly h: number }

export interface SpineAtlas {
  readonly canvas: HTMLCanvasElement;
  readonly slots: ReadonlyMap<string, AtlasSlot>;
  /** A plain cloth swatch per shelf, for a book the atlas has no room for. */
  readonly fallback: ReadonlyMap<EncyclopediaShelf, AtlasSlot>;
  /** Unlettered archive volumes, for the shelves around the catalogue's books. */
  readonly volumes: readonly AtlasSlot[];
  /** The catalogue it was drawn from. */
  readonly key: string;
}

const ATLAS = 2048;
const PAD = 3;
const lastWord = (title: string) => title.replace(/^(the|a|an)\s+/iu, "");

/** Fonts the hall writes with, loaded before anything is drawn (falls back silently). */
export async function loadHallFonts(): Promise<void> {
  try {
    await Promise.all([document.fonts.load(`40px ${SERIF}`), document.fonts.load(`600 20px ${SANS}`)]);
  } catch { /* the fallback faces draw instead */ }
}

const devicePaths = new Map<EncyclopediaShelf, Path2D>();
const deviceOf = (shelf: EncyclopediaShelf) => {
  let path = devicePaths.get(shelf);
  if (!path) devicePaths.set(shelf, (path = new Path2D(devicePath(shelf))));
  return path;
};

/** A shelf's device on a cream disc, `size` pixels across, as `deviceArt` draws it for the DOM. */
export function drawDevice(ctx: CanvasRenderingContext2D, shelf: EncyclopediaShelf, cx: number, cy: number, size: number, ink = SHELF_CLOTH[shelf][2]): void {
  const scale = size / 24;
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.arc(12, 12, 11.3, 0, Math.PI * 2);
  ctx.fillStyle = "#f3e9d2";
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.3)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(deviceOf(shelf));
  ctx.restore();
}

/** One spine at (x, y), `w` by `h` pixels: as the bookcase's Spine component draws it. */
function drawSpine(ctx: CanvasRenderingContext2D, item: EncyclopediaSummary, x: number, y: number): void {
  const look = bookLook(item);
  const { width: w, height: h, cloth, ink, style } = look;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = cloth;
  ctx.fillRect(x, y, w, h);
  // The weave of the cloth.
  ctx.fillStyle = weavePattern(ctx);
  ctx.fillRect(x, y, w, h);
  // The round of the spine: light from the left, shade to the right, as on the shelf.
  const round = ctx.createLinearGradient(x, 0, x + w, 0);
  round.addColorStop(0, "rgba(255,255,255,0.10)");
  round.addColorStop(0.3, "rgba(255,255,255,0.12)");
  round.addColorStop(0.55, "rgba(0,0,0,0)");
  round.addColorStop(1, "rgba(0,0,0,0.32)");
  ctx.fillStyle = round;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "rgba(255,255,255,0.1)";
  ctx.fillRect(x, y, w, 2);
  // Bands, a paper label, or a foil ornament.
  if (style === "bands") {
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = ink;
    for (const top of [y + 22, y + h - 38 - 9]) { ctx.fillRect(x, top, w, 2); ctx.fillRect(x, top + 7, w, 2); }
    ctx.globalAlpha = 1;
  }
  const deviceSize = Math.min(18, w - 10);
  const titleTop = y + 12 + (style === "bands" ? 34 : 0) + (style === "label" ? 10 : 0);
  const titleBottom = y + h - 10 - deviceSize - 8 - (style === "foil" ? 20 : 0) - (style === "label" ? 10 : 0) - (style === "bands" ? 30 : 0);
  let titleInk = ink;
  if (style === "label") {
    ctx.fillStyle = "#efe3c8";
    ctx.fillRect(x + 4, titleTop - 8, w - 8, titleBottom - titleTop + 16);
    ctx.strokeStyle = "rgba(0,0,0,0.18)";
    ctx.strokeRect(x + 4.5, titleTop - 7.5, w - 9, titleBottom - titleTop + 15);
    titleInk = "#2a2119";
  }
  if (style === "foil") {
    ctx.fillStyle = look.light ? "#7a5a1c" : "#e6c46e";
    ctx.font = `11px ${SERIF}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("◆", x + w / 2, y + h - 10 - deviceSize - 8 - 8);
  }
  // The title, down the spine.
  const title = lastWord(item.title);
  const room = titleBottom - titleTop;
  const base = Math.max(10.5, Math.min(15, w * 0.38));
  let size = Math.max(8.5, Math.min(base, (room * (w >= 50 ? 1.9 : 1)) / (title.length * 0.5)));
  ctx.font = `${size}px ${SERIF}`;
  let text = title;
  while (ctx.measureText(text).width > room && size > 7) { size -= 0.5; ctx.font = `${size}px ${SERIF}`; }
  if (ctx.measureText(text).width > room) {
    while (text.length > 2 && ctx.measureText(`${text}…`).width > room) text = text.slice(0, -1);
    text = `${text}…`;
  }
  ctx.save();
  ctx.translate(x + w / 2, titleTop + room / 2);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = titleInk;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 0, 0);
  ctx.restore();
  // The shelf's device at the foot.
  drawDevice(ctx, item.shelf, x + w / 2, y + h - 10 - deviceSize / 2, deviceSize);
  ctx.restore();
}

/**
 * Every book in the catalogue, packed into one 2048-pixel atlas at the size the bookcase draws it (one
 * pixel a pixel), so a spine on the hall's shelves is the spine on the reader's.
 */
export function drawSpineAtlas(books: readonly EncyclopediaSummary[], key: string): SpineAtlas {
  const { canvas, ctx } = canvasOf(ATLAS, ATLAS);
  ctx.fillStyle = "#3a281a";
  ctx.fillRect(0, 0, ATLAS, ATLAS);
  const slots = new Map<string, AtlasSlot>();
  const fallback = new Map<EncyclopediaShelf, AtlasSlot>();
  const toSlot = (x: number, y: number, w: number, h: number): AtlasSlot => ({ u: x / ATLAS, v: 1 - (y + h) / ATLAS, w: w / ATLAS, h: h / ATLAS });
  // A swatch per shelf first, then the books, tallest rows packed left to right.
  let x = PAD, y = PAD;
  const shelves = Object.keys(SHELF_CLOTH) as EncyclopediaShelf[];
  for (const shelf of shelves) {
    ctx.fillStyle = SHELF_CLOTH[shelf][0];
    ctx.fillRect(x, y, 40, 240);
    fallback.set(shelf, toSlot(x + 2, y + 2, 36, 236));
    x += 40 + PAD * 2;
  }
  const rowHeight = 250 + PAD * 2;
  for (const item of books) {
    const look = bookLook(item);
    if (x + look.width + PAD > ATLAS) { x = PAD; y += rowHeight; }
    if (y + rowHeight * 2 > ATLAS) break;
    drawSpine(ctx, item, x, y);
    slots.set(item.id, toSlot(x, y, look.width, look.height));
    x += look.width + PAD * 2;
  }
  // The archive's own volumes in a row of their own at the foot.
  const volumes = drawArchiveVolumes(ctx, PAD, ATLAS - rowHeight, 48, ATLAS - PAD * 2);
  return { canvas, slots, fallback, volumes, key };
}

/**
 * A canvas of `w` by `h` pixels, drawn on the CPU: these pictures are drawn once and uploaded, and a canvas
 * the browser puts on the GPU would make every stroke and read-back a round trip.
 */
export const canvasOf = (w: number, h: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext("2d", { willReadFrequently: true })! };
};

let weave: CanvasPattern | null = null;
/** The weave of book cloth, as a small repeating tile. */
function weavePattern(ctx: CanvasRenderingContext2D): CanvasPattern {
  if (weave) return weave;
  const { canvas, ctx: tile } = canvasOf(6, 6);
  tile.strokeStyle = "rgba(255,255,255,0.07)";
  tile.beginPath(); tile.moveTo(-1, -1); tile.lineTo(7, 7); tile.moveTo(-1, 2); tile.lineTo(4, 7); tile.moveTo(2, -1); tile.lineTo(7, 4); tile.stroke();
  tile.strokeStyle = "rgba(0,0,0,0.07)";
  tile.beginPath(); tile.moveTo(7, -1); tile.lineTo(-1, 7); tile.moveTo(4, -1); tile.lineTo(-1, 4); tile.moveTo(7, 2); tile.lineTo(2, 7); tile.stroke();
  weave = ctx.createPattern(canvas, "repeat")!;
  return weave;
}

/** Box-blurs a single channel in place (three passes approximate a Gaussian). */
function blur(values: Float32Array, w: number, h: number, radius: number): void {
  const tmp = new Float32Array(values.length);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) {
      let sum = 0;
      for (let x = -radius; x <= radius; x++) sum += values[y * w + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        tmp[y * w + x] = sum / (radius * 2 + 1);
        sum += values[y * w + Math.min(w - 1, x + radius + 1)] - values[y * w + Math.max(0, x - radius)];
      }
    }
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let y = -radius; y <= radius; y++) sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        values[y * w + x] = sum / (radius * 2 + 1);
        sum += tmp[Math.min(h - 1, y + radius + 1) * w + x] - tmp[Math.max(0, y - radius) * w + x];
      }
    }
  }
}

/** A tangent-space normal map from a height field (rows run down, v up). */
function normalCanvas(height: Float32Array, w: number, h: number, strength: number): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(w, h);
  const image = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const at = (xx: number, yy: number) => height[Math.min(h - 1, Math.max(0, yy)) * w + Math.min(w - 1, Math.max(0, xx))];
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    let nx = -dx, ny = dy, nz = 1;
    const length = Math.hypot(nx, ny, nz);
    nx /= length; ny /= length; nz /= length;
    const i = (y * w + x) * 4;
    image.data[i] = (nx * 0.5 + 0.5) * 255;
    image.data[i + 1] = (ny * 0.5 + 0.5) * 255;
    image.data[i + 2] = (nz * 0.5 + 0.5) * 255;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export interface Inscription {
  /** Gilt where the letters are cut, transparent elsewhere. */
  readonly color: HTMLCanvasElement;
  /** The V of the cut, as a normal map. */
  readonly normal: HTMLCanvasElement;
  /** The text as drawn. */
  readonly text: string;
  /** Width over height of the cut field. */
  readonly aspect: number;
}

/** Letters cut into stone and gilded: the text in capitals, spaced, across a field of the given aspect. */
export function drawInscription(text: string, aspect: number): Inscription {
  const w = 2048, h = Math.round(w / aspect);
  const { canvas: maskCanvas, ctx } = canvasOf(w, h);
  const upper = text.toUpperCase();
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  let size = h * 0.62;
  const spacing = 0.28;
  const measure = () => {
    ctx.font = `${size}px ${SERIF}`;
    return [...upper].reduce((sum, letter) => sum + ctx.measureText(letter).width + size * spacing, -size * spacing);
  };
  while (measure() > w * 0.9) size -= 2;
  const total = measure();
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "middle";
  ctx.font = `${size}px ${SERIF}`;
  let x = (w - total) / 2;
  for (const letter of upper) {
    ctx.fillText(letter, x, h * 0.54);
    x += ctx.measureText(letter).width + size * spacing;
  }
  const pixels = ctx.getImageData(0, 0, w, h).data;
  const mask = new Float32Array(w * h);
  for (let i = 0; i < mask.length; i++) mask[i] = pixels[i * 4] / 255;
  const depth = mask.slice();
  blur(depth, w, h, Math.max(1, Math.round(size * 0.035)));
  // Deeper at the middle of each stroke: the V of a chisel cut.
  for (let i = 0; i < depth.length; i++) depth[i] = -Math.min(1, depth[i] * 1.6) * mask[i] - depth[i] * 0.4;
  const normal = normalCanvas(depth, w, h, 6);
  const { canvas: color, ctx: colorCtx } = canvasOf(w, h);
  const image = colorCtx.createImageData(w, h);
  for (let i = 0; i < mask.length; i++) {
    const shade = 0.82 + depth[i] * 0.25;
    image.data[i * 4] = 214 * shade;
    image.data[i * 4 + 1] = 168 * shade;
    image.data[i * 4 + 2] = 92 * shade;
    image.data[i * 4 + 3] = Math.min(255, mask[i] * 300);
  }
  colorCtx.putImageData(image, 0, 0);
  return { color, normal, text, aspect };
}

/** A brass plaque: a polished plate, a bevelled edge, the shelf's device and its name engraved and filled black. */
export function drawPlaque(shelf: EncyclopediaShelf, title: string): { color: HTMLCanvasElement; aspect: number } {
  const h = 160;
  const probe = canvasOf(8, 8).ctx;
  probe.font = `${h * 0.42}px ${SERIF}`;
  const textWidth = probe.measureText(title).width;
  const w = Math.max(400, Math.round(h * 1.15 + textWidth + h * 0.5));
  const { canvas, ctx } = canvasOf(w, h);
  const plate = ctx.createLinearGradient(0, 0, 0, h);
  plate.addColorStop(0, "#f3d692");
  plate.addColorStop(0.38, "#cfa65a");
  plate.addColorStop(0.6, "#9c7432");
  plate.addColorStop(1, "#dcb86c");
  ctx.fillStyle = plate;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#6b4a18";
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, w - 6, h - 6);
  ctx.strokeStyle = "rgba(255,240,200,0.45)";
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, w - 24, h - 24);
  // Fine brushing across the plate.
  ctx.globalAlpha = 0.06;
  for (let y = 0; y < h; y += 2) { ctx.fillStyle = y % 4 ? "#fff" : "#000"; ctx.fillRect(0, y, w, 1); }
  ctx.globalAlpha = 1;
  drawDevice(ctx, shelf, h * 0.62, h / 2, h * 0.56, "#2b1c0a");
  ctx.fillStyle = "#2b1c0a";
  ctx.font = `${h * 0.42}px ${SERIF}`;
  ctx.textBaseline = "middle";
  ctx.fillText(title, h * 1.05, h * 0.53);
  ctx.fillStyle = "rgba(251,234,192,0.35)";
  ctx.fillText(title, h * 1.05, h * 0.53 + 2);
  return { color: canvas, aspect: w / h };
}

export interface LabelCard { readonly text: string; readonly count: number; readonly width: number; readonly height: number }

/** The paper labels under the runs, as the bookcase prints them, packed in a column; returns each one's UV box. */
export function drawLabels(labels: readonly LabelCard[]): { canvas: HTMLCanvasElement; boxes: AtlasSlot[] } {
  const scale = 2, w = 1024, h = 2048, rowH = Math.max(30, ...labels.map((label) => label.height + 4)) * scale;
  const { canvas, ctx } = canvasOf(w, h);
  const boxes: AtlasSlot[] = [];
  let x = 0, y = 0;
  for (const label of labels) {
    const lw = Math.ceil(label.width * scale), lh = Math.ceil(label.height * scale);
    if (x + lw > w) { x = 0; y += rowH; }
    if (y + lh > h) break;
    const paper = ctx.createLinearGradient(0, y, 0, y + lh);
    paper.addColorStop(0, "#e9dcbc");
    paper.addColorStop(1, "#d7c59c");
    ctx.fillStyle = paper;
    ctx.fillRect(x, y, lw, lh);
    ctx.strokeStyle = "#9b845a";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, lw - 2, lh - 2);
    ctx.textBaseline = "middle";
    const type = Math.max(12.5, label.height * 0.6) * scale;
    ctx.font = `600 ${type}px ${SANS}`;
    ctx.fillStyle = "#2e2214";
    let text = label.text;
    const room = lw - 20 * scale - (label.count > 0 ? 30 * scale : 0);
    while (text.length > 3 && ctx.measureText(text).width > room) text = text.slice(0, -2).trimEnd() + "\u2026";
    ctx.fillText(text, x + 10 * scale, y + lh / 2 + 1);
    const tw = ctx.measureText(text).width;
    if (label.count > 0) {
      ctx.font = `400 ${type}px ${SANS}`;
      ctx.fillStyle = "#7a6646";
      ctx.fillText(String(label.count), x + 10 * scale + tw + 6 * scale, y + lh / 2 + 1);
    }
    boxes.push({ u: x / w, v: 1 - (y + lh) / h, w: lw / w, h: lh / h });
    x += lw + 4;
  }
  return { canvas, boxes };
}

/** A soft round glow, white, for halos and motes. */
export function drawGlow(size = 128): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(size, size);
  const glow = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  glow.addColorStop(0, "rgba(255,255,255,1)");
  glow.addColorStop(0.18, "rgba(255,255,255,0.55)");
  glow.addColorStop(0.45, "rgba(255,255,255,0.14)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

/** Tileable value noise, one channel, for the light in the air. */
export function noiseData(size = 128, seed = 7): Uint8Array {
  const data = new Uint8Array(size * size * 4);
  const lattice = (cells: number) => {
    const values = new Float32Array(cells * cells);
    let s = seed * 9301 + cells * 49297;
    for (let i = 0; i < values.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; values[i] = s / 0x7fffffff; }
    return values;
  };
  const octaves = [4, 8, 16, 32].map((cells) => ({ cells, values: lattice(cells) }));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let sum = 0, amplitude = 1, total = 0;
    for (const { cells, values } of octaves) {
      const fx = (x / size) * cells, fy = (y / size) * cells, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const at = (a: number, b: number) => values[((b % cells) * cells) + (a % cells)];
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const top = at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx, bottom = at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx;
      sum += (top * (1 - sy) + bottom * sy) * amplitude;
      total += amplitude;
      amplitude *= 0.55;
    }
    const value = Math.round((sum / total) * 255);
    const i = (y * size + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = value;
    data[i + 3] = 255;
  }
  return data;
}

/**
 * A rose window in stained glass: twelve petals in the powers' and the shared history's cloths, a ring of
 * small panes, the four powers' devices in the inner roundels, a gilt centre; leaded between every pane.
 * Colour is the light the glass passes (drawn bright; the hall shows it as emission).
 */
export function drawRoseWindow(size = 1024, glassArt?: ImageBitmap): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(size, size);
  const c = size / 2, r = size / 2 - 4;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, size, size);
  const art = () => {
    // The creator's quatrefoil glass at the heart of the window (its rows come flipped, as WebGL reads them).
    if (!glassArt) return;
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, r * 0.38, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(c, c);
    ctx.scale(1, -1);
    ctx.drawImage(glassArt, -r * 0.4, -r * 0.4, r * 0.8, r * 0.8);
    ctx.restore();
  };
  const glass = (fill: string) => {
    const g = ctx.createRadialGradient(c, c, r * 0.1, c, c, r);
    g.addColorStop(0, fill);
    g.addColorStop(1, fill);
    return g;
  };
  const lead = (width: number) => { ctx.strokeStyle = "#0b0805"; ctx.lineWidth = width; ctx.lineJoin = "round"; ctx.stroke(); };
  const shelves = Object.keys(SHELF_CLOTH) as EncyclopediaShelf[];
  const tint = (hex: string, lift: number) => {
    const n = parseInt(hex.slice(1), 16), ch = (s: number) => Math.min(255, Math.round(((n >> s) & 255) * (1 - lift) + 255 * lift));
    return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
  };
  // The outer petals.
  for (let k = 0; k < 12; k++) {
    const a0 = (k / 12) * Math.PI * 2, a1 = ((k + 1) / 12) * Math.PI * 2, mid = (a0 + a1) / 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a0) * r * 0.5, c + Math.sin(a0) * r * 0.5);
    ctx.quadraticCurveTo(c + Math.cos(a0) * r * 1.02, c + Math.sin(a0) * r * 1.02, c + Math.cos(mid) * r * 0.98, c + Math.sin(mid) * r * 0.98);
    ctx.quadraticCurveTo(c + Math.cos(a1) * r * 1.02, c + Math.sin(a1) * r * 1.02, c + Math.cos(a1) * r * 0.5, c + Math.sin(a1) * r * 0.5);
    ctx.closePath();
    ctx.fillStyle = glass(tint(SHELF_CLOTH[shelves[k % shelves.length]][k % 2 ? 1 : 0], 0.32));
    ctx.fill();
    lead(10);
    // A small pane in each petal.
    ctx.beginPath();
    ctx.arc(c + Math.cos(mid) * r * 0.76, c + Math.sin(mid) * r * 0.76, r * 0.08, 0, Math.PI * 2);
    ctx.fillStyle = "#ffe3a0";
    ctx.fill();
    lead(6);
  }
  // A ring of small panes.
  for (let k = 0; k < 24; k++) {
    const a0 = (k / 24) * Math.PI * 2, a1 = ((k + 1) / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(c, c, r * 0.5, a0, a1);
    ctx.arc(c, c, r * 0.38, a1, a0, true);
    ctx.closePath();
    ctx.fillStyle = k % 2 ? "#3c5fa8" : "#d9a640";
    ctx.fill();
    lead(6);
  }
  // The four powers' roundels round a gilt centre.
  const powers: EncyclopediaShelf[] = ["aethelgard", "korvenia", "solforiz", "kwind-09"];
  ctx.beginPath();
  ctx.arc(c, c, r * 0.38, 0, Math.PI * 2);
  ctx.fillStyle = "#2a3a6a";
  ctx.fill();
  art();
  ctx.beginPath();
  ctx.arc(c, c, r * 0.38, 0, Math.PI * 2);
  lead(8);
  powers.forEach((shelf, index) => {
    const a = (index / 4) * Math.PI * 2 - Math.PI / 4, x = c + Math.cos(a) * r * 0.22, y = c + Math.sin(a) * r * 0.22, rr = r * 0.13;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fillStyle = tint(SHELF_CLOTH[shelf][0], 0.25);
    ctx.fill();
    lead(6);
    const scale = (rr * 1.5) / 24;
    ctx.save();
    ctx.translate(x - 12 * scale, y - 12 * scale);
    ctx.scale(scale, scale);
    ctx.strokeStyle = "#ffe7a8";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke(deviceOf(shelf));
    ctx.restore();
  });
  ctx.beginPath();
  ctx.arc(c, c, r * 0.08, 0, Math.PI * 2);
  ctx.fillStyle = "#ffd36a";
  ctx.fill();
  lead(8);
  ctx.beginPath();
  ctx.arc(c, c, r, 0, Math.PI * 2);
  lead(14);
  // The glass is not even: a faint mottle.
  ctx.globalCompositeOperation = "multiply";
  const random = seeded(0x705e);
  for (let k = 0; k < 900; k++) {
    const a = random() * Math.PI * 2, d = Math.sqrt(random()) * r;
    ctx.fillStyle = `rgba(0,0,0,${0.05 + ((k * 13) % 7) / 100})`;
    ctx.beginPath();
    ctx.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, 6 + (k % 9), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
  return canvas;
}

/** Unlettered archive volumes for the shelves around the catalogue's books: gilt rules, bands, a volume number. */
export function drawArchiveVolumes(ctx: CanvasRenderingContext2D, x0: number, y0: number, count: number, width: number): AtlasSlot[] {
  const slots: AtlasSlot[] = [];
  const cloths = ["#3b2416", "#4a1d1a", "#20301f", "#2b2a3d", "#5a3a1e", "#2f1f14", "#3d3a2a", "#162a2c"];
  let x = x0;
  for (let k = 0; k < count; k++) {
    const w = 30 + ((k * 7) % 5) * 6, h = 236 - ((k * 11) % 4) * 10;
    if (x + w > x0 + width) break;
    const cloth = cloths[k % cloths.length];
    ctx.fillStyle = cloth;
    ctx.fillRect(x, y0, w, h);
    const round = ctx.createLinearGradient(x, 0, x + w, 0);
    round.addColorStop(0, "rgba(255,255,255,0.08)");
    round.addColorStop(0.35, "rgba(255,255,255,0.12)");
    round.addColorStop(1, "rgba(0,0,0,0.38)");
    ctx.fillStyle = round;
    ctx.fillRect(x, y0, w, h);
    ctx.fillStyle = "rgba(214,170,90,0.75)";
    for (const y of [y0 + 16, y0 + 40, y0 + h - 44, y0 + h - 20]) ctx.fillRect(x + 2, y, w - 4, 2);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    for (const y of [y0 + 26, y0 + h - 34]) ctx.fillRect(x, y, w, 5);
    ctx.fillStyle = k % 3 ? "#5a1a14" : "#1d1a12";
    ctx.fillRect(x + 4, y0 + 60, w - 8, 30);
    ctx.fillStyle = "rgba(226,186,110,0.9)";
    ctx.font = `600 ${Math.min(13, w * 0.42)}px ${SERIF}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"][k % 12], x + w / 2, y0 + 75);
    slots.push({ u: x / ATLAS, v: 1 - (y0 + h) / ATLAS, w: w / ATLAS, h: h / ATLAS });
    x += w + PAD * 2;
  }
  return slots;
}
