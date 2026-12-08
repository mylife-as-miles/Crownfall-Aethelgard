import test from 'node:test';
import assert from 'node:assert/strict';
import { EmbeddedAppStart } from './embedded-app-start';

const script = 'https://crownfall.example/original-play/assets/index-abc.js';

test('a start is needed until the app has run, however many times its page was fetched', () => {
  const start = new EmbeddedAppStart();
  assert.equal(start.needed, true);
  start.failed();
  assert.equal(start.needed, true, 'A failed download is not remembered as started.');
  start.failed();
  assert.equal(start.needed, true);
  start.succeeded();
  assert.equal(start.needed, false, 'Only a start that ran lets later opens remount the app.');
});

test('the first start asks for the entry script as built, and each retry under a fresh address', () => {
  const start = new EmbeddedAppStart();
  assert.equal(start.scriptUrl(script), script);
  start.failed();
  const first = start.scriptUrl(script);
  assert.notEqual(first, script, 'The address that failed is not asked for again: the browser keeps it failed.');
  assert.equal(new URL(first).searchParams.get('embeddedRetry'), '1');
  start.failed();
  const second = start.scriptUrl(script);
  assert.notEqual(second, first);
  assert.equal(new URL(second).pathname, new URL(script).pathname, 'Retries still load the same built file.');
  assert.equal(start.failedAttempts, 2);
});

test('a retry address keeps any query the built entry already carries', () => {
  const start = new EmbeddedAppStart();
  start.failed();
  const url = new URL(start.scriptUrl(`${script}?v=7`));
  assert.equal(url.searchParams.get('v'), '7');
  assert.equal(url.searchParams.get('embeddedRetry'), '1');
});
