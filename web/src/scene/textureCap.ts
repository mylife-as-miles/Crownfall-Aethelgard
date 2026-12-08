import * as THREE from "three";

/**
 * Caps the size of a loaded model's textures before they reach the graphics chip.
 *
 * The models ship with textures up to 4096 x 4096. Uncompressed, one of those with its mipmaps is about 85 MB of
 * video memory, and an arena with its board, its statue and two armies asked for about 1.2 GB. Graphics that share
 * the system's memory cannot hold that: on an Intel UHD 630 the browser's graphics process died while the arena
 * loaded, and every context on the page went with it. What the cap is at each graphics setting is decided in
 * shared/play/battlefield-graphics.ts (textureSizeCap).
 *
 * Call it on a model straight after it loads, before anything is drawn with it.
 */

/** The size a `width` x `height` image has once its longest side is at most `max`; unchanged when it already fits. */
export function cappedSize(width: number, height: number, max: number): [number, number] {
  const longest = Math.max(width, height);
  if (!(max >= 1) || !Number.isFinite(max) || !(longest > max)) return [width, height];
  const scale = max / longest;
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
}

export interface TextureCapResult {
  /** Textures made smaller. */
  capped: number;
  /** Video memory no longer asked for, in bytes (uncompressed textures are counted with their mipmaps). */
  savedBytes: number;
}

type Level = { data?: ArrayBufferView | null; width: number; height: number };
type Sized = { width: number; height: number };

/** The textures the materials under `roots` use, each once. */
function texturesOf(roots: readonly (THREE.Object3D | null | undefined)[]): Set<THREE.Texture> {
  const textures = new Set<THREE.Texture>();
  const take = (value: unknown) => { if ((value as THREE.Texture | null)?.isTexture) textures.add(value as THREE.Texture); };
  for (const root of roots) {
    root?.traverse((node) => {
      const held = (node as THREE.Mesh).material;
      for (const material of Array.isArray(held) ? held : held ? [held] : []) {
        for (const value of Object.values(material)) take(value);
        const uniforms = (material as THREE.ShaderMaterial).uniforms;
        if (uniforms) for (const uniform of Object.values(uniforms)) take(uniform?.value);
      }
    });
  }
  return textures;
}

/**
 * A compressed texture cannot be redrawn smaller, but it carries its own mipmaps: dropping the largest levels leaves
 * the same picture at the size wanted. One without smaller levels is left alone.
 */
function capCompressed(texture: THREE.CompressedTexture, max: number): number {
  const levels = texture.mipmaps as Level[] | undefined;
  if (!levels || levels.length < 2) return 0;
  let saved = 0;
  while (levels.length > 1 && Math.max(levels[0]!.width, levels[0]!.height) > max) saved += levels.shift()!.data?.byteLength ?? 0;
  if (!saved) return 0;
  const image = texture.image as Sized | undefined;
  if (image) { image.width = levels[0]!.width; image.height = levels[0]!.height; }
  return saved;
}

/** `image` redrawn at `width` x `height`, or null when this kind of image cannot be redrawn here. */
async function redrawn(image: unknown, width: number, height: number): Promise<{ image: unknown; release?: () => void } | null> {
  if (typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap) {
    // As the glTF loader decodes them: alpha left as stored, no colour conversion. A canvas would premultiply the
    // alpha, and the colour of a cutout's clear pixels would be lost.
    const smaller = await createImageBitmap(image, {
      resizeWidth: width, resizeHeight: height, resizeQuality: "high", premultiplyAlpha: "none", colorSpaceConversion: "none",
    });
    return { image: smaller, release: () => image.close() };
  }
  const drawable = (typeof HTMLImageElement !== "undefined" && image instanceof HTMLImageElement)
    || (typeof HTMLCanvasElement !== "undefined" && image instanceof HTMLCanvasElement);
  if (!drawable || typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.imageSmoothingQuality = "high";
  context.drawImage(image as CanvasImageSource, 0, 0, width, height);
  return { image: canvas };
}

/**
 * Makes every texture under `roots` at most `max` pixels on its longest side. Pictures are redrawn smaller, compressed
 * textures drop their largest mipmaps; data textures (lightmaps, look-up tables), cube maps and texture arrays are left
 * as they are. A texture that cannot be made smaller keeps its size, so a model always comes back usable.
 */
export async function capTextureSizes(roots: readonly (THREE.Object3D | null | undefined)[], max: number): Promise<TextureCapResult> {
  const result: TextureCapResult = { capped: 0, savedBytes: 0 };
  if (!(max >= 1) || !Number.isFinite(max)) return result;
  // Textures cut from one picture share its source: the picture is redrawn once and each of them told about it.
  const pictures = new Map<THREE.Texture["source"], THREE.Texture[]>();
  for (const texture of texturesOf(roots)) {
    const kind = texture as THREE.Texture & { isCompressedArrayTexture?: boolean; isCompressedCubeTexture?: boolean; isCubeTexture?: boolean; isDataTexture?: boolean; isData3DTexture?: boolean; isDataArrayTexture?: boolean; isDepthTexture?: boolean; isVideoTexture?: boolean; isRenderTargetTexture?: boolean };
    if (kind.isCubeTexture || kind.isCompressedCubeTexture || kind.isCompressedArrayTexture || kind.isDataTexture || kind.isData3DTexture
      || kind.isDataArrayTexture || kind.isDepthTexture || kind.isVideoTexture || kind.isRenderTargetTexture) continue;
    if ((texture as THREE.CompressedTexture).isCompressedTexture) {
      const saved = capCompressed(texture as THREE.CompressedTexture, max);
      if (!saved) continue;
      // Dropped first, in case it was already on the chip at its old size.
      texture.dispose(); texture.needsUpdate = true;
      result.capped++; result.savedBytes += saved;
      continue;
    }
    const sharing = pictures.get(texture.source);
    if (sharing) sharing.push(texture); else pictures.set(texture.source, [texture]);
  }
  // One at a time: a 4096 x 4096 picture is 64 MB while it is being redrawn.
  for (const [source, sharing] of pictures) {
    const image = source.data as Sized | null | undefined;
    const from: [number, number] = [Number(image?.width) || 0, Number(image?.height) || 0];
    const to = cappedSize(from[0], from[1], max);
    if (to[0] === from[0] && to[1] === from[1]) continue;
    try {
      const smaller = await redrawn(image, to[0], to[1]);
      if (!smaller) continue;
      for (const texture of sharing) texture.dispose();
      source.data = smaller.image;
      for (const texture of sharing) texture.needsUpdate = true;
      smaller.release?.();
      const mipmapped = sharing.some((texture) => texture.generateMipmaps) ? 4 / 3 : 1;
      result.capped++; result.savedBytes += Math.round((from[0] * from[1] - to[0] * to[1]) * 4 * mipmapped);
    } catch (cause) {
      console.warn("[textures] a texture could not be made smaller and keeps its size", cause);
    }
  }
  return result;
}

/** One line for the console, as the other loading steps report themselves. */
export function describeTextureCap(what: string, max: number, result: TextureCapResult): string {
  return `[textures] ${what}: ${result.capped} capped at ${max} px, about ${Math.round(result.savedBytes / 1048576)} MB less video memory`;
}
