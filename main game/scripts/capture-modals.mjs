import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { waitForBootReady } from './boot-helpers.mjs';
import { waitForDialogClosed } from './motion-helpers.mjs';
import { chapterGrid, chapterName, openChapters } from './chapters-helpers.mjs';
const origin = process.env.CROWNFALL_TEST_URL || 'http://localhost:4173';
const directory = 'artifacts/modals';
await mkdir(directory, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', ignoreDefaultArgs: ['--hide-scrollbars'], args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [], captures = [];
const prepare = (page, quality) => page.addInitScript((quality) => {
  localStorage.setItem('crownfall.main-game.preferences', JSON.stringify({ quality, motion: true, renderScale: quality === 'high' ? 100 : 50, frameLimit: 30 }));
  localStorage.setItem('crownfall.story.progress.v1', JSON.stringify({ version: 1, prologue: { state: 'completed', completedAt: '2026-11-11T12:00:00.000Z' } }));
}, quality);
const openChapterPreview = async (page) => {
  await openChapters(page);
  await chapterGrid(page).getByRole('button', { name: chapterName(1), exact: true }).click();
  await page.locator('dialog[open]').waitFor();
};
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  page.on('pageerror', error => errors.push(error.message));
  await prepare(page, 'high');
  await page.goto(origin); await waitForBootReady(page);
  const shot = async (state, viewport) => {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const path = `${directory}/${state}-${viewport.width}x${viewport.height}.png`;
    await page.screenshot({ path }); captures.push({ state, viewport, path }); console.log(path);
  };
  const close = async () => { await page.getByRole('button', { name: 'Back to chapters', exact: true }).click(); await waitForDialogClosed(page); };
  await openChapterPreview(page);
  for (const viewport of [{ width: 844, height: 390 }, { width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(viewport); await shot('chapter01', viewport);
  }
  await close(); await page.close();

  const context = await browser.newContext({ viewport: { width: 960, height: 540 }, reducedMotion: 'no-preference', recordVideo: { dir: '/tmp/crownfall-modal-recording', size: { width: 960, height: 540 } } });
  const motion = await context.newPage(); motion.on('pageerror', error => errors.push(error.message));
  await prepare(motion, 'low');
  await motion.goto(origin); await waitForBootReady(motion);
  await openChapterPreview(motion); await motion.waitForTimeout(800);
  await motion.keyboard.press('Escape'); await waitForDialogClosed(motion);
  await openChapterPreview(motion); await motion.waitForTimeout(1000);
  await motion.getByRole('button', { name: 'Back to chapters', exact: true }).click(); await waitForDialogClosed(motion); await motion.waitForTimeout(1000);
  const video = motion.video(); await context.close();
  const raw = await video.path();
  const encoded = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8', '-crf', '32', '-b:v', '0', '-an', `${directory}/modal-flow.webm`], { encoding: 'utf8' });
  if (encoded.status !== 0) throw Error(encoded.stderr);
  await writeFile(`${directory}/captures.json`, JSON.stringify({ reference: '279179.jpg (user reference, kept outside repository)', captures, recording: `${directory}/modal-flow.webm`, errors, rendering: 'Actual supplied sorcerer GLB. Static captures: High particles, 100% scene resolution, OS reduced motion. Full untrimmed 960x540 flow recording: motion enabled, Low particles, 50% scene resolution and 30fps scene cap for software capture. No target-device frame-pacing claim.' }, null, 2) + '\n');
  if (errors.length) throw Error(errors.join('\n'));
} finally { await browser.close(); }
