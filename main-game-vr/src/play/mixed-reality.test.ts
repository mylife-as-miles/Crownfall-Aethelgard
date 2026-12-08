import assert from 'node:assert/strict';
import test from 'node:test';
import { MIXED_REALITY_HIDDEN_BACKDROP, questLaunchOptions, QuestMixedRealityMenu } from './mixed-reality.js';
import { launchXrSession, type XrSessionHost } from '../xr-launch.js';

test('Mixed Reality asks IWSDK for immersive-ar with every extra optional; VR keeps the app defaults', () => {
  assert.equal(questLaunchOptions('vr'), undefined, 'VR: the configured defaults (hand tracking required)');
  const mixed = questLaunchOptions('mr')!;
  assert.equal(mixed.sessionMode, 'immersive-ar');
  assert.deepEqual(mixed.features, { handTracking: true, hitTest: true, planeDetection: true, anchors: true, depthSensing: { usage: 'gpu-optimized', format: 'float32' } },
    'true is optional in IWSDK; required would refuse a headset without one');
});

test('the launch passes the Mixed Reality options to IWSDK, and VR passes none', async () => {
  const asked: unknown[] = [];
  const host = (): XrSessionHost => {
    let pending = false;
    return {
      launchXR(...args: unknown[]) { asked.push(args); pending = true; },
      get sessionRequestPending() { const was = pending; pending = false; return was; },
      xrSession: undefined,
    };
  };
  const instant = () => Promise.resolve();
  await launchXrSession(host(), { poll: instant, xr: questLaunchOptions('mr') });
  await launchXrSession(host(), { poll: instant, xr: questLaunchOptions('vr') });
  assert.deepEqual(asked[0], [questLaunchOptions('mr')]);
  assert.deepEqual(asked[1], [], 'VR calls launchXR() exactly as before');
});

test('over passthrough the menu backdrop and the sorcerer stand down, and come back in a VR session', () => {
  const parts = new Map(MIXED_REALITY_HIDDEN_BACKDROP.map(name => [name, { visible: true }]));
  const motes = { visible: true };
  const menu = new QuestMixedRealityMenu({ getObjectByName: name => parts.get(name as never) ?? (name === 'Desktop Motes medium' ? motes : undefined) });
  const sorcerer = { visible: true };
  assert.equal(menu.sync({ environmentBlendMode: 'opaque' }, sorcerer), false);
  assert.ok([...parts.values()].every(part => part.visible) && sorcerer.visible, 'VR: untouched');
  assert.equal(menu.sync({ environmentBlendMode: 'alpha-blend' }, sorcerer), true);
  assert.ok([...parts.values()].every(part => !part.visible), 'MR: wash and aura hidden');
  assert.equal(sorcerer.visible, false, 'MR: the sorcerer (standing below the real floor line) hidden');
  assert.equal(motes.visible, true, 'the light motes stay in the room');
  menu.sync(undefined, sorcerer);
  assert.ok(parts.get('Desktop Warm Wash')!.visible, 'out of MR: the wash comes back');
  assert.equal(menu.active, false);
});
