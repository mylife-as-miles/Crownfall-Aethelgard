// Bounded actual-input verifier. Run only when the coordinator owns the Native
// GPU slot. This file never starts/restarts a browser, changes rendering quality,
// writes storage, or calls application actions through a diagnostic hook.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, renameSync, writeFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { enterQuestXR } from './enter-quest.mjs';

const SCRIPT = 'scripts/verify-ealdholt-preview.mjs';
const SCOPES = ['entry', 'banner', 'world-ui', 'views', 'back', 'pause', 'navigation', 'session', 'render', 'storage'];
const INSPECTIONS = ['churchyard', 'well', 'lakeside', 'riverside', 'overview'];
const sleep = seconds => spawnSync('sleep', [String(seconds)]);
const id = name => 'Ealdholt_' + name;

// Public browser-runner entry. The only mutation is explicit navigation to the
// DEV route. All application interaction after entry goes through hand input.
export default async ({ frame, page }) => {
  const app = frame ?? page.mainFrame();
  if (process.env.CROWNFALL_EALDHOLT_PROBE === 'capture') {
    // Capture the existing app viewport through Chromium's compositor. The SDK
    // renderer screenshot timed out in active software-rendered XR; do not
    // replace its scene, resize its viewport or disable drawing for evidence.
    const file = process.env.CROWNFALL_EALDHOLT_CAPTURE_FILE;
    assert.ok(file, 'An explicit private capture destination is required');
    const observation = await app.evaluate(() => ({ visibility: document.visibilityState,
      preview: window.__crownfallEaldholtPreview?.snapshot() ?? null }));
    assert.equal(observation.visibility, 'visible');
    assert.ok(observation.preview?.active && observation.preview.modelReady && observation.preview.view === 'village'
      && !observation.preview.paused && !observation.preview.loading && !observation.preview.error,
      'Capture the actual ready village interface');
    const host = frame && frame !== page.mainFrame() ? await frame.frameElement() : null;
    const bounds = host ? await host.boundingBox() : null;
    assert.ok(!host || bounds && bounds.width > 0 && bounds.height > 0, 'The app viewport must be visible');
    const bytes = await page.screenshot({ path: file, timeout: 45000, ...(bounds ? { clip: bounds } : {}) });
    return { file, method: 'Existing managed Chromium compositor; app viewport only',
      bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'),
      viewportBounds: bounds, visibility: observation.visibility,
      preview: { view: observation.preview.view, active: observation.preview.active, modelReady: observation.preview.modelReady,
        paused: observation.preview.paused, loading: observation.preview.loading, error: observation.preview.error },
      imageScope: 'Managed browser app viewport, not a physical headset-eye render', rendererOrViewportMutations: 0 };
  }
  if (process.env.CROWNFALL_EALDHOLT_PROBE === 'prepare') {
    const url = new URL(app.url());
    url.search = '?ealdholt-preview=1';
    await app.goto(url.href, { waitUntil: 'load' });
    return { url: app.url(), navigation: 'Fresh development preview; no storage was changed.' };
  }
  if (process.env.CROWNFALL_EALDHOLT_PROBE === 'ground') return app.evaluate(() => {
    const materials = new Set(), normals = [];
    window.FRAMEWORK_MCP_RUNTIME?.world?.scene?.traverse(object => {
      if (!object.isMesh) return;
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if (materials.has(material) || !material?.userData.crownfallGroundAlbedoDetail) continue;
        materials.add(material);
        normals.push({ name: material.name, kind: material.userData.crownfallGroundAlbedoDetail.kind,
          photographic: material.userData.crownfallGroundAlbedoDetail.photographic === true,
          hasNormal: !!material.normalMap, normalScale: material.normalScale?.toArray() ?? null });
      }
    });
    return { preview: window.__crownfallEaldholtPreview?.snapshot() ?? null, groundMaterialNormals: normals,
      scope: 'Read-only final live material values; no scene, renderer, input or stored state mutation.' };
  });
  return app.evaluate(() => {
    const storage = {}; let storageError = null;
    try {
      // Include the predecessor key even when absent, and preserve exact strings
      // privately in the Node verifier. The evidence file contains hashes only.
      storage['crownfall.legacy.save'] = localStorage.getItem('crownfall.legacy.save');
      for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index);
        if (key?.startsWith('crownfall.legacy.')) storage[key] = localStorage.getItem(key);
      }
    } catch (error) { storageError = String(error); }
    return {
      url: location.href, preview: window.__crownfallEaldholtPreview?.snapshot() ?? null,
      storage, storageError, visibility: document.visibilityState,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      boot: document.body.dataset.boot ?? null,
      bootStatus: document.getElementById('quest-status')?.textContent ?? null,
    };
  });
};

/** The document/bridge can be ready before World.create registers app systems.
 * Only public, read-only ECS discovery is repeated; mutations are never replayed.
 * Clock/wait injection lets the readiness race be tested without a live runtime. */
