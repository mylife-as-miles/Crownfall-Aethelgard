/**
 * The per-arena film grade: a 3D LUT built in code from a handful of colourist's parameters, one set per arena (the
 * hall's four in arena.ts ARENA_LOOKS `filmGrade`, the arena look's two panorama settings in
 * main game/src/play/arena-look-settings.ts LOOK_SETTINGS `grade`).
 *
 * It refines the medieval split-tone grade each pipeline already has (postfx.ts GradeEffect, the look's grade pass),
 * it does not replace it: the LUT works on the frame as shown (display-encoded sRGB, after the tone mapping) and is
 * meant to be subtle, a temperature, a split tone, a gentle contrast and a few hue moves that give each kingdom its
 * film stock. The moments' grades (moments/) are applied after it, so a spell's darkness or a blow's black and white
 * still reads on top.
 *
 * No three.js here, so the node tests reach it (shared/play/arena-grade.test.ts), and the same function writes the
 * committed .cube files (web/src/scene/luts/, `npm run luts:arena`, scripts/build-arena-luts.ts) that a grading tool
 * can open; the test checks they match. At run time the LUT is built from these parameters directly
 * (lutTexture.ts arenaLutTexture), so nothing is fetched.
 */

/** A hue (degrees, 0 red, 120 green, 240 blue) and how much of it (0..1). */
export interface Tint { hue: number; amount: number }

/** One selective colour move: hues near `hue` turn by `shift` degrees and gain `saturation` (a factor minus one). */
export interface HueMove { hue: number; width: number; shift: number; saturation: number }

export interface GradeLut {
  /** White balance in linear light: + warmer (more red, less blue), - cooler. About -0.3..0.3. */
  temperature: number;
  /** + magenta, - green. */
  tint: number;
  /** Split tone: a luminance-neutral push of this hue into the shadows, and of that one into the highlights. */
  shadows: Tint;
  highlights: Tint;
  /** Where the split falls: - favours the shadows' tint, + the highlights'. */
  balance: number;
  /** A film S-curve on luminance about `pivot` (display value): 0 none, 0.1 gentle. */
  contrast: number;
  pivot: number;
  /** Overall saturation factor. */
  saturation: number;
  /** Selective hue moves, in order. */
  hues: HueMove[];
  /** How much of all this is applied (0 identity, 1 all). */
  amount: number;
}

/** The LUT size built at run time; the committed .cube files are 17 a side (CUBE_SIZE). */
export const LUT_SIZE = 33;
export const CUBE_SIZE = 17;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const luma = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const toDisplay = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);

/** A hue's chroma with no luminance of its own, so adding it moves colour and not brightness. */
function chroma(hue: number): [number, number, number] {
  const h = (((hue % 360) + 360) % 360) / 60;
  const x = 1 - Math.abs((h % 2) - 1);
  const [r, g, b] = h < 1 ? [1, x, 0] : h < 2 ? [x, 1, 0] : h < 3 ? [0, 1, x] : h < 4 ? [0, x, 1] : h < 5 ? [x, 0, 1] : [1, 0, x];
  const y = luma(r, g, b);
  return [r - y, g - y, b - y];
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d > 1e-9) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  return [(h + 360) % 360, max <= 0 ? 0 : d / max, max];
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const c = v * s, hh = (((h % 360) + 360) % 360) / 60, x = c * (1 - Math.abs((hh % 2) - 1)), m = v - c;
  const [r, g, b] = hh < 1 ? [c, x, 0] : hh < 2 ? [x, c, 0] : hh < 3 ? [0, c, x] : hh < 4 ? [0, x, c] : hh < 5 ? [x, 0, c] : [c, 0, x];
  return [r + m, g + m, b + m];
}

/** The film S-curve on one value about `pivot`: steeper through the middle, eased into black and white. */
function curve(x: number, pivot: number, contrast: number): number {
  if (contrast === 0) return x;
  const k = 1 + contrast;
  return x < pivot ? pivot * Math.pow(x / pivot, k) : 1 - (1 - pivot) * Math.pow((1 - x) / (1 - pivot), k);
}

