#!/usr/bin/env node
// judge-pack: build the folder a fresh judge reads. Judged frames are 1920x1080.
//
//   node judge-pack.mjs pair <camera> <before.jpg> <after.jpg> --out <judge dir> --id <id> --maps <dir outside the judge dir>
//        [--target <target image>] [--refs a.jpg,b.jpg,c.jpg] [--close <name>=<before.jpg>:<after.jpg> ...]
//     Writes <out>/<id>/ with X_full.jpg and Y_full.jpg in RANDOM order, X_<name>.jpg / Y_<name>.jpg for each close-up
//     camera (same mapping), target.jpg (downsized to 1920x1080), up to 3 quality refs, files.txt and REQUEST.md.
//     The X/Y mapping goes to <maps>/<id>.json, which the judge is never pointed at.
//
//   node judge-pack.mjs full <camera> <current.jpg> --out <judge dir> --id <id> --target <target image>
//        [--refs ...] [--close <name>=<render.jpg> ...] [--prev <previous render.jpg>] [--prev-verdict <text file>]
//     Writes <out>/<id>/ with target.jpg, current_full.jpg, current_<name>.jpg close-ups, refs, the previous round's
//     render and verdict, files.txt and REQUEST.md (two fresh judges; the lower total counts).
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { randomInt } from 'node:crypto';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const sharp = createRequire(join(ROOT, 'package.json'))('sharp');
const JUDGE_DIR = join(ROOT, 'docs', 'story', 'wyrdmark', 'judge');
const [kind, camera, ...rest] = process.argv.slice(2);
const pos = [], opt = { close: [] };
for (let i = 0; i < rest.length; i += 1) { if (rest[i].startsWith('--')) { const k = rest[i].slice(2); if (k === 'close') opt.close.push(rest[i + 1]); else opt[k] = rest[i + 1]; i += 1; } else pos.push(rest[i]); }
if (!['pair', 'full'].includes(kind) || !camera || !opt.out || !opt.id || (kind === 'pair' && (pos.length !== 2 || !opt.maps)) || (kind === 'full' && (pos.length !== 1 || !opt.target))) {
  console.error('usage: see the header of judge-pack.mjs'); process.exit(2);
}
const dir = resolve(opt.out, opt.id), files = [];
mkdirSync(dir, { recursive: true });
const jpg1080 = async (src, name) => { await sharp(src).resize(1920, 1080, { fit: 'fill' }).jpeg({ quality: 93, chromaSubsampling: '4:4:4' }).toFile(join(dir, name)); files.push(name); };
const copy = (src, name) => { copyFileSync(src, join(dir, name)); files.push(name); };
if (opt.target) await jpg1080(opt.target, 'target.jpg');
for (const [i, ref] of (opt.refs ? opt.refs.split(',') : []).slice(0, 3).entries()) copy(ref, `ref${i + 1}_${basename(ref)}`);
let request;
if (kind === 'pair') {
  const afterIsX = randomInt(2) === 1, [before, after] = pos;
  copy(afterIsX ? after : before, 'X_full.jpg'); copy(afterIsX ? before : after, 'Y_full.jpg');
  for (const c of opt.close) { const [name, paths] = c.split('='), [b, a] = paths.split(':'); copy(afterIsX ? a : b, `X_${name}.jpg`); copy(afterIsX ? b : a, `Y_${name}.jpg`); }
  mkdirSync(resolve(opt.maps), { recursive: true });
  if (resolve(opt.maps).startsWith(dir)) { console.error('--maps must be outside the judge folder'); process.exit(2); }
  writeFileSync(join(resolve(opt.maps), `${opt.id}.json`), JSON.stringify({ id: opt.id, camera, X: afterIsX ? 'after' : 'before', Y: afterIsX ? 'before' : 'after', before: resolve(before), after: resolve(after), made: new Date().toISOString() }, null, 1));
  request = `# Judge request ${opt.id}\n\n- kind: AB (one fresh judge, clean context)\n- camera: ${camera}\n- prompt: ${JUDGE_DIR}/JUDGE_AB.md\n- folder: ${dir}\n- the judge may read ONLY the prompt file and the images listed in files.txt in that folder\n- X_<name>/Y_<name> files other than _full are the same change seen from a close-up camera (same X/Y mapping)\n- return the judge's answer block verbatim to the requesting agent\n`;
} else {
  copy(pos[0], 'current_full.jpg');
  for (const c of opt.close) { const [name, path] = c.split('='); copy(path, `current_${name}.jpg`); }
  if (opt.prev && existsSync(opt.prev)) copy(opt.prev, 'previous_full.jpg');
  if (opt['prev-verdict'] && existsSync(opt['prev-verdict'])) copy(opt['prev-verdict'], 'previous_verdict.txt');
  request = `# Judge request ${opt.id}\n\n- kind: FULL (TWO fresh judges, each with a clean context; the LOWER total is the round's score)\n- camera: ${camera}\n- prompt: ${JUDGE_DIR}/JUDGE_FULL.md\n- folder: ${dir}\n- each judge may read ONLY the prompt file and the files listed in files.txt in that folder\n- current_<name>.jpg files other than _full are close-up cameras of the same scene (no target exists for them): judge their materials and detail against the quality refs\n- return both judges' full answers (lists and score blocks) verbatim to the requesting agent\n`;
}
writeFileSync(join(dir, 'files.txt'), files.map((f) => join(dir, f)).join('\n') + '\n');
writeFileSync(join(dir, 'REQUEST.md'), request);
console.log(`${kind} request ${opt.id}: ${dir} (${files.length} files)`);
