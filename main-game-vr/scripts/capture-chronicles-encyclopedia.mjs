import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ARCHIVE_PREVIEW_FRAMING } from '../src/chronicles/archive-controller.ts';

// Chronicles encyclopedia, Quest evidence from the one running IWSDK runtime of this checkout.
// Run from main-game-vr after `npx @iwsdk/cli dev up --headless --allow-browser-automation`:
//   npx tsx scripts/capture-chronicles-encyclopedia.mjs
// The browser preview is driven by real canvas clicks; with CROWNFALL_PHASES including `xr`, an
// emulated XR session (IWER) by hand rays and pinches with both controllers disconnected. Each
// step is checked against the app's state and the panel's own element text, never a screenshot
// alone. Emulation only: nothing here is evidence of physical headset comfort or GPU time.
const workspace = process.env.CROWNFALL_IWSDK_WORKSPACE || process.cwd();
const directory = resolve(process.env.CROWNFALL_OUT || 'artifacts/chronicles/encyclopedia');
const phases = new Set((process.env.CROWNFALL_PHASES || 'preview,xr').split(','));
await mkdir(directory, { recursive: true });
const evidence = { startedAt: new Date().toISOString(), physicalHeadset: false, runtime: 'IWSDK managed browser with IWER Meta Quest 3 emulation, SwiftShader', interactions: [], checks: [], captures: [] };

const BASE_PITCH = Math.atan2(-0.12, 1.5);
const MENU_VIEW = { fov: 42, pitch: BASE_PITCH, turn: 0 };
const ARCHIVE_VIEW = { fov: ARCHIVE_PREVIEW_FRAMING.fov, pitch: BASE_PITCH + ARCHIVE_PREVIEW_FRAMING.tilt, turn: ARCHIVE_PREVIEW_FRAMING.turn };

function cli(domain, action, input, extra = [], env) {
  const args = ['--no-install', '@iwsdk/cli', domain, action, ...(input === undefined ? [] : ['--input-json', JSON.stringify(input)]), ...extra];
  for (let attempt = 0; attempt < 3; attempt++) {
    const result = spawnSync('npx', args, { cwd: workspace, encoding: 'utf8', timeout: 300000, maxBuffer: 32 * 1024 * 1024, env: { ...process.env, ...env } });
    let response; try { response = JSON.parse(result.stdout || result.stderr); } catch { throw Error(`${domain} ${action}: ${(result.stderr || result.stdout || '').slice(0, 600)}`); }
    if (response.ok) return response.data.result ?? response.data;
    if (/browser_relaunched|not_executed|bridge|reconnect/u.test(JSON.stringify(response.error)) && attempt < 2) continue;
    throw Error(`${domain} ${action}: ${JSON.stringify(response.error).slice(0, 800)}`);
  }
}
let entityIndex;
const stateEntity = () => entityIndex ??= cli('ecs', 'find', { withComponents: ['CrownfallQuestState'] }).entities[0].entityIndex;
const components = () => Object.fromEntries(cli('ecs', 'query', { entityIndex: stateEntity() }).components.map((item) => [item.componentId, item.values]));
const both = () => { const c = components(); return { quest: c.CrownfallQuestState, archive: c.ChroniclesArchiveState }; };
const state = () => both().quest;
const settle = () => { for (let attempt = 0; attempt < 30; attempt++) { try { entityIndex = undefined; const s = state(); if (s.selectedControl) return s; } catch { /* reloading */ } } throw Error('The runtime did not come back'); };
const targets = () => cli('xr', 'list-targets').targets;
const poll = (read, until, tries = 12) => { let value; for (let i = 0; i < tries; i++) { value = read(); if (until(value)) return value; } return value; };
const check = (name, passed, detail = {}) => { evidence.checks.push({ name, passed, ...detail }); console.log(`${passed ? 'PASS' : 'FAIL'} ${name}`); };
const xrActive = () => cli('xr', 'status').sessionActive;
// The text an element of the menu panel shows now.
const textOf = (id) => {
  const element = cli('ui', 'inspect', { entityIndex: stateEntity(), selector: `#${id}` }).elements?.[0];
  return String(element?.text ?? element?.properties?.text ?? element?.textContent ?? '');
};
const shown = (id) => { const element = cli('ui', 'inspect', { entityIndex: stateEntity(), selector: `#${id}` }).elements?.[0]; return !!element && element.visible !== false && element.properties?.display !== 'none'; };

