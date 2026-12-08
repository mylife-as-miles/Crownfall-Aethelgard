// SPDX-License-Identifier: MIT
// Desktop side of the cathedral zone: the materials that cannot be described as plain data, and the floor mirror.

import * as THREE from "three";
import { BOARD_TOP } from "../../../../../shared/story/wyrdmark";
import { flameGeometry } from "../../../../../shared/story/wyrdmark/kit";
import type { DesktopZone } from "../zone-hooks";
import type { MaterialContext } from "../materials";
import type { SurfaceSpec } from "../../../../../shared/story/wyrdmark";
import { stainedGlassTexture } from "../glass";
import { flameHalos, shapedFlameMaterial } from "../flame";
import { FloorMirror, planarReceiver } from "../planar-reflection";
import { ct } from "../../../../../shared/story/wyrdmark/zones/cathedral/flags";
import { limeMaterial, setLimeSources } from "../lime";
import type { LimeKind } from "../lime";

const glass = (kind: "apse" | "aisle" | "cler" | "rose" | "east", gain: number, sat = 1) => (ctx: { track(t: THREE.Texture): void }): THREE.Material => {
  const map = stainedGlassTexture(kind);
  ctx.track(map);
  // seen by moonlight: cool. `sat` > 1 pushes the tint apart so the pale east glass keeps its colour instead of clipping to white
  const c = new THREE.Color(gain * 0.72, gain * 0.86, gain * 1.1), l = (c.r + c.g + c.b) / 3;
  c.setRGB(l + (c.r - l) * sat, l + (c.g - l) * sat, l + (c.b - l) * sat);
  return new THREE.MeshBasicMaterial({ map, color: c, toneMapped: false });
};

/** The interior's flames are shaped and amber; the exterior keeps the plain unlit teardrop. */
const flame = (ctx: MaterialContext): THREE.Material => ctx.family === "interior" ? shapedFlameMaterial(ct("props")) : new THREE.MeshBasicMaterial({ color: new THREE.Color(...(ctx.spec.tint ?? [1, 1, 1])), toneMapped: false });

/** The board, paving and flagstones read the floor mirror; marble polished, flagstones damp with wet patches. */
const mirrored = (rough: number, wet: number, lime?: LimeKind) => (ctx: MaterialContext): THREE.Material => {
  if (ctx.family !== "interior") return ctx.standard(ctx.spec);
  if (lime && ct("stone")) return limeMaterial({ ...ctx, spec: { ...ctx.spec, rough } }, lime, (shader) => planarReceiver(shader, wet, true), `-planar-${wet}`);
  return ctx.standard({ ...ctx.spec, rough }, { key: `planar-${wet}`, onCompile: (shader) => planarReceiver(shader, wet, true) });
};

const RECEIVERS = /^wyrdmark\.(board\.|nave\.paving|static\.nave\.cathedral\.floor)/;
/** Left out of the mirror (tied c2-ab-7-mirror2, kept for the triangle budget): only big geometry the floor never shows at int_hero (scanned statues, aisle tombs, rubble,
 *  the under-cathedral). Every flame, halo, candle, chandelier and pew stays in. */
const MIRROR_SKIP = /^wyrdmark\.(sector\.under|nave\.statues|nave\.wallTomb|nave\.tomb\.|nave\.rubble|nave\.dropShards|under\.)/;
/** stone: coursed cool-grey limestone on the interior's walls, piers, trim, steps and floor (the exterior keeps the scans). */
const lime = (kind: LimeKind) => (ctx: MaterialContext): THREE.Material => (ctx.family === "interior" && ct("stone") ? limeMaterial(ctx, kind) : ctx.standard(ctx.spec));
/** props: dark wrought iron (the warm nave in a near-mirror metal read as flat orange), brown oak (the scan's red taken
 *  out), ivory-amber wax, matte weathered stone statues. Interior only; the exterior keeps the shared surfaces. */
const interiorProps = (edit: (spec: SurfaceSpec) => SurfaceSpec) => (ctx: MaterialContext): THREE.Material => ctx.standard(ctx.family === "interior" && ct("props") ? edit(ctx.spec) : ctx.spec);
let mirror: FloorMirror | null = null;
const size = new THREE.Vector2();

export const desktopZone: DesktopZone = {
  id: "cathedral",
  materials: {
    "cathedral.glassApse": glass("apse", 0.016),
    "cathedral.glassAisle": glass("aisle", 0.011),
    "cathedral.glassCler": glass("cler", 0.013),
    "cathedral.glassRose": glass("rose", 0.012),
    "cathedral.glassEast": glass("east", 0.05, 1.9),
    flame,
    "cathedral.marbleBlack": mirrored(0.2, 0), "cathedral.marbleIvory": mirrored(0.32, 0), "cathedral.floor": mirrored(0.62, 0.8, "flag"),
    iron: interiorProps((s) => ({ ...s, tint: [0.03, 0.029, 0.028], metal: 0.35, rough: 0.62, envIntensity: 0.5 })),
    wood: interiorProps((s) => ({ ...s, tint: [0.58, 0.41, 0.26], sat: 0.36, rough: 0.72 })),
    wax: interiorProps((s) => ({ ...s, tint: [0.62, 0.5, 0.33], emissive: [0.012, 0.0062, 0.0018] })),
    "cathedral.statue": interiorProps((s) => ({ ...s, tint: [0.62, 0.62, 0.64], rough: 0.92, envIntensity: 0.25, normal: 0.8 })),
    stone: lime("ashlar"), stoneTrim: lime("trim"), "cathedral.stoneDeep": lime("deep"),
  },
  setup(stage) {
    if (ct("stone")) setLimeSources((stage.built.root.userData.candles ?? []) as { x: number; y: number; z: number; sector: string }[]);
    {   // soft warm glow cards on every interior flame (won c2-ab-8-glow)
      const flames: THREE.InstancedMesh[] = [];
      stage.built.root.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh && o.userData.flames && o.userData.sector !== "yard" && o.userData.sector !== "facade") flames.push(o as THREE.InstancedMesh); });
      // props: the same teardrop in 5 sides instead of 7 (about 33k fewer triangles at int_hero with the mirror)
      const lean = ct("props") ? flameGeometry(5) : null;
      for (const f of flames) { if (lean && f.userData.sector !== "under") f.geometry = lean; f.parent!.add(ct("props") ? flameHalos(f, 0.36, 0.8) : flameHalos(f)); }
    }
    if (stage.quality === "low") return;
    stage.renderer.getSize(size);
    mirror = new FloorMirror(BOARD_TOP, size.x >> 1, size.y >> 1);
    stage.built.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && RECEIVERS.test(o.name)) mirror!.receivers.push(o); else if (MIRROR_SKIP.test(o.name)) mirror!.skip.push(o); });
  },
  frame(stage) {
    if (!mirror || stage.look() !== stage.look("interior")) return;     // interior cameras only
    stage.renderer.getSize(size);
    mirror.resize(size.x >> 1, size.y >> 1);
    mirror.update(stage.renderer, stage.scene, stage.camera);
  },
};
