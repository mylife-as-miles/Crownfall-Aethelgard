import assert from 'node:assert/strict';
import test from 'node:test';
import {BoxGeometry, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, type WebGLRenderer} from '@iwsdk/core';
import {createWorldVoxelGI} from './voxel-gi';
import {createWorldPreparationQueue} from '../../../../shared/legacy/aethelgard/environment/world-preparation-queue';

test('standalone Native fallback creates no workers or GPU state and leaves materials intact', async () => {
  const root = new Group(), geometry = new BoxGeometry(), material = new MeshStandardMaterial(), mesh = new Mesh(geometry, material); root.add(mesh);
  const queue = createWorldPreparationQueue(() => {}), gi = createWorldVoxelGI({sourceRoot: root,
    renderer: {getContext() {throw Error('Native ambient fallback must not initialize GPU work.');}} as unknown as WebGLRenderer,
    scene: new Scene(), camera: new PerspectiveCamera(), queue, signal: new AbortController().signal,
    active: () => true, prepareEnabled: () => true, preset: () => 'high', native: true,
    readSourceLighting() {throw Error('Native fallback must not start a second light controller.');}, wake() {}, service() {}});
  await gi.sourceReady; gi.update(new PerspectiveCamera(), 0); assert.equal(gi.stats.status, 'native-ambient-fallback');
  assert.equal(mesh.material, material); assert.equal(queue.stats.pending, 0); gi.dispose(); queue.dispose(); geometry.dispose(); material.dispose();
});

test('deferred material groups warm progressively and restore the exact source array after partial admission', async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'Worker'); let worker: FakeWorker;
  class FakeWorker {
    onmessage: ((e: {data: any}) => void) | null = null; onerror = null; sent: any[] = [];
    constructor() {worker = this;}
    postMessage(data: any) {this.sent.push(data);}
    terminate() {}
  }
  Object.defineProperty(globalThis, 'Worker', {value: FakeWorker, configurable: true});
  try {
    const root = new Group(), geometry = new BoxGeometry(), a = new MeshStandardMaterial(), b = new MeshStandardMaterial();
    const original = [a, b], mesh = new Mesh(geometry, original); root.add(mesh);
    const queue = createWorldPreparationQueue(() => {}), camera = new PerspectiveCamera(), scene = new Scene();
    const renderer = {getContext: () => ({fenceSync() {}}), debug: {onShaderError: null}, compileAsync: async () => {}} as unknown as WebGLRenderer;
    const gi = createWorldVoxelGI({sourceRoot: root, renderer, scene, camera, queue, signal: new AbortController().signal,
      source: Promise.resolve({source: {worldRegion: 'test-region', sourceSha256: 'a'.repeat(64), generatorVersion: '1', backend: 'webgl2-rgba8', terrain: [], proxies: []},
        diagnostics: {meshes: 0, terrainChunks: 0, vertices: 0, proxies: 0, materialFallbacks: 0}}),
      active: () => true, prepareEnabled: () => true, preset: () => 'medium',
      readSourceLighting: () => ({sunDirection: [0, 1, 0], sunRadiance: [1, 1, 1], skyRadiance: [.2, .2, .2], cloudTransmission: 1, local: []}), wake() {}, service() {}});
    await new Promise(resolve => setTimeout(resolve, 0)); worker!.onmessage!({data: {id: 0, bytes: 0}}); await gi.sourceReady;
    gi.update(camera, 0); assert.equal(mesh.material, original, 'GPU programs must prepare before source bindings change');
    queue.step(); await new Promise(resolve => setTimeout(resolve, 0)); gi.update(camera, 1);
    assert.notEqual(mesh.material, original); const partial = mesh.material as MeshStandardMaterial[];
    assert.notEqual(partial[0], a); assert.equal(partial[1], b);
    queue.step(); await new Promise(resolve => setTimeout(resolve, 0)); gi.update(camera, 2);
    assert.notEqual((mesh.material as MeshStandardMaterial[])[1], b);
    gi.dispose(); await queue.whenIdle(); assert.equal(mesh.material, original, 'reverse unwinding restores pre-integration PBR bindings');
    assert.equal(renderer.debug.onShaderError, null); queue.dispose(); geometry.dispose(); a.dispose(); b.dispose();
  } finally {if (previous) Object.defineProperty(globalThis, 'Worker', previous); else Reflect.deleteProperty(globalThis, 'Worker');}
});