/** The grade applied to one display-encoded colour (each 0..1). */
export function gradeColour(grade: GradeLut, r0: number, g0: number, b0: number): [number, number, number] {
  // White balance, in linear light: luminance is kept, so the temperature tints without brightening.
  let r = toLinear(r0), g = toLinear(g0), b = toLinear(b0);
  const y0 = luma(r, g, b);
  r *= 1 + 0.1 * grade.temperature + 0.02 * grade.tint;
  g *= 1 - 0.06 * grade.tint;
  b *= 1 - 0.1 * grade.temperature + 0.02 * grade.tint;
  const y1 = luma(r, g, b);
  if (y1 > 1e-9) { const k = y0 / y1; r *= k; g *= k; b *= k; }
  r = toDisplay(clamp01(r)); g = toDisplay(clamp01(g)); b = toDisplay(clamp01(b));

  // Split tone on the display value: the shadows' hue below the split, the highlights' above, luminance unchanged.
  let y = luma(r, g, b);
  const split = 0.42 + 0.18 * grade.balance;
  const low = 1 - smooth(0.0, split, y), high = smooth(split, 1.0, y);
  const cs = chroma(grade.shadows.hue), ch = chroma(grade.highlights.hue);
  // (eased in over the deepest blacks, so black stays black rather than clipping into a tinted lift)
  const ks = grade.shadows.amount * low * smooth(0.0, 0.06, y) * 0.5, kh = grade.highlights.amount * high * 0.5;
  r += cs[0] * ks + ch[0] * kh; g += cs[1] * ks + ch[1] * kh; b += cs[2] * ks + ch[2] * kh;

  // Contrast on luminance alone, so the curve does not move hue.
  y = luma(r, g, b);
  if (y > 1e-6) { const k = curve(clamp01(y), grade.pivot, grade.contrast) / y; r *= k; g *= k; b *= k; }

  // Saturation about luminance.
  y = luma(r, g, b);
  r = y + (r - y) * grade.saturation; g = y + (g - y) * grade.saturation; b = y + (b - y) * grade.saturation;

  // The selective moves, in HSV, weighted by how close a colour's hue is and how coloured it is.
  if (grade.hues.length) {
    let [h, s, v] = rgbToHsv(clamp01(r), clamp01(g), clamp01(b));
    for (const move of grade.hues) {
      const d = Math.abs(((h - move.hue + 540) % 360) - 180);
      const w = Math.exp(-(d * d) / (2 * move.width * move.width)) * smooth(0.02, 0.25, s);
      h += move.shift * w; s = clamp01(s * (1 + move.saturation * w));
    }
    [r, g, b] = hsvToRgb(h, s, v);
  }

  const a = grade.amount;
  return [clamp01(r0 + (clamp01(r) - r0) * a), clamp01(g0 + (clamp01(g) - g0) * a), clamp01(b0 + (clamp01(b) - b0) * a)];
}

/** The LUT as RGB triples, red fastest then green then blue (the .cube order and a 3D texture's). */
export function buildLut(grade: GradeLut, size = LUT_SIZE): Float32Array {
  const data = new Float32Array(size * size * size * 3), n = size - 1;
  let i = 0;
  for (let b = 0; b < size; b++) for (let g = 0; g < size; g++) for (let r = 0; r < size; r++) {
    const [x, y, z] = gradeColour(grade, r / n, g / n, b / n);
    data[i++] = x; data[i++] = y; data[i++] = z;
  }
  return data;
}

/** The LUT as an Adobe/Resolve .cube file. */
export function lutToCube(grade: GradeLut, title: string, size = CUBE_SIZE): string {
  const data = buildLut(grade, size), lines = [
    `TITLE "${title}"`,
    "# Crownfall arena grade, built by scripts/build-arena-luts.ts from web/src/scene/arenaGrade.ts. Do not edit by hand.",
    "# Input and output: display-encoded sRGB (after tone mapping).",
    `LUT_3D_SIZE ${size}`, "DOMAIN_MIN 0 0 0", "DOMAIN_MAX 1 1 1",
  ];
  for (let i = 0; i < data.length; i += 3) lines.push(`${data[i].toFixed(5)} ${data[i + 1].toFixed(5)} ${data[i + 2].toFixed(5)}`);
  return lines.join("\n") + "\n";
}
