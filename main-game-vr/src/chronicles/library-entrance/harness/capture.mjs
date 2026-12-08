// Development only: renders the library harness in headless Chromium (Playwright, the preinstalled browser) and
// writes one PNG per shot plus shots.json (draw calls, triangles, cues, state). Needs the dev server running.
// Usage: node capture.mjs <outDir> [baseUrl] [shot,shot,...]   (HARNESS_QUERY is added to the page's URL)
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2] ?? 'library-shots';
const base = process.argv[3] ?? 'https://localhost:8081/';
const names = (process.argv[4] ?? 'dim,doors,opening,open,fade,inside-reader,inside-ahead,inside-left,inside-right,inside-up,inside-back,hover,desk,take,reading,inside-seated,still,still-done').split(',');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-certificate-errors'] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 }, ignoreHTTPSErrors: true });
const logs = [];
page.on('console', (message) => logs.push(`${message.type()}: ${message.text()}`));
page.on('pageerror', (error) => logs.push(`pageerror: ${error.message}`));
const target = new URL('src/chronicles/library-entrance/harness/harness.html', base);
if (process.env.HARNESS_QUERY) target.search = process.env.HARNESS_QUERY;
await page.goto(target.href, { waitUntil: 'load' });
await page.waitForFunction(() => window.__library, null, { timeout: 180000 });
const status = await page.evaluate(() => ({ ready: window.__library.ready, error: window.__library.error }));
if (!status.ready) { console.error(status.error, logs.join('\n')); process.exit(1); }
const results = {};
for (const name of names) {
  results[name] = await page.evaluate((shot) => window.__library.shot(shot), name);
  await page.locator('canvas').screenshot({ path: join(out, `${name}.png`) });
  console.log(name, results[name].calls, results[name].triangles, results[name].cues.join(' '));
}
results.stats = await page.evaluate(() => window.__library.stats());
writeFileSync(join(out, 'shots.json'), JSON.stringify({ results, logs }, null, 2));
console.log(JSON.stringify(results.stats));
console.log(logs.filter((line) => !line.startsWith('debug')).slice(0, 20).join('\n'));
await browser.close();
