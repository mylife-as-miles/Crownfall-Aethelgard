// Real Native gesture/media/notice QA in an existing coordinator-owned managed
// runtime. No autoplay policy override, app-action hook or fake media event.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { installCrownfallAudioProbe } from '../../scripts/audio-playback-probe.mjs';
import captureFrame from './capture-legacy-environment.mjs';
import { enterQuestXR } from './enter-quest.mjs';
import { waitForEaldholtEntities } from './verify-ealdholt-preview.mjs';
import { tsImport } from '../node_modules/tsx/dist/esm/api/index.mjs';
const { CROWNFALL_SOUNDTRACK } = await tsImport('../../shared/menu/soundtrack.ts', import.meta.url);

export default async ({ page, frame }) => {
  const app = frame ?? page.mainFrame(), mode = process.env.CROWNFALL_NATIVE_AUDIO_MODE || 'read';
  if (mode === 'prepare') {
    await page.addInitScript(installCrownfallAudioProbe);
    const url = new URL(app.url()); url.search = '?ealdholt-house=1';
    await app.goto(url.href, { waitUntil: 'load' });
    const installed = await app.evaluate(() => ({ present: !!window.__crownfallAudioProbe, token: window.__crownfallAudioProbe?.documentToken, url: location.href }));
    assert.equal(installed.present, true); assert.equal(typeof installed.token, 'string');
    return { navigationOnly: true, probeInstalledBeforeApp: true, ...installed };
  }
  const read = () => app.evaluate(() => {
    const world = window.FRAMEWORK_MCP_RUNTIME?.world, object = world?.scene.getObjectByName('Crownfall Now Playing');
    let effectiveVisible = !!object; for (let parent = object; parent; parent = parent.parent) effectiveVisible &&= parent.visible;
    const stores = { 'crownfall.legacy.save': localStorage.getItem('crownfall.legacy.save'), 'crownfall.legacy.aethelgard.inherited-session': localStorage.getItem('crownfall.legacy.aethelgard.inherited-session') };
    for (const key of Object.keys(localStorage)) if (/^crownfall\.(legacy|estate)\./.test(key)) stores[key] = localStorage.getItem(key);
    return { capturedAt: new Date().toISOString(), visibility: document.visibilityState, xrActive: world?.renderer.xr.isPresenting ?? false,
      settings: window.__crownfallSettingsDiagnostics?.() ?? null, transport: window.__crownfallAudioProbe?.snapshot() ?? null,
      observerDocumentToken: window.__crownfallAudioProbe?.documentToken ?? null,
      preview: window.__crownfallEaldholtPreview?.snapshot() ?? null,
      renderFrame: world?.renderer.info.render.frame ?? null, stores,
      notice: { exists: !!object, effectiveVisible, position: object?.position.toArray() ?? null, scale: object?.scale.toArray() ?? null },
      mediaResources: performance.getEntriesByType('resource').filter(entry => /\.mp3(?:\?|$)/.test(entry.name)).map(entry => ({ url: entry.name, transferSize: entry.transferSize, encodedBodySize: entry.encodedBodySize })) };
  });
  if (mode === 'playing') {
    const after = Number(process.env.CROWNFALL_NATIVE_AUDIO_AFTER || -1);
    await app.waitForFunction(after => { const a = window.__crownfallSettingsDiagnostics?.().audio;
      return a?.musicState === 'playing' && a.nowPlaying?.playing && a.nowPlaying.sequence > after && window.__crownfallAudioProbe?.elements.some(media => media.getAttribute('src') && !media.paused && media.readyState >= 2 && media.currentTime > .3); }, after, { timeout: 45000 });
  }
  if (mode === 'wait-preview') {
    const expected = JSON.parse(process.env.CROWNFALL_NATIVE_PREVIEW_EXPECT || '{}');
    await app.waitForFunction(expected => { const p = window.__crownfallEaldholtPreview?.snapshot(); return p?.active && Object.entries(expected).every(([key, value]) => p[key] === value); }, expected, { timeout: 90000 });
    return read();
  }
  if (mode === 'capture-ended-fast') {
    assert.equal(typeof process.env.SHOT_OUT, 'string', 'SHOT_OUT is required before capture preparation.');
    assert.ok(process.env.SHOT_OUT.length > 0);
    const observer = await app.evaluate(() => ({ present: !!window.__crownfallAudioProbe?.snapshot, token: window.__crownfallAudioProbe?.documentToken }));
    assert.equal(observer.present, true, 'Test observer is missing after document navigation; explicitly prepare this fresh document before capture.');
    assert.equal(typeof observer.token, 'string');
    const preflight = await read(); assert.equal(preflight.xrActive, true); assert.ok(Number.isFinite(preflight.renderFrame));
    assert.equal(preflight.settings?.audio.musicState, 'playing'); assert.equal(preflight.settings.audio.nowPlaying.playing, true);
    const current = preflight.transport.media.filter(media => media.srcAttribute && !media.paused && media.readyState >= 2);
    assert.equal(current.length, 1); const track = CROWNFALL_SOUNDTRACK.find(track => track.id === preflight.settings.audio.nowPlaying.trackId); assert.ok(track);
    assert.equal(preflight.settings.audio.nowPlaying.title, track.title); assert.equal(preflight.settings.audio.nowPlaying.artist, track.artist);
    assert.ok(new URL(current[0].currentSrc || current[0].src).pathname.endsWith('/' + track.src));
    assert.ok(Number.isFinite(current[0].duration) && current[0].duration > 1);
    assert.ok(preflight.transport.contextStates.some(context => context.state === 'running'));
    assert.ok(preflight.transport.playCalls.some(call => call.id === current[0].id && call.outcome === 'resolved'));
    assert.ok(preflight.transport.events.some(event => event.id === current[0].id && event.name === 'playing'));
    await app.waitForFunction(({ id, time }) => { const media = window.__crownfallAudioProbe.elements[id - 1]; return !media.paused && media.currentTime > time + .12; }, { id: current[0].id, time: current[0].currentTime }, { timeout: 15000 });
    await app.waitForFunction(() => !window.__crownfallSettingsDiagnostics().musicNotice.current && !window.FRAMEWORK_MCP_RUNTIME.world.scene.getObjectByName('Crownfall Now Playing')?.visible, undefined, { timeout: 10000 });
    // Prepare compositor, clipping and SDK chrome BEFORE starting the genuine
    // five-second notice. Direct CDP avoids Element.screenshot's later
    // scrolling/stability/font waits. No app clock or visibility is changed.
    const targets = frame ? [app, page.mainFrame()] : [app];
    const toggle = (target, hide) => target.evaluate(hide => {
      if (hide) {
        window.__audioShotChrome = [];
        for (const node of document.querySelectorAll('*')) if (node.shadowRoot || node.classList.contains('workspace-view-switcher')) {
          window.__audioShotChrome.push([node, node.style.visibility]); node.style.visibility = 'hidden';
        }
      } else {
        for (const [node, value] of window.__audioShotChrome || []) node.style.visibility = value;
        delete window.__audioShotChrome;
      }
    }, hide);
    let session = null; const hiddenTargets = [];
    try {
      for (const target of targets) { await toggle(target, true); hiddenTargets.push(target); }
      session = await page.context().newCDPSession(page);
      const element = frame ? await frame.frameElement() : null;
      const box = element ? await element.boundingBox() : { x: 0, y: 0, ...page.viewportSize() };
      if (!box) throw Error('Live app iframe is not measurable.');
      const parameters = { format: 'png', fromSurface: true, captureBeyondViewport: true, clip: { x: box.x, y: box.y, width: box.width, height: box.height, scale: 1 } };
      const warmStarted = Date.now(); await session.send('Page.captureScreenshot', parameters); const prewarmMs = Date.now() - warmStarted;
      const setup = await app.evaluate(() => {
        const media = window.__crownfallAudioProbe.elements.find(media => media.getAttribute('src') && !media.paused);
        if (!media || !Number.isFinite(media.duration)) throw Error('No real current media for declared ended setup.');
        const value = { sequence: window.__crownfallSettingsDiagnostics().audio.nowPlaying.sequence,
          mediaId: window.__crownfallAudioProbe.elements.indexOf(media) + 1, currentTime: media.currentTime, duration: media.duration,
          beforeFrame: window.FRAMEWORK_MCP_RUNTIME.world.renderer.info.render.frame, at: performance.now() };
        media.currentTime = media.duration - .3; return value;
      });
      await app.waitForFunction(previous => {
        const settings = window.__crownfallSettingsDiagnostics(), world = window.FRAMEWORK_MCP_RUNTIME.world;
        return settings.audio.nowPlaying?.sequence > previous.sequence && settings.audio.nowPlaying.playing && settings.musicNotice.current?.sequence === settings.audio.nowPlaying.sequence
          && world.scene.getObjectByName('Crownfall Now Playing')?.visible && world.renderer.info.render.frame > previous.beforeFrame;
      }, setup, { timeout: 45000 });
      const marker = await app.evaluate(() => {
        const probe = window.__crownfallAudioProbe, settings = window.__crownfallSettingsDiagnostics(), world = window.FRAMEWORK_MCP_RUNTIME.world;
        const media = probe.elements.find(media => media.getAttribute('src') && !media.paused), mediaId = probe.elements.indexOf(media) + 1;
        const object = world.scene.getObjectByName('Crownfall Now Playing'); let visible = !!object; for (let parent = object; parent; parent = parent.parent) visible &&= parent.visible;
        const playing = probe.snapshot().events.find(event => event.id === mediaId && event.name === 'playing');
        return { at: performance.now(), timeOrigin: performance.timeOrigin, documentToken: probe.documentToken, mediaId,
          mediaSrc: media.currentSrc || media.src, readyState: media.readyState, paused: media.paused, playingEventAt: playing?.at ?? null,
          sequence: settings.audio.nowPlaying.sequence, audio: settings.audio.nowPlaying, notice: settings.musicNotice.current, visible,
          renderFrame: world.renderer.info.render.frame, xr: world.renderer.xr.isPresenting };
      });
      assert.equal(marker.visible, true); assert.equal(marker.xr, true); assert.equal(marker.documentToken, observer.token);
      assert.equal(marker.notice.sequence, marker.sequence); assert.ok(marker.sequence > setup.sequence); assert.ok(Number.isFinite(marker.playingEventAt));
      assert.notEqual(marker.mediaId, setup.mediaId); assert.equal(marker.paused, false); assert.ok(marker.readyState >= 2);
      const newTrack = CROWNFALL_SOUNDTRACK.find(track => track.id === marker.audio.trackId); assert.ok(newTrack);
      assert.equal(marker.audio.title, newTrack.title); assert.equal(marker.audio.artist, newTrack.artist);
      assert.ok(new URL(marker.mediaSrc).pathname.endsWith('/' + newTrack.src));
      const rendered = await app.waitForFunction(previous => {
        const settings = window.__crownfallSettingsDiagnostics(), world = window.FRAMEWORK_MCP_RUNTIME.world;
        const object = world.scene.getObjectByName('Crownfall Now Playing'); let visible = !!object; for (let parent = object; parent; parent = parent.parent) visible &&= parent.visible;
        if (window.__crownfallAudioProbe?.documentToken === previous.documentToken && settings.audio.nowPlaying?.sequence === previous.sequence
          && settings.musicNotice.current?.sequence === previous.sequence && visible && world.renderer.info.render.frame > previous.renderFrame) {
          return { at: performance.now(), renderFrame: world.renderer.info.render.frame, sequence: previous.sequence, visible };
        }
        return false;
      }, marker, { timeout: 10000 });
      const renderedAfterPublication = await rendered.jsonValue(); await rendered.dispose();
      const captureStarted = Date.now(), screenshot = await session.send('Page.captureScreenshot', parameters), captureFinished = Date.now(), captureMs = captureFinished - captureStarted;
      const bytes = Buffer.from(screenshot.data, 'base64'); await writeFile(process.env.SHOT_OUT, bytes);
      const after = await read();
      const capturedWithin5s = captureStarted >= marker.timeOrigin + marker.playingEventAt && captureFinished < marker.timeOrigin + marker.playingEventAt + 5000;
      const receipt = { method: 'Prewarmed public Playwright CDP app-iframe clip; SDK chrome prepared before declared genuine ended setup; original five-second notice clock untouched.',
        observerPreflight: { token: observer.token, actualCurrentMediaId: current[0].id, track: track.id, advancing: true },
        declaredEndedSetup: setup, prewarmMs, marker, renderedAfterPublication, captureStarted, captureFinished, captureMs, capturedWithin5s, after,
        width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), bytes: bytes.length, unopened: true };
      await writeFile(process.env.SHOT_OUT + '.json', JSON.stringify(receipt, null, 2));
      assert.ok(after.transport.events.some(event => event.id === setup.mediaId && event.name === 'ended' && event.at >= setup.at), 'The declared current stream must emit its own native ended event; media-error fallback cannot qualify.');
      assert.equal(after.settings.audio.nowPlaying.sequence, marker.sequence);
      assert.ok(capturedWithin5s || (after.notice.effectiveVisible && after.settings.musicNotice.current?.sequence === marker.sequence), 'Late screenshot cannot qualify as a visible five-second notice.');
      return receipt;
    } finally {
      if (session) await session.detach().catch(() => undefined);
      for (const target of hiddenTargets.reverse()) await toggle(target, false).catch(() => undefined);
    }
  }
  if (mode === 'install-touch-observer') return app.evaluate(() => {
    const asset = window.FRAMEWORK_MCP_RUNTIME?.world.scene.getObjectByName('House Ealdholt Touch Tray');
    if (!asset?.requireElementById) throw Error('The real touch tray must exist before passive event observation.');
    const target = asset.requireElementById('Ealdholt_TouchConfirmBack');
    if (typeof target.addEventListener !== 'function') throw Error('Public UIKit event observation is unavailable.');
    window.__crownfallTouchEventProbe?.dispose?.();
    const events = [], cleanup = [];
    for (const type of ['pointerenter', 'pointerleave', 'pointerdown', 'pointerup', 'pointercancel', 'click']) {
      const observe = event => events.push({ observedAt: performance.now(), type, eventType: event?.type ?? null,
        eventTimeStamp: event?.timeStamp ?? null, pointerId: event?.pointerId ?? null, pointerType: event?.pointerType ?? null,
        button: event?.button ?? null, buttons: event?.buttons ?? null,
        overlay: window.__crownfallEaldholtPreview?.snapshot()?.overlay ?? null });
      target.addEventListener(type, observe); cleanup.push(() => target.removeEventListener(type, observe));
    }
    window.__crownfallTouchEventProbe = { events, target: target.name, dispose: () => cleanup.forEach(remove => remove()) };
    return { installed: true, target: target.name, passiveOnly: true, eventNames: ['pointerenter', 'pointerleave', 'pointerdown', 'pointerup', 'pointercancel', 'click'] };
  });
  if (mode === 'read-touch-events') return app.evaluate(() => ({
    events: [...(window.__crownfallTouchEventProbe?.events ?? [])],
    preview: window.__crownfallEaldholtPreview?.snapshot() ?? null,
    documentToken: window.__crownfallAudioProbe?.documentToken ?? null,
  }));
  if (mode === 'capture-ended') {
    const setup = await app.evaluate(() => {
      const media = window.__crownfallAudioProbe.elements.find(media => media.getAttribute('src') && !media.paused);
      if (!media || !Number.isFinite(media.duration)) throw Error('A real playing stream with known duration is required.');
      const sequence = window.__crownfallSettingsDiagnostics().audio.nowPlaying.sequence;
      const before = { sequence, duration: media.duration, time: media.currentTime };
      media.currentTime = media.duration - .3; return before;
    });
    await app.waitForFunction(previous => {
      const state = window.__crownfallSettingsDiagnostics?.(), object = window.FRAMEWORK_MCP_RUNTIME?.world.scene.getObjectByName('Crownfall Now Playing');
      return state?.audio.musicState === 'playing' && state.audio.nowPlaying?.sequence > previous && state.musicNotice.current?.sequence === state.audio.nowPlaying.sequence && object?.visible;
    }, setup.sequence, { timeout: 45000 });
    const before = await read(); assert.equal(before.xrActive, true); assert.equal(before.notice.effectiveVisible, true);
    const result = await captureFrame({ page, frame });
    const afterCapture = await read();
    await app.waitForFunction(() => !window.FRAMEWORK_MCP_RUNTIME?.world.scene.getObjectByName('Crownfall Now Playing')?.visible, undefined, { timeout: 10000 });
    const afterExpiry = await read();
    return { testSetup: { declaredSeekNearEnd: true, syntheticEndedEvents: 0, ...setup }, before, afterCapture, afterExpiry, capture: result };
  }
  return read();
};

