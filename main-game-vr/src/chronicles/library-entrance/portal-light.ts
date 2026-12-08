// The portal's night light on Quest, baked: the desktop portal's recipe (main game/.../hall/hall-lights.ts, after the
// independent review's #7) within Quest's budget, so no real-time light is added. A cool moonlight key from the upper
// left over the whole front; a narrow warm light grazing up across the frieze from below its name; the name gilded
// (a warm glow of its own and the moon's glint); the door oak and its bronze reading under the moon; and the wall
// lanterns' hotspots cut by 30%. Each is a static light or ambient term of the vertex bake (mesh.ts), so the cost is
// paid once, when the room is built: the shader is unchanged and the frame time with it. Pure: no Three, no DOM.
import type { BakeLight, BakeSpec, V3 } from './mesh.js';
import { FACADE_Z, LIBRARY, ROOM } from './plan.js';

/** An sRGB hex colour in linear light, scaled. */
export function linearHex(hex: number, scale = 1): V3 {
  const decode = (byte: number) => { const c = byte / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return [decode((hex >> 16) & 255) * scale, decode((hex >> 8) & 255) * scale, decode(hex & 255) * scale];
}
const normal = (x: number, y: number, z: number): V3 => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };

export const PORTAL_LIGHT = Object.freeze({
  /** The moon: the desktop's #8aa3da from (-9, 15, 10) toward (0, 3, 0), as a far light; about 0.35 of a lantern's
   * light where it falls on the wall at its brightest, so the lanterns stay the warm accents and the doors the focus. */
  moon: Object.freeze({ direction: normal(-9, 12, 10), color: 0x8aa3da, strength: 0.17 }),
  /** The night's fill: a cool sky over warm stone (the desktop's hemisphere, #3a3f4a over #1c130b). */
  fill: Object.freeze({ sky: 0x3a3f4a, ground: 0x1c130b, strength: 0.42 }),
  /** The lintel's grazing light (#ffb46b, about 2700 K): a row of small sources just under the frieze, in front of the
   * architrave, shining up in one even band; nothing below them is lit. */
  graze: Object.freeze({ color: 0xffb46b, strength: 1.5, xs: Object.freeze([-1.7, -0.85, 0, 0.85, 1.7]), y: 4.05, out: 0.62, half: 0.55, range: 1.3 }),
  /** The name's gilt: a warm light of its own and the moon's glint toward the visitor's eyes. */
  gilt: Object.freeze({ color: 0xffc777, strength: 0.6 }),
  /** Bronze and gilt glint: the moon's highlight toward the eyes (baked: the visitor never moves), its sharpness. */
  sheen: Object.freeze({ power: 9, bronze: 0.55, gilt: 0.8 }),
  /** The door oak's warm bounce (the lanterns' light off the steps), on the leaves' outer faces. */
  oak: Object.freeze({ color: 0x6b4a2c, strength: 0.22 }),
  /** The wall lanterns' light on the facade, as a share of a candle's (the review: their hotspots cut by 30%). */
  lantern: 0.7,
});

/** Where the visitor's eyes are while the doors are in front of them, in the room's frame. */
export const PORTAL_EYE: V3 = [0, LIBRARY.eye.standing - 0.45, FACADE_Z + LIBRARY.portalDistance];

/** Outside the door wall (the portal, the forecourt), where the night lights reach. */
export const outsideThePortal = (p: V3): boolean => p[2] > ROOM.doorWall + 0.25;

/** The bake's static lights for the portal: the moon (not into the doorway's reveal) and the lintel's grazing light. */
export function portalLights(offset: V3 = [0, 0, 0]): BakeLight[] {
  const { moon, graze } = PORTAL_LIGHT;
  const at = (x: number, y: number, z: number): V3 => [x - offset[0], y - offset[1], z - offset[2]];
  const far = 80;
  const lights: BakeLight[] = [{
    position: at(moon.direction[0] * far, 3 + moon.direction[1] * far, FACADE_Z + moon.direction[2] * far),
    color: linearHex(moon.color, moon.strength), channel: 'static', half: 4000, range: 8000, wrap: 0.1,
    // Not into the doorway's reveal (the wall shades it); the leaves, a little inside the facade, take it.
    clip: (p) => p[2] + offset[2] >= FACADE_Z - 0.01 || (offset[2] !== 0 && Math.abs(p[0] + offset[0]) < LIBRARY.doorway.width / 2 + 0.01),
  }];
  for (const x of graze.xs) {
    lights.push({
      position: at(x, graze.y, FACADE_Z + graze.out), color: linearHex(graze.color, graze.strength), channel: 'static',
      half: graze.half, range: graze.range, axis: [0, 1, 0], wrap: 0.3, clip: (p) => outsideThePortal([p[0] + offset[0], p[1] + offset[1], p[2] + offset[2]]),
    });
  }
  return lights;
}

