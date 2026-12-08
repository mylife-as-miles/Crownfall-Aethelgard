import assert from 'node:assert/strict';
import test from 'node:test';
import { UIKit } from '@iwsdk/core';
import { inlineProperties, writeChanged, type UiWriteCounter } from './ui-writes';
import { VIEW_AT_REST, VIEW_FADE_IN, VIEW_FADE_OUT, VIEW_TRANSITION_STEPS, viewTransitionStep } from './view-transition';

/** Behaves as UIKit's Component.setProperties: it spreads the argument into the inline properties it keeps. */
class FakeElement {
  protected inputProperties: Record<string, unknown> | undefined;
  readonly calls: Record<string, unknown>[] = [];
  constructor(initial?: Record<string, unknown>) { this.inputProperties = initial; }
  setProperties(properties: Record<string, unknown>) { this.calls.push(properties); this.inputProperties = { ...this.inputProperties, ...properties }; }
}

test('an unchanged write sends UIKit nothing; a partial change sends only the changed keys', () => {
  const element = new FakeElement({ text: 'Home', display: 'flex' }), counter: UiWriteCounter = { calls: 0, skipped: 0 };
  assert.equal(writeChanged(element, { text: 'Home', display: 'flex' }, counter), false);
  assert.equal(element.calls.length, 0);
  assert.equal(writeChanged(element, { text: 'Play', display: 'flex' }, counter), true);
  assert.deepEqual(element.calls, [{ text: 'Play' }]);
  assert.deepEqual(counter, { calls: 1, skipped: 1 });
  assert.equal(inlineProperties(element)?.text, 'Play');
});

test('a key the element has never held is written, and a fully changed set passes the same object through', () => {
  const element = new FakeElement(), table = Object.freeze({ opacity: .5, transformTranslateX: 4 });
  assert.equal(writeChanged(element, { display: 'none' }), true);
  assert.equal(writeChanged(element, table), true);
  assert.equal(element.calls[1], table, 'no copy is made when every key changed');
  assert.equal(writeChanged(element, table), false);
});

test('another writer changing the element is respected: the comparison reads the element, not a private cache', () => {
  const element = new FakeElement({ opacity: 1 });
  writeChanged(element, { opacity: .35 });
  element.setProperties({ opacity: 1 }); // someone else restores it
  assert.equal(writeChanged(element, { opacity: .35 }), true);
  assert.equal(element.calls.length, 3);
});

test('the real UIKit Text keeps the inline properties the comparison reads', () => {
  const text = new UIKit.Text({ text: 'Home', display: 'flex' });
  let sent = 0;
  const original = text.setProperties.bind(text);
  text.setProperties = (properties) => { sent++; original(properties); };
  assert.equal(writeChanged(text, { text: 'Home', display: 'flex' }), false);
  assert.equal(writeChanged(text, { text: 'Play', display: 'flex' }), true);
  assert.equal(sent, 1);
  assert.equal(inlineProperties(text)?.text, 'Play');
  assert.equal(inlineProperties(text)?.display, 'flex');
});

test('without readable inline properties every write goes through (never a dropped change)', () => {
  const calls: unknown[] = [], element = { setProperties: (properties: Record<string, unknown>) => { calls.push(properties); } };
  writeChanged(element, { text: 'A' }); writeChanged(element, { text: 'A' });
  assert.equal(calls.length, 2);
});

test('the view change moves by transform and opacity only, from 16 right in and to 12 left out, over 0.24 s', () => {
  for (const frame of [...VIEW_FADE_IN, ...VIEW_FADE_OUT, VIEW_AT_REST]) assert.deepEqual(Object.keys(frame).sort(), ['opacity', 'transformTranslateX']);
  assert.equal(VIEW_FADE_IN.length, VIEW_TRANSITION_STEPS + 1);
  assert.deepEqual(VIEW_FADE_IN[0], { opacity: 0, transformTranslateX: 16 });
  assert.deepEqual(VIEW_FADE_IN[VIEW_TRANSITION_STEPS], { opacity: 1, transformTranslateX: 0 });
  assert.deepEqual(VIEW_FADE_OUT[0], { opacity: 1, transformTranslateX: 0 });
  assert.ok(Object.is(VIEW_FADE_OUT[0].transformTranslateX, 0), 'not -0, which would not compare equal to a view at rest');
  assert.deepEqual(VIEW_FADE_OUT[VIEW_TRANSITION_STEPS], { opacity: 0, transformTranslateX: -12 });
  assert.ok(Object.isFrozen(VIEW_FADE_IN) && Object.isFrozen(VIEW_FADE_IN[30]));
  assert.equal(viewTransitionStep(0), 0);
  assert.equal(viewTransitionStep(.12), 30);
  assert.equal(viewTransitionStep(.24), VIEW_TRANSITION_STEPS);
  assert.equal(viewTransitionStep(5), VIEW_TRANSITION_STEPS);
  assert.equal(viewTransitionStep(Number.NaN), 0);
  // Every frame of the change differs from the one before, so each is sent whole (no partial copies per frame).
  for (let step = 1; step <= VIEW_TRANSITION_STEPS; step++) assert.notEqual(VIEW_FADE_IN[step].opacity, VIEW_FADE_IN[step - 1].opacity);
});
