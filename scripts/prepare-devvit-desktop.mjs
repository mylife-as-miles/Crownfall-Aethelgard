import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyInstallation } from './install-look-release.mjs';

const origin = 'https://r2-pub.rork.com';
const root = fileURLToPath(new URL('../', import.meta.url));
const mirror = join(root, 'main game/public/rork');
const entries = Object.entries(JSON.parse(await readFile(new URL('./devvit-desktop-asset-lock.json', import.meta.url), 'utf8')));
const { assets } = JSON.parse(await readFile(join(root, 'shared/play/look-assets.json'), 'utf8'));
const verifyOnly = process.argv[2] === '--verify-only';
if (process.argv.length !== (verifyOnly ? 3 : 2)) throw new Error('Usage: node scripts/prepare-devvit-desktop.mjs [--verify-only]');

function matches(data, { bytes, sha256 }) {
  return data.length === bytes && createHash('sha256').update(data).digest('hex') === sha256;
}

async function prepare([path, expected]) {
  const destination = join(mirror, path);
  const existing = await readFile(destination).catch((error) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (existing && matches(existing, expected)) return;
  if (verifyOnly) throw new Error(`Missing or changed asset ${path}. Run node scripts/prepare-devvit-desktop.mjs.`);

  const response = await fetch(`${origin}/${path}`, { redirect: 'error', signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`Could not download ${path} (HTTP ${response.status}).`);
  const data = Buffer.from(await response.arrayBuffer());
  if (!matches(data, expected)) throw new Error(`The downloaded asset ${path} differs from the pinned original.`);

  await mkdir(dirname(destination), { recursive: true });
  const temporary = `${destination}.${randomUUID()}.download`;
  try {
    await writeFile(temporary, data, { flag: 'wx' });
    await rename(temporary, destination);
  } finally {
    await rm(temporary, { force: true });
  }
}

const look = await verifyInstallation({ root, assets });
if (look !== true) throw new Error(`Missing or changed arena asset ${look}. Run node scripts/install-look-release.mjs.`);

// Bound simultaneous downloads from the upstream asset host.
const batchSize = 6;
for (let index = 0; index < entries.length; index += batchSize) {
  await Promise.all(entries.slice(index, index + batchSize).map(prepare));
}
console.log(`Verified the release arenas and ${entries.length} original Rork assets for Devvit.`);
