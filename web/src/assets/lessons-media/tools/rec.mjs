// lessons-media recorder: drives Crownfall's desktop dev server (port 5313) and records a clip frame by frame at a fixed
// step. Time in the page is virtual while recording (overlay.js: timers, rAF and performance.now advance one
// frame per shot), CSS animations and transitions are paused and stepped by hand, and a ghost pointer and a gold glow on
// the control taught are drawn by an overlay positioned per frame. The frames are encoded by encode.mjs.
import { chromium } from '/home/user/Crownfall/main game/node_modules/playwright/index.mjs';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';

export const S = '/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad';
export const MEDIA = `${S}/lessons-ui/media`;
export const FPS = 25;
const t0 = Date.now();
export const stamp = () => `${((Date.now() - t0) / 1000).toFixed(0)}s`;

export async function launch({ locale = 'en', query = '' } = {}) {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--hide-scrollbars'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const log = [];
  page.on('pageerror', (e) => log.push(`pageerror: ${e.message.slice(0, 200)}`));
  await page.addInitScript(([locale]) => {
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.removeItem('crownfall.lessons');
    localStorage.setItem('crownfall.firstLesson', JSON.stringify({ status: 'dismissed' }));
    localStorage.setItem('crownfall.opening.seen', JSON.stringify({ at: new Date().toISOString(), cut: 'full' }));
    localStorage.setItem('crownfall.ealdholt-opening.seen', JSON.stringify({ at: new Date().toISOString() }));
    localStorage.setItem('crownfall.main-game.preferences', JSON.stringify({ locale, quality: 'low', renderScale: 45, automaticGraphics: false, motion: true, subtitles: true, volume: 0 }));
  }, [locale]);
  await page.addInitScript({ path: `${MEDIA}/tools/overlay.js` });
  return { browser, page, log, query };
}

export async function boot(page, query = '') {
  await page.goto(`http://127.0.0.1:5313/${query}`);
  for (let i = 0; i < 240; i++) {
    const state = await page.evaluate(() => document.querySelector('main')?.getAttribute('data-boot-state'));
    if (state === 'ready') break;
    const go = page.locator('.launch-continue, [data-launch-continue], .launch-artwork button');
    if (await go.count()) await go.first().click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(1000);
  }
  for (let i = 0; i < 60; i++) {
    const film = await page.evaluate(() => document.querySelector('main')?.getAttribute('data-opening-film'));
    if (film === 'closed') break;
    if (i % 5 === 1) await page.keyboard.press('Escape');
    await page.waitForTimeout(1000);
  }
  await page.waitForTimeout(2500);
  console.log(stamp(), 'menu ready');
}

/** A recording: `clip` is the 16:9 region of the 1280x720 page kept. */
export class Recorder {
  constructor(page, name, clip = { x: 160, y: 90, width: 960, height: 540 }) {
    this.page = page; this.name = name; this.clip = clip; this.n = 0;
    this.dir = `${MEDIA}/frames/${name}`;
    rmSync(this.dir, { recursive: true, force: true }); mkdirSync(this.dir, { recursive: true });
    this.ghost = { x: clip.x + clip.width * 0.82, y: clip.y + clip.height * 0.8, press: 0, ripple: -1, on: true };
    this.glowRect = null; this.glowAmount = 0; this.glowSel = null;
  }
  async begin() {
    await this.page.evaluate(() => window.__rec.begin());
  }
  /** The next frame is the poster. */
  poster() { this.posterAt = this.n; }
  async end() { await this.page.evaluate(() => window.__rec.end()); writeFileSync(`${this.dir}/meta.json`, JSON.stringify({ frames: this.n, poster: this.posterAt ?? Math.round(this.n / 2) })); console.log(stamp(), this.name, this.n, 'frames'); }
  async frame() {
    const g = this.ghost;
    await this.page.evaluate(([g, glowSel, glowAmount, dt]) => window.__rec.step(dt, g, glowSel, glowAmount), [g, this.glowSel, this.glowAmount, 1000 / FPS]);
    await this.page.screenshot({ path: `${this.dir}/f${String(this.n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92, clip: this.clip });
  }
  async hold(seconds) { for (let i = 0; i < Math.round(seconds * FPS); i++) await this.frame(); }
  /** Moves the ghost (and the real mouse) to x, y over `seconds`, eased. */
  async move(x, y, seconds = 0.8, { real = true } = {}) {
    const g = this.ghost, sx = g.x, sy = g.y, n = Math.max(1, Math.round(seconds * FPS));
    for (let i = 1; i <= n; i++) {
      const t = i / n, e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      g.x = sx + (x - sx) * e; g.y = sy + (y - sy) * e;
      if (real === 'path' || (real && i === n)) await this.page.mouse.move(g.x, g.y);
      await this.frame();
    }
  }
  async moveTo(selector, seconds = 0.8, dx = 0.62, dy = 0.68) {
    const box = await this.page.locator(selector).first().boundingBox();
    if (!box) throw new Error(`no ${selector}`);
    await this.move(box.x + box.width * dx, box.y + box.height * dy, seconds);
    return box;
  }
  /** A press where the ghost is: it dips, the real click lands, a ring spreads. */
  async press(action = null, seconds = 0.5) {
    const g = this.ghost, n = Math.round(seconds * FPS);
    for (let i = 0; i < n; i++) {
      const t = i / n; g.press = Math.sin(Math.min(1, t * 2) * Math.PI);
      if (i === Math.round(n * 0.25)) { if (action) await action(); else await this.page.mouse.click(g.x, g.y); g.ripple = 0; }
      if (g.ripple >= 0) g.ripple += 1 / FPS;
      await this.frame();
    }
    g.press = 0;
  }
  async rippleTail(seconds = 0.4) { const g = this.ghost; for (let i = 0; i < Math.round(seconds * FPS); i++) { if (g.ripple >= 0) g.ripple += 1 / FPS; if (g.ripple > 0.7) g.ripple = -1; await this.frame(); } g.ripple = -1; }
  /** A keycap shown pressed in the frame's lower right (a key the step teaches). */
  async key(label, action, seconds = 0.6) {
    const g = this.ghost, n = Math.round(seconds * FPS);
    g.key = { label, press: 0, show: 1 };
    for (let i = 0; i < n; i++) {
      const t = i / n; g.key.press = Math.sin(Math.min(1, t * 2.2) * Math.PI) > 0 && t < 0.45 ? 1 : 0;
      if (i === Math.round(n * 0.2)) await action();
      await this.frame();
    }
  }
  hideKey() { this.ghost.key = null; }
  glow(selector, amount = 1) { this.glowSel = selector; this.glowAmount = amount; }
  async fadeGlow(to, seconds = 0.4) { const from = this.glowAmount, n = Math.round(seconds * FPS); for (let i = 1; i <= n; i++) { this.glowAmount = from + (to - from) * i / n; await this.frame(); } }
}
