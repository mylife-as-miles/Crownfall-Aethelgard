// SPDX-License-Identifier: MIT
// Exterior light bake for the graveyard zone (sectors "yard" and "facade"): sky irradiance with occlusion and one
// approximate bounce, per vertex, written in the stage's baked-light format (WYGI: gi = irradiance / PI, gd = the
// cosine-weighted mean direction of the light). By day the sky is the layout's overcast model (SKY: zenith, horizon, a
// soft glow towards keyDir). At NIGHT (the default) it bakes what the real-time moon key does not give: the dim blue
// sky fill with a glow towards the moon, the moon's first bounce (one shadow ray per hit), and the warm practicals
// (grave candles and lanterns from the Kit: inverse square with a window, one visibility ray each). The moon's direct
// light is a shadow-mapped real-time light in the desktop zone. Occluders are this zone's own geometry.
//
//   node --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import ./main-game-vr/node_modules/tsx/dist/loader.mjs \
//     shared/story/wyrdmark/zones/graveyard/tools/bake-sky.ts --out <asset root>/graveyard/bake/gi.bin [--rays 48] [--procs 3]
//
// The parent process splits the vertices between `procs` children (each rebuilds the same deterministic world).

import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { SKY, buildWyrdmark, wyrdmarkSurfaces } from "../../../index";
import { MOON_DIR, NIGHT, NIGHT_LIGHT } from "../plan";
import { livePracticals } from "../practicals";

const args = process.argv.slice(2), opt: Record<string, string> = { out: "gi.bin", rays: "48", procs: "3", part: "" };
for (let i = 0; i < args.length; i += 2) opt[args[i].replace(/^--/, "")] = args[i + 1];
const RAYS = Number(opt.rays), PROCS = Number(opt.procs);
mkdirSync(dirname(opt.out), { recursive: true });

const surfaces = wyrdmarkSurfaces();
const built = buildWyrdmark((key) => { const m = new THREE.MeshBasicMaterial(); m.name = key; return m; }, ["graveyard"]);
built.root.updateMatrixWorld(true);

interface Target { mesh: THREE.Mesh; count: number; first: number; inst: boolean }
const targets: Target[] = [], occluders: THREE.Mesh[] = [];
let total = 0;
built.root.traverse((o) => {
  const mesh = o as THREE.Mesh;
  if (!mesh.isMesh || mesh.userData.gi === false) return;
  // instanced litter (grass, leaves) flagged giInstanced: one sample per instance at its anchor; never an occluder
  if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
    if (mesh.userData.giInstanced === true && (mesh.userData.sector === "yard" || mesh.userData.sector === "facade")) { const c = (mesh as THREE.InstancedMesh).count; targets.push({ mesh, count: c, first: total, inst: true }); total += c; }
    return;
  }
  const spec = surfaces[mesh.userData.matKey as string];
  if (spec?.bake?.ignore !== true || mesh.userData.matKey === "graveyard.shell") occluders.push(mesh);
  if (mesh.userData.sector !== "yard" && mesh.userData.sector !== "facade") return;
  targets.push({ mesh, count: mesh.geometry.attributes.position.count, first: total, inst: false }); total += mesh.geometry.attributes.position.count;
});

function header(): { json: Uint8Array; pad: number } {
  let off = 0; const meshes = targets.map((t) => { const e = { name: t.mesh.name, count: t.count, offset: off }; off += t.count * 6; return e; });
  const json = new TextEncoder().encode(JSON.stringify({ meshes, meta: { tool: "graveyard/bake-sky", rays: RAYS } }));
  return { json, pad: (4 - ((8 + json.length) % 4)) % 4 };
}

