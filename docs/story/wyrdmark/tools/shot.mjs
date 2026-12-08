#!/usr/bin/env node
// shot: render named Wyrdmark cameras from the real-time renderer with a fixed clock.
//   node shot.mjs --base http://127.0.0.1:5340 --out <dir> [--w 1920 --h 1080] [--q high] [--zones cathedral,graveyard]
//                 [--t 0] [--exp 1] [--tag name] [--pose x,y,z,tx,ty,tz,fov] <camera> [<camera> ...]
// Writes <out>/<camera>[_<tag>].jpg (quality 93) and .json (triangles, draw calls, texture bytes, bake state).
// Judged frames are 1920x1080 (the default); use --w 1280 --h 720 or smaller for working previews.
// Takes the shared capture lock itself, so do not wrap it in flock.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const LOCK = join(tmpdir(), 'crownfall-wyrdmark-capture.lock');
if (!process.env.WYRDMARK_LOCKED) {
  const r = spawnSync('flock', [LOCK, process.execPath, ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, WYRDMARK_LOCKED: '1' } });
  process.exit(r.status ?? 1);
}
const { chromium } = createRequire(join(ROOT, 'main game', 'package.json'))('playwright');
const sharp = createRequire(join(ROOT, 'package.json'))('sharp');
const args = process.argv.slice(2), opt = { base: 'http://127.0.0.1:5173', out: '.', w: '1920', h: '1080', q: 'high', t: '0', exp: '1', zones: '', tag: '', pose: '', extra: '' }, cams = [];
for (let i = 0; i < args.length; i += 1) { if (args[i].startsWith('--')) { opt[args[i].slice(2)] = args[i + 1]; i += 1; } else cams.push(args[i]); }
if (!cams.length && !opt.pose) { console.error('usage: shot.mjs --base <url> --out <dir> [options] <camera> ...'); process.exit(2); }
mkdirSync(opt.out, { recursive: true });
const W = Number(opt.w), H = Number(opt.h);
// Playwright's installed Chromium is the default. Set WYRDMARK_CHROME to use a system browser.
const executablePath = process.env.WYRDMARK_CHROME || process.env.CHROME_BIN || process.env.CHROMIUM_PATH;
const softwareArgs = process.env.WYRDMARK_RENDERER === 'gpu' ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), headless: true,
  args: [...softwareArgs, '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--enable-webgl'] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' || /wyrdmark|WebGL|THREE/i.test(m.text())) console.log(`[page ${m.type()}] ${m.text().slice(0, 300)}`); });
  const url = `${opt.base}/?${opt.extra ? opt.extra + '&' : ''}storyPreview=wyrdmark&w=${W}&h=${H}&q=${opt.q}&t=${opt.t}&exp=${opt.exp}${opt.zones ? `&zones=${opt.zones}` : ''}${opt.pose ? `&pose=${opt.pose}` : ''}`;
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.__wyrdmark !== undefined, null, { timeout: 300000 });
  await page.evaluate(() => window.__wyrdmark.ready);
  console.log(`ready in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  for (const cam of opt.pose ? ['pose'] : cams) {
    const t1 = Date.now();
    const result = await page.evaluate(([name, t]) => {
      const api = window.__wyrdmark;
      if (name !== 'pose' && !api.setCamera(name)) return { error: `unknown camera ${name}; have ${api.cameras().join(', ')}` };
      const url = api.png(t);
      return { url, info: api.stage.info() };
    }, [cam, Number(opt.t)]);
    if (result.error) { console.error(result.error); process.exitCode = 1; continue; }
    const name = `${cam}${opt.tag ? `_${opt.tag}` : ''}`, png = Buffer.from(result.url.split(',')[1], 'base64');
    await sharp(png).jpeg({ quality: 93, chromaSubsampling: '4:4:4' }).toFile(join(opt.out, `${name}.jpg`));
    writeFileSync(join(opt.out, `${name}.json`), JSON.stringify({ camera: cam, width: W, height: H, quality: opt.q, zones: opt.zones || 'all', ...result.info }, null, 1));
    console.log(`${name}.jpg  ${((Date.now() - t1) / 1000).toFixed(1)} s  ${result.info.triangles} tris  ${result.info.calls} draws  tex ${(result.info.textureBytes / 1048576).toFixed(0)} MB  bake: ${result.info.bake}`);
  }
  if (errors.length) { console.error('page errors:\n' + errors.slice(0, 8).join('\n')); process.exitCode = 1; }
} finally { await browser.close(); }
