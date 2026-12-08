import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferGeometry, DataTexture, Group, Mesh, MeshPhysicalMaterial, Texture } from '@iwsdk/core';
import { applyEaldholtExportRepairs } from './export-repairs.js';

test('Native audited sheen repair owns only material clones and preserves cached maps, hooks and shadows', () => {
  for (const kind of ['wall', 'grave'] as const) {
    const texture = (name: string) => { const map = new Texture(); map.name = name; return map; };
    const wall = kind === 'wall', ao = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    ao.name = 'Elderbloom_surface_44';
    const mask = new DataTexture(new Uint8Array(128 * 128 * 4), 128, 128);
    mask.name = `Elderbloom_surface_${wall ? 46 : 83}`;
    const mr = texture(`Elderbloom_surface_${wall ? 42 : 80}`);
    const original = new MeshPhysicalMaterial({
      map: texture(`Elderbloom_surface_${wall ? 41 : 79}`), normalMap: texture(`Elderbloom_surface_${wall ? 43 : 81}`),
      roughnessMap: mr, metalnessMap: mr, aoMap: ao,
      sheen: 1, sheenColor: 0xffffff, sheenRoughness: 1,
      sheenColorMap: texture(`Elderbloom_surface_${wall ? 45 : 82}`), sheenRoughnessMap: mask,
    });
    original.name = `Elderbloom_material_${wall ? 13 : 25}`;
    let previousCalls = 0, textureDisposals = 0, cloneDisposals = 0;
    original.onBeforeCompile = () => { previousCalls++; };
    original.customProgramCacheKey = () => 'native-prior';
    for (const map of [original.map, original.normalMap, original.roughnessMap, original.aoMap, original.sheenColorMap, mask]) {
      map!.addEventListener('dispose', () => { textureDisposals++; });
    }
    const root = new Group(), mesh = new Mesh(new BufferGeometry(), original);
    mesh.name = wall ? 'S_Mossy_Stone_Wall_ukhgdfyga_lod3_Var1_cell_1_2' : 'S_Mossy_Gravestone_wjuvdeuqx_lod3_Var1_cell_1_2';
    mesh.receiveShadow = true; root.add(mesh);
    const handle = applyEaldholtExportRepairs(root), clone = mesh.material;
    assert.notEqual(clone, original); assert.equal(handle.ownedReplacementCount, 1); assert.equal(handle.sheenRoughnessFloorCount, 1);
    assert.equal(clone.aoMapIntensity, 0); assert.equal(original.aoMapIntensity, 1);
    assert.equal(clone.sheenRoughnessMap, mask); assert.equal(clone.sheenColorMap, original.sheenColorMap);
    assert.equal(clone.sheen, 1); assert.equal(clone.sheenRoughness, 1); assert.equal(mesh.receiveShadow, true);
    const shader = { fragmentShader: '#include <lights_physical_fragment>' };
    clone.onBeforeCompile(shader as never, {} as never);
    assert.equal(previousCalls, 1); assert.ok(shader.fragmentShader.includes('material.sheenRoughness = max(material.sheenRoughness, 0.07)'));
    assert.ok(clone.customProgramCacheKey().startsWith('native-prior'));
    clone.addEventListener('dispose', () => { cloneDisposals++; });
    handle.dispose(); handle.dispose();
    assert.equal(mesh.material, original); assert.equal(textureDisposals, 0); assert.equal(cloneDisposals, 1);
  }
});
