import { constants } from 'node:fs';
import { copyFile, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

// Devvit CLI applies this aggregate cap to hosted webview assets and optional media assets.
const assetLimitBytes = 1024 ** 3;
const defaultDesktopDist = fileURLToPath(new URL('../../main game/dist/', import.meta.url));
const desktopTarget = /<meta\s+name=["']crownfall-target["']\s+content=["']devvit["']\s*\/?\s*>/i;

async function filesIn(root: string) {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  return entries.filter(entry => entry.isFile()).map(entry => relative(root, join(entry.parentPath, entry.name)));
}

export function packageDesktopPost(): Plugin {
  let hostScript: string | undefined;
  return {
    name: 'crownfall-desktop-post',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        if (this.environment.name !== 'client') return;
        const game = bundle['game.html'];
        const scripts = game?.type === 'asset' && typeof game.source === 'string'
          ? game.source.match(/<script\b[^>]*\bsrc=["'][^"']+["'][^>]*><\/script>/gi) : null;
        if (!scripts?.length) throw new Error('Devvit did not build the game’s Reddit navigation script.');
        hostScript = scripts.join('\n');
        delete bundle['game.html'];
        delete bundle['daily.html'];
        delete bundle['friend.html'];
      },
    },
    async writeBundle(options, bundle) {
      if (this.environment.name !== 'client') return;
      if (!options.dir) throw new Error('Devvit needs a client output directory for Crownfall.');
      if (!hostScript) throw new Error('Devvit needs the built navigation script.');

      const desktopDist = resolve(process.env.CROWNFALL_DEVVIT_DESKTOP_DIST ?? defaultDesktopDist);
      const desktopEntry = join(desktopDist, 'index.html');
      const html = await readFile(desktopEntry, 'utf8').catch((error: NodeJS.ErrnoException) => {
        if (error.code !== 'ENOENT') throw error;
        return '';
      });
      if (!desktopTarget.test(html)) {
        throw new Error(`Expected a Devvit-target desktop build at ${desktopEntry}. Run npm run build --prefix devvit from the repository root.`);
      }

      const clientDist = resolve(options.dir);
      const gameHtml = html.replace('</head>', `  ${hostScript}\n  </head>`);
      const dailyHtml = gameHtml.replace('<html ', '<html data-crownfall-entry="daily" ');
      const friendHtml = gameHtml.replace('<html ', '<html data-crownfall-entry="friend" ');
      const publicDir = this.environment.config.publicDir;
      const launcherFiles = [...Object.keys(bundle), ...(publicDir ? await filesIn(publicDir) : [])];
      const desktopFiles = (await filesIn(desktopDist)).map(source => ({
        source: join(desktopDist, source),
        destination: source === 'index.html' ? 'game.html' : source,
      }));
      const additionalEntries = ['daily.html', 'friend.html'];
      if (additionalEntries.some(entry => launcherFiles.includes(entry))) throw new Error('A Crownfall game entry conflicts with the Devvit launcher.');
      const outputFiles = new Set([...launcherFiles, ...additionalEntries]);
      let bytes = Buffer.byteLength(gameHtml) + Buffer.byteLength(dailyHtml) + Buffer.byteLength(friendHtml);
      for (const file of launcherFiles) bytes += (await stat(join(clientDist, file))).size;
      for (const file of desktopFiles) {
        if (outputFiles.has(file.destination)) {
          throw new Error(`The Crownfall and Devvit builds both contain ${file.destination}.`);
        }
        outputFiles.add(file.destination);
        if (file.destination !== 'game.html') bytes += (await stat(file.source)).size;
      }
      if (bytes > assetLimitBytes) {
        throw new Error(`Crownfall needs ${bytes} bytes of Devvit Web assets. The Devvit CLI limit is ${assetLimitBytes} bytes.`);
      }

      // Keep desktop paths relative to the same document root. Publish the entry HTML after its assets.
      for (const file of desktopFiles) {
        if (file.destination === 'game.html') continue;
        const destination = join(clientDist, file.destination);
        await mkdir(dirname(destination), { recursive: true });
        await copyFile(file.source, destination, constants.COPYFILE_FICLONE);
      }
      await Promise.all([
        writeFile(join(clientDist, 'game.html'), gameHtml),
        writeFile(join(clientDist, 'daily.html'), dailyHtml),
        writeFile(join(clientDist, 'friend.html'), friendHtml),
      ]);
      this.environment.logger.info(`Crownfall 3D post: ${(bytes / 1024 ** 2).toFixed(1)} MiB of client assets`);
    },
  };
}
