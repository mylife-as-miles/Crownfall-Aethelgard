import assert from 'node:assert/strict';
import test from 'node:test';
import { villageServiceTarget } from './private-village-service';

test('the village service runs only for a loopback http preview address', () => {
  assert.deepEqual(villageServiceTarget('http://127.0.0.1:4188'), { host: '127.0.0.1', port: 4188 });
  assert.deepEqual(villageServiceTarget('http://localhost:4188/'), { host: '127.0.0.1', port: 4188 });
  assert.deepEqual(villageServiceTarget('http://127.0.0.1'), { host: '127.0.0.1', port: 80 });
});

test('without a usable local address the dev server starts nothing', () => {
  for (const address of [undefined, '', 'not a url', 'https://127.0.0.1:4188', 'http://assets.example.com:4188', 'http://192.168.1.20:4188']) {
    assert.ok('skip' in villageServiceTarget(address), String(address));
  }
});
