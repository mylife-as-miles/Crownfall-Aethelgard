// SPDX-License-Identifier: MIT
// Model packs: scanned or downloaded models reduced to plain geometry (position, normal, uv, index) in one small
// binary, so they enter the world through the Kit like any code-built part: named, sector-culled, instanced, baked.
// tools/model_pack.mjs writes them from a glTF; the host (stage, bake) loads the files a zone lists in `models`
// before building. Their textures are ordinary texture sets declared as surfaces.
//   "WYGM", u32 json length, json { vertices, indices, bounds }, padding to 4, then float32 position xyz,
//   float32 normal xyz, float32 uv xy (each `vertices` long), uint32 index.

import * as THREE from "three";

export function decodeModelPack(buffer: ArrayBuffer): THREE.BufferGeometry {
  const dv = new DataView(buffer);
  if (dv.getUint32(0, true) !== 0x4d475957) throw new Error("wyrdmark: not a model pack");
  const jl = dv.getUint32(4, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, jl))) as { vertices: number; indices: number };
  let o = 8 + jl + ((4 - ((8 + jl) % 4)) % 4);
  const take = (n: number) => { const a = new Float32Array(buffer.slice(o, o + n * 4)); o += n * 4; return a; };
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(take(meta.vertices * 3), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(take(meta.vertices * 3), 3));
  g.setAttribute("uv", new THREE.BufferAttribute(take(meta.vertices * 2), 2));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(buffer.slice(o, o + meta.indices * 4)), 1));
  return g;
}

export function encodeModelPack(position: Float32Array, normal: Float32Array, uv: Float32Array, index: Uint32Array): ArrayBuffer {
  const vertices = position.length / 3, box = new THREE.Box3().setFromArray(position);
  const json = new TextEncoder().encode(JSON.stringify({ vertices, indices: index.length, bounds: [...box.min.toArray(), ...box.max.toArray()] })), pad = (4 - ((8 + json.length) % 4)) % 4;
  const out = new ArrayBuffer(8 + json.length + pad + (position.length + normal.length + uv.length + index.length) * 4), dv = new DataView(out);
  dv.setUint32(0, 0x4d475957, true); dv.setUint32(4, json.length, true); new Uint8Array(out, 8, json.length).set(json);
  let o = 8 + json.length + pad;
  for (const a of [position, normal, uv]) { new Float32Array(out, o, a.length).set(a); o += a.length * 4; }
  new Uint32Array(out, o, index.length).set(index);
  return out;
}
