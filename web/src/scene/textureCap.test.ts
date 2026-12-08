import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { capTextureSizes, cappedSize, describeTextureCap } from "./textureCap";

const level = (size: number, height = size) => ({ data: new Uint8Array(size * height), width: size, height });
const compressed = (...sizes: number[]) =>
  new THREE.CompressedTexture(sizes.map((size) => level(size)) as unknown as ImageData[], sizes[0]!, sizes[0]!, THREE.RGBA_BPTC_Format);
const meshWith = (material: THREE.Material) => new THREE.Mesh(new THREE.BufferGeometry(), material);

describe("cappedSize", () => {
  it("brings the longest side down to the cap and keeps the shape", () => {
    expect(cappedSize(4096, 4096, 1024)).toEqual([1024, 1024]);
    expect(cappedSize(4096, 2048, 2048)).toEqual([2048, 1024]);
    expect(cappedSize(768, 1024, 512)).toEqual([384, 512]);
  });
  it("leaves alone what already fits, and anything when there is no cap", () => {
    expect(cappedSize(1024, 1024, 1024)).toEqual([1024, 1024]);
    expect(cappedSize(512, 256, 2048)).toEqual([512, 256]);
    expect(cappedSize(4096, 4096, Infinity)).toEqual([4096, 4096]);
    expect(cappedSize(4096, 4096, 0)).toEqual([4096, 4096]);
  });
  it("never rounds a thin picture away", () => {
    expect(cappedSize(4096, 1, 1024)).toEqual([1024, 1]);
  });
});

describe("capTextureSizes", () => {
  it("drops a compressed texture's largest mipmaps down to the cap and reports what that spares", async () => {
    const map = compressed(2048, 1024, 512, 256);
    const before = map.version;
    const result = await capTextureSizes([meshWith(new THREE.MeshStandardMaterial({ map }))], 1024);
    expect(map.mipmaps.map((mip) => mip.width)).toEqual([1024, 512, 256]);
    expect([map.image.width, map.image.height]).toEqual([1024, 1024]);
    expect(map.version).toBeGreaterThan(before);
    expect(result).toEqual({ capped: 1, savedBytes: 2048 * 2048 });
  });

  it("keeps a compressed texture that has no smaller level, or already fits", async () => {
    const single = compressed(2048), fits = compressed(1024, 512);
    const result = await capTextureSizes([meshWith(new THREE.MeshStandardMaterial({ map: single, normalMap: fits }))], 1024);
    expect(single.mipmaps.map((mip) => mip.width)).toEqual([2048]);
    expect(fits.mipmaps.map((mip) => mip.width)).toEqual([1024, 512]);
    expect(result).toEqual({ capped: 0, savedBytes: 0 });
  });

  it("never drops the last level, however small the cap", async () => {
    const map = compressed(2048, 1024);
    await capTextureSizes([meshWith(new THREE.MeshBasicMaterial({ map }))], 16);
    expect(map.mipmaps.map((mip) => mip.width)).toEqual([1024]);
  });

  it("leaves lightmaps and other data textures as they are", async () => {
    const lightMap = new THREE.DataTexture(new Uint8Array(4096 * 4 * 4), 4096, 4);
    const result = await capTextureSizes([meshWith(new THREE.MeshStandardMaterial({ lightMap }))], 1024);
    expect([lightMap.image.width, lightMap.image.height]).toEqual([4096, 4]);
    expect(result.capped).toBe(0);
  });

  it("reaches textures held in a shader's uniforms, and counts one shared by two materials once", async () => {
    const map = compressed(2048, 1024);
    const shader = new THREE.ShaderMaterial({ uniforms: { uAtlas: { value: map } } });
    const root = new THREE.Group().add(meshWith(shader), meshWith(new THREE.MeshBasicMaterial({ map })));
    const result = await capTextureSizes([root, null, undefined], 1024);
    expect(map.mipmaps.length).toBe(1);
    expect(result.capped).toBe(1);
  });

  it("does nothing without a cap", async () => {
    const map = compressed(2048, 1024);
    expect(await capTextureSizes([meshWith(new THREE.MeshBasicMaterial({ map }))], Infinity)).toEqual({ capped: 0, savedBytes: 0 });
    expect(map.mipmaps.length).toBe(2);
  });

  it("keeps a picture it cannot redraw here, so the model stays usable", async () => {
    // Outside a browser there is no ImageBitmap and no canvas: the picture is left at its size, not broken.
    const map = new THREE.Texture({ width: 4096, height: 4096 } as unknown as HTMLImageElement);
    const result = await capTextureSizes([meshWith(new THREE.MeshBasicMaterial({ map }))], 1024);
    expect((map.image as { width: number }).width).toBe(4096);
    expect(result.capped).toBe(0);
  });
});

describe("describeTextureCap", () => {
  it("reports the count, the cap and the megabytes spared", () => {
    expect(describeTextureCap("arena", 1024, { capped: 12, savedBytes: 300 * 1048576 })).toBe("[textures] arena: 12 capped at 1024 px, about 300 MB less video memory");
  });
});
