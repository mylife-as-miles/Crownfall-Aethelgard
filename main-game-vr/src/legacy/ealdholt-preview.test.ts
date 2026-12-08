import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Euler, Group, Mesh, ShaderMaterial, Vector3, type Entity, type Object3D, type World } from '@iwsdk/core';
import { createEaldholtPreviewFlow, EALDHOLT_PRESETS, reduceEaldholtPreviewFlow as reduce } from './aethelgard/preview-flow';
import { EALDHOLT_PANEL, EALDHOLT_PREVIEW_ACTIONS, ealdholtVisitMode, previewId } from './aethelgard/preview-contract';
import { EALDHOLT_PEOPLE_DRAFT } from '../../../shared/legacy/aethelgard/people-draft';
import { cycleInheritedBannerPart } from '../../../shared/legacy/aethelgard/banner-editor';
import { generateEaldholtPreviewUI, generateEaldholtTouchUI } from '../../../scripts/generate-ealdholt-preview-ui';
import { EALDHOLT_MAX_ZOOM, EALDHOLT_PRESENTATION_TILT, EALDHOLT_SOURCE_SCALE, EALDHOLT_VIEWER_CLEARANCE, ealdholtFocusRadius, ealdholtTabletopView, ealdholtTurnDelta, ealdholtVillageDepth, ealdholtVillageElevation, placeEaldholtPreviewSky } from './aethelgard/preview-placement';
import { EALDHOLT_VILLAGE_VIEWS, type EaldholtViewId } from '../../../shared/legacy/aethelgard/village-views';
import { EaldholtModelOwner } from './aethelgard/preview-model-owner';
import { createEaldholtAtmosphere } from './aethelgard/village-atmosphere';
import { captureEntityOwner } from './entity-owner';

test('configured local My Legacy opens Ealdholt while production and explicit old-house access are preserved', () => {
  for (const search of ['', '?ealdholt-house=1', '?ealdholt-preview=1', '?ealdholt-house=1&ealdholt-preview=1']) {
    assert.equal(ealdholtVisitMode(false, search), null, 'production retains the existing Legacy destination');
    assert.equal(ealdholtVisitMode(false, search, true), null, 'private model configuration cannot enable production routing');
  }
  assert.equal(ealdholtVisitMode(true, ''), null);
  assert.equal(ealdholtVisitMode(true, '', true), 'inherited', 'configured local My Legacy requires no special URL');
  assert.equal(ealdholtVisitMode(true, '?unrelated=1', true), 'inherited');
  assert.equal(ealdholtVisitMode(true, '?ealdholt-house=0'), null);
  assert.equal(ealdholtVisitMode(true, '?ealdholt-house=0', true), null, 'the original Legacy screen remains reachable');
  assert.equal(ealdholtVisitMode(true, '?legacy=fresh', true), null, 'explicit original-flow routes are preserved');
  assert.equal(ealdholtVisitMode(true, '?legacyPreview=review', true), null, 'original Legacy fixtures keep their route');
  assert.equal(ealdholtVisitMode(true, '?ealdholt-preview=1', true), 'preview', 'unsaved inspection remains explicit');
  assert.equal(ealdholtVisitMode(true, '?ealdholt-house=1'), 'inherited');
  assert.equal(ealdholtVisitMode(true, '?ealdholt-preview=1'), 'preview');
  assert.equal(ealdholtVisitMode(true, '?ealdholt-house=1&ealdholt-preview=1'), 'preview');
});

test('a Quest release build that bundled the village opens it inherited, never as the unsaved preview', () => {
  for (const search of ['', '?ealdholt-preview=1', '?ealdholt-house=0', '?legacy=fresh']) {
    assert.equal(ealdholtVisitMode(false, search, false, true), 'inherited', search);
    assert.equal(ealdholtVisitMode(false, search, false, false), null, search);
  }
});

