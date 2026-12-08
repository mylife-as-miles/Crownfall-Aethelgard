/**
 * The per-arena film grade (arenaGrade.ts) as a 3D texture: half-float RGBA, red fastest, filtered linearly, for
 * pmndrs's LUT3DEffect (postfx.ts) and the arena look's own grade pass (battlefield-look.ts). Built from the arena's
 * parameters in a few milliseconds; a texture is rewritten in place when the arena changes, so nothing recompiles.
 */
import * as THREE from "three";
import { buildLut, LUT_SIZE, type GradeLut } from "./arenaGrade";

/** The identity grade (amount 0): a LUT that changes nothing, for when there is no arena grade to show. */
export const NEUTRAL_GRADE: GradeLut = {
  temperature: 0, tint: 0, shadows: { hue: 0, amount: 0 }, highlights: { hue: 0, amount: 0 }, balance: 0,
  contrast: 0, pivot: 0.5, saturation: 1, hues: [], amount: 0,
};

const cache = new WeakMap<GradeLut, Uint16Array>();

function texels(grade: GradeLut, size: number): Uint16Array {
  const known = cache.get(grade);
  if (known && known.length === size * size * size * 4) return known;
  const rgb = buildLut(grade, size), data = new Uint16Array(size * size * size * 4), one = THREE.DataUtils.toHalfFloat(1);
  for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) {
    data[j] = THREE.DataUtils.toHalfFloat(rgb[i]); data[j + 1] = THREE.DataUtils.toHalfFloat(rgb[i + 1]);
    data[j + 2] = THREE.DataUtils.toHalfFloat(rgb[i + 2]); data[j + 3] = one;
  }
  cache.set(grade, data);
  return data;
}

/** A new 3D LUT texture for `grade`. */
export function arenaLutTexture(grade: GradeLut, size = LUT_SIZE): THREE.Data3DTexture {
  const texture = new THREE.Data3DTexture(texels(grade, size).slice(), size, size, size);
  texture.name = "ArenaGrade";
  texture.format = THREE.RGBAFormat;
  texture.type = THREE.HalfFloatType;
  texture.colorSpace = THREE.NoColorSpace;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

/** Rewrites a texture made by arenaLutTexture for another grade, in place. */
export function setArenaLut(texture: THREE.Data3DTexture, grade: GradeLut): void {
  const data = texture.image.data as Uint16Array;
  data.set(texels(grade, texture.image.width));
  texture.needsUpdate = true;
}
