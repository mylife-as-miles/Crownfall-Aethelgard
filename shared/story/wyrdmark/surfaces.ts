// SPDX-License-Identifier: MIT
// Surfaces every zone may use. Texture sets live under <asset root>/shared/tex/. A zone adds its own in its
// module's `surfaces` (keys prefixed with the zone id) rather than editing this list.

import type { SurfaceSpec } from "./zone";

export const SHARED_SURFACES: Readonly<Record<string, SurfaceSpec>> = {
  /** Coursed ashlar: walls, piers' cores, vault webs. */
  stone: { set: "shared/tex/medieval_blocks_03", format: "ktx2", tile: 3.4, tint: [0.62, 0.63, 0.66], sat: 0.3, normal: 1.1, vary: 0.34, grime: 0.5, arm: true, bake: { albedo: [0.2, 0.2, 0.21] } },
  /** Monolithic weathered stone without courses: shafts, mouldings, tracery, tombs, statues' plinths. */
  stoneTrim: { set: "shared/tex/plastered_stone_wall", format: "ktx2", tile: 2.6, tint: [1.15, 1.16, 1.2], sat: 0.35, normal: 0.9, vary: 0.3, grime: 0.45, arm: true, bake: { albedo: [0.22, 0.22, 0.23] } },
  /** Large dark blocks: under-cathedral, retaining walls. */
  stoneDark: { set: "shared/tex/stone_block_wall", format: "ktx2", tile: 3.2, tint: [0.75, 0.76, 0.8], sat: 0.4, normal: 1.0, vary: 0.3, grime: 0.3, arm: true, bake: { albedo: [0.14, 0.14, 0.145] } },
  wood: { set: "shared/tex/wood_table_worn", format: "ktx2", tile: 1.5, tint: [0.3, 0.2, 0.15], sat: 0.8, rough: 0.85, normal: 1.0, vary: 0.25, arm: true, bake: { albedo: [0.05, 0.032, 0.024] } },
  iron: { set: "shared/tex/rusty_metal_02", format: "ktx2", tile: 0.7, tint: [0.1, 0.095, 0.09], rough: 0.75, metal: 0.85, normal: 0.6, arm: true, bake: { albedo: [0.03, 0.03, 0.03] } },
  wax: { tint: [0.86, 0.78, 0.6], rough: 0.55, emissive: [0.02, 0.012, 0.005], bake: { albedo: [0.6, 0.55, 0.4] } },
  gold: { tint: [0.9, 0.7, 0.3], rough: 0.35, metal: 1, bake: { albedo: [0.3, 0.22, 0.08] } },
  /** Candle flame: unlit radiance, the bloom makes the glow. The bake lights from the Kit's candle list, not from this. */
  flame: { kind: "unlit", tint: [4.2, 2.5, 0.85], bake: { ignore: true } },
  /** The outside face of a window: dark, and invisible to the bake so daylight reaches the lit glass behind it. */
  glassDark: { kind: "unlit", tint: [0.0015, 0.0016, 0.002], bake: { transmit: [1, 1, 1] } },
  /** Deep unlit black for openings that must read as holes. */
  void: { kind: "unlit", tint: [0.0006, 0.0006, 0.0007], bake: { albedo: [0.01, 0.01, 0.01] } },
};
