// SPDX-License-Identifier: MIT
// What a Wyrdmark zone is. A zone is a folder under zones/ that exports one ZoneModule: its cameras, the
// surfaces (materials as data) it adds, its look, and a build function that adds geometry, lights and fog
// to the shared Kit. Zones never edit shared files; the registry (index.ts) lists them.

import type { Family, Kit, MatKey, Sector } from "./kit";

export interface CameraSpec {
  name: string;
  family: Family;
  position: readonly [number, number, number];
  target: readonly [number, number, number];
  /** Vertical field of view in degrees for a 16:9 frame. */
  fov: number;
  /** Vertical lens shift as a fraction of the frame height (positive raises the horizon's subject: a view camera's rise).
   *  Keeps verticals parallel while the horizon sits off-centre. */
  shiftY?: number;
  /** Horizontal lens shift as a fraction of the frame width (positive moves the picture right): the view stays
   *  square to the nave while the vanishing point sits off-centre. */
  shiftX?: number;
  /** Sectors to draw from this camera. Default: interior cameras draw "nave", "under" and "front"; exterior cameras draw all five. */
  draw?: readonly Sector[];
  note: string;
}

/** A material described as data, so the same description serves the desktop renderer, a later Quest renderer and
 *  the light bake. `set` is a texture-set folder under the asset root, e.g. "shared/tex/medieval_blocks_03", holding
 *  diff, nor and either arm (AO/roughness/metal packed) or rough (see `format`). */
export interface SurfaceSpec {
  set?: string;
  /** Metres covered by one repeat of the texture. Geometry uv is in metres. */
  tile?: number;
  tint?: readonly [number, number, number];
  /** Saturation of the albedo texture before the tint: 1 leaves it, 0 makes it grey. */
  sat?: number;
  rough?: number;
  metal?: number;
  normal?: number;
  /** Scale on the environment reflections of this surface (default 1). */
  envIntensity?: number;
  /** 0..1: large-scale colour variation that hides the repeat. */
  vary?: number;
  /** 0..1: darkening that rises from the floor levels (dirt in corners, damp). */
  grime?: number;
  /** true when the set has an arm map (AO/roughness/metal); false for a roughness map only. */
  arm?: boolean;
  /** Texture files of the set: "jpg" (default: the downloaded JPEGs, 67 MB of GPU memory per 2K set) or "ktx2"
   *  (GPU-compressed by tools/pack_textures.py: diff.ktx2, nor.ktx2, arm.ktx2 or rough.ktx2; about 9 MB per set).
   *  Pack every set before it ships and switch its surfaces to "ktx2". */
  format?: "ktx2" | "jpg";
  doubleSided?: boolean;
  /** "standard" is lit by the bake. "unlit" shows `tint` as radiance (dark voids, distant silhouettes, flames).
   *  "custom" means a desktop factory registered under the same key makes the material (glass, water...). */
  kind?: "standard" | "unlit" | "custom";
  /** Self-illumination in scene units (candle wax glow, emissive glass seen by the bake). */
  emissive?: readonly [number, number, number];
  /** What the light bake should assume: mean linear albedo, and what it emits or lets through. */
  bake?: { albedo?: readonly [number, number, number]; emit?: readonly [number, number, number]; transmit?: readonly [number, number, number]; ignore?: boolean };
}

/** Exposure, fog and grade for one family of cameras. A zone supplies the look of its own family. */
export interface Look {
  exposure: number;
  /** Scale on the baked light of this family (default 1): how bright the ambient and candle light read against
   *  the emissive things (flames, glass) and the key at one exposure. */
  giScale?: number;
  /** Soft ceiling on the baked light after scaling (0 = none): light right beside a candle is compressed instead of
   *  burning out. Value v halves the light where its brightest channel reaches 1 / v. */
  giSoft?: number;
  /** A small uniform irradiance / PI added everywhere (after scaling): the floor that keeps night shadows readable. */
  ambient?: readonly [number, number, number];
  fogColor: readonly [number, number, number];
  /** Density of the global height fog at fogBase, per metre. */
  fogDensity: number;
  /** Height over which the fog thins by 1/e. Use a large number for uniform haze. */
  fogHeight: number;
  fogBase: number;
  bloom: number;
  /** How much each wider bloom level adds on top of the next finer one (default 1, equal weight). Below 1 keeps the
   *  glow tight round its source instead of a wide soft veil. */
  bloomSpread?: number;
  ao: number;
  sat: number;
  contrast: number;
  tint: readonly [number, number, number];
  vignette: number;
  grain: number;
  /** Tint and scale of the baked light that fades in between heights y0 and y1 (world metres): cooler, moonlit upper walls
   *  while the candlelit floor keeps its warmth, without a rebake. */
  giHeightTint?: { y0: number; y1: number; tint: readonly [number, number, number] };
  /** Scale on the key light's direct specular (default 1). Below 1 tames a broad glint of a tiny source (the moon through
   *  a window) on rough polished stone, which the bloom would otherwise smear into a blown blob. */
  keySpecular?: number;
  /** Scale on the key light's volumetric shafts (0 turns them off). */
  shafts: number;
  /** The one real-time light of this family: a shadow-mapped directional key (the bright focal opening inside; a
   *  weak sun outside). Its shadow map is rendered once (the set is static) and also shapes the volumetric shafts.
   *  `from`/`to` give its direction and aim; the half extents, near and far bound what its shadow map covers.
   *  `color` is the irradiance it delivers at normal incidence, in scene units (the bake adds only its bounce). */
  key?: { from: readonly [number, number, number]; to: readonly [number, number, number]; color: readonly [number, number, number]; halfWidth: number; halfHeight: number; near: number; far: number; mapSize?: number; scatter: number };
  /** Sky for the exterior: `hdr` lights reflections (prefiltered); `backdrop` (optional, an equirectangular .hdr or .jpg)
   *  is what the camera sees instead, so the visible clouds can differ from the lighting sky. Paths under the asset
   *  root, yaw in radians, brightness. */
  sky?: { hdr: string; yaw: number; intensity: number; backdrop?: string; backdropYaw?: number; backdropIntensity?: number };
}

export interface ZoneModule {
  id: string;
  cameras: readonly CameraSpec[];
  /** Surfaces this zone adds. Keys must be prefixed with the zone id and a dot, e.g. "graveyard.mud". */
  surfaces: Readonly<Record<MatKey, SurfaceSpec>>;
  /** Model packs this zone uses (paths under the asset root, e.g. "graveyard/models/rock_07.wygm"). The host loads
   *  them before `build`, where `kit.model(path)` returns their geometry. */
  models?: readonly string[];
  /** The look of the families this zone owns (cathedral: interior; graveyard: exterior). */
  looks: Partial<Record<Family, Look>>;
  /** File name of the light bake for this build under <asset root>/<zone id>/bake/ (default "gi.bin"). A zone that builds
   *  A/B variants behind flags returns a different file per geometry variant, so each variant gets its own bake. */
  bakeFile?(): string;
  build(kit: Kit): void;
}
