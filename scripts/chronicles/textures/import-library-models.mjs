// Prepares the creator's two models from "Astra - The Great Library" (github.com/swarogan/astra-library-3d,
// used with the creator's permission, 21 November 2026) for the Chronicles Library's hall: the ornate
// candlestick (its second level of detail only) and the library guardian (simplified with meshoptimizer to
// about a third of its triangles). Both are written as small GLB files with quantized attributes
// (KHR_mesh_quantization: positions as normalized 16-bit integers under a node scale, normals and colours as
// normalized bytes) and their textures dropped (the candlestick's brass normal maps are scaled to 0.045, and
// the guardian has none). Called by import-library-art.py, which records the files in library/sources.json.
//
//   node scripts/chronicles/textures/import-library-models.mjs /path/to/astra-library-3d /path/to/output
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { MeshoptSimplifier } from "meshoptimizer";

const [astra = "/home/user/swarogan/astra-library-3d", out = "main game/public/assets/chronicles/library"] = process.argv.slice(2);

function readGlb(path) {
  const data = readFileSync(path);
  const jsonLength = data.readUInt32LE(12);
  const json = JSON.parse(data.subarray(20, 20 + jsonLength).toString("utf8"));
  const offset = 20 + jsonLength;
  const binLength = data.readUInt32LE(offset);
  return { json, bin: data.subarray(offset + 8, offset + 8 + binLength) };
}

const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const TYPES = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array };
function accessor({ json, bin }, index) {
  const a = json.accessors[index];
  const view = json.bufferViews[a.bufferView];
  const Type = TYPES[a.componentType], n = COMPONENTS[a.type];
  const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const stride = view.byteStride ?? n * Type.BYTES_PER_ELEMENT;
  const values = new Float32Array(a.count * n);
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const read = { 5126: (o) => dv.getFloat32(o, true), 5125: (o) => dv.getUint32(o, true), 5123: (o) => dv.getUint16(o, true), 5121: (o) => dv.getUint8(o) }[a.componentType];
  const scale = a.normalized ? (a.componentType === 5121 ? 1 / 255 : a.componentType === 5123 ? 1 / 65535 : 1) : 1;
  for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) values[i * n + k] = read(start + i * stride + k * Type.BYTES_PER_ELEMENT) * scale;
  return { values, n, count: a.count };
}

/** Every primitive under the named nodes, in world space (translations only, as these files use). */
function primitives(glb, select) {
  const found = [];
  const walk = (index, offset) => {
    const node = glb.json.nodes[index];
    const t = node.translation ?? [0, 0, 0];
    const at = [offset[0] + t[0], offset[1] + t[1], offset[2] + t[2]];
    if (node.mesh !== undefined) for (const p of glb.json.meshes[node.mesh].primitives) {
      const position = accessor(glb, p.attributes.POSITION).values;
      for (let i = 0; i < position.length; i += 3) { position[i] += at[0]; position[i + 1] += at[1]; position[i + 2] += at[2]; }
      found.push({
        position, normal: accessor(glb, p.attributes.NORMAL).values,
        color: p.attributes.COLOR_0 !== undefined ? accessor(glb, p.attributes.COLOR_0) : null,
        index: Uint32Array.from(accessor(glb, p.indices).values), material: p.material ?? 0,
      });
    }
    for (const child of node.children ?? []) walk(child, at);
  };
  glb.json.nodes.forEach((node, index) => { if (select(node.name ?? "")) walk(index, [0, 0, 0]); });
  return found;
}

/** Merges primitives of one material into one. */
function byMaterial(list) {
  const groups = new Map();
  for (const p of list) {
    const g = groups.get(p.material) ?? [];
    g.push(p);
    groups.set(p.material, g);
  }
  return [...groups].map(([material, parts]) => {
    const vertices = parts.reduce((sum, p) => sum + p.position.length / 3, 0);
    const position = new Float32Array(vertices * 3), normal = new Float32Array(vertices * 3), color = new Float32Array(vertices * 4).fill(1);
    const indices = [];
    let base = 0;
    for (const p of parts) {
      const count = p.position.length / 3;
      position.set(p.position, base * 3);
      normal.set(p.normal, base * 3);
      if (p.color) for (let i = 0; i < count; i++) for (let k = 0; k < p.color.n; k++) color[(base + i) * 4 + k] = p.color.values[i * p.color.n + k];
      for (const i of p.index) indices.push(i + base);
      base += count;
    }
    return { material, position, normal, color, index: Uint32Array.from(indices) };
  });
}

function simplify(prim, ratio, error) {
  if (ratio >= 1) return prim;
  const target = Math.floor((prim.index.length * ratio) / 3) * 3;
  const [index, achieved] = MeshoptSimplifier.simplify(prim.index, prim.position, 3, target, error, ["LockBorder"]);
  console.log(`  simplified ${prim.index.length / 3} -> ${index.length / 3} triangles (error ${achieved.toFixed(4)})`);
  // Keep only the vertices still used, in first-use order.
  const remap = new Int32Array(prim.position.length / 3).fill(-1);
  let next = 0;
  for (const i of index) if (remap[i] < 0) remap[i] = next++;
  const position = new Float32Array(next * 3), normal = new Float32Array(next * 3), color = new Float32Array(next * 4);
  for (let i = 0; i < remap.length; i++) {
    const j = remap[i];
    if (j < 0) continue;
    position.set(prim.position.subarray(i * 3, i * 3 + 3), j * 3);
    normal.set(prim.normal.subarray(i * 3, i * 3 + 3), j * 3);
    color.set(prim.color.subarray(i * 4, i * 4 + 4), j * 4);
  }
  return { ...prim, position, normal, color, index: Uint32Array.from(index, (i) => remap[i]) };
}

