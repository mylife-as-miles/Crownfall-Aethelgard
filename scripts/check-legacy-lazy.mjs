// Check production route boundaries and deferred replay loading after a desktop build.
import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(root, 'main game/package.json'));
const ts = require('typescript');
const app = 'main game';
const dist = join(root, app, 'dist');
const html = await readFile(join(dist, 'index.html'), 'utf8');
const entries = [...html.matchAll(/(?:src|href)=["']([^"']+\.js)["']/g)].map((match) => match[1]);
assert.ok(entries.length, `${app}: production entry exists`);
const startup = new Set();
const visit = async (url, owner = join(dist, 'index.html')) => {
  const path = url.startsWith('/') ? join(dist, url) : resolve(dirname(owner), url);
  if (startup.has(path)) return;
  startup.add(path);
  const code = await readFile(path, 'utf8');
  assert.ok(!/\/ReplayScreen-[^/]+\.js$/.test(path), `${app}: Replay is eager`);
  assert.ok(!code.includes('crownfall.showcase.replays.v1'), `${app}: Replay rules/archive leaked into startup`);
  const source = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
  for (const statement of source.statements) {
    if ((ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) && statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier)) {
      const dependency = statement.moduleSpecifier.text;
      assert.ok(dependency.startsWith('.'), `${app}: unexpected unbundled dependency ${dependency}`);
      await visit(dependency, path);
    }
  }
};
for (const entry of entries) await visit(entry);
const assets = await readdir(join(dist, 'assets'));
const replay = assets.filter((path) => /^ReplayScreen-.*\.js$/.test(path));
assert.equal(replay.length, 1, `${app}: Replay has its own lazy chunk`);
// Bundlers may extract the archive into a shared lazy storage chunk. Verify
// its actual dependency graph and startup isolation instead of its filename.
const replayGraph = new Map();
const visitReplay = async (path) => {
  if (replayGraph.has(path)) return;
  const code = await readFile(path, 'utf8');
  replayGraph.set(path, code);
  const source = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
  for (const statement of source.statements) {
    if ((ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) && statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier)) {
      const dependency = statement.moduleSpecifier.text;
      assert.ok(dependency.startsWith('.'), `${app}: unexpected unbundled Replay dependency ${dependency}`);
      await visitReplay(resolve(dirname(path), dependency));
    }
  }
};
await visitReplay(join(dist, 'assets', replay[0]));
const archiveModules = [...replayGraph].filter(([, code]) => code.includes('crownfall.showcase.replays.v1')).map(([path]) => path);
assert.ok(archiveModules.length, `${app}: Replay lazy graph contains its archive`);
for (const path of archiveModules) assert.ok(!startup.has(path), `${app}: Replay archive is isolated from startup`);
const removedRoutes = /^(?:LegacyScreen|LegacyMatchReview|legacy-match|legacy-experience|fixtures)-.*\.js$/u;
assert.deepEqual(assets.filter(file => removedRoutes.test(file)), [], `${app}: the desktop build contains a removed Legacy route`);
assert.deepEqual(assets.filter(file => /^(?:ealdholt[-_]|welcome-legacy-)/u.test(file)), [], `${app}: the desktop build contains retired lesson media`);
await assert.rejects(access(join(dist, 'video', 'crownfall-ealdholt-opening.mp4')), { code: 'ENOENT' });
console.log(JSON.stringify({ app, startupModules: startup.size, replayChunk: replay[0], passed: true }, null, 2));
