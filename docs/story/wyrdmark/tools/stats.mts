import * as THREE from 'three';
import { buildWyrdmark } from '/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-env-wt/shared/story/wyrdmark/index.ts';
const t0 = performance.now();
const mats = new Map<string, THREE.Material>();
const built = buildWyrdmark((key) => { let m = mats.get(key); if (!m) { m = new THREE.MeshStandardMaterial(); m.name = key; mats.set(key, m); } return m; });
let tris = 0, verts = 0, meshes = 0; const perZone: Record<string, number> = {}, perMat: Record<string, number> = {};
built.root.traverse((o: any) => { if (!o.isMesh) return; meshes++; const g = o.geometry; const t = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); tris += t; verts += g.attributes.position.count; perZone[o.userData.sector] = (perZone[o.userData.sector] || 0) + t; perMat[o.material.name] = (perMat[o.material.name] || 0) + t; });
console.log('build ms', Math.round(performance.now() - t0), 'meshes', meshes, 'tris', Math.round(tris), 'verts', verts, 'candles', built.candles.length, 'windows', built.windows.length);
console.log(perZone); console.log(perMat);
