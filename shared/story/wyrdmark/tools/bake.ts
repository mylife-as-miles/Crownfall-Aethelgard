// SPDX-License-Identifier: MIT
// Wyrdmark light bake. Path-traces the overcast sky (through the stained glass), the candles and any baked lights
// registered on the Kit, against the whole world as occluders, and stores irradiance per vertex for one zone:
//   gi = irradiance / PI for the vertex normal, gd = luminance-weighted mean direction of that light (world space).
// The method follows leonxlnx/room-at-dawn (MIT, Copyright (c) 2026 Leon Lin): a few cheap bounce passes, then a
// final gather against the previous pass, on a BVH from three-mesh-bvh. Here it runs in Node worker threads.
//
//   node --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import ./main-game-vr/node_modules/tsx/dist/loader.mjs \
//        shared/story/wyrdmark/tools/bake.ts --zone cathedral --assets <asset root> --out <asset root>/cathedral/bake/gi.bin [--spp 192] [--workers 3]
// --zone picks which family's meshes are written (cathedral: nave, under, front; graveyard: yard, facade); both zones
// always occlude. --sky hdr lights with the exterior look's HDR (and its yaw) instead of the analytic overcast sky.
// InstancedMesh parts (kit.instances) get one value per instance.
//
// Output: "WYGI", u32 json length, json { version, zone, meshes: [{ name, count, offset }] }, then half floats.
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { SKY, ZONE_MODULES, buildWyrdmark, familyOf, wyrdmarkLook, wyrdmarkModels, wyrdmarkSurfaces } from "../index";
import type { Sector } from "../index";

const CANDLE = { color: [1.0, 0.6, 0.26], intensity: 0.055, radius: 11 } as const;
const GROUND_RADIANCE = 0.05;

interface Prepared {
  bvh: MeshBVH;
  /** per triangle: material index, and the three sample ids of its corners (-1 when the mesh carries no baked light) */
  triMat: Uint16Array; triSample: Int32Array;
  /** per material: albedo rgb, transmit rgb (-1 = opaque), emit rgb */
  mats: Float32Array;
  /** unique sample points: position xyz, normal xyz */
  samples: Float32Array;
  /** per sample: 1 when it belongs to an interior sector */
  inside: Uint8Array;
  meshes: { name: string; sector: Sector; count: number; ids: Uint32Array }[];
  lights: Float32Array;    // x y z r g b radius, candles first then baked lights
}

