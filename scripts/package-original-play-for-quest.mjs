import { copyFile, link, lstat, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = resolve(root, 'main game/dist');
const development = process.argv.includes('--dev');
const destination = resolve(root, development ? 'main-game-vr/public/original-play' : 'main-game-vr/dist/original-play');
const bundleId = 'crownfall-original-play-v1';

for (const name of [
  'index.html', 'gameport-look/look/setting1_pano.exr', 'gameport-look/look/setting2_pano.exr',
  'gameport-look/optimized/scene-01/environment.glb', 'gameport-look/optimized/scene-02/environment.glb',
  'models/solforiz/p-rigged.glb', 'models/korvenia/p-rigged.glb', 'models/kwind09/k-rigged.glb',
  'assets/play/vfx/manifest.json',
]) {
  const info = await stat(join(source, name)).catch(() => null);
  if (!info?.isFile()) throw new Error(`Original Play build is missing ${name}. Run npm run build:desktop and install its private Play art first.`);
}

const old = await lstat(destination).catch(() => null);
if (old) {
  if (!old.isDirectory()) throw new Error(`Refusing to replace non-directory ${destination}`);
  const marker = await readFile(join(destination, 'bundle.json'), 'utf8').then(JSON.parse).catch(() => null);
  if (marker?.id !== bundleId && (await readdir(destination)).length > 0) throw new Error(`Refusing to replace unrecognized files at ${destination}`);
  await rm(destination, { recursive: true, force: true });
}

let files = 0, bytes = 0;
async function copyTree(from, to) {
  await mkdir(to, { recursive: true });
  for (const entry of await readdir(from, { withFileTypes: true })) {
    const input = join(from, entry.name), output = join(to, entry.name);
    if (entry.isDirectory()) { await copyTree(input, output); continue; }
    if (!entry.isFile()) throw new Error(`Refusing a non-file in the original Play build: ${input}`);
    const size = (await stat(input)).size;
    try { await link(input, output); }
    catch (error) {
      if (error?.code !== 'EXDEV' && error?.code !== 'EPERM' && error?.code !== 'EOPNOTSUPP') throw error;
      await copyFile(input, output);
    }
    files++; bytes += size;
  }
}

await copyTree(source, destination);
await writeFile(join(destination, 'bundle.json'), JSON.stringify({ id: bundleId, files, bytes }) + '\n');
console.log(`Original Play packaged for ${development ? 'Quest development' : 'Quest build'}: ${files} files, ${(bytes / 1048576).toFixed(1)} MiB`);
