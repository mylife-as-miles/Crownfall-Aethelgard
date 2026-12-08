// Native settings acceptance through actual emulated hands. Browser callbacks
// only prepare/read storage; they return before any CLI hand command runs.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createLegacyDriver, sleep } from './legacy-driver.mjs';

const KEY = 'crownfall.quest.preferences';
export default async ({ frame }) => {
  const mode = process.env.CROWNFALL_SETTINGS_PROBE || 'read';
  return frame.evaluate(([mode, key, raw]) => {
    if (mode === 'browser-status') return { text: document.getElementById('quest-status')?.textContent || '', presenting: document.body.dataset.xr };
    if (mode === 'observe') return globalThis.__crownfallSettingsDiagnostics?.() || { unavailable: true };
    if (mode === 'restore-storage') {
      globalThis.__crownfallSettingsRestore?.();
      delete globalThis.__crownfallSettingsRestore;
    } else if (mode === 'block-storage') {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function (name, value) {
        if (name === key) throw new DOMException('Settings storage unavailable', 'SecurityError');
        return original.call(this, name, value);
      };
      globalThis.__crownfallSettingsRestore = () => { Storage.prototype.setItem = original; };
    } else if (mode === 'restore-prefs') {
      if (raw) localStorage.setItem(key, raw); else localStorage.removeItem(key);
    }
    return { raw: localStorage.getItem(key) };
  }, [mode, KEY, process.env.CROWNFALL_SETTINGS_RAW || '']);
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = process.env.CROWNFALL_SETTINGS_OUT || 'artifacts/settings-functional';
  await mkdir(out, { recursive: true });
  const d = createLegacyDriver();
  const evidence = {
    passed: false, startedAt: new Date().toISOString(), physicalHeadset: false,
    input: 'Active IWER Quest 3 hand rays and pinches; both controllers disconnected',
    softwareAccommodations: { viewport: '640x480', framebufferScale: d.emulatorScale, mono: true, menuPinchHeadPitch: 88 },
    checks: [], interactions: d.interactions, cliRetries: d.cliRetries, captures: [],
  };
  const probe = (mode = 'read', raw = '') => d.browserRun('scripts/verify-settings.mjs', { CROWNFALL_SETTINGS_PROBE: mode, CROWNFALL_SETTINGS_RAW: raw });
  const state = () => d.state();
  const observe = () => probe('observe');
  const press = (id, expected) => d.menuPinch(id, expected);
  const note = (text) => { evidence.checks.push(text); console.log(`PASS ${text}`); };
  const close = () => press('Btn_Back', s => s.screen === 'settings' && !s.category);
  function open(category) {
    if (state().screen !== 'settings') press('Nav_Settings', s => s.screen === 'settings' && !s.category);
    if (state().category) close();
    press(`Settings_${category}`, s => s.category === category);
  }
  function near(value, expected) { assert.ok(Math.abs(value - expected) < .001, `${value} is near ${expected}`); }
  let original;
  let failure;
  try {
    original = probe().raw;
    const inPlace = process.env.CROWNFALL_SETTINGS_RESUME === 'in-place-audio';
    const resumeAudio = inPlace || process.env.CROWNFALL_SETTINGS_RESUME === 'audio';
    if (!inPlace) {
    d.prepareEmulation({ viewport: '640x480', preferences: { quality: 'low', motion: false, showHints: true, textScale: 100, panelDistance: 1.5, panelHeight: 'middle', posture: 'seated', contrast: 'standard', volume: 65, musicVolume: 35, sfxVolume: 70, music: true, soundEffects: true,
      ...(resumeAudio ? { textScale: 125, panelDistance: 1.8, panelHeight: 'lower', posture: 'standing', contrast: 'high' } : {}),
    }, reloadIf: () => true });
    d.discover(); d.enterXR(); d.prepareHands();
    if (state().paused) press('Btn_Resume', s => !s.paused);
    if (state().screen === 'onboarding') press('Btn_SkipVisit', s => s.screen === 'home');
    } else { d.discover(); assert.equal(state().entered, true); assert.equal(state().paused, false); }
    d.assertHandsOnly();
    if (!resumeAudio) {
    open('general');
    press('Setting_1', s => s.motion);
    press('Setting_1', s => !s.motion);
    press('Setting_2', s => !s.showHints);
    assert.equal(d.inspect('Status_Hint').state.displayed, false);
    press('Setting_2', s => s.showHints);
    assert.equal(d.inspect('Status_Hint').state.displayed, true);
    press('Setting_3', s => s.contrast === 'high');
    evidence.contrastInspection = d.inspect('Settings_Description');
    note('Motion, hand hints and contrast change through actual hands; hints visibly hide and return');

    open('video');
    press('Setting_Increase_0', s => s.quality === 'medium');
    press('Setting_Decrease_0', s => s.quality === 'low');
    press('Setting_Increase_1', s => s.textScale === 125);
    press('Setting_Increase_2', s => Math.abs(s.panelDistance - 1.8) < .001);
    press('Setting_Decrease_3', s => s.panelHeight === 'lower');
    press('Setting_4', s => s.posture === 'standing');
    evidence.comfort = d.cli('ecs', 'query', { entityIndex: d.cli('ecs', 'find', { namePattern: '^Crownfall Menu$', limit: 1 }).entities[0].entityIndex, components: ['Transform'] });
    note('Render quality, text size, distance, height and posture respond; decrease reverses increase');
    } else if (!inPlace) {
      const prior = JSON.parse(await readFile(`${out}/cached-gain-first-run.json`, 'utf8'));
      evidence.priorRun = { file: 'cached-gain-first-run.json', passedGroups: prior.checks, scope: 'General/video passed before the cached gain assertion; original result retained unchanged.' };
      open('general');
      press('Setting_3', s => s.contrast === 'standard');
      near(observe().contrastOpacity, .58);
      press('Setting_3', s => s.contrast === 'high');
      near(observe().contrastOpacity, .76);
      open('video');
      press('Setting_Increase_0', s => s.quality === 'medium');
      assert.equal(observe().mediumMotes, true);
      press('Setting_Decrease_0', s => s.quality === 'low');
      assert.equal(observe().mediumMotes, false); assert.equal(observe().highMotes, false);
      evidence.renderer = observe();
      near(evidence.renderer.menuScale[0], .1875); near(evidence.renderer.menuPosition[1], -.28); near(evidence.renderer.menuPosition[2], -1.8);
      note('Fresh renderer observation confirms real contrast veil, particle quality and menu geometry changes');
    } else {
      const prior = JSON.parse(await readFile(`${out}/idle-gain-node-run.json`, 'utf8'));
      evidence.priorRun = { file: 'idle-gain-node-run.json', passedGroups: prior.checks, earlier: prior.priorRun };
      evidence.renderer = prior.renderer;
      evidence.observationLimit = 'Native inactive GainNode AudioParam values retain their previous reading after voices stop. Mute uses playback/preference state; shared-engine DSP silence is independently measured by the desktop analyser.';
    }

    open('audio');
    if (inPlace) {
      if (state().volume === 60) press('Setting_Increase_0', s => s.volume === 65);
      if (!state().music) press('Setting_1', s => s.music && s.audioPlaying);
    }
    press('Setting_Decrease_0', s => s.volume === 60);
    near(observe().audio.masterGain, .6);
    press('Setting_1', s => !s.music && !s.audioPlaying);
    evidence.musicOff = observe().audio;
    assert.equal(evidence.musicOff.musicPlaying, false);
    press('Setting_1', s => s.music && s.audioPlaying);
    press('Setting_Decrease_2', s => s.musicVolume === 30);
    near(observe().audio.musicGain, .3);
    press('Setting_3', s => !s.soundEffects);
    evidence.effectsOff = { ...observe().audio, soundEffects: state().soundEffects };
    assert.equal(evidence.effectsOff.soundEffects, false);
    press('Setting_3', s => s.soundEffects);
    press('Setting_Decrease_4', s => s.sfxVolume === 65);
    near(observe().audio.sfxGain, .65);
    evidence.audio = observe().audio;
    press('Setting_5', s => s.audioState === 'running');
    assert.equal(d.inspect('Setting_Value_6').text, 'Ready');
    assert.equal(d.inspect('Setting_Increase_6').state.displayed, false);
    assert.equal(d.inspect('Setting_Increase_7').state.displayed, false);
    note('Master/music/effects control actual running Web Audio gains and playback; Test Sound unlocks playback');

    const changed = probe().raw;
    press('Btn_ResetSettings', s => s.modal === 'reset-settings');
    press('Btn_Cancel', s => !s.modal);
    assert.equal(probe().raw, changed);
    press('Btn_ResetSettings', s => s.modal === 'reset-settings');
    press('Btn_Confirm', s => !s.modal && s.volume === 65 && s.musicVolume === 35 && s.sfxVolume === 70);
    assert.equal(state().textScale, 125); near(state().panelDistance, 1.8);
    note('Reset Cancel preserves exact preferences; confirmed audio reset leaves video/comfort settings intact');

    probe('block-storage');
    press('Setting_Decrease_0', s => s.volume === 60 && !s.settingsSaved);
    assert.equal(d.inspect('Settings_Status').text, 'This visit only');
    probe('restore-storage');
    open('general');
    assert.equal(d.inspect('Setting_Value_4').text, 'This visit only');
    press('Setting_4', s => s.settingsSaved);
    assert.equal(JSON.parse(probe().raw).volume, 60);
    note('Storage failure leaves controls working with visible session-only feedback; retry saves the live preferences');

    for (const category of ['input', 'credits']) {
      open(category);
      assert.equal(d.inspect('Btn_ResetSettings').state.displayed, false);
      assert.equal(d.inspect('Setting_Increase_0').state.displayed, false);
      const before = probe().raw;
      press('Setting_1', s => s.selectedControl === 'Setting_1');
      assert.equal(probe().raw, before);
    }
    note('Input and credits remain honest information pages with no fake adjustment/reset controls');

    open('controls');
    press('Setting_3', s => s.paused);
    assert.equal(state().audioState, 'suspended'); assert.equal(state().audioPlaying, false);
    press('Btn_Resume', s => !s.paused);
    const beforeRecenter = d.cli('xr', 'list-targets').targets.find(t => t.name === 'Setting_4').position;
    d.look(88);
    d.cli('xr', 'set-transform', { device: 'headset', position: { x: .2, y: 1.6, z: 0 } });
    d.cli('xr', 'set-transform', { device: 'hand-right', anchor: 'target-ray', position: { x: .25, y: 1.3, z: -.35 } });
    d.cli('xr', 'look-at', { device: 'hand-right', target: beforeRecenter });
    assert.equal(d.inspect('Setting_4').state.hovered, true);
    d.cli('xr', 'select', { device: 'hand-right', duration: .01 });
    let afterRecenter;
    for (let attempt = 0; attempt < 8; attempt++) {
      afterRecenter = d.cli('xr', 'list-targets').targets.find(t => t.name === 'Setting_4').position;
      if (Math.abs(afterRecenter.x - beforeRecenter.x - .2) < .002) break;
    }
    near(afterRecenter.x - beforeRecenter.x, .2);
    evidence.recenter = { before: beforeRecenter, after: afterRecenter };
    d.interactions.push({ id: 'Setting_4', device: 'hand-right', kind: 'ray', operation: 'recenter', movedMenuX: afterRecenter.x - beforeRecenter.x });
    d.look(0);
    note('Controls actions pause/resume audio and recenter the existing menu without leaving Settings');

    // Video reset restores geometry without resetting audio/general preferences.
    open('video');
    press('Btn_ResetSettings', s => s.modal === 'reset-settings');
    press('Btn_Confirm', s => !s.modal && s.textScale === 100 && s.posture === 'seated' && s.panelHeight === 'middle');
    near(state().panelDistance, 1.5); assert.equal(state().volume, 60); assert.equal(state().contrast, 'high');
    press('Setting_Decrease_0', s => s.quality === 'low');
    note('Video reset restores its geometry and quality defaults while retaining audio/general preferences');
    open('audio');
    assert.equal(d.cli('xr', 'status').sessionActive, true);
    const capture = `${out}/quest-audio.png`;
    evidence.captures.push({ file: capture, metadata: d.screenshot(capture), activeXR: true });
    evidence.beforeReload = state();
    const persisted = JSON.parse(probe().raw);
    try { d.cli('xr', 'exit', {}); }
    catch (error) { if (d.cli('xr', 'status').sessionActive) throw error; }
    d.browserRun('scripts/capture-legacy.mjs', { CROWNFALL_LEGACY_SEARCH: '' });
    let ready = false;
    for (let attempt = 0; attempt < 8 && !ready; attempt++) {
      try { d.discover(); ready = !!state().selectedControl; } catch {}
      if (!ready) sleep(2);
    }
    assert.equal(ready, true, 'the fresh document initialized');
    for (const key of ['volume', 'musicVolume', 'sfxVolume', 'music', 'soundEffects', 'textScale', 'panelHeight', 'posture', 'contrast', 'quality', 'motion', 'showHints']) assert.equal(state()[key], persisted[key], `${key} persists across a fresh document`);
    near(state().panelDistance, persisted.panelDistance);
    note('Every editable preference persists across a fresh document, including independent audio channels');
    d.enterXR(); d.prepareHands();
    if (state().paused) press('Btn_Resume', s => !s.paused);
    open('controls');
    try { press('Setting_5', s => !s.entered); }
    catch (error) {
      if (!/The XR session ended/.test(String(error)) || d.cli('xr', 'status').sessionActive || state().entered) throw error;
      evidence.exitAcknowledgement = 'SDK rejected the hand-command acknowledgement after XR had ended; observed postconditions confirm Exit.';
    }
    assert.equal(d.cli('xr', 'status').sessionActive, false);
    note('The settings Exit VR action ends the real immersive session');
    evidence.final = state();
    evidence.passed = true;
  } catch (error) {
    failure = error; evidence.failure = String(error.stack || error);
    try { evidence.final = state(); } catch {}
  } finally {
    try { probe('restore-storage'); } catch {}
    if (original !== undefined) {
      try { probe('restore-prefs', original || ''); evidence.originalPreferencesRestored = probe().raw === original; }
      catch (error) { evidence.restoreFailure = String(error); }
    }
    evidence.finishedAt = new Date().toISOString();
    await writeFile(`${out}/verification.json`, JSON.stringify(evidence, null, 2) + '\n');
  }
  console.log(`${evidence.passed ? 'PASS' : 'FAIL'} native settings: ${evidence.checks.length} groups`);
  if (failure) throw failure;
}
