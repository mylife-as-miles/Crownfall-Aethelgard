import { UIKit, World } from '@iwsdk/core';
import projectOptions from 'virtual:iwsdk-project';
import { CrownfallMenuSystem } from './crownfall-system.js';
import './entry.css';
import { cacheFontAtlases, indexedDbFontAtlasStore, type FontAtlasCacheStats } from './font-atlas-cache.js';
// Optional seam owned by the Legacy environment workflow (docs/legacy/WORKFLOWS.md):
// ?legacyEnvironment registers the Bannerhold environment harness instead of the menu. Development builds only: a
// production build neither carries the harness nor lets a page address replace the menu (Q-20).
const environmentHarness = import.meta.env.DEV
  ? import.meta.glob<{ registerLegacyEnvironmentHarness: (world: World) => void }>('./legacy/environment/harness.ts')
  : {};
const loadHarness = import.meta.env.DEV && new URLSearchParams(window.location.search).has('legacyEnvironment') ? Object.values(environmentHarness)[0] : undefined;
// Before the menu panel loads its fonts: generated MSDF atlases are kept and reused on later starts (Q-11).
const fontAtlasStats: FontAtlasCacheStats = { hits: 0, misses: 0, stored: 0, failures: 0, lastMs: 0 };
const fontAtlasStore = indexedDbFontAtlasStore();
if (fontAtlasStore) cacheFontAtlases(UIKit.TTFLoader.prototype, fontAtlasStore, fontAtlasStats);
if (import.meta.env.DEV) (globalThis as typeof globalThis & { __crownfallFontAtlasCache?: FontAtlasCacheStats }).__crownfallFontAtlasCache = fontAtlasStats;
const container = document.getElementById('scene-container');
const status = document.getElementById('quest-status');
if (!container) throw new Error('Crownfall scene container is missing');
World.create(container as HTMLDivElement, projectOptions).then(async world => {
  if (loadHarness) (await loadHarness()).registerLegacyEnvironmentHarness(world);
  else world.registerSystem(CrownfallMenuSystem);
  document.body.dataset.boot = 'ready';
  // Ready: only Enter VR shows on the key art; the line returns for anything that needs saying (crownfall-system browserStatus).
  if (status) status.textContent = '';
}).catch((error: unknown) => {
  // A headset has no console open; the log is what a remote inspector finds afterwards (Q-15).
  console.error('[Crownfall] The app could not start.', error);
  document.body.dataset.boot = 'failed';
  if (status) status.textContent = 'Crownfall could not open. Check your connection and try again.';
  const retry = document.getElementById('retry-app'); if (retry) retry.hidden = false;
});
document.getElementById('retry-app')?.addEventListener('click', () => window.location.reload());
