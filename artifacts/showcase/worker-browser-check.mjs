import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { Chess } from 'chess.js';
import { chromium } from '../../main game/node_modules/playwright/index.mjs';

const chess = new Chess();
for (let cycle = 0; cycle < 128; cycle++) for (const san of ['Nf3', 'Nf6', 'Ng1', 'Ng8']) chess.move(san);
const pgn = chess.pgn();
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
const workerUrls = [], errors = [];
try {
  const page = await browser.newPage();
  page.on('worker', worker => workerUrls.push(worker.url()));
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/showcase-worker-fixture', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Showcase Worker verification</title><p>Isolated CPU fixture. No graphics or headset performance claim.</p>' }));
  await page.goto('http://localhost:5173/showcase-worker-fixture');
  const result = await page.evaluate(async pgn => {
    // Resolve through the app's allowed module graph before importing shared files.
    await import('/src/showcase/useShowcaseSession.ts');
    const { ShowcaseSession } = await import('/@fs/workspace/Crownfall/shared/showcase/session.ts');
    const { SHOWCASE_STORAGE_KEY } = await import('/@fs/workspace/Crownfall/shared/showcase/catalog.ts');
    const nativeWorker = window.Worker;
    let created = 0, terminated = 0;
    window.Worker = class extends nativeWorker {
      constructor(...args) { super(...args); created++; }
      terminate() { terminated++; super.terminate(); }
    };
    const longTasks = [];
    const observer = new PerformanceObserver(list => longTasks.push(...list.getEntries().map(entry => ({ start: entry.startTime, duration: entry.duration }))));
    observer.observe({ type: 'longtask' });
    let last = performance.now(), maxHeartbeatGap = 0, beats = 0;
    const heartbeat = setInterval(() => { const now = performance.now(); maxHeartbeatGap = Math.max(maxHeartbeatGap, now - last); last = now; beats++; }, 1);
    const assert = (condition, message) => { if (!condition) throw new Error(message); };
    const entry = { id: 'fixture-0', title: 'Exhibition', source: 'import', arena: 0, createdAt: '2026-01-01T00:00:00Z', pgn, result: '*', plies: 999999 };
    const raw = JSON.stringify({ version: 1, entries: Array.from({ length: 12 }, (_, index) => ({ ...entry, id: `fixture-${index}` })) });
    let writes = 0;
    const storage = { getItem: key => key === SHOWCASE_STORAGE_KEY ? raw : null, setItem: () => { writes++; } };
    let start = performance.now();
    const session = new ShowcaseSession({ storage }); const constructorMs = performance.now() - start;
    assert(session.snapshot.storage === 'loading', 'archive must expose loading');
    const hydration = await session.ready;
    assert(hydration.ok, `archive worker must succeed: ${hydration.message}`); const hydrationMs = performance.now() - start;
    assert(session.snapshot.library.length === 12, 'archive must contain12 entries');
    assert(session.snapshot.library.every(item => item.plies === 512), 'move counts must be validated in Worker');
    assert(writes === 0, 'hydration cannot write');

    start = performance.now(); const opening = session.load(session.snapshot.library[0]);
    assert(session.snapshot.phase === 'opening', 'opening must be observable');
    assert((await opening).ok, '512ply Worker open must succeed'); const openingMs = performance.now() - start;
    assert(session.snapshot.record.frames.length === 513, 'timeline must contain all frames');
    assert(Object.isFrozen(session.snapshot.record.frames[512].pieces[0]), 'structured clone must be refrozen');
    session.seek(512); const endFen = session.snapshot.frame.fen; session.seek(0); session.seek(512);
    assert(session.snapshot.frame.fen === endFen, 'seek must remain equivalent');

    const imported = new ShowcaseSession({ storage: null }); start = performance.now();
    const importedResult = await imported.import(pgn); const importMs = performance.now() - start;
    assert(!importedResult.ok && imported.snapshot.record?.plies === 512, 'storage refusal must retain imported visit replay');
    const portable = imported.exportJSON();
    const json = new ShowcaseSession({ storage: null }); await json.import(portable);
    assert(json.snapshot.record?.frames[512].fen === endFen, 'JSON archive format must round trip');

    const prior = session.snapshot.record;
    const pending = session.load(session.snapshot.library[1]); session.cancelOpening();
    assert(!(await pending).ok && session.snapshot.record === prior, 'abort must preserve active record');
    const abortedArchive = new ShowcaseSession({ storage }); abortedArchive.dispose();
    assert(!(await abortedArchive.ready).ok, 'disposed archive must not publish');

    const failingWorker = window.Worker;
    window.Worker = class { constructor() { throw new Error('fixture Worker blocked'); } };
    const failed = await session.load(session.snapshot.library[2]);
    const failedArchive = new ShowcaseSession({ storage }); const archiveFailure = await failedArchive.ready;
    window.Worker = failingWorker;
    assert(!failed.ok && session.snapshot.record === prior, 'Worker creation failure must preserve active record');
    assert(!archiveFailure.ok && writes === 0 && failedArchive.snapshot.storage === 'corrupt', 'Worker archive failure must preserve original bytes and block writes');
    assert(failedArchive.snapshot.error.includes('could not start'), 'Worker failure must be visible');

    const exhibition = new ShowcaseSession({ storage: null }); start = performance.now();
    const generated = await exhibition.generate({ seed: 1 }); const generationMs = performance.now() - start;
    assert(generated?.plies === 96 && generated.result === '*', 'realWorker seeded generation must match domain');
    for (const value of [session, imported, json, abortedArchive, failedArchive, exhibition]) value.dispose();
    await new Promise(resolve => setTimeout(resolve, 100));
    clearInterval(heartbeat); observer.disconnect(); window.Worker = nativeWorker;
    return { constructorMs, hydrationMs, openingMs, importMs, generationMs, maxHeartbeatGapMs: maxHeartbeatGap, heartbeatTasks: beats, longTasks, workersCreated: created, workersTerminated: terminated, archiveBytes: new TextEncoder().encode(raw).byteLength, recordPlies: 512, writes,
      checks: ['12×512-ply Worker hydration', '512-ply Worker open and strict PGN import', 'JSON frame roundtrip', 'structured clone immutable boundaries', 'cancelOpening preserves prior record', 'dispose prevents archive publication', 'forced Worker creation failure preserves record/archive', 'seeded96-ply legal Worker generation'] };
  }, pgn);
  assert.equal(errors.length, 0, errors.join('\n'));
  // Jobs cancelled before script startup may never emit Playwright's worker event.
  assert.ok(workerUrls.length >= 5);
  assert.equal(result.workersCreated, result.workersTerminated);
  const evidence = { scope: 'Real Chromium module Worker CPU fixture; no graphics, XR or physical headset claims.', result, workerUrls, errors };
  await writeFile(new URL('./worker-browser-check.json', import.meta.url), `${JSON.stringify(evidence, null, 2)}\n`);
  console.log(JSON.stringify(evidence, null, 2));
} finally { await browser.close(); }
