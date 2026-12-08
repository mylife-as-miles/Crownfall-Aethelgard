// Actual-input QA only. A coordinator must grant this script the sole Native
// runtime/GPU lease. It never starts a browser, changes quality/source/HDR/head
// pose, invokes app actions, or seeds a save. Default cleanup removes only the
// test-created keys whose complete bytes still match its verified results.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { enterQuestXR } from './enter-quest.mjs';
import { waitForEaldholtEntities } from './verify-ealdholt-preview.mjs';

const SCRIPT = 'scripts/verify-ealdholt-inherited.mjs';
const SLOT = 'crownfall.legacy.aethelgard.inherited-session';
const ORIGINAL = 'crownfall.legacy.save';
const ARCHIVE = 'crownfall.legacy.pre-aethelgard.archive';
const PREFIX = SLOT + '.predecessor.';
const SCOPES = ['entry', 'banner', 'confirm', 'people', 'navigation', 'reload', 'pause', 'clearance', 'recovery'];
const DEFAULT_SCOPES = SCOPES.filter(scope => scope !== 'recovery');
const id = value => 'Ealdholt_' + value;
const pause = seconds => spawnSync('sleep', [String(seconds)]);
const hash = value => createHash('sha256').update(value).digest('hex');
const owns = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const permittedNewKey = key => key === SLOT || key === ARCHIVE || new RegExp('^' + PREFIX.replaceAll('.', '\\.') + '[1-9][0-9]*$').test(key);

// The only browser mutations outside actual input are explicit route navigation
// and byte-conditional cleanup of this run's newly created keys under the same
// public Web Lock as the inherited store. All observations are read-only.
export default async ({ frame, page }) => {
  const app = frame ?? page.mainFrame();
  if (process.env.CROWNFALL_INHERITED_PROBE === 'prepare') {
    const url = new URL(app.url()); url.search = '?ealdholt-house=1';
    await app.goto(url.href, { waitUntil: 'load' });
    return { url: app.url(), navigationOnly: true };
  }
  if (process.env.CROWNFALL_INHERITED_PROBE === 'cleanup') {
    const request = JSON.parse(process.env.CROWNFALL_INHERITED_CLEANUP ?? '{}');
    return app.evaluate(async ({ expected, preexisting }) => {
      const allowed = key => key === 'crownfall.legacy.aethelgard.inherited-session'
        || key === 'crownfall.legacy.pre-aethelgard.archive'
        || /^crownfall\.legacy\.aethelgard\.inherited-session\.predecessor\.[1-9][0-9]*$/.test(key);
      if (!navigator.locks?.request) return { refused: 'The shared cleanup lock is unavailable.', removed: [], retainedChanged: [] };
      return navigator.locks.request('crownfall.legacy.inherited-and-archives', { mode: 'exclusive' }, () => {
        const removed = [], retainedChanged = [];
        for (const [key, bytes] of Object.entries(expected)) {
          if (!allowed(key) || preexisting.includes(key) || typeof bytes !== 'string') throw Error('Cleanup cannot target an existing or unrelated key.');
          if (localStorage.getItem(key) !== bytes) { retainedChanged.push(key); continue; }
          localStorage.removeItem(key); removed.push(key);
        }
        return { removed, retainedChanged, refused: null };
      });
    }, request);
  }
  return app.evaluate(() => {
    const storage = { 'crownfall.legacy.save': null, 'crownfall.legacy.aethelgard.inherited-session': null };
    let storageError = null;
    try {
      for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index);
        if (key?.startsWith('crownfall.legacy.') || key?.startsWith('crownfall.estate.')) storage[key] = localStorage.getItem(key);
      }
    } catch (error) { storageError = String(error); }
    return { url: location.href, storage, storageError, visibility: document.visibilityState,
      preview: window.__crownfallEaldholtPreview?.snapshot() ?? null };
  });
};

/** Independent enumeration of every corner, using the actual interpolated pose
 * reported after drawing. No source corners or terrain extents are omitted. */
