import assert from 'node:assert/strict';
import test from 'node:test';
import type { SettlementSnapshot } from '../../../shared/legacy/settlement/contract';
import type { SettlementRenderInfo } from '../../../shared/legacy/settlement/render';
import { COMBINED_WORLD_SOURCES } from '../../../shared/legacy/worlds/combined/provenance';
import type { CombinedWorldKitInfo } from '../../../shared/legacy/worlds/combined/kit';
import { installLegacyDiagnostics } from './legacy-diagnostics';

test('estate diagnostics observe live state without updating it and return detached data', () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  let updates = 0;
  let snapshot: SettlementSnapshot | null = null;
  let render: SettlementRenderInfo | null = null;
  let source: CombinedWorldKitInfo | null = null;
  const dispose = installLegacyDiagnostics({ update: () => { updates++; }, environmentStats: () => null,
    settlementSnapshot: () => snapshot, settlementRenderInfo: () => render, settlementSourceInfo: () => source });
  try {
    const diagnostics = window.__crownfallLegacyDiagnostics!;
    assert.equal(diagnostics.settlementSnapshot(), null);
    assert.equal(diagnostics.settlementRenderInfo(), null);
    assert.equal(diagnostics.settlementSourceInfo(), null);
    snapshot = { available: true, reason: null, tool: null, preview: null,
      placements: [{ id: 'cottage-test', kind: 'cottage', x: 4, z: 7, width: 8, depth: 6, rotation: 0, crop: null }],
      selectedId: 'cottage-test', message: null, storageError: null, maxPlacements: 48 };
    render = { placements: [], preview: { visible: true, valid: true, kind: 'cottage', meshCount: 2,
      assetId: null, sources: [], renderSignature: 'fixture', bounds: { min: [0, 0, 0], max: [8, 1, 6] } } };
    const sourceFixture: CombinedWorldKitInfo = { sources: COMBINED_WORLD_SOURCES, components: [], fixed: [], triangles: 0, drawCalls: 0,
      architecture: {}, groundCover: { included: false, sites: [], triangles: 0, drawCalls: 0,
        source: { repository: 'https://github.com/Leonxlnx/monolithwilds', commit: '02dbcd3e790c21861dfecb47f4d9e23cccee35ec', license: 'MIT', path: 'src/world/vegetation-geo.js' } },
      alpine: { included: true, assetId: 'alpine-fixture',
        source: { id: 'alpine-fixture', repository: 'fixture', commit: 'fixture', path: 'fixture', generator: 'fixture', license: 'fixture' },
        shader: null, triangles: 2, drawCalls: 1, time: 0, reducedMotion: false, permissionRecordPending: true }, alpineIncluded: true };
    source = sourceFixture;
    const observed = diagnostics.settlementSnapshot()!;
    assert.equal(observed.placements[0].x, 4);
    observed.placements[0].x = 12;
    assert.equal(snapshot.placements[0].x, 4, 'snapshot observations do not mutate the live editor');
    const geometry = diagnostics.settlementRenderInfo()!;
    (geometry.preview!.bounds.min as number[])[0] = -100;
    assert.equal(render.preview!.bounds.min[0], 0, 'render bounds are detached too');
    const provenance = diagnostics.settlementSourceInfo()!;
    provenance.components.push({ source: 'fixture', generator: 'test', meshes: 1, objects: 1, instances: 0, triangles: 2 });
    assert.equal(sourceFixture.components.length, 0, 'provenance observations do not mutate the source kit');
    snapshot = { ...snapshot, message: 'Changed by the actual editor' };
    assert.equal(diagnostics.settlementSnapshot()!.message, snapshot.message, 'each call observes the current environment');
    assert.equal(updates, 0, 'read-only probes never step the renderer or simulation');
  } finally {
    dispose();
    assert.equal(window.__crownfallLegacyDiagnostics, undefined);
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});

test('Native world trace exposes only a detached explicit unsupported main-pass report, without stepping its SDK world',()=>{
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'window');Object.defineProperty(globalThis,'window',{configurable:true,value:{}});let updates=0;
 const target={update(){updates++;},environmentStats:()=>null,settlementSnapshot:()=>null,settlementRenderInfo:()=>null,settlementSourceInfo:()=>null};
 try{
  const plain=installLegacyDiagnostics(target,{worldTrace:false});assert.equal(window.__crownfallLegacyDiagnostics?.mainPassDrawAttribution,undefined);plain();
  const traced=installLegacyDiagnostics(target,{worldTrace:true});const read=window.__crownfallLegacyDiagnostics!.mainPassDrawAttribution!;const report=read();assert.equal(report.status,'unsupported');assert.match(report.reason,/native-sdk-eye\/main-render-owner-not-instrumented/);assert.equal(report.frame,-1);assert.equal(report.reconciled,false);assert.equal(report.counts.calls,0);report.counts.calls=100;assert.equal(read().counts.calls,0);assert.equal(updates,0);traced();assert.equal(window.__crownfallLegacyDiagnostics,undefined);
 }finally{if(descriptor)Object.defineProperty(globalThis,'window',descriptor);else Reflect.deleteProperty(globalThis,'window');}
});
