// Coordinator-owned Native appearance diagnostic. No app implementation, save,
// source, geometry, camera-orbit, audio or fingertip behavior is changed here.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { enterQuestXR } from './enter-quest.mjs';
import { waitForEaldholtEntities } from './verify-ealdholt-preview.mjs';

function installProbe() {
  const ids = new WeakMap(), active = new WeakMap(), bindings = new WeakMap(); let next = 1;
  const data = { draws: 0, triangles: 0, uploads: [], shaders: [], programs: [], drawErrors: [], errorReads: 0 };
  const id = texture => { if (!texture) return null; if (!ids.has(texture)) ids.set(texture, next++); return ids.get(texture); };
  for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
    for (const name of ['activeTexture', 'bindTexture', 'texImage2D', 'texSubImage2D', 'texStorage2D', 'generateMipmap', 'compileShader', 'linkProgram', 'drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const original = proto[name]; if (typeof original !== 'function' || original.__mipQA) continue;
      const wrapped = function (...args) {
        const result = original.apply(this, args);
        if (name === 'activeTexture') active.set(this, args[0]);
        else if (name === 'bindTexture') { let b = bindings.get(this); if (!b) bindings.set(this, b = new Map()); b.set(`${active.get(this) ?? this.TEXTURE0}:${args[0]}`, id(args[1])); }
        else if (/^tex|generateMipmap/.test(name)) {
          const texture = bindings.get(this)?.get(`${active.get(this) ?? this.TEXTURE0}:${args[0]}`) ?? null;
          const source = args.at(-1), width = name === 'texStorage2D' ? args[3] : name === 'texSubImage2D' && args.length >= 9 ? args[4] : name === 'texImage2D' && args.length >= 9 ? args[3] : source?.width;
          const height = name === 'texStorage2D' ? args[4] : name === 'texSubImage2D' && args.length >= 9 ? args[5] : name === 'texImage2D' && args.length >= 9 ? args[4] : source?.height;
          data.uploads.push({ at: performance.now(), call: name, texture, level: name === 'generateMipmap' ? null : args[1], width: width ?? null, height: height ?? null });
        } else if (name === 'compileShader') { const ok = this.getShaderParameter(args[0], this.COMPILE_STATUS); data.shaders.push({ ok, log: ok ? '' : this.getShaderInfoLog(args[0]) }); }
        else if (name === 'linkProgram') { const ok = this.getProgramParameter(args[0], this.LINK_STATUS); data.programs.push({ ok, log: ok ? '' : this.getProgramInfoLog(args[0]) }); }
        else { data.draws++; const count = name.startsWith('drawArrays') ? args[2] : args[1], instances = name.endsWith('Instanced') ? args[name === 'drawArraysInstanced' ? 3 : 4] : 1;
          if (args[0] === this.TRIANGLES) data.triangles += count / 3 * instances;
          const code = this.getError(); data.errorReads++; if (code !== this.NO_ERROR) data.drawErrors.push({ at: performance.now(), code, call: name }); }
        return result;
      }; wrapped.__mipQA = true; proto[name] = wrapped;
    }
  }
  window.__coverageQA = { data, textureId: texture => ids.get(texture) ?? null, disposeEvents: [], watched: new WeakSet() };
}