test('the inherited-house route never silently chooses a crest and both skip paths remain usable', () => {
  const initial = createEaldholtPreviewFlow();
  assert.equal(initial.view, 'intro'); assert.equal(initial.draft.heraldry, null);
  const banner = reduce(initial, { type: 'intro-next' });
  assert.equal(reduce(banner, { type: 'banner-next' }), banner);
  const customized = reduce(banner, { type: 'edit' });
  assert.equal(customized.draft.heraldry, null, 'opening controls is not choosing the house crest');
  assert.equal(reduce(customized, { type: 'banner-skip' }).view, 'village');
  const skipped = reduce(initial, { type: 'intro-skip' });
  assert.equal(skipped.view, 'village'); assert.equal(skipped.draft.heraldry, null);
  assert.equal(createEaldholtPreviewFlow(true).view, 'village');
});

test('presets are explicit choices and custom edits keep the fixed inherited identity', () => {
  const banner = reduce(createEaldholtPreviewFlow(), { type: 'intro-next' });
  const selected = reduce(banner, { type: 'preset', id: EALDHOLT_PRESETS[0].id });
  assert.equal(selected.draft.houseId, 'house-ealdholt');
  assert.deepEqual(selected.draft.heraldry, EALDHOLT_PRESETS[0].heraldry);
  assert.equal(reduce(selected, { type: 'banner-next' }).view, 'village');
  const input = JSON.stringify(selected.draft);
  assert.equal(selected.customizing, false, 'A preset remains a visual choice without opening the drawer.');
  const edited = reduce(reduce(selected, { type: 'edit' }), { type: 'part', part: 'field0', step: 1 });
  assert.notDeepEqual(edited.draft.heraldry, selected.draft.heraldry);
  assert.equal(JSON.stringify(selected.draft), input);
  assert.equal(edited.draft.houseId, selected.draft.houseId);
  assert.equal(reduce(banner, { type: 'preset', id: 'eclipse-vigil' }), banner, 'another kingdom cannot supply the inherited design');
});

test('banner Back returns to its actual entry origin and preserves the visit design and village view', () => {
  const introduction = createEaldholtPreviewFlow();
  const firstDesign = reduce(reduce(introduction, { type: 'intro-next' }), { type: 'edit' });
  assert.equal(firstDesign.bannerOrigin, 'intro');
  assert.equal(reduce(firstDesign, { type: 'back' }).view, 'intro');
  assert.equal(reduce(firstDesign, { type: 'back' }).draft.heraldry, null);

  for (const village of [createEaldholtPreviewFlow(true), reduce(introduction, { type: 'intro-skip' })]) {
    const posed = reduce(village, { type: 'view', yaw: .32, tilt: .045, zoom: .1 });
    let edit = reduce(posed, { type: 'edit' });
    assert.equal(edit.bannerOrigin, 'village');
    edit = reduce(edit, { type: 'edit' });
    assert.equal(edit.bannerOrigin, 'village', 'opening custom controls cannot overwrite the return destination');
    edit = reduce(edit, { type: 'preset', id: EALDHOLT_PRESETS[1].id });
    const returned = reduce(edit, { type: 'back' });
    assert.equal(returned.view, 'village'); assert.equal(returned.draft, edit.draft);
    assert.deepEqual([returned.yaw, returned.tilt, returned.zoom], [posed.yaw, posed.tilt, posed.zoom]);
    assert.equal(reduce(returned, { type: 'back' }), returned, 'the host handles leaving the village');
  }
});

test('hidden editor fields and village controls cannot act from the wrong state', () => {
  const intro = createEaldholtPreviewFlow();
  assert.equal(reduce(intro, { type: 'view', yaw: .2 }), intro);
  assert.equal(reduce(intro, { type: 'preset', id: EALDHOLT_PRESETS[0].id }), intro);
  let flow = reduce(reduce(intro, { type: 'intro-next' }), { type: 'preset', id: 'cairn-blade' });
  assert.equal(reduce(flow, { type: 'part', part: 'field1', step: 1 }), flow, 'a plain field has no second field edit');
  assert.equal(reduce(flow, { type: 'part', part: 'charge', step: 1 }), flow, 'a hidden page cannot edit its emblem');
  flow = reduce(reduce(flow, { type: 'edit' }), { type: 'editor-page', page: 2 });
  assert.notEqual(reduce(flow, { type: 'part', part: 'charge', step: 1 }), flow);
});

