/**
 * The match's glare on pmndrs/postprocessing's mipmap bloom (BloomEffect with `mipmapBlur`), in the terms the looks
 * were tuned in: three.js's UnrealBloomPass strength, radius and threshold (ArenaLook.bloom, the arena look's glare).
 *
 * What UnrealBloomPass (three r186) adds to the frame: the frame read at half resolution (each texel the mean of four
 * pixels), kept where its luminance is over `threshold` (a 0.01-wide step), blurred at five mip levels (gaussian
 * sigma of 2, 3.3, 4.7, 6 and 7.3 texels at 1/2 to 1/32 of the frame), summed with weights mix(f, 1.2 - f, radius)
 * for f = 1, 0.8, 0.6, 0.4, 0.2 (always 3 in all) and scaled by 3 x strength: 9 x strength of light added in all.
 * The mipmap bloom keeps the same bright pixels, also from a half-resolution read (so a glint smaller than a texel
 * stays under the threshold as it did), and blurs them through a chain of halvings mixed back up with one `radius`;
 * its sum is normalised, so its intensity is close to that 9 x strength. Fitted against the real UnrealBloomPass on
 * the same held frames (the hall's four arenas and the arena look; README.md, "Post-processing").
 */
import { BlendFunction, BloomEffect } from "postprocessing";

/** UnrealBloomPass's three numbers, as the looks give them. */
export interface GlareLook { strength: number; radius: number; threshold: number }

/** The mipmap bloom's levels: seven halvings reach about the width of UnrealBloomPass's widest mip. */
export const GLARE_LEVELS = 7;
/** UnrealBloomPass's threshold step (its fixed smoothWidth). */
const GLARE_SMOOTHING = 0.01;
/** Intensity per unit of UnrealBloomPass strength (fitted; energy alone says 9). */
const GLARE_GAIN = 8;
/** The bright pass reads the frame at half resolution, as UnrealBloomPass's does (and costs a quarter of a full one). */
const GLARE_BRIGHT_SCALE = 0.5;
/** UnrealBloomPass radius 0..1 onto the mipmap blur's radius: 0.85 at the looks' usual 0.62 (fitted). */
const GLARE_RADIUS = { at: 0.62, base: 0.85, slope: 0.152 } as const;

/** The mipmap bloom settings that read like an UnrealBloomPass look. */
export function glareSettings(look: GlareLook): { intensity: number; radius: number; threshold: number; smoothing: number } {
  return {
    intensity: GLARE_GAIN * look.strength,
    radius: Math.min(0.95, Math.max(0.05, GLARE_RADIUS.base + GLARE_RADIUS.slope * (look.radius - GLARE_RADIUS.at))),
    threshold: look.threshold,
    smoothing: GLARE_SMOOTHING,
  };
}

/** A mipmap bloom added onto the frame, set to `look`. */
export function createGlare(look: GlareLook): BloomEffect {
  const s = glareSettings(look);
  const effect = new BloomEffect({
    blendFunction: BlendFunction.ADD, mipmapBlur: true, levels: GLARE_LEVELS,
    intensity: s.intensity, radius: s.radius, luminanceThreshold: s.threshold, luminanceSmoothing: s.smoothing,
  });
  effect.luminancePass.resolution.scale = GLARE_BRIGHT_SCALE;
  return effect;
}

/** Sets a glare made by createGlare to another look, in place (uniforms only, nothing is rebuilt). */
export function setGlare(effect: BloomEffect, look: GlareLook): void {
  const s = glareSettings(look);
  effect.intensity = s.intensity;
  effect.mipmapBlurPass.radius = s.radius;
  effect.luminanceMaterial.threshold = s.threshold;
  effect.luminanceMaterial.smoothing = s.smoothing;
}
