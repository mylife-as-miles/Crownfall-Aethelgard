// Bounded managed-runtime hand verification. Run only in the coordinated native GPU slot.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLegacyDriver } from './legacy-driver.mjs';

// Managed browser runner: observations only, apart from explicit scenario navigation.
// No renderer switches, app state mutation, diagnostic update loops or source execution.
export default async ({ frame, page }) => {
  const app = frame ?? page.mainFrame();
  if (process.env.CROWNFALL_ESTATE_PROBE === 'guest') {
    const url = new URL(app.url()); url.search = '?legacy=fresh';
    await app.goto(url.href, { waitUntil: 'load' });
    return { url: app.url(), setup: 'guest visit; all subsequent actions use actual hands' };
  }
  return app.evaluate(() => {
    const d = window.__crownfallLegacyDiagnostics;
    const storage = {}; let storageError = null;
    try { for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (key === 'crownfall.legacy.save' || key?.startsWith('crownfall.legacy.estate.v1.')) storage[key] = localStorage.getItem(key);
    } } catch (error) { storageError = String(error); }
    return { snapshot: d?.settlementSnapshot?.() ?? null, render: d?.settlementRenderInfo?.() ?? null,
      source: d?.settlementSourceInfo?.() ?? null, stats: d?.environmentStats?.() ?? null, storage, storageError,
      visibility: document.visibilityState };
  });
};

