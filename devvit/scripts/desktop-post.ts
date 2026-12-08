import { constants } from 'node:fs';
import { copyFile, mkdir, readFile, readdir, stat } from 'node:fs/promises';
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
  return {
    name: 'crownfall-desktop-post',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        if (this.environment.name === 'client') delete bundle['game.html'];
      },
    },
    async writeBundle(options, bundle) {
      if (this.environment.name !== 'client') return;
      if (!options.dir) throw new Error('Devvit needs a client output directory for Crownfall.');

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
      const publicDir = this.environment.config.publicDir;
      const launcherFiles = [...Object.keys(bundle), ...(publicDir ? await filesIn(publicDir) : [])];
      const desktopFiles = (await filesIn(desktopDist)).map(source => ({
        source: join(desktopDist, source),
        destination: source === 'index.html' ? 'game.html' : source,
      }));
      const outputFiles = new Set(launcherFiles);
      let bytes = 0;
      for (const file of launcherFiles) bytes += (await stat(join(clientDist, file))).size;
      for (const file of desktopFiles) {
        if (outputFiles.has(file.destination)) {
          throw new Error(`The Crownfall and Devvit builds both contain ${file.destination}.`);
        }
        outputFiles.add(file.destination);
        bytes += (await stat(file.source)).size;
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
      await copyFile(desktopEntry, join(clientDist, 'game.html'));
      this.environment.logger.info(`Crownfall 3D post: ${(bytes / 1024 ** 2).toFixed(1)} MiB of client assets`);
    },
  };
}