export function verifyActualClearance(p) {
  assert.equal(p.clearanceMethod, 'complete-aabb-current-pose');
  const bounds = p.completeMiniatureSolidBoundsMetres;
  assert.ok(bounds, 'The current complete solid AABB must be observable.');
  for (const axis of ['x', 'y', 'z']) {
    assert.ok(Number.isFinite(bounds.min[axis]) && Number.isFinite(bounds.max[axis]) && bounds.min[axis] <= bounds.max[axis]);
    assert.ok(Number.isFinite(p.focusMetres[axis]));
  }
  for (const key of ['actualYawRadians', 'actualTiltDeltaRadians', 'actualZoom', 'presentationTiltRadians', 'modelDepthMetres', 'modelForwardSupportMetres', 'minimumViewerClearanceMetres']) assert.ok(Number.isFinite(p[key]), key);
  assert.ok(p.actualZoom > 0);
  const pitch = p.presentationTiltRadians + p.actualTiltDeltaRadians;
  let maximum = -Infinity, radius = 0;
  for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) for (const z of [bounds.min.z, bounds.max.z]) {
    const dx = x - p.focusMetres.x, dy = y - p.focusMetres.y, dz = z - p.focusMetres.z;
    radius = Math.max(radius, Math.hypot(dx, dy, dz));
    const yawZ = -Math.sin(p.actualYawRadians) * dx + Math.cos(p.actualYawRadians) * dz;
    maximum = Math.max(maximum, p.actualZoom * (Math.sin(pitch) * dy + Math.cos(pitch) * yawZ));
  }
  const clearance = p.modelDepthMetres - maximum;
  assert.ok(Math.abs(radius - p.modelRadiusMetres) < 1e-6, 'Complete runtime bounds must also reproduce the observed full radius.');
  assert.ok(Math.abs(maximum - p.modelForwardSupportMetres) < 1e-6, 'Actual support must match the independent maximum of all eight corners.');
  assert.ok(Math.abs(clearance - p.minimumViewerClearanceMetres) < 1e-6);
  assert.ok(p.requiredViewerClearanceMetres >= .75 && clearance >= p.requiredViewerClearanceMetres - 1e-6, 'The complete current pose must retain at least 0.75 m clearance.');
  return { cornerCount: 8, maximumForwardMetres: maximum, radiusMetres: radius, depthMetres: p.modelDepthMetres, clearanceMetres: clearance,
    boundsMetres: bounds, actualYawRadians: p.actualYawRadians, actualPitchRadians: pitch, actualZoom: p.actualZoom };
}

/** Never widen cleanup ownership from an unverified final observation. */
export function conditionalCleanupPlan(before, expected) {
  return Object.fromEntries(Object.entries(expected).filter(([key, bytes]) => permittedNewKey(key)
    && (!owns(before, key) || before[key] === null) && typeof bytes === 'string'));
}

function options(argv) {
  const result = { out: 'artifacts/ealdholt-inherited', scopes: [...DEFAULT_SCOPES], fingertip: true, keepFixtureLabel: null, help: false };
  for (let index = 0; index < argv.length; index++) {
    const [flag, inline] = argv[index].split('=', 2);
    const value = () => { const item = inline ?? argv[++index]; if (!item || item.startsWith('--')) throw Error('Missing value for ' + flag); return item; };
    if (flag === '--out') result.out = value();
    else if (flag === '--only') result.scopes = [...new Set(value().split(','))];
    else if (flag === '--no-fingertip') result.fingertip = false;
    else if (flag === '--keep-fixture-label') result.keepFixtureLabel = value();
    else if (flag === '--help') result.help = true;
    else throw Error('Unknown option: ' + flag);
  }
  for (const scope of result.scopes) if (!SCOPES.includes(scope)) throw Error('Unknown scope: ' + scope);
  if (result.scopes.includes('recovery') && result.scopes.length !== 1) throw Error('Recovery is a separate --only recovery case; no fault fixture is seeded.');
  return result;
}

const digest = storage => Object.fromEntries(Object.entries(storage).sort(([a], [b]) => a.localeCompare(b)).map(([key, bytes]) => [key,
  bytes === null ? { present: false } : { present: true, utf8Bytes: Buffer.byteLength(bytes), sha256: hash(bytes) }]));
const publicState = o => ({ state: o.state, preview: o.preview, url: o.url, visibility: o.visibility });
const signature = o => JSON.stringify([o.state.screen, o.state.paused, o.state.entered, o.preview?.view, o.preview?.overlay,
  o.preview?.chosenBanner, o.preview?.sessionSaved, o.preview?.sessionBusy, o.preview?.sessionError, o.preview?.recordedChoices, o.storage[SLOT]]);

