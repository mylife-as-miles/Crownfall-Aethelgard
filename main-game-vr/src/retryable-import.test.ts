import assert from 'node:assert/strict';
import test from 'node:test';
import { RetryableModuleImport, freshModuleUrl } from './retryable-import.js';

const PAGE = 'https://example.test/crownfall/';
const failure = (path: string) => new TypeError(`Failed to fetch dynamically imported module: https://example.test/crownfall/assets/${path}`);

test('a lazy chunk that failed to download is asked for again at a fresh address, then reports reload (Q-14)', async () => {
  const fresh: string[] = [];
  let initialCalls = 0;
  const loader = new RetryableModuleImport(
    async () => { initialCalls += 1; throw failure('archive-runtime-abc.js'); },
    async (url) => { fresh.push(url); if (fresh.length < 2) throw failure('archive-runtime-abc.js'); return { room: true }; },
    () => PAGE,
  );
  await assert.rejects(loader.load());
  assert.equal(loader.reloadRequired, false, 'a retry is still possible');
  await assert.rejects(loader.load());
  assert.deepEqual(await loader.load(), { room: true });
  assert.equal(initialCalls, 1);
  assert.deepEqual(fresh.map(url => new URL(url).searchParams.get('moduleRetry')), ['1', '2']);
  assert.deepEqual(await loader.load(), { room: true }, 'a loaded chunk is kept');
  assert.equal(fresh.length, 2);
});

test('an unknown failure or a foreign address cannot be retried', () => {
  assert.equal(freshModuleUrl(new Error('boom'), PAGE, 1), null);
  assert.equal(freshModuleUrl(new TypeError('Failed to fetch dynamically imported module: https://evil.test/x.js'), PAGE, 1), null);
  assert.equal(freshModuleUrl(failure('a.js'), PAGE, 3), null, 'two fresh attempts at most');
});
