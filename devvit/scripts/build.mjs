import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const devvitRoot = fileURLToPath(new URL('../', import.meta.url));
const desktopRoot = fileURLToPath(new URL('../../main game/', import.meta.url));
const desktopDist = fileURLToPath(new URL('../.build/desktop/', import.meta.url));
const cli = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url));

const desktop = spawnSync(process.execPath, [
  process.env.npm_execpath, '--prefix', desktopRoot, 'run', 'build', '--',
  '--mode', 'devvit', '--outDir', desktopDist, '--emptyOutDir',
], { stdio: 'inherit' });
if (desktop.error) throw desktop.error;
if (desktop.status !== 0) process.exit(desktop.status ?? 1);

const devvit = spawnSync(process.execPath, [cli, 'build', ...process.argv.slice(2)], {
  cwd: devvitRoot,
  env: { ...process.env, CROWNFALL_DEVVIT_DESKTOP_DIST: desktopDist },
  stdio: 'inherit',
});
if (devvit.error) throw devvit.error;
process.exitCode = devvit.status ?? 1;
