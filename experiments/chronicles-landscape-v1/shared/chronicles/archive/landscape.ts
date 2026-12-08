import { RELIEF_ASPECT, RELIEF_LANDFORMS, reliefNaturalHeightAt, type ReliefQuality } from './relief';

/** Real geometry for the Atlas; all coordinates keep the approved north-up map. */
export type AtlasShape = 'block' | 'round' | 'spire' | 'pyramid' | 'pine' | 'canopy' | 'rock';
export interface AtlasInstance {
  shape: AtlasShape;
  position: [number, number, number];
  scale: [number, number, number];
  yaw: number;
  color: string;
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function hash(x: number, y: number): number {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function noise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), u = smooth(0, 1, x - ix), v = smooth(0, 1, y - iy);
  return (hash(ix, iy) * (1 - u) + hash(ix + 1, iy) * u) * (1 - v)
    + (hash(ix, iy + 1) * (1 - u) + hash(ix + 1, iy + 1) * u) * v;
}

/** Multi-scale erosion on the existing landforms, without the archive slab's edge or text plates. */
export function atlasHeightAt(x: number, y: number): number {
  const h = reliefNaturalHeightAt(x, y);
  if (h < .0005) return h;
  const warp = noise(x * 12 + 9, y * 9 + 4) * .45;
  const a = 1 - Math.abs(noise(x * 33 + warp, y * 25 + warp) * 2 - 1);
  const b = 1 - Math.abs(noise(x * 77 + a, y * 58 + a) * 2 - 1);
  const c = noise(x * 171, y * 129) - .5;
  const d = noise(x * 323 + 9, y * 241 + 5) - .5;
  const relief = h * (.72 + .32 * a + .15 * b) + (c * .004 + d * .0014) * smooth(.001, .016, h);
  return relief + .002 * (noise(x * 21, y * 16) - .5);
}

