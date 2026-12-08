// Check that retired screens and their assets are absent from the desktop production build.
import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../main game/dist/', import.meta.url));
const html = await readFile(join(dist, 'index.html'), 'utf8');
assert.match(html, /<script[^>]+src=["'][^"']+\.js["']/u, 'desktop production entry exists');
const assets = await readdir(join(dist, 'assets'));
const removedRoutes = /^(?:LegacyScreen|LegacyMatchReview|legacy-match|legacy-experience|fixtures|Chronicles|ReplayScreen|ReplayStage)-.*\.js$/u;
assert.deepEqual(assets.filter(file => removedRoutes.test(file)), [], 'retired screens must stay out of the desktop build');
assert.deepEqual(assets.filter(file => /^(?:ealdholt[-_]|welcome-legacy-|chronicles[-_])/u.test(file)), [], 'retired lesson media must stay out of the desktop build');
await assert.rejects(access(join(dist, 'assets', 'chronicles')), { code: 'ENOENT' });
await assert.rejects(access(join(dist, 'video', 'crownfall-ealdholt-opening.mp4')), { code: 'ENOENT' });
for (const file of assets.filter(file => file.endsWith('.js'))) {
  const code = await readFile(join(dist, 'assets', file), 'utf8');
  assert.ok(!code.includes('crownfall.showcase.replays.v1'), `${file} contains the retired replay archive`);
}
console.log('PASS retired desktop screens, media, and replay storage are absent from the build');
