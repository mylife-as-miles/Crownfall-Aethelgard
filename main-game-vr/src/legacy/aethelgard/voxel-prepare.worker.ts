import {createVoxelSourceIndex, type VoxelRegionSource} from '../../../../shared/legacy/aethelgard/environment/voxel-source-index';
import type {VoxelVolumeGrid} from '../../../../shared/legacy/aethelgard/environment/voxel-volume';
import {hashVoxelRegionSource} from '../../../../shared/legacy/aethelgard/environment/voxel-source-hash';
type Message = {id: number} & ({kind: 'init'; source: VoxelRegionSource} | {kind: 'volume'; grid: VoxelVolumeGrid});
let source: ReturnType<typeof createVoxelSourceIndex> | null = null;
let initializing = false;
self.onmessage = async ({data}: MessageEvent<Message>) => {
  let ownsInitialization = false;
  try {
    if (data.kind === 'init') {
      if (source || initializing) throw Error('Voxel worker already has a static world owner.');
      initializing = true; ownsInitialization = true; const owned = {...data.source}, prepared = createVoxelSourceIndex(owned);
      const snapshotHash = await hashVoxelRegionSource(owned);
      owned.generatorVersion += ':snapshot:' + snapshotHash; source = prepared; initializing = false;
      self.postMessage({id: data.id, bytes: source.bytes, snapshotHash}); return;
    }
    if (!source) throw Error('Voxel worker has no authored source data.');
    const result = source.prepare(data.grid);
    self.postMessage({id: data.id, ...result}, {transfer: [result.volume.albedoOpacity.buffer, result.volume.transport.buffer]});
  } catch (cause) {if (ownsInitialization) initializing = false; self.postMessage({id: data.id, error: cause instanceof Error ? cause.message : String(cause)});}
};
