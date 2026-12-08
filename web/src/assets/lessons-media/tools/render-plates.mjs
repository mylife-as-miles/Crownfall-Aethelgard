// Renders the code-drawn plates (plates.js) in Chromium at 854x480 and writes each as WebP (at most 56 KB) into the
// lessons' media folder; also PNG copies for the proof sheet. Usage: node render-plates.mjs [name...]
import { chromium } from '/home/user/Crownfall/main game/node_modules/playwright/index.mjs';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, rmSync } from 'node:fs';
const M = '/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/lessons-ui/media';
const OUT = '/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/game-lessons-wt/web/src/assets/lessons-media';
const font = readFileSync(new URL('../../../../../main game/public/fonts/7cHqv4kjgoGqM7E3_-gc4A.ttf', import.meta.url)).toString('base64');
mkdirSync(`${M}/plates`, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 854, height: 480 } });
  await page.setContent(`<!doctype html><style>@font-face{font-family:Barlow;src:url(data:font/ttf;base64,${font})}html,body{margin:0;background:#000}#p{width:854px;height:480px}</style><div id="p"></div>`);
  await page.addScriptTag({ path: `${M}/tools/plates.js` });
  await page.evaluate(() => document.fonts.load('600 16px Barlow'));
  const names = process.argv.slice(2).length ? process.argv.slice(2) : await page.evaluate(() => Object.keys(window.PLATES));
  for (const name of names) {
    await page.evaluate((name) => { document.getElementById('p').innerHTML = window.PLATES[name](); }, name);
    await page.waitForTimeout(50);
    const png = `${M}/plates/${name}.png`;
    await page.locator('#p').screenshot({ path: png });
    const webp = `${OUT}/${name}.webp`;
    for (const q of [84, 76, 68, 60, 52]) {
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-c:v', 'libwebp', '-quality', String(q), '-compression_level', '6', webp]);
      if (statSync(webp).size <= 56 * 1024) break;
    }
    console.log(name, Math.round(statSync(webp).size / 1024), 'KB');
  }
} finally { await browser.close(); }
