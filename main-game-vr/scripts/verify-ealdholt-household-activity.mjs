// Coordinator-owned actual-input QA. Uses an already running managed IWER
// browser; never starts one, installs a clock, seeds saves or invokes app actions.
// All raw bytes remain in private process/output files. Cleanup is conditional
// on this run's entry, binding-valid sidecar and complete matching bytes.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { enterQuestXR } from './enter-quest.mjs';
import { waitForEaldholtEntities } from './verify-ealdholt-preview.mjs';

const SCRIPT = 'scripts/verify-ealdholt-household-activity.mjs';
const ENTRY = 'crownfall.legacy.aethelgard.inherited-session';
const SIDECAR = 'crownfall.legacy.aethelgard.household-sidecar.v1';
const ORIGINAL = 'crownfall.legacy.save';
const archiveKey = key => key === 'crownfall.legacy.pre-aethelgard.archive'
  || /^crownfall\.legacy\.aethelgard\.inherited-session\.predecessor\.[1-9][0-9]*$/.test(key);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const digest = bytes => typeof bytes === 'string' ? { bytes: Buffer.byteLength(bytes), sha256: hash(bytes) } : null;
const storageDigest = storage => Object.fromEntries(Object.entries(storage).map(([key, bytes]) => [key, digest(bytes)]));
const pause = seconds => spawnSync('sleep', [String(seconds)]);
const id = name => 'Ealdholt_' + name;