/** `assets` is the asset root on disk (the folder that holds shared/, cathedral/, graveyard/), for model packs and the sky. */
function prepare(assets: string): Prepared {
  const surfaces = wyrdmarkSurfaces(), matIndex = new Map<string, number>(), mats: number[] = [];
  const materialFor = (key: string): THREE.Material => { const m = new THREE.MeshBasicMaterial(); m.name = key; return m; };
  const models: Record<string, ArrayBuffer> = {};
  for (const path of wyrdmarkModels()) { const b = readFileSync(join(assets, path)); models[path] = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; }
  const built = buildWyrdmark(materialFor, undefined, models);
  built.root.updateMatrixWorld(true);
  const pos: number[] = [], triMat: number[] = [], triSample: number[] = [], S: number[] = [], inside: number[] = [], key = new Map<string, number>(), meshes: Prepared["meshes"] = [];
  let interiorNow = 0;
  const sampleId = (px: number, py: number, pz: number, nx: number, ny: number, nz: number): number => {
    const k = `${Math.round(px * 800)},${Math.round(py * 800)},${Math.round(pz * 800)},${Math.round(nx * 12)},${Math.round(ny * 12)},${Math.round(nz * 12)}`;
    let id = key.get(k);
    if (id === undefined) { id = S.length / 6; key.set(k, id); S.push(px, py, pz, nx, ny, nz); inside.push(interiorNow); }
    return id;
  };
  const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
  built.root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const name = (mesh.material as THREE.Material).name, spec = surfaces[name] ?? {}, bake = spec.bake ?? {};
    const instanced = (mesh as THREE.InstancedMesh).isInstancedMesh === true;
    if (bake.ignore || (instanced && mesh.userData.giInstanced !== true)) return;
    let mi = matIndex.get(name);
    if (mi === undefined) {
      mi = mats.length / 9; matIndex.set(name, mi);
      const a = bake.albedo ?? (spec.tint ? [spec.tint[0] * 0.4, spec.tint[1] * 0.4, spec.tint[2] * 0.4] : [0.25, 0.25, 0.25]), t = bake.transmit ?? [-1, -1, -1], e = bake.emit ?? [0, 0, 0];
      mats.push(Math.min(0.9, a[0]), Math.min(0.9, a[1]), Math.min(0.9, a[2]), t[0], t[1], t[2], e[0], e[1], e[2]);
    }
    const g = mesh.geometry, p = g.attributes.position as THREE.BufferAttribute, nr = g.attributes.normal as THREE.BufferAttribute, index = g.index;
    const lit = mesh.userData.gi !== false && spec.kind !== "unlit" && spec.kind !== "custom";
    interiorNow = familyOf(mesh.userData.sector as Sector) === "interior" ? 1 : 0;
    if (instanced) {
      // every instance is an occluder; each gets one light sample at its anchor
      const im = mesh as THREE.InstancedMesh, m4 = new THREE.Matrix4(), ids = new Uint32Array(im.count), anchor = mesh.userData.giAnchor as number[], nrm = mesh.userData.giNormal as number[];
      for (let k = 0; k < im.count; k += 1) {
        im.getMatrixAt(k, m4); m4.premultiply(mesh.matrixWorld);
        const base = pos.length / 3;
        for (let i = 0; i < p.count; i += 1) { v.fromBufferAttribute(p, i).applyMatrix4(m4); pos.push(v.x, v.y, v.z); }
        v.set(anchor[0], anchor[1], anchor[2]).applyMatrix4(m4); n.set(nrm[0], nrm[1], nrm[2]).transformDirection(m4);
        ids[k] = sampleId(v.x, v.y, v.z, n.x, n.y, n.z);
        const count = index ? index.count : p.count;
        for (let i = 0; i < count; i += 3) { triMat.push(mi); triSample.push(base + (index ? index.getX(i) : i), base + (index ? index.getX(i + 1) : i + 1), base + (index ? index.getX(i + 2) : i + 2), ids[k], ids[k], ids[k]); }
      }
      if (lit) meshes.push({ name: mesh.name, sector: mesh.userData.sector as Sector, count: im.count, ids });
      return;
    }
    nm.getNormalMatrix(mesh.matrixWorld);
    const ids = new Int32Array(p.count).fill(-1), base = pos.length / 3;
    for (let i = 0; i < p.count; i += 1) {
      v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); pos.push(v.x, v.y, v.z);
      if (lit) { n.fromBufferAttribute(nr, i).applyMatrix3(nm).normalize(); ids[i] = sampleId(v.x, v.y, v.z, n.x, n.y, n.z); }
    }
    const count = index ? index.count : p.count;
    for (let i = 0; i < count; i += 3) {
      const a = index ? index.getX(i) : i, b = index ? index.getX(i + 1) : i + 1, c = index ? index.getX(i + 2) : i + 2;
      triMat.push(mi); triSample.push(base + a, base + b, base + c, ids[a], ids[b], ids[c]);
    }
    if (lit) meshes.push({ name: mesh.name, sector: mesh.userData.sector as Sector, count: p.count, ids: Uint32Array.from(ids) });
  });
  const nTri = triMat.length, geo = new THREE.BufferGeometry(), idx = new Uint32Array(nTri * 3), ts = new Int32Array(nTri * 3);
  for (let i = 0; i < nTri; i += 1) for (let k = 0; k < 3; k += 1) { idx[i * 3 + k] = triSample[i * 6 + k]; ts[i * 3 + k] = triSample[i * 6 + 3 + k]; }
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
  // indirect: true keeps the index order, so faceIndex still addresses triMat / triSample
  const bvh = new MeshBVH(geo, { maxLeafSize: 8, indirect: true });
  const lights: number[] = [];
  for (const c of built.candles) lights.push(c.x, c.y, c.z, CANDLE.color[0] * CANDLE.intensity * c.power, CANDLE.color[1] * CANDLE.intensity * c.power, CANDLE.color[2] * CANDLE.intensity * c.power, CANDLE.radius);
  for (const l of built.lights) lights.push(l.position[0], l.position[1], l.position[2], l.color[0], l.color[1], l.color[2], l.radius ?? 20);
  return { bvh, triMat: Uint16Array.from(triMat), triSample: ts, mats: new Float32Array(mats), samples: new Float32Array(S), inside: Uint8Array.from(inside), meshes, lights: new Float32Array(lights) };
}