test('tabletop view controls stay bounded and reject nonfinite motion without altering the banner', () => {
  let flow = createEaldholtPreviewFlow(true);
  for (let i = 0; i < 100; i++) flow = reduce(flow, { type: 'view', yaw: 1, tilt: 1, zoom: 1 });
  assert.equal(flow.yaw, Math.PI); assert.equal(flow.tilt, .18); assert.equal(flow.zoom, 1.3);
  assert.equal(reduce(flow, { type: 'view', yaw: NaN }), flow);
  assert.equal(reduce(flow, { type: 'view', zoom: Infinity }), flow);
  const reset = reduce(flow, { type: 'reset-view' });
  assert.deepEqual([reset.yaw, reset.tilt, reset.zoom], [0, 0, 1]); assert.equal(reset.draft, flow.draft);
});

test('named inspections use the shared target and viewing direction without adopting a Desktop head pose', () => {
  const intro = createEaldholtPreviewFlow();
  assert.equal(reduce(intro, { type: 'inspection-view', id: 'well' }), intro);
  assert.equal(reduce(intro, { type: 'reset-view' }), intro);
  for (const entry of EALDHOLT_VILLAGE_VIEWS) {
    const pose = ealdholtTabletopView(entry.id)!;
    assert.deepEqual(pose.target, entry.target);
    assert.equal(pose.tilt, 0, 'camera elevation must not tilt or relocate the tracked head');
    assert.ok(pose.zoom >= 1 && pose.zoom <= EALDHOLT_MAX_ZOOM);
    const dx = entry.position[0] - entry.target[0], dz = entry.position[2] - entry.target[2];
    assert.ok(Math.abs(Math.cos(pose.yaw) * dx + Math.sin(pose.yaw) * dz) < 1e-10);
    assert.ok(-Math.sin(pose.yaw) * dx + Math.cos(pose.yaw) * dz > 0);
    const flow = reduce(createEaldholtPreviewFlow(true), { type: 'inspection-view', id: entry.id });
    assert.equal(flow.inspectionView, entry.id);
    const moved = reduce(flow, { type: 'view', yaw: .16, zoom: -.1 });
    const reset = reduce(moved, { type: 'reset-view' });
    assert.equal(reset.inspectionView, entry.id);
    assert.deepEqual([reset.yaw, reset.tilt, reset.zoom], [pose.yaw, pose.tilt, pose.zoom]);
    assert.equal(reset.draft, flow.draft);
    const returned = reduce(reduce(moved, { type: 'edit' }), { type: 'back' });
    assert.equal(returned.inspectionView, entry.id);
    assert.deepEqual([returned.yaw, returned.tilt, returned.zoom], [moved.yaw, moved.tilt, moved.zoom]);
  }
  const village = createEaldholtPreviewFlow(true);
  assert.equal(reduce(village, { type: 'inspection-view', id: 'invalid' as EaldholtViewId }), village);
  assert.ok(Math.abs(ealdholtTurnDelta(3, -3) - (Math.PI * 2 - 6)) < 1e-10);
});

test('focus transitions keep the complete miniature beyond the viewer clearance at maximum zoom', () => {
  // Deliberately off-centre and asymmetric terrain; a centre-only radius would
  // underbound the far edge when inspecting the lakeside.
  const bounds = { min: { x: -1.1, y: -.15, z: -.95 }, max: { x: 2.1, y: 1.05, z: 2.3 } };
  for (const from of EALDHOLT_VILLAGE_VIEWS) for (const to of EALDHOLT_VILLAGE_VIEWS) {
    for (const t of [0, .1, .25, .5, .9, 1]) {
      const focus = { x: (from.target[0] + (to.target[0] - from.target[0]) * t) * EALDHOLT_SOURCE_SCALE,
        y: (from.target[1] + (to.target[1] - from.target[1]) * t) * EALDHOLT_SOURCE_SCALE,
        z: (from.target[2] + (to.target[2] - from.target[2]) * t) * EALDHOLT_SOURCE_SCALE };
      const radius = ealdholtFocusRadius(bounds, focus), depth = ealdholtVillageDepth(radius);
      for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) for (const z of [bounds.min.z, bounds.max.z]) {
        assert.ok(Math.hypot(x - focus.x, y - focus.y, z - focus.z) <= radius + 1e-10);
      }
      assert.ok(depth - radius * EALDHOLT_MAX_ZOOM >= EALDHOLT_VIEWER_CLEARANCE - 1e-10);
    }
  }
  assert.throws(() => ealdholtFocusRadius(bounds, { x: NaN, y: 0, z: 0 }), /bounds/);
});

