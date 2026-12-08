// SPDX-License-Identifier: MIT
// Wyrdmark: the burial grounds, the cathedral and the under-cathedral as one world, built from zones.
// This module is pure three.js construction (no DOM, no clock, seeded randomness), so the desktop renderer,
// a future Quest renderer and the offline light bake all build exactly the same geometry.
//
// To add or change a zone, work inside its folder under zones/. The only shared line a new zone needs is its
// entry in ZONE_MODULES below.

import type * as THREE from "three";
import { Kit, assemble } from "./kit";
import { decodeModelPack } from "./models";
import type { Assembled, Family, MaterialFor } from "./kit";
import { SHARED_SURFACES } from "./surfaces";
import type { CameraSpec, Look, SurfaceSpec, ZoneModule } from "./zone";
import { cathedralZone } from "./zones/cathedral";
import { graveyardZone } from "./zones/graveyard";

export * from "./layout";
export type { CameraSpec, Look, SurfaceSpec, ZoneModule } from "./zone";
export type { Assembled, BakedLight, Candle, Family, FogVolume, MatKey, MaterialFor, Sector, WindowLight } from "./kit";
export { Kit, SECTORS, familyOf } from "./kit";
export { decodeModelPack, encodeModelPack } from "./models";
export type { InstanceOptions } from "./kit";

export const ZONE_MODULES: readonly ZoneModule[] = [cathedralZone, graveyardZone];

/** Bump when shared geometry helpers change in a way that invalidates stored light bakes. */
export const WYRDMARK_GEOMETRY_VERSION = 1;

/** Every camera of the selected zones, by name. */
export function wyrdmarkCameras(zones?: readonly string[]): CameraSpec[] {
  return ZONE_MODULES.filter((z) => !zones || zones.includes(z.id)).flatMap((z) => [...z.cameras]);
}
/** Shared surfaces plus those of every zone (all zones, so a material key always resolves). */
export function wyrdmarkSurfaces(): Record<string, SurfaceSpec> {
  const out: Record<string, SurfaceSpec> = { ...SHARED_SURFACES };
  for (const z of ZONE_MODULES) for (const [key, spec] of Object.entries(z.surfaces)) {
    if (!key.startsWith(`${z.id}.`)) throw new Error(`wyrdmark: surface "${key}" must be prefixed "${z.id}."`);
    out[key] = spec;
  }
  return out;
}
export function wyrdmarkLook(family: Family): Look {
  for (const z of ZONE_MODULES) { const look = z.looks[family]; if (look) return look; }
  throw new Error(`wyrdmark: no zone supplies the ${family} look`);
}

/** File name of a zone's light bake for this build (under <asset root>/<zone id>/bake/). */
export function wyrdmarkBakeFile(zoneId: string): string {
  return ZONE_MODULES.find((z) => z.id === zoneId)?.bakeFile?.() ?? "gi.bin";
}

/** Model packs the selected zones need: load each (path under the asset root) and pass them to buildWyrdmark. */
export function wyrdmarkModels(zones?: readonly string[]): string[] {
  return [...new Set(ZONE_MODULES.filter((z) => !zones || zones.includes(z.id)).flatMap((z) => [...(z.models ?? [])]))];
}

/** Build the world. `zones` limits it to some zone ids (for example ["cathedral"]) so a zone can be worked on alone.
 *  `models` maps each path of wyrdmarkModels() to its file's bytes. */
export function buildWyrdmark(materialFor: MaterialFor, zones?: readonly string[], models: Readonly<Record<string, ArrayBuffer>> = {}): Assembled {
  const kit = new Kit(), decoded: Record<string, THREE.BufferGeometry> = {};
  for (const [path, bytes] of Object.entries(models)) decoded[path] = decodeModelPack(bytes);
  kit.models = decoded;
  for (const zone of ZONE_MODULES) if (!zones || zones.includes(zone.id)) zone.build(kit);
  return assemble(kit, materialFor);
}
