// SPDX-License-Identifier: MIT
// The cathedral zone: nave, aisles, apse, the board, pews, altar, lights, and the under-cathedral.
// Sectors built here: "nave" and "under".

import type { ZoneModule } from "../../zone";
import { CATHEDRAL_CAMERAS } from "./cameras";
import { buildNaveShell } from "./nave";
import { STATUE_MODEL, furnishNave } from "./furnish";
import { cathedralBakeFile, ct } from "./flags";
import { buildUnder } from "./under";

export const cathedralZone: ZoneModule = {
  id: "cathedral",
  cameras: CATHEDRAL_CAMERAS,
  models: [STATUE_MODEL],
  surfaces: {
    "cathedral.floor": { set: "cathedral/tex/granite_tile", format: "ktx2", tile: 3.0, tint: [0.36, 0.36, 0.38], rough: 0.7, normal: 0.9, vary: 0.3, arm: true, bake: { albedo: [0.12, 0.12, 0.125] } },
    "cathedral.marbleIvory": { set: "cathedral/tex/Marble012", format: "ktx2", tile: 3.1, tint: [0.74, 0.71, 0.66], rough: 0.8, normal: 0.4, vary: 0.14, bake: { albedo: [0.45, 0.43, 0.39] } },
    "cathedral.marbleBlack": { set: "cathedral/tex/Marble016", format: "ktx2", tile: 3.1, tint: [0.22, 0.22, 0.24], rough: 0.7, normal: 0.4, vary: 0.1, bake: { albedo: [0.03, 0.03, 0.035] } },
    // dark coursed limestone for the under-cathedral, the drop and the steps (the shared stoneDark set reads as brick)
    "cathedral.stoneDeep": { set: "shared/tex/medieval_blocks_03", format: "ktx2", tile: 3.0, tint: [0.42, 0.42, 0.44], sat: 0.15, normal: 1.1, vary: 0.35, grime: 0.4, arm: true, bake: { albedo: [0.13, 0.13, 0.135] } },
    "cathedral.statue": { set: "cathedral/tex/gothic_statue", format: "ktx2", tile: 1, tint: [0.9, 0.9, 0.93], sat: 0.25, normal: 1, arm: true, bake: { albedo: [0.2, 0.2, 0.21] } },
    "cathedral.crystal": { tint: [0.9, 0.9, 0.95], rough: 0.06, metal: 0.4, bake: { ignore: true } },
    // Stained glass: the desktop factory (main game/src/story/wyrdmark/zones/cathedral.ts) draws the leaded panes.
    // For the bake a window is a sheet that lets tinted sky light through.
    "cathedral.glassApse": { kind: "custom", bake: { transmit: [0.27, 0.28, 0.31] } },
    "cathedral.glassAisle": { kind: "custom", bake: { transmit: [0.24, 0.25, 0.28] } },
    "cathedral.glassCler": { kind: "custom", bake: { transmit: [0.3, 0.31, 0.35] } },
    "cathedral.glassRose": { kind: "custom", bake: { transmit: [0.4, 0.4, 0.45] } },
    "cathedral.glassEast": { kind: "custom", bake: { transmit: [0.46, 0.47, 0.52] } },
  },
  looks: {
    // Night, and the creator's dark-cathedral video is the look: candle pools and hundreds of small flames carry the
    // exposure, aisles and vaults fall into shadow (never to black), and the east rose is the one cool focal opening:
    // moonlight through it rakes west down the board, with haze. The key follows SKY.keyDir (the moon).
    // nave-wide haze that thickens with depth and towards the floor (in-scatter a dim warm grey, so distant piers
    // step back instead of going black), a tighter bloom, and slightly less contrast in the shadows it lifts
    interior: { exposure: 30, giScale: 11, giSoft: 1.1, ambient: [0.0026, 0.0033, 0.0047], fogColor: [0.0034, 0.0031, 0.0027], fogDensity: 0.0075, fogHeight: 22, fogBase: -2, bloom: 0.05, bloomSpread: 0.62, ao: 0.9, sat: 0.95, contrast: 1.06, tint: [1.0, 0.985, 0.96], vignette: 0.4, grain: 0.014, keySpecular: 0.3, shafts: 1.15,
      key: { from: [86.7, 38.6, -4.5], to: [0, 0, 0], color: [0.075, 0.098, 0.15], halfWidth: 33, halfHeight: 50, near: 2, far: 210, mapSize: 4096, scatter: 0.00034 } },
  },
  bakeFile: cathedralBakeFile,
  build(kit) {
    buildNaveShell(kit);
    furnishNave(kit);
    if (ct("under")) buildUnder(kit);
    kit.chunker = null;     // the arch flag's west split is the cathedral's own: never leak it into the next zone
  },
};