test('custom field cycling copies frozen input and keeps plain-field colours in agreement', () => {
  const initial = createEaldholtPreviewFlow().draft;
  let design = cycleInheritedBannerPart(initial, 'division', -1);
  while (design.heraldry?.division !== 'plain') design = cycleInheritedBannerPart(design, 'division', 1);
  const before = JSON.stringify(design);
  const next = cycleInheritedBannerPart(design, 'field0', 1);
  assert.equal(next.heraldry?.field[0], next.heraldry?.field[1]);
  assert.equal(JSON.stringify(design), before); assert.equal(initial.heraldry, null);
});

test('water/fire setup faults release partial clone resources and leave the model retryable', () => {
  for (const fault of ['water', 'ground', 'fire', 'fire-entity', 'fire-update']) {
    const slot = new EaldholtModelOwner<{ model: string }>();
    const acquired: string[] = [], released: string[] = [];
    const assemble = (fail: boolean) => (own: (release: () => void) => void) => {
      for (const resource of ['instance-buffers', 'model-entity', 'water', 'ground', 'fire', 'fire-entity']) {
        if (fail && resource === fault) throw Error('Injected ' + fault + ' setup fault');
        acquired.push(resource); own(() => { released.push(resource); });
        assert.equal(slot.ready, false, 'No partially assembled model is published');
        assert.equal(slot.value, null);
      }
      if (fail && fault === 'fire-update') throw Error('Injected first fire-update fault');
      return { model: 'complete village clone' };
    };
    assert.throws(() => slot.create(assemble(true)), /Injected/);
    assert.equal(slot.ready, false); assert.equal(slot.value, null); assert.equal(slot.failed, true);
    assert.deepEqual(released, [...acquired].reverse(), 'Every acquired clone resource is released in dependency order');
    acquired.length = 0; released.length = 0;
    const ready = slot.create(assemble(false));
    assert.equal(slot.ready, true); assert.equal(slot.failed, false); assert.equal(slot.value, ready);
    assert.equal(slot.create(() => { throw Error('A cached model must not be recreated'); }), ready);
    slot.dispose(); slot.dispose();
    assert.equal(slot.ready, false); assert.deepEqual(released, [...acquired].reverse());
  }
});

test('rollback continues releasing other resources if one cleanup itself fails', () => {
  const slot = new EaldholtModelOwner<number>(); const released: string[] = [];
  assert.throws(() => slot.create(own => {
    own(() => { released.push('first'); });
    own(() => { released.push('second'); throw Error('Injected cleanup fault'); });
    own(() => { released.push('third'); });
    throw Error('Injected setup fault');
  }), /resource cleanup/);
  assert.deepEqual(released, ['third', 'second', 'first']);
  assert.equal(slot.ready, false); assert.equal(slot.failed, true);
  assert.equal(slot.create(() => 42), 42, 'A cleanup error cannot poison the next explicit attempt'); slot.dispose();
});