function project(point, view, width, height) {
  const dx = point.x, dy = point.y - 1.6, dz = point.z;
  const cy = Math.cos(-view.turn), sy = Math.sin(-view.turn);
  const x1 = cy * dx + sy * dz, z1 = -sy * dx + cy * dz;
  const cp = Math.cos(-view.pitch), sp = Math.sin(-view.pitch);
  const y2 = cp * dy - sp * z1, z2 = sp * dy + cp * z1;
  const t = Math.tan(view.fov * Math.PI / 360);
  return { x: Math.round(((x1 / -z2) / (t * width / height) + 1) / 2 * width), y: Math.round((1 - (y2 / -z2) / t) / 2 * height) };
}
function canvas() {
  for (let attempt = 0; attempt < 10; attempt++) {
    const bounds = cli('browser', 'snapshot', {}).elements.find((element) => element.role === 'canvas').bounds;
    if (bounds.width <= 800) return bounds;
  }
  throw Error('The runtime canvas did not return to the managed window size');
}
function click(id, expected, view = MENU_VIEW) {
  const target = targets().find((item) => item.name === id);
  assert.ok(target, `Visible target exists: ${id}`);
  const { width, height } = canvas();
  const point = project(target.position, view, width, height);
  // A slow software frame can miss a click; try it again before calling it failed.
  let ok = false;
  for (let attempt = 0; attempt < 3 && !ok; attempt++) {
    cli('browser', 'interact', { steps: [{ action: 'click', point }] });
    ok = !!poll(() => expected(), Boolean, 8);
  }
  evidence.interactions.push({ input: 'canvas click', id, point, passed: !!ok });
  assert.ok(ok, `Click on ${id} reached its state`);
}
const step = (env, timeout = 100000) => cli('browser', 'run', undefined, ['scripts/chronicles-runtime-step.mjs', '--timeout', String(timeout)], env);
async function capture(slug, title) {
  const path = resolve(directory, `quest-${String(evidence.captures.length + 1).padStart(2, '0')}-${slug}.png`);
  step(xrActive() ? { CROWNFALL_STEP: 'shot', CROWNFALL_FRAME: path } : { CROWNFALL_STEP: 'frame', CROWNFALL_FRAME: path, CROWNFALL_SETTLE: '3000' });
  evidence.captures.push({ file: path.split('/').pop(), title, xrSessionActive: xrActive() });
  console.log(`CAPTURE ${title}`);
}
const save = () => writeFile(resolve(directory, 'quest-verification.json'), JSON.stringify(evidence, null, 2) + '\n');
// A panel-wide wait: the archive is presented (doorway reachable) or dismissed (reader at the menu pose).
const archivePresented = () => poll(() => both().archive, (a) => a && a.presented && a.fade === 0, 40)?.presented;
const archiveAway = () => poll(() => both().archive, (a) => !a || (!a.presented && (a.fade ?? 0) === 0), 40);

