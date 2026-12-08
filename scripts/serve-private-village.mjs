import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The local file service for the licensed village pack (private-assets/elderbloom, never committed). It serves only
 * the release's verified filenames, to loopback pages only. The desktop and Quest dev servers start it themselves
 * (scripts/private-village-service.ts); `npm run assets:village:serve` runs it on its own.
 */
const taskRoot = dirname(fileURLToPath(import.meta.url));
export const VILLAGE_FOLDER = resolve(taskRoot, '../private-assets/elderbloom');
export const VILLAGE_PORT = 4188;
const types = { glb: 'model/gltf-binary', json: 'application/json', hdr: 'application/octet-stream', md: 'text/plain; charset=utf-8' };

/** The filenames the release lists. The first is the one a running service is recognised by. */
export async function villageAssetNames() {
  const expected = JSON.parse(await readFile(resolve(taskRoot, 'private-village-release.json'), 'utf8'));
  return expected.assets.map(asset => asset.name);
}

/** Starts the service; rejects when the pack is not installed and verified, or the port is taken (`EADDRINUSE`). */
export async function startPrivateVillageServer({ host = '127.0.0.1', port = VILLAGE_PORT } = {}) {
  const report = JSON.parse(await readFile(resolve(VILLAGE_FOLDER, 'installation.json'), 'utf8'));
  if (!report.verified) throw new Error('Verify the village pack before serving it.');
  const allowed = new Set(await villageAssetNames());
  const server = createServer(async (request, response) => {
    const origin = request.headers.origin;
    if (origin && /^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/.test(origin)) {
      response.setHeader('Access-Control-Allow-Origin', origin);
      response.setHeader('Vary', 'Origin');
    }
    response.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    if (request.method === 'OPTIONS') { response.writeHead(204, { 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS' }); response.end(); return; }
    if (!['GET', 'HEAD'].includes(request.method || '')) { response.writeHead(405); response.end(); return; }
    try {
      const name = decodeURIComponent(new URL(request.url || '/', `http://${host}:${port}`).pathname.slice(1));
      // A population site the operator placed beside the model (VITE_ELDERBLOOM_POPULATION_SITE_INPUT); the game checks
      // its bytes and SHA-256 before using it.
      const populationSite = /^ealdholt-population-(?:desktop|quest)-[A-Za-z0-9_.-]+\.json$/.test(name) && !name.includes('..');
      if (!allowed.has(name) && !populationSite) { response.writeHead(404); response.end(); return; }
      const file = resolve(VILLAGE_FOLDER, name), details = await stat(file);
      response.writeHead(200, {
        'Content-Type': types[name.split('.').pop()] || 'application/octet-stream',
        'Content-Length': details.size, 'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      });
      if (request.method === 'HEAD') response.end();
      else createReadStream(file).on('error', () => response.destroy()).pipe(response);
    } catch { if (!response.headersSent) response.writeHead(404); response.end(); }
  });
  await new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(port, host, () => { server.off('error', fail); done(undefined); });
  });
  return server;
}

// Run on its own: node scripts/serve-private-village.mjs
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await startPrivateVillageServer();
  console.log(`Verified local village assets ready at http://127.0.0.1:${VILLAGE_PORT}/`);
}