async function main() {
  const d = createLegacyDriver();
  const directory = 'artifacts/legacy/exploration-quest'; mkdirSync(directory, { recursive: true });
  const out = { passed: false, startedAt: new Date().toISOString(), physicalHeadset: false,
    profile: 'Managed IWER Quest 3, actual hands; controllers disconnected; world/stereo unmodified',
    checks: [], interactions: [], observations: {}, limitations: [] };
  const mode = process.argv[2] ?? 'all';
  const read = () => d.browserRun('scripts/verify-legacy-estate.mjs', { CROWNFALL_ESTATE_PROBE: 'read' }, 90000);
  const visible = id => d.inspect(id)?.state.displayed === true;
  const check = name => { out.checks.push(name); console.log(`PASS ${name}`); };
  let held = false;
  function expectEventually(expected, label, attempts = 6) {
    let result; for (let i = 0; i < attempts; i++) { result = expected(); if (result) return result; }
    throw Error(`Postcondition failed: ${label}`);
  }
  function handRay(id, expected, { heldHome = false } = {}) {
    const before = d.fields(d.state()), target = d.target(id);
    d.cli('xr', 'set-transform', { device: 'hand-right', anchor: 'target-ray', position: d.restingHand('hand-right', id) });
    d.cli('xr', 'look-at', { device: 'hand-right', target: target.position });
    const hover = d.inspect(id);
    assert.ok(hover?.state.hovered && hover.state.displayed && !hover.state.disabled, `Actual ray hovers enabled ${id}`);
    const evidence = { id, kind: 'actual hand ray select/release', before, hover: hover.state };
    out.interactions.push(evidence);
    // A normal SDK sequence closes the pinch, releases it and preserves actual
    // input events; no slow cross-process inspector is held inside this gesture.
    evidence.select = d.cli('xr', 'select', { device: 'hand-right', duration: .2 });
    expectEventually(expected, id);
    evidence.after = d.fields(d.state());
  }
  function fingertipPress(id, expected) {
    const target = d.target(id), eye = {x:0,y:1.6,z:0};
    const touchPitch=Math.max(0,d.state().legacyTrayTouchGateDegrees+6); d.look(touchPitch);
    for(let attempt=0;attempt<2;attempt++) {
      const result=d.cli('xr','run-sequence',{device:'hand-right',body:'fixed',gaze:'fixed',idleHand:'keep',steps:[{target:id,press:{}}]},['--timeout','45000']);
      const press=result.presses?.[0]??null;
      out.interactions.push({id,kind:'fingertip press',attempt:attempt+1,press,distanceFromEye:Math.hypot(target.position.x-eye.x,target.position.y-eye.y,target.position.z-eye.z)});
      if(expected()) { d.look(0); return; }
      if((press?.contactMs??0)<800) break;
    }
    d.look(0); throw Error(`Actual fingertip press did not activate ${id}`);
  }
  function setupHands() {
    d.discover(); if(!d.cli('xr','status').sessionActive) d.enterXR();
    d.cli('xr', 'set-device-state', { state: { stereoEnabled: true } });
    d.cli('xr', 'set-input-mode', { mode: 'hand' });
    for (const device of ['controller-left', 'controller-right', 'hand-left']) d.cli('xr', 'set-connected', { device, connected: false });
    d.cli('xr', 'set-connected', { device: 'hand-right', connected: true }); d.look(0);
    out.observations.xr = d.cli('xr', 'status'); out.observations.device = d.assertHandsOnly();
    assert.equal(out.observations.xr.sessionActive, true);
    assert.equal(out.observations.device.stereoEnabled,true);
    assert.ok(out.observations.xr.enabledFeatures.includes('hand-tracking'));
  }
  function enterLegacy() {
    let s = d.state();
    if (s.paused) handRay(s.legacyActive ? 'Legacy_Resume' : 'Btn_Resume', () => !d.state().paused);
    if (d.state().screen === 'onboarding') handRay('Btn_SkipVisit', () => d.state().screen === 'home');
    if (d.state().screen !== 'home' && !d.state().legacyActive) handRay('Nav_Home', () => d.state().screen === 'home');
    if (!d.state().legacyActive) handRay('Home_legacy', () => d.state().screen === 'legacy', { heldHome: true });
    expectEventually(() => d.state().legacyActive && d.state().legacyLoad === 'ready', 'Legacy lazy entry ready', 20);
    d.discover();
    expectEventually(() => d.state().legacyEnvironmentReady, 'Legacy world mounted', 15);
    if (d.state().legacyView === 'aftermath') handRay('Legacy_AftermathLater', () => d.state().legacyView === 'overview');
    check('Home opens My Legacy through actual hand ray select/release, world drawing retained');
  }
  function foundIfNeeded() {
    if (d.state().legacyFounded) return;
    assert.equal(d.state().legacyView, 'nation');
    handRay('Legacy_NationNext', () => d.state().legacyView === 'name');
    handRay('Legacy_Suggestion_0', () => d.state().legacyDraftName.length > 0);
    handRay('Legacy_NameNext', () => d.state().legacyView === 'arms');
    handRay('Legacy_ArmsNext', () => d.state().legacyView === 'confirm');
    handRay('Legacy_ConfirmRaise', () => d.state().legacyFounded && d.state().legacyView === 'raised');
    handRay('Legacy_RaisedContinue', () => d.state().legacyView === 'overview');
    check('Actual hands complete short founding before estate actions');
  }
  const preview = kind => read().snapshot?.preview?.kind === kind;
  const closed = () => !visible('Legacy_TerritoryContext');
  const cancel = () => handRay('Legacy_EditorCancel', () => read().snapshot?.preview === null && closed());
  const close = () => handRay('Legacy_ContextClose', closed);
  const buildPage = page => {
    handRay('Legacy_DockBuild', () => visible('Legacy_EditorBuild'));
    if (page === 1) handRay('Legacy_EditorNext', () => visible('Legacy_EditorTool_pavilion'));
  };
  function actualPreview(kind, width, depth) {
    const value = read(); assert.ok(value.snapshot?.preview, `${kind} preview exists`);
    assert.equal(value.snapshot.preview.kind, kind); assert.equal(value.snapshot.preview.width, width); assert.equal(value.snapshot.preview.depth, depth);
    assert.ok(value.render?.preview?.visible, `${kind} actual geometry visible`);
    assert.ok(value.render.preview.meshCount > 0);
    assert.ok(value.render.preview.assetId, 'source asset ID'); assert.ok(value.render.preview.sources.length > 0, 'source provenance');
    out.observations[`preview-${kind}`] = value;
    return value;
  }
  function selectPlacedObject(id) {
    const placements=read().snapshot.placements, index=placements.findIndex(item=>item.id===id);
    assert.ok(index>=0,'the selected actual placement exists');
    buildPage(0); handRay('Legacy_EditorPlaced',()=>visible('Legacy_EditorList'));
    for(let page=0;page<Math.floor(index/2);page++) {
      const previous=d.inspect('Legacy_EditorItem_0_Label').text;
      handRay('Legacy_EditorNext',()=>d.inspect('Legacy_EditorItem_0_Label').text!==previous);
    }
    handRay(`Legacy_EditorItem_${index%2}`,()=>read().snapshot.selectedId===id);
  }
  function cleanupAbortedBuildingFixture() {
    let prior;try{prior=JSON.parse(readFileSync(`${directory}/native-building-evidence-before-crops-removed.json`,'utf8'));}catch{return;}
    const saved=prior.observations?.['placed-storehouse'];if(!saved)return;
    const before=read(),oldHouse=saved.storage?.['crownfall.legacy.save'],currentHouse=before.storage?.['crownfall.legacy.save'];
    if(!oldHouse||!currentHouse||JSON.parse(oldHouse).banner?.id!==JSON.parse(currentHouse).banner?.id)return;
    const expected=saved.snapshot.placements.find(item=>item.id===saved.snapshot.selectedId);
    const actual=before.snapshot.placements.find(item=>item.id===expected?.id);
    if(!actual||!['id','kind','x','z','width','depth','rotation','crop'].every(key=>actual[key]===expected[key]))return;
    selectPlacedObject(actual.id);handRay('Legacy_EditorDelete',()=>!read().snapshot.placements.some(item=>item.id===actual.id));close();
    check('Only the known aborted Storehouse QA fixture is removed through actual UI');
  }
  function commitDelete(kind) {
    const before = read(); assert.equal(before.snapshot.preview.valid, true, `valid ${kind} position`);
    handRay('Legacy_EditorCommit', () => { const s = read().snapshot; return s?.preview === null && s?.placements.length === before.snapshot.placements.length + 1; });
    const placed = read(), item = placed.snapshot.placements.find(p => p.id === placed.snapshot.selectedId);
    assert.equal(item.kind, kind); assert.ok(placed.render.placements.find(p => p.id === item.id)?.visible);
    out.observations[`placed-${kind}`] = placed;
    // Close must clear selection; select the exact new object's actual list row.
    close(); selectPlacedObject(item.id);
    handRay('Legacy_EditorDelete', () => !read().snapshot?.placements.some(p => p.id === item.id));
    close(); check(`${kind} actual source geometry placed, reselected and removed with hands`);
  }
  function estateFlow(remaining = false) {
    const before = read(); assert.ok(before.snapshot?.available, 'Estate API available');
    const initial = before.snapshot.placements;
    const tools=[['cottage',8,7,0],['storehouse',10,8,0],['pavilion',4,4,1],['ruin-arch',8,3,1]];
    for (const [kind, width, depth, page] of remaining?tools.slice(1):tools) {
      buildPage(page); handRay(`Legacy_EditorTool_${kind}`, () => preview(kind)); actualPreview(kind,width,depth); check(`${kind} actual source preview and footprint`);
      const rotation = read().snapshot.preview.rotation;
      handRay('Legacy_EditorRotate', () => read().snapshot.preview.rotation === (rotation + 1) % 4);
      const startZ=read().snapshot.preview.z;
      handRay('Legacy_EditorNorth', () => read().snapshot.preview.z === startZ-1);
      handRay('Legacy_EditorSouth', () => read().snapshot.preview.z === startZ);
      commitDelete(kind);
    }
    buildPage(0); handRay('Legacy_EditorTool_cottage', () => preview('cottage')); cancel();
    const after = read(); assert.deepEqual(after.snapshot.placements, initial, 'all temporary objects removed; Cancel changed no layout');
    assert.equal(after.storage['crownfall.legacy.save'], before.storage['crownfall.legacy.save'], 'estate UI did not change chess/house save');
    out.observations.estate = { before, after }; check(remaining?'Remaining building tools plus Cottage cancel work; house save unchanged':'All four building tools, Remove and Cancel work; house save unchanged');
  }
  function navigationFlow() {
    try { fingertipPress('Legacy_DockPause', () => d.state().paused && d.state().legacyView === 'pause'); }
    catch(error) { out.limitations.push(String(error)); handRay('Legacy_DockPause', () => d.state().paused && d.state().legacyView === 'pause'); }
    handRay('Legacy_Resume', () => !d.state().paused && d.state().legacyActive);
    handRay('Legacy_DockHome', () => d.state().screen === 'home' && !d.state().legacyActive); enterLegacy();
    handRay('Legacy_DockPlay', () => d.state().screen === 'play' && !d.state().legacyActive);
    handRay('Nav_Home', () => d.state().screen === 'home'); enterLegacy();
    const target = d.target('Legacy_DockExit');
    d.cli('xr','set-transform',{device:'hand-right',anchor:'target-ray',position:d.restingHand('hand-right','Legacy_DockExit')});
    d.cli('xr','look-at',{device:'hand-right',target:target.position}); assert.ok(d.inspect('Legacy_DockExit').state.hovered);
    try { d.cli('xr','select',{device:'hand-right',duration:.15}); } catch(error) {
      if (error.sdkError?.message !== 'The XR session ended.') throw error;
    }
    assert.equal(d.cli('xr','status').sessionActive,false); assert.equal(d.state().entered,false);
    d.enterXR(); assert.equal(d.cli('xr','status').sessionActive,true);
    check('Hands-only Pause/Resume/Home/Play/Exit and real browser re-entry retain navigation');
  }
  try {
    if(mode === 'guest') { out.observations.guestStorageBeforeNavigation=read().storage; d.browserRun('scripts/verify-legacy-estate.mjs',{CROWNFALL_ESTATE_PROBE:'guest'},90000); }
    setupHands(); enterLegacy(); if(mode !== 'entry') foundIfNeeded();
    if(mode === 'remaining') cleanupAbortedBuildingFixture();
    if(mode === 'all' || mode === 'estate' || mode === 'remaining') estateFlow(mode==='remaining');
    if(mode === 'all' || mode === 'exits') navigationFlow();
    if(mode === 'guest') {
      assert.equal(d.state().legacyPersistent,false); assert.equal(d.state().legacySession,'guest');
      const before = read(); buildPage(1); handRay('Legacy_EditorTool_pavilion',()=>preview('pavilion'));
      handRay('Legacy_EditorCommit',()=>read().snapshot.placements.length===before.snapshot.placements.length+1);
      const after=read(); assert.deepEqual(after.storage,before.storage,'guest edits never write house or any estate key');
      assert.deepEqual(after.storage,out.observations.guestStorageBeforeNavigation,'guest founding and editing preserve prior storage');
      out.observations.guest={before,after,label:d.inspect('Legacy_DockLabel').text};
      check('Actual guest founding and temporary estate placement preserve every persistent key');
    }
    out.passed = true;
  } catch(error) { out.failure=String(error.stack??error); process.exitCode=1; }
  finally {
    if(held)try{d.cli('xr','set-select-value',{device:'hand-right',value:0});}catch{}
    try{out.finalState=d.fields(d.state());out.finalXR=d.cli('xr','status');}catch(error){out.finalProbeError=String(error);}
    out.finishedAt=new Date().toISOString();
    writeFileSync(`${directory}/estate-${mode}.json`,JSON.stringify(out,null,2));
    console.log(JSON.stringify({passed:out.passed,checks:out.checks,failure:out.failure??null}));
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