/** Optional measured sky: a small equirectangular copy of the exterior look's HDR, scaled so that it delivers the
 *  same irradiance on open ground as the analytic sky (exposure and candle levels then hold for either). */
let skyMap: { w: number; h: number; data: Float32Array; yaw: number } | null = null;
function loadSky(assets: string): void {
  const spec = wyrdmarkLook("exterior").sky, file = spec ? join(assets, spec.hdr) : "";
  if (!spec || !existsSync(file)) { console.log("[bake] sky: analytic (no HDR found)"); return; }
  const b = readFileSync(file), hdr = new HDRLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
  const w = 96, h = 48, data = new Float32Array(w * h * 3), src = hdr.data as Uint16Array | Float32Array, half = hdr.type === THREE.HalfFloatType, sx = hdr.width / w, sy = hdr.height / h;
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    let r = 0, g = 0, bl = 0, c = 0;
    for (let yy = Math.floor(y * sy); yy < (y + 1) * sy; yy += 3) for (let xx = Math.floor(x * sx); xx < (x + 1) * sx; xx += 3) { const o = (yy * hdr.width + xx) * 4; r += half ? THREE.DataUtils.fromHalfFloat(src[o]) : src[o]; g += half ? THREE.DataUtils.fromHalfFloat(src[o + 1]) : src[o + 1]; bl += half ? THREE.DataUtils.fromHalfFloat(src[o + 2]) : src[o + 2]; c += 1; }
    data[(y * w + x) * 3] = r / c; data[(y * w + x) * 3 + 1] = g / c; data[(y * w + x) * 3 + 2] = bl / c;
  }
  // irradiance on open ground, measured sky against analytic sky
  let eHdr = 0, eAna = 0; const tmp = new Float32Array(3);
  skyMap = { w, h, data, yaw: spec.yaw };
  for (let i = 0; i < 4000; i += 1) { const u1 = (i + 0.5) / 4000, u2 = (i * 0.61803398875) % 1, rr = Math.sqrt(u1), ph = u2 * 6.2831853, dx = rr * Math.cos(ph), dz = rr * Math.sin(ph), dy = Math.sqrt(1 - u1); sky(dx, dy, dz, tmp); eHdr += tmp[0] * 0.3 + tmp[1] * 0.5 + tmp[2] * 0.2; const k = Math.max(0, dx * SKY.keyDir[0] + dy * SKY.keyDir[1] + dz * SKY.keyDir[2]), l = SKY.zenith * (SKY.horizon + (1 - SKY.horizon) * dy) * (1 + SKY.glow * k * k * k); eAna += l * (SKY.tint[0] * 0.3 + SKY.tint[1] * 0.5 + SKY.tint[2] * 0.2); }
  const scale = eAna / Math.max(eHdr, 1e-6);
  for (let i = 0; i < data.length; i += 1) data[i] *= scale;
  console.log(`[bake] sky: ${spec.hdr} (yaw ${spec.yaw}), scaled x${scale.toFixed(3)} to the analytic sky's ground irradiance`);
}

function sky(dx: number, dy: number, dz: number, out: Float32Array): void {
  if (skyMap && dy > 0) {
    // equirectangular lookup; three's background yaw rotates the sky about +Y
    const cy = Math.cos(skyMap.yaw), sy = Math.sin(skyMap.yaw), rx = dx * cy - dz * sy, rz = dx * sy + dz * cy;
    const u = (Math.atan2(rz, rx) / 6.2831853 + 0.5) % 1, vv = Math.acos(Math.max(-1, Math.min(1, dy))) / Math.PI;
    const o = (Math.min(skyMap.h - 1, Math.floor(vv * skyMap.h)) * skyMap.w + Math.min(skyMap.w - 1, Math.floor(u * skyMap.w))) * 3;
    out[0] = skyMap.data[o]; out[1] = skyMap.data[o + 1]; out[2] = skyMap.data[o + 2]; return;
  }
  if (dy <= 0) { out[0] = GROUND_RADIANCE; out[1] = GROUND_RADIANCE; out[2] = GROUND_RADIANCE; return; }
  const k = Math.max(0, dx * SKY.keyDir[0] + dy * SKY.keyDir[1] + dz * SKY.keyDir[2]);
  const l = SKY.zenith * (SKY.horizon + (1 - SKY.horizon) * dy) * (1 + SKY.glow * k * k * k);
  out[0] = l * SKY.tint[0]; out[1] = l * SKY.tint[1]; out[2] = l * SKY.tint[2];
}

