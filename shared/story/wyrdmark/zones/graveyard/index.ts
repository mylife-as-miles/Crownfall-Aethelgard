// SPDX-License-Identifier: MIT
// The graveyard zone: the burial grounds of Wyrdmark, the procession road, and the cathedral's exterior as seen
// from them (the west front screen, turrets, roofs, the terrace, the retaining wall and the outside of the breach).
// Sectors built here: "yard" and "facade".

import type { ZoneModule } from "../../zone";
import { GRAVEYARD_CAMERAS } from "./cameras";
import { buildWestFront } from "./westfront";
import { buildYard } from "./yard";
import { buildRocks } from "./rocks";
import { buildTrees } from "./trees";
import { buildBreach } from "./breach";
import { G3, MOON_DIR, NIGHT, NIGHT_LIGHT, flag } from "./plan";

export { GRAVEYARD_NAMED } from "./yard";

const T = "graveyard/tex";
// The moon key: aimed at the middle of the yard, its shadow map covering the burial grounds and the west front.
const KEY_TO = [-80, 15, 25] as const, KEY_K = NIGHT_LIGHT.moon * Math.PI;
const MOON_KEY = { from: [KEY_TO[0] + MOON_DIR[0] * 330, KEY_TO[1] + MOON_DIR[1] * 330, KEY_TO[2] + MOON_DIR[2] * 330] as const, to: KEY_TO, color: [NIGHT_LIGHT.moonTint[0] * KEY_K, NIGHT_LIGHT.moonTint[1] * KEY_K, NIGHT_LIGHT.moonTint[2] * KEY_K] as const,
  halfWidth: 135, halfHeight: 85, near: 20, far: 760, mapSize: 4096, scatter: 0.00004 };