export default async ({ page, frame }) => {
  const app = frame ?? page.mainFrame(), mode = process.env.CROWNFALL_MIP_MODE || 'read';
  if (mode === 'prepare') {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(installProbe);
    const url = new URL(app.url()); url.search = '?ealdholt-preview=1' + (process.env.CROWNFALL_MIP_ENABLED === '1' ? '&ealdholtCoverageMips=1' : '');
    await app.goto(url.href, { waitUntil: 'load' });
    return { url: app.url(), reducedMotionMediaFixture: true, applicationActionBypass: false };
  }
  const read = () => app.evaluate(async () => {
    const world = window.FRAMEWORK_MCP_RUNTIME?.world, qa = window.__coverageQA;
    const storage = { 'crownfall.legacy.save': localStorage.getItem('crownfall.legacy.save'), 'crownfall.legacy.aethelgard.inherited-session': localStorage.getItem('crownfall.legacy.aethelgard.inherited-session') };
    for (const key of Object.keys(localStorage)) if (/^crownfall\.(legacy|estate)\./.test(key)) storage[key] = localStorage.getItem(key);
    const hash = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(v => v.toString(16).padStart(2, '0')).join('');
    const geometries = new Map(), maps = new Map(), materials = [];
    const meshes = [];
    world?.scene.traverse(mesh => { if (!mesh.isMesh) return; let family = false;
      for (let node = mesh; node; node = node.parent) { const f = node.userData?.crownfallWoodlandPrototype?.family ?? node.userData?.crownfallRiverWoodland?.sourceFamily;
        if (/SM_BlackAlder_Forest_05(?:[_ .-]|$)/.test(node.name) || typeof f === 'string' && /SM_BlackAlder_Forest_05(?:[_ .-]|$)/.test(f)) family = true; }
      if (family && (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).some(m => /^Elderbloom_material_33(?:_|$)/.test(m.name))) meshes.push(mesh);
    });
    for (const mesh of meshes) {
      if (!geometries.has(mesh.geometry)) {
        const attributes = {};
        for (const [name, a] of Object.entries(mesh.geometry.attributes)) { const array = a.array ?? a.data?.array; if (array) attributes[name] = { count: a.count, itemSize: a.itemSize, sha256: await hash(array.buffer.slice(array.byteOffset, array.byteOffset + array.byteLength)) }; }
        const i = mesh.geometry.index, array = i?.array;
        geometries.set(mesh.geometry, { attributes, index: array ? await hash(array.buffer.slice(array.byteOffset, array.byteOffset + array.byteLength)) : null });
      }
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        if (!/^Elderbloom_material_33(?:_|$)/.test(material.name) || !material.map) continue;
        const map = material.map;
        if (!maps.has(map)) {
          const image = map.source.data, bitmap = typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap;
          let bytes, width = image.width ?? image.naturalWidth, height = image.height ?? image.naturalHeight;
          if (image.data instanceof Uint8Array) bytes = new Uint8Array(image.data);
          else { const canvas = new OffscreenCanvas(width, height), c = canvas.getContext('2d', { willReadFrequently: true }); c.drawImage(image, 0, 0); bytes = new Uint8Array(c.getImageData(0, 0, width, height).data); canvas.width = canvas.height = 0; }
          const p = world.renderer.properties, gpu = p && (typeof p.has !== 'function' || p.has(map)) ? p.get(map).__webglTexture : null;
          const textureId = gpu && qa ? qa.textureId(gpu) : null;
          maps.set(map, { uuid: map.uuid, name: map.name, dataTexture: !!map.isDataTexture, width, height, baseSha256: await hash(bytes),
            channel: map.channel, flipY: map.flipY, effectiveFlipY: bitmap ? false : map.flipY, colorSpace: map.colorSpace, premultiplyAlpha: map.premultiplyAlpha,
            matrix: map.matrix.toArray(), generateMipmaps: map.generateMipmaps, mipmaps: map.mipmaps.map(m => ({ width: m.width, height: m.height, bytes: m.data?.byteLength ?? 0 })),
            gpuTextureId: textureId, uploads: qa?.data.uploads.filter(u => u.texture === textureId) ?? [] });
        }
        materials.push({ mesh: mesh.name, count: mesh.count ?? 1, geometry: geometries.get(mesh.geometry), material: material.name, alphaTest: material.alphaTest,
          roughness: material.roughness, metalness: material.metalness, color: material.color.toArray(), envMapIntensity: material.envMapIntensity, envMapRotation: material.envMapRotation.toArray(), map: maps.get(map) });
        for (const object of [material, map]) if (qa && !qa.watched.has(object)) { qa.watched.add(object); object.addEventListener('dispose', () => qa.disposeEvents.push({ at: performance.now(), kind: object.isTexture ? 'texture' : 'material', uuid: object.uuid, name: object.name })); }
      }
    }
    const camera = world?.renderer.xr.getCamera(), head = world?.player?.head;
    return { at: performance.now(), timeOrigin: performance.timeOrigin, xrActive: world?.renderer.xr.isPresenting ?? false, reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      storage, preview: window.__crownfallEaldholtPreview?.snapshot() ?? null, selected: materials,
      matrices: { head: head?.matrixWorld.toArray() ?? null, camera: camera?.matrixWorld.toArray() ?? null, eyes: camera?.cameras?.map(c => ({ world: c.matrixWorld.toArray(), projection: c.projectionMatrix.toArray() })) ?? [] },
      renderer: { frame: world?.renderer.info.render.frame, calls: world?.renderer.info.render.calls, triangles: world?.renderer.info.render.triangles,
        environmentIntensity: world?.scene.environmentIntensity, exposure: world?.renderer.toneMappingExposure }, gl: qa ? structuredClone(qa.data) : null,
      disposalEvents: qa ? [...qa.disposeEvents] : [], worldDisposalSupported: typeof world?.dispose === 'function' };
  });
  if (mode === 'wait') {
    const expected = JSON.parse(process.env.CROWNFALL_MIP_EXPECT || '{}');
    await app.waitForFunction(expected => { const p = window.__crownfallEaldholtPreview?.snapshot(); return p && Object.entries(expected).every(([k, v]) => p[k] === v); }, expected, { timeout: 90000 });
  }
  if (mode === 'dispose') {
    const before = await read();
    const method = await app.evaluate(async () => { const w = window.FRAMEWORK_MCP_RUNTIME?.world; if (typeof w?.dispose !== 'function') return 'unavailable'; await w.dispose(); return 'public World.dispose'; });
    return { before, method, after: await read() };
  }
  if (mode !== 'capture') return read();
  assert.ok(process.env.SHOT_OUT);
  const before = await read(); assert.equal(before.xrActive, true);
  const targets = frame ? [app, page.mainFrame()] : [app], hidden = [];
  const chrome = (target, hide) => target.evaluate(hide => {
    if (hide) { window.__mipChrome = []; for (const n of document.querySelectorAll('*')) if (n.shadowRoot || n.classList.contains('workspace-view-switcher')) { window.__mipChrome.push([n, n.style.visibility]); n.style.visibility = 'hidden'; } }
    else { for (const [n, v] of window.__mipChrome || []) n.style.visibility = v; delete window.__mipChrome; }
  }, hide);
  let session;
  try {
    for (const target of targets) { await chrome(target, true); hidden.push(target); }
    session = await page.context().newCDPSession(page);
    const element = frame ? await frame.frameElement() : null, box = element ? await element.boundingBox() : { x: 0, y: 0, ...page.viewportSize() };
    assert.ok(box);
    const start = Date.now(), shot = await session.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: true, clip: { x: box.x, y: box.y, width: box.width, height: box.height, scale: 1 } });
    const bytes = Buffer.from(shot.data, 'base64'); await writeFile(process.env.SHOT_OUT, bytes);
    const after = await read();
    return { before, after, start, end: Date.now(), width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), bytes: bytes.length, unopened: true };
  } finally { await session?.detach().catch(() => undefined); for (const target of hidden.reverse()) await chrome(target, false).catch(() => undefined); }
};

