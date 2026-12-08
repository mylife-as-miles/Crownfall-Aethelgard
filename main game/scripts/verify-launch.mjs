import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { waitForBootReady } from './boot-helpers.mjs';

const output = process.env.CROWNFALL_LAUNCH_ARTIFACTS || resolve(dirname(fileURLToPath(import.meta.url)), '../../artifacts/pull-8089448');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
const target = new URL(process.env.CROWNFALL_TEST_URL || 'http://127.0.0.1:5173');
target.searchParams.set('model', 'none');
const checks = [], errors = [];
const pass = name => { checks.push(name); console.log(`PASS ${name}`); };
const button = (page, name) => page.getByRole('button', { name, exact: true });
const tab = (page, name) => page.getByRole('tab', { name, exact: true });
const play = page => page.getByRole('region', { name: 'Play options', exact: true });

let failure;
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'no-preference' });
  page.setDefaultTimeout(15000);
  page.on('pageerror', error => errors.push(error.message));
  const videoRequests = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (/\/video\/crownfall-opening(?:-titles)?\.mp4$/.test(path)) videoRequests.push(path);
  });
  let release;
  const artworkGate = new Promise(resolve => { release = resolve; });
  await page.route('**/assets/environments/card-browse-1600.webp', async route => { await artworkGate; await route.continue(); });
  await page.goto(target.href, { waitUntil: 'domcontentloaded' });
  await page.locator('.launch-artwork').waitFor();
  assert.equal(await page.locator('.launch-artwork h1').innerText(), 'Crownfall: Aethelgard');
  assert.equal(await tab(page, 'Play').count(), 0, 'loading keeps the menu inert');
  assert.equal(await page.locator('.opening-film').count(), 0);
  release();
  await waitForBootReady(page, { opening: 'keep' });
  await play(page).waitFor();
  assert.equal(await page.locator('.launch-artwork').count(), 0);
  assert.equal(await page.locator('.opening-film').count(), 0);
  assert.equal(await button(page, 'Take the First Lesson').isEnabled(), true);
  assert.deepEqual(videoRequests, []);
  pass('First visit opens Play once assets are ready, with the First Lesson available and no movie download');

  await page.evaluate(() => localStorage.setItem('crownfall.opening.seen', 'crownfall-opening'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitForBootReady(page, { opening: 'keep' });
  await play(page).waitFor();
  assert.equal(await page.locator('.opening-film').count(), 0);
  assert.deepEqual(videoRequests, []);
  pass('Returning players reach Play directly, even with a saved opening-film record');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await tab(page, 'Settings').click();
  await button(page, 'Credits').click();
  await button(page, 'Play the opening').click();
  const movie = page.locator('.opening-film video');
  await movie.waitFor();
  await page.waitForFunction(() => {
    const video = document.querySelector('.opening-film video');
    return video && !video.paused && video.currentTime > 0;
  });
  assert.equal(await page.locator('.opening-film').getAttribute('data-opening-cut'), 'full');
  assert.ok(videoRequests.some(path => path.endsWith('/video/crownfall-opening.mp4')));
  await button(page, 'Pause').click();
  await page.waitForFunction(() => document.querySelector('.opening-film video')?.paused);
  await button(page, 'Resume').click();
  await page.waitForFunction(() => document.querySelector('.opening-film video')?.paused === false);
  await button(page, 'Skip').click();
  await page.locator('.opening-film').waitFor({ state: 'detached' });
  await button(page, 'Play the opening').waitFor();
  pass('Credits plays the full opening on request with Pause, Resume and Skip');
  assert.deepEqual(errors, []);
} catch (error) {
  failure = error;
  console.error(error);
} finally {
  await writeFile(`${output}/launch-verification.json`, JSON.stringify({ passed: !failure, checks, errors, failure: failure?.stack }, null, 2));
  await browser.close();
}
if (failure) process.exitCode = 1;