export function waitForEaldholtEntities(find, { requirePanel = false, timeoutMs = 90000, now = Date.now, pause = sleep } = {}) {
  const started = now(); let attempts = 0, states = [], panels = [];
  do {
    attempts++;
    states = find({ withComponents: ['CrownfallQuestState'], limit: 5 }).entities;
    assert.ok(states.length <= 1, 'The runtime must not duplicate CrownfallQuestState');
    if (states.length === 1) {
      panels = find({ namePattern: '^House Ealdholt Panel$', limit: 5 }).entities;
      assert.ok(panels.length <= 1, 'The native preview panel must not be duplicated');
      if (!requirePanel || panels.length === 1) return {
        stateIndex: states[0].entityIndex, panelIndex: panels[0]?.entityIndex ?? null,
        requirePanel, attempts, elapsedMs: now() - started,
      };
    }
    if (now() - started >= timeoutMs) break;
    pause(.25);
  } while (true);
  throw Object.assign(Error(`Public application entities were not ready within ${timeoutMs} ms: CrownfallQuestState=${states.length}, House Ealdholt Panel=${panels.length}, panel required=${requirePanel}`), {
    discovery: { requirePanel, attempts, elapsedMs: now() - started, stateCandidates: states, panelCandidates: panels },
  });
}

function options(argv) {
  const allowed = new Set(['--out', '--only', '--reuse', '--capture-file', '--min-world-triangles', '--require-predecessor-save', '--tracking-loss', '--help']);
  const result = { out: 'artifacts/ealdholt-quest', only: 'all', reuse: false, captureFile: null,
    minWorldTriangles: 50000, requirePredecessorSave: false, trackingLoss: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const [flag, inline] = argv[i].split('=', 2);
    if (!allowed.has(flag)) throw Error('Unknown option: ' + flag);
    const value = () => {
      const item = inline ?? argv[++i];
      if (!item || item.startsWith('--')) throw Error('Missing value for ' + flag);
      return item;
    };
    if (flag === '--out') result.out = value();
    else if (flag === '--only') result.only = value();
    else if (flag === '--capture-file') result.captureFile = value();
    else if (flag === '--min-world-triangles') result.minWorldTriangles = Number(value());
    else if (flag === '--reuse') result.reuse = true;
    else if (flag === '--require-predecessor-save') result.requirePredecessorSave = true;
    else if (flag === '--tracking-loss') result.trackingLoss = true;
    else result.help = true;
  }
  if (!(result.minWorldTriangles > 0 && Number.isFinite(result.minWorldTriangles))) throw Error('min-world-triangles must be positive.');
  result.scopes = result.only === 'all' ? [...SCOPES] : [...new Set(result.only.split(','))];
  for (const scope of result.scopes) if (!SCOPES.includes(scope)) throw Error('Unknown --only scope: ' + scope);
  return result;
}

function storageDigest(storage) {
  return Object.fromEntries(Object.keys(storage).sort().map(key => {
    const value = storage[key];
    return [key, value === null ? { present: false } : {
      present: true, utf8Bytes: Buffer.byteLength(value), sha256: createHash('sha256').update(value).digest('hex'),
    }];
  }));
}
function publicObservation(observation) {
  return { state: observation.state, preview: observation.preview, url: observation.url,
    visibility: observation.visibility, reducedMotion: observation.reducedMotion };
}
function signature(observation) {
  const { state: s, preview: p } = observation;
  return JSON.stringify([s.screen, s.modal, s.paused, s.entered, p?.active, p?.view, p?.bannerOrigin,
    p?.chosenBanner, p?.editorPage, p?.inspectionView, p?.yaw, p?.tilt, p?.zoom,
    p?.toolDrawer, p?.editingPart, p?.personId, p?.customizing, p?.infoOpen]);
}