test('asynchronous surface failure rolls back before retry and never publishes a partial model', async () => {
  const slot = new EaldholtModelOwner<{ model: string }>();
  const released: string[] = [];
  for (const fault of ['albedo-load', 'export-repairs', 'post-repair']) {
    released.length = 0;
    await assert.rejects(slot.createAsync(async own => {
      own(() => { released.push('clone'); });
      own(() => { released.push('water'); });
      own(() => { released.push('ground-ao'); });
      await Promise.resolve();
      assert.equal(slot.ready, false); assert.equal(slot.value, null);
      if (fault === 'albedo-load') throw Error('Injected async albedo load fault');
      own(() => { released.push('albedo'); });
      if (fault === 'export-repairs') throw Error('Injected export repair setup fault');
      own(() => { released.push('export-repairs'); });
      throw Error('Injected post-repair setup fault');
    }), /Injected/);
    assert.equal(slot.failed, true); assert.equal(slot.ready, false);
    assert.deepEqual(released, fault === 'albedo-load' ? ['ground-ao', 'water', 'clone']
      : fault === 'export-repairs' ? ['albedo', 'ground-ao', 'water', 'clone'] : ['export-repairs', 'albedo', 'ground-ao', 'water', 'clone']);
  }
  released.length = 0; let assemblies = 0;
  const pending = slot.createAsync(async own => {
    assemblies++; own(() => { released.push('clone'); });
    own(() => { released.push('water'); }); own(() => { released.push('ground-ao'); });
    await Promise.resolve(); own(() => { released.push('albedo'); });
    own(() => { released.push('export-repairs'); });
    return { model: 'complete textured village' };
  });
  assert.equal(slot.createAsync(async () => { throw Error('Duplicate async setup'); }), pending);
  const ready = await pending;
  assert.equal(assemblies, 1); assert.equal(slot.ready, true); assert.equal(slot.failed, false); assert.equal(slot.value, ready);
  slot.dispose(); slot.dispose();
  assert.deepEqual(released, ['export-repairs', 'albedo', 'ground-ao', 'water', 'clone']);
});

test('cancelling pending surfaces releases late results without replacing a successful retry', async () => {
  const slot = new EaldholtModelOwner<string>(); const released: string[] = [];
  let finishSurface!: () => void;
  const surface = new Promise<void>(resolve => { finishSurface = resolve; });
  const cancelled = slot.createAsync(async own => {
    own(() => { released.push('old-clone'); }); own(() => { released.push('old-ao'); });
    await surface; own(() => { released.push('late-albedo'); });
    return 'cancelled old model';
  });
  const rejected = assert.rejects(cancelled, /cancelled/);
  slot.dispose(); assert.deepEqual(released, ['old-ao', 'old-clone']);
  assert.equal(slot.ready, false);
  await slot.createAsync(async own => { own(() => { released.push('new-clone'); }); return 'new complete model'; });
  finishSurface(); await rejected;
  assert.deepEqual(released, ['old-ao', 'old-clone', 'late-albedo']);
  assert.equal(slot.ready, true); assert.equal(slot.value, 'new complete model'); assert.equal(slot.failed, false);
  slot.dispose(); assert.deepEqual(released, ['old-ao', 'old-clone', 'late-albedo', 'new-clone']);
});

test('presentation tilt exposes the tabletop while the unchanged user tilt and every solid corner retain viewer clearance', () => {
  const initial = createEaldholtPreviewFlow(true);
  assert.equal(initial.tilt, 0);
  const tabletopNormal = new Vector3(0, 1, 0).applyEuler(new Euler(EALDHOLT_PRESENTATION_TILT, 0, 0));
  assert.ok(tabletopNormal.z > .43 && tabletopNormal.y > .85, 'present the rooftops toward the stationary viewer');
  for (const radius of [.3, 2.35, 4.8]) {
    const depth = ealdholtVillageDepth(radius);
    // A rotated point cannot exceed its 3D radius, irrespective of yaw/tilt.
    assert.ok(depth - radius * EALDHOLT_MAX_ZOOM >= EALDHOLT_VIEWER_CLEARANCE - 1e-10);
    for (const yaw of [-Math.PI, -.6, 0, .6, Math.PI]) for (const delta of [-.18, 0, .18]) {
      const z = radius * Math.cos(EALDHOLT_PRESENTATION_TILT + delta) * Math.cos(yaw) * EALDHOLT_MAX_ZOOM - depth;
      assert.ok(z <= -EALDHOLT_VIEWER_CLEARANCE + 1e-10);
    }
  }
  const bounds = { min: { x: -3.4, y: -.4, z: -2.7 }, max: { x: 4.2, y: 1.5, z: 5.8 } };
  for (const from of EALDHOLT_VILLAGE_VIEWS) for (const to of EALDHOLT_VILLAGE_VIEWS) for (const t of [0, .5, 1]) {
    const focus = new Vector3(...from.target).lerp(new Vector3(...to.target), t).multiplyScalar(EALDHOLT_SOURCE_SCALE);
    const radius = ealdholtFocusRadius(bounds, focus), depth = ealdholtVillageDepth(radius);
    for (const yaw of [-Math.PI, -Math.PI / 2, 0, Math.PI / 2, Math.PI]) for (const delta of [-.18, 0, .18]) for (const zoom of [.7, 1, EALDHOLT_MAX_ZOOM]) {
      const rotation = new Euler(EALDHOLT_PRESENTATION_TILT + delta, yaw, 0);
      for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) for (const z of [bounds.min.z, bounds.max.z]) {
        const rotated = new Vector3(x, y, z).sub(focus).multiplyScalar(zoom).applyEuler(rotation);
        for (const posture of ['seated', 'standing'] as const) for (const panelHeight of [-.08, .08]) {
          const elevation = ealdholtVillageElevation(depth, { posture, panelHeight, panelDistance: 1.8, textScale: 150 });
          const corner = rotated.clone().add(new Vector3(0, elevation, -depth));
          assert.ok(corner.z <= -EALDHOLT_VIEWER_CLEARANCE + 1e-10, 'the complete solid box stays beyond the clearance plane');
          assert.ok(corner.length() >= EALDHOLT_VIEWER_CLEARANCE - 1e-10);
        }
      }
    }
  }
  assert.throws(() => ealdholtVillageDepth(NaN), /radius/);
  assert.throws(() => ealdholtVillageDepth(0), /radius/);
});

