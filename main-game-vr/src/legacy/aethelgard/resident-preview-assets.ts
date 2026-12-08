import { AssetManager, Box3, Matrix4, type Object3D } from '@iwsdk/core';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { loadVerifiedResidentPreviewGlb, type ResidentPreviewGlb } from '../../../../shared/legacy/aethelgard/resident-preview-input';
import { assertResidentPreviewTextures } from '../../../../shared/legacy/aethelgard/resident-preview-textures';

export interface VerifiedResidentPreviewPort {
  currentWorld(): object;
  cached(id: string): GLTF | null;
  bytes(asset: ResidentPreviewGlb, signal: AbortSignal): Promise<ArrayBuffer>;
  blob(bytes: ArrayBuffer): string;
  revoke(url: string): void;
  parse(url: string, id: string): Promise<GLTF>;
}
type Lease = { identity: string; promise: Promise<GLTF> };
const identity = (asset: ResidentPreviewGlb): string => JSON.stringify([asset.url, asset.bytes, asset.sha256]);
/** Check the borrowed root BEFORE Three updates its matrices. In particular,
 * updateMatrix() would erase a manual matrix when its TRS happens to be unit. */
export function readNativeResidentSourceBounds(source: Object3D): Box3 {
  const unit = new Matrix4();
  if (source.parent || source.position.x !== 0 || source.position.y !== 0 || source.position.z !== 0
    || source.scale.x !== 1 || source.scale.y !== 1 || source.scale.z !== 1
    || source.quaternion.x !== 0 || source.quaternion.y !== 0 || source.quaternion.z !== 0 || Math.abs(source.quaternion.w) !== 1
    || !source.matrix.equals(unit) || !source.matrixWorld.equals(unit)) {
    throw Error('Verified village source must retain its original unit root frame.');
  }
  source.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(source);
  if (bounds.isEmpty() || ![...bounds.min.toArray(), ...bounds.max.toArray()].every(Number.isFinite)) throw Error('Verified village source bounds are invalid.');
  return bounds;
}
function observer<T>(job: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(Error('Resident preview observer was cancelled.'));
  return new Promise((resolve, reject) => {
    const aborted = () => { signal.removeEventListener('abort', aborted); reject(Error('Resident preview observer was cancelled.')); };
    signal.addEventListener('abort', aborted, { once: true });
    job.then(value => { signal.removeEventListener('abort', aborted); if (!signal.aborted) resolve(value); },
      error => { signal.removeEventListener('abort', aborted); reject(error); });
  });
}
/** Cache ownership belongs to the SDK. A cancelled preview stops observing;
 * it never rolls back or disposes a template another preview may borrow. */
export function createVerifiedResidentPreviewCache(port: VerifiedResidentPreviewPort) {
  const worlds = new WeakMap<object, Map<string, Lease>>();
  return async (world: object, id: string, asset: ResidentPreviewGlb, signal: AbortSignal): Promise<GLTF> => {
    signal.throwIfAborted();
    if (port.currentWorld() !== world) throw Error('Resident preview SDK world changed.');
    let entries = worlds.get(world); if (!entries) { entries = new Map(); worlds.set(world, entries); }
    let lease = entries.get(id);
    if (lease && lease.identity !== identity(asset)) throw Error('Resident preview cache identity changed; restart the development world.');
    if (!lease) {
      if (port.cached(id)) throw Error('Resident preview refuses a previously loaded, unverified SDK asset slot.');
      const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 30000);
      const attempt: Lease = { identity: identity(asset), promise: null as unknown as Promise<GLTF> };
      attempt.promise = (async () => {
        try {
          const bytes = await port.bytes(asset, controller.signal);
          // This is the HTTP transfer deadline, not an end-to-end load budget.
          clearTimeout(timeout);
          if (port.currentWorld() !== world || port.cached(id)) throw Error('Resident preview SDK world or unverified asset slot changed during transfer.');
          const blob = port.blob(bytes);
          try {
            // Public SDK loading owns its configured finite parse timeout
            // (30 seconds by default), without changing its global setting, and
            // rejects/discards late callbacks. Keep the Blob alive until it settles.
            const gltf = await port.parse(blob, id);
            if (port.currentWorld() !== world || port.cached(id) !== gltf) throw Error('Resident preview cached source identity changed.');
            return gltf;
          } finally { port.revoke(blob); }
        } finally { clearTimeout(timeout); }
      })().catch(error => { if (entries!.get(id) === attempt) entries!.delete(id); throw error; });
      entries.set(id, attempt); lease = attempt;
    }
    const gltf = await observer(lease.promise, signal);
    signal.throwIfAborted();
    if (port.currentWorld() !== world || port.cached(id) !== gltf) throw Error('Resident preview no longer owns the verified SDK cache identity.');
    return gltf;
  };
}

export const loadNativeVerifiedResidentPreviewAsset = createVerifiedResidentPreviewCache({
  currentWorld: () => AssetManager.world,
  cached: id => AssetManager.getGLTF(id, { shared: true }),
  bytes: loadVerifiedResidentPreviewGlb,
  blob: bytes => URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' })),
  revoke: url => URL.revokeObjectURL(url),
  parse: async (url, id) => {
    const gltf = await AssetManager.loadGLTF(url, id);
    // GLTFLoader can resolve after a required image fails. Both village and
    // actor must retain every declared decoded map before the lease succeeds.
    // The cached template remains SDK-owned even when this assertion rejects.
    assertResidentPreviewTextures(gltf);
    return gltf;
  },
});
