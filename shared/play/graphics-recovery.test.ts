import test from 'node:test';
import assert from 'node:assert/strict';
import { graphicsRecovery, GRAPHICS_RECOVERY_WORDS as W, LOWEST_RENDER_SCALE } from './graphics-recovery';
import { translate } from '../menu/localization';

test('Extra High steps down to High first', () => {
  const ultra = graphicsRecovery({ quality: 'ultra', renderScale: 100, automaticGraphics: false });
  assert.equal(ultra.message, W.ultra); assert.equal(ultra.action, W.toHigh);
  assert.deepEqual(ultra.next, { quality: 'high', renderScale: 100, automaticGraphics: false });
  assert.equal(graphicsRecovery(ultra.next!).action, W.toMedium);
});

test('a stopped match offers one step down: High to Medium, Medium to Low, then a lower resolution', () => {
  const high = graphicsRecovery({ quality: 'high', renderScale: 90, automaticGraphics: true });
  assert.equal(high.message, W.high); assert.equal(high.action, W.toMedium);
  assert.deepEqual(high.next, { quality: 'medium', renderScale: 90, automaticGraphics: false });
  const medium = graphicsRecovery(high.next!);
  assert.equal(medium.action, W.toLow); assert.equal(medium.next!.quality, 'low');
  const low = graphicsRecovery(medium.next!);
  assert.equal(low.action, W.toLowerResolution); assert.equal(low.next!.renderScale, 70);
  const lower = graphicsRecovery(low.next!);
  assert.equal(lower.next!.renderScale, LOWEST_RENDER_SCALE);
  const lowest = graphicsRecovery(lower.next!);
  assert.equal(lowest.message, W.lowest); assert.equal(lowest.action, null); assert.equal(lowest.next, null);
});

test('every recovery message and button is translated', () => {
  for (const text of Object.values(W)) for (const locale of ['es', 'fr', 'zh-CN', 'ja', 'pcm'] as const)
    assert.notEqual(translate(text, locale), text, `${locale}: ${text}`);
});
