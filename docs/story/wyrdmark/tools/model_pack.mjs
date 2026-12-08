#!/usr/bin/env node
// model_pack: turn a glTF 2.0 model (.gltf + .bin, as Poly Haven ships them) into a Wyrdmark model pack (.wygm):
// one merged, optionally simplified mesh with position, normal, uv and index. Zones list the pack in `models`
// and get its geometry from kit.model(path); its textures are an ordinary texture set (see --texset).
//
//   node model_pack.mjs <in.gltf> <out.wygm> [--tris 4000] [--scale 1] [--texset <set folder>]
//
// --tris     simplify to about this many triangles (meshoptimizer; borders kept)
// --scale    uniform scale applied to the model
// --texset   also copy the model's base colour / normal / ARM images into <set folder> as diff.jpg, nor.jpg, arm.jpg
//            (then run pack_textures.py on the group and declare a surface with tile 1 for it)
// uv is flipped to three's convention (v up), so the copied JPEGs and their KTX2 versions map as authored.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
const args = process.argv.slice(2), pos = [], opt = {};
for (let i = 0; i < args.length; i += 1) { if (args[i].startsWith('--')) { opt[args[i].slice(2)] = args[i + 1]; i += 1; } else pos.push(args[i]); }
if (pos.length !== 2) { console.error('usage: model_pack.mjs <in.gltf> <out.wygm> [--tris N] [--scale s] [--texset dir]'); process.exit(2); }
const src = resolve(pos[0]), dir = dirname(src), gltf = JSON.parse(readFileSync(src, 'utf8'));
const buffers = gltf.buffers.map((b) => (b.uri.startsWith('data:') ? Buffer.from(b.uri.slice(b.uri.indexOf(',') + 1), 'base64') : readFileSync(join(dir, decodeURIComponent(b.uri)))));
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, READ = { 5120: ['getInt8', 1], 5121: ['getUint8', 1], 5122: ['getInt16', 2], 5123: ['getUint16', 2], 5125: ['getUint32', 4], 5126: ['getFloat32', 4] };
function accessor(i) {
  const a = gltf.accessors[i], view = gltf.bufferViews[a.bufferView], buf = buffers[view.buffer], n = SIZE[a.type], [fn, bytes] = READ[a.componentType];
  const stride = view.byteStride || n * bytes, base = (view.byteOffset || 0) + (a.byteOffset || 0), dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), out = new Float64Array(a.count * n);
  for (let k = 0; k < a.count; k += 1) for (let c = 0; c < n; c += 1) out[k * n + c] = dv[fn](base + k * stride + c * bytes, true);
  return out;
}
// minimal column-major 4x4 maths
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c += 1) for (let r = 0; r < 4; r += 1) for (let k = 0; k < 4; k += 1) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const trs = (n) => {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0, 2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
};
const P = [], N = [], UV = [], I = [], scale = Number(opt.scale || 1), images = new Set();
function visit(ni, parent) {
  const node = gltf.nodes[ni], m = mul(parent, trs(node));
  if (node.mesh !== undefined) for (const prim of gltf.meshes[node.mesh].primitives) {
    if ((prim.mode ?? 4) !== 4) continue;
    const p = accessor(prim.attributes.POSITION), nn = prim.attributes.NORMAL !== undefined ? accessor(prim.attributes.NORMAL) : null, uv = prim.attributes.TEXCOORD_0 !== undefined ? accessor(prim.attributes.TEXCOORD_0) : null, base = P.length / 3, count = p.length / 3;
    for (let k = 0; k < count; k += 1) {
      const x = p[k * 3], y = p[k * 3 + 1], z = p[k * 3 + 2];
      P.push((m[0] * x + m[4] * y + m[8] * z + m[12]) * scale, (m[1] * x + m[5] * y + m[9] * z + m[13]) * scale, (m[2] * x + m[6] * y + m[10] * z + m[14]) * scale);
      if (nn) { const a = nn[k * 3], b = nn[k * 3 + 1], c = nn[k * 3 + 2], nx = m[0] * a + m[4] * b + m[8] * c, ny = m[1] * a + m[5] * b + m[9] * c, nz = m[2] * a + m[6] * b + m[10] * c, l = Math.hypot(nx, ny, nz) || 1; N.push(nx / l, ny / l, nz / l); } else N.push(0, 1, 0);
      UV.push(uv ? uv[k * 2] : 0, uv ? 1 - uv[k * 2 + 1] : 0);
    }
    const idx = prim.indices !== undefined ? accessor(prim.indices) : Float64Array.from({ length: count }, (_, k) => k);
    for (const v of idx) I.push(base + v);
    const mat = prim.material !== undefined ? gltf.materials[prim.material] : null, pbr = mat?.pbrMetallicRoughness;
    for (const [slot, t] of [['diff', pbr?.baseColorTexture], ['nor', mat?.normalTexture], ['arm', pbr?.metallicRoughnessTexture]]) if (t) images.add(`${slot}|${gltf.images[gltf.textures[t.index].source].uri}`);
  }
  for (const c of node.children || []) visit(c, m);
}
const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
for (const root of gltf.scenes[gltf.scene ?? 0].nodes) visit(root, ID);
let position = Float32Array.from(P), normal = Float32Array.from(N), uv = Float32Array.from(UV), index = Uint32Array.from(I);
const before = index.length / 3;
if (opt.tris && before > Number(opt.tris)) {
  const { MeshoptSimplifier } = await import('/home/user/Crownfall/main game/node_modules/meshoptimizer/meshopt_simplifier.js');
  await MeshoptSimplifier.ready;
  const [simplified] = MeshoptSimplifier.simplify(index, position, 3, Number(opt.tris) * 3, 0.05, ['LockBorder']);
  const remap = new Int32Array(position.length / 3).fill(-1), np = [], nn = [], nu = [];
  index = Uint32Array.from(simplified, (v) => { if (remap[v] < 0) { remap[v] = np.length / 3; np.push(position[v * 3], position[v * 3 + 1], position[v * 3 + 2]); nn.push(normal[v * 3], normal[v * 3 + 1], normal[v * 3 + 2]); nu.push(uv[v * 2], uv[v * 2 + 1]); } return remap[v]; });
  position = Float32Array.from(np); normal = Float32Array.from(nn); uv = Float32Array.from(nu);
}
let min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
for (let i = 0; i < position.length; i += 3) for (let c = 0; c < 3; c += 1) { min[c] = Math.min(min[c], position[i + c]); max[c] = Math.max(max[c], position[i + c]); }
const json = Buffer.from(JSON.stringify({ vertices: position.length / 3, indices: index.length, bounds: [...min, ...max], source: pos[0].split('/').pop() })), pad = (4 - ((8 + json.length) % 4)) % 4;
const head = Buffer.alloc(8 + json.length + pad); head.writeUInt32LE(0x4d475957, 0); head.writeUInt32LE(json.length, 4); json.copy(head, 8);
mkdirSync(dirname(resolve(pos[1])), { recursive: true });
writeFileSync(pos[1], Buffer.concat([head, Buffer.from(position.buffer), Buffer.from(normal.buffer), Buffer.from(uv.buffer), Buffer.from(index.buffer)]));
console.log(`${pos[1]}: ${before} -> ${index.length / 3} triangles, ${position.length / 3} vertices, bounds ${min.map((v) => v.toFixed(2))} .. ${max.map((v) => v.toFixed(2))}`);
if (opt.texset) { mkdirSync(opt.texset, { recursive: true }); for (const e of images) { const [slot, uri] = e.split('|'); copyFileSync(join(dir, decodeURIComponent(uri)), join(opt.texset, `${slot}.jpg`)); console.log(`  ${slot}.jpg <- ${uri}`); } }