/** Linear RGB for the desktop lit material and Quest's baked-light material. */
export function atlasTerrainColor(x: number, y: number, height: number, up: number, out: Float32Array, at: number): void {
  const grain = noise(x * 145, y * 112) * .55 + noise(x * 39 + 7, y * 30 + 11) * .45;
  const green = noise(x * 16, y * 12);
  let r = .28 + grain * .11, g = .32 + grain * .13, b = .22 + grain * .1;
  const rock = Math.max(smooth(.016, .063, height) * .8, smooth(.94, .5, up));
  r += (.43 + grain * .2 - r) * rock; g += (.46 + grain * .18 - g) * rock; b += (.43 + grain * .16 - b) * rock;
  const desert = smooth(.49, .62, x) * smooth(.42, .57, y);
  r += (.48 + grain * .18 - r) * desert; g += (.35 + grain * .14 - g) * desert; b += (.24 + grain * .12 - b) * desert;
  const basalt = desert * smooth(.022, .055, height);
  r += (.24 + grain * .12 - r) * basalt; g += (.25 + grain * .11 - g) * basalt; b += (.25 + grain * .1 - b) * basalt;
  const snow = smooth(.53, .68, x) * (1 - smooth(.27, .43, y))
    * smooth(.025 + green * .009, .053, height) * smooth(.2, .77, up);
  r += (.83 + grain * .13 - r) * snow; g += (.88 + grain * .1 - g) * snow; b += (.91 + grain * .08 - b) * snow;
  if (height < .002) {
    const shallow = smooth(-.013, .002, height);
    r = .055 + shallow * .065; g = .19 + shallow * .17; b = .24 + shallow * .15;
  }
  out[at] = r ** 2.2; out[at + 1] = g ** 2.2; out[at + 2] = b ** 2.2;
}
const cities = [[.2, .27, .065], [.81, .255, .065], [.2, .76, .095], [.775, .695, .055]] as const;
const waterPaths = RELIEF_LANDFORMS.filter((form) => form.kind === 'channel' && form.fill === 'water');
function nearWater(x: number, y: number): boolean {
  const py = y * RELIEF_ASPECT;
  for (const form of waterPaths) {
    if (form.kind !== 'channel') continue;
    for (let i = 1; i < form.path.length; i++) {
      const a = form.path[i - 1], b = form.path[i];
      const dx = b[0] - a[0], dz = (b[1] - a[1]) * RELIEF_ASPECT;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (py - a[1] * RELIEF_ASPECT) * dz) / (dx * dx + dz * dz)));
      if ((x - a[0] - dx * t) ** 2 + (py - a[1] * RELIEF_ASPECT - dz * t) ** 2 < (form.width * .8 + .0015) ** 2) return true;
    }
  }
  return false;
}
/** Instanced forests, crags and the four settlements in the existing world artwork. */
export function createAtlasInstances(quality: ReliefQuality): AtlasInstance[] {
  const result: AtlasInstance[] = [];
  let seed = 0x43524f57;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const put = (shape: AtlasShape, x: number, y: number, w: number, h: number, d: number, color: string, yaw = 0, lift = 0) => {
    result.push({ shape, position: [x - .5, atlasHeightAt(x, y) + lift, (y - .5) * RELIEF_ASPECT], scale: [w, h, d], yaw, color });
  };
  const trees = quality === 'high' ? 3600 : quality === 'medium' ? 2400 : quality === 'quest' ? 650 : 950;
  for (let i = 0; i < trees * 3; i++) {
    const x = .018 + random() * .61, y = .035 + random() * .91, h = atlasHeightAt(x, y);
    if (h < .004 || h > .055 || (x > .52 && y < .46) || nearWater(x, y)) continue;
    if (cities.some(([cx, cy, radius]) => Math.hypot(x - cx, (y - cy) * RELIEF_ASPECT) < radius)) continue;
    if (random() > .42 + noise(x * 22, y * 17) * .5) continue;
    const size = .004 + random() * .0035, tall = size * (.85 + random() * .5);
    const shade = ['#294032', '#3b5038', '#4a5c3c', '#5e6846'][Math.floor(random() * 4)];
    put(random() < .36 ? 'pine' : 'canopy', x, y, size, tall, size, shade, random() * Math.PI);
    if (result.length >= trees) break;
  }
  seed = 0x524f434b;
  const stones = quality === 'high' ? 650 : quality === 'medium' ? 420 : 180;
  for (let i = 0; i < stones; i++) {
    const x = .025 + random() * .95, y = .035 + random() * .91, height = atlasHeightAt(x, y);
    if (height < .019 || cities.some(([cx, cy, radius]) => Math.hypot(x - cx, (y - cy) * RELIEF_ASPECT) < radius)) continue;
    const size = .0015 + random() * .004;
    put('rock', x, y, size, size * (.5 + random()), size * .8, y < .35 && x > .58 ? '#9fa9a7' : '#62665b', random() * Math.PI);
  }
  // Landmarks keep the same layout when a quality level changes vegetation density.
  seed = 0x43495459;
  const castle = (cx: number, cy: number, roof: string, stone: string, scale: number) => {
    put('block', cx, cy, .024 * scale, .024 * scale, .027 * scale, stone);
    put('pyramid', cx, cy, .029 * scale, .014 * scale, .033 * scale, roof, 0, .024 * scale);
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      const x = cx + Math.cos(angle) * .032 * scale, y = cy + Math.sin(angle) * .031 * scale / RELIEF_ASPECT;
      put('round', x, y, .008 * scale, .022 * scale, .008 * scale, stone);
      put('spire', x, y, .01 * scale, .018 * scale, .01 * scale, roof, 0, .022 * scale);
      const next = angle + Math.PI / 4, mx = cx + Math.cos(angle + Math.PI / 8) * .0295 * scale;
      const my = cy + Math.sin(angle + Math.PI / 8) * .0295 * scale / RELIEF_ASPECT;
      put('block', mx, my, .026 * scale, .011 * scale, .003 * scale, stone, -angle - Math.PI / 8 - Math.PI / 2);
      for (let c = 0; c < 3; c++) {
        const t = (c + .5) / 3;
        const bx = cx + (Math.cos(angle) * (1 - t) + Math.cos(next) * t) * .032 * scale;
        const by = cy + (Math.sin(angle) * (1 - t) + Math.sin(next) * t) * .031 * scale / RELIEF_ASPECT;
        put('block', bx, by, .003 * scale, .003 * scale, .004 * scale, stone, -angle - Math.PI / 8, .011 * scale);
      }
    }
    for (let i = 0; i < 26; i++) {
      const a = random() * Math.PI * 2, r = (.042 + random() * .019) * scale;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r / RELIEF_ASPECT;
      const w = (.004 + random() * .003) * scale, h = (.004 + random() * .004) * scale;
      put('block', x, y, w, h, w * 1.3, stone, a);
      put('pyramid', x, y, w * 1.15, h * .5, w * 1.5, roof, a, h);
    }
  };
  castle(.2, .27, '#5b5065', '#b3ab8f', .83);
  castle(.81, .255, '#754d40', '#a2a39b', .9);
  for (let i = 0; i < 28; i++) {
    const x = .13 + (i % 7) * .017, y = .725 + Math.floor(i / 7) * .023, h = .007 + random() * .012;
    put('block', x, y, .012, h, .014, i % 3 ? '#62645b' : '#8b836b');
    put('block', x, y, .013, .0015, .015, '#3d4845', 0, h);
    if (i % 4 === 0) put('round', x + .003, y, .0028, .025, .0028, '#898476', 0, h);
  }
  for (let i = 0; i < 5; i++) put('block', .14 + i * .025, .85, .008, .002, .045, '#83765a');
  for (let i = 0; i < 5; i++) put('block', .19, .755, .022 - i * .003, .008, .025 - i * .003, '#a09675', 0, i * .008);
  put('round', .19, .755, .003, .024, .003, '#b3a183', 0, .04);
  for (const [x, y, scale] of [[.775, .695, 1], [.86, .84, .55]] as const) {
    for (let i = 0; i < 5; i++) put('block', x, y, (.048 - i * .008) * scale, .006 * scale, (.045 - i * .007) * scale, i % 2 ? '#a1875e' : '#b09b76', 0, i * .006 * scale);
    put('block', x, y, .012 * scale, .009 * scale, .011 * scale, '#8b7659', 0, .03 * scale);
    put('pyramid', x, y, .016 * scale, .004 * scale, .015 * scale, '#655849', 0, .039 * scale);
  }
  return result;
}

