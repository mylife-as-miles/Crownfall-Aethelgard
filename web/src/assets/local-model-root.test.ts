import assert from 'node:assert/strict';
import test from 'node:test';
import { localModelRoot } from './local-model-root';

test('army models follow the desktop app into a nested Quest Play bundle', () => {
  assert.equal(localModelRoot('./', 'https://example.test/original-play/index.html'), '/original-play/models');
  assert.equal(localModelRoot('/', 'https://example.test/index.html'), '/models');
  assert.equal(localModelRoot('./', 'https://example.test/crownfall/original-play/index.html'), '/crownfall/original-play/models');
});