try {
  if (xrActive()) { try { cli('xr', 'exit', {}); } catch { /* fine */ } poll(xrActive, (active) => !active, 10); }
  step({ CROWNFALL_STEP: 'preferences', CROWNFALL_PREFERENCES: JSON.stringify({ posture: 'seated', quality: 'medium' }) });
  settle();
  step({ CROWNFALL_STEP: 'entry-card', CROWNFALL_CARD: 'hidden' });
  const s = state();
  if (s.screen === 'onboarding') click('Btn_SkipVisit', () => state().screen === 'home');
  if (state().screen !== 'home') click('Nav_Home', () => state().screen === 'home');

  if (phases.has('preview')) {
    await capture('home', 'Home (browser preview), before entering Chronicles');
    click('Home_chronicles', () => state().screen === 'chronicles');
    check('the archive is presented after Chronicles opens', !!archivePresented());
    click('Chronicles_Encyclopedia', () => state().selectedControl === 'Chronicles_Encyclopedia', ARCHIVE_VIEW);
    archiveAway();
    const portalTitle = poll(() => textOf('Enc_Title'), (value) => value.length > 0);
    check('the doorway opens the reader on a shelf portal', !!portalTitle, { title: portalTitle });
    await capture('portal', 'Encyclopedia: a shelf portal at the menu pose (browser preview)');
    const categorySlot = textOf('Enc_Slot_0_Title');
    click('Enc_Slot_0', () => textOf('Enc_Title') === categorySlot);
    check('a category opens from the index', textOf('Enc_Title') === categorySlot, { category: categorySlot });
    const articleSlot = textOf('Enc_Slot_0_Title');
    click('Enc_Slot_0', () => textOf('Enc_Title') === articleSlot);
    const loaded = poll(() => textOf('Enc_Text'), (value) => value.length > 40 && !/^Opening/u.test(value), 20);
    check('an article opens and its first page loads', loaded.length > 40, { article: articleSlot, chars: loaded.length });
    check('article text is printable ASCII for the panel atlas', /^[\x20-\x7e\n]*$/u.test(loaded));
    await capture('article', `Encyclopedia: ${articleSlot}, first page`);
    const firstPage = textOf('Enc_Page');
    click('Enc_NextPage', () => textOf('Enc_Page') !== firstPage);
    check('Next page turns the page', /^2 of \d+$/u.test(textOf('Enc_Page')), { page: textOf('Enc_Page') });
    click('Enc_PrevPage', () => textOf('Enc_Page') === firstPage);
    check('Previous page turns back', textOf('Enc_Page') === firstPage);
    click('Enc_Mode_related', () => state().selectedControl === 'Enc_Mode_related');
    const target = textOf('Enc_Slot_0_Title');
    click('Enc_Slot_0', () => textOf('Enc_Title') === target);
    check('related reading opens another article', textOf('Enc_Title') === target, { from: articleSlot, to: target });
    click('Btn_Back', () => textOf('Enc_Title') === articleSlot);
    check('Back returns to the previous article', textOf('Enc_Title') === articleSlot);
    click('Enc_Bookmark', () => /Bookmarked/u.test(textOf('Enc_Bookmark_Label')));
    check('Bookmark marks the article', /Bookmarked/u.test(textOf('Enc_Bookmark_Label')));
    click('Enc_Mode_search', () => /^Search/u.test(textOf('Enc_Query')));
    for (const key of ['v', 'a', 'n', 'e']) click(`Enc_Key_${key}`, () => state().selectedControl === `Enc_Key_${key}`);
    check('the keypad types the query', /vane_$/u.test(textOf('Enc_Query')), { query: textOf('Enc_Query') });
    await capture('search', 'Encyclopedia: search by keypad');
    click('Enc_Key_results', () => textOf('Enc_Slot_0_Title').length > 0);
    check('Go lists the results, Vane first', textOf('Enc_Slot_0_Title') === 'Vane', { first: textOf('Enc_Slot_0_Title') });
    click('Enc_Close', () => state().selectedControl === 'Enc_Close');
    check('Return to the Atlas closes the reader and presents the archive again', !!archivePresented() && state().screen === 'chronicles');
  }

  if (phases.has('xr')) {
    // Enter as a visitor does: the page's own Enter VR button, then hands only.
    step({ CROWNFALL_STEP: 'entry-card', CROWNFALL_CARD: 'shown' });
    poll(state, (q) => q.modelReady, 30);
    spawnSync('sleep', ['8']);
    const entry = cli('browser', 'snapshot', {}).elements.find((element) => element.role === 'button' && element.name === 'Enter VR' && element.visible !== false && !element.disabled);
    assert.ok(entry, 'The browser Enter VR button is ready');
    cli('browser', 'interact', { steps: [{ action: 'click', ref: entry.ref }] });
    assert.ok(poll(xrActive, Boolean, 20), 'An emulated XR session started');
    cli('xr', 'set-input-mode', { mode: 'hand' });
    for (const device of ['controller-left', 'controller-right']) cli('xr', 'set-connected', { device, connected: false });
    for (const device of ['hand-left', 'hand-right']) cli('xr', 'set-connected', { device, connected: true });
    cli('xr', 'set-device-state', { state: { stereoEnabled: false, fov: 90 } });
    poll(state, (q) => q.entered, 20);
    if (state().paused) { /* resume below through the panel */ }
    const euler = (yaw, pitch = 0) => ({ yaw, pitch, roll: 0 });
    const pinch = (id, expected) => {
      for (const hold of [0.01, 0.15, 0.3, 0.15, 0.01]) {
        cli('xr', 'set-transform', { device: 'headset', position: { x: 0, y: 1.6, z: 0 }, orientation: euler(0, 80) });
        cli('xr', 'set-transform', { device: 'hand-right', anchor: 'target-ray', position: { x: 0.25, y: 1.3, z: -0.35 } });
        const target = targets().find((item) => item.name === id);
        assert.ok(target, `Visible hand target exists: ${id}`);
        cli('xr', 'look-at', { device: 'hand-right', target: target.position });
        // Pinch only once the ray hovers the element, as the Chronicles capture does.
        const hovered = poll(() => cli('ui', 'inspect', { entityIndex: stateEntity(), selector: `#${id}` }).elements?.[0]?.state?.hovered, Boolean, 4);
        if (!hovered) continue;
        cli('xr', 'select', { device: 'hand-right', duration: hold });
        if (poll(() => expected(), Boolean, 8)) { evidence.interactions.push({ input: 'hand ray pinch', id, hold, passed: true }); return; }
      }
      evidence.interactions.push({ input: 'hand ray pinch', id, passed: false });
      throw Error(`Hand pinch did not reach its state: ${id}`);
    };
    // A film plays on entry; Back skips it, as a visitor's pinch would.
    const filmShown = () => targets().some((item) => item.name === 'View_Film');
    for (let guard = 0; guard < 3 && filmShown(); guard++) pinch('Btn_Back', () => !filmShown());
    if (state().paused) pinch('Btn_Resume', () => !state().paused);
    if (state().screen !== 'home' && state().screen !== 'chronicles') pinch('Nav_Home', () => state().screen === 'home');
    if (state().screen !== 'chronicles') pinch('Home_chronicles', () => state().screen === 'chronicles');
    archivePresented();
    pinch('Chronicles_Encyclopedia', () => state().selectedControl === 'Chronicles_Encyclopedia');
    archiveAway();
    const title = poll(() => textOf('Enc_Title'), (value) => value.length > 0);
    check('XR: a hand pinch opens the reader', !!title, { title });
    const first = textOf('Enc_Slot_0_Title');
    pinch('Enc_Slot_0', () => textOf('Enc_Title') === first);
    const article = textOf('Enc_Slot_0_Title');
    pinch('Enc_Slot_0', () => textOf('Enc_Title') === article);
    poll(() => textOf('Enc_Text'), (value) => value.length > 40 && !/^Opening/u.test(value), 20);
    const page = textOf('Enc_Page');
    pinch('Enc_NextPage', () => textOf('Enc_Page') !== page);
    check('XR: a hand pinch turns the page', textOf('Enc_Page') !== page, { page: textOf('Enc_Page') });
    cli('xr', 'set-transform', { device: 'headset', position: { x: 0, y: 1.6, z: 0 }, orientation: euler(0, 0) });
    await capture('xr-article', `XR (emulated): ${article}, second page`);
    pinch('Btn_Back', () => textOf('Enc_Title') !== article);
    check('XR: Back walks the reader history', textOf('Enc_Title') === first);
  }
} catch (error) {
  check(`run completed (${String(error.message ?? error).slice(0, 160)})`, false);
} finally {
  evidence.finishedAt = new Date().toISOString();
  evidence.passed = evidence.checks.every((item) => item.passed);
  await save();
  console.log(`${evidence.checks.filter((item) => item.passed).length}/${evidence.checks.length} checks passed`);
  process.exitCode = evidence.passed ? 0 : 1;
}