async function main() {
  const opt = options(process.argv.slice(2));
  if (opt.help) {
    console.log(`Run only with the coordinator's sole Native GPU lease and an existing command-ready managed IWER browser.\nnode ${SCRIPT} [--out DIR] [--only ${SCOPES.join(',')}] [--no-fingertip]\nDefault: ${DEFAULT_SCOPES.join(',')}. Select a narrow --only scope after a correction.\nAn occupied inherited slot is always refused. Required setup uses actual UI; no saves are seeded.\nOne input retry total is allowed only if the first attempt left state and bytes unchanged.\nRecovery is a separate naturally observed error case; no corrupt fixture is written.\nDefault cleanup removes only matching new keys. --keep-fixture-label TEXT may retain a verified, explicitly labeled QA fixture for the owner's later capture; its exact hashes are recorded.\nNo capture, quality/source/HDR/head/camera mutation, physical comfort or performance claim.`);
    return;
  }
  await mkdir(opt.out, { recursive: true });
  const evidence = { passed: false, fullSuitePassed: false, fixture: { intent: 'Temporary Ealdholt QA session through actual input only.', ownershipVerified: false, retainedLabel: null },
    startedAt: new Date().toISOString(), scopes: opt.scopes, checks: [], interactions: [], observations: {}, setupWarnings: [],
    limitations: ['Managed IWER emulation does not prove physical Quest performance, tracking, comfort or arm reach.',
      'Draw counts prove geometry submission, not pixel visibility.', 'Fault injection is not performed on the managed profile.'],
    profile: { runtime: 'Existing managed IWER', physicalHeadset: false, headOrCameraMutations: 0, qualityOrSourceOrHDRMutations: 0,
      applicationActionBypasses: 0, consoleCleanClaim: false, maximumInputRetries: 1 } };
  const selected = scope => opt.scopes.includes(scope);
  const bin = existsSync('node_modules/.bin/iwsdk') ? ['node_modules/.bin/iwsdk'] : ['npx', '--no-install', '@iwsdk/cli'];
  let stateIndex = null, panelIndex = null, touchIndex = null, before = null, firstProfile = null, failure = null, retryUsed = false, fixtureOwned = false;
  const expectedCreated = {};
  function run(args, env = {}, timeout = 120000) {
    const child = spawnSync(bin[0], [...bin.slice(1), ...args], { encoding: 'utf8', timeout, maxBuffer: 24 * 1024 * 1024, env: { ...process.env, ...env } });
    let response;
    try { response = JSON.parse(child.stdout || child.stderr); }
    catch { throw Error(child.error?.message || 'CLI returned no JSON for ' + args.slice(0, 2).join(' ')); }
    if (!response.ok) throw Object.assign(Error(JSON.stringify(response.error)), { sdkError: response.error });
    return response.data.result ?? response.data;
  }
  const cli = (domain, action, input, extra = []) => run([domain, action, ...(input === undefined ? [] : ['--input-json', JSON.stringify(input)]), ...extra]);
  const probe = (mode = 'read', extra = {}) => run(['browser', 'run', SCRIPT, '--timeout', '90000'], { CROWNFALL_INHERITED_PROBE: mode, ...extra });
  const record = (scope, name, status = 'passed') => { evidence.checks.push({ scope, name, status }); console.log(`${status.toUpperCase()} ${scope}: ${name}`); };
  function discover(requirePanel = false) {
    const found = waitForEaldholtEntities(input => cli('ecs', 'find', input), { requirePanel });
    stateIndex = found.stateIndex; panelIndex = found.panelIndex;
    const trays=cli('ecs','find',{namePattern:'^House Ealdholt Touch Tray$',limit:5}).entities;
    assert.ok(trays.length<=1,'The inherited near tray must not be duplicated.');
    if(requirePanel)assert.equal(trays.length,1,'Inherited mode requires its actual near tray.');
    touchIndex=trays[0]?.entityIndex??null;return found;
  }
  function observe() {
    const result = probe(); assert.equal(result.storageError, null, 'Storage must be readable for exact preservation proof.');
    const query = cli('ecs', 'query', { entityIndex: stateIndex, components: ['CrownfallQuestState'] });
    const values = (query.components.find(item => item.componentId === 'CrownfallQuestState') ?? query.components[0])?.values;
    assert.ok(values);
    return { ...result, state: Object.fromEntries(['screen', 'modal', 'paused', 'entered', 'quality', 'motion', 'modelReady', 'leftTracked', 'rightTracked'].map(key => [key, values[key]])) };
  }
  function poll(predicate, label, timeout = 45000) {
    const deadline = Date.now() + timeout; let current;
    do { current = observe(); if (predicate(current)) return current; pause(.15); } while (Date.now() < deadline);
    throw Error(label + ' not reached; last public state=' + JSON.stringify(publicState(current)));
  }
  const inspect = name => cli('ui', 'inspect', { entityIndex: name.startsWith('Ealdholt_Touch') && name!=='Ealdholt_TouchHint' ? touchIndex : name.startsWith('Ealdholt_') ? panelIndex : stateIndex, selector: '#' + name }).elements[0];
  function hands() {
    const result = cli('xr', 'get-device-state', {});
    assert.equal(result.inputMode, 'hand');
    assert.equal(result.controllers.left.connected, false); assert.equal(result.controllers.right.connected, false);
    assert.equal(cli('xr', 'status').sessionActive, true); return result;
  }
  function prepareHands() {
    cli('xr', 'set-input-mode', { mode: 'hand' });
    for (const device of ['controller-left', 'controller-right']) cli('xr', 'set-connected', { device, connected: false });
    for (const device of ['hand-left', 'hand-right']) cli('xr', 'set-connected', { device, connected: true });
    return hands();
  }
  function profile(o) {
    assert.equal(o.state.quality, 'medium', 'This gate requires the existing Medium profile; it never lowers quality.');
    const p = o.preview;
    if (!p?.modelReady) return;
    assert.equal(p.mode, 'inherited'); assert.equal(p.pondProbeStatus, 'bound', 'The configured HDR must remain bound.');
    const identity = { source: p.pondProbeTexture?.source, profile: p.pondProbeTexture?.profile,
      modelSha256: p.pondProbeTexture?.modelSha256, width: p.pondProbeTexture?.width, height: p.pondProbeTexture?.height,
      colorSpace: p.pondProbeTexture?.colorSpace, cloudDrawCalls: p.cloudDrawCalls, riverDrawCalls: p.riverDrawCalls,
      waterMaterials: p.waterLookMaterialCount, groundTextures: p.groundAlbedoTextureCount,
      completeBoundsMetres: p.completeMiniatureSolidBoundsMetres };
    assert.equal(identity.source, 'asset-manager-hdr'); assert.equal(identity.profile, 'quest'); assert.ok(identity.modelSha256);
    if (firstProfile) assert.deepEqual(identity, firstProfile, 'Source/HDR identity and complete adapted surfaces remain unchanged.');
    else firstProfile = identity;
  }
  function drawing(o, label) {
    profile(o);
    const stats = cli('scene', 'render-stats', {});
    const floor = o.preview?.active && o.preview.modelReady ? 50000 : 1;
    assert.ok(stats.triangles >= floor, `${label}: world submission is below ${floor} triangles.`);
    const sample = { calls: stats.calls, triangles: stats.triangles, geometries: stats.geometries, textures: stats.textures };
    if (o.preview?.active && o.preview.modelReady) sample.clearance = verifyActualClearance(o.preview);
    return sample;
  }
  function input(name, predicate, { fingertip = false, sessionExit = false, timeout = 45000 } = {}) {
    const near=name.startsWith('Ealdholt_Touch')&&name!=='Ealdholt_TouchHint';
    if(near&&opt.fingertip)fingertip=true;
    const devices=hands();
    const target = cli('xr', 'list-targets').targets.find(item => item.name === name);
    assert.ok(target, 'Visible actual target required: ' + name);
    let device='hand-right';
    if(near){
      const q=devices.headset.orientation,eye=devices.headset.position;
      const right={x:1-2*(q.y*q.y+q.z*q.z),y:2*(q.x*q.y+q.z*q.w),z:2*(q.x*q.z-q.y*q.w)};
      if((target.position.x-eye.x)*right.x+(target.position.y-eye.y)*right.y+(target.position.z-eye.z)*right.z<-.001)device='hand-left';
    }
    cli('xr', 'set-transform', { device, anchor: 'target-ray', position: { x: device==='hand-left'?-.25:.25, y: 1.3, z: near ? -.10 : -.35 } });
    cli('xr', 'look-at', { device, target: target.position });
    const hovered = inspect(name);
    assert.ok(hovered?.state.displayed && hovered.state.visible !== false && !hovered.state.disabled && (fingertip || hovered.state.hovered), 'Enabled target must be actually addressable: ' + name);
    const start = observe(); assert.equal(start.visibility, 'visible');
    const item = { id: name, device, targetPosition: target.position, inputProjection: { fov:devices.fov,stereoEnabled:devices.stereoEnabled }, kind: fingertip ? 'actual SDK fingertip press' : 'actual hand ray pinch/release', before: publicState(start), drawBefore: drawing(start, name), attempts: [] };
    evidence.interactions.push(item);
    for (let attempt = 0; attempt < 2; attempt++) {
      let response = null;
      try {
        response = fingertip
          ? cli('xr', 'run-sequence', { device, body: 'fixed', gaze: 'fixed', idleHand: 'keep', steps: [{ target: name, press: {} }] }, ['--timeout', '45000'])
          : cli('xr', 'select', { device, duration: attempt ? .3 : .2 });
      } catch (error) {
        const ended = error.sdkError?.message === 'The XR session ended.';
        if (!sessionExit || !ended) throw error;
        evidence.setupWarnings.push({ action: name, acknowledgement: error.sdkError });
      }
      const attemptRecord = { attempt: attempt + 1, contactMs: response?.presses?.[0]?.contactMs ?? null };
      item.attempts.push(attemptRecord);
      let current;
      try { current = poll(predicate, 'Actual input ' + name, timeout); }
      catch (error) {
        current = observe();
        evidence.firstInputFailure ??= { id: name, attempt: attempt + 1, reason: error.message, observation: publicState(current) };
        if (attempt || retryUsed || signature(current) !== signature(start)) throw error;
        retryUsed = true; continue; // One unchanged-state retry, never a coordinate sweep.
      }
      item.after = publicState(current);
      if (!sessionExit) item.drawAfter = drawing(current, name + ' after');
      else assert.equal(cli('xr', 'status').sessionActive, false);
      if (fingertip) {
        const verified = Number.isFinite(attemptRecord.contactMs) && attemptRecord.contactMs < 800;
        item.fingertipTimingVerified = verified;
        if (!verified) evidence.limitations.push(name+': SDK fingertip input changed state, but contact timing was unavailable or >=800 ms; this target does not qualify as a timed press.');
      }
      return current;
    }
    throw Error('Input retry budget exhausted: ' + name);
  }
  const view = name => o => o.state.screen === 'legacy' && o.preview?.active && !o.state.paused && o.preview.view === name;
  const overlay = name => o => o.state.screen === 'legacy' && o.preview?.active && !o.state.paused && o.preview.overlay === name;
  function home() {
    let current = observe();
    if (current.state.paused) current = input(current.preview?.active ? id('Resume') : 'Btn_Resume', o => !o.state.paused);
    if (current.state.screen === 'onboarding') current = input('Btn_SkipVisit', o => o.state.screen === 'home');
    if (current.state.modal) current = input('Btn_Cancel', o => !o.state.modal);
    if (current.preview?.active) return input(id('Home'), o => o.state.screen === 'home' && !o.preview?.active);
    if (current.state.screen !== 'home') current = input('Nav_Home', o => o.state.screen === 'home');
    return current;
  }
  function open() {
    home();
    const ready = input('Home_legacy', o => o.preview?.active && o.preview.modelReady && !o.preview.loading && !o.preview.error, { timeout: 90000 });
    discover(true); profile(ready); return ready;
  }
  function unchangedOriginals(storage) {
    // Boolean assertions deliberately keep private source bytes out of failures.
    for (const [key, bytes] of Object.entries(before)) if (bytes !== null) assert.ok(storage[key] === bytes, 'Existing bytes changed: ' + key);
    assert.ok(storage[ORIGINAL] === before[ORIGINAL], 'Original save bytes changed.');
  }
  function unchangedAll(storage) { assert.ok(JSON.stringify(digest(storage)) === JSON.stringify(digest(before)), 'The complete Legacy/estate key set must be unchanged before confirmation.'); }
  function claimEntry(o, started) {
    const bytes = o.storage[SLOT]; assert.equal(typeof bytes, 'string');
    const saved = JSON.parse(bytes);
    assert.equal(saved.kind, 'inherited-aethelgard'); assert.equal(saved.house.id, 'house-ealdholt');
    assert.equal(saved.house.nationId, 'aethelgard'); assert.equal(saved.house.origin, 'inherited');
    assert.equal(saved.entry.type, 'inherited-entry'); assert.equal(saved.banner.confirmed, true);
    assert.equal(saved.choices.length, 0); assert.equal(saved.cast.length, 3);
    assert.ok(Date.parse(saved.entry.at) >= started - 1000 && Date.parse(saved.entry.at) <= Date.now() + 1000, 'Only this actual-input entry may be claimed as the temporary fixture.');
    // Establish this entry's ownership before later preservation assertions;
    // their failure must not strand a known matching temporary session.
    expectedCreated[SLOT] = bytes; fixtureOwned = true; evidence.fixture.ownershipVerified = true;
    unchangedOriginals(o.storage);
    if (before[ORIGINAL] !== null) assert.ok(Object.entries(o.storage).some(([key, value]) => (key === ARCHIVE || key.startsWith(PREFIX)) && value === before[ORIGINAL]), 'Exact predecessor bytes must have a verified archive.');
    for (const [key, value] of Object.entries(o.storage)) if ((!owns(before, key) || before[key] === null) && permittedNewKey(key) && value !== null) {
      assert.ok(key === SLOT || value === before[ORIGINAL], 'New archive must copy the exact observed predecessor.'); expectedCreated[key] = value;
    }
  }
  function ensureBanner() {
    let current = observe();
    if (current.preview.view === 'intro') current = input(id('IntroContinue'), view('banner'));
    assert.equal(current.preview.view, 'banner');
    if (!current.preview.chosenBanner) current = input(id('Preset_0'), o => view('banner')(o) && o.preview.chosenBanner);
    return current;
  }
  function ensureSaved() {
    if (observe().preview.sessionSaved) { assert.ok(fixtureOwned, 'An unowned saved session cannot be used as a fixture.'); return observe(); }
    ensureBanner();
    if (observe().preview.overlay !== 'confirm') input(id('BannerContinue'), overlay('confirm'));
    const started = Date.now();
    const saved = input(id('TouchConfirmEntry'), o => view('village')(o) && o.preview.sessionSaved && !o.preview.sessionBusy && !o.preview.sessionError);
    claimEntry(saved, started); return saved;
  }
  function reload() {
    if (cli('xr', 'status').sessionActive) {
      try { cli('xr', 'exit', {}); } catch (error) { if (error.sdkError?.message !== 'The XR session ended.' || cli('xr', 'status').sessionActive) throw error; evidence.setupWarnings.push({ action: 'reload setup XR exit', acknowledgement: error.sdkError }); }
    }
    evidence.observations.navigation = probe('prepare'); discover();
    poll(o => o.state.modelReady, 'Menu source ready before XR', 90000); enterQuestXR(cli); prepareHands();
    poll(o => o.state.entered, 'Active XR after real Enter VR'); return open();
  }
  try {
    const ready = cli('dev', 'status'); assert.equal(ready.state.browserCommandReady, true, 'The QA owner must supply an existing ready runtime.');
    evidence.observations.managedRuntime = { sessionId: ready.state.session?.sessionId, browserEpoch: ready.state.session?.browser?.lifecycle?.browserEpoch };
    const original = probe(); assert.equal(original.storageError, null); before = original.storage;
    assert.ok(before[SLOT] === null, 'Refusing the occupied inherited slot; the harness never replaces a user or previous fixture session.');
    evidence.observations.storageBefore = digest(before);
    let current = reload(); assert.equal(new URL(current.url).searchParams.get('ealdholt-house'), '1');
    assert.equal(current.preview.mode, 'inherited'); assert.equal(current.preview.sessionSaved, false);
    assert.ok(current.storage[SLOT] === null, 'Opening the route must not create an inherited save.'); unchangedOriginals(current.storage);
    evidence.observations.initialProfile = { quality: current.state.quality, sourceAndHDR: firstProfile, xrActive: cli('xr', 'status').sessionActive };
    if (selected('recovery')) {
      if (current.preview.sessionError) {
        input(id('SessionRetry'), o => o.preview?.overlay === 'session-error' || o.preview?.sessionError === null);
        unchangedOriginals(observe().storage);
        input(id('Home'), o => o.state.screen === 'home'); open();
        input(id('Play'), o => o.state.screen === 'play');
        record('recovery', 'Naturally observed safe error retained original bytes and kept retry/Home/Play reachable.');
      } else record('recovery', 'No natural storage error was present; no fault fixture or corrupt user write was introduced.', 'unexercised');
      if (opt.scopes.length === 1) return;
    }
    assert.equal(current.preview.sessionError, null, 'Happy-path scopes require a functioning locked store.');
    if (selected('entry')) {
      assert.equal(current.preview.view, 'intro'); assert.equal(current.preview.chosenBanner, false);
      input(id('IntroContinue'), view('banner')); input(id('Back'), view('intro'));
      unchangedAll(observe().storage); record('entry', 'Actual steward introduction and Back preserve absent inherited slot and existing bytes.');
    }
    if (selected('banner')) {
      current = ensureBanner();
      const old = inspect(id('Value_field0'))?.text;
      input(id('PartNext_field0'), o => view('banner')(o) && inspect(id('Value_field0'))?.text !== old);
      unchangedAll(observe().storage); record('banner', 'A preset and custom field edit use actual hand input without saving.');
    }
    if (selected('confirm')) {
      ensureBanner(); input(id('BannerContinue'), overlay('confirm'));
      unchangedAll(observe().storage);
      input(id('TouchConfirmBack'), o => view('banner')(o) && o.preview.overlay === null);
      unchangedAll(observe().storage);
      ensureSaved(); record('confirm', 'Explicit confirmation cancellation is zero-write; commit creates a separate entry and exact predecessor archive.');
    }
    if (opt.scopes.some(scope => ['people', 'navigation', 'reload', 'pause', 'clearance'].includes(scope))) ensureSaved();
    if (selected('people')) {
      input(id('EditBanner'), overlay('household'));
      const people = new Set();
      for (let index = 0; index < 3; index++) {
        const roleLabel = inspect(id('TouchPerson_' + index + '_Label'))?.text;
        assert.ok(roleLabel);
        input(id('TouchPerson_' + index), o => overlay('household')(o)
          && inspect(id('HouseholdSpeaker'))?.text === roleLabel && inspect(id('HouseholdPrompt'))?.state.displayed);
        assert.equal(inspect(id('HouseholdSpeaker'))?.text, roleLabel);
        const previous = JSON.parse(expectedCreated[SLOT]); const count = previous.choices.length;
        const option = id('TouchOption_' + (index % 2));
        const after = input(option, o => overlay('household')(o) && o.preview.recordedChoices === count + 1 && !o.preview.sessionBusy && !o.preview.sessionError,
          { fingertip: opt.fingertip });
        const saved = JSON.parse(after.storage[SLOT]);
        assert.equal(saved.choices.length, count + 1); assert.deepEqual(saved.choices.slice(0, count), previous.choices);
        assert.deepEqual(saved.house, previous.house); assert.deepEqual(saved.banner, previous.banner); assert.deepEqual(saved.entry, previous.entry);
        assert.deepEqual(saved.cast.map(person => person.id), previous.cast.map(person => person.id));
        // This verified continuation belongs to the same actual-input fixture,
        // even if a later role/acknowledgement assertion exposes a product bug.
        expectedCreated[SLOT] = after.storage[SLOT];
        const recorded = saved.choices.at(-1); assert.equal(recorded.personIds.length, 1); assert.ok(!people.has(recorded.personIds[0])); people.add(recorded.personIds[0]);
        unchangedOriginals(after.storage);
        assert.equal(inspect(id('HouseholdResponse'))?.state.displayed, true, 'Saved player response and verified acknowledgement are displayed.');
        for (const number of [0, 1]) assert.equal(inspect(id('TouchOption_' + number))?.state.displayed, false, 'A recorded decision is not offered again.');
        const unchanged=JSON.stringify(digest(after.storage));
        input(id('TouchFollowup'),o=>overlay('household')(o)&&o.preview.followupOpen===true);
        assert.equal(inspect(id('HouseholdQuestion'))?.state.displayed,true,'The optional question is shown with the reply.');
        assert.equal(JSON.stringify(digest(observe().storage)),unchanged,'Reading the optional question/reply never writes.');
        input(id('TouchFollowup'),o=>overlay('household')(o)&&o.preview.followupOpen===false);
        assert.equal(JSON.stringify(digest(observe().storage)),unchanged,'Closing the optional reply never writes.');
      }
      assert.equal(people.size, 3);
      input(id('TouchClose'), o => view('village')(o) && o.preview.overlay === null);
      input(id('EditBanner'), overlay('household'));
      assert.equal(observe().preview.recordedChoices, 3); assert.equal(inspect(id('TouchOption_0'))?.state.displayed, false);
      input(id('TouchClose'), o => view('village')(o) && o.preview.overlay === null);
      const required=['TouchPerson_0','TouchPerson_1','TouchPerson_2','TouchOption_0','TouchOption_1','TouchClose','TouchFollowup'];
      const timed=required.every(name=>evidence.interactions.some(item=>item.id===id(name)&&item.fingertipTimingVerified));
      record('people', 'All three roles persist independent once-only choices and acknowledge them after reopening.');
      record('people', timed ? 'Every household near target has actual fixed-body SDK fingertip input below800ms; optional questions preserve exact saved bytes.' : 'Every household near target is not yet qualified below800ms; actual ray/press results are recorded.', timed ? 'passed' : 'limited');
    }
    if (selected('navigation')) {
      const bytes = expectedCreated[SLOT]; home(); open(); assert.ok(observe().storage[SLOT] === bytes, 'Home and re-entry retain exact saved bytes.');
      input(id('Play'), o => o.state.screen === 'play' && !o.preview?.active); home(); open();
      input(id('Exit'), o => !o.state.entered, { sessionExit: true }); enterQuestXR(cli); prepareHands();
      poll(o => o.state.entered, 'XR re-entry'); if (observe().state.paused) input(id('Resume'), o => !o.state.paused);
      assert.ok(observe().storage[SLOT] === bytes, 'XR re-entry retains exact saved bytes.'); record('navigation', 'Home, route re-entry, Play, actual XR Exit and real browser re-entry preserve the saved session.');
    }
    if (selected('reload')) {
      const bytes = expectedCreated[SLOT]; current = reload(); assert.ok(current.storage[SLOT] === bytes, 'Reload retains exact saved bytes.');
      assert.equal(current.preview.view, 'village'); assert.equal(current.preview.sessionSaved, true);
      input(id('EditBanner'), overlay('household'));
      if (selected('people')) { assert.equal(current.preview.recordedChoices, 3); assert.equal(inspect(id('TouchOption_0'))?.state.displayed, false); }
      input(id('TouchClose'), o => view('village')(o) && !o.preview.overlay);
      record('reload', 'Fresh page load restores the fixed banner and saved choices without entry or archive writes.');
    }
    if (selected('pause')) {
      const bytes = expectedCreated[SLOT]; const stopped = input(id('Pause'), o => o.state.paused && o.preview?.paused);
      assert.equal(observe().preview.environmentTime, stopped.preview.environmentTime);
      input(id('Resume'), o => view('village')(o) && !o.state.paused); assert.ok(observe().storage[SLOT] === bytes, 'Pause/Resume retains exact saved bytes.');
      record('pause', 'Actual Pause and Resume stop the active-time environment clock and retain exact save bytes.');
    }
    if (selected('clearance')) {
      evidence.observations.poseSamples = [];
      for (const name of ['churchyard', 'well', 'lakeside', 'riverside', 'overview']) {
        if (observe().preview.inspectionView !== name) input(id('Inspect_' + name), o => o.preview.inspectionView === name);
        current = poll(o => Math.abs(Math.atan2(Math.sin(o.preview.actualYawRadians - o.preview.yaw), Math.cos(o.preview.actualYawRadians - o.preview.yaw))) < .002
          && Math.abs(o.preview.actualZoom - o.preview.zoom) < .002, 'Actual pose settles');
        evidence.observations.poseSamples.push({ view: name, drawing: drawing(current, name), clearance: verifyActualClearance(current.preview) });
      }
      for (const [name, changed] of [['OrbitRight', (a, b) => b.yaw > a.yaw], ['ZoomIn', (a, b) => b.zoom > a.zoom], ['TiltUp', (a, b) => b.tilt < a.tilt]]) {
        const start = observe().preview; current = input(id(name), o => changed(start, o.preview));
        evidence.observations.poseSamples.push({ action: name, drawing: drawing(current, name), clearance: verifyActualClearance(current.preview) });
      }
      record('clearance', 'Actual drawn poses independently enumerate all complete-AABB corners, with Medium/source/HDR unchanged and >=0.75 m clearance.');
    }
  } catch (error) { failure = error; evidence.failure = String(error.stack || error); }
  finally {
    try {
      if (cli('xr', 'status').sessionActive) for (const device of ['hand-left', 'hand-right']) cli('xr', 'run-sequence', { device, body: 'fixed', gaze: 'fixed', idleHand: 'keep', steps: [{ pinch: 0, duration: .1 }] });
    } catch (error) { evidence.releaseFailure = error.message; failure ??= error; }
    try {
      const last = probe(); assert.equal(last.storageError, null);
      let preservationError = null;
      if (before) try { unchangedOriginals(last.storage); } catch (error) { preservationError = error; }
      evidence.observations.storageBeforeCleanup = digest(last.storage);
      const unownedNewKeys = before ? Object.keys(last.storage).filter(key => last.storage[key] !== null
        && (!owns(before, key) || before[key] === null) && !owns(expectedCreated, key)) : [];
      evidence.observations.unownedNewKeys = unownedNewKeys;
      const expected = fixtureOwned && before ? conditionalCleanupPlan(before, expectedCreated) : {};
      const request = { expected, preexisting: before ? Object.keys(before).filter(key => before[key] !== null) : [] };
      const retainFixture = opt.keepFixtureLabel !== null && fixtureOwned && !preservationError
        && last.storage[SLOT] === expectedCreated[SLOT] && unownedNewKeys.length === 0;
      if (retainFixture) {
        evidence.fixture.retainedLabel = opt.keepFixtureLabel;
        evidence.fixture.retainedNewKeys = digest(expected);
        evidence.observations.cleanup = { skipped: 'Explicitly labeled, verified temporary QA fixture retained for owner capture; preexisting keys were not changed.' };
      } else if (Object.keys(expected).length) {
        // Large protective archive snapshots may exceed OS environment limits;
        // retain those extra copies instead of weakening byte-conditional cleanup.
        for (const key of Object.keys(request.expected)) if (key !== SLOT && Buffer.byteLength(JSON.stringify(request)) > 60000) delete request.expected[key];
        evidence.observations.cleanup = probe('cleanup', { CROWNFALL_INHERITED_CLEANUP: JSON.stringify(request) });
        assert.equal(evidence.observations.cleanup.refused, null);
        assert.deepEqual(evidence.observations.cleanup.retainedChanged, [], 'Unknown competing changes were retained; cleanup must not claim a clean fixture removal.');
      }
      const after = probe(); if (before) unchangedOriginals(after.storage);
      if (fixtureOwned) assert.ok(retainFixture ? after.storage[SLOT] === expectedCreated[SLOT] : after.storage[SLOT] === null,
        'The matching fixture must be conditionally removed or explicitly labeled; unknown changes are preserved and reported.');
      assert.deepEqual(unownedNewKeys, [], 'Unexpected new keys were preserved; this is not a clean fixture-only run.');
      evidence.observations.storageAfterCleanup = digest(after.storage);
      if (preservationError) throw preservationError;
      const logs = cli('browser', 'logs', { count: 30 }); const entries = Array.isArray(logs) ? logs : logs.logs ?? logs.entries;
      evidence.observations.console = Array.isArray(entries) ? entries.map(entry => ({ level: entry.level ?? entry.type ?? 'unknown', messageSha256: hash(String(entry.message ?? entry.text ?? '')) })) : { inspected: true, formatUninterpreted: true };
      if (!Array.isArray(entries) || entries.length) evidence.setupWarnings.push('Console observations are recorded without claiming a clean log; review the runtime owner evidence.');
    } catch (error) { evidence.cleanupOrPreservationFailure = String(error.stack || error); failure ??= error; }
    evidence.executionCompletedWithoutFailure = failure === null;
    const requiredNear=[...(selected('confirm')?['TouchConfirmEntry','TouchConfirmBack']:[]),...(selected('people')?['TouchPerson_0','TouchPerson_1','TouchPerson_2','TouchOption_0','TouchOption_1','TouchClose','TouchFollowup']:[])];
    evidence.nearTouch={required:requiredNear,qualified:requiredNear.filter(name=>evidence.interactions.some(item=>item.id===id(name)&&item.fingertipTimingVerified)),
      unqualified:requiredNear.filter(name=>!evidence.interactions.some(item=>item.id===id(name)&&item.fingertipTimingVerified)),body:'fixed',gaze:'fixed'};
    if(selected('confirm')&&evidence.nearTouch.unqualified.some(name=>name.startsWith('TouchConfirm')))record('confirm','Both confirmation near targets are not yet qualified with fixed-body SDK fingertip contact below800ms.','limited');
    evidence.passed = failure === null && opt.scopes.every(scope => evidence.checks.some(check => check.scope === scope)
      && evidence.checks.filter(check => check.scope === scope).every(check => check.status === 'passed'));
    evidence.fullSuitePassed = evidence.passed && SCOPES.every(scope => opt.scopes.includes(scope)) && evidence.checks.every(check => check.status === 'passed');
    evidence.skippedScopes = SCOPES.filter(scope => !opt.scopes.includes(scope));
    evidence.inputRetryUsed = retryUsed; evidence.completedAt = new Date().toISOString();
    const path = resolve(opt.out, 'verification.json'); await writeFile(path, JSON.stringify(evidence, null, 2) + '\n');
    console.log(JSON.stringify({ passed: evidence.passed, fullSuitePassed: evidence.fullSuitePassed, evidence: path }));
    if (!evidence.passed) process.exitCode = 1;
  }
  if (failure) { console.error(failure.message); process.exitCode = 1; }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
