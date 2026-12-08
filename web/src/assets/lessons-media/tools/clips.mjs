// The demonstration clips, recorded from Crownfall's desktop menu. Usage: flock S/capture.lock timeout 600 node clips.mjs <clip>...
import { launch, boot, Recorder, stamp, MEDIA } from './rec.mjs';
const NAV = (i) => `.nav-links > button.nav-item:nth-of-type(${i})`;
const navClick = (page, i) => page.evaluate((i) => document.querySelectorAll('.nav-links > button.nav-item')[i - 1].click(), i);
const settle = (page, ms = 2000) => page.waitForTimeout(ms);
const WIDE = { x: 40, y: 30, width: 960, height: 540 };

/** A 16:9 crop of `w` around a selector's box (kept inside the 1280x720 page). */
async function around(page, selector, w = 960, bias = { x: 0.5, y: 0.5 }) {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`no ${selector}`);
  const h = Math.round(w * 9 / 16);
  const x = Math.max(0, Math.min(1280 - w, Math.round(box.x + box.width * bias.x - w / 2)));
  const y = Math.max(0, Math.min(720 - h, Math.round(box.y + box.height * bias.y - h / 2)));
  return { x, y, width: w, height: h };
}
async function toSetup(page, card = 'new') {
  await navClick(page, 2); await settle(page);
  await page.click(`.game-card.card-${card}`); await page.waitForSelector('.match-setup', { timeout: 60000 }); await settle(page, 2500);
  await page.screenshot({ path: `${MEDIA}/explore/setup-${card}.jpg`, type: 'jpeg', quality: 70 });
}
async function toMatch(page, card = 'new') {
  await toSetup(page, card);
  await page.click('.setup-battlefield >> nth=0'); await settle(page, 1500);
  await page.click('.setup-start');
  await page.waitForSelector('.hud-tile--pause:not([disabled])', { timeout: 300000 });
  await page.waitForFunction(() => !!window.__crownfallMatchEngine, undefined, { timeout: 120000 });
  await settle(page, 8000);
  await page.screenshot({ path: `${MEDIA}/explore/match.jpg`, type: 'jpeg', quality: 70 });
  console.log(stamp(), 'match ready');
}
const squareAt = (page, sq) => page.evaluate((sq) => {
  const e = window.__crownfallMatchEngine; const { camera, renderer } = e.getBattlefieldContext();
  const V = camera.position.constructor, f = 'abcdefgh'.indexOf(sq[0]), r = Number(sq[1]);
  const v = new V((f - 3.5) * 1.02, 0, (3.5 - (r - 1)) * 1.02); v.project(camera);
  const rect = renderer.domElement.getBoundingClientRect();
  return [rect.left + (v.x + 1) / 2 * rect.width, rect.top + (1 - v.y) / 2 * rect.height];
}, sq);
const inMatch = (page) => page.evaluate(() => !!document.querySelector('.hud-tile--pause'));


/** The usual shape: the glow comes up on the control, the pointer goes to it and presses, the result holds, all eases out. */
async function pressClip(r, selector, { action, start, away, hold = 0.7, travel = 0.9, glowSel = selector, posterBefore = false } = {}) {
  if (start) Object.assign(r.ghost, start);
  await r.begin();
  r.glow(glowSel, 0);
  await r.hold(0.3);
  await r.fadeGlow(1, 0.35);
  await r.moveTo(selector, travel);
  if (posterBefore) { await r.hold(0.1); r.poster(); }
  await r.press(action ?? (() => r.page.click(selector)));
  await r.rippleTail(0.3);
  if (!posterBefore) r.poster();
  await r.hold(hold);
  await r.fadeGlow(0, 0.4);
  if (away) await r.move(away.x, away.y, 0.6, { real: false });
  await r.hold(0.3);
  await r.end();
}

