// SPDX-License-Identifier: MIT
// Triangle count of every mesh a zone builds, largest first (instances counted). From the worktree root:
//   node --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import ./main-game-vr/node_modules/tsx/dist/loader.mjs shared/story/wyrdmark/tools/tris.ts
// ZONE=cathedral (default), N=30 rows, CT=<flags> for the cathedral A/B flags.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { Kit, buildWyrdmark, wyrdmarkModels } from "../index";
// ATTR=1: triangles handed to Kit.add per calling function and material (before tessellation)
const attr = new Map<string, number>();
if (process.env.ATTR) {
  const add = Kit.prototype.add;
  Kit.prototype.add = function (this: Kit, mat, geo, opts) {
    const list = Array.isArray(geo) ? geo : [geo];
    let t = 0; for (const g of list as THREE.BufferGeometry[]) t += (g.index ? g.index.count : g.attributes.position.count) / 3;
    const caller = (new Error().stack ?? "").split("\n")[2]?.trim().split(" ")[1] ?? "?";
    attr.set(`${caller} [${mat}]`, (attr.get(`${caller} [${mat}]`) ?? 0) + t);
    return add.call(this, mat, geo, opts);
  };
}
const assets = process.env.ASSETS ?? "main game/public/assets/story/wyrdmark";
const models: Record<string, ArrayBuffer> = {};
for (const p of wyrdmarkModels()) { try { const b = readFileSync(join(assets, p)); models[p] = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; } catch { /* other zone */ } }
const built = buildWyrdmark((k) => { const m = new THREE.MeshBasicMaterial(); m.name = k; return m; }, [process.env.ZONE ?? "cathedral"], models);
const rows: [number, string][] = []; let total = 0;
built.root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const g = m.geometry; let t = (g.index ? g.index.count : g.attributes.position.count) / 3; const inst = (m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1; t *= inst; total += t; rows.push([t, `${m.name} [${(m.material as THREE.Material).name}] x${inst}`]); });
rows.sort((a, b) => b[0] - a[0]);
for (const [t, n] of rows.slice(0, Number(process.env.N ?? 30))) console.log(String(Math.round(t)).padStart(8), n);
console.log("total", Math.round(total), "candles", built.candles.length);
if (attr.size) for (const [k, t] of [...attr].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log("  add", String(Math.round(t)).padStart(8), k);

// CAM=<camera>: what that camera draws (meshes whose world box meets its frustum), and what the interior floor mirror
// adds (mirrored camera with the oblique near plane, the skip list and the behind-the-floor cull of
// main game/src/story/wyrdmark/planar-reflection.ts). Approximate: three culls by bounding sphere, not box.
const camName = process.env.CAM;
if (camName) {
  const { ZONE_MODULES, BOARD_TOP } = await import("../index");
  const { mirrorCamera } = await import("../../../../main game/src/story/wyrdmark/planar-reflection");
  const spec = ZONE_MODULES.flatMap((z) => z.cameras).find((c) => c.name === camName)!;
  const cam = new THREE.PerspectiveCamera(spec.fov, 16 / 9, 0.12, 1800);
  cam.position.set(...(spec.position as [number, number, number])); cam.lookAt(...(spec.target as [number, number, number])); cam.updateMatrixWorld(true);
  cam.projectionMatrix.elements[9] += (spec.shiftY ?? 0) * 2; cam.projectionMatrix.elements[8] -= (spec.shiftX ?? 0) * 2; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  const mirror = new THREE.PerspectiveCamera(), tm = new THREE.Matrix4(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BOARD_TOP);
  mirrorCamera(cam, plane, mirror, tm, { eye: new THREE.Vector3(), fwd: new THREE.Vector3(), look: new THREE.Vector3(), clip: new THREE.Plane(), c: new THREE.Vector4(), q: new THREE.Vector4() });
  const frustum = (c: THREE.PerspectiveCamera) => new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
  const fMain = frustum(cam), fMirror = frustum(mirror);
  const RECEIVERS = /^wyrdmark\.(board\.|nave\.paving|static\.nave\.cathedral\.floor)/, SKIP = /^wyrdmark\.(sector\.under|nave\.statues|nave\.wallTomb|nave\.tomb\.|nave\.rubble|nave\.dropShards|under\.)/;
  const f = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld).setY(0).normalize();
  let near = Infinity;
  for (const x of [-1, 1]) { const d = new THREE.Vector3(x, -1, 0.5).unproject(cam).sub(cam.position); if (d.y < 0) near = Math.min(near, (d.x * f.x + d.z * f.z) * ((BOARD_TOP - cam.position.y) / d.y)); }
  built.root.updateMatrixWorld(true);
  const rowsC: [number, number, string][] = []; let main = 0, mir = 0;
  built.root.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    const inst = (m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh) : null;
    const box = new THREE.Box3();
    if (inst) { inst.computeBoundingBox(); box.copy(inst.boundingBox!); } else { m.geometry.computeBoundingBox(); box.copy(m.geometry.boundingBox!); }
    box.applyMatrix4(m.matrixWorld);
    const t = ((m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3) * (inst ? inst.count : 1);
    let skipped = false; for (let p: THREE.Object3D | null = m; p; p = p.parent) if (SKIP.test(p.name)) skipped = true;
    const c = box.getCenter(new THREE.Vector3()), h = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    const behind = (c.x - cam.position.x) * f.x + (c.z - cam.position.z) * f.z + Math.abs(f.x) * h.x + Math.abs(f.z) * h.z < near - 2;
    const a = fMain.intersectsBox(box) || m.frustumCulled === false ? t : 0;
    const b = !RECEIVERS.test(m.name) && !skipped && !behind && (fMirror.intersectsBox(box) || m.frustumCulled === false) ? t : 0;
    main += a; mir += b; if (a + b) rowsC.push([a, b, m.name]);
  });
  rowsC.sort((p, q) => q[0] + q[1] - p[0] - p[1]);
  console.log(`\n${camName}: main ${Math.round(main)}, mirror ${Math.round(mir)}, total ${Math.round(main + mir)} (near floor at ${near.toFixed(1)} m forward)`);
  for (const [a, b, n] of rowsC.slice(0, Number(process.env.N ?? 30))) console.log(String(Math.round(a)).padStart(8), String(Math.round(b)).padStart(8), n);
}