export default async ({ frame, page }) => {
  const app = frame ?? page.mainFrame();
  const mode = process.env.CROWNFALL_HOUSEHOLD_PROBE ?? 'read';
  if (mode === 'prepare') {
    const url = new URL(app.url()); url.search = '?ealdholt-house=1';
    await app.goto(url.href, { waitUntil: 'load' }); return { navigationOnly: true, url: app.url() };
  }
  if (mode === 'cleanup') {
    const path = resolve(process.env.CROWNFALL_HOUSEHOLD_CLEANUP_FILE ?? '');
    const checkout = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
    assert.ok(relative(checkout, path).startsWith('../'), 'Cleanup evidence must remain private and outside the checkout.');
    const request = JSON.parse(await readFile(path, 'utf8'));
    return app.evaluate(async ({ expected, preexisting, predecessor, sidecarAbsent }) => {
      if (window.__crownfallEaldholtPreview?.snapshot()?.active) return { refused: 'Village runtime must be stopped through Home first.', removed: [], retainedChanged: [] };
      if (!navigator.locks?.request) return { refused: 'Shared Web Lock unavailable.', removed: [], retainedChanged: [] };
      return navigator.locks.request('crownfall.legacy.inherited-and-archives', { mode: 'exclusive' }, () => {
        const entry = 'crownfall.legacy.aethelgard.inherited-session', sidecar = 'crownfall.legacy.aethelgard.household-sidecar.v1';
        const allowed = key => key === entry || key === sidecar || key === 'crownfall.legacy.pre-aethelgard.archive'
          || /^crownfall\.legacy\.aethelgard\.inherited-session\.predecessor\.[1-9][0-9]*$/.test(key);
        if (typeof expected[entry] !== 'string' || (typeof expected[sidecar] !== 'string' && sidecarAbsent !== true)) throw Error('A test-owned entry and a bound or absent sidecar are required.');
        for (const [key, bytes] of Object.entries(expected)) {
          if (!allowed(key) || preexisting.includes(key) || typeof bytes !== 'string'
            || (key !== entry && key !== sidecar && bytes !== predecessor)) throw Error('Unowned cleanup target refused.');
        }
        const retainedChanged = Object.entries(expected).filter(([key, bytes]) => localStorage.getItem(key) !== bytes).map(([key]) => key);
        if (sidecarAbsent && localStorage.getItem(sidecar) !== null) retainedChanged.push(sidecar);
        if (retainedChanged.length) return { refused: null, removed: [], retainedChanged };
        const removed = [...(typeof expected[sidecar] === 'string' ? [sidecar] : []), ...Object.keys(expected).filter(key => key !== sidecar && key !== entry), entry];
        for (const key of removed) localStorage.removeItem(key);
        return { refused: null, removed, retainedChanged: [] };
      });
    }, request);
  }
  return app.evaluate(() => {
    const storage = {}; let storageError = null;
    try {
      for (const key of ['crownfall.legacy.save', 'crownfall.legacy.aethelgard.inherited-session', 'crownfall.legacy.aethelgard.household-sidecar.v1']) storage[key] = localStorage.getItem(key);
      for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index);
        if (key?.startsWith('crownfall.legacy.') || key?.startsWith('crownfall.estate.')) storage[key] = localStorage.getItem(key);
      }
    } catch { storageError = 'Storage is unreadable.'; }
    return { storage, storageError, url: location.href, visibility: document.visibilityState,
      preview: window.__crownfallEaldholtPreview?.snapshot() ?? null };
  });
};

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    console.log(`Run with Root's sole Native runtime/GPU lease and an existing command-ready IWER browser.\nnode ${SCRIPT} --out PRIVATE_DIRECTORY\n--prepare-only validates imports without browser calls.\nRefuses any occupied inherited or household slot. Uses actual confirmation and hand input; no save or clock fixture is installed. One final active-XR screenshot is saved. Cleanup occurs only after actual Home, under the shared lock, for exact test-owned bytes.`); return;
  }
  // The SDK browser-run worker imports this module to invoke the exported probe.
  // Keep that import entirely free of TypeScript loader hooks and async module
  // evaluation; codecs are needed only by this standalone Node coordinator.
  const { tsImport } = await import('tsx/esm/api');
  const shared = file => tsImport(`../../shared/legacy/aethelgard/${file}.ts`, import.meta.url);
  const [entryCodec, householdCodec, runtimeCopy, draft, reading] = await Promise.all([
    shared('inherited-session'), shared('household-storage'), shared('household-runtime-copy'), shared('people-draft'),
    tsImport('../src/legacy/aethelgard/household-activity-reading.ts', import.meta.url),
  ]);
  assert.equal(householdCodec.HOUSEHOLD_SIDECAR_STORAGE_KEY, SIDECAR, 'The standalone coordinator must use the current household key.');
  if (args.includes('--prepare-only')) {
    assert.equal(typeof runtimeCopy.getHouseholdActivityPanel, 'function');
    assert.equal(typeof householdCodec.createHouseholdStore, 'function');
    console.log(JSON.stringify({ prepared: true, browserStarted: false, saveOrClockFixtures: 0 })); return;
  }
  assert.equal(args.length, 2, 'Use --out PRIVATE_DIRECTORY.'); assert.equal(args[0], '--out');
  const out = resolve(args[1]), checkout = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  assert.ok(relative(checkout, out).startsWith('../'), 'Evidence must remain outside the checkout.');
  await mkdir(out, { recursive: true, mode: 0o700 });
  const report = { passed: false, startedAt: new Date().toISOString(), checks: [], interactions: [], samples: [],
    applicationActionBypasses: 0, clockOverrides: 0, preparedSaves: 0, screenshots: 0,
    limits: ['Managed IWER is not physical Quest tracking, comfort, reach or performance proof.',
      'Recorded travel remains abstract simulation; no walking or chore animation is implied.', 'Finite pilot only; no recurring day or continuously running server claim.'] };
  const bin = existsSync('node_modules/.bin/iwsdk') ? ['node_modules/.bin/iwsdk'] : ['npx', '--no-install', '@iwsdk/cli'];
  let stateIndex, panelIndex, touchIndex, before, ownedEntry, ownedSidecar, confirmStarted, worldEpoch, failure, retryUsed = false;
  const ownedArchives = {};
  function run(args, env = {}) {
    const child = spawnSync(bin[0], [...bin.slice(1), ...args], { encoding: 'utf8', timeout: 120000, maxBuffer: 24 * 1024 * 1024, env: { ...process.env, ...env } });
    let response; try { response = JSON.parse(child.stdout || child.stderr); } catch { throw Error(child.error?.message ?? 'CLI returned no JSON.'); }
    if (!response.ok) throw Error(JSON.stringify(response.error)); return response.data.result ?? response.data;
  }
  const cli = (domain, action, input, extra = []) => run([domain, action, ...(input === undefined ? [] : ['--input-json', JSON.stringify(input)]), ...extra]);
  const probe = (mode = 'read', env = {}) => run(['browser', 'run', SCRIPT, '--timeout', '90000'], { CROWNFALL_HOUSEHOLD_PROBE: mode, ...env });
  const pass = label => { report.checks.push(label); console.log('PASS ' + label); };
  function discover(panel = false) {
    const found = waitForEaldholtEntities(value => cli('ecs', 'find', value), { requirePanel: panel });
    stateIndex = found.stateIndex; panelIndex = found.panelIndex;
    const trays = cli('ecs', 'find', { namePattern: '^House Ealdholt Touch Tray$', limit: 3 }).entities;
    assert.ok(trays.length <= 1, 'Touch tray must remain unique.'); if (panel) assert.equal(trays.length, 1);
    touchIndex = trays[0]?.entityIndex;
  }
  function observe() {
    const value = probe(); assert.equal(value.storageError, null);
    const values = cli('ecs', 'query', { entityIndex: stateIndex, components: ['CrownfallQuestState'] }).components[0].values;
    const state = Object.fromEntries(['screen', 'modal', 'paused', 'entered', 'modelReady'].map(key => [key, values[key]]));
    return { ...value, state };
  }
  function poll(predicate, label, timeout = 45000) {
    const deadline = Date.now() + timeout; do { const value = observe(); if (predicate(value)) return value; pause(.1); } while (Date.now() < deadline);
    throw Error(label + ' timed out.');
  }
  function inspect(name) { return cli('ui', 'inspect', { entityIndex: name.startsWith('Ealdholt_Touch') ? touchIndex : name.startsWith('Ealdholt_') ? panelIndex : stateIndex, selector: '#' + name }).elements[0]; }
  function hands() {
    assert.equal(cli('xr', 'status').sessionActive, true);
    const value = cli('xr', 'get-device-state', {}); assert.equal(value.inputMode, 'hand');
    assert.equal(value.controllers.left.connected, false); assert.equal(value.controllers.right.connected, false); return value;
  }
  function prepareHands() {
    cli('xr', 'set-input-mode', { mode: 'hand' });
    for (const device of ['controller-left', 'controller-right']) cli('xr', 'set-connected', { device, connected: false });
    for (const device of ['hand-left', 'hand-right']) cli('xr', 'set-connected', { device, connected: true }); hands();
  }
  const signature = value => JSON.stringify([value.state, value.preview?.overlay, value.preview?.view, value.preview?.chosenBanner,
    value.preview?.householdActivity, digest(value.storage[ENTRY]), digest(value.storage[SIDECAR])]);
  function input(name, predicate, timeout = 45000) {
    console.log('INPUT ' + name);
    const devices = hands(), target = cli('xr', 'list-targets').targets.find(target => target.name === name);
    assert.ok(target, 'Actual visible target required: ' + name);
    const near = name.startsWith('Ealdholt_Touch'); let device = 'hand-right';
    if (near) {
      const q = devices.headset.orientation, eye = devices.headset.position;
      const right = { x: 1 - 2 * (q.y*q.y + q.z*q.z), y: 2 * (q.x*q.y + q.z*q.w), z: 2 * (q.x*q.z - q.y*q.w) };
      if ((target.position.x-eye.x)*right.x + (target.position.y-eye.y)*right.y + (target.position.z-eye.z)*right.z < -.001) device = 'hand-left';
    }
    cli('xr', 'set-transform', { device, anchor: 'target-ray', position: { x: device === 'hand-left' ? -.25 : .25, y: 1.3, z: near ? -.1 : -.35 } });
    cli('xr', 'look-at', { device, target: target.position });
    const item = inspect(name); assert.ok(item?.state.displayed && item.state.visible !== false && !item.state.disabled && (near || item.state.hovered), 'Target must be enabled and addressable.');
    const start = observe(); assert.equal(start.visibility, 'visible');
    const evidence = { target: name, device, kind: near ? 'fixed-body SDK fingertip press' : 'actual hand ray select/release', attempts: [] }; report.interactions.push(evidence);
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = near ? cli('xr', 'run-sequence', { device, body: 'fixed', gaze: 'fixed', idleHand: 'keep', steps: [{ target: name, press: {} }] }, ['--timeout', '45000']) : cli('xr', 'select', { device, duration: .2 });
      evidence.attempts.push({ contactMs: response?.presses?.[0]?.contactMs ?? null });
      try { return poll(predicate, name, timeout); } catch (error) {
        const current = observe(); if (attempt || retryUsed || signature(current) !== signature(start)) throw error;
        retryUsed = true;
      }
    }
  }
  function preserve(storage) {
    if (!before) return;
    for (const [key, raw] of Object.entries(before)) if (raw !== null || key === ORIGINAL) assert.ok(storage[key] === raw, 'Preexisting Legacy/estate bytes changed.');
    if (ownedEntry) assert.ok(storage[ENTRY] === ownedEntry, 'Read-only UI changed the confirmed entry.');
  }
  function claimEntry(value) {
    if (!confirmStarted || ownedEntry) return;
    const raw = value.storage[ENTRY]; if (typeof raw !== 'string') return;
    const parsed = entryCodec.parseInheritedSession(raw); assert.ok(parsed.ok, 'Created entry must pass the inherited codec.');
    const session = parsed.session;
    assert.ok(Date.parse(session.entry.at) >= confirmStarted - 1000 && Date.parse(session.entry.at) <= Date.now() + 1000, 'Only this confirmation may be claimed.');
    assert.ok(session.choices.length === 0 && JSON.stringify(session.cast) === JSON.stringify(draft.EALDHOLT_DRAFT_CAST)
      && JSON.stringify(session.storyFacts) === JSON.stringify(draft.EALDHOLT_DRAFT_STORY_FACTS), 'Initial cast and story facts must remain untouched.');
    ownedEntry = raw;
    for (const [key, bytes] of Object.entries(value.storage)) if (archiveKey(key) && before[key] == null && bytes === before[ORIGINAL] && typeof bytes === 'string') ownedArchives[key] = bytes;
    preserve(value.storage);
  }
  function saved(value, label) {
    claimEntry(value); preserve(value.storage); assert.ok(ownedEntry, 'A test-owned confirmed entry is required.');
    const raw = value.storage[SIDECAR]; assert.equal(typeof raw, 'string', 'Configured household sidecar must be created.');
    const header = JSON.parse(raw);
    const store = householdCodec.createHouseholdStore({ contentRevision: header.contentRevision,
      storage: { getItem: key => value.storage[key] ?? null, setItem() { throw Error('Read-only QA store.'); } }, exclusive() { throw Error('Read-only QA never commits.'); } });
    const result = store.load(); assert.ok(result.status === 'loaded', 'Sidecar codec and entry binding must pass.');
    const simulation = result.simulation, world = simulation.events.world;
    assert.ok(world.startedAt >= confirmStarted - 1000 && world.startedAt <= Date.now() + 1000, 'Household must belong to this newly confirmed visit.');
    if (worldEpoch !== undefined) assert.equal(world.startedAt, worldEpoch, 'Reload must not reseed the household.'); worldEpoch = world.startedAt;
    assert.equal(simulation.commands.length, 0, 'Reading cannot issue household commands.');
    assert.equal(new Set(simulation.events.events.map(event => event.id)).size, simulation.events.events.length, 'Occurred events cannot duplicate.');
    ownedSidecar = raw;
    report.samples.push({ label, entry: digest(ownedEntry), sidecar: digest(raw), generation: simulation.generation,
      elapsedSteps: world.elapsedSteps, events: simulation.events.events.length, completed: simulation.actions.filter(action => action.status === 'completed').length });
    return simulation;
  }
  function home() {
    let value = observe(); if (value.state.paused) value = input(value.preview?.active ? id('Resume') : 'Btn_Resume', value => !value.state.paused);
    if (value.state.screen === 'onboarding') value = input('Btn_SkipVisit', value => value.state.screen === 'home');
    if (value.preview?.active) return input(id('Home'), value => value.state.screen === 'home' && !value.preview?.active);
    if (value.state.screen !== 'home') value = input('Nav_Home', value => value.state.screen === 'home'); return value;
  }
  function open() { home(); const value = input('Home_legacy', value => value.preview?.active && value.preview.modelReady && !value.preview.loading && !value.preview.error, 90000); discover(true); return value; }
  function reload() {
    if (cli('xr', 'status').sessionActive) {
      try { cli('xr', 'exit', {}); } catch (error) { if (cli('xr', 'status').sessionActive) throw error; }
    }
    probe('prepare'); discover(); poll(value => value.state.modelReady, 'Menu model', 90000); enterQuestXR(cli); prepareHands();
    poll(value => value.state.entered, 'Active XR'); return open();
  }
  function openActivity() {
    input(id('EditBanner'), value => value.preview?.overlay === 'household');
    poll(value => value.preview?.householdActivity.residentCount > 0, 'Household content');
    return input(id('TouchActivityOpen'), value => value.preview?.overlay === 'activity');
  }
  function matchPage(value, label) {
    const normalize = text => text.replace(/\s+/g, ' ').trim();
    // Each public CLI read is separate. Accept only an exact projection of the
    // saved observation immediately before or after the named UI reads, allowing
    // the ordinary foreground timer to publish between them without freezing it.
    for (let attempt = 0; attempt < 3; attempt++) {
      const simulation = saved(value, label), body = inspect(id('ActivityBody'));
      const field = inspect(id('ActivityField')), heading = inspect(id('ActivityResident'));
      assert.ok(body?.state.visible && field?.state.visible && heading?.state.visible, 'Activity reading fields must be visible.');
      const after = observe(), next = saved(after, label + '-after-ui-read');
      for (const [snapshot, candidate] of [[value, simulation], [after, next]]) {
        const p = snapshot.preview.householdActivity;
        const panel = runtimeCopy.getHouseholdActivityPanel({ phase: p.phase, simulation: candidate, busy: false, finite: true, error: null, reason: null,
          deferredSteps: p.deferredSteps, completedTasks: p.completedTasks, totalTasks: p.totalTasks });
        const row = panel?.residents[p.selectedResidentIndex];
        const current = row && reading.householdActivityReadingPages(row)[p.detailIndex];
        if (current && panel.residents.length === p.residentCount
          && heading.text === reading.householdActivityReadingHeading(row.label) && field.text === current.label
          && normalize(body.text ?? '') === normalize(current.text)) return next;
      }
      value = after;
    }
    throw Error('Displayed activity did not match the adjacent saved projections.');
  }
  try {
    assert.equal(cli('dev', 'status').state.browserCommandReady, true, 'An existing command-ready runtime is required.');
    const initial = probe(); assert.equal(initial.storageError, null); before = initial.storage;
    assert.equal(before[ENTRY], null, 'Refusing an occupied inherited slot.'); assert.equal(before[SIDECAR], null, 'Refusing an occupied household sidecar.');
    report.storageBefore = storageDigest(before);
    let value = reload(); preserve(value.storage); assert.equal(value.preview.sessionSaved, false);
    input(id('IntroContinue'), value => value.preview?.view === 'banner');
    input(id('Preset_0'), value => value.preview?.chosenBanner);
    input(id('BannerContinue'), value => value.preview?.overlay === 'confirm');
    confirmStarted = Date.now();
    value = input(id('TouchConfirmEntry'), value => value.preview?.view === 'village' && value.preview.sessionSaved && !value.preview.sessionBusy && !value.preview.sessionError);
    claimEntry(value); value = poll(value => value.preview?.householdActivity.residentCount > 0, 'Saved household initialized');
    const first = saved(value, 'confirmed'); pass('Actual confirmation creates a valid bound household while preserving old saves.');
    value = openActivity(); matchPage(value, 'activity-open');
    assert.ok(value.preview.householdActivity.residentCount > 1, 'The configured multi-person pilot is required.');
    const index = value.preview.householdActivity.selectedResidentIndex;
    value = input(id('TouchActivityNext'), value => value.preview.householdActivity.selectedResidentIndex === index + 1); matchPage(value, 'next-resident');
    value = input(id('TouchActivityPrevious'), value => value.preview.householdActivity.selectedResidentIndex === index); matchPage(value, 'previous-resident');
    const detail = value.preview.householdActivity.detailIndex;
    value = input(id('TouchActivityDetail'), value => value.preview.householdActivity.detailIndex !== detail); matchPage(value, 'next-detail');
    pass('Real hand input pages residents and separates recorded activity from the planned routine.');
    value = poll(value => value.preview?.householdActivity.completedTasks === value.preview?.householdActivity.totalTasks
      || JSON.parse(value.storage[SIDECAR]).aggregate.events.world.elapsedSteps > first.events.world.elapsedSteps, 'Foreground activity advances', 30000);
    const advanced = saved(value, 'foreground'); assert.ok(advanced.events.world.elapsedSteps > first.events.world.elapsedSteps || advanced.actions.every(action => action.status === 'completed'));
    pass('Real wall-clock foreground execution advances or has completed its finite pilot.');
    input(id('TouchActivityBack'), value => value.preview?.overlay === 'household');
    input(id('Pause'), value => value.state.paused); const paused = observe(), pausedRaw = paused.storage[SIDECAR];
    pause(.3); assert.ok(observe().storage[SIDECAR] === pausedRaw, 'Paused owner must not keep writing.');
    value = input(id('Resume'), value => !value.state.paused); saved(value, 'resume');
    home(); value = open(); saved(value, 'home-reentry');
    value = reload(); saved(value, 'reload'); assert.equal(value.preview.sessionSaved, true); pass('Pause, Home, re-entry and reload preserve entry and world epoch.');
    value = openActivity(); matchPage(value, 'final-panel'); hands();
    const capture = resolve(out, 'native-household-activity.png');
    cli('browser', 'screenshot', {}, ['--output-file', capture]); assert.ok(existsSync(capture), 'Final runtime screenshot must exist.'); report.screenshots++;
    pass('One final runtime image captured with active XR; no camera or quality changes.');
  } catch (error) { failure = error; report.failure = error.message; }
  finally {
    try {
      if (confirmStarted) {
        home(); const last = observe(); claimEntry(last);
        if (ownedEntry && typeof last.storage[SIDECAR] === 'string') saved(last, 'stopped-before-cleanup');
        preserve(last.storage); report.storageBeforeCleanup = storageDigest(last.storage);
        const expected = ownedEntry && (ownedSidecar || last.storage[SIDECAR] === null)
          ? { [ENTRY]: ownedEntry, ...(ownedSidecar ? { [SIDECAR]: ownedSidecar } : {}), ...ownedArchives } : {};
        const unowned = Object.keys(last.storage).filter(key => last.storage[key] !== null && before?.[key] == null && !(key in expected));
        report.unownedNewKeys = unowned;
        if (Object.keys(expected).length) {
          const cleanupFile = resolve(out, 'cleanup-request.private.json');
          await writeFile(cleanupFile, JSON.stringify({ expected, sidecarAbsent: !ownedSidecar, preexisting: Object.keys(before).filter(key => before[key] !== null), predecessor: before[ORIGINAL] }), { mode: 0o600 });
          report.cleanup = probe('cleanup', { CROWNFALL_HOUSEHOLD_CLEANUP_FILE: cleanupFile });
          assert.equal(report.cleanup.refused, null); assert.equal(report.cleanup.retainedChanged.length, 0, 'Changed bytes were retained.');
        }
        const after = probe();
        // The test-owned entry was intentionally removed; old bytes still match.
        for (const [key, raw] of Object.entries(before)) if (raw !== null || [ENTRY, SIDECAR, ORIGINAL].includes(key)) assert.ok(after.storage[key] === raw, 'Cleanup did not restore prior storage.');
        assert.equal(unowned.length, 0, 'Unowned new keys were preserved and require review.'); report.storageAfterCleanup = storageDigest(after.storage);
      }
    } catch (error) { failure ??= error; report.cleanupFailure = error.message; }
    report.passed = !failure; report.completedAt = new Date().toISOString(); report.inputRetryUsed = retryUsed;
    await writeFile(resolve(out, 'verification.json'), JSON.stringify(report, null, 2) + '\n', { mode: 0o600 });
    console.log(JSON.stringify({ passed: report.passed, checks: report.checks.length, report: resolve(out, 'verification.json') }));
    if (failure) { console.error(failure.message); process.exitCode = 1; }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