/** The moon's glint toward the eyes for a surface normal at a point (0..1). */
export function moonGlint(p: V3, n: V3, offset: V3 = [0, 0, 0]): number {
  const m = PORTAL_LIGHT.moon.direction;
  const v = normal(PORTAL_EYE[0] - p[0] - offset[0], PORTAL_EYE[1] - p[1] - offset[1], PORTAL_EYE[2] - p[2] - offset[2]);
  const h = normal(m[0] + v[0], m[1] + v[1], m[2] + v[2]);
  return Math.pow(Math.max(0, n[0] * h[0] + n[1] * h[1] + n[2] * h[2]), PORTAL_LIGHT.sheen.power);
}

/** The night's fill by normal: sky from above, the warm ground from below. */
export function nightFill(n: V3): V3 {
  const { sky, ground, strength } = PORTAL_LIGHT.fill;
  const s = linearHex(sky, strength), g = linearHex(ground, strength), up = 0.5 + 0.5 * n[1];
  return [g[0] + (s[0] - g[0]) * up, g[1] + (s[1] - g[1]) * up, g[2] + (s[2] - g[2]) * up];
}

/**
 * The extra baked light a surface takes outside: the gilt name's own warm light and glint, bronze's glint, the door
 * oak's warm bounce. Added to the ambient of the vertices outside the portal.
 */
export function portalSurfaceLight(surface: string, p: V3, n: V3, offset: V3 = [0, 0, 0]): V3 {
  const { gilt, sheen, oak, moon } = PORTAL_LIGHT;
  const tint = linearHex(moon.color);
  if (surface === 'text') {
    const warm = linearHex(gilt.color, gilt.strength), glint = moonGlint(p, n, offset) * sheen.gilt;
    return [warm[0] + glint * tint[0], warm[1] + glint * tint[1], warm[2] + glint * tint[2]];
  }
  if (surface === 'bronze') { const glint = moonGlint(p, n, offset) * sheen.bronze; return [glint * tint[0], glint * tint[1], glint * tint[2]]; }
  if (surface === 'oak' && n[2] > 0.2) return linearHex(oak.color, oak.strength);
  return [0, 0, 0];
}

/**
 * The bake for a surface: `base` (the room's) everywhere, with outside the portal the night's fill in place of its
 * ambient, the moon, the lintel's grazing light and the surface's own term. A door leaf is built in its hinge's frame:
 * `leaf` gives the hinge's place in the room's (the leaves closed), and its inner face keeps the room's ambient.
 */
export function portalBake(surface: string, base: BakeSpec, leaf?: { readonly hinge: V3 }): BakeSpec {
  const offset: V3 = leaf?.hinge ?? [0, 0, 0];
  return {
    lights: [...base.lights, ...portalLights(offset)],
    ambient(p, n) {
      const room: V3 = [p[0] + offset[0], p[1] + offset[1], p[2] + offset[2]];
      if (!(leaf ? n[2] >= 0 : outsideThePortal(room))) return base.ambient(p, n);
      const fill = nightFill(n), own = portalSurfaceLight(surface, p, n, offset), night = base.ambient(p, n);
      // The forecourt fades into the night as the room's own night ambient does: its falloff is kept by scaling.
      const k = Math.min(1, (night[0] + night[1] + night[2]) / NIGHT_REFERENCE);
      return [fill[0] * k + own[0], fill[1] * k + own[1], fill[2] * k + own[2]];
    },
    occlusion: base.occlusion,
  };
}
/** The room's night ambient at full (library-scene.ts NIGHT_AMBIENT, summed): what its falloff is measured against. */
export const NIGHT_REFERENCE = 0.012 + 0.013 + 0.018;