/** Worker: traces sample ranges. `prev` is the previous pass's gi (irradiance / PI) per sample. */
function runWorker(): void {
  const { prevBuf, giBuf, gdBuf, seed, assets, hdrSky } = workerData as { prevBuf: SharedArrayBuffer; giBuf: SharedArrayBuffer; gdBuf: SharedArrayBuffer; seed: number; assets: string; hdrSky: boolean };
  if (hdrSky) loadSky(assets);
  const P = prepare(assets), prev = new Float32Array(prevBuf), gi = new Float32Array(giBuf), gd = new Float32Array(gdBuf);
  const ray = new THREE.Ray(), rad = new Float32Array(3), bvh = P.bvh, L = P.lights, nL = L.length / 7;
  // light grid: 8 m cells
  const cell = 8, grid = new Map<string, number[]>();
  for (let i = 0; i < nL; i += 1) { const r = L[i * 7 + 6], x0 = Math.floor((L[i * 7] - r) / cell), x1 = Math.floor((L[i * 7] + r) / cell), y0 = Math.floor((L[i * 7 + 1] - r) / cell), y1 = Math.floor((L[i * 7 + 1] + r) / cell), z0 = Math.floor((L[i * 7 + 2] - r) / cell), z1 = Math.floor((L[i * 7 + 2] + r) / cell); for (let x = x0; x <= x1; x += 1) for (let y = y0; y <= y1; y += 1) for (let z = z0; z <= z1; z += 1) { const k = `${x},${y},${z}`, list = grid.get(k); if (list) list.push(i); else grid.set(k, [i]); } }
  let s = seed >>> 0;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  /** Radiance arriving along a ray: sky through any glass, or the previous pass's light leaving the surface it hits. */
  const trace = (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, bounce: boolean): void => {
    let tr = 1, tg = 1, tb = 1;
    for (let hop = 0; hop < 6; hop += 1) {
      ray.origin.set(ox, oy, oz); ray.direction.set(dx, dy, dz);
      const hit = bvh.raycastFirst(ray, THREE.DoubleSide);
      if (!hit) { sky(dx, dy, dz, rad); rad[0] *= tr; rad[1] *= tg; rad[2] *= tb; return; }
      const f = hit.faceIndex!, m = P.triMat[f] * 9;
      if (P.mats[m + 3] >= 0) { tr *= P.mats[m + 3]; tg *= P.mats[m + 4]; tb *= P.mats[m + 5]; ox = hit.point.x + dx * 0.02; oy = hit.point.y + dy * 0.02; oz = hit.point.z + dz * 0.02; continue; }
      let r = P.mats[m + 6], g = P.mats[m + 7], b = P.mats[m + 8];
      if (bounce) {
        const a = P.triSample[f * 3], bb = P.triSample[f * 3 + 1], c = P.triSample[f * 3 + 2];
        if (a >= 0) {
          // mean of the corners is enough at this density
          r += P.mats[m] * (prev[a * 3] + prev[bb * 3] + prev[c * 3]) / 3; g += P.mats[m + 1] * (prev[a * 3 + 1] + prev[bb * 3 + 1] + prev[c * 3 + 1]) / 3; b += P.mats[m + 2] * (prev[a * 3 + 2] + prev[bb * 3 + 2] + prev[c * 3 + 2]) / 3;
        }
      }
      rad[0] = r * tr; rad[1] = g * tg; rad[2] = b * tb; return;
    }
    rad[0] = rad[1] = rad[2] = 0;
  };
  const t = new THREE.Vector3(), bt = new THREE.Vector3(), nrm = new THREE.Vector3();
  // key lights (one per family): direction to the light and its irradiance
  const keys = (["exterior", "interior"] as const).map((f) => { let k; try { k = wyrdmarkLook(f).key; } catch { k = undefined; } if (!k) return null; const d = new THREE.Vector3(k.from[0] - k.to[0], k.from[1] - k.to[1], k.from[2] - k.to[2]).normalize(); return { d, c: k.color }; });
  /** Is the key visible from a point? Glass lets it through untinted, as the real-time shadow map does. */
  const keyVisible = (ox: number, oy: number, oz: number, d: THREE.Vector3): boolean => {
    for (let hop = 0; hop < 6; hop += 1) {
      ray.origin.set(ox, oy, oz); ray.direction.copy(d);
      const hit = bvh.raycastFirst(ray, THREE.DoubleSide);
      if (!hit) return true;
      if (P.mats[P.triMat[hit.faceIndex!] * 9 + 3] < 0) return false;
      ox = hit.point.x + d.x * 0.02; oy = hit.point.y + d.y * 0.02; oz = hit.point.z + d.z * 0.02;
    }
    return false;
  };
  parentPort!.on("message", (job: { from: number; to: number; spp: number; bounce: boolean; key: boolean; id: number }) => {
    const S = P.samples;
    for (let i = job.from; i < job.to; i += 1) {
      const nx = S[i * 6 + 3], ny = S[i * 6 + 4], nz = S[i * 6 + 5], px = S[i * 6] + nx * 0.02, py = S[i * 6 + 1] + ny * 0.02, pz = S[i * 6 + 2] + nz * 0.02;
      nrm.set(nx, ny, nz);
      if (Math.abs(nx) > 0.9) t.set(0, 1, 0); else t.set(1, 0, 0);
      t.cross(nrm).normalize(); bt.crossVectors(nrm, t);
      let r = 0, g = 0, b = 0, gx = 0, gy = 0, gz = 0;
      const o1 = rnd(), o2 = rnd();
      for (let k = 0; k < job.spp; k += 1) {
        // R2 low-discrepancy points with a per-sample shift, cosine-weighted over the hemisphere
        const u1 = (o1 + (k + 1) * 0.7548776662466927) % 1, u2 = (o2 + (k + 1) * 0.5698402909980532) % 1, rr = Math.sqrt(u1), ph = u2 * 6.283185307, lx = rr * Math.cos(ph), ly = rr * Math.sin(ph), lz = Math.sqrt(Math.max(0, 1 - u1));
        const dx = t.x * lx + bt.x * ly + nx * lz, dy = t.y * lx + bt.y * ly + ny * lz, dz = t.z * lx + bt.z * ly + nz * lz;
        trace(px, py, pz, dx, dy, dz, job.bounce);
        r += rad[0]; g += rad[1]; b += rad[2];
        const lum = rad[0] * 0.3 + rad[1] * 0.5 + rad[2] * 0.2; gx += dx * lum; gy += dy * lum; gz += dz * lum;
      }
      r /= job.spp; g /= job.spp; b /= job.spp; gx /= job.spp; gy /= job.spp; gz /= job.spp;
      // candles and baked lights: every one in range, with a shadow ray (no noise)
      const list = grid.get(`${Math.floor(px / cell)},${Math.floor(py / cell)},${Math.floor(pz / cell)}`);
      if (list) for (const li of list) {
        const lx = L[li * 7] - px, ly = L[li * 7 + 1] - py, lz = L[li * 7 + 2] - pz, d2 = lx * lx + ly * ly + lz * lz, d = Math.sqrt(d2), radius = L[li * 7 + 6];
        if (d >= radius) continue;
        const cos = (lx * nx + ly * ny + lz * nz) / d;
        if (cos <= 0) continue;
        ray.origin.set(px, py, pz); ray.direction.set(lx / d, ly / d, lz / d);
        const hit = bvh.raycastFirst(ray, THREE.DoubleSide, 0, d - 0.06);
        if (hit) continue;
        const fall = 1 - (d / radius) ** 2, w = (cos / Math.max(d2, 0.04)) * fall * fall / Math.PI;
        r += L[li * 7 + 3] * w; g += L[li * 7 + 4] * w; b += L[li * 7 + 5] * w;
        const lum = (L[li * 7 + 3] * 0.3 + L[li * 7 + 4] * 0.5 + L[li * 7 + 5] * 0.2) * w; gx += (lx / d) * lum; gy += (ly / d) * lum; gz += (lz / d) * lum;
      }
      // The key light is real-time; only its bounce is baked. So the bounce passes include its direct light (it
      // lights what the next pass gathers from) and the final pass leaves it out.
      const key = job.key ? keys[P.inside[i]] : null;
      if (key) { const cos = key.d.x * nx + key.d.y * ny + key.d.z * nz; if (cos > 0 && keyVisible(px, py, pz, key.d)) { r += (key.c[0] * cos) / Math.PI; g += (key.c[1] * cos) / Math.PI; b += (key.c[2] * cos) / Math.PI; } }
      gi[i * 3] = r; gi[i * 3 + 1] = g; gi[i * 3 + 2] = b;
      // gd: direction times how directional the light is (0 = uniform, 1 = from one direction)
      const lum = r * 0.3 + g * 0.5 + b * 0.2, inv = lum > 1e-7 ? 1 / lum : 0;
      gd[i * 3] = gx * inv; gd[i * 3 + 1] = gy * inv; gd[i * 3 + 2] = gz * inv;
    }
    parentPort!.postMessage({ done: job.id });
  });
  parentPort!.postMessage({ ready: true, samples: P.samples.length / 6 });
}

