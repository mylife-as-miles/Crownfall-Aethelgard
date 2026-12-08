import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Mesh, MeshBasicMaterial, Object3D, PerspectiveCamera, Scene } from '@iwsdk/core';
import { createRayPointer, createTouchPointer } from '@pmndrs/pointer-events';
import { createHandSelectionWindow } from './hand-selection-window';

/** Real SDK pointer-event dependency and real ray intersections, without WebGL. */
function fixture() {
  const scene = new Scene(), space = new Object3D(), touchSpace = new Object3D(), camera = new PerspectiveCamera();
  touchSpace.position.z = -1.49;
  const geometry = new BoxGeometry(1, 1, 1), material = new MeshBasicMaterial();
  const first = new Mesh(geometry, material), second = new Mesh(geometry, material);
  first.position.set(0, 0, -2); second.position.set(3, 0, -2); scene.add(first, second);
  let firstClicks = 0, secondClicks = 0;
  first.addEventListener('click', () => { firstClicks++; });
  second.addEventListener('click', () => { secondClicks++; });
  const right = createRayPointer(() => camera, { current: space }, {}, { clickThresholdMs: 800 });
  const left = createRayPointer(() => camera, { current: new Object3D() }, {}, {});
  const touch = createTouchPointer(() => camera, { current: touchSpace }, {}, { clickThresholdMs: 800 });
  const leftTouch = createTouchPointer(() => camera, { current: new Object3D() }, {}, { clickThresholdMs: undefined });
  const grab = createRayPointer(() => camera, { current: new Object3D() }, {}, { clickThresholdMs: 123 });
  let source: { hand?: object } | undefined;
  const policy = createHandSelectionWindow({ getPrimaryInputSource: side => side === 'right' ? source : undefined,
    multiPointers: { left: { getPointer: kind => kind === 'touch' ? leftTouch : left }, right: { getPointer: kind => kind === 'touch' ? touch : right } } });
  function move(x: number, timeStamp: number, near = false) {
    const targetSpace = near ? touchSpace : space, pointer = near ? touch : right;
    targetSpace.position.x = x; targetSpace.updateMatrixWorld(true); scene.updateMatrixWorld(true);
    pointer.move(scene, { timeStamp });
  }
  function click(timeStamp: number, duration: number, offTarget = false) {
    move(0, timeStamp); assert.equal(right.getIntersection()?.object, first);
    right.down({ timeStamp, button: 0 });
    move(offTarget ? 3 : 0, timeStamp + duration);
    right.up({ timeStamp: timeStamp + duration, button: 0 });
  }
  function poke(timeStamp: number, duration: number, { offTarget = false, cancel = false } = {}) {
    move(0, timeStamp, true); assert.equal(touch.getIntersection()?.object, first);
    touch.down({ timeStamp, button: 0 });
    if (cancel) touch.cancel({ timeStamp: timeStamp + duration / 2 });
    move(offTarget ? 3 : 0, timeStamp + duration, true);
    touch.up({ timeStamp: timeStamp + duration, button: 0 });
  }
  return { right, left, touch, leftTouch, grab, click, poke, counts: () => [firstClicks, secondClicks],
    hand() { source = { hand: {} }; policy.update(); },
    controller() { source = {}; policy.update(); },
    disconnect() { source = undefined; policy.update(); },
    stopPolicy() { policy.dispose(); },
    dispose() { policy.dispose(); right.cancel({ timeStamp: 100_000 }); touch.cancel({ timeStamp: 100_000 }); geometry.dispose(); material.dispose(); } };
}

test('a real SDK ray click rejected at 800ms accepts a deliberate hand release through 5000ms, once per gesture', () => {
  const f = fixture();
  try {
    f.click(0, 3262);
    assert.deepEqual(f.counts(), [0, 0], 'the unchanged SDK limit reproduces the measured slow gesture failure');
    f.hand(); f.click(10_000, 3262);
    assert.deepEqual(f.counts(), [1, 0], 'actual pointerdown/up and same-object SDK click succeed after the policy');
    f.click(20_000, 150);
    assert.deepEqual(f.counts(), [2, 0], 'ordinary short clicks retain exactly one activation');
    f.click(30_000, 5000);
    assert.deepEqual(f.counts(), [3, 0], 'five seconds is accepted at the documented boundary');
    f.click(40_000, 5001);
    assert.deepEqual(f.counts(), [3, 0], 'a hold longer than five seconds still does not click');
  } finally { f.dispose(); }
});

test('releasing a hand ray over another target cannot activate either target', () => {
  const f = fixture();
  try { f.hand(); f.click(0, 150, true); assert.deepEqual(f.counts(), [0, 0]); }
  finally { f.dispose(); }
});

test('changing the primary source restores controller timing and teardown preserves an unset SDK option', () => {
  const f = fixture();
  try {
    assert.equal(f.left.options.clickThresholdMs, undefined);
    assert.equal(Object.prototype.hasOwnProperty.call(f.leftTouch.options, 'clickThresholdMs'), true);
    f.hand(); f.controller();
    assert.equal(f.right.options.clickThresholdMs, 800);
    assert.equal(f.touch.options.clickThresholdMs, 800);
    f.click(0, 3262); assert.deepEqual(f.counts(), [0, 0], 'controller clicks keep their original timing');
    f.hand(); f.disconnect();
    assert.equal(f.right.options.clickThresholdMs, 800);
  } finally { f.dispose(); }
  assert.equal(f.left.options.clickThresholdMs, undefined);
  assert.equal(f.right.options.clickThresholdMs, 800);
  assert.equal(f.touch.options.clickThresholdMs, 800);
  assert.equal(Object.prototype.hasOwnProperty.call(f.leftTouch.options, 'clickThresholdMs'), true);
});

test('real near-pointer contacts at the measured durations retain normal same-target SDK click semantics', () => {
  const f = fixture();
  try {
    for (const [index, duration] of [4527, 3385.5].entries()) f.poke(index * 10_000, duration);
    assert.deepEqual(f.counts(), [0, 0], 'the original800ms limit rejects the recorded contact durations');
    f.hand();
    for (const [index, duration] of [4527, 3385.5, 150, 5000].entries()) f.poke(30_000 + index * 10_000, duration);
    assert.deepEqual(f.counts(), [4, 0], 'same-target releases produce exactly one native click each');
    f.poke(80_000, 5001); assert.deepEqual(f.counts(), [4, 0], 'longer holds remain rejected');
    assert.equal(f.grab.options.clickThresholdMs, 123, 'grab timing is untouched');
  } finally { f.dispose(); }
});

test('near release on another target and pointercancel cannot activate either button', () => {
  const f = fixture();
  try {
    f.hand(); f.poke(0, 3385.5, { offTarget: true });
    assert.deepEqual(f.counts(), [0, 0]);
    f.poke(10_000, 3385.5, { cancel: true });
    assert.deepEqual(f.counts(), [0, 0]);
  } finally { f.dispose(); }
});

test('disconnect and teardown restore near timing and a late frame cannot reapply a disposed policy', () => {
  const f = fixture();
  try {
    f.hand(); assert.equal(f.touch.options.clickThresholdMs, 5000);
    f.disconnect(); assert.equal(f.touch.options.clickThresholdMs, 800);
    f.hand(); f.stopPolicy(); f.hand();
    assert.equal(f.touch.options.clickThresholdMs, 800); assert.equal(f.right.options.clickThresholdMs, 800);
  } finally { f.dispose(); }
});