const CLIPS = {
  async 'welcome-home'(page) {
    await navClick(page, 2); await settle(page);
    await pressClip(new Recorder(page, 'welcome-home', WIDE), NAV(1), { start: { x: 620, y: 420 }, away: { x: 760, y: 470 } });
  },
  async 'welcome-play'(page) {
    await navClick(page, 4); await settle(page);
    await pressClip(new Recorder(page, 'welcome-play', WIDE), NAV(2), { start: { x: 900, y: 520 }, away: { x: 900, y: 520 } });
  },
  async 'welcome-settings'(page) {
    await navClick(page, 1); await settle(page);
    await pressClip(new Recorder(page, 'welcome-settings', WIDE), NAV(4), { start: { x: 800, y: 470 }, away: { x: 860, y: 480 } });
  },
  async 'settings-general'(page) {
    await navClick(page, 4); await settle(page);
    await pressClip(new Recorder(page, 'settings-general', WIDE), '.settings-tile:first-child', { start: { x: 820, y: 470 }, away: { x: 820, y: 470 } });
  },
  async 'settings-language'(page) {
    await navClick(page, 4); await settle(page);
    await page.click('.settings-tile:first-child'); await settle(page, 1500);
    const row = "[data-setting='language']";
    const plus = await page.evaluate((row) => { const b = [...document.querySelectorAll(`${row} button`)]; const r = b[b.length - 1].getBoundingClientRect(), l = b[0].getBoundingClientRect(); return { plus: [r.x + r.width / 2, r.y + r.height / 2], minus: [l.x + l.width / 2, l.y + l.height / 2] }; }, row);
    const r = new Recorder(page, 'settings-language', { x: 60, y: 60, width: 1040, height: 585 });
    Object.assign(r.ghost, { x: 760, y: 420 });
    await r.begin();
    r.glow(row, 0); await r.hold(0.25); await r.fadeGlow(1, 0.3);
    await r.move(plus.plus[0], plus.plus[1], 0.8);
    await r.press(() => page.mouse.click(plus.plus[0], plus.plus[1]));
    await r.rippleTail(0.3); r.poster(); await r.hold(1.0);
    await r.move(plus.minus[0], plus.minus[1], 0.7);
    await r.press(() => page.mouse.click(plus.minus[0], plus.minus[1]));
    await r.rippleTail(0.3); await r.hold(0.3);
    await r.fadeGlow(0, 0.35); await r.move(760, 420, 0.5, { real: false }); await r.hold(0.2);
    await r.end();
  },
  async 'settings-back'(page) {
    await navClick(page, 4); await settle(page);
    await page.click('.settings-tile:first-child'); await settle(page, 1500);
    const back = '.settings-detail-footer .settings-footer-button:first-child';
    await pressClip(new Recorder(page, 'settings-back', { x: 40, y: 120, width: 960, height: 540 }), back, { start: { x: 560, y: 420 }, away: { x: 560, y: 420 } });
  },
  async 'showcase-choose'(page) {
    await navClick(page, 3); await settle(page, 2500);
    const r = new Recorder(page, 'showcase-choose', { x: 100, y: 110, width: 900, height: 506 });
    Object.assign(r.ghost, { x: 300, y: 560 });
    await r.begin();
    r.glow('.showcase-overview', 0); await r.hold(0.25); await r.fadeGlow(0.8, 0.3);
    await r.moveTo('.showcase-tile >> nth=0', 0.6);
    await r.hold(0.35);
    await r.moveTo('.showcase-tile >> nth=1', 0.7); r.poster(); await r.hold(0.45);
    await r.moveTo('.showcase-tile >> nth=2', 0.7); await r.hold(0.45);
    await r.fadeGlow(0, 0.35); await r.move(300, 560, 0.5, { real: false }); await r.hold(0.2);
    await r.end();
  },
  async 'showcase-open'(page) {
    await navClick(page, 3); await settle(page, 2500);
    await pressClip(new Recorder(page, 'showcase-open', { x: 100, y: 90, width: 960, height: 540 }), '.showcase-tile >> nth=1', { start: { x: 420, y: 580 }, glowSel: '.showcase-tile:nth-child(2)', hold: 1.0 });
  },
  async 'chapters-browse'(page) {
    await navClick(page, 2); await settle(page);
    await page.click('.game-card.card-load'); await settle(page, 4500);
    const r = new Recorder(page, 'chapters-browse', { x: 60, y: 60, width: 960, height: 540 });
    Object.assign(r.ghost, { x: 300, y: 500 });
    await r.begin();
    // The selection follows the pointer (a locked chapter is selected but cannot be opened).
    r.glow('.chapters-grid', 0); await r.hold(0.25); await r.fadeGlow(0.8, 0.3);
    await r.moveTo('.chapter-tile >> nth=0', 0.6); await r.hold(0.3);
    await r.moveTo('.chapter-tile >> nth=1', 0.6); r.poster(); await r.hold(0.35);
    await r.moveTo('.chapter-tile >> nth=2', 0.6); await r.hold(0.35);
    await r.moveTo('.chapter-tile >> nth=0', 0.7); await r.hold(0.3);
    await r.fadeGlow(0, 0.35); await r.move(300, 500, 0.4, { real: false }); await r.hold(0.15);
    await r.end();
  },
  async 'chapters-back'(page) {
    await navClick(page, 2); await settle(page);
    await page.click('.game-card.card-load'); await settle(page, 4500);
    await pressClip(new Recorder(page, 'chapters-back', { x: 0, y: 180, width: 960, height: 540 }), '.chapters-back', { start: { x: 500, y: 420 }, posterBefore: true });
  },
  async 'chronicles-eras'(page) {
    await navClick(page, 1); await settle(page);
    await page.click('.home-tile--upper'); await settle(page, 15000);
    await pressClip(new Recorder(page, 'chronicles-eras', { x: 80, y: 40, width: 960, height: 540 }), '.chronicles-tab >> nth=1', { start: { x: 640, y: 460 }, glowSel: '.chronicles-tabs', hold: 1.0, away: { x: 640, y: 460 } });
  },
  async 'chronicles-record'(page) {
    await navClick(page, 1); await settle(page);
    await page.click('.home-tile--upper'); await settle(page, 15000);
    await page.click('.chronicles-tab >> nth=1'); await settle(page, 3000);
    await page.screenshot({ path: `${MEDIA}/explore/chronicles-interregnum.jpg`, type: 'jpeg', quality: 70 });
    const item = '.chronicles-item >> nth=1';
    await pressClip(new Recorder(page, 'chronicles-record', { x: 160, y: 90, width: 960, height: 540 }), item, { start: { x: 640, y: 600 }, hold: 1.1, glowSel: '.chronicles-timeline' });
  },
  async 'chronicles-back'(page) {
    await navClick(page, 1); await settle(page);
    await page.click('.home-tile--upper'); await settle(page, 15000);
    await pressClip(new Recorder(page, 'chronicles-back', { x: 40, y: 150, width: 960, height: 540 }), ".chronicles-footer-button[aria-label='Back']", { start: { x: 600, y: 470 }, posterBefore: true });
  },
  async 'setup-field'(page) {
    await toSetup(page);
    const r = new Recorder(page, 'setup-field', await around(page, '.setup-battlefield-grid', 960));
    await pressClip(r, '.setup-battlefield >> nth=1', { start: { x: r.clip.x + 760, y: r.clip.y + 470 }, glowSel: '.setup-battlefield-grid', hold: 0.9, away: { x: r.clip.x + 760, y: r.clip.y + 470 } });
  },
  async 'setup-clock'(page) {
    await toSetup(page);
    const r = new Recorder(page, 'setup-clock', await around(page, '.setup-clock-options', 800));
    await pressClip(r, '.setup-clock-options label >> nth=2', { start: { x: r.clip.x + 640, y: r.clip.y + 400 }, glowSel: '.setup-clock-options', away: { x: r.clip.x + 640, y: r.clip.y + 400 } });
  },
  async 'setup-computer'(page) {
    await toSetup(page);
    const r = new Recorder(page, 'setup-computer', await around(page, '.setup-strength-options', 800));
    await pressClip(r, '.setup-strength-options label >> nth=2', { start: { x: r.clip.x + 640, y: r.clip.y + 400 }, glowSel: '.setup-strength-options', away: { x: r.clip.x + 640, y: r.clip.y + 400 } });
  },
  async 'setup-rival'(page) {
    await toSetup(page);
    const r = new Recorder(page, 'setup-rival', await around(page, '.setup-rival-group', 800));
    await pressClip(r, '.setup-rival-group label >> nth=1', { start: { x: r.clip.x + 640, y: r.clip.y + 400 }, glowSel: '.setup-rival-group .setup-side-options', away: { x: r.clip.x + 640, y: r.clip.y + 400 } });
  },
  async 'setup-armies'(page) {
    await toSetup(page, 'resume');
    const r = new Recorder(page, 'setup-armies', await around(page, '.setup-army-group', 960));
    await pressClip(r, '.setup-army-group label:not(.is-taken) >> nth=1', { start: { x: r.clip.x + 760, y: r.clip.y + 470 }, glowSel: '.setup-army-group', away: { x: r.clip.x + 760, y: r.clip.y + 470 } });
  },
  async 'setup-start'(page) {
    await toSetup(page);
    await page.click('.setup-battlefield >> nth=0'); await settle(page, 2000);
    const r = new Recorder(page, 'setup-start', await around(page, '.setup-start', 960, { x: 0.5, y: 0.3 }));
    await pressClip(r, '.setup-start', { start: { x: r.clip.x + 300, y: r.clip.y + 200 }, hold: 1.0 });
  },
  async 'match-view'(page) {
    if (!(await inMatch(page))) await toMatch(page);
    const r = new Recorder(page, 'match-view', { x: 0, y: 0, width: 1280, height: 720 });
    Object.assign(r.ghost, { x: 760, y: 420 });
    await r.begin();
    r.glow('.hud-view-hints', 0); await r.hold(0.3); await r.fadeGlow(0.8, 0.3);
    await r.move(520, 420, 0.5);
    await page.mouse.down(); r.ghost.press = 1;
    await r.move(860, 400, 1.3, { real: 'path' });
    await r.move(520, 420, 1.3, { real: 'path' });
    await page.mouse.up(); r.ghost.press = 0;
    r.poster();
    await r.fadeGlow(0, 0.3); await r.move(760, 420, 0.4, { real: false }); await r.hold(0.2);
    await r.end();
  },
  async 'match-move'(page) {
    // A Local Duel, so both sides are ours: 1. e4 d5 first (not recorded), then the pawn takes on d5 and the duel opens.
    await toMatch(page, 'resume');
    // The board's own press path (what a click on a square performs, boardInput.ts), so the hover raycast of a slow
    // software renderer cannot miss.
    const tap = (sq) => page.evaluate((sq) => window.__crownfallMatchEngine.activateKeyboardSquare(sq), sq);
    const ledger = () => page.evaluate(() => document.querySelector('.match-ledger')?.textContent ?? '');
    const ready = () => page.evaluate(() => { const e = window.__crownfallMatchEngine; return !!e && e.interactive !== false && !e.promotionGroup; });
    const until = async (test, ms, what) => { for (let t = 0; t < ms; t += 1000) { if (await test()) return; await settle(page, 1000); } throw new Error(`timed out: ${what}`); };
    const pick = async (sq) => { await until(async () => { if (!(await ready())) return false; await tap(sq); await settle(page, 400); return (await page.evaluate(() => window.__crownfallMatchEngine.selectedSquare)) === sq; }, 120000, `pick ${sq}`); };
    const move = async (from, to, mark) => { await pick(from); await tap(to); await until(async () => (await ledger()).includes(mark), 60000, `move ${mark}`); };
    await move('e2', 'e4', 'e4');
    await settle(page, 4000);
    await move('d7', 'd5', 'd5');
    // White's turn again: wait for the board to take input and the camera to come round.
    await until(ready, 120000, 'white to move'); await settle(page, 9000);
    await page.screenshot({ path: `${MEDIA}/explore/match-move-before.jpg`, type: 'jpeg', quality: 70 });
    console.log(stamp(), 'moves', await page.evaluate(() => document.querySelector('.match-ledger')?.textContent?.slice(0, 80)));
    const [ax, ay] = await squareAt(page, 'e4'), [bx, by] = await squareAt(page, 'd5');
    const r = new Recorder(page, 'match-move', { x: Math.max(0, Math.min(320, Math.round((ax + bx) / 2 - 480))), y: Math.max(0, Math.min(180, Math.round((ay + by) / 2 - 300))), width: 960, height: 540 });
    Object.assign(r.ghost, { x: ax + 160, y: ay + 70 });
    await r.begin();
    await r.hold(0.25);
    await r.move(ax, ay, 0.7);
    await r.press(() => tap('e4'));
    console.log(stamp(), 'picked', await page.evaluate(() => window.__crownfallMatchEngine.selectedSquare));
    await r.hold(0.2);
    await r.move(bx, by, 0.7);
    await r.press(() => tap('d5'));
    r.ghost.on = false;
    await r.hold(0.4); r.poster();
    await r.hold(1.4);
    await r.end();
  },
  async 'match-flip'(page) {
    if (!(await inMatch(page))) await toMatch(page);
    const r = new Recorder(page, 'match-flip', { x: 0, y: 0, width: 1280, height: 720 });
    r.ghost.on = false; r.ghost.keyX = 608; r.ghost.keyY = 560;
    await r.begin();
    r.glow(".hud-tile[aria-keyshortcuts='F']", 0); await r.hold(0.3); await r.fadeGlow(0.9, 0.3);
    await r.key('F', () => page.keyboard.press('f'));
    r.poster(); await r.hold(1.1);
    await r.key('F', () => page.keyboard.press('f'));
    await r.hold(1.1); r.hideKey(); await r.fadeGlow(0, 0.3);
    await r.end();
  },
  async 'match-pause'(page) {
    if (!(await inMatch(page))) await toMatch(page);
    const r = new Recorder(page, 'match-pause', { x: 0, y: 0, width: 1280, height: 720 });
    r.ghost.on = false; r.ghost.keyX = 608; r.ghost.keyY = 600;
    await r.begin();
    r.glow('.hud-tile--pause', 0); await r.hold(0.3); await r.fadeGlow(0.9, 0.3);
    await r.key('Esc', () => page.keyboard.press('Escape'));
    r.glow('.hud-tile--pause', 0); r.poster(); await r.hold(1.6); r.hideKey(); await r.hold(0.6);
    await r.end();
  },
  async 'match-replays'(page) {
    if (!(await inMatch(page))) await toMatch(page);
    if (!(await page.locator('.match-pause').count())) { await page.keyboard.press('Escape'); await settle(page, 2500); }
    const sel = "[data-pause-entry='resume']";
    const r = new Recorder(page, 'match-replays', await around(page, sel, 960));
    await pressClip(r, sel, { start: { x: r.clip.x + 700, y: r.clip.y + 460 }, hold: 1.0 });
  },
};

const { browser, page, log } = await launch();
try {
  await boot(page);
  for (const name of process.argv.slice(2)) {
    try { await CLIPS[name](page); }
    catch (e) { console.log(stamp(), name, 'FAILED', String(e).slice(0, 300)); await page.screenshot({ path: `${MEDIA}/explore/fail-${name}.jpg`, type: 'jpeg', quality: 70 }); await page.evaluate(() => window.__rec?.end()).catch(() => {}); }
    // Back to a known screen for the next clip.
    if (!(await inMatch(page))) for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await settle(page, 900); }
    else if (await page.locator('.match-pause').count()) { await page.keyboard.press('Escape'); await settle(page, 1500); }
  }
} catch (e) { console.log('FAILED', String(e).slice(0, 300)); }
for (const l of log.slice(0, 10)) console.log(l);
await browser.close();