async function main() {
  const index = process.argv.indexOf('--out'), out = process.argv[index + 1] && index >= 0 ? process.argv[index + 1] : 'artifacts/soundtrack-native';
  await mkdir(out, { recursive: true });
  const cardFirst = process.argv.includes('--card-first-back-smoke');
  const backOnly = process.argv.includes('--back-only-smoke'), boundedSmoke = cardFirst || backOnly;
  if (process.argv.includes('--prepare-only')) { console.log(JSON.stringify({ prepared: true, cardFirst, backOnly, phases: ['fresh prepare/token', 'real EnterVR and tracked-hand Resume', ...(!backOnly ? ['real music and prewarmed genuine-ended card capture'] : []), 'same-document minimal banner prerequisites', 'declared static 12-degree downward view', 'passive public UIKit trace + one fixed-body Back', 'exact store conservation + dev down'], browserStarted: false })); return; }
  const report = { startedAt: new Date().toISOString(), checks: [], interactions: [], fullSuitePassed: false, physicalHeadset: false, applicationActionBypasses: 0, qualitySourceHDRMutations: 0, failure: null, cardFirst, backOnly };
  const write = (name, value) => writeFile(resolve(out, name), JSON.stringify(value, null, 2));
  let bootstrapTransportRetryUsed = false;
  const cli = (domain, action, input, env = {}, extra = []) => {
    let response;
    for (;;) {
      const result = spawnSync('node_modules/.bin/iwsdk', [domain, action, ...(input === undefined ? [] : ['--input-json', JSON.stringify(input)]), ...extra], { encoding: 'utf8', timeout: 115000, maxBuffer: 40 * 1024 * 1024, env: { ...process.env, ...env } });
      try { response = JSON.parse(result.stdout || result.stderr); } catch { throw Error(result.error?.message || result.stdout || result.stderr); }
      const preDispatchHandshake = domain === 'browser' && action === 'run' && env.CROWNFALL_NATIVE_AUDIO_MODE === 'prepare'
        && response.ok === false && response.error?.code === 'cli_error'
        && /^browserType\.connectOverCDP: Timeout \d+ms exceeded\./.test(response.error?.message ?? '')
        && !response.error?.details?.outcome;
      if (preDispatchHandshake) {
        report.transportAttempts ??= []; report.transportAttempts.push({ at: new Date().toISOString(), phase: 'initial prepare handshake; callback not reached', envelope: response, retryAlreadyUsed: bootstrapTransportRetryUsed });
        writeFileSync(resolve(out, 'transport-attempt-ledger.json'), JSON.stringify(report.transportAttempts, null, 2));
        if (!bootstrapTransportRetryUsed) { bootstrapTransportRetryUsed = true; console.log('RETRY one pre-dispatch CDP prepare handshake; first envelope retained'); continue; }
      }
      break;
    }
    if (domain === 'xr' && action === 'run-sequence') writeFileSync(resolve(out, 'back-run-sequence-envelope.json'), JSON.stringify(response, null, 2));
    if (!response.ok) throw Error(JSON.stringify(response.error)); return response.data.result ?? response.data;
  };
  const probe = (mode = 'read', env = {}) => cli('browser', 'run', undefined, { CROWNFALL_NATIVE_AUDIO_MODE: mode, ...env }, ['scripts/verify-soundtrack.mjs', '--timeout', '100000']);
  let stateIndex;
  const state = () => cli('ecs', 'query', { entityIndex: stateIndex, components: ['CrownfallQuestState'] }).components[0].values;
  function waitState(predicate, label) { const until = Date.now() + 90000; let last; do { last = state(); if (predicate(last)) return last; } while (Date.now() < until); throw Error(label + ': ' + JSON.stringify(last)); }
  function click(name, predicate) {
    const devices = cli('xr', 'get-device-state', {}); assert.equal(devices.inputMode, 'hand'); assert.equal(devices.controllers.left.connected, false); assert.equal(devices.controllers.right.connected, false);
    const target = cli('xr', 'list-targets').targets.find(target => target.name === name); assert.ok(target, name + ' must be addressable');
    cli('xr', 'set-transform', { device: 'hand-right', anchor: 'target-ray', position: { x: .25, y: 1.3, z: -.35 } }); cli('xr', 'look-at', { device: 'hand-right', target: target.position });
    const owner = name.startsWith('Ealdholt_') ? cli('ecs', 'find', { namePattern: '^House Ealdholt Panel$', limit: 2 }).entities[0]?.entityIndex : stateIndex;
    assert.ok(Number.isInteger(owner));
    const inspected = cli('ui', 'inspect', { entityIndex: owner, selector: '#' + name }).elements[0]; assert.ok(inspected.state.displayed && !inspected.state.disabled && inspected.state.hovered);
    cli('xr', 'select', { device: 'hand-right', duration: .2 }); if (predicate) waitState(predicate, name);
    report.interactions.push({ name, realHandRayPinch: true, attempts: 1 });
  }
  const pass = name => { report.checks.push(name); console.log('PASS ' + name); };
  try {
    assert.equal(cli('dev', 'status').state.browserCommandReady, true);
    const prepared = probe('prepare'); await write('prepare.json', prepared);
    stateIndex = waitForEaldholtEntities(input => cli('ecs', 'find', input)).stateIndex;
    waitState(s => s.modelReady, 'Real menu asset readiness');
    const before = probe(); report.before = before; assert.equal(before.observerDocumentToken, prepared.token); assert.equal(state().quality, 'medium');
    assert.equal(before.stores['crownfall.legacy.aethelgard.inherited-session'], null, 'An occupied inherited slot must not be used as a test fixture.');
    assert.equal(before.transport.media.length, 0); assert.equal(before.mediaResources.length, 0, 'Six MP3s must not be prefetched before unlock.');
    report.beforeEntryState = state(); report.beforeEntryXR = cli('xr', 'status');
    if (!backOnly) {
      assert.equal(report.beforeEntryState.music, true, 'The managed Music preference must be enabled for this playback test.');
      assert.ok(report.beforeEntryState.volume > 0 && report.beforeEntryState.musicVolume > 0, 'Existing master/music volumes must be nonzero; the test will not rewrite preferences.');
    }
    // The public emulator API requires an active XR session for input-mode
    // configuration. Enter through the real DOM button first, then prepare
    // hands and explicitly Resume if the tracking handoff triggered safety.
    enterQuestXR(cli); assert.equal(cli('xr', 'status').sessionActive, true);
    report.stateAtActualEntry = state();
    cli('xr', 'set-input-mode', { mode: 'hand' });
    for (const device of ['hand-left', 'hand-right']) cli('xr', 'set-connected', { device, connected: true });
    for (const device of ['controller-left', 'controller-right']) cli('xr', 'set-connected', { device, connected: false });
    report.handsPreparedAfterEntry = cli('xr', 'get-device-state', {});
    waitState(s => s.leftTracked || s.rightTracked, 'An actual emulated hand must be tracked before Resume');
    report.immediateEntryState = state(); report.immediateEntryProbe = probe();
    await write('entry-preconditions.json', { before: report.beforeEntryState, xrBefore: report.beforeEntryXR, atActualEntry: report.stateAtActualEntry,
      hands: report.handsPreparedAfterEntry, afterHands: report.immediateEntryState, probeAfter: report.immediateEntryProbe });
    if (state().paused) { console.log('STATE actual tracked-hand entry is paused; selecting real Resume'); click('Btn_Resume', s => !s.paused); report.explicitResumeUsed = true; report.afterExplicitResume = { state: state(), probe: probe() }; }
    let first;
    if (!backOnly) {
      first = probe('playing'); report.firstPlaying = first; await write('first-playing.json', first);
      assert.equal(first.settings.audio.musicPlaying, true); assert.ok(first.transport.playCalls.some(call => call.outcome === 'resolved' && call.trustedActivation)); assert.equal(first.transport.media.filter(media => media.srcAttribute && !media.paused).length, 1);
      pass('Actual Enter VR gesture starts native streaming music; real play promise/readiness/currentTime observed in active XR');
    }
    if (state().screen === 'onboarding') click('Btn_SkipVisit', s => s.screen === 'home');
    if (boundedSmoke) {
      if (state().screen !== 'home') click('Nav_Home', s => s.screen === 'home');
      if (!backOnly) {
        const capture = probe('capture-ended-fast', { SHOT_OUT: resolve(out, 'native-now-playing-live.png') });
        await write('live-capture.json', capture); assert.equal(capture.marker.documentToken, prepared.token); assert.deepEqual(capture.after.stores, before.stores);
        const sharp = (await import('sharp')).default;
        await sharp(resolve(out, 'native-now-playing-live.png')).resize({ width: 600 }).jpeg({ quality: 75 }).toFile(resolve(out, 'native-now-playing-live-600.jpg'));
        pass('Fresh actual stream produces a genuine ended/new sequence and timely card-first image'); console.log('CAPTURE ' + resolve(out, 'native-now-playing-live-600.jpg')); await write('verification.json', report);
      }
      // The audio observer stays in this document. No second prepare/goto,
      // imported verifier main(), reload, app handlers or synthetic events.
      click('Home_legacy', s => s.screen === 'legacy');
      const preview = expected => probe('wait-preview', { CROWNFALL_NATIVE_PREVIEW_EXPECT: JSON.stringify(expected) });
      let current = preview({ loading: false, modelReady: true, error: false, view: 'intro', sessionSaved: false });
      assert.equal(current.observerDocumentToken, prepared.token); assert.equal(current.preview.pondProbeStatus, 'bound'); assert.equal(state().quality, 'medium');
      click('Ealdholt_IntroContinue'); preview({ view: 'banner' });
      click('Ealdholt_Preset_0'); preview({ view: 'banner', chosenBanner: true });
      click('Ealdholt_BannerContinue'); current = preview({ overlay: 'confirm', touchTrayVisible: true, touchTrayPokeEnabled: true });
      assert.deepEqual(current.stores, before.stores); assert.equal(current.observerDocumentToken, prepared.token);
      const levelDevices = cli('xr', 'get-device-state', {}), eye = levelDevices.headset.position;
      cli('xr', 'look-at', { device: 'headset', target: { x: eye.x, y: eye.y - Math.tan(12 * Math.PI / 180), z: eye.z - 1 } });
      const viewDevices = cli('xr', 'get-device-state', {});
      assert.deepEqual(viewDevices.headset.position, levelDevices.headset.position, 'Declared view setup changes orientation only.');
      report.viewPreparation = { declaredDownwardDegrees: 12, positionUnchanged: true, before: levelDevices.headset, after: viewDevices.headset, fov: viewDevices.fov, stereoEnabled: viewDevices.stereoEnabled };
      const drawing = cli('scene', 'render-stats', {}); assert.ok(drawing.triangles > 50000, 'The actual Medium village must be drawn.');
      report.touchBaseline = { state: state(), probe: probe(), drawing };
      assert.equal(report.touchBaseline.probe.xrActive, true); assert.equal(report.touchBaseline.state.paused, false); assert.equal(report.touchBaseline.state.quality, 'medium');
      await write('touch-baseline.json', { viewPreparation: report.viewPreparation, ...report.touchBaseline });
      report.touchObserver = probe('install-touch-observer');
      const devices = cli('xr', 'get-device-state', {}); await write('before-touch-devices.json', devices);
      const target = cli('xr', 'list-targets').targets.find(target => target.name === 'Ealdholt_TouchConfirmBack'); assert.ok(target);
      const trayOwner = cli('ecs', 'find', { namePattern: '^House Ealdholt Touch Tray$', limit: 2 }).entities[0]?.entityIndex;
      assert.ok(Number.isInteger(trayOwner));
      report.touchTarget = { target, inspected: cli('ui', 'inspect', { entityIndex: trayOwner, selector: '#Ealdholt_TouchConfirmBack' }) };
      const targetState = report.touchTarget.inspected.elements[0]?.state;
      assert.ok(targetState?.displayed && targetState.visible !== false && !targetState.disabled, 'The actual Back target must be visible and enabled.');
      await write('touch-target.json', report.touchTarget);
      console.log('READY ONE Back press; Medium village drawing, declared static 12-degree downward view, tracked hands and visible enabled target retained');
      cli('xr', 'set-transform', { device: 'hand-right', anchor: 'target-ray', position: { x: .25, y: 1.3, z: -.10 } }); cli('xr', 'look-at', { device: 'hand-right', target: target.position });
      const sequence = cli('xr', 'run-sequence', { device: 'hand-right', body: 'fixed', gaze: 'fixed', idleHand: 'keep', steps: [{ target: 'Ealdholt_TouchConfirmBack', press: {} }] }, {}, ['--timeout', '45000']);
      await write('back-run-sequence-raw.json', sequence);
      const trace = probe('read-touch-events'); await write('back-public-events.json', trace);
      const after = probe(), finalDevices = cli('xr', 'get-device-state', {});
      await write('after-touch-devices.json', finalDevices);
      const down = trace.events.find(event => event.pointerType === 'touch' && event.type === 'pointerdown');
      const up = down && trace.events.find(event => event.pointerId === down.pointerId && event.type === 'pointerup' && event.observedAt >= down.observedAt);
      const touchClick = up && trace.events.find(event => event.pointerId === down.pointerId && event.type === 'click' && event.observedAt >= up.observedAt);
      const pointerInterval = down && up ? { pointerId: down.pointerId, pointerDownAt: down.observedAt, pointerUpAt: up.observedAt,
        durationMs: up.observedAt - down.observedAt, clickObservedAt: touchClick?.observedAt ?? null } : null;
      report.backSmoke = { functionalDispatch: trace.preview.view === 'banner' && trace.preview.overlay === null, contactMs: sequence.presses?.[0]?.contactMs ?? null,
        timedBelow800ms: Number.isFinite(sequence.presses?.[0]?.contactMs) && sequence.presses[0].contactMs < 800, body: 'fixed', gaze: 'fixed', attempts: 1,
        fullRawResultRetained: true, pointerInterval, touchClickObserved: !!touchClick, passiveEventTrace: trace.events };
      report.functionalBackSmoke = { succeeded: report.backSmoke.functionalDispatch, touchClickObserved: !!touchClick, pointerInterval,
        view: trace.preview.view, overlay: trace.preview.overlay, sessionSaved: trace.preview.sessionSaved, recordedChoices: trace.preview.recordedChoices };
      const positionDelta = Object.fromEntries(['x', 'y', 'z'].map(axis => [axis, finalDevices.headset.position[axis] - devices.headset.position[axis]]));
      const q0 = devices.headset.orientation, q1 = finalDevices.headset.orientation;
      const dot = ['x', 'y', 'z', 'w'].reduce((sum, axis) => sum + q0[axis] * q1[axis], 0);
      const norm = Math.hypot(q0.x, q0.y, q0.z, q0.w) * Math.hypot(q1.x, q1.y, q1.z, q1.w);
      const orientationRadians = 2 * Math.acos(Math.min(1, Math.abs(dot / norm)));
      report.poseDelta = { before: devices.headset, after: finalDevices.headset, positionDelta,
        positionMetres: Math.hypot(positionDelta.x, positionDelta.y, positionDelta.z), orientationRadians,
        orientationDegrees: orientationRadians * 180 / Math.PI, exactInvariantPassed: isDeepStrictEqual(finalDevices.headset, devices.headset) };
      await write('back-smoke-observed.json', { backSmoke: report.backSmoke, functionalBackSmoke: report.functionalBackSmoke, poseDelta: report.poseDelta });
      assert.deepEqual(after.stores, before.stores); assert.equal(after.observerDocumentToken, prepared.token); assert.deepEqual(finalDevices.headset, devices.headset);
      report.exactOldStoresConserved = true; report.ownedFixtureCreated = false;
      assert.equal(report.backSmoke.functionalDispatch, true, 'One Back touch did not return from confirmation; no retry is permitted in this smoke.');
      pass('One actual fixed-body Back dispatch succeeds; full SDK result/public event trace retained; exact old stores untouched');
      if (!report.backSmoke.timedBelow800ms) report.limitations = ['Functional held selection passed, but sub800ms fingertip speed remains LIMITED.'];
      report.passed = true; return;
    }
    if (state().screen !== 'settings') click('Nav_Settings', s => s.screen === 'settings'); click('Settings_audio', s => s.category === 'audio');
    const oldSequence = first.settings.audio.nowPlaying.sequence; click('Setting_3');
    const next = probe('playing', { CROWNFALL_NATIVE_AUDIO_AFTER: String(oldSequence) }); report.afterNext = next; assert.notEqual(next.settings.audio.nowPlaying.trackId, first.settings.audio.nowPlaying.trackId);
    const row = cli('ui', 'inspect', { entityIndex: stateIndex, selector: '#Setting_Value_7' }); await write('persistent-playback-row.json', row); assert.ok(JSON.stringify(row).includes(next.settings.audio.nowPlaying.title));
    await write('settings-description.json', cli('ui', 'inspect', { entityIndex: stateIndex, selector: '#Settings_Description' }));
    pass('Actual Audio Next control advances media and persistent Playback row reflects the current title');
    const capture = probe('capture-ended', { SHOT_OUT: resolve(out, 'native-now-playing.png') }); await write('capture.json', capture);
    assert.ok(capture.before.transport.events.some(event => event.name === 'ended')); assert.equal(capture.afterExpiry.notice.effectiveVisible, false);
    assert.deepEqual(capture.afterExpiry.stores, before.stores); pass('Declared seek triggers genuine ended→playing; world notice is visible, captured and expires; old Legacy/estate bytes unchanged');
    report.passed = true;
  } catch (error) {
    report.failure = String(error.stack || error); report.passed = false; console.error(error.message);
    const failureSnapshot = { failure: report.failure };
    if (report.touchObserver) { try { const trace = probe('read-touch-events'); await write('back-public-events.json', trace); failureSnapshot.touchTrace = trace; } catch (readError) { failureSnapshot.touchTraceError = String(readError); } }
    try { failureSnapshot.probe = probe(); } catch (readError) { failureSnapshot.probeError = String(readError); }
    try { if (Number.isInteger(stateIndex)) failureSnapshot.state = state(); } catch (readError) { failureSnapshot.stateError = String(readError); }
    try { failureSnapshot.xr = cli('xr', 'status'); } catch (readError) { failureSnapshot.xrError = String(readError); }
    await write('failure-before-devdown.json', failureSnapshot);
  }
  finally {
    if (boundedSmoke) {
      try { const after = probe(); await write('last-probe-before-devdown.json', { probe: after, state: Number.isInteger(stateIndex) ? state() : null });
        if (report.before) { assert.deepEqual(after.stores, report.before.stores); report.exactOldStoresConserved = true; report.ownedFixtureCreated = false; }
      } catch (error) { report.cleanupFailure = String(error); report.passed = false; }
      try { await write('console.json', cli('browser', 'logs', { count: 80 })); } catch (error) { report.consoleFailure = String(error); }
      try { await write('dev-down.json', cli('dev', 'down')); report.devDown = true; } catch (error) { report.devDownFailure = String(error); report.passed = false; }
    }
    report.completedAt = new Date().toISOString(); await write('verification.json', report); console.log(JSON.stringify({ passed: report.passed, out })); if (!report.passed) process.exitCode = 1;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
