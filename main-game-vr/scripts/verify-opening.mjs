// The story films on Quest (the opening, and the prologue from the Prologue entry in Chapters),
// driven in the IWER Quest 3 emulator with hand rays and pinches only (both controllers
// disconnected). Start the managed runtime first:
//   npx @iwsdk/cli dev up --headless --timeout 45000
//   node scripts/verify-opening.mjs
// It needs a fresh page visit before each entry, so it reloads the managed page between them. It
// records crownfall.opening.seen by playing the startup opening, so run it on a development profile.
// It starts from the opening never seen and Ambient Motion off; to run it again, reset the profile with
// scripts/reset-opening-profile.mjs (start the runtime with --allow-browser-automation for that).
// Emulation only: it proves state, routing and input wiring, not headset sound, comfort or frame time.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { enterQuestXR } from './enter-quest.mjs';

const directory = 'artifacts/opening'; await mkdir(directory, { recursive: true });
const evidence = { passed: false, profile: { runtime: 'IWER Meta Quest 3 (software emulation)', inputs: 'hand ray + pinch only; controllers disconnected', physicalHeadset: false }, checks: [], limitations: ['Emulation only: Quest Browser sound policy, comfort, decoding and frame time are unmeasured.'] };
function cli(domain, action, input, extra = []) {
  const args = ['--no-install', '@iwsdk/cli', domain, action, ...(input === undefined ? [] : ['--input-json', JSON.stringify(input)]), ...extra];
  const result = spawnSync('npx', args, { encoding: 'utf8', timeout: 90000 });
  let response; try { response = JSON.parse(result.stdout || result.stderr); } catch { throw Error(result.stderr || result.stdout); }
  if (!response.ok) throw Object.assign(Error(JSON.stringify(response.error)), { sdkError: response.error });
  return response.data.result;
}
let entityIndex;
const entity = () => (entityIndex ??= cli('ecs', 'find', { withComponents: ['CrownfallQuestState'] }).entities[0].entityIndex);
const state = () => cli('ecs', 'query', { entityIndex: entity() }).components.find(component => component.componentId === 'CrownfallQuestState').values;
const inspect = (id) => cli('ui', 'inspect', { entityIndex: entity(), selector: `#${id}` }).elements[0];
const displayed = (id) => !!inspect(id)?.state.displayed;
const record = (check, detail) => { evidence.checks.push(detail ? { check, detail } : { check }); console.log(`PASS ${check}`); };
function until(expected, polls = 8) { let s; for (let poll = 0; poll < polls; poll++) { s = state(); if (expected(s)) return s; } return s; }
function pinch(id, expected, device = 'hand-right') {
  for (let attempt = 0; attempt < 2; attempt++) {
    const target = cli('xr', 'list-targets').targets.find(target => target.name === id);
    assert.ok(target, `Visible hand target exists: ${id}`);
    cli('xr', 'look-at', { device, target: target.position });
    const before = inspect(id); assert.ok(before.state.visible && before.state.displayed && !before.state.disabled, id);
    assert.ok(before.state.hovered, `The hand ray reaches ${id}`);
    cli('xr', 'select', { device, duration: .01 });
    const after = until(expected, 4);
    if (expected(after)) return after;
  }
  throw Error(`Hand pinch did not produce the expected state for ${id}`);
}
function hands() {
  cli('xr', 'set-input-mode', { mode: 'hand' });
  for (const device of ['controller-left', 'controller-right']) cli('xr', 'set-connected', { device, connected: false });
  cli('xr', 'set-transform', { device: 'headset', position: { x: 0, y: 1.6, z: 0 }, orientation: { x: 0, y: 0, z: 0, w: 1 } });
  for (const [device, x] of [['hand-left', -.25], ['hand-right', .25]]) cli('xr', 'set-transform', { device, anchor: 'target-ray', position: { x, y: 1.3, z: -.35 } });
}
/** A new page visit: the next immersive entry is the first of that visit. */
function freshVisit() {
  cli('browser', 'reload', {}); entityIndex = undefined;
  for (let attempt = 0; attempt < 20; attempt++) { try { if (state()) return; } catch { /* Still loading. */ } }
  throw Error('Crownfall did not come back after the reload');
}
function enter() {
  enterQuestXR(cli);
  let status; for (let attempt = 0; attempt < 10 && !status?.sessionActive; attempt++) status = cli('xr', 'status');
  assert.equal(status.sessionActive, true);
  hands();
  return until(s => s.entered);
}
function exit() {
  const target = cli('xr', 'list-targets').targets.find(t => t.name === 'Btn_Exit');
  assert.ok(target, 'Visible Exit hand target exists');
  cli('xr', 'look-at', { device: 'hand-right', target: target.position });
  try { cli('xr', 'select', { device: 'hand-right', duration: .01 }); }
  catch (error) { if (error.sdkError?.message !== 'The XR session ended.') throw error; }
  const s = until(s => !s.entered);
  assert.equal(cli('xr', 'status').sessionActive, false); assert.equal(s.entered, false);
  return s;
}
const resumeIfPaused = () => { if (state().paused) pinch('Btn_Resume', s => !s.paused); };