test('the focal area clears the actual HUD edge at every comfort setting and stays inside the owned sky envelope', () => {
  for (const posture of ['seated', 'standing'] as const) for (const panelHeight of [-.08, 0, .08]) for (const panelDistance of [1.2, 1.5, 1.8]) for (const textScale of [100, 125, 150]) {
    const comfort = { posture, panelHeight, panelDistance, textScale };
    const panelY = -.55 + panelHeight;
    const panelScale = EALDHOLT_PANEL.scale * panelDistance / EALDHOLT_PANEL.distance * textScale / 100;
    const top = new Vector3(0, EALDHOLT_PANEL.height / 200, 0).multiplyScalar(panelScale)
      .applyEuler(new Euler(Math.atan2(panelY, panelDistance), 0, 0)).add(new Vector3(0, panelY, -panelDistance));
    const topAngle = Math.atan2(top.y, -top.z);
    // These complete envelopes include the captured 3.855 m radius and room for
    // all shared inspection-focus shifts; the visual sky remains 20 m around the anchor.
    for (const radius of [.3, 2.35, 3.8550503501412425, 4.8, 6.5]) {
      const depth = ealdholtVillageDepth(radius), elevation = ealdholtVillageElevation(depth, comfort);
      // Project the lower edge of a 30 cm focal area, not only a dimensionless point.
      assert.ok(Math.atan2(elevation - .15, depth) > topAngle + .005, 'the central focal area must remain above the HUD');
      assert.ok(depth - radius * EALDHOLT_MAX_ZOOM >= EALDHOLT_VIEWER_CLEARANCE - 1e-10);
      assert.ok(Math.hypot(depth, elevation) + radius * EALDHOLT_MAX_ZOOM < 20, 'the complete solid envelope must remain inside the sky');
    }
  }
});

