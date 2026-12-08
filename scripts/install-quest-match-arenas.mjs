// Prepare the licensed Play arena art for a private Quest build. The source package is installed by
// scripts/install-look-release.mjs and remains outside Git. This script verifies it before copying.
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIGHTMAPS } from './install-look-release.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'main game/public');
const target = join(root, 'main-game-vr/public/match-arenas');
const pinned = JSON.parse(await readFile(join(root, 'shared/play/look-assets.json'), 'utf8')).assets;
const wanted = [
  'look/board/board.glb',
  'optimized/scene-01/arena.glb', 'optimized/scene-02/arena.glb',
  'look/setting1_pano.exr', 'look/setting2_pano.exr',
  'basis/basis_transcoder.js', 'basis/basis_transcoder.wasm',
  'draco/draco_decoder.js', 'draco/draco_decoder.wasm', 'draco/draco_wasm_wrapper.js',
];
const hash = data => createHash('sha256').update(data).digest('hex');
const manifest = { sourceRelease: 'gameport-look-360-2026-11-10', files: {} };
for (const path of [...wanted, ...LIGHTMAPS.filter(item => item.path.endsWith('/arena.exr')).map(item => item.path)]) {
  const lightmap = path.endsWith('/arena.exr');
  const from = join(source, lightmap ? 'gameport' : 'gameport-look', path);
  const expected = (lightmap ? LIGHTMAPS : pinned).find(item => item.path === path);
  if (!expected) throw new Error(`No pinned digest for ${path}`);
  const bytes = await readFile(from);
  if (bytes.length !== expected.bytes || hash(bytes) !== expected.sha256) throw new Error(`Play arena source differs from the pinned private release: ${path}`);
  if (path.endsWith('_pano.exr')) continue; // Transcoded to a small SDR sky below.
  const destination = join(target, lightmap ? `lightmap/${path}` : path);
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(from, destination);
  manifest.files[lightmap ? `lightmap/${path}` : path] = { bytes: bytes.length, sha256: expected.sha256 };
}
for (const [setting, name] of [['scene-01', 'setting1'], ['scene-02', 'setting2']]) {
  const destination = join(target, `sky/${setting}.webp`);
  await mkdir(dirname(destination), { recursive: true });
  const result = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', join(source, `gameport-look/look/${name}_pano.exr`),
    '-vf', 'scale=2048:1024,tonemap=mobius:desat=0,format=yuv420p', '-frames:v', '1', '-q:v', '85', '-y', destination], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`Cannot prepare ${name} sky: ${result.stderr || result.error?.message || 'ffmpeg unavailable'}`);
  const sky = await readFile(destination);
  manifest.files[`sky/${setting}.webp`] = { bytes: sky.length, sha256: hash(sky) };
}
await writeFile(join(target, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`Prepared verified Eclipse and Violet Night arena art in ${target}.`);