try {
  // 1. A profile with reduced motion (Ambient Motion off) starts with no opening; switching it on uses the menu.
  if (cli('xr', 'status').sessionActive) exit();
  freshVisit();
  const preferences = state();
  let s = enter();
  if (!preferences.motion) {
    assert.equal(s.openingFilm, 'closed');
    record('With Ambient Motion off (reduced motion), the first immersive entry plays no opening');
  }
  resumeIfPaused();
  s = state();
  if (s.screen === 'onboarding' || s.screen === 'visit') s = pinch(s.screen === 'visit' ? 'Btn_Back' : 'Btn_SkipVisit', s => s.screen === 'home' || s.screen === 'onboarding');
  if (state().screen === 'onboarding') pinch('Btn_SkipVisit', s => s.screen === 'home');
  if (state().screen !== 'settings') pinch('Nav_Settings', s => s.screen === 'settings');
  if (!state().motion) { pinch('Settings_general', s => s.category === 'general'); pinch('Setting_1', s => s.motion); pinch('Btn_Back', s => !s.category); }

  // 2. Credits: the end credits play on the press; Back returns to the page, whose second row replays the opening.
  s = pinch('Settings_credits', s => s.category === 'credits' && s.creditsFilm !== 'closed');
  pinch('Btn_Back', s => s.category === 'credits' && s.creditsFilm === 'closed');
  assert.equal(inspect('Setting_Label_1').text, 'Play the opening');
  assert.equal(displayed('Setting_Increase_1'), false, 'the replay row is an action, not a cycle');
  s = pinch('Setting_1', s => s.openingFilm !== 'closed');
  assert.deepEqual([s.openingCut, s.openingOrigin, s.creditsFilm], ['full', 'credits', 'closed']);
  assert.notEqual(s.openingFilm, 'waiting', 'the row pinch starts it: no Begin prompt');
  s = until(s => s.openingFilm === 'playing' || s.openingNotice !== '' || s.openingFilm === 'closed', 20);
  evidence.replay = { phase: s.openingFilm, notice: s.openingNotice, screen: s.openingScreen, muted: s.openingMuted, time: s.openingTime };
  assert.equal(s.openingFilm, 'playing', `the replay plays (notice: ${s.openingNotice || 'none'})`);
  assert.equal(s.openingScreen, true); assert.equal(displayed('Opening_Waiting'), false); assert.equal(displayed('Btn_Exit'), true);
  const t0 = s.openingTime; s = until(s => s.openingTime > t0 + .2, 20);
  assert.ok(s.openingTime > t0, `the video advances (${t0} -> ${s.openingTime} s)`);
  record('Play the opening (Credits row 2) starts the whole film from its own pinch, on the film screen, and it advances', evidence.replay);
  s = pinch('Btn_Back', s => s.openingFilm === 'closed');
  assert.deepEqual([s.screen, s.category, s.openingScreen, s.openingSeen], ['settings', 'credits', false, false]);
  record('Back skips the replay back to the Credits page; a replay does not count as a first start');

  // 2b. Chapters: the Prologue entry plays the prologue from its own pinch; Back returns to Chapters, index kept.
  // Until its encode is in public/video, the same pinch must fail honestly and land on Chapters.
  const prologueFile = existsSync('public/video/crownfall-prologue.mp4');
  pinch('Btn_Back', s => !s.category);
  pinch('Nav_Play', s => s.screen === 'play'); pinch('Play_chapters', s => s.screen === 'chapters');
  assert.equal(inspect('Chapter_prologue_Title').text, 'PROLOGUE');
  s = pinch('Chapter_prologue', s => s.openingFilm !== 'closed' || s.openingNotice === 'failed');
  assert.equal(s.modal, '', 'no preview dialog'); assert.equal(s.chapterIndex, 0);
  if (s.openingFilm !== 'closed') {
    assert.deepEqual([s.openingCut, s.openingOrigin], ['prologue', 'chapters']);
    assert.notEqual(s.openingFilm, 'waiting', 'the tile pinch starts it: no Begin prompt');
    assert.equal(inspect('Film_Title').text, 'CROWNFALL: AETHELGARD - PROLOGUE');
  }
  s = until(s => s.openingFilm === 'playing' || s.openingFilm === 'closed', 20);
  evidence.prologue = { file: prologueFile, phase: s.openingFilm, notice: s.openingNotice, screen: s.openingScreen, muted: s.openingMuted, chapterIndex: s.chapterIndex };
  if (prologueFile) {
    assert.equal(s.openingFilm, 'playing', `the prologue plays (notice: ${s.openingNotice || 'none'})`);
    assert.equal(s.openingScreen, true); assert.equal(displayed('Opening_Waiting'), false);
    const p0 = s.openingTime; s = until(s => s.openingTime > p0 + .2, 20);
    assert.ok(s.openingTime > p0, `the prologue advances (${p0} -> ${s.openingTime} s)`);
    s = pinch('Btn_Back', s => s.openingFilm === 'closed');
    assert.deepEqual([s.screen, s.chapterIndex, s.openingScreen, s.openingSeen], ['chapters', 0, false, false]);
    record('The Prologue entry plays the prologue from its own pinch; Back returns to Chapters with the entry kept; nothing is recorded', evidence.prologue);
  } else {
    assert.deepEqual([s.openingFilm, s.openingNotice, s.screen, s.chapterIndex, s.openingScreen, s.openingSeen], ['closed', 'failed', 'chapters', 0, false, false]);
    evidence.limitations.push('The prologue encode was not in public/video, so only its honest failure path (back to Chapters) was driven.');
    record('Without its encode, the Prologue entry opens the prologue from its pinch and fails honestly back to Chapters; nothing is recorded', evidence.prologue);
  }
  pinch('Btn_Back', s => s.screen === 'play');

  // 3. A new page visit, first entry with motion on: the whole opening waits for Begin.
  exit(); freshVisit();
  s = enter();
  if (s.paused) { s = pinch('Btn_Resume', s => !s.paused); }
  s = until(s => s.openingFilm === 'waiting');
  assert.deepEqual([s.openingFilm, s.openingCut, s.openingOrigin, s.openingScreen], ['waiting', 'full', 'startup', false]);
  assert.equal(displayed('Opening_Waiting'), true); assert.equal(inspect('Opening_Prompt').text, 'Pinch Begin to start');
  assert.equal(displayed('Nav_Home'), false, 'the menu is inert beneath the opening');
  assert.equal(displayed('Btn_Exit'), true); assert.equal(displayed('Btn_Pause'), true);
  cli('browser', 'screenshot', undefined, ['--output-file', `${directory}/startup-waiting.png`]);
  record('The first start opens the whole opening, holding behind Pinch Begin to start with Begin and Skip; the menu is hidden, Pause and Exit VR stay');
  s = pinch('Btn_OpeningBegin', s => s.openingFilm !== 'waiting');
  s = until(s => s.openingFilm === 'playing' || s.openingFilm === 'closed', 20);
  evidence.startup = { phase: s.openingFilm, notice: s.openingNotice, screen: s.openingScreen, muted: s.openingMuted };
  assert.equal(s.openingFilm, 'playing'); assert.equal(s.openingScreen, true); assert.equal(displayed('Opening_Waiting'), false);
  record('Begin starts the opening from its pinch', evidence.startup);
  s = pinch('Btn_Pause', s => s.paused && !s.openingScreen);
  assert.equal(s.openingFilm, 'playing'); assert.equal(displayed('Btn_Resume'), true);
  const held = state().openingTime, still = until(() => false, 3).openingTime;
  assert.ok(Math.abs(still - held) < .05, `the film holds while paused (${held} -> ${still} s)`);
  s = pinch('Btn_Resume', s => !s.paused && s.openingScreen);
  record('Pause hides the screen and holds the film behind Resume; Resume brings it back');
  const pose = state(); pinch('Btn_Recenter', s => s.openingFilm === 'playing' && s.openingScreen);
  assert.equal(pose.screen, state().screen);
  s = pinch('Btn_Back', s => s.openingFilm === 'closed');
  assert.equal(s.openingSeen, true); assert.equal(s.screen, pose.screen); assert.equal(s.openingScreen, false);
  record('Recenter keeps it playing; Back skips it to the menu as it was and records the first start', { screen: s.screen });

  // 4. The next visit: only the title sequence, and Skip on the prompt.
  exit(); freshVisit();
  s = enter(); resumeIfPaused();
  s = until(s => s.openingFilm === 'waiting');
  assert.deepEqual([s.openingFilm, s.openingCut, s.openingOrigin], ['waiting', 'short', 'startup']);
  s = pinch('Btn_OpeningSkip', s => s.openingFilm === 'closed');
  assert.equal(s.openingScreen, false);
  record('A later start opens the title sequence; Skip on its prompt closes it');

  // 5. Leaving VR while it waits closes it.
  exit(); freshVisit();
  s = enter(); resumeIfPaused();
  assert.equal(until(s => s.openingFilm === 'waiting').openingCut, 'short');
  s = exit();
  assert.equal(s.openingFilm, 'closed');
  record('Exit VR while the opening waits closes it and returns to the browser');
  evidence.finalState = state(); evidence.passed = true;
} catch (error) { evidence.failure = String(error.stack || error); throw error; }
finally { await writeFile(`${directory}/verification.json`, JSON.stringify(evidence, null, 2) + '\n'); }
