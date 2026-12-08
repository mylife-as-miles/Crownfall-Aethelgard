import assert from 'node:assert/strict';
import test from 'node:test';
import { Euler, Vector3 } from '@iwsdk/core';
import { EALDHOLT_VILLAGE_VIEWS } from '../../../../shared/legacy/aethelgard/village-views';
import { EALDHOLT_PANEL } from './preview-contract';
import { EALDHOLT_BASE_DEPTH, EALDHOLT_MAX_ZOOM, EALDHOLT_PRESENTATION_TILT, EALDHOLT_VIEWER_CLEARANCE,
  ealdholtFocusRadius, ealdholtTabletopView, ealdholtTurnDelta, ealdholtViewForwardSupport,
  ealdholtVillageDepth, ealdholtVillageDepthForView, ealdholtVillageElevation } from './preview-placement';

// Synthetic asymmetric envelope includes a low sea and raised foliage. Every
// corner participates; no imported or authored exterior geometry is excluded.
const bounds = { min: { x: -2.25, y: -.05, z: -1.65 }, max: { x: 2.65, y: .4, z: 3.25 } };
const poses = EALDHOLT_VILLAGE_VIEWS.map(view => {
  const pose = ealdholtTabletopView(view.id)!;
  return { focus: new Vector3(...view.target).multiplyScalar(.02), yaw: pose.yaw, tilt: pose.tilt, zoom: pose.zoom };
});
// The runtime inlet focus is model-derived, so also exercise an asymmetric
// regional focus independently of the shared static inspection targets.
poses.push({ focus: new Vector3(-.7, .04, 2.4), yaw: -.3, tilt: 0, zoom: 1.2 });
function cornerZs(focus: Vector3, pitch: number, yaw: number, zoom: number): number[] {
  const result: number[] = [], rotation = new Euler(pitch, yaw, 0, 'XYZ');
  for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) for (const z of [bounds.min.z, bounds.max.z]) {
    result.push(new Vector3(x, y, z).sub(focus).multiplyScalar(zoom).applyEuler(rotation).z);
  }
  return result;
}
test('complete AABB support equals THREE Euler XYZ corner projection throughout the control range', () => {
  for (const { focus } of poses) for (const pitchDelta of [-.18, -.09, 0, .09, .18]) for (const zoom of [.7, 1, EALDHOLT_MAX_ZOOM]) {
    for (const yaw of [-Math.PI, -3 * Math.PI / 4, -Math.PI / 2, -Math.PI / 4, 0, Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4, Math.PI]) {
      const pitch = EALDHOLT_PRESENTATION_TILT + pitchDelta, corners = cornerZs(focus, pitch, yaw, zoom);
      const support = ealdholtViewForwardSupport(bounds, focus, pitch, yaw, zoom), depth = ealdholtVillageDepthForView(bounds, focus, pitch, yaw, zoom);
      assert.ok(Math.abs(support - Math.max(...corners)) < 1e-12);
      assert.ok(depth >= EALDHOLT_BASE_DEPTH);assert.ok(corners.every(z => z - depth <= -EALDHOLT_VIEWER_CLEARANCE + 1e-12));
      assert.ok(depth <= ealdholtVillageDepth(ealdholtFocusRadius(bounds, focus)) + 1e-12);
    }
  }
});
test('all inspection-focus transitions retain complete geometry clearance at each smoothed pose', () => {
  for (const from of poses) for (const to of poses) for (const t of [0, .05, .2, .5, .8, .95, 1]) {
    const blend = t * t * (3 - 2 * t), focus = from.focus.clone().lerp(to.focus, blend);
    const yaw = from.yaw + ealdholtTurnDelta(from.yaw, to.yaw) * blend;
    const pitch = EALDHOLT_PRESENTATION_TILT - .18 + .36 * blend, zoom = .7 + .6 * blend;
    const depth = ealdholtVillageDepthForView(bounds, focus, pitch, yaw, zoom);
    assert.ok(cornerZs(focus, pitch, yaw, zoom).every(z => depth - z >= EALDHOLT_VIEWER_CLEARANCE - 1e-12));
  }
});
test('reference-depth elevation preserves the accepted focal angle and enlarged HUD clearance', () => {
  for (const { focus, yaw, zoom } of poses) for (const posture of ['seated', 'standing'] as const) for (const panelHeight of [-.08, 0, .08]) {
    for (const panelDistance of [1.2, 1.5, 1.8]) for (const textScale of [100, 125, 150]) {
      const comfort = { posture, panelHeight, panelDistance, textScale }, reference = ealdholtVillageDepth(ealdholtFocusRadius(bounds, focus));
      const depth = ealdholtVillageDepthForView(bounds, focus, .5, yaw, zoom), accepted = ealdholtVillageElevation(reference, comfort);
      const elevation = ealdholtVillageElevation(depth, comfort, reference);
      assert.ok(Math.abs(Math.atan2(elevation, depth) - Math.atan2(accepted, reference)) < 1e-12);
      const panelY = -.55 + panelHeight, halfHeight = EALDHOLT_PANEL.height / 200 * EALDHOLT_PANEL.scale * panelDistance / EALDHOLT_PANEL.distance * textScale / 100;
      const panelTilt = Math.atan2(panelY, panelDistance), topAngle = Math.atan2(panelY + halfHeight * Math.cos(panelTilt), panelDistance - halfHeight * Math.sin(panelTilt));
      assert.ok(Math.atan2(elevation - .15, depth) > topAngle + .005, 'the lower edge of the focal area clears the HUD');
    }
  }
});
test('default candidate retains the 3.8 m floor and scales the accepted elevation without changing the fallback', () => {
  const reference = ealdholtVillageDepth(3.8550503501412425), focus = new Vector3(.5, .02, .5);
  const depth = ealdholtVillageDepthForView(bounds, focus, .5, 0, 1), comfort = { posture: 'seated' as const, panelHeight: 0, panelDistance: 1.5, textScale: 100 };
  assert.equal(reference, 5.761565455183615);assert.equal(depth, 3.8);assert.equal(ealdholtVillageElevation(reference, comfort), .75);
  assert.ok(Math.abs(ealdholtVillageElevation(depth, comfort, reference) - .49465722852039923) < 1e-12);
});
test('invalid support and reference depths fail before yielding an unsafe placement', () => {
  const focus = new Vector3(.5, .02, .5);
  for (const args of [[NaN, 0, 1], [.5, Infinity, 1], [.5, 0, 0], [.5, 0, -1]]) assert.throws(() => ealdholtVillageDepthForView(bounds, focus, args[0], args[1], args[2]), /support/);
  assert.throws(() => ealdholtVillageDepthForView(bounds, new Vector3(NaN, 0, 0), .5, 0, 1), /support/);
  assert.throws(() => ealdholtVillageDepthForView({ min: bounds.max, max: bounds.min }, focus, .5, 0, 1), /support/);
  assert.throws(() => ealdholtVillageElevation(3.8, { posture: 'seated', panelHeight: 0, panelDistance: 1.5, textScale: 100 }, 0), /depths/);
});
