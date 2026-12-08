// The brutal Gambit, filmed in the real desktop match (main game/, with the elements branch merged): a Local Duel on
// Setting 1 Eclipse, Solforiz against Korvenia, the moves of films/brutal-gambit/game.json entered by the keyboard as a
// player may, and every frame drawn on the game's own clock.
//
//   cd "<repo>"                    (the films/brutal-gambit branch, with "main game/public/gameport/" installed)
//   node films/brutal-gambit/tools/capture.mjs            the whole game
//   node films/brutal-gambit/tools/capture.mjs --probe    the opening and two moves, to check the picture first
//
// Options: --size 1080x1920 (portrait for the short; 1920x1080 also works), --quality high, --fps 30,
//          --angle d3d11 (Windows GPU; "swiftshader" for software), --url http://127.0.0.1:5405 (a running dev server;
//          otherwise one is started), --chrome (use the installed Google Chrome instead of Playwright's Chromium),
//          --out films/brutal-gambit/out/raw
//
// The page clock (timers, animation frames, performance.now, Date.now and the audio clock) is virtual from the moment
// the match is ready: each frame advances it by exactly 1/fps, so the footage plays at real speed however long a frame
// takes to draw. Moves that matter (captures, crownings, checks, the last move) are kept at the full frame rate; the
// quiet moves between them are filmed one frame in four, for the time-lapse. Nothing is drawn by this script: every
// frame is the game's own.
//
// Writes frames/*.jpg, frames.jsonl (each frame's file, game time and ply), sounds.json (every sound the game started:
// its file, time, rate, level and pan, from which the soundtrack is rebuilt), trace.json (the engine's own record of
// each capture, spell, element, plea and spoken line) and take.json (settings, machine, timings).
import { spawn } from 'node:child_process';
import { createWriteStream, existsSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { initScript } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../..');
const GAME_DIR = join(ROOT, 'main game');
const { chromium } = await import(new URL('file:///' + join(GAME_DIR, 'node_modules/playwright/index.mjs').replace(/\\/g, '/')).href);
const { waitForBootReady } = await import(new URL('file:///' + join(GAME_DIR, 'scripts/boot-helpers.mjs').replace(/\\/g, '/')).href);

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : fallback; };
const flag = (name) => process.argv.includes(`--${name}`);
const PROBE = flag('probe');
const [W, H] = arg('size', '1080x1920').split('x').map(Number);
const FPS = +arg('fps', '30'), STEP = 1000 / FPS;
const QUALITY = arg('quality', 'high');
const ANGLE = arg('angle', process.platform === 'win32' ? 'd3d11' : 'swiftshader');
const OUT = resolve(ROOT, arg('out', `films/brutal-gambit/out/${PROBE ? 'probe' : 'raw'}`));
const GAME = JSON.parse(readFileSync(join(HERE, '../game.json'), 'utf8'));
const TIMELAPSE = 4; // a quiet move is filmed one frame in four
await mkdir(join(OUT, 'frames'), { recursive: true });

// ---------------------------------------------------------------- the dev server
let server = null, BASE = arg('url', null);
if (!BASE) {
  BASE = 'http://127.0.0.1:5405';
  if (!existsSync(join(GAME_DIR, 'public/gameport/scene-01/arena.glb'))) {
    console.error('The Eclipse battlefield is not installed: run "node scripts/install-gameport-release.mjs" first.');
    process.exit(1);
  }
  server = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['vite', '--host', '127.0.0.1', '--port', '5405', '--strictPort'], { cwd: GAME_DIR, shell: process.platform === 'win32', stdio: 'ignore' });
  for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 1000)); }
}
const stop = () => { try { server?.kill(); } catch { /* gone */ } };
process.on('exit', stop);

// ---------------------------------------------------------------- the browser
const browser = await chromium.launch({
  headless: true, ...(flag('chrome') ? { channel: 'chrome' } : {}),
  args: ['--autoplay-policy=no-user-gesture-required', `--use-angle=${ANGLE}`, '--ignore-gpu-blocklist', '--enable-gpu-rasterization',
    '--force_high_performance_gpu', '--mute-audio', ...(ANGLE === 'swiftshader' ? ['--enable-unsafe-swiftshader'] : [])],
});
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
page.setDefaultTimeout(30 * 60 * 1000);
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 300)}`); });
await page.addInitScript(initScript, { quality: QUALITY, motion: true, volume: 65, violence: 'cinematic', renderScale: 100 });
const t0 = Date.now();
const lap = (s) => console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(5)}s  ${s}`);

// ---------------------------------------------------------------- frames
const index = createWriteStream(join(OUT, 'frames.jsonl'));
let frame = 0, ply = 0, phase = 'opening';
async function step(draw) {
  await page.evaluate(async ({ ms, draw }) => {
    window.__skipDraws = !draw;
    window.__clock.step(ms);
    await new Promise((r) => { const st = window.__clock.R.st; st(() => st(r, 0), 0); });
  }, { ms: STEP, draw });
  if (!draw) return;
  const file = `f${String(frame).padStart(6, '0')}.jpg`;
  await page.screenshot({ path: join(OUT, 'frames', file), type: 'jpeg', quality: 93 });
  const vt = await page.evaluate(() => (window.__clock.vt - window.__clock.vt0) / 1000);
  index.write(JSON.stringify({ frame, file, t: +vt.toFixed(4), ply, phase }) + '\n');
  frame++;
}
let quietCount = 0;
/** One frame's worth of game time: drawn and kept at full rate, or one in four for the time-lapse. */
const advance = (full) => step(full || (quietCount++ % TIMELAPSE === 0));
const state = () => page.evaluate(() => { const n = document.querySelector('.match-experience'); return n ? { plies: +n.getAttribute('data-match-plies'), busy: n.getAttribute('data-match-busy') === 'true',
  opening: n.getAttribute('data-match-opening'), promotion: !!document.querySelector('.match-promotion'), result: !!document.querySelector('.match-result') } : null; });