async function main(): Promise<void> {
  const args = process.argv.slice(2), opt: Record<string, string> = { spp: "192", workers: "3", passes: "3", low: "32" };
  for (let i = 0; i < args.length; i += 2) opt[args[i].replace(/^--/, "")] = args[i + 1];
  const zone = ZONE_MODULES.find((z) => z.id === opt.zone);
  if (!zone || !opt.out || !opt.assets) { console.error("usage: bake.ts --zone <cathedral|graveyard> --assets <asset root dir> --out <file> [--sky hdr|analytic] [--spp 192] [--low 32] [--passes 3] [--smooth 2] [--workers 3]"); process.exit(2); }
  const hdrSky = (opt.sky ?? "analytic") === "hdr";
  const t0 = Date.now(), P = prepare(opt.assets), nS = P.samples.length / 6;
  const family = zone.looks.interior ? "interior" : "exterior";
  const mine = P.meshes.filter((m) => familyOf(m.sector) === family), needed = new Uint8Array(nS);
  for (const m of mine) for (const id of m.ids) needed[id] = 1;
  console.log(`[bake] ${P.triMat.length} occluder triangles, ${nS} sample points (${needed.reduce((a, b) => a + b, 0)} in zone ${zone.id}), ${P.lights.length / 7} lights, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const prevBuf = new SharedArrayBuffer(nS * 12), giBuf = new SharedArrayBuffer(nS * 12), gdBuf = new SharedArrayBuffer(nS * 12), prev = new Float32Array(prevBuf), gi = new Float32Array(giBuf), gd = new Float32Array(gdBuf);
  const nW = Number(opt.workers), pool: Worker[] = [];
  await Promise.all(Array.from({ length: nW }, (_, w) => new Promise<void>((resolve, reject) => {
    const wk = new Worker(new URL(import.meta.url), { workerData: { prevBuf, giBuf, gdBuf, seed: 9001 + w * 7919, assets: opt.assets, hdrSky } });
    wk.once("message", (m: { samples: number }) => { if (m.samples !== nS) reject(new Error("worker built a different world")); else resolve(); });
    wk.once("error", reject); pool.push(wk);
  })));
  console.log(`[bake] ${nW} workers ready ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const runPass = (spp: number, bounce: boolean, key: boolean, only: Uint8Array | null, label: string) => new Promise<void>((resolve) => {
    // jobs: contiguous id ranges; with `only`, ranges that contain no needed sample are skipped
    const CH = 4000, jobs: [number, number][] = [];
    for (let a = 0; a < nS; a += CH) { const b = Math.min(nS, a + CH); let any = !only; if (only) for (let i = a; i < b && !any; i += 1) any = only[i] === 1; if (any) jobs.push([a, b]); }
    let next = 0, done = 0;
    for (const wk of pool) {
      const give = () => { if (next < jobs.length) { const id = next; next += 1; wk.postMessage({ from: jobs[id][0], to: jobs[id][1], spp, bounce, key, id }); } };
      wk.removeAllListeners("message");
      wk.on("message", () => { done += 1; if (done % Math.max(1, Math.floor(jobs.length / 5)) === 0) console.log(`[bake] ${label} ${Math.round((100 * done) / jobs.length)}%  ${((Date.now() - t0) / 1000).toFixed(0)} s`); if (done === jobs.length) resolve(); else give(); });
      give();
    }
  });
  const passes = Number(opt.passes);
  for (let p = 0; p < passes; p += 1) { await runPass(Number(opt.low), p > 0, true, null, `pass ${p + 1}/${passes + 1} (${opt.low} spp)`); prev.set(gi); }
  await runPass(Number(opt.spp), true, false, needed, `final gather (${opt.spp} spp)`);
  for (const wk of pool) await wk.terminate();
  // Smooth over the mesh: each sample moves halfway to the mean of the samples it shares a triangle with, when their
  // normals agree. Takes the grain out of the gather without blurring light round corners.
  for (let it = 0; it < Number(opt.smooth ?? "2"); it += 1) {
    const sum = new Float32Array(nS * 6), cnt = new Uint16Array(nS), S = P.samples;
    for (let f = 0; f < P.triSample.length; f += 3) for (let a = 0; a < 3; a += 1) {
      const i = P.triSample[f + a]; if (i < 0 || !needed[i]) continue;
      for (let b = 0; b < 3; b += 1) { const j = P.triSample[f + b]; if (b === a || j < 0 || j === i) continue; if (S[i * 6 + 3] * S[j * 6 + 3] + S[i * 6 + 4] * S[j * 6 + 4] + S[i * 6 + 5] * S[j * 6 + 5] < 0.86) continue; for (let k = 0; k < 3; k += 1) { sum[i * 6 + k] += gi[j * 3 + k]; sum[i * 6 + 3 + k] += gd[j * 3 + k]; } cnt[i] += 1; }
    }
    for (let i = 0; i < nS; i += 1) if (cnt[i]) for (let k = 0; k < 3; k += 1) { gi[i * 3 + k] = 0.5 * gi[i * 3 + k] + (0.5 * sum[i * 6 + k]) / cnt[i]; gd[i * 3 + k] = 0.5 * gd[i * 3 + k] + (0.5 * sum[i * 6 + 3 + k]) / cnt[i]; }
  }
  // write
  const man = { version: 1, zone: zone.id, meshes: [] as { name: string; count: number; offset: number }[] };
  let total = 0;
  for (const m of mine) { man.meshes.push({ name: m.name, count: m.count, offset: total }); total += m.count * 6; }
  const json = new TextEncoder().encode(JSON.stringify(man)), pad = (4 - ((8 + json.length) % 4)) % 4, buf = new ArrayBuffer(8 + json.length + pad + total * 2), dv = new DataView(buf);
  dv.setUint32(0, 0x49475957, true); dv.setUint32(4, json.length, true); new Uint8Array(buf, 8, json.length).set(json);
  const data = new Uint16Array(buf, 8 + json.length + pad, total);
  let o = 0, sum = 0, cnt = 0;
  for (const m of mine) {
    for (const src of [gi, gd]) for (let i = 0; i < m.count; i += 1) for (let k = 0; k < 3; k += 1) { const val = src[m.ids[i] * 3 + k]; data[o] = THREE.DataUtils.toHalfFloat(Math.max(-60000, Math.min(60000, val))); o += 1; if (src === gi) { sum += val; cnt += 1; } }
  }
  mkdirSync(dirname(opt.out), { recursive: true });
  writeFileSync(opt.out, new Uint8Array(buf));
  console.log(`[bake] wrote ${opt.out}: ${mine.length} meshes, ${(buf.byteLength / 1048576).toFixed(1)} MB, mean gi ${(sum / cnt).toFixed(4)}, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

if (isMainThread) void main(); else runWorker();
