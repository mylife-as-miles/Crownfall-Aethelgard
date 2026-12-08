// Native Showcase acceptance uses actual IWER hand rays/pinches with both controllers disconnected.
// Browser evaluation only prepares/restores local test storage and observes diagnostics. It never invokes menu callbacks.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createLegacyDriver, sleep } from './legacy-driver.mjs';

const KEYS = ['crownfall.quest.preferences', 'crownfall.quest.visit-complete', 'crownfall.showcase.replays.v1'];
export default async ({ frame }) => {
  const mode = process.env.CROWNFALL_SHOWCASE_PROBE || 'read';
  return frame.evaluate(async ([mode, keys, raw]) => {
    if (mode === 'watch-workers') {
      globalThis.__crownfallShowcaseWorkerRestore?.();
      const NativeWorker = globalThis.Worker, records = [];
      globalThis.__crownfallShowcaseWorkers = records;
      class ObservedWorker extends NativeWorker {
        constructor(url, options) {
          super(url, options);
          const item = this.observation = { url: String(url), type: options?.type, messages: 0, completed: false, jobErrors: 0, errors: 0, terminated: false, end: '' };
          records.push(item);
          this.addEventListener('message', event => { item.messages++; if (event.data.kind === 'complete') item.completed = true; if (event.data.kind === 'error') item.jobErrors++; });
          this.addEventListener('error', () => { item.errors++; });
        }
        postMessage(...args) { this.observation.job = args[0]?.kind || ''; return super.postMessage(...args); }
        terminate() { this.observation.terminated = true; this.observation.end = this.observation.completed ? 'completed' : this.observation.jobErrors ? 'rejected' : 'canceled-before-result'; return super.terminate(); }
      }
      globalThis.Worker = ObservedWorker;
      globalThis.__crownfallShowcaseWorkerRestore = () => { if (globalThis.Worker === ObservedWorker) globalThis.Worker = NativeWorker; };
      return { observing: true };
    }
    if (mode === 'worker-stats') {
      const records = (globalThis.__crownfallShowcaseWorkers || []).filter(item => item.url.includes('replay-worker'));
      const urls = [...new Set(records.map(item => item.url))];
      const requests = await Promise.all(urls.map(async url => { const response = await fetch(url); return { url, status: response.status, contentType: response.headers.get('content-type') }; }));
      return { records, requests };
    }
    if (mode === 'restore-workers') { globalThis.__crownfallShowcaseWorkerRestore?.(); return { restored: true }; }
    if (mode === 'observe') return globalThis.__crownfallSettingsDiagnostics?.() || { unavailable: true };
    if (mode === 'text-metrics') {
      const items = JSON.parse(raw).items;
      const files = { 400: '7cHpv4kjgoGqM7EPCw.ttf', 500: '7cHqv4kjgoGqM7E3_-gc4A.ttf', 600: '7cHqv4kjgoGqM7E30-8c4A.ttf' };
      const fonts = await Promise.all(Object.entries(files).map(async ([weight, file]) => {
        const face = await new FontFace(`ShowcaseMeasure${weight}`, `url(${new URL(`fonts/${file}`, document.baseURI).href})`).load();
        document.fonts.add(face); return face;
      }));
      const canvas = document.createElement('canvas'), context = canvas.getContext('2d');
      const result = items.map(item => {
        if (typeof item.text !== 'string') throw new Error(`Expected real text for ${item.id}`);
        context.font = `${item.size}px ShowcaseMeasure${item.weight}`;
        const measuredWidth = Math.max(...item.text.split('\n').map(line => context.measureText(line).width));
        return { ...item, measuredWidth, fitsWidth: measuredWidth <= item.width + .5, source: 'Independent Canvas glyph measurement of the same bundled TTF; live native bounds supplied separately' };
      });
      for (const font of fonts) document.fonts.delete(font);
      return result;
    }
    if (mode === 'empty-archive') localStorage.removeItem(keys[2]);
    if (mode === 'restore') for (const [key, value] of Object.entries(JSON.parse(raw))) {
      if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
    }
    return Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)]));
  }, [mode, KEYS, process.env.CROWNFALL_SHOWCASE_RAW || '{}']);
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = process.env.CROWNFALL_SHOWCASE_OUT || 'artifacts/showcase/native';
  await mkdir(out, { recursive: true });
  const d = createLegacyDriver();
  const evidence = { passed: false, startedAt: new Date().toISOString(), physicalHeadset: false,
    input: 'Active IWER Quest 3 hand rays and pinches; both controllers disconnected',
    softwareAccommodations: { viewport: '640x480', framebufferScale: d.emulatorScale, mono: true, menuPinchHeadPitch: 88 },
    checks: [], interactions: d.interactions, cliRetries: d.cliRetries, captures: [],
  };
  const probe = (mode = 'read', raw) => d.browserRun('scripts/verify-showcase.mjs', { CROWNFALL_SHOWCASE_PROBE: mode, CROWNFALL_SHOWCASE_RAW: JSON.stringify(raw || {}) });
  const state = () => d.state();
  const press = (id, expected) => d.menuPinch(id, expected);
  const note = text => { evidence.checks.push(text); console.log(`PASS ${text}`); };
  const observe = () => probe('observe');
  const metrics = specs => probe('text-metrics', { items: specs.map(([id, size, weight]) => {
    const item = d.inspect(id); return { id, text: item.text, width: item.layout.size[0], height: item.layout.size[1], size, weight, layout: item.layout };
  }) });
  const capture = name => { const file = `${out}/${name}.png`; evidence.captures.push({ file, activeXR: d.cli('xr', 'status').sessionActive, state: state(), metadata: d.screenshot(file) }); };
  const wait = (predicate, attempts = 30) => {
    for (let i = 0; i < attempts; i++) { const s = state(); if (predicate(s)) return s; sleep(.25); }
    throw Error(`Expected Showcase state did not arrive: ${JSON.stringify(state())}`);
  };
  const openBattle = () => {
    if (state().screen !== 'showcase') press('Nav_Showcase', s => s.screen === 'showcase');
    press('Showcase_battles', s => s.screen === 'library');
    return wait(s => s.showcaseLoad === 'ready' && s.showcaseLength > 0);
  };
  let original, failure;
  try {
    original = probe(); probe('empty-archive');
    d.prepareEmulation({ viewport: '640x480', preferences: {
      quality: 'low', motion: false, showHints: true, textScale: 100, panelDistance: 1.5, panelHeight: 'middle', posture: 'seated', contrast: 'standard',
      volume: 65, musicVolume: 35, sfxVolume: 70, music: true, soundEffects: true,
    }, reloadIf: () => true });
    d.discover(); probe('watch-workers'); d.enterXR(); d.prepareHands(); d.assertHandsOnly();
    if (state().paused) press('Btn_Resume', s => !s.paused);
    if (state().screen === 'onboarding') press('Btn_SkipVisit', s => s.screen === 'home');
    const ready = openBattle();
    assert.equal(ready.showcasePlaying, true);
    press('Showcase_Play', s => !s.showcasePlaying);
    const initial = state();
    assert.ok(initial.showcaseLength > 0 && initial.showcaseLength <= 96);
    evidence.initial = initial; evidence.stage = observe().showcase;
    const hidden = d.inspect('Showcase_ArchiveView'); assert.equal(hidden.state.displayed, false);
    note('A legal local exhibition prepares and plays from hands; reduced motion preserves logical playback');

    press('Showcase_Seek_2', s => s.showcasePly === Math.round(initial.showcaseLength / 2));
    const middle = state().showcasePly;
    press('Showcase_Previous', s => s.showcasePly === middle - 1);
    press('Showcase_Next', s => s.showcasePly === middle);
    for (const speed of [2, 4, .5, 1]) press('Showcase_Speed', s => s.showcaseSpeed === speed);
    press('Showcase_Last', s => s.showcasePly === initial.showcaseLength && !s.showcasePlaying);
    evidence.endpointControl = d.inspect('Showcase_Next');
    press('Showcase_First', s => s.showcasePly === 0);
    for (const index of [1, 2, 3, 0]) press(`Showcase_Arena_${index}`, s => s.showcaseArena === index);
    note('Timeline seek, first/previous/next/end, speed and four original arena choices respond to hands');

    press('Showcase_Play', s => s.showcasePlaying);
    wait(s => s.showcasePly > 0);
    press('Btn_Pause', s => s.paused && !s.showcasePlaying);
    const paused = state().showcasePly; sleep(1.5); assert.equal(state().showcasePly, paused);
    press('Btn_Resume', s => !s.paused && !s.showcasePlaying && s.showcasePly === paused);
    note('Real playback advances; global Pause freezes its position and Resume requires explicit Play');
    press('Showcase_Save', s => s.showcaseSaved && s.showcaseReplays === 1);
    press('Showcase_Archive', s => s.showcaseView === 'archive');
    assert.equal(d.inspect('Showcase_ArchiveView').state.displayed, true);
    const archiveEntry = JSON.parse(probe()[KEYS[2]]).entries[0];
    press('Showcase_Replay_0', s => s.showcaseView === 'player' && s.showcaseRecord === archiveEntry.id && s.showcasePly === 0);
    press('Btn_Back', s => s.showcaseView === 'archive');
    press('Showcase_Delete_0', s => s.showcaseView === 'delete');
    assert.equal(d.inspect('Nav_Home').state.displayed, false);
    press('Showcase_DeleteCancel', s => s.showcaseView === 'archive' && s.showcaseReplays === 1);
    note('Save writes an actual local archive, its replay opens, Back returns to it and Cancel preserves it');

    // Four independently generated records exercise both archive pages without fabricated player history.
    press('Btn_Back', s => s.screen === 'showcase');
    press('Showcase_arenas', s => s.screen === 'arenas');
    for (const index of [0, 1, 2, 3]) press(`Arena_${index}`, s => s.arenaIndex === index && s.showcaseArena === index);
    evidence.arenas = observe().showcase; capture('quest-arenas');
    press('Btn_Back', s => s.screen === 'showcase');
    press('Showcase_battles', s => s.screen === 'library');
    for (const count of [2, 3, 4]) {
      const previousId = state().showcaseRecord;
      press('Showcase_Generate', s => s.showcaseLoad === 'generating' || s.showcaseLoad === 'ready' && s.showcaseRecord !== previousId);
      wait(s => s.showcaseLoad === 'ready' && s.showcaseRecord !== previousId);
      if (state().showcasePlaying) press('Showcase_Play', s => !s.showcasePlaying);
      press('Showcase_Save', s => s.showcaseSaved && s.showcaseReplays === count);
    }
    capture('quest-player');
    const persisted = probe()[KEYS[2]];
    try { press('Btn_Exit', s => !s.entered && !s.showcasePlaying); }
    catch (error) { if (d.cli('xr', 'status').sessionActive || state().entered || state().showcasePlaying) throw error; evidence.exitAcknowledgement = String(error); }
    assert.equal(d.cli('xr', 'status').sessionActive, false);
    assert.equal(state().showcasePlaying, false);
    const exitedPly = state().showcasePly; sleep(1.5); assert.equal(state().showcasePly, exitedPly);
    note('Exit VR ends the immersive session and halts the exhibition clock before asynchronous acknowledgement');

    evidence.firstRunWorkers = probe('worker-stats');
    assert.ok(evidence.firstRunWorkers.records.length >= 4);
    assert.ok(evidence.firstRunWorkers.records.some(item => item.completed) && evidence.firstRunWorkers.records.every(item => item.terminated && item.errors === 0 && item.jobErrors === 0));
    assert.ok(evidence.firstRunWorkers.requests.every(item => item.status === 200));
    d.reload(); d.discover(); probe('watch-workers'); d.enterXR(); d.prepareHands();
    if (state().paused) press('Btn_Resume', s => !s.paused);
    if (state().screen === 'onboarding') press('Btn_SkipVisit', s => s.screen === 'home');
    press('Nav_Showcase', s => s.screen === 'showcase');
    press('Showcase_replays', s => s.screen === 'library' && s.showcaseView === 'archive' && s.showcaseReplays === 4);
    assert.equal(probe()[KEYS[2]], persisted);
    capture('quest-archive');
    press('Showcase_Reload', s => /reloaded/i.test(s.showcaseNotice));
    press('Showcase_PageNext', s => s.selectedControl === 'Showcase_PageNext');
    assert.equal(d.inspect('Showcase_Page').text, 'Page 2 / 2');
    assert.equal(d.inspect('Showcase_ReplayRow_1').state.displayed, false);
    press('Showcase_PagePrevious', s => s.selectedControl === 'Showcase_PagePrevious');
    assert.equal(d.inspect('Showcase_Page').text, 'Page 1 / 2');
    press('Showcase_Delete_0', s => s.showcaseView === 'delete');
    press('Showcase_DeleteConfirm', s => s.showcaseView === 'archive' && s.showcaseReplays === 3);
    assert.equal(JSON.parse(probe()[KEYS[2]]).entries.length, 3);
    note('Replay archive survives a fresh document, pages cleanly, and confirmed deletion updates its real stored entries');

    for (const scale of [125, 150]) {
      press('Nav_Settings', s => s.screen === 'settings');
      press('Settings_video', s => s.category === 'video');
      press('Setting_Increase_0', s => s.quality === (scale === 125 ? 'medium' : 'high'));
      press('Setting_Increase_1', s => s.textScale === scale);
      if (scale === 150) {
        press('Setting_Increase_2', s => Math.abs(s.panelDistance - 1.8) < .001);
        press('Setting_Increase_2', s => Math.abs(s.panelDistance - 1.2) < .001);
        press('Setting_4', s => s.posture === 'standing');
      }
      press('Btn_Back', s => !s.category);
      press('Nav_Showcase', s => s.screen === 'showcase');
      press('Showcase_replays', s => s.showcaseView === 'archive');
      const archiveMetrics = metrics([['Showcase_ReplayTitle_0', 16, 600], ['Showcase_ReplayDetail_0', 13, 400], ['Showcase_Reload_Label', 16, 500]]);
      assert.ok(archiveMetrics.every(item => item.fitsWidth), 'archive text fits its live native label');
      press('Showcase_Replay_0', s => s.showcaseView === 'player' && s.showcaseLoad === 'ready');
      press('Showcase_Last', s => s.showcasePly === s.showcaseLength);
      const playerMetrics = metrics([['Showcase_Move', 28, 600], ['Showcase_Turn', 15, 400], ['Showcase_Result', 15, 400], ['Showcase_Play_Label', 16, 500], ['Showcase_Save_Label', 16, 500], ['Showcase_Speed_Label', 16, 500], ['Showcase_Seek_4_Label', 16, 500]]);
      assert.ok(playerMetrics.every(item => item.fitsWidth), 'player text fits its live native label');
      assert.equal(observe().showcase.stage.quality, scale === 125 ? 'medium' : 'high');
      evidence[`comfort${scale}`] = { state: state(), diagnostics: observe().showcase, archiveMetrics, playerMetrics,
        controls: ['Showcase_Play', 'Showcase_Save', 'Showcase_Seek_4', 'Btn_Back', 'Btn_Pause', 'Btn_Recenter', 'Btn_Exit'].map(id => ({ id, layout: d.inspect(id).layout, target: d.target(id) })) };
      d.cli('xr', 'set-device-state', { state: { fov: 90 } });
      capture(`quest-comfort${scale}`);
      evidence.captures[evidence.captures.length - 1].captureFovDegrees = 90;
      d.cli('xr', 'set-device-state', { state: { fov: 60 } });
      press('Showcase_First', s => s.showcasePly === 0);
      press('Showcase_Next', s => s.showcasePly === 1);
      press('Showcase_Previous', s => s.showcasePly === 0);
    }
    note('125% and 150% text, medium/high stage quality, standing posture and near distance preserve named targets and real controls');
    evidence.final = state(); evidence.device = d.assertHandsOnly();
    evidence.secondRunWorkers = probe('worker-stats');
    assert.ok(evidence.secondRunWorkers.records.length > 0);
    assert.ok(evidence.secondRunWorkers.records.some(item => item.completed) && evidence.secondRunWorkers.records.every(item => item.terminated && item.errors === 0 && item.jobErrors === 0));
    assert.ok(evidence.secondRunWorkers.requests.every(item => item.status === 200));
    assert.ok(evidence.secondRunWorkers.records.some(item => item.job === 'archive' && item.end === 'canceled-before-result'), 'initial inactive creation cancels its archive Worker before host activation restarts hydration');
    note('Real module Workers respond and terminate, and their actual requested dev URLs return 200');
    evidence.console = d.cli('browser', 'logs', { count: 30 });
    evidence.passed = true;
  } catch (error) {
    failure = error; evidence.failure = String(error.stack || error);
    try { evidence.final = state(); } catch {}
  } finally {
    try { probe('restore-workers'); } catch {}
    if (original) {
      try { evidence.originalStorageRestored = JSON.stringify(probe('restore', original)) === JSON.stringify(original); }
      catch (error) { evidence.restoreFailure = String(error); }
    }
    evidence.finishedAt = new Date().toISOString();
    await writeFile(`${out}/verification.json`, JSON.stringify(evidence, null, 2) + '\n');
  }
  console.log(`${evidence.passed ? 'PASS' : 'FAIL'} native Showcase: ${evidence.checks.length} groups`);
  if (failure) throw failure;
}