test('preview-owned sky stays upright beside the rotating miniature and rolls back with pending setup', async () => {
  const anchor = new Group(), pivot = new Group(), source = new Group(); anchor.add(pivot); pivot.add(source);
  const makeEntity = (object: Object3D): Entity => {
    const entity = { active: true, generation: 1, object3D: object,
      dispose() { entity.active = false; object.removeFromParent(); } };
    return entity as unknown as Entity;
  };
  const anchorOwner = captureEntityOwner(makeEntity(anchor));
  const world: Pick<World, 'createTransformEntity'> = { createTransformEntity(object, options) {
    assert.equal(options && 'parent' in options ? options.parent : options, anchorOwner.entity, 'sky must never be parented to the miniature');
    anchor.add(object!); return makeEntity(object!);
  } };
  const slot = new EaldholtModelOwner<number>(), sky = createEaldholtAtmosphere({ profile: 'quest', center: [0, 0, 0], radius: 1000 });
  const mesh = sky.object.children[0] as Mesh, material = mesh.material as ShaderMaterial;
  let disposals = 0;
  for (const resource of [mesh.geometry, material, material.uniforms.uEaldholtCloudNoise.value]) resource.addEventListener('dispose', () => { disposals++; });
  let finish!: () => void; const wait = new Promise<void>(resolve => { finish = resolve; });
  const pending = slot.createAsync(async own => {
    own(() => { sky.dispose(); }); placeEaldholtPreviewSky(world, anchorOwner, sky.object, own);
    await wait; return 1;
  });
  assert.equal(sky.object.visible, false, 'a partially assembled preview cannot reveal the sky');
  assert.equal(slot.ready, false); assert.equal(sky.object.parent, anchor);
  assert.deepEqual(sky.object.scale.toArray(), [.02, .02, .02]);
  anchor.position.set(2, 1.6, -3); anchor.rotation.y = .7; anchor.updateMatrixWorld(true);
  const skyWorld = sky.object.matrixWorld.clone();
  for (const [delta, yaw, zoom] of [[-.18, -Math.PI, .7], [0, 0, 1], [.18, Math.PI, 1.3]]) {
    pivot.rotation.set(EALDHOLT_PRESENTATION_TILT + delta, yaw, 0); pivot.scale.setScalar(zoom); pivot.position.set(0, -.85, -12);
    source.position.set(-.7, -.02, -1.4); source.scale.setScalar(.02); anchor.updateMatrixWorld(true);
    assert.deepEqual(sky.object.matrixWorld.elements, skyWorld.elements);
  }
  assert.equal(sky.object.userData.iwsdkPreviewBounds, 'exclude');
  const rejected = assert.rejects(pending, /cancelled/); slot.dispose(); slot.dispose(); finish(); await rejected;
  assert.equal(disposals, 3); assert.equal(sky.object.parent, null); assert.deepEqual(anchor.children, [pivot]);
  anchorOwner.entity.generation++;
  assert.throws(() => placeEaldholtPreviewSky(world, anchorOwner, new Group(), () => {}), /anchor/);
});

