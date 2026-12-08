/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { iwsdkDev } from '@iwsdk/vite-plugin-dev';
import { defineConfig, loadEnv } from 'vite';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { generateQuestUI } from '../scripts/generate-quest-ui';
import { generateQuestLegacyUI } from '../scripts/generate-quest-legacy-ui';
import { menuPublicSource, syncMenuAssets } from '../scripts/sync-menu-assets.mjs';
import { stripPrivatePreviewBuildInputs } from '../scripts/private-preview-build-env';
import { privateVillageService } from '../scripts/private-village-service';
import { releaseVillagePlugin } from '../scripts/release-village-build';
import { publicBuildFilter } from '../scripts/public-build-filter';

// Optional hook owned by the Legacy environment workflow (docs/legacy/WORKFLOWS.md):
// mirrors canonical environment assets from the desktop app once that script exists.
const environmentAssets = fileURLToPath(new URL('../scripts/sync-legacy-environment-assets.mjs', import.meta.url));

export default defineConfig(({ command, mode }) => {
  const privateInputs = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'VITE_ELDERBLOOM_');
  stripPrivatePreviewBuildInputs(command, process.env, privateInputs);
  return {
  plugins: [{
    name: 'crownfall-shared-menu',
    async configResolved() {
      syncMenuAssets();
      if (existsSync(environmentAssets)) await (await import(pathToFileURL(environmentAssets).href)).syncLegacyEnvironmentAssets();
      await generateQuestUI(fileURLToPath(new URL('./public/ui/menu.uikitml', import.meta.url)));
      await generateQuestLegacyUI();
    },
    configureServer(server) {
      const shared = fileURLToPath(new URL('../shared/menu/', import.meta.url));
      // Shared Legacy content and copy regenerate the My Legacy panels.
      const legacyContent = fileURLToPath(new URL('../shared/legacy/content/', import.meta.url));
      server.watcher.add([shared, legacyContent, menuPublicSource]);
      const update = (file: string) => {
        if (file.startsWith(shared) || file.startsWith(legacyContent) || file.startsWith(menuPublicSource)) void server.restart();
      };
      server.watcher.on('change', update);
      server.httpServer?.once('close', () => server.watcher.off('change', update));
    },
  // The village's local file service starts and stops with the dev server (scripts/private-village-service.ts).
  }, privateVillageService(privateInputs), iwsdkDev(),
  // Release builds ship the verified local village installation, if any (scripts/release-village-build.ts).
  releaseVillagePlugin({ profiles: ['quest'] }),
  // The build copies only the public files the Quest app requests (scripts/public-build-filter.ts).
  publicBuildFilter('quest')],
  // CROWNFALL_QUEST_PORT moves the runtime off 8081 when another checkout's runtime already holds it on a shared host.
  server: {
    host: '0.0.0.0', port: Number(process.env.CROWNFALL_QUEST_PORT) || 8081, open: false,
    // Module Workers are requested by URL, outside the app root; keep the allowance project-specific.
    fs: { allow: [
      fileURLToPath(new URL('./', import.meta.url)),
      fileURLToPath(new URL('../shared/', import.meta.url)),
      // Quest Classic reuses the desktop search worker, never on the XR render thread.
      fileURLToPath(new URL('../web/src/ai/', import.meta.url)),
      // The lessons' posters and George's lesson voice are imported from the shared web assets.
      fileURLToPath(new URL('../web/src/assets/', import.meta.url)),
      fileURLToPath(new URL('../node_modules/', import.meta.url)),
    ] },
  },
  build: {
    outDir: 'dist',
    sourcemap: process.env.NODE_ENV !== 'production',
    target: 'esnext',
    rollupOptions: { input: './index.html' },
  },
  esbuild: { target: 'esnext' },
  // @drawcall/uikitml otherwise pulls a second three/@pmndrs/uikit graph
  // (its own three vs the app's super-three alias). Duplicate Component classes break
  // instanceof checks → "Only pmndrs/uikit components can be added as children".
  resolve: {
    alias: { 'crownfall-world-bvh': fileURLToPath(new URL('./node_modules/three-mesh-bvh/src/index.js', import.meta.url)), 'crownfall-world-three': fileURLToPath(new URL('./src/legacy/worlds/platform-three.ts', import.meta.url)) },
    dedupe: [
      'three',
      '@pmndrs/uikit',
      '@pmndrs/uikit-horizon',
      '@pmndrs/uikit-lucide',
    ],
  },
  optimizeDeps: {
    exclude: ['@babylonjs/havok'],
    include: [
      // Prewarm the lazy exhibition dependency so its first XR entry never reloads the dev page.
      'chess.js',
      'meshoptimizer',
      'three',
      '@pmndrs/uikit',
      '@pmndrs/uikit-horizon',
      '@pmndrs/uikit-lucide',
      '@drawcall/uikitml',
    ],
    esbuildOptions: { target: 'esnext' },
  },
  publicDir: 'public',
  base: './',
  };
});