/** A GLB with one node per primitive, quantized (KHR_mesh_quantization). */
function writeGlb(path, prims, materials, keepColor) {
  const chunks = [];
  let length = 0;
  const views = [], accessors = [], meshes = [], nodes = [];
  const push = (typed, target) => {
    const bytes = new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength);
    const pad = (4 - (length % 4)) % 4;
    if (pad) { chunks.push(new Uint8Array(pad)); length += pad; }
    views.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, target });
    chunks.push(bytes);
    length += bytes.length;
    return views.length - 1;
  };
  for (const prim of prims) {
    const count = prim.position.length / 3;
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], prim.position[i * 3 + k]); max[k] = Math.max(max[k], prim.position[i * 3 + k]); }
    const centre = min.map((v, k) => (v + max[k]) / 2), half = Math.max(...min.map((v, k) => (max[k] - v) / 2), 1e-6);
    // Positions: 16-bit, padded to four components so each vertex stays 4-byte aligned.
    const q = new Int16Array(count * 4);
    const qmin = [32767, 32767, 32767], qmax = [-32767, -32767, -32767];
    for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) {
      const v = Math.round(((prim.position[i * 3 + k] - centre[k]) / half) * 32767);
      q[i * 4 + k] = v; qmin[k] = Math.min(qmin[k], v); qmax[k] = Math.max(qmax[k], v);
    }
    const attributes = {};
    accessors.push({ bufferView: push(q, 34962), componentType: 5122, normalized: true, count, type: "VEC3", min: qmin.map((v) => v / 32767), max: qmax.map((v) => v / 32767) });
    views[views.length - 1].byteStride = 8;
    attributes.POSITION = accessors.length - 1;
    const nq = new Int8Array(count * 4);
    for (let i = 0; i < count; i++) {
      const x = prim.normal[i * 3], y = prim.normal[i * 3 + 1], z = prim.normal[i * 3 + 2], l = Math.hypot(x, y, z) || 1;
      nq[i * 4] = Math.round((x / l) * 127); nq[i * 4 + 1] = Math.round((y / l) * 127); nq[i * 4 + 2] = Math.round((z / l) * 127);
    }
    accessors.push({ bufferView: push(nq, 34962), componentType: 5120, normalized: true, count, type: "VEC3" });
    views[views.length - 1].byteStride = 4;
    attributes.NORMAL = accessors.length - 1;
    if (keepColor) {
      const cq = new Uint8Array(count * 4);
      for (let i = 0; i < count * 4; i++) cq[i] = Math.round(Math.min(1, Math.max(0, prim.color[i])) * 255);
      accessors.push({ bufferView: push(cq, 34962), componentType: 5121, normalized: true, count, type: "VEC4" });
      attributes.COLOR_0 = accessors.length - 1;
    }
    const index = count < 65536 ? Uint16Array.from(prim.index) : prim.index;
    accessors.push({ bufferView: push(index, 34963), componentType: count < 65536 ? 5123 : 5125, count: index.length, type: "SCALAR" });
    meshes.push({ primitives: [{ attributes, indices: accessors.length - 1, material: prim.material }] });
    nodes.push({ name: materials[prim.material].name, mesh: meshes.length - 1, translation: centre, scale: [half, half, half] });
  }
  const json = {
    asset: { version: "2.0", generator: "Crownfall import-library-models.mjs", copyright: "The Crownfall creator, from \"Astra - The Great Library\"; used with the creator's permission, 21 November 2026" },
    extensionsUsed: ["KHR_mesh_quantization"], extensionsRequired: ["KHR_mesh_quantization"],
    scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials, accessors, bufferViews: views, buffers: [{ byteLength: length }],
  };
  const pad4 = (n) => (n + 3) & ~3;
  const jsonBytes = Buffer.from(JSON.stringify(json));
  const jsonChunk = Buffer.concat([jsonBytes, Buffer.alloc(pad4(jsonBytes.length) - jsonBytes.length, 0x20)]);
  const bin = Buffer.concat(chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength)));
  const binChunk = Buffer.concat([bin, Buffer.alloc(pad4(bin.length) - bin.length)]);
  const header = Buffer.alloc(12);
  header.write("glTF", 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + jsonChunk.length + 8 + binChunk.length, 8);
  const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.write(type, 4); return b; };
  const file = Buffer.concat([header, ch(jsonChunk.length, "JSON"), jsonChunk, ch(binChunk.length, "BIN\0"), binChunk]);
  writeFileSync(path, file);
  console.log(`  wrote ${path}: ${file.length} bytes, ${prims.reduce((s, p) => s + p.index.length / 3, 0)} triangles`);
}

const plain = (materials) => materials.map((m) => ({ name: m.name, pbrMetallicRoughness: { ...m.pbrMetallicRoughness, baseColorTexture: undefined, metallicRoughnessTexture: undefined } }));

await MeshoptSimplifier.ready;
{
  const glb = readGlb(join(astra, "models", "ornate-candlestick", "ornate-candlestick.glb"));
  const prims = byMaterial(primitives(glb, (name) => name === "Candlestick_LOD1"));
  writeGlb(join(out, "ornate-candlestick.glb"), prims, plain(glb.json.materials), false);
}
{
  const glb = readGlb(join(astra, "models", "library-guardian", "library-guardian.glb"));
  const prims = byMaterial(primitives(glb, () => true)).map((p) => simplify(p, 0.36, 0.004));
  writeGlb(join(out, "library-guardian.glb"), prims, plain(glb.json.materials), true);
}