test('generated native surface includes every host action and keeps hand targets and text above the angular floor', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'ealdholt-ui-'));
  try {
    const path = join(folder, 'panel.uikitml'); const report = await generateEaldholtPreviewUI(path);
    const source = await readFile(path, 'utf8');
    for (const action of EALDHOLT_PREVIEW_ACTIONS) assert.ok(source.includes(`id="${previewId(action)}"`), action);
    assert.ok(source.includes('Ealdholt_VillageBannerImage'));
    const ids=[...source.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]);
    assert.equal(new Set(ids).size,ids.length);assert.equal(report.elements,ids.length);
    assert.ok(source.includes('id="Ealdholt_CompatibilityControls" style="display: none;"'),'Legacy-bound controls remain explicitly non-rendered.');
    assert.ok(source.includes(`id="${previewId('HouseholdResponse')}"`), 'Saved player response has its own bounded, noninteractive text region');
    EALDHOLT_PEOPLE_DRAFT.forEach((person, index) => {
      assert.ok(source.includes(`id="${previewId('HouseholdPerson_' + index)}"`));
      // Story role labels live on the real near-hand dock, not the reader.
    });
    for (const name of ['confirm', 'household', 'session-error']) assert.ok(source.includes(`id="${previewId('View_' + name)}"`));
    for (const entry of EALDHOLT_VILLAGE_VIEWS) assert.ok(source.includes(`id="${previewId('Inspect_' + entry.id)}"`));
    for (const name of ['TiltUp', 'TiltDown', 'EditBanner']) assert.ok(source.includes(`id="${previewId(name)}"`));
    // UIKit absolute coordinates are parent-relative. Resolve the generated
    // div tree so nested bands cannot accidentally push host actions off-panel.
    const stack: { x: number; y: number; phase: string }[] = [];
    const hits: { id: string; x: number; y: number; w: number; h: number; phase: string }[] = [];
    for (const tag of source.slice(source.indexOf('</style>') + 8).matchAll(/<div\b([^>]*)>|<\/div>/g)) {
      if (tag[0] === '</div>') { stack.pop(); continue; }
      const attrs = tag[1], parent = stack[stack.length - 1] ?? { x: 0, y: 0, phase: '' };
      const name = /\bid="([^"]+)"/.exec(attrs)?.[1] ?? '';
      const number = (key: string) => Number(new RegExp(key + ': ([\\d.]+)').exec(attrs)?.[1] ?? 0);
      const box = { x: parent.x + number('position-left'), y: parent.y + number('position-top'),
        phase: name==='Ealdholt_CompatibilityControls'?'compatibility':name.startsWith('Ealdholt_View_')?name:parent.phase };
      stack.push(box);
      if (/class="button\b/.test(attrs)) hits.push({ ...box, id: name, w: number('width'), h: number('height') });
    }
    assert.equal(hits.length, report.targets);
    for (const hit of hits) assert.ok(hit.x >= 0 && hit.y >= 0 && hit.x + hit.w <= EALDHOLT_PANEL.width && hit.y + hit.h <= EALDHOLT_PANEL.height, hit.id + ' must remain within the panel');
    const villageHits = hits.filter(hit => !hit.phase || hit.phase === 'Ealdholt_View_village');
    for (let i = 0; i < villageHits.length; i++) for (let j = i + 1; j < villageHits.length; j++) {
      const a = villageHits[i], b = villageHits[j];
      assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, a.id + ' overlaps ' + b.id);
    }
    for (const phase of ['confirm', 'household', 'session-error']) {
      const visibleHits = hits.filter(hit => !hit.phase || hit.phase === previewId('View_' + phase));
      for (let i = 0; i < visibleHits.length; i++) for (let j = i + 1; j < visibleHits.length; j++) {
        const a = visibleHits[i], b = visibleHits[j];
        assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${phase}: ${a.id} overlaps ${b.id}`);
      }
    }
    for (const hit of hits) assert.ok(hit.w >= EALDHOLT_PANEL.minHit && hit.h >= EALDHOLT_PANEL.minHit, hit.id + ' must retain a full hand target');
    const hitDegrees = 2 * Math.atan(EALDHOLT_PANEL.minHit / 100 * EALDHOLT_PANEL.scale / 2 / EALDHOLT_PANEL.distance) * 180 / Math.PI;
    const textDegrees = 2 * Math.atan(16 / 100 * EALDHOLT_PANEL.scale / 2 / EALDHOLT_PANEL.distance) * 180 / Math.PI;
    assert.ok(hitDegrees >= 3); assert.ok(textDegrees >= .9);
    assert.ok(!source.includes('localStorage')); assert.ok(!source.includes('Found your'));
  } finally { await rm(folder, { recursive: true, force: true }); }
});

test('every static host UI reference resolves in the generated reader or near dock', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'ealdholt-host-ui-contract-'));
  try {
    const reader = join(folder, 'reader.uikitml'), dock = join(folder, 'dock.uikitml');
    await Promise.all([generateEaldholtPreviewUI(reader), generateEaldholtTouchUI(dock)]);
    const [readerSource, dockSource, host] = await Promise.all([
      readFile(reader, 'utf8'), readFile(dock, 'utf8'),
      readFile(new URL('./aethelgard/preview-experience.ts', import.meta.url), 'utf8'),
    ]);
    const ids = new Set([...`${readerSource}\n${dockSource}`.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
    // A literal must end at its quote followed by a comma or closing paren.
    // Concatenated prefixes are checked separately by generated target enums.
    const names = new Set([...host.matchAll(/\bthis\.(?:bind|element|text|display|control)\(\s*(['"])([^'"]+)\1\s*(?=[,)])/g)].map(match => match[2]));
    for (const match of host.matchAll(/\bthis\.(?:panel|touch)\.(?:requireElementById|getElementById)(?:<[^>]+>)?\(\s*id\(\s*(['"])([^'"]+)\1\s*\)\s*\)/g)) names.add(match[2]);
    assert.ok(names.has('Customize'), 'The startup binding that exposed this contract gap stays covered.');
    assert.ok(names.size > EALDHOLT_PREVIEW_ACTIONS.length, 'Reader text and contextual near controls are included beyond the old action enum.');
    const missing = [...names].filter(name => !ids.has(previewId(name)));
    assert.deepEqual(missing, [], `Unresolved host references: ${missing.join(', ')}`);
  } finally { await rm(folder, { recursive: true, force: true }); }
});