async function main() {
  if (process.argv.includes('--prepare-only')) { console.log(JSON.stringify({ prepared: true, browserStarted: false, visits: ['DEV preview feature off', 'DEV preview ealdholtCoverageMips=1'],
    fixed: ['Medium', 'Overview', 'same source/probe/geometry', 'reduced motion', 'static established12-degree downward orientation'],
    output: 'two unopened800px originals and designated600px Native contact', fixturesOrSaveWrites: 0 })); return; }
  const i = process.argv.indexOf('--out'), out = resolve(i >= 0 ? process.argv[i + 1] : 'artifacts/ealdholt-coverage-mips-r1'); await mkdir(out, { recursive: true });
  const report = { startedAt: new Date().toISOString(), passed: false, physicalHeadset: false, inputAcceptance: false, qualityMutations: 0, sceneGeometryMutations: 0, saveWrites: 0, visits: [], interactions: [] };
  const write = (name, value) => writeFile(resolve(out, name), JSON.stringify(value, null, 2));
  const cli = (domain, action, input, env = {}, extra = []) => {
    const r = spawnSync('node_modules/.bin/iwsdk', [domain, action, ...(input === undefined ? [] : ['--input-json', JSON.stringify(input)]), ...extra], { encoding: 'utf8', timeout: 120000, maxBuffer: 48 * 1024 * 1024, env: { ...process.env, ...env } });
    let v; try { v = JSON.parse(r.stdout || r.stderr); } catch { throw Error(r.error?.message || r.stdout || r.stderr); }
    if (!v.ok) throw Error(JSON.stringify(v.error)); return v.data.result ?? v.data;
  };
  const probe = (mode = 'read', env = {}) => cli('browser', 'run', undefined, { CROWNFALL_MIP_MODE: mode, ...env }, ['scripts/verify-ealdholt-coverage-mips.mjs', '--timeout', '100000']);
  const digest = values => Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === null ? null : { bytes: Buffer.byteLength(v), sha256: createHash('sha256').update(v).digest('hex') }]));
  const strip = value => { if (!value || typeof value !== 'object') return value; if (Array.isArray(value)) return value.map(strip); return Object.fromEntries(Object.entries(value).filter(([k]) => k !== 'storage').map(([k, v]) => [k, strip(v)])); };
  let stateIndex, panelIndex, initialStores;
  const sameStores = value => initialStores && Object.keys(value).length === Object.keys(initialStores).length && Object.keys(initialStores).every(key => value[key] === initialStores[key]);
  const state = () => cli('ecs', 'query', { entityIndex: stateIndex, components: ['CrownfallQuestState'] }).components[0].values;
  const waitState = (predicate, name) => { const end = Date.now() + 90000; let s; do { s = state(); if (predicate(s)) return s; } while (Date.now() < end); throw Error(name + ': ' + JSON.stringify(s)); };
  const click = (name, predicate) => {
    const t = cli('xr', 'list-targets').targets.find(t => t.name === name); assert.ok(t, name);
    cli('xr', 'set-transform', { device: 'hand-right', anchor: 'target-ray', position: { x: .25, y: 1.3, z: -.35 } });
    cli('xr', 'look-at', { device: 'hand-right', target: t.position });
    const e = cli('ui', 'inspect', { entityIndex: name.startsWith('Ealdholt_') ? panelIndex : stateIndex, selector: '#' + name }).elements[0];
    assert.ok(e?.state.displayed && e.state.visible !== false && e.state.hovered && !e.state.disabled, name + ' real target not ready');
    cli('xr', 'select', { device: 'hand-right', duration: .2 }); if (predicate) waitState(predicate, name); report.interactions.push({ name, ordinaryHandRaySelect: true, attempts: 1 });
  };
  const readyPreview = expected => probe('wait', { CROWNFALL_MIP_EXPECT: JSON.stringify(expected) });
  try {
    assert.equal(cli('dev', 'status').state.browserCommandReady, true);
    ({ stateIndex } = waitForEaldholtEntities(input => cli('ecs', 'find', input)));
    waitState(s => s.modelReady, 'Initial menu ready before public CDP read');
    initialStores = probe().storage; report.storageBefore = digest(initialStores);
    for (const enabled of [false, true]) {
      const label = enabled ? 'candidate' : 'baseline'; console.log('VISIT ' + label);
      if (cli('xr', 'status').sessionActive) cli('xr', 'exit', {});
      await write(label + '-prepare.json', probe('prepare', { CROWNFALL_MIP_ENABLED: enabled ? '1' : '0' }));
      ({ stateIndex } = waitForEaldholtEntities(input => cli('ecs', 'find', input)));
      waitState(s => s.modelReady, 'Menu ready'); assert.equal(state().quality, 'medium');
      enterQuestXR(cli); cli('xr', 'set-input-mode', { mode: 'hand' });
      for (const device of ['hand-left', 'hand-right']) cli('xr', 'set-connected', { device, connected: true });
      for (const device of ['controller-left', 'controller-right']) cli('xr', 'set-connected', { device, connected: false });
      waitState(s => s.leftTracked || s.rightTracked, 'Tracked hand');
      if (state().paused) click('Btn_Resume', s => !s.paused);
      if (state().screen === 'onboarding') click('Btn_SkipVisit', s => s.screen === 'home');
      click('Home_legacy', s => s.screen === 'legacy');
      ({ panelIndex } = waitForEaldholtEntities(input => cli('ecs', 'find', input), { requirePanel: true }));
      readyPreview({ modelReady: true, loading: false, error: false, view: 'intro' });
      click('Ealdholt_IntroSkip'); const ready = readyPreview({ view: 'village', inspectionView: 'overview', modelReady: true });
      const device = cli('xr', 'get-device-state', {}), eye = device.headset.position;
      cli('xr', 'look-at', { device: 'headset', target: { x: eye.x, y: eye.y - Math.tan(12 * Math.PI / 180), z: eye.z - 1 } });
      const positioned = cli('xr', 'get-device-state', {}); assert.deepEqual(positioned.headset.position, eye);
      assert.equal(ready.preview.environmentTime, 0); assert.equal(ready.preview.storageWrites, 0);
      const capture = probe('capture', { SHOT_OUT: resolve(out, label + '.png') });
      assert.equal(capture.width, 800); assert.equal(capture.height, 800); assert.equal(capture.before.xrActive, true); assert.equal(capture.after.xrActive, true);
      assert.ok(sameStores(capture.before.storage) && sameStores(capture.after.storage), 'Original save bytes changed; evidence stores digests only.');
      const visit = { label, devices: positioned, state: state(), capture: strip(capture), drawing: cli('scene', 'render-stats', {}) };
      report.visits.push(visit); await write(label + '.json', visit); console.log('CAPTURE ' + label + ' ' + resolve(out, label + '.png'));
      assert.ok(visit.drawing.triangles > 50000); assert.ok(capture.after.selected.length > 0);
      assert.equal(capture.after.preview.foliageCoverageMips.status, enabled ? 'applied' : 'disabled');
      if (enabled) {
        const maps = [...new Map(capture.after.selected.map(m => [m.map.uuid, m.map])).values()];
        report.manualMipUploadObserved = maps.some(m => m.dataTexture && m.mipmaps.length > 1 && m.gpuTextureId && m.uploads.some(u => u.level > 0));
        click('Ealdholt_Pause', s => s.paused); const paused = probe();
        click('Ealdholt_Resume', s => !s.paused); const resumed = probe();
        assert.equal(paused.preview.paused, true); assert.equal(resumed.preview.environmentTime, paused.preview.environmentTime);
        report.pauseSmoke = { paused: strip(paused), resumed: strip(resumed) };
        report.disposalSmoke = strip(probe('dispose'));
        report.disposalQualified = report.disposalSmoke.method !== 'unavailable' && report.disposalSmoke.after.disposalEvents.some(e => e.kind === 'texture');
      }
    }
    const [a, b] = report.visits.map(v => v.capture.after);
    const geometry = value => value.selected.map(m => ({ mesh: m.mesh, count: m.count, geometry: m.geometry })).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    assert.deepEqual(geometry(a), geometry(b));
    const mapContract = value => [...new Map(value.selected.map(m => [m.map.baseSha256, { hash: m.map.baseSha256, channel: m.map.channel, effectiveFlipY: m.map.effectiveFlipY, matrix: m.map.matrix, colorSpace: m.map.colorSpace }])).values()];
    assert.deepEqual(mapContract(a), mapContract(b));
    const poseKeys = ['inspectionView', 'actualYawRadians', 'actualTiltDeltaRadians', 'actualZoom', 'miniatureTiltRadians', 'miniatureElevationMetres', 'modelDepthMetres', 'completeMiniatureSolidBoundsMetres', 'pondProbeTexture', 'neutralFillBoundEnvironmentMaterials', 'neutralFillLocalEnvironmentIntensity', 'environmentTime'];
    for (const k of poseKeys) assert.deepEqual(b.preview[k], a.preview[k], k);
    report.exactHeadMatricesMatched = JSON.stringify(a.matrices) === JSON.stringify(b.matrices);
    report.captureHeadStable = report.visits.map(v => JSON.stringify(v.capture.before.matrices) === JSON.stringify(v.capture.after.matrices));
    report.strictPixelComparisonQualified = report.exactHeadMatricesMatched && report.captureHeadStable.every(Boolean);
    const sharp = (await import('sharp')).default, layers = [];
    for (const [i, label] of ['baseline', 'candidate'].entries()) {
      layers.push({ input: Buffer.from(`<svg width="600" height="30"><rect width="600" height="30" fill="#171b1b"/><text x="12" y="21" fill="white" font-size="16">Native Overview / ${label} / Medium / reduced motion</text></svg>`), left: 0, top: i * 630 });
      layers.push({ input: await sharp(resolve(out, label + '.png')).resize(600, 600).toBuffer(), left: 0, top: i * 630 + 30 });
    }
    report.contact = resolve('artifacts/ui-runtime-review.jpg');
    await sharp({ create: { width: 600, height: 1260, channels: 3, background: '#171b1b' } }).composite(layers).jpeg({ quality: 78 }).toFile(report.contact);
    report.passed = true;
  } catch (error) { report.failure = String(error.stack || error); console.error(error.message);
    try { await write('failure-before-devdown.json', strip(probe())); } catch (e) { report.failureProbeError = String(e); }
  } finally {
    try { const final = probe(); report.storageAfter = digest(final.storage); assert.ok(sameStores(final.storage), 'Save conservation cannot qualify without an equal initial byte snapshot.'); report.exactSaveBytesConserved = true; } catch (e) { report.storageCheckError = String(e); report.passed = false; }
    try { await write('console.json', cli('browser', 'logs', { count: 80 })); } catch (e) { report.consoleError = String(e); }
    try { await write('dev-down.json', cli('dev', 'down')); report.devDown = true; } catch (e) { report.devDownError = String(e); report.passed = false; }
    report.completedAt = new Date().toISOString(); await write('verification.json', report); console.log(JSON.stringify({ passed: report.passed, out, contact: report.contact })); if (!report.passed) process.exitCode = 1;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
