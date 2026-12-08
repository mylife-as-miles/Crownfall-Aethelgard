/**
 * The arena look's two panorama settings (battlefield-look.ts): their assets, the compositor grade's colours
 * (render_variant.py: "s2" swaps in the violet ones), and the post-processing that refines them: the eclipse's light
 * shafts and the setting's film grade. No three.js here, so the node tests reach it (arena-look-settings.test.ts).
 */
import type { GodRayLook } from "../../../web/src/scene/arena";
import type { GradeLut } from "../../../web/src/scene/arenaGrade";

/** The eclipse's light shafts: the arena's GodRayLook, from a glow round the eclipse `spread` of its radii wide. */
export interface EclipseRays extends GodRayLook {
  /** The glow the shafts stream from, in eclipse radii (the black disc itself covers the middle). */
  spread: number;
}

export interface LookSetting {
  scene: string; look: string; extras: string;
  cool: number[]; far: number[]; limb: number[]; gate: number[];
  /** Light shafts from the eclipse, and a sun pillar's (High and up). Haze is in the grade's metres. */
  rays: EclipseRays;
  /** The setting's film grade over the look's own split tone and AgX (arenaGrade.ts; Medium and up). */
  grade: GradeLut;
}

export const LOOK_SETTINGS: Readonly<Record<1 | 2, LookSetting>> = {
  1: {
    scene: "scene-01", look: "setting1", extras: "setting-01", cool: [0.80, 0.92, 1.12], far: [0.42, 0.48, 0.58],
    limb: [3.2, 1.3, 0.45], gate: [0.70, 0.85],
    // The corona's light round the black sun, warm white, streaming down past the ruins' silhouettes.
    rays: { color: 0xffc98a, strength: 0.8, density: 0.95, decay: 0.962, haze: 60, pillar: 0.9, spread: 3.4 },
    // Eclipse: an ember-lit ritual floor under a black sun. Steel-blue shadows against amber highlights (the lava, the
    // torches, the eclipse's limb), a touch of bleach so the stone reads as stone, the lava's orange kept rich.
    grade: {
      temperature: 0.04, tint: 0, shadows: { hue: 212, amount: 0.07 }, highlights: { hue: 34, amount: 0.06 }, balance: 0,
      contrast: 0.06, pivot: 0.3, saturation: 0.97, hues: [{ hue: 24, width: 18, shift: 0, saturation: 0.06 }], amount: 1,
    },
  },
  2: {
    scene: "scene-02", look: "setting2", extras: "setting-02", cool: [0.86, 0.82, 1.14], far: [0.14, 0.09, 0.28],
    limb: [2.4, 1.9, 3.4], gate: [0.95, 0.99],
    // The black hole's lensed halo, violet-blue, broken by the accretion rings' arcs.
    rays: { color: 0x9a74ff, strength: 0.7, density: 0.92, decay: 0.958, haze: 60, pillar: 0.9, spread: 3.0 },
    // Violet Night: violet in the shadows, a little warmth left in the highlights so the board's ivory and the Sun
    // army's gold still read warm, blues pulled toward violet.
    grade: {
      temperature: -0.03, tint: 0.06, shadows: { hue: 262, amount: 0.08 }, highlights: { hue: 38, amount: 0.04 }, balance: -0.1,
      contrast: 0.06, pivot: 0.3, saturation: 1.02, hues: [{ hue: 228, width: 22, shift: 10, saturation: 0.04 }], amount: 1,
    },
  },
};