export const graveyardZone: ZoneModule = {
  id: "graveyard",
  cameras: GRAVEYARD_CAMERAS,
  surfaces: {
    "graveyard.ashlar": { set: `${T}/ashlar_grey_1k`, tile: 4.4, tint: [0.92, 0.92, 0.96], normal: 1.1, vary: 0.4, grime: 0.25, arm: true, bake: { albedo: [0.2, 0.2, 0.21] } },
    "graveyard.trim": { set: `${T}/dressed_grey_2k`, tile: 2.4, tint: [0.92, 0.93, 0.97], normal: 1.0, vary: 0.35, grime: 0.25, arm: true, bake: { albedo: [0.2, 0.2, 0.21] } },
    "graveyard.statue": { set: `${T}/dressed_grey_2k`, tile: 1.7, tint: [0.78, 0.79, 0.82], normal: 0.8, vary: 0.25, arm: true, bake: { albedo: [0.28, 0.28, 0.29] } },
    "graveyard.retain": { set: `${T}/blocks_grey_1k`, tile: 3.6, tint: [1.0, 1.0, 1.05], normal: 1.2, vary: 0.4, grime: 0.25, arm: true, bake: { albedo: [0.18, 0.18, 0.19] } },
    "graveyard.wall": { set: `${T}/rubblewall_grey_1k`, tile: 3.2, tint: [0.72, 0.72, 0.75], normal: 1.3, vary: 0.4, grime: 0.25, arm: true, bake: { albedo: [0.15, 0.15, 0.16] } },
    "graveyard.tomb": { set: `${T}/dressed_grey_2k`, tile: 1.9, tint: [0.95, 0.95, 1.0], normal: 1.2, vary: 0.5, grime: 0.25, arm: true, bake: { albedo: [0.16, 0.16, 0.17] } },
    "graveyard.rock": { set: `${T}/lichen_2k`, tile: 1.3, tint: flag("ground2") ? [1.05, 1.06, 1.08] : [1.5, 1.5, 1.56], normal: 1.2, vary: 0.3, arm: true, bake: { albedo: [0.14, 0.14, 0.15] } },
    "graveyard.floor": { set: `${T}/slab_grey_1k`, tile: 3.0, tint: [0.5, 0.5, 0.53], rough: 0.6, vary: 0.4, arm: true, bake: { albedo: [0.16, 0.16, 0.17] } },
    "graveyard.road": { kind: "custom", set: `${T}/dressed_grey_2k`, tile: 2.1, tint: G3 ? [0.5, 0.48, 0.46] : flag("ground2") ? [0.56, 0.56, 0.57] : [0.5, 0.5, 0.53], rough: 1, normal: 1.0, vary: 0.5, arm: true, bake: { albedo: [0.15, 0.15, 0.16] } },
    "graveyard.ground": G3 ? { kind: "custom", set: `${T}/brown_mud_rocks_01`, tile: 2.4, tint: [0.92, 0.84, 0.76], rough: 1, normal: 0.75, vary: 0.3, arm: true, bake: { albedo: [0.05, 0.045, 0.04] } } : { kind: "custom", set: `${T}/mud_wet_2k`, tile: 3.2, tint: flag("ground2") ? [1.05, 0.92, 0.8] : NIGHT ? [0.72, 0.66, 0.62] : [0.4, 0.36, 0.34], rough: 1, normal: 1.3, vary: flag("ground2") ? 0.22 : 0.5, arm: true, bake: { albedo: [0.05, 0.045, 0.04] } },
    /** ground3 litter: dry grass and fallen leaves (no textures; tinted, lit by the bake per instance). */
    "graveyard.grass": { tint: [0.19, 0.16, 0.1], rough: 0.95, bake: { albedo: [0.08, 0.065, 0.04] } },
    "graveyard.leaf": { tint: [0.34, 0.18, 0.07], rough: 0.85, bake: { albedo: [0.1, 0.06, 0.03] } },
    "graveyard.leaf2": { tint: [0.42, 0.3, 0.1], rough: 0.85, bake: { albedo: [0.12, 0.09, 0.03] } },
    "graveyard.roof": { set: `${T}/slates_1k`, tile: 3.2, tint: [0.3, 0.31, 0.34], normal: 1.0, vary: 0.25, arm: true, bake: { albedo: [0.06, 0.06, 0.07] } },
    "graveyard.bark": { set: `${T}/bark_1k`, tile: 1.3, tint: [0.3, 0.28, 0.27], normal: 1.4, arm: true, bake: { albedo: [0.05, 0.04, 0.035] } },
    "graveyard.iron": { set: `${T}/iron_1k`, tile: 1.2, tint: [0.2, 0.2, 0.21], rough: 0.7, metal: 0.5, arm: true, bake: { albedo: [0.03, 0.03, 0.03] } },
    "graveyard.door": { set: `${T}/bark_1k`, tile: 2.4, tint: [0.1, 0.09, 0.085], rough: 0.8, arm: true, bake: { albedo: [0.02, 0.02, 0.02] } },
    "graveyard.glass": { kind: NIGHT ? "custom" : "standard", tint: [0.012, 0.014, 0.02], rough: 0.14, bake: { albedo: [0.02, 0.02, 0.02] } },
    /** Unlit leaded glass (dark lancet tiers, belfry blinds): only the moon's sheen. */
    "graveyard.glassDark": { tint: [0.01, 0.011, 0.015], rough: 0.2, bake: { albedo: [0.02, 0.02, 0.02] } },
    /** Night practicals: the glowing core of a lantern, and the candle-lit nave seen through the door left ajar. */
    "graveyard.lamp": { kind: "unlit", tint: [9, 5.2, 1.9], bake: { ignore: true } },
    "graveyard.doorGlow": { kind: "custom", tint: [1.0, 0.55, 0.22], rough: 1, bake: { albedo: [0.02, 0.02, 0.02] } },
    "graveyard.shadow": { tint: [0.02, 0.02, 0.022], rough: 1, bake: { albedo: [0.02, 0.02, 0.02] } },
    "graveyard.shell": { set: `${T}/ashlar_grey_1k`, tile: 4.4, tint: [0.6, 0.61, 0.64], vary: 0.4, arm: true, bake: { ignore: true } },
    "graveyard.water": { kind: "custom", tint: [0.012, 0.013, 0.015], rough: 0.03, bake: { albedo: [0.02, 0.02, 0.02] } },
    "graveyard.far": { kind: "unlit", tint: [0.07, 0.078, 0.09], bake: { ignore: true } },
  },
  looks: {
    exterior: NIGHT
      // Moonlit night: no HDR sky (the desktop zone draws its own night sky and builds the reflection environment from it).
      ? { exposure: 1.38, fogColor: [0.046, 0.06, 0.088], fogDensity: 0.0038, fogHeight: 20, fogBase: -12, bloom: 0.075, ao: 1.0, sat: 0.94, contrast: 1.03, tint: [0.98, 1.0, 1.04], vignette: 0.12, grain: 0.012, shafts: 1, key: MOON_KEY, ambient: [0.015, 0.018, 0.024] }
      : { exposure: 1.12, fogColor: [0.3, 0.31, 0.33], fogDensity: 0.0014, fogHeight: 22, fogBase: -12, bloom: 0.05, ao: 1.0, sat: 1.0, contrast: 1.06, tint: [1.02, 1.0, 0.975], vignette: 0.2, grain: 0.012, shafts: 0,
          sky: { hdr: "graveyard/sky/overcast_soil_puresky_2k.hdr", yaw: 0.5, intensity: 0.55, backdrop: "graveyard/sky/overcast_soil_puresky_backdrop_4k.jpg", backdropYaw: 0.5, backdropIntensity: 0.95 } },
  },
  build(kit) {
    buildWestFront(kit);
    buildYard(kit);
    if (flag("rocks")) buildRocks(kit);
    if (flag("trees")) buildTrees(kit);
    if (flag("breach")) buildBreach(kit);
  },
};
