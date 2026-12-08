import type { Server } from 'node:http';
import { startPrivateVillageServer, villageAssetNames } from './serve-private-village.mjs';

/**
 * Starts the licensed village's local file service with the dev server, so My Legacy's village loads without a
 * second terminal. It runs only for `vite` / `iwsdk dev` (never a build), only when the app's ignored
 * `.env.development.local` points VITE_ELDERBLOOM_PREVIEW_URL at a loopback address, and only when the pack is
 * installed (`npm run assets:village:install`). Otherwise the village shows its own "unavailable" notice, as before.
 *
 * The desktop and Quest dev servers can run side by side: the first starts the service, the second finds it already
 * answering and uses it. A dev server's restart (an edited config) keeps it running; it stops when the last dev
 * server in this process stops.
 */

/** What decides whether, and where, the service should run: the configured preview address. */
export function villageServiceTarget(previewUrl: string | undefined): { host: string; port: number } | { skip: string } {
  if (!previewUrl) return { skip: 'no village preview address is configured' };
  let url: URL;
  try { url = new URL(previewUrl); } catch { return { skip: 'the village preview address is not a URL' }; }
  if (url.protocol !== 'http:') return { skip: 'the village preview address is not plain http' };
  const host = url.hostname === 'localhost' ? '127.0.0.1' : url.hostname;
  if (host !== '127.0.0.1') return { skip: `the village is served from ${url.host}, not this machine` };
  return { host, port: Number(url.port) || 80 };
}

/** One service per process, kept across the config reloads a dev-server restart makes (globalThis, not module state). */
type Shared = { server: Server | null; users: number; starting: Promise<Server | null> | null; watch: ReturnType<typeof setInterval> | null };
const key = Symbol.for('crownfall.private-village-service');
const shared = ((globalThis as Record<symbol, unknown>)[key] ??= { server: null, users: 0, starting: null, watch: null }) as Shared;
shared.watch ??= null;

/** How often a dev server using another process's service checks it is still there. */
export const VILLAGE_TAKEOVER_MS = 3000;

async function answering(host: string, port: number): Promise<boolean> {
  try {
    const [probe] = await villageAssetNames();
    const response = await fetch(`http://${host}:${port}/${encodeURIComponent(probe ?? '')}`, { method: 'HEAD', signal: AbortSignal.timeout(1500) });
    return response.ok;
  } catch { return false; }
}

/** The parts of a Vite dev server this uses. scripts/ is shared by both apps and has no Vite of its own to type against. */
type DevServer = { httpServer: { once(event: 'close', listener: () => void): unknown } | null; config: { logger: { info(message: string): void; warn(message: string): void } } };

export function privateVillageService(loaded: Record<string, string>): { name: string; apply: 'serve'; configureServer(server: DevServer): Promise<void> } {
  return {
    name: 'crownfall-private-village-service',
    apply: 'serve',
    async configureServer(server) {
      const target = villageServiceTarget(process.env.VITE_ELDERBLOOM_PREVIEW_URL || loaded.VITE_ELDERBLOOM_PREVIEW_URL);
      if ('skip' in target) return;
      const log = server.config.logger;
      const address = `http://${target.host}:${target.port}/`;
      shared.users++;
      server.httpServer?.once('close', () => {
        if (--shared.users > 0) return;
        if (shared.watch) { clearInterval(shared.watch); shared.watch = null; }
        if (!shared.server) return;
        const stopping = shared.server; shared.server = null;
        stopping.close(); stopping.closeAllConnections?.();
      });
      if (shared.server) return;

      // Starts the service here. `quiet` is for the takeover checks: a port still in use is the expected answer there.
      const start = (quiet: boolean): Promise<Server | null> => {
        shared.starting ??= startPrivateVillageServer(target).then(
          (started) => {
            // A dev server that stopped while this one was starting leaves nobody to use it.
            if (shared.users === 0) { started.close(); return null; }
            shared.server = started;
            if (shared.watch) { clearInterval(shared.watch); shared.watch = null; }
            log.info(quiet ? `  village assets  taken over at ${address} (the dev server that ran it stopped)` : `  village assets  ${address}`);
            return started;
          },
          async (error: NodeJS.ErrnoException) => {
            if (error.code === 'EADDRINUSE') {
              if (!quiet) {
                if (await answering(target.host, target.port)) log.info(`  village assets  already running at ${address}`);
                else log.warn(`  village assets  port ${target.port} is taken by something else; the village will be unavailable until it is free`);
              }
              watch();
            } else if (!quiet) {
              if (error.code === 'ENOENT') log.warn('  village assets  the licensed village pack is not installed (npm run assets:village:install); the village will be unavailable');
              else log.warn(`  village assets  could not start: ${error.message}`);
            }
            return null;
          },
        ).finally(() => { shared.starting = null; });
        return shared.starting;
      };
      // Another process holds the port (the other app's dev server, usually). When it stops, its service goes with it,
      // so this one checks every few seconds and starts the service itself once the port is free.
      const watch = () => {
        if (shared.watch) return;
        shared.watch = setInterval(() => {
          if (shared.users === 0 || shared.server || shared.starting) return;
          void answering(target.host, target.port).then((up) => { if (!up && !shared.server && shared.users > 0) void start(true); });
        }, VILLAGE_TAKEOVER_MS);
        shared.watch.unref?.();
      };
      await start(false);
    },
  };
}