async function until(test, full, limit = 20 * 60 * FPS, what = 'the game') {
  for (let i = 0; i < limit; i++) { const s = await state(); if (s && test(s)) return s; await advance(full); }
  throw new Error(`timed out waiting for ${what}`);
}

try {
  lap(`boot ${BASE}  ${W}x${H} ${QUALITY} angle=${ANGLE}`);
  await page.goto(`${BASE}/?model=none`);
  await waitForBootReady(page, { continueOnFailure: true });
  await page.getByRole('button', { name: 'Local Duel', exact: true }).click();
  await page.getByRole('button', { name: /Setting 1 Eclipse/ }).click();
  await page.locator('input[name="match-army-b"][aria-label="Korvenia"]').check();
  await page.locator('input[name="match-army-w"][aria-label="Solforiz"]').check();
  await page.getByRole('button', { name: 'Start match', exact: true }).click();
  await page.locator('.match-experience[data-match-ready="true"]').waitFor();
  await page.evaluate(() => document.querySelector('.match-experience')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await page.waitForTimeout(5000); // the mixer unlocks and warms its voices, and the elements warm, in real time
  lap('match ready');
  const gpu = await page.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2'); const d = c?.getExtension('WEBGL_debug_renderer_info'); return d ? c.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
  await page.evaluate(() => window.__clock.go());

  // The match's own opening, whole.
  await until((s) => s.opening === 'none', true, 60 * FPS, 'the opening');
  for (let i = 0; i < FPS; i++) await advance(true);
  lap(`opening done, ${frame} frames`);

  const canvas = page.locator('canvas[aria-label="Crownfall chessboard"]');
  await canvas.focus();
  let cursor = 'e2';
  const goTo = async (square) => {
    const dx = square.charCodeAt(0) - cursor.charCodeAt(0), dy = +square[1] - +cursor[1];
    for (let i = 0; i < Math.abs(dx); i++) await page.keyboard.press(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
    for (let i = 0; i < Math.abs(dy); i++) await page.keyboard.press(dy > 0 ? 'ArrowUp' : 'ArrowDown');
    cursor = square; await page.keyboard.press('Enter');
  };
  // Which moves are kept at the full frame rate: Solforiz's captures and crownings, every check and the last move.
  const sans = GAME.pgn.replace(/\d+\.\s*/g, ' ').trim().split(/\s+/).filter((t) => !/^\*|1-0|0-1/.test(t));
  const moves = PROBE ? GAME.moves.slice(0, 3) : GAME.moves;
  for (const [i, move] of moves.entries()) {
    ply = i + 1;
    const san = sans[i] ?? '';
    const last = !PROBE && i === moves.length - 1; // the film's game ends on a quiet move: the stalemate
    const full = last || /x|=|\+|#/.test(san);
    phase = last ? 'ending' : san.includes('#') ? 'mate' : san.includes('=') ? 'crowning' : san.includes('x') ? 'capture' : san.includes('+') ? 'check' : 'quiet';
    await goTo(move.slice(0, 2)); await goTo(move.slice(2, 4));
    if (move.length === 5) {
      await until((s) => s.promotion || s.plies >= ply, true, 10 * FPS, `the crowning picker at ${san}`);
      if ((await state()).promotion) await page.locator(`.match-promotion [data-promotion="${move[4]}"]`).click();
      await canvas.focus();
    }
    await until((s) => s.plies >= ply && !s.busy, full, undefined, `move ${ply} ${san}`);
    // A beat after each move, as a player takes; longer after the ones that matter, so the fallen settle.
    for (let k = 0; k < (full ? 1.2 : 0.5) * FPS; k++) await advance(full);
    lap(`${String(ply).padStart(3)} ${san.padEnd(8)} ${phase.padEnd(8)} frames ${frame}`);
  }
  if (!PROBE) {
    phase = 'ending';
    await until((s) => s.result, true, 90 * FPS, 'the ending');
    for (let k = 0; k < 4 * FPS; k++) await advance(true);
    lap(`ending, ${frame} frames`);
  }

  const [trace, sounds] = await page.evaluate(() => [window.__crownfallCombatTrace, window.__soundLog]);
  await writeFile(join(OUT, 'trace.json'), JSON.stringify(trace));
  await writeFile(join(OUT, 'sounds.json'), JSON.stringify(sounds));
  await writeFile(join(OUT, 'take.json'), JSON.stringify({
    game: GAME.title, white: GAME.white, black: GAME.black, setting: 'Eclipse (scene-01)', size: `${W}x${H}`, fps: FPS, quality: QUALITY,
    violence: 'cinematic', timelapse: TIMELAPSE, frames: frame, plies: ply, probe: PROBE, angle: ANGLE, gpu,
    machine: { platform: process.platform, release: os.release(), cpus: os.cpus()[0]?.model }, browser: browser.version(), wallSeconds: (Date.now() - t0) / 1000,
    errors: errors.slice(0, 50),
  }, null, 1));
  lap(`done: ${frame} frames in ${OUT}`);
} catch (error) {
  console.error(error);
  await page.screenshot({ path: join(OUT, 'failure.png') }).catch(() => undefined);
  await writeFile(join(OUT, 'errors.json'), JSON.stringify({ error: String(error?.stack ?? error), errors }, null, 1)).catch(() => undefined);
  process.exitCode = 1;
} finally {
  index.end();
  await browser.close();
  stop();
}