if (!opt.part) {
  // ---------------- parent: run the parts, then assemble the file
  const t0 = Date.now(), names = new Set(targets.map((t) => t.mesh.name));
  if (names.size !== targets.length) throw new Error("bake-sky: mesh names are not unique");
  console.log(`bake-sky: ${targets.length} meshes, ${total} vertices, ${RAYS} rays each, ${PROCS} processes`);
  const parts = await Promise.all(Array.from({ length: PROCS }, (_, i) => new Promise<string>((resolve, reject) => {
    const file = `${opt.out}.part${i}`;
    const child = spawn(process.execPath, [...process.execArgv, process.argv[1], "--out", file, "--rays", String(RAYS), "--procs", String(PROCS), "--part", String(i)], { stdio: ["ignore", "inherit", "inherit"] });
    child.on("exit", (code) => (code === 0 ? resolve(file) : reject(new Error(`part ${i} failed (${code})`))));
  })));
  const all = new Float32Array(total * 6);
  for (const file of parts) { const buf = readFileSync(file), f = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4), from = f[0], n = f[1]; all.set(f.subarray(2, 2 + n * 6), from * 6); unlinkSync(file); }
  // vertices buried inside other solids carry no light of their own: spread the light of their triangle neighbours into them
  let filled = 0;
  for (const t of targets) {
    const idx = t.mesh.geometry.index; if (!idx || t.inst) continue;
    for (let pass = 0; pass < 12; pass += 1) {
      const sum = new Map<number, number[]>();
      for (let i = 0; i < idx.count; i += 3) {
        const v = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)], ok = v.filter((k) => all[(t.first + k) * 6] >= 0);
        if (ok.length === 0 || ok.length === 3) continue;
        for (const k of v) if (all[(t.first + k) * 6] < 0) { const s = sum.get(k) ?? [0, 0, 0, 0, 0, 0, 0]; for (const q of ok) { for (let c = 0; c < 6; c += 1) s[c] += all[(t.first + q) * 6 + c]; s[6] += 1; } sum.set(k, s); }
      }
      if (!sum.size) break;
      for (const [k, s] of sum) { for (let c = 0; c < 6; c += 1) all[(t.first + k) * 6 + c] = s[c] / s[6]; filled += 1; }
    }
    for (let i = 0; i < t.count; i += 1) if (all[(t.first + i) * 6] < 0) { all[(t.first + i) * 6] = all[(t.first + i) * 6 + 1] = all[(t.first + i) * 6 + 2] = NIGHT ? 0.01 : 0.05; }
  }
  console.log(`bake-sky: ${filled} buried vertices filled from neighbours`);
  const { json, pad } = header(), out = new ArrayBuffer(8 + json.length + pad + total * 6 * 2), dv = new DataView(out);
  dv.setUint32(0, 0x49475957, true); dv.setUint32(4, json.length, true); new Uint8Array(out, 8, json.length).set(json);
  const data = new Uint16Array(out, 8 + json.length + pad);
  let o = 0, sum = 0;
  for (const t of targets) {
    for (let i = 0; i < t.count; i += 1) for (let k = 0; k < 3; k += 1) { const v = all[(t.first + i) * 6 + k]; sum += v; data[o + i * 3 + k] = THREE.DataUtils.toHalfFloat(Math.min(60000, v)); }
    for (let i = 0; i < t.count; i += 1) for (let k = 0; k < 3; k += 1) data[o + t.count * 3 + i * 3 + k] = THREE.DataUtils.toHalfFloat(all[(t.first + i) * 6 + 3 + k]);
    o += t.count * 6;
  }
  writeFileSync(opt.out, Buffer.from(out));
  console.log(`bake-sky: wrote ${opt.out} (${(out.byteLength / 1048576).toFixed(1)} MB), mean gi ${(sum / (total * 3)).toFixed(3)}, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} else {
  // ---------------- child: one slice of the vertices
  const part = Number(opt.part), from = Math.floor((total * part) / PROCS), to = Math.floor((total * (part + 1)) / PROCS);
  // occluder soup in world space, with the bounce albedo per triangle
  let tris = 0; for (const m of occluders) tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
  const pos = new Float32Array(tris * 9), alb = new Float32Array(tris), v = new THREE.Vector3();
  let w = 0, ti = 0;
  for (const m of occluders) {
    const g = m.geometry, p = g.attributes.position as THREE.BufferAttribute, idx = g.index, n = idx ? idx.count : p.count, a = surfaces[m.userData.matKey as string]?.bake?.albedo ?? [0.15, 0.15, 0.15], lum = (a[0] + a[1] + a[2]) / 3;
    for (let i = 0; i < n; i += 1) { v.fromBufferAttribute(p, idx ? idx.getX(i) : i).applyMatrix4(m.matrixWorld); pos[w++] = v.x; pos[w++] = v.y; pos[w++] = v.z; if (i % 3 === 0) alb[ti++] = lum; }
  }
  const soup = new THREE.BufferGeometry(); soup.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const bvh = new MeshBVH(soup, { maxLeafTris: 6 });
  const key = NIGHT ? new THREE.Vector3(MOON_DIR[0], MOON_DIR[1], MOON_DIR[2]).normalize() : new THREE.Vector3(SKY.keyDir[0], SKY.keyDir[1], SKY.keyDir[2]).normalize();
  const NL = NIGHT_LIGHT;
  const sky = (d: THREE.Vector3): number => NIGHT
    ? (d.y >= 0 ? NL.sky * (NL.horizon + (1 - NL.horizon) * d.y) * (1 + NL.glow * Math.max(0, d.dot(key)) ** 3) + NL.afterglow * NL.sky * Math.max(0, d.x * NL.afterglowDir[0] + d.z * NL.afterglowDir[2]) ** 2 * (1 - d.y) ** 3 : NL.sky * 0.12)
    : (d.y >= 0 ? (SKY.horizon + (1 - SKY.horizon) * d.y) * (1 + SKY.glow * Math.max(0, d.dot(key)) ** 2) : 0.07);
  /** Radiance leaving a surface with normal n under the open sky, before its albedo (a rough stand-in for a second trace). */
  const open = (ny: number): number => (0.16 + 0.42 * Math.max(0, ny) + 0.14 * (1 + ny) * 0.5) * (NIGHT ? NL.sky * 0.9 : 1);
  // practicals: x y z r g b radius (candles first, then lanterns and glows)
  const lamps: number[] = [];
  // the clusters and lanterns the hero cameras see are real-time point lights in the desktop zone instead (practicals.ts)
  const live = NIGHT ? livePracticals(built.candles, built.lights) : null;
  if (NIGHT) {
    for (const [ci, c] of built.candles.entries()) if ((c.sector === "yard" || c.sector === "facade") && !live?.candles.has(ci)) lamps.push(c.x, c.y, c.z, NL.candleTint[0] * NL.candle * c.power, NL.candleTint[1] * NL.candle * c.power, NL.candleTint[2] * NL.candle * c.power, NL.candleRadius);
    for (const [li, l] of built.lights.entries()) if ((l.sector === "yard" || l.sector === "facade") && !live?.baked.has(li)) lamps.push(l.position[0], l.position[1], l.position[2], l.color[0], l.color[1], l.color[2], l.radius ?? 16);
  }
  const shadowRay = new THREE.Ray(), toL = new THREE.Vector3(), hp = new THREE.Vector3(), warm = new THREE.Vector3();
  const out = new Float32Array(2 + (to - from) * 6); out[0] = from; out[1] = to - from;
  const n = new THREE.Vector3(), p = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), d = new THREE.Vector3(), ray = new THREE.Ray(), m3 = new THREE.Matrix3(), acc = new THREE.Vector3();
  const S = Math.round(Math.sqrt(RAYS)), K = S * S;
  for (const t of targets) {
    if (t.first + t.count <= from || t.first >= to) continue;
    const g = t.mesh.geometry, P = g.attributes.position as THREE.BufferAttribute, N = g.attributes.normal as THREE.BufferAttribute;
    const im = t.inst ? (t.mesh as THREE.InstancedMesh) : null, anchor = new THREE.Vector3(...((t.mesh.userData.giAnchor as number[] | undefined) ?? [0, 0.3, 0])), inor = new THREE.Vector3(...((t.mesh.userData.giNormal as number[] | undefined) ?? [0, 1, 0])), mi = new THREE.Matrix4();
    m3.getNormalMatrix(t.mesh.matrixWorld);
    for (let i = Math.max(0, from - t.first); i < Math.min(t.count, to - t.first); i += 1) {
      if (im) { im.getMatrixAt(i, mi); mi.premultiply(t.mesh.matrixWorld); p.copy(anchor).applyMatrix4(mi); n.copy(inor).applyMatrix3(m3.getNormalMatrix(mi)).normalize(); }
      else { p.fromBufferAttribute(P, i).applyMatrix4(t.mesh.matrixWorld); n.fromBufferAttribute(N, i).applyMatrix3(m3).normalize(); }
      if (Math.abs(n.y) < 0.9) t1.set(0, 1, 0).cross(n).normalize(); else t1.set(1, 0, 0).cross(n).normalize();
      t2.crossVectors(n, t1);
      let h = Math.imul((p.x * 8191) | 0, 374761393) ^ Math.imul((p.y * 8191) | 0, 668265263) ^ Math.imul((p.z * 8191) | 0, 1274126177); h = (h ^ (h >>> 13)) >>> 0;
      const rot = (h / 4294967296) * Math.PI * 2, jit = ((h >>> 8) & 255) / 255;
      let e = 0, buried = 0; acc.set(0, 0, 0);
      ray.origin.copy(p).addScaledVector(n, 0.035);
      for (let a = 0; a < S; a += 1) for (let b = 0; b < S; b += 1) {
        const u1 = (a + 0.25 + 0.5 * jit) / S, u2 = (b + 0.5) / S, r = Math.sqrt(u1), phi = u2 * Math.PI * 2 + rot, z = Math.sqrt(1 - u1);
        d.copy(n).multiplyScalar(z).addScaledVector(t1, r * Math.cos(phi)).addScaledVector(t2, r * Math.sin(phi)).normalize();
        ray.direction.copy(d);
        const hit = bvh.raycastFirst(ray, THREE.DoubleSide);
        let L: number;
        if (!hit) L = sky(d);
        else {
          const fn = hit.face!.normal, back = fn.dot(d) > 0, ny = back ? -fn.y : fn.y; if (back && hit.distance < 2.5) buried += 1;
          L = open(ny);
          if (NIGHT && !back) {                        // the moon's first bounce off what this ray sees
            const mu = fn.dot(key);
            if (mu > 0.02) { hp.copy(ray.origin).addScaledVector(d, hit.distance).addScaledVector(fn, 0.03); shadowRay.origin.copy(hp); shadowRay.direction.copy(key); if (!bvh.raycastFirst(shadowRay, THREE.DoubleSide)) L += NL.moon * mu; }
          }
          L *= alb[hit.faceIndex!] * (hit.distance < 0.25 ? hit.distance / 0.25 : 1);
        }
        e += L; acc.addScaledVector(d, L);
      }
      // warm practicals: point lights with a smooth window to zero at their radius, one visibility ray each
      warm.set(0, 0, 0);
      for (let q = 0; q < lamps.length; q += 7) {
        toL.set(lamps[q] - p.x, lamps[q + 1] - p.y, lamps[q + 2] - p.z); const d2 = toL.lengthSq(), R = lamps[q + 6];
        if (d2 > R * R) continue;
        const dist = Math.sqrt(d2); toL.multiplyScalar(1 / dist); const mu = n.dot(toL);
        if (mu <= 0) continue;
        shadowRay.origin.copy(ray.origin); shadowRay.direction.copy(toL);
        const h2 = bvh.raycastFirst(shadowRay, THREE.DoubleSide);
        if (h2 && h2.distance < dist - 0.06) continue;
        const win = (1 - (d2 / (R * R)) ** 2) ** 2, f = (mu * win) / (d2 + 0.03);
        warm.x += lamps[q + 3] * f; warm.y += lamps[q + 4] * f; warm.z += lamps[q + 5] * f;
        acc.addScaledVector(toL, (lamps[q + 3] + lamps[q + 4] + lamps[q + 5]) * f * (K / 3));
      }
      e /= K;
      const o = 2 + (t.first + i - from) * 6, len = acc.length() || 1, dir = Math.min(1, acc.length() / ((e + (warm.x + warm.y + warm.z) / 3) * K + 1e-6));
      if (buried > K * 0.3) { out[o] = -1; continue; }             // inside a solid: the parent fills it from its neighbours
      if (NIGHT) { out[o] = e * NL.skyTint[0] + warm.x; out[o + 1] = e * NL.skyTint[1] + warm.y; out[o + 2] = e * NL.skyTint[2] + warm.z; }
      else { out[o] = e * 0.97; out[o + 1] = e * 0.99; out[o + 2] = e * 1.04; }
      out[o + 3] = (acc.x / len) * dir; out[o + 4] = (acc.y / len) * dir; out[o + 5] = (acc.z / len) * dir;
    }
  }
  writeFileSync(opt.out, Buffer.from(out.buffer));
}
