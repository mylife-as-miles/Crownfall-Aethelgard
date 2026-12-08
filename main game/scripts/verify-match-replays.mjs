import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { tinyGlb } from './loading-fixtures.mjs';
import { waitForBootReady } from './boot-helpers.mjs';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(), headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
page.setDefaultTimeout(45000);
const fixturePieces = process.env.CROWNFALL_PIECE_FIXTURE === '1';
if (fixturePieces) {
  console.log('TEST SCOPE: lightweight piece fixtures; real installed arena GLB/EXR files and real gameplay controllers.');
  const body = tinyGlb();
  await page.route('https://r2-pub.rork.com/generated-3d-models/**/*.glb', route => route.fulfill({ status: 200, body, contentType: 'model/gltf-binary', headers: { 'access-control-allow-origin': '*' } }));
}
await page.addInitScript(() => { if (!localStorage.getItem('crownfall.main-game.preferences')) localStorage.setItem('crownfall.main-game.preferences', JSON.stringify({ quality: 'low', motion: false, renderScale: 50, frameLimit: 30 })); });
const checks = [], errors = [];
page.on('requestfailed', r => console.log(`FAILED ${r.url()} ${r.failure()?.errorText}`));
page.on('response', r => { if (r.url().includes('/gameport/')) console.log(`ASSET ${r.status()} ${new URL(r.url()).pathname}`); });
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') console.log(`BROWSER ${m.text()}`); });
const pass = s => { checks.push(s); console.log(`PASS ${s}`); };
const button = name => page.getByRole('button', { name, exact: true });
const ready = s => Promise.race([page.locator(s).waitFor({ timeout: 240000 }), page.locator('.play-route .loading-screen[data-loading-state="degraded"], .gameplay-stage .loading-screen[data-loading-state="degraded"]').waitFor({ timeout: 240000 }).then(async () => { throw new Error(await page.locator('.loading-status-line').last().innerText()); })]);
await mkdir('../artifacts/match-replays', { recursive: true });
let failure;
const diagnostics = setInterval(async () => { try { console.log('STATE', await page.locator('.loading-status-line, .match-hud strong, .showcase-detail h1').allTextContents()); } catch {} }, 10000);
try {
  console.log('NAVIGATE');
  await page.goto(`${process.env.CROWNFALL_TEST_URL || 'http://127.0.0.1:5173'}/?model=none`); await waitForBootReady(page, { continueOnFailure: true }); console.log('MENU READY');
  const legacy = await page.evaluate(() => localStorage.getItem('crownfall.legacy.save'));
  await button('Local Duel').click(); await page.getByRole('button', { name: /Setting 1 Eclipse/ }).click(); await button('Start match').click();
  await ready('.match-experience[data-match-ready="true"]');
  await page.locator('canvas[aria-label="Crownfall chessboard"]').focus();
  for (const key of ['Enter','ArrowUp','ArrowUp','Enter']) await page.keyboard.press(key);
  await ready('.match-experience[data-match-plies="1"][data-match-busy="false"]');
  await button('Resign').click(); await button('Confirm').click();
  await button('Save Replay').click(); await page.getByText('Saved on this device.', { exact: true }).waitFor();
  const entry = await page.evaluate(() => JSON.parse(localStorage.getItem('crownfall.showcase.replays.v1')).entries[0]);
  assert.equal(entry.match.mode, 'local-duel'); assert.equal(entry.match.setting, 'scene-01'); assert.equal(entry.plies, 1); assert.equal(entry.result, '1-0');
  await button('Save Replay').click(); await page.getByText('Saved on this device.', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('crownfall.showcase.replays.v1')).entries.length), 1);
  pass('Finished match offers Watch/Save; saving twice keeps one correct durable replay');
  await button('Watch Replay').click(); await page.getByRole('heading', { name: 'MATCH REPLAYS', exact: true }).waitFor(); await ready('.gameplay-stage[data-replay-ready="true"]');
  await button('Next move').click(); await ready('.gameplay-stage[data-replay-fen*="4P3"]');
  assert.match(await page.locator('.showcase-replay-row strong').first().innerText(), /Player 1 vs Player 2/);
  assert.match(await page.locator('.showcase-replay-row small').first().innerText(), /Local Duel.*1-0.*2026/);
  await button('Previous move').click(); await ready('.gameplay-stage[data-replay-fen*="PPPPPPPP"]');
  await button('4×').click(); await button('Board').click(); await ready('.gameplay-stage[data-replay-camera="top"]');
  await button('Play').click(); await ready('.gameplay-stage[data-replay-fen*="4P3"]');
  assert.equal(await page.evaluate(() => localStorage.getItem('crownfall.legacy.save')), legacy);
  await page.screenshot({ path: '../artifacts/match-replays/recorded-match.png' });
  pass(`${fixturePieces ? 'Fixture pieces and real arena' : 'Actual arena/pieces'} replay e4 correctly; step, rewind, speed and camera work without Legacy writes`);
  await page.reload(); await waitForBootReady(page, { continueOnFailure: true }); console.log('MENU READY');
  await button('Match Replays').click(); await ready('.showcase-replay-row');
  pass('Replay survives reload and opens from Play');
  await button('Back').click(); await button('Match Replays').waitFor();
  assert.equal(await button('Match Replays').evaluate(node => document.activeElement === node), true);
  assert.deepEqual(errors, []);

} catch (e) { failure = e; await page.screenshot({ path: '../artifacts/match-replays/failure.png' }); console.log((await page.locator('body').innerText()).slice(-1600)); }
finally { clearInterval(diagnostics); await writeFile('../artifacts/match-replays/verification.json', JSON.stringify({ passed: !failure, fixturePieces, checks, errors, failure: failure?.stack }, null, 2)); await browser.close(); }
if (failure) throw failure;
