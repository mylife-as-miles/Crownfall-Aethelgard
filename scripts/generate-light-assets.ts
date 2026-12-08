/**
 * Generates the lighter copies listed in shared/menu/derived-assets.ts from the supplied originals in
 * `main game/public`, and records them in derived-assets.json (path, original, both SHA-256 hashes, settings).
 *
 *   npx tsx scripts/generate-light-assets.ts [--source <public root>] [--out <public root>] [--only <kind>]
 *
 * --source reads the originals from another public folder (default: `main game/public`).
 * --out writes the copies and the manifest under another folder that mirrors the public paths (default: the
 * desktop public folder itself).
 * Needs sharp (root devDependency) for images.
 * Everything here is derived from the project's own supplied files; nothing is sent anywhere.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import {
  DERIVED_ASSETS_MANIFEST, PLAY_CARD_ART_WIDTH, SORCERER_KEPT_CLIPS,
  derivedAssetPlan, type DerivedAssetManifest, type DerivedAssetRecord,
} from '../shared/menu/derived-assets.ts';
import { encodeWoff2 } from './woff2-encode.mjs';
import { slimGlb } from './glb-slim.mjs';

const repository = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argument = (name: string) => { const index = process.argv.indexOf(name); return index > 0 ? process.argv[index + 1] : undefined; };
const sourceRoot = resolve(argument('--source') ?? resolve(repository, 'main game/public'));
const outRoot = resolve(argument('--out') ?? sourceRoot);
const only = argument('--only');
const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

const IMAGE_SETTINGS = { width: PLAY_CARD_ART_WIDTH, quality: 82 };
const MODEL_SETTINGS = {
  keepAnimations: SORCERER_KEPT_CLIPS, images: { Crownfall_Normal_4K: { maxSize: 1024, quality: 92 }, Crownfall_RoughnessMetallic_4K: { maxSize: 1024, quality: 90 } },
} as const;

const encodeImage = async (bytes: Buffer, mimeType: string, options: { maxSize: number; quality: number }) => {
  if (mimeType !== 'image/webp') throw new Error(`Expected WebP model maps, found ${mimeType}`);
  return sharp(bytes).resize({ width: options.maxSize, height: options.maxSize, fit: 'inside', withoutEnlargement: true, kernel: 'lanczos3' })
    .webp({ quality: options.quality, effort: 6, smartSubsample: true }).toBuffer();
};

async function make(entry: ReturnType<typeof derivedAssetPlan>[number], source: Buffer): Promise<{ bytes: Buffer; settings: Record<string, unknown> }> {
  if (entry.kind === 'woff2') return { bytes: encodeWoff2(source), settings: { format: 'woff2', transforms: 'null (tables unchanged)', brotliQuality: 11 } };
  if (entry.kind === 'image') {
    const image = sharp(source), metadata = await image.metadata();
    const { width, quality } = IMAGE_SETTINGS;
    const bytes = await image.resize({ width, withoutEnlargement: true, kernel: 'lanczos3' }).webp({ quality, effort: 6 }).toBuffer();
    const size = await sharp(bytes).metadata();
    return { bytes, settings: { from: [metadata.width, metadata.height], size: [size.width, size.height], quality } };
  }
  const settings = MODEL_SETTINGS;
  const { glb, report } = await slimGlb(source, { keepAnimations: settings.keepAnimations, images: settings.images, encodeImage });
  return { bytes: glb, settings: { clips: report.clips, images: Object.fromEntries(Object.entries(settings.images).map(([name, value]) => [name, value])), accessors: report.accessors, geometry: 'unchanged (Draco mesh copied byte for byte)' } };
}

const manifestPath = join(outRoot, DERIVED_ASSETS_MANIFEST);
const previous: DerivedAssetManifest | null = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : null;
const records: DerivedAssetRecord[] = [];
for (const entry of derivedAssetPlan()) {
  const source = readFileSync(join(sourceRoot, entry.source)), sourceSha256 = sha256(source);
  const kept = previous?.files.find((file) => file.path === entry.path);
  const destination = join(outRoot, entry.path);
  // Unchanged originals keep their copies; --only remakes one kind.
  if (kept && kept.sourceSha256 === sourceSha256 && existsSync(destination) && sha256(readFileSync(destination)) === kept.sha256 && (!only || only !== entry.kind)) {
    records.push(kept);
    continue;
  }
  if (only && only !== entry.kind && kept) { records.push(kept); continue; }
  const { bytes, settings } = await make(entry, source);
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, bytes);
  records.push({ path: entry.path, app: entry.app, source: entry.source, sourceSha256, sha256: sha256(bytes), bytes: bytes.length, settings });
  console.log(`${entry.path}: ${source.length} -> ${bytes.length} bytes`);
}
const manifest: DerivedAssetManifest = { version: 1, generator: 'scripts/generate-light-assets.ts', files: records };
mkdirSync(outRoot, { recursive: true });
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
console.log(`wrote ${records.length} records to ${manifestPath}`);