async function main() {
  const opt = options(process.argv.slice(2));
  if (opt.help) {
    console.log(`Run from main-game-vr with a ready managed IWER runtime and browser automation enabled.\n\nnode ${SCRIPT} [--out DIR] [--only ${SCOPES.join(',')}] [--reuse]\n  --capture-file FILE.png       One final runtime capture; no screenshots by default.\n  --require-predecessor-save    Fail if no predecessor save is available for byte-preservation proof.\n  --tracking-loss              Also verify losing both hands pauses until explicit Resume.\n  --min-world-triangles 50000   Recorded drawing floor; never disables the world or changes quality.\n\nDefault: fresh ?ealdholt-preview=1 navigation, real Enter VR, Home -> My Legacy, all scopes.\n--reuse keeps the existing DEV page/session for narrow debugging; it never resets application state.\nGlobal-menu actions use hand rays/pinches; Touch actions use actual SDK index-fingertip presses.\nBoth controllers stay disconnected. Browser Enter VR uses its real browser button; this does not\nprove the Quest system-browser hand gesture. Private atomic verification.partial.json checkpoints\npreserve completed input evidence after interruption; only verification.json establishes a final result.\nNo performance, physical headset comfort, physical fingertip reach or 9/10 visual claim is produced.`);
    return;
  }
  await mkdir(opt.out, { recursive: true });
  const evidencePath = resolve(opt.out, 'verification.json');
  const evidence = { passed: false, fullSuitePassed: false, startedAt: new Date().toISOString(),
    scopes: opt.scopes, skippedScopes: SCOPES.filter(scope => !opt.scopes.includes(scope)),
    profile: { runtime: 'Existing managed IWER browser emulation', physicalHeadset: false,
      input: 'Global-menu actions use hand ray pinch/release; reachable Touch actions use index-fingertip presses through the supported SDK sequence. Both controllers remain disconnected.',
      worldRendering: 'World remains enabled; measured draw statistics accompany each hand action.',
      maxHeadPitchDegrees: 25, minimumSubmittedTriangles: opt.minWorldTriangles, rendererOrQualityMutations: 0, applicationActionBypasses: 0,
      storageWrites: 0, screenshotsByDefault: 0 },
    checks: [], interactions: [], cliRetries: [], observations: {},
    limitations: [
      'IWER interaction results do not prove physical Quest tracking, comfort, performance or arm reach.',
      'Enter VR/re-entry uses the real browser button through public browser interaction; the Quest system-browser hand gesture is not emulated.',
      'The SDK requires an active XR session before hand mode can be selected. Emulator defaults may be present briefly on entry; no controller action is issued or needed.',
      'Render triangle counts evidence submitted geometry, not pixel visibility or a measured headset frame rate.',
      'Touch controls use SDK index-fingertip presses, while global-menu controls use hand rays/pinches. Neither establishes physical Quest fingertip reach.',
    ] };
  const partialPath = resolve(opt.out, 'verification.partial.json');
  function checkpoint(phase, status = 'running') {
    // Only private Node-side evidence is written. An interrupted checkpoint is
    // never a passing final report, and an input-start record is not an ack.
    const finished = status === 'finished';
    const snapshot = { ...evidence, passed: finished && evidence.passed,
      fullSuitePassed: finished && evidence.fullSuitePassed,
      progress: { status, phase, at: new Date().toISOString(), finalReport: finished ? evidencePath : null } };
    const temporary = partialPath + '.' + process.pid + '.tmp';
    writeFileSync(temporary, JSON.stringify(snapshot, null, 2) + '\n', { mode: 0o600 });
    chmodSync(temporary, 0o600);
    renameSync(temporary, partialPath);
  }
  checkpoint('started');
  const bin = existsSync('node_modules/.bin/iwsdk') ? ['node_modules/.bin/iwsdk'] : ['npx', '--no-install', '@iwsdk/cli'];
  function run(args, env = {}, timeout = 120000) {
    for (let attempt = 1; ; attempt++) {
      const child = spawnSync(bin[0], [...bin.slice(1), ...args], {
        encoding: 'utf8', timeout, maxBuffer: 24 * 1024 * 1024, env: { ...process.env, ...env },
      });
      let result;
      try { result = JSON.parse(child.stdout || child.stderr); }
      catch { throw Error(child.error?.message || child.stderr || child.stdout || 'CLI returned no JSON: ' + args.slice(0, 2).join(' ')); }
      if (result.ok) return result.data.result ?? result.data;
      // This refusal is explicitly before dispatch. Never retry outcome_unknown,
      // a browser relaunch or a mutation whose acknowledgement was lost.
      if (result.error?.code !== 'cli_error' || !/Owner probe timed out/.test(result.error?.message ?? '') || attempt >= 3) {
        throw Object.assign(Error(JSON.stringify(result.error)), { sdkError: result.error });
      }
      evidence.cliRetries.push({ command: args.slice(0, 2).join(' '), attempt, reason: 'Owner probe refused before dispatch' });
      sleep(1);
    }
  }
  const cli = (domain, action, input, extra = []) => run([domain, action, ...(input === undefined ? [] : ['--input-json', JSON.stringify(input)]), ...extra]);
  const probe = mode => run(['browser', 'run', SCRIPT, '--timeout', '90000'], { CROWNFALL_EALDHOLT_PROBE: mode }, 120000);
  function waitForApplicationBoot(label) {
    // The command bridge reconnects before World.create finishes. The authored
    // DOM boot marker is safe to read before ECS exists; dispatch no ECS query
    // into that startup interval, where the SDK would time out its owner.
    const started = Date.now(); let attempts = 0, current;
    do {
      current = probe('read'); attempts++;
      assert.notEqual(current.boot, 'failed', label + ': the application reported a boot failure');
      if (current.boot === 'ready') return { label, attempts, elapsedMs: Date.now() - started, boot: current.boot };
      sleep(.25);
    } while (Date.now() - started < 90000);
    throw Error(label + ': World.create did not reach the authored ready marker. Last status: ' + current?.bootStatus);
  }
  let stateIndex = null, panelIndex = null, touchIndex = null, beforeStorage = null, failure = null;
  // The redesigned interface puts real actions on the reachable tray. The far
  // reader retains its stable text IDs; hidden compatibility controls are never
  // selected as interaction evidence.
  const nearActions = new Set(['Home', 'Play', 'Pause', 'Back', 'Resume', 'Exit', 'Recenter',
    'IntroContinue', 'IntroSkip', 'BannerContinue', 'BannerSkip', 'Customize', 'EditBanner',
    'Views', 'People', 'Camera', 'EditClose', 'FieldPrevious', 'FieldNext', 'PartPrevious', 'PartNext',
    'OrbitLeft', 'OrbitRight', 'TiltUp', 'TiltDown', 'ZoomIn', 'ZoomOut', 'ResetView',
    'ConfirmEntry', 'ConfirmBack', 'HouseholdClose', 'SessionRetry', 'Retry']);
  const interactionId = targetId => {
    if (!targetId.startsWith('Ealdholt_') || targetId.startsWith('Ealdholt_Touch')) return targetId;
    const action = targetId.slice('Ealdholt_'.length);
    return nearActions.has(action) || /^(Preset_|Inspect_)/.test(action) ? id('Touch' + action) : targetId;
  };
  const selected = scope => opt.scopes.includes(scope);
  const record = (scope, name, status = 'passed') => {
    evidence.checks.push({ scope, name, status }); console.log(`${status.toUpperCase()} ${scope}: ${name}`);
    checkpoint('scope-completed:' + scope);
  };
  function discover({ requirePanel = false } = {}) {
    try {
      const found = waitForEaldholtEntities(input => cli('ecs', 'find', input), { requirePanel });
      stateIndex = found.stateIndex; panelIndex = found.panelIndex;
      if (requirePanel) {
        const trays = cli('ecs', 'find', { namePattern: '^House Ealdholt Touch Tray$', limit: 5 }).entities;
        assert.equal(trays.length, 1, 'The world-first interface has one actual reachable tray');
        touchIndex = trays[0].entityIndex;
      }
      (evidence.observations.discovery ??= []).push(found);
    } catch (error) {
      const page = probe('read');
      evidence.observations.discoveryFailure = { ...error.discovery, url: page.url, boot: page.boot,
        bootStatus: page.bootStatus, visibility: page.visibility };
      throw error;
    }
  }
  function state() {
    const response = cli('ecs', 'query', { entityIndex: stateIndex, components: ['CrownfallQuestState'] });
    const component = response.components.find(item => item.componentId === 'CrownfallQuestState') ?? response.components[0];
    assert.ok(component?.values, 'The discovered state entity must still be live');
    const keys = ['screen', 'modal', 'paused', 'entered', 'pauseReason', 'legacyLoad', 'leftTracked', 'rightTracked', 'modelReady', 'quality', 'motion'];
    return Object.fromEntries(keys.map(key => [key, component.values[key]]));
  }
  function observe() {
    const result = probe('read');
    assert.equal(result.storageError, null, 'Storage must be readable to establish preservation');
    return { ...result, state: state() };
  }
  function poll(expected, label, timeout = 45000) {
    const deadline = Date.now() + timeout; let value;
    do { value = observe(); if (expected(value)) return value; sleep(.15); } while (Date.now() < deadline);
    throw Error(label + ' was not reached. Last observation: ' + JSON.stringify(publicObservation(value)));
  }
  function inspect(targetId) {
    targetId = interactionId(targetId);
    const owner = targetId.startsWith('Ealdholt_Touch') ? touchIndex : targetId.startsWith('Ealdholt_') ? panelIndex : stateIndex;
    assert.notEqual(owner, null, 'Discover the actual panel before inspecting ' + targetId);
    return cli('ui', 'inspect', { entityIndex: owner, selector: '#' + targetId }).elements[0];
  }
  function handsOnly() {
    const device = cli('xr', 'get-device-state', {});
    assert.equal(device.inputMode, 'hand');
    assert.equal(device.controllers.left.connected, false); assert.equal(device.controllers.right.connected, false);
    return device;
  }
  function prepareHands() {
    cli('xr', 'set-input-mode', { mode: 'hand' });
    for (const device of ['controller-left', 'controller-right']) cli('xr', 'set-connected', { device, connected: false });
    for (const device of ['hand-left', 'hand-right']) cli('xr', 'set-connected', { device, connected: true });
    return handsOnly();
  }
  function look(pitchDegrees = 0) {
    const halfPitch = -pitchDegrees * Math.PI / 360;
    cli('xr', 'set-transform', { device: 'headset', position: { x: 0, y: 1.6, z: 0 },
      orientation: { x: Math.sin(halfPitch), y: 0, z: 0, w: Math.cos(halfPitch) } });
  }
  function drawing(label) {
    const stats = cli('scene', 'render-stats', {});
    assert.ok(stats.triangles >= opt.minWorldTriangles, `${label}: only ${stats.triangles} submitted triangles; world drawing is not established at floor ${opt.minWorldTriangles}`);
    return { calls: stats.calls, triangles: stats.triangles, geometries: stats.geometries, textures: stats.textures, programs: stats.programs };
  }
  function pinch(targetId, expected, { device = 'hand-right', sessionExit = false, timeoutMs = 45000 } = {}) {
    targetId = interactionId(targetId);
    console.log('INPUT ' + targetId);
    handsOnly();
    const target = cli('xr', 'list-targets').targets.find(item => item.name === targetId);
    assert.ok(target, 'An actual visible hand target must exist: ' + targetId);
    const distance = Math.hypot(target.position.x, target.position.y - 1.6, target.position.z);
    // Modest downward gaze follows the panel while keeping the miniature in
    // front. No 88-degree pitch, renderer disable, view-away or quality trick.
    const pitch = Math.max(-15, Math.min(25, Math.atan2(1.6 - target.position.y, Math.hypot(target.position.x, target.position.z)) * 180 / Math.PI));
    look(pitch);
    const near = targetId.startsWith('Ealdholt_Touch');
    if (!near) {
      cli('xr', 'set-transform', { device, anchor: 'target-ray', position: { x: device === 'hand-right' ? .25 : -.25, y: 1.3, z: -.35 } });
      cli('xr', 'look-at', { device, target: target.position });
    }
    const hovered = inspect(targetId);
    assert.ok(hovered?.state.displayed && hovered.state.visible !== false && !hovered.state.disabled && (near || hovered.state.hovered),
      'The actual hand target must be displayed and enabled; distant targets must also be ray-hovered: ' + targetId);
    const before = observe(), expectedBefore = expected(before), renderBefore = drawing(targetId + ' before');
    assert.equal(before.visibility, 'visible', 'The live application remains visible during hand verification');
    const interaction = { id: targetId, device, kind: near ? 'actual index-fingertip press' : 'actual hand ray pinch/release', headPitchDegrees: pitch,
      distanceFromEyeMetres: distance, hovered: hovered.state, renderBefore, before: publicObservation(before),
      ...(near ? {} : { durationSeconds: .2 }), status: 'started', attempts: 1, postconditionTimeoutMs: timeoutMs, startedAt: new Date().toISOString() };
    evidence.interactions.push(interaction);
    checkpoint('input-started:' + targetId);
    try {
      if (near) {
        const press = () => cli('xr', 'run-sequence', { device, body: 'fixed', gaze: 'fixed', idleHand: 'keep', steps: [{ target: targetId, press: {} }] }, ['--timeout', '45000']);
        interaction.pressAcknowledgement = press();
        const contact = interaction.pressAcknowledgement.presses?.[0]?.contactMs;
        if (typeof contact === 'number') interaction.contactMs = contact;
        // The documented long-contact retry is allowed only after observing
        // that the intended action did not occur; never replay an unknown write.
        if (typeof contact === 'number' && contact >= 800 && !expected(observe())) {
          interaction.attempts = 2; interaction.longContactRetry = press();
          const retryContact = interaction.longContactRetry.presses?.[0]?.contactMs;
          if (typeof retryContact === 'number') interaction.retryContactMs = retryContact;
        }
      } else cli('xr', 'select', { device, duration: .2 });
    }
    catch (error) {
      const ended = error.sdkError?.code === 'runtime_command_failed' && error.sdkError?.message === 'The XR session ended.';
      if (!sessionExit || !ended) throw error;
      interaction.acknowledgement = error.sdkError;
    }
    interaction.status = 'acknowledged';
    checkpoint('input-acknowledged:' + targetId);
    const after = poll(expected, 'Hand postcondition for ' + targetId, timeoutMs);
    interaction.after = publicObservation(after);
    if (sessionExit) assert.equal(cli('xr', 'status').sessionActive, false, 'Exit acknowledgement requires an inactive session');
    else interaction.renderAfter = drawing(targetId + ' after');
    assert.ok(!expectedBefore || signature(after) !== signature(before), 'The named effect must actually change after ' + targetId);
    interaction.status = 'passed';
    interaction.completedAt = new Date().toISOString();
    checkpoint('input-completed:' + targetId);
    return after;
  }
  const text = targetId => inspect(targetId)?.text ?? null;
  const previewIs = view => o => o.state.screen === 'legacy' && o.preview?.active && !o.state.paused && o.preview.view === view;
  function ensureHome() {
    let current = observe();
    if (current.state.paused) current = pinch(current.preview?.active ? id('Resume') : 'Btn_Resume', o => !o.state.paused);
    if (current.state.screen === 'onboarding') current = pinch('Btn_SkipVisit', o => o.state.screen === 'home');
    if (current.state.modal) current = pinch('Btn_Cancel', o => !o.state.modal);
    if (current.preview?.active) current = pinch(id('Home'), o => o.state.screen === 'home' && !o.preview?.active);
    else if (current.state.screen !== 'home') current = pinch('Nav_Home', o => o.state.screen === 'home');
    return current;
  }
  function openPreview() {
    const current = observe();
    const fullyReady = o => o.state.screen === 'legacy' && o.preview?.active && o.preview.modelReady && !o.preview.loading && !o.preview.error;
    if (!current.preview?.active) {
      ensureHome();
      // Entering the route hides the menu hero before the lazy village has
      // finished decoding/surface setup. Keep the post-draw proof after actual
      // readiness rather than mistaking that expected loading phase for failure.
      pinch('Home_legacy', fullyReady, { timeoutMs: 90000 });
    }
    const ready = poll(fullyReady, 'Native preview model ready', 90000);
    discover({ requirePanel: true });
    return ready;
  }
  function ensureVillage() {
    let current = openPreview();
    if (current.preview.view === 'intro') current = pinch(id('IntroSkip'), previewIs('village'));
    else if (current.preview.view === 'banner') {
      if (current.preview.customizing) current = pinch(id('EditClose'), o => previewIs('banner')(o) && !o.preview.customizing);
      if (current.preview.chosenBanner) current = pinch(id('BannerContinue'), previewIs('village'));
      else {
        pinch(id('Back'), previewIs('intro'));
        current = pinch(id('IntroSkip'), previewIs('village'));
      }
    }
    return current;
  }
  function openVillageTools(section) {
    const current = ensureVillage();
    if (current.preview.toolDrawer === section) return current;
    return pinch(id(section === 'views' ? 'Views' : 'Camera'), o => previewIs('village')(o) && o.preview.toolDrawer === section);
  }
  function clearOfViewer(observation) {
    const p = observation.preview;
    assert.ok(p.modelReady && Number.isFinite(p.modelRadiusMetres) && Number.isFinite(p.modelDepthMetres));
    assert.ok(p.minimumViewerClearanceMetres >= p.requiredViewerClearanceMetres - .001, 'Full miniature retains its design clearance');
    for (const focus of [p.focusMetres, p.targetFocusMetres]) for (const axis of ['x', 'y', 'z']) assert.ok(Number.isFinite(focus?.[axis]));
  }
  function samePose(a, b) {
    for (const key of ['inspectionView', 'chosenBanner', 'yaw', 'tilt', 'zoom']) assert.equal(a[key], b[key], key + ' must be preserved');
  }
  try {
    // runtime.wait may return when the editor is ready while the app is still
    // booting. Observe the app's own readiness before any browser or hand work.
    const readinessStarted = Date.now();
    let ready = cli('dev', 'status');
    while (!ready.state.browserCommandReady && Date.now() - readinessStarted < 45000) {
      sleep(.25); ready = cli('dev', 'status');
    }
    assert.equal(ready.state.browserCommandReady, true, 'Use an existing command-ready managed browser; this verifier never launches one');
    evidence.observations.managedRuntime = { sessionId: ready.state.session?.sessionId, browserEpoch: ready.state.session?.browser?.lifecycle?.browserEpoch,
      appReadyWaitMs: Date.now() - readinessStarted };
    evidence.observations.initialApplicationBoot = waitForApplicationBoot('Initial application');
    const before = probe('read');
    assert.equal(before.storageError, null, 'Predecessor save bytes must be readable before route navigation');
    beforeStorage = before.storage;
    evidence.observations.storageBefore = storageDigest(beforeStorage);
    if (!opt.reuse) {
      if (cli('xr', 'status').sessionActive) {
        try { cli('xr', 'exit', {}); }
        catch (error) {
          const ended = error.sdkError?.code === 'runtime_command_failed' && error.sdkError?.message === 'The XR session ended.';
          if (!ended || cli('xr', 'status').sessionActive) throw error;
          evidence.observations.setupExitAcknowledgement = error.sdkError;
        }
      }
      evidence.observations.navigation = probe('prepare');
    } else assert.equal(new URL(before.url).searchParams.get('ealdholt-preview'), '1', '--reuse requires the DEV preview route already open');
    evidence.observations.previewApplicationBoot = waitForApplicationBoot('Preview application');
    discover();
    poll(o => o.state.modelReady, 'Real menu sorcerer ready', 90000);
    enterQuestXR(cli);
    poll(o => o.state.entered, 'Browser Enter VR session');
    evidence.observations.initialSession = cli('xr', 'status');
    assert.equal(evidence.observations.initialSession.sessionActive, true);
    // The SDK accepts input-mode commands only after XR starts. Disconnect
    // defaults before the first in-experience action; never issue controller input.
    evidence.observations.inputs = prepareHands(); look(0);
    if (observe().preview?.active) {
      // A narrow --reuse run may resume immediately after a prior loading-phase
      // observation. Wait read-only before using Home/Resume or proving drawing.
      poll(o => o.preview?.active && o.preview.modelReady && !o.preview.loading && !o.preview.error, 'Existing native preview model ready', 90000);
      discover({ requirePanel: true });
    }
    ensureHome();
    const first = openPreview();
    assert.equal(new URL(first.url).searchParams.get('ealdholt-preview'), '1');
    evidence.observations.firstPreview = publicObservation(first);
    assert.equal(first.preview.storageWrites, 0);
    if (selected('entry')) {
      assert.equal(first.preview.view, 'intro', 'Fresh first visit starts with the steward introduction; use no --reuse for this scope');
      assert.equal(first.preview.chosenBanner, false, 'There is no automatic inherited crest');
      pinch(id('IntroContinue'), previewIs('banner'));
      const intro = pinch(id('Back'), previewIs('intro')); assert.equal(intro.preview.chosenBanner, false);
      pinch(id('IntroContinue'), previewIs('banner'));
      record('entry', 'Real Home -> My Legacy opens the steward introduction; initial banner Back returns to the introduction without inventing a crest');
    }
    if (selected('banner')) {
      let current = observe();
      if (current.preview.view === 'intro') current = pinch(id('IntroContinue'), previewIs('banner'));
      else if (current.preview.view === 'village') { openVillageTools('camera'); current = pinch(id('EditBanner'), previewIs('banner')); }
      assert.equal(current.preview.chosenBanner, false, 'The first-design banner scope requires an untouched visit; omit --reuse to start fresh');
      pinch(id('Preset_0'), o => previewIs('banner')(o) && o.preview.chosenBanner);
      assert.equal(observe().preview.customizing, false, 'Choosing a crest leaves the optional editor closed');
      pinch(id('Customize'), o => previewIs('banner')(o) && o.preview.customizing);
      const field = text(id('EditorFieldValue'));
      // A real edit has a UIKit value effect even though chosenBanner stays true.
      const beforeEdit = observe();
      const edit = pinch(id('PartNext'), o => previewIs('banner')(o) && text(id('EditorFieldValue')) !== field);
      assert.equal(edit.preview.chosenBanner, true); assert.equal(beforeEdit.preview.chosenBanner, true);
      pinch(id('EditClose'), o => previewIs('banner')(o) && !o.preview.customizing);
      pinch(id('BannerContinue'), previewIs('village'));
      record('banner', 'A visual crest is selected before opening, changing and closing the optional editor through real near-hand input; the visit remains unsaved');
    }
    if (selected('world-ui')) {
      let current = ensureVillage();
      assert.equal(current.preview.toolDrawer, null, 'The default village has its tools closed');
      openVillageTools('views');
      const destination = current.preview.inspectionView === 'well' ? 'overview' : 'well';
      current = pinch(id('Inspect_' + destination), o => previewIs('village')(o) && o.preview.inspectionView === destination);
      clearOfViewer(current);
      pinch(id('Back'), o => previewIs('village')(o) && o.preview.toolDrawer === null);
      openVillageTools('camera');
      const yaw = observe().preview.yaw;
      pinch(id('OrbitRight'), o => previewIs('village')(o) && o.preview.yaw > yaw);
      pinch(id('Back'), o => previewIs('village')(o) && o.preview.toolDrawer === null);
      record('world-ui', 'Only requested Views and Camera tools open; named view, orbit and closing each drawer use real reachable hand targets');
    }
    if (selected('views')) {
      const current = openVillageTools('views');
      if (current.preview.inspectionView === INSPECTIONS[0]) pinch(id('Inspect_overview'), o => o.preview.inspectionView === 'overview');
      for (const view of INSPECTIONS) {
        const current = pinch(id('Inspect_' + view), o => previewIs('village')(o) && o.preview.inspectionView === view);
        clearOfViewer(current);
        assert.equal(inspect(id('Inspect_' + view))?.state.displayed, true);
      }
      openVillageTools('camera');
      const original = observe().preview;
      pinch(id('OrbitRight'), o => o.preview.yaw > original.yaw);
      const zoom = observe().preview.zoom;
      pinch(id('ZoomIn'), o => o.preview.zoom > zoom);
      const tilt = observe().preview.tilt;
      pinch(id('TiltUp'), o => o.preview.tilt < tilt, { device: 'hand-left' });
      const reset = pinch(id('ResetView'), o => o.preview.yaw === original.yaw && o.preview.tilt === original.tilt && o.preview.zoom === original.zoom);
      clearOfViewer(reset);
      pinch(id('Back'), o => previewIs('village')(o) && o.preview.toolDrawer === null);
      record('views', 'All five named inspections, orbit, zoom, tilt and reset use real hands and retain conservative miniature clearance');
    }
    if (selected('back')) {
      const before = ensureVillage().preview;
      openVillageTools('camera');
      const edit = pinch(id('EditBanner'), previewIs('banner')); assert.equal(edit.preview.bannerOrigin, 'village');
      const returned = pinch(id('Back'), previewIs('village')); samePose(returned.preview, before);
      record('back', 'Edit Banner entered from the village returns to that village and preserves the visit design and view');
    }
    if (selected('pause')) {
      const before = ensureVillage().preview;
      const paused = pinch(id('Pause'), o => o.state.paused && o.preview?.paused);
      const stillPaused = observe();
      assert.equal(stillPaused.preview.environmentTime, paused.preview.environmentTime, 'Cloud and pond active-time clock must stop while paused');
      evidence.observations.environmentPause = { before: before.environmentTime, paused: paused.preview.environmentTime, laterWhilePaused: stillPaused.preview.environmentTime };
      assert.equal(stillPaused.preview.enabledActions.includes('TouchBack'), false, 'Ordinary Back is disabled while paused');
      pinch(id('TouchInfo'), o => o.state.paused && o.preview?.infoOpen);
      pinch(id('Back'), o => o.state.paused && !o.preview?.infoOpen);
      const resumed = pinch(id('Resume'), o => previewIs('village')(o) && !o.preview.paused);
      samePose(resumed.preview, before);
      if (opt.trackingLoss) {
        for (const device of ['hand-left', 'hand-right']) cli('xr', 'set-connected', { device, connected: false });
        poll(o => o.state.paused && !o.state.leftTracked && !o.state.rightTracked, 'Both-hands-loss pause');
        cli('xr', 'set-connected', { device: 'hand-right', connected: true });
        poll(o => o.state.paused && o.state.rightTracked, 'Tracking return keeps explicit pause');
        pinch(id('Resume'), previewIs('village'));
        cli('xr', 'set-connected', { device: 'hand-left', connected: true });
      }
      record('pause', 'Pause, Info and Back remain paused until explicit hand Resume; village and banner are preserved' + (opt.trackingLoss ? '; both-hands loss also requires explicit Resume' : ''));
    }
    if (selected('navigation')) {
      ensureVillage();
      pinch(id('Home'), o => o.state.screen === 'home' && !o.preview?.active);
      openPreview();
      pinch(id('Play'), o => o.state.screen === 'play' && !o.preview?.active);
      pinch('Nav_Home', o => o.state.screen === 'home'); openPreview();
      record('navigation', 'Native Home and Return to Play unwind to actual menu destinations; Home -> My Legacy remains usable');
    }
    if (selected('session')) {
      const before = ensureVillage().preview;
      const model = cli('ecs', 'find', { namePattern: '^House Ealdholt Model$', limit: 5 }).entities;
      pinch(id('Pause'), o => o.state.paused && o.preview?.paused);
      pinch(id('Exit'), o => !o.state.entered, { sessionExit: true });
      enterQuestXR(cli); poll(o => o.state.entered, 'Real Enter VR re-entry');
      assert.equal(cli('xr', 'status').sessionActive, true);
      prepareHands();
      if (observe().state.paused) pinch(id('Resume'), o => !o.state.paused);
      const reentered = poll(previewIs('village'), 'Re-entry retains the native village'); samePose(reentered.preview, before);
      const afterModel = cli('ecs', 'find', { namePattern: '^House Ealdholt Model$', limit: 5 }).entities;
      assert.equal(afterModel.length, 1); assert.equal(model.length, 1);
      assert.equal(afterModel[0].entityIndex, model[0].entityIndex, 'Re-entry retains the cached model clone');
      evidence.observations.reentry = { session: cli('xr', 'status'), beforeModel: model, afterModel };
      record('session', 'One native Exit ends XR and real browser re-entry restores the same visit, view and cached model');
    }
    if (selected('render')) {
      const current = ensureVillage(); clearOfViewer(current);
      assert.equal(current.preview.cloudDrawCalls, 1, 'The native village must own its cloud layer');
      const far = current.preview.farSurround, bridge = far?.localBridge;
      assert.ok(far && far.enabled === false && far.withheld === true && far.mode === 'local-bridge-only',
        'Keep the visually unqualified Native background out of the actual runtime');
      assert.ok(bridge?.completeSolidBoundsRequired);
      assert.equal(current.preview.riverDrawCalls, 3 + current.preview.outerContinuation.drawCalls + bridge.drawCalls,
        'Three river surfaces, preserved outer terrain and the real local bridge remain submitted');
      assert.ok(current.preview.riverTriangles > 0 && current.preview.riverTriangles < 15000);
      assert.equal(current.preview.sheenRoughnessFloorCount, 2, 'Both audited stone materials avoid zero sheen roughness');
      assert.equal(current.preview.waterLookMaterialCount, 2, 'Pond and trough keep their adapted surfaces');
      assert.equal(current.preview.groundAlbedoTextureCount, 6, 'Photographic soil and rock include matched albedo/normal/ORM');
      assert.ok(current.preview.groundAlbedoExtraTextureBytesEstimate < 5 * 1024 * 1024);
      assert.equal(current.preview.foliageDensity?.quality, current.state.quality, 'Authored foliage follows the active comfort quality');
      assert.ok(current.preview.foliageDensity?.familyCount > 1, 'Source foliage and generated woodland remain present');
      if (process.env.CROWNFALL_REQUIRE_POND_PROBE === '1') {
        assert.equal(current.preview.pondProbeStatus, 'bound');
        assert.equal(current.preview.pondProbeMaterialCount, 1, 'Only the verified pond uses the local reflection');
        const texture = current.preview.pondProbeTexture;
        assert.equal(texture?.source, 'asset-manager-hdr');
        assert.equal(texture?.profile, 'quest');
        assert.equal(texture?.width, 512); assert.equal(texture?.height, 256);
        assert.equal(texture?.colorSpace, 'srgb-linear');
        if (process.env.CROWNFALL_EXPECT_POND_MODEL_SHA256) assert.equal(texture?.modelSha256, process.env.CROWNFALL_EXPECT_POND_MODEL_SHA256);
      }
      evidence.observations.render = drawing('Final native village');
      evidence.observations.finalPreview = publicObservation(current);
      record('render', 'The complete native village remains submitted while its real interactive panel is active');
    }
    if (opt.captureFile) {
      ensureVillage(); look(12);
      assert.equal(cli('xr', 'status').sessionActive, true, 'The final runtime capture requires an active XR session');
      await mkdir(dirname(resolve(opt.captureFile)), { recursive: true });
      evidence.observations.capture = { file: resolve(opt.captureFile), metadata: run(['browser', 'run', SCRIPT, '--timeout', '60000'], {
        CROWNFALL_EALDHOLT_PROBE: 'capture', CROWNFALL_EALDHOLT_CAPTURE_FILE: resolve(opt.captureFile),
      }, 75000) };
    }
  } catch (error) { failure = error; evidence.failure = String(error.stack || error); }
  finally {
    // Release supported hand pinch input even after a failed assertion. Do not
    // pair a controller or overwrite a failing application's state for cleanup.
    try {
      if (cli('xr', 'status').sessionActive) {
        evidence.observations.releases = ['hand-left', 'hand-right'].map(device => ({ device,
          result: cli('xr', 'run-sequence', { device, body: 'fixed', gaze: 'fixed', idleHand: 'keep', steps: [{ pinch: 0, duration: .1 }] }) }));
        evidence.observations.finalInputs = handsOnly();
      }
    } catch (error) { evidence.releaseFailure = String(error.message || error); failure ??= error; }
    try {
      const after = probe('read');
      assert.equal(after.storageError, null);
      evidence.observations.storageAfter = storageDigest(after.storage);
      if (beforeStorage) {
        const keys = [...new Set([...Object.keys(beforeStorage), ...Object.keys(after.storage)])];
        const changed = keys.filter(key => beforeStorage[key] !== after.storage[key]);
        evidence.observations.storageComparison = { exactStringComparison: true, unchanged: changed.length === 0, changedKeys: changed,
          predecessorSavePresent: beforeStorage['crownfall.legacy.save'] !== null };
        assert.equal(changed.length, 0, 'Predecessor Legacy storage changed: ' + changed.join(', '));
        const hasPredecessor = beforeStorage['crownfall.legacy.save'] !== null;
        if (opt.requirePredecessorSave) assert.ok(hasPredecessor, 'A real predecessor save is required; this verifier never seeds or overwrites one');
        if (selected('storage')) record('storage', hasPredecessor ? 'Every predecessor save string is byte-for-byte unchanged' : 'No predecessor save was present; storage remained unchanged, existing-save preservation is unexercised', hasPredecessor ? 'passed' : 'limited');
      }
      evidence.observations.console = cli('browser', 'logs', { count: 30 });
    } catch (error) { evidence.storageOrConsoleFailure = String(error.stack || error); failure ??= error; }
    evidence.passed = failure === null;
    evidence.fullSuitePassed = evidence.passed && opt.scopes.length === SCOPES.length && evidence.checks.every(check => check.status === 'passed');
    evidence.completedAt = new Date().toISOString();
    await writeFile(evidencePath, JSON.stringify(evidence, null, 2) + '\n', { mode: 0o600 });
    chmodSync(evidencePath, 0o600);
    checkpoint('completed', 'finished');
    console.log(JSON.stringify({ passed: evidence.passed, fullSuitePassed: evidence.fullSuitePassed, evidence: evidencePath }));
  }
  if (failure) { console.error(failure.message || failure); process.exitCode = 1; }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
