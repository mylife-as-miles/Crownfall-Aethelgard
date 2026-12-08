// SPDX-License-Identifier: MIT
// The graveyard's plan: the hero camera fit, the ground function, the road's centre line and where the
// script's objects stand. Pure numbers, shared by the builders, the cameras and (later) the script code.

import { SKY, UNDER, YARD } from "../../layout";
import { fbm2 } from "../../rng";

/** Changes under A/B test are built only when their flag is given (?gy=a,b in the preview URL, or GY=a,b for Node
 *  tools). A change that is kept loses its flag and becomes the default. */
const GY = new Set((new URLSearchParams((globalThis as { location?: { search?: string } }).location?.search ?? "").get("gy") ?? (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.GY ?? "").split(",").filter(Boolean));
export function flag(name: string): boolean { return GY.has(name); }

/** The place is at night (creator's decision). `?gy=day` keeps the old overcast state, only for before/after frames. */
export const NIGHT = !flag("day");
/** Direction TO the moon, the one cool key: the shared SKY.keyDir (low in the east, through the east rose). From
 *  ext_hero it stands 35 degrees right of the view axis and 24 degrees up, behind the cathedral: the yard is back-lit. */
export const MOON_DIR: readonly [number, number, number] = SKY.keyDir;
/** Scene-unit light levels of the night, shared by the bake tool and the desktop zone. `moon` is the irradiance / PI the
 *  key delivers at normal incidence; `sky` the zenith radiance of the fill; candle and lantern are irradiance / PI at 1 m. */
export const NIGHT_LIGHT = { moon: 0.5, moonTint: [0.66, 0.8, 1.0] as const, sky: 0.2, skyTint: [0.6, 0.76, 1.0] as const, horizon: 0.75, glow: 2.2, candle: 0.2, candleTint: [1.0, 0.58, 0.24] as const, candleRadius: 9,
  /** The faint deep-blue afterglow low in the west-south-west, behind the hero camera (the creator's
   *  night direction), so the foreground faces turned to the camera are not lit by the moon's bounce alone. */
  afterglow: 0.42, afterglowDir: [-0.788, 0.0, 0.616] as const };

/** ext_hero fit to targets/ext_hero.png: a three-quarter view from the south-west. The west portal bears 31 degrees
 *  north of east from the eye at 131 m; the camera looks 38 degrees north of east, level, so the south flank and the
 *  nave roof recede on the right. `f` is the view direction in (x, z), `r` its right vector. */
export const HERO = { eye: [-149.3, -10.0, 67.5] as const, f: [0.788, -0.616] as const, r: [0.616, 0.788] as const, fov: 46.5, shiftY: 0.1 };
/** World (x, z) of a point `d` metres ahead of the hero camera and `s` metres to its right. */
export function at(d: number, s: number): [number, number] { return [HERO.eye[0] + d * HERO.f[0] + s * HERO.r[0], HERO.eye[2] + d * HERO.f[1] + s * HERO.r[1]]; }

/** Flag `ground3` (g5): matte brown gravelly mud wet only in hollows and at the water, a narrower road of small worn
 *  dirt-jointed setts with a kerb on its left that ends about 8 m from the camera, one feathered puddle, grass tufts and
 *  fallen leaves, and the grave mound shaped into the ground itself (no separate dark dome). */
export const G3 = flag("ground3");
export const X0 = -235, Z0 = -110, Z1 = 135, ROAD_HALF = G3 ? 1.5 : flag("ground2") ? 2.05 : 2.5;
export const BREACH_Z = (YARD.breachZ0 + YARD.breachZ1) / 2;
/** Ground height before local shaping: the foot of the retaining wall, falling gently to the west. */
export function yardBaseY(x: number): number { return YARD.groundY - Math.max(0, YARD.wallOutX - x) * YARD.slope; }
/** Centre line of the procession road, z as a function of x: it leaves the breach square to the wall, then bears
 *  south-west (about 38 degrees off the cathedral axis) past the hero camera. */
export function roadZ(x: number): number { const t = Math.max(0, YARD.wallOutX - x); return BREACH_Z + 0.8 * (t - 12.5 * (1 - Math.exp(-t / 12.5))); }
/** Where the flagstones give way to mud (the road is torn up west of this). */
export const ROAD_TORN_X = at(11.7, 0)[0];

export interface Puddle { x: number; z: number; rx: number; rz: number; depth: number }
export const PUDDLES: readonly Puddle[] = G3
  ? [{ x: at(6.1, -0.45)[0], z: at(6.1, -0.45)[1], rx: 1.12, rz: 0.92, depth: 0.16 }]
  : flag("ground2")
  ? [{ x: at(7.3, -0.6)[0], z: at(7.3, -0.6)[1], rx: 1.9, rz: 1.75, depth: 0.2 }]
  : [{ x: at(6.9, -0.9)[0], z: at(6.9, -0.9)[1], rx: 2.3, rz: 1.5, depth: 0.16 }, { x: at(5.2, 1.6)[0], z: at(5.2, 1.6)[1], rx: 1.2, rz: 0.8, depth: 0.1 }, { x: at(9.6, -2.6)[0], z: at(9.6, -2.6)[1], rx: 0.9, rz: 1.4, depth: 0.1 }];
/** Water level of a puddle (flat). */
export function puddleY(p: Puddle): number { return yardBaseY(p.x) - p.depth * 0.45; }

/** Ground height of the burial grounds: slope, undulation, the road's bed and the puddle hollows. */
export function yardHeight(x: number, z: number): number {
  const base = yardBaseY(x), d = Math.abs(z - roadZ(x)), bed = Math.max(0, 1 - Math.max(0, d - ROAD_HALF) / 3.2);
  let y = base + (fbm2(x * 0.045, z * 0.045, 4, 91) - 0.5) * 1.3 + (fbm2(x * 0.3, z * 0.3, 3, 17) - 0.5) * 0.2 + Math.max(0, d - 34) * 0.04;
  y = y * (1 - bed) + (base - 0.03) * bed;
  if (x < ROAD_TORN_X + 3) y += (fbm2(x * 0.9, z * 0.9, 3, 5) - 0.5) * 0.12 * Math.min(1, (ROAD_TORN_X + 3 - x) / 3);
  for (const p of PUDDLES) { const q = ((x - p.x) / p.rx) ** 2 + ((z - p.z) / p.rz) ** 2; if (q < (G3 ? 2.6 : 1.8)) y -= G3 ? p.depth * Math.max(0, 1 - q / 2.6) ** 1.2 * (0.55 + 0.9 * fbm2(x * 1.3, z * 1.3, 3, 5)) : p.depth * Math.max(0, 1 - q / 1.8) ** 1.4 * (flag("ground2") ? 0.35 + 1.3 * fbm2(x * 1.1, z * 1.1, 3, 5) : 1); }
  if (G3) {
    // the grave mound (B.01) as a broad heap of the ground itself, and small hollows that hold the wet
    const m = MOUND, u = ((x - m.x) * m.c + (z - m.z) * m.s) / 1.7, v = (-(x - m.x) * m.s + (z - m.z) * m.c) / 1.0, q = u * u + v * v;
    if (q < 1) y += 0.3 * (1 - q) ** 1.6 * (0.85 + 0.3 * fbm2(x * 2.2, z * 2.2, 2, 8));
  }
  const toWall = YARD.wallOutX - x;
  if (toWall < 6) y = y * (toWall / 6) + UNDER.floorY * (1 - toWall / 6);
  return y;
}

/** The grave mound's centre and orientation (cos, sin of its long axis) for the ground3 heap. */
const MOUND = (() => { const [x, z] = at(6.4, -3.3), a = Math.atan2(-HERO.f[1], HERO.f[0]) + 0.9; return { x, z, c: Math.cos(a), s: -Math.sin(a) }; })();
/** Camera depth and side offset of a world point from the hero eye (the inverse of at()). */
export function heroDS(x: number, z: number): [number, number] { const dx = x - HERO.eye[0], dz = z - HERO.eye[2]; return [dx * HERO.f[0] + dz * HERO.f[1], dx * HERO.r[0] + dz * HERO.r[1]]; }
/** Where the script's objects stand (world x, z). */
export const PLACE = {
  graveMound: at(6.4, -3.3), brokenPedestal: at(7.7, -5.3), nearestTomb: at(11.6, -5.3), crossMonument: at(9.65, 5.5), roundel: at(14.8, 4.7),
  mausoleum: at(26, -12.6), crossMonument2: at(24.7, 11.3), arch: at(58, -6.9), gate: at(10, 8.2),
} as const;
