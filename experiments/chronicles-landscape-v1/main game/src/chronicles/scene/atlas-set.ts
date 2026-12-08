import * as THREE from 'three';
import { RELIEF_ASPECT, type ReliefMesh } from '../../../../shared/chronicles/archive/relief';
import { atlasHeightAt, atlasTerrainColor, createAtlasInstances, type AtlasShape } from '../../../../shared/chronicles/archive/landscape';
import type { Quality } from '../../settings-types';

export interface AtlasSet {
  group: THREE.Group;
  terrain: THREE.Mesh;
  key: THREE.DirectionalLight;
  update(time: number, still: boolean): void;
  dispose(): void;
}
export const TABLE_COLOR = '#18272c';
export const SET_REACH = 0;
export function surfacePoint(at: readonly [number, number], lift: number, out: THREE.Vector3): THREE.Vector3 {
  return out.set(at[0] - .5, atlasHeightAt(at[0], at[1]) + lift, (at[1] - .5) * RELIEF_ASPECT);
}
/** Shared landforms, actual instanced settlements/forests and daylight. No image backdrop. */
export function createAtlasSet(mesh: ReliefMesh, _painting: THREE.Texture | null, quality: Quality, _anisotropy: number): AtlasSet {
  const group = new THREE.Group();
  group.name = 'Crownfall Atlas landscape';
  const shadows = quality !== 'low';
  const geometries: THREE.BufferGeometry[] = [], materials: THREE.Material[] = [];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(mesh.uvs, 2));
  geometry.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  geometry.setDrawRange(0, mesh.groups[0].count);
  const colors = new Float32Array(mesh.vertexCount * 3);
  for (let i = 0; i < mesh.vertexCount; i++) {
    atlasTerrainColor(mesh.positions[i * 3] / mesh.width + .5, mesh.positions[i * 3 + 2] / mesh.depth + .5,
      mesh.positions[i * 3 + 1] / mesh.width, mesh.normals[i * 3 + 1], colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 vAtlasPoint;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAtlasPoint = position;');
    shader.fragmentShader = 'varying vec3 vAtlasPoint;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float grain = sin(vAtlasPoint.x * 2341. + sin(vAtlasPoint.z * 1873.)) * sin(vAtlasPoint.z * 2117. + vAtlasPoint.y * 3411.);
      diffuseColor.rgb *= .94 + .06 * grain;
    `);
  };
  const terrain = new THREE.Mesh(geometry, material);
  terrain.name = 'Sculpted terrain';
  terrain.castShadow = shadows; terrain.receiveShadow = shadows;
  group.add(terrain); geometries.push(geometry); materials.push(material);
  // Continue the land beyond the archive's image rectangle. This is terrain,
  // so zooming/turning never reveals a physical map-board edge.
  const count = 80, span = 1.6, step = span / count, outsidePositions: number[] = [], outsideColors: number[] = [], outsideIndices: number[] = [];
  const tint = new Float32Array(3);
  for (let row = 0; row <= count; row++) for (let col = 0; col <= count; col++) {
    const x = -.3 + col * step, y = -.3 + row * step, h = atlasHeightAt(x, y);
    const dx = (atlasHeightAt(x + .001, y) - atlasHeightAt(x - .001, y)) / .002;
    const dz = (atlasHeightAt(x, y + .001) - atlasHeightAt(x, y - .001)) / (.002 * RELIEF_ASPECT);
    atlasTerrainColor(x, y, h, 1 / Math.hypot(dx, 1, dz), tint, 0);
    outsidePositions.push(x - .5, h, (y - .5) * RELIEF_ASPECT); outsideColors.push(...tint);
    if (col < count && row < count) {
      if (x >= -.00001 && x + step <= 1.00001 && y >= -.00001 && y + step <= 1.00001) continue;
      const at = row * (count + 1) + col;
      outsideIndices.push(at, at + count + 1, at + 1, at + 1, at + count + 1, at + count + 2);
    }
  }
  const outsideGeometry = new THREE.BufferGeometry();
  outsideGeometry.setAttribute('position', new THREE.Float32BufferAttribute(outsidePositions, 3));
  outsideGeometry.setAttribute('color', new THREE.Float32BufferAttribute(outsideColors, 3));
  outsideGeometry.setIndex(outsideIndices); outsideGeometry.computeVertexNormals();
  const continuation = new THREE.Mesh(outsideGeometry, material); continuation.name = 'Terrain continuation';
  continuation.receiveShadow = shadows; group.add(continuation); geometries.push(outsideGeometry);
  const shapes: Record<AtlasShape, THREE.BufferGeometry> = {
    block: new THREE.BoxGeometry(1, 1, 1),
    round: new THREE.CylinderGeometry(.5, .5, 1, 10),
    spire: new THREE.ConeGeometry(.5, 1, 10),
    pyramid: new THREE.ConeGeometry(Math.SQRT1_2, 1, 4),
    pine: new THREE.ConeGeometry(.5, 1, 7),
    canopy: new THREE.IcosahedronGeometry(.5, 0),
    rock: new THREE.IcosahedronGeometry(.5, 0),
  };
  for (const [name, shape] of Object.entries(shapes)) {
    if (name === 'pyramid') shape.rotateY(Math.PI / 4);
    shape.translate(0, .5, 0); geometries.push(shape);
  }
  const objects = createAtlasInstances(quality);
  const objectMaterial = new THREE.MeshStandardMaterial({ roughness: .92, metalness: 0 });
  materials.push(objectMaterial);
  const matrix = new THREE.Matrix4(), rotation = new THREE.Quaternion(), axis = new THREE.Vector3(0, 1, 0);
  const position = new THREE.Vector3(), scale = new THREE.Vector3(), color = new THREE.Color();
  for (const shape of Object.keys(shapes) as AtlasShape[]) {
    const batch = objects.filter((object) => object.shape === shape);
    if (!batch.length) continue;
    const instances = new THREE.InstancedMesh(shapes[shape], objectMaterial, batch.length);
    instances.name = `Atlas ${shape}`;
    batch.forEach((object, i) => {
      position.fromArray(object.position); scale.fromArray(object.scale);
      rotation.setFromAxisAngle(axis, object.yaw);
      matrix.compose(position, rotation, scale);
      instances.setMatrixAt(i, matrix); instances.setColorAt(i, color.set(object.color));
    });
    instances.castShadow = shadows && shape !== 'canopy' && shape !== 'pine' && shape !== 'rock';
    instances.receiveShadow = shadows;
    instances.computeBoundingSphere(); group.add(instances);
  }
  const seaGeometry = new THREE.PlaneGeometry(8, 8);
  seaGeometry.rotateX(-Math.PI / 2);
  const seaMaterial = new THREE.MeshBasicMaterial({ color: '#193942' });
  const sea = new THREE.Mesh(seaGeometry, seaMaterial);
  sea.position.y = -.013; sea.name = 'Distant sea';
  group.add(sea); geometries.push(seaGeometry); materials.push(seaMaterial);
  const hemisphere = new THREE.HemisphereLight('#d6e6f1', '#4e5040', 1.3);
  const key = new THREE.DirectionalLight('#fff0d4', 1.85);
  key.position.set(-.8, 1.6, .55); key.castShadow = shadows;
  if (shadows) {
    key.shadow.mapSize.setScalar(quality === 'high' ? 2048 : 1024);
    Object.assign(key.shadow.camera, { left: -.65, right: .65, top: .6, bottom: -.6, near: .5, far: 3 });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.bias = -.0002; key.shadow.normalBias = .0008; key.shadow.radius = 3;
  }
  group.add(hemisphere, key, key.target);
  return {
    group, terrain, key,
    update() { /* The landscape geometry and its light are static. */ },
    dispose() {
      for (const item of geometries) item.dispose();
      for (const item of materials) item.dispose();
      key.shadow.dispose();
      group.traverse((object) => { if (object instanceof THREE.InstancedMesh) object.dispose(); });
    },
  };
}
