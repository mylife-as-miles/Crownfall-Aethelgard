// The creator's two models from "Astra - The Great Library", prepared by scripts/chronicles/textures/
// import-library-models.mjs (quantized; the guardian simplified): the ornate candlestick on the reading table and
// the library guardian in the front's niches. Parsed once a session and cloned into each build; a model that
// cannot be had leaves the hall as it would be without it (the candlestick's place takes a cast candelabrum).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { publicUrl } from "../../../public-url";

export const LIBRARY_MODELS = {
  candlestick: "/assets/chronicles/library/ornate-candlestick.glb",
  guardian: "/assets/chronicles/library/library-guardian.glb",
} as const;

export type HallModelId = keyof typeof LIBRARY_MODELS;

const parsed = new Map<HallModelId, Promise<THREE.Object3D | null>>();

/** A model's scene, or null where it could not be fetched or parsed. */
export function loadHallModel(id: HallModelId): Promise<THREE.Object3D | null> {
  let pending = parsed.get(id);
  if (!pending) {
    pending = new GLTFLoader().loadAsync(publicUrl(LIBRARY_MODELS[id]))
      .then((gltf) => gltf.scene as THREE.Object3D)
      .catch((error: unknown) => { console.warn(`The library's ${id} could not be loaded.`, error); parsed.delete(id); return null; });
    parsed.set(id, pending);
  }
  return pending;
}

/** Every mesh's geometry under a model, merged per material name into world-space copies. */
export function modelParts(model: THREE.Object3D): Map<string, THREE.BufferGeometry[]> {
  const parts = new Map<string, THREE.BufferGeometry[]>();
  model.updateMatrixWorld(true);
  model.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const name = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material).name || "default";
    const list = parts.get(name) ?? [];
    list.push(floatCopy(mesh.geometry).applyMatrix4(mesh.matrixWorld));
    parts.set(name, list);
  });
  return parts;
}

/** A copy with every attribute as plain floats (quantized attributes would clamp once moved into the world). */
function floatCopy(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes) as [string, THREE.BufferAttribute | THREE.InterleavedBufferAttribute][]) {
    const size = attribute.itemSize, values = new Float32Array(attribute.count * size);
    const read = [attribute.getX, attribute.getY, attribute.getZ, attribute.getW];
    for (let i = 0; i < attribute.count; i++) for (let k = 0; k < size; k++) values[i * size + k] = read[k].call(attribute, i);
    out.setAttribute(name, new THREE.BufferAttribute(values, size));
  }
  if (geometry.index) out.setIndex(geometry.index.clone());
  return out;
}
