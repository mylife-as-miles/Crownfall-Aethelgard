import {NATURAL_RIPARIAN_NATIVE_ASSET_ID,NATURAL_RIPARIAN_ASSET_PATH,NATURAL_RIPARIAN_FILES} from '../../shared/legacy/aethelgard/environment/natural-riparian-manifest';
import {SCANNED_SHRUB_NATIVE_ASSET_ID,SCANNED_SHRUB_ASSET_PATH,SCANNED_SHRUB_ASSETS} from '../../shared/legacy/aethelgard/environment/scanned-shrub-assets';
import { AssetType, defineAssets } from '@iwsdk/core';
import { CHRONICLES_MAP, CHRONICLES_TITLE } from '../../shared/chronicles/content';
import { ARENAS } from '../../shared/menu/content';
import { QUEST_SORCERER_MODEL, questMenuArt } from '../../shared/menu/derived-assets';
import { QUEST_CHRONICLE_IDS } from './ui-contract.js';
import { archiveAssets } from './chronicles/archive-assets.js';
import { ATLAS_BOOK_MATERIALS } from '../../shared/chronicles/archive/book-materials';
import { LAUNCH_ARTWORK } from '../../shared/menu/launch';
import atmosphere from './scene-assets/atmosphere.scene-asset.js';
import { LEGACY_MANIFEST } from './legacy/legacy-manifest.js';
import { EALDHOLT_POND_PROBE_ASSET_ID, readEaldholtPondProbeConfig } from '../../shared/legacy/aethelgard/environment/pond-probe-config.js';
import { EALDHOLT_RESIDENT_PREVIEW_ASSET_ID, readEaldholtResidentPreviewInput } from '../../shared/legacy/aethelgard/resident-preview-input.js';
import { bundledReleaseVillageMarker, readReleaseVillage, releaseEaldholtPondProbeConfig, releaseVillageUrls } from '../../shared/legacy/aethelgard/release-village.js';
const publicUrl = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`;
// Local inspection only: the Fab source and optimized copies stay outside public/.
// This entry is lazy and unused by the active menu scene.
const villagePreviewUrl = import.meta.env.DEV && import.meta.env.VITE_ELDERBLOOM_PREVIEW_URL;
/** The Quest village a release build bundled (scripts/release-village-build.ts), served by the game's own
 * host under its base. Null in development, which keeps its local asset server, and in builds without it. */
export const ealdholtQuestReleaseVillage = (() => {
  if (import.meta.env.DEV) return null;
  const village = readReleaseVillage(bundledReleaseVillageMarker(), 'quest');
  if (!village) return null;
  const urls = releaseVillageUrls(village, import.meta.env.BASE_URL);
  return Object.freeze({ village, urls, pondProbe: releaseEaldholtPondProbeConfig(village, 'quest', urls) });
})();
export const ealdholtQuestPreviewModelUrl = villagePreviewUrl
  ? new URL('elderbloom-village-quest-coastal-pond-foliage-candidate-v2-normal16.glb', villagePreviewUrl).href
  : ealdholtQuestReleaseVillage?.urls.model ?? '';
// Invalid private configuration must not break Home's deterministic manifest.
// The preview retries validation on entry and surfaces its own load failure.
const privatePondProbe = (() => {
  if (!villagePreviewUrl) return ealdholtQuestReleaseVillage?.pondProbe ?? null;
  try { return readEaldholtPondProbeConfig(import.meta.env.VITE_ELDERBLOOM_POND_PROBES, 'quest', ealdholtQuestPreviewModelUrl); }
  catch { return null; }
})();
const privateResidentPreview = (() => {
  if (!villagePreviewUrl) return null;
  try { return readEaldholtResidentPreviewInput(import.meta.env.VITE_ELDERBLOOM_RESIDENT_PREVIEW, 'quest', ealdholtQuestPreviewModelUrl); }
  catch { return null; }
})();
declare const __CROWNFALL_RELEASE_VILLAGE__: unknown;
/** A production build without the release village never takes the village route, so its village entries are
 * left out with the village's public files (Q-10; scripts/public-build-filter.ts). */
const VILLAGE_ROUTE_BUILT = import.meta.env.DEV
  || (typeof __CROWNFALL_RELEASE_VILLAGE__ !== 'undefined' && __CROWNFALL_RELEASE_VILLAGE__ !== null);
export default defineAssets({
  'crownfall-launch-artwork': { url: publicUrl(LAUNCH_ARTWORK), type: AssetType.Texture, name: 'Herald launch artwork', priority: 'lazy' },
  ...(VILLAGE_ROUTE_BUILT ? {
    [NATURAL_RIPARIAN_NATIVE_ASSET_ID]: {url:publicUrl(NATURAL_RIPARIAN_ASSET_PATH+NATURAL_RIPARIAN_FILES.native),type:AssetType.GLTF,name:'Verdant Trail natural bank grass and meadow stems',priority:'lazy' as const},
    [SCANNED_SHRUB_NATIVE_ASSET_ID]: {url:publicUrl(SCANNED_SHRUB_ASSET_PATH+SCANNED_SHRUB_ASSETS.native.file),type:AssetType.GLTF,name:'Verdant Trail scanned woodland undergrowth',priority:'lazy' as const},
    'ealdholt-regional-rocks-near': {url:publicUrl('assets/legacy/environment/aethelgard/namaqualand-rocks-v1/rocks-quest.glb'),type:AssetType.GLTF,name:'Namaqualand woodland boulders',priority:'lazy' as const},
    'ealdholt-regional-rocks-far': {url:publicUrl('assets/legacy/environment/aethelgard/namaqualand-rocks-v1/rocks-far.glb'),type:AssetType.GLTF,name:'Namaqualand distant boulders',priority:'lazy' as const},
    'ealdholt-regional-vegetation': {url:publicUrl('assets/legacy/environment/aethelgard/regional-v1/vegetation-quest.glb'),type:AssetType.GLTF,name:'Ealdholt regional mixed woodland',priority:'lazy' as const},
    'ealdholt-regional-western-fort': {url:publicUrl('assets/legacy/environment/aethelgard/regional-v1/western-fort-far.glb'),type:AssetType.GLTF,name:'Ealdholt western coastal fort',priority:'lazy' as const},
    'ealdholt-regional-temple-ruins': {url:publicUrl('assets/legacy/environment/aethelgard/regional-v1/temple-ruins-far.glb'),type:AssetType.GLTF,name:'Ealdholt inland temple ruins',priority:'lazy' as const},
  } : {}),
  ...(villagePreviewUrl ? {
    'aethelgard-village-desktop-preview': { url: new URL('elderbloom-village-desktop-coastal-full-woodland-candidate-v5.glb', villagePreviewUrl).href, type: AssetType.GLTF, name: 'House Ealdholt — desktop environment inspection', priority: 'lazy' as const },
  } : {}),
  ...(ealdholtQuestPreviewModelUrl ? {
    'aethelgard-village-quest-preview': { url: ealdholtQuestPreviewModelUrl, type: AssetType.GLTF, name: 'House Ealdholt — Quest LOD inspection', priority: 'lazy' as const },
    'ealdholt-preview-panel': { url: publicUrl('ui/ealdholt-preview.uikitml'), type: AssetType.UIKitML, name: 'House Ealdholt — first visit preview', priority: 'lazy' as const },
    'ealdholt-inherited-touch': { url: publicUrl('ui/ealdholt-inherited-touch.uikitml'), type: AssetType.UIKitML, name: 'House Ealdholt — inherited touch tray', priority: 'lazy' as const },
  } : {}),
  ...(privatePondProbe ? {
    [EALDHOLT_POND_PROBE_ASSET_ID]: { url: privatePondProbe.hdrUrl, type: AssetType.HDRTexture, name: 'Private baked village pond radiance', priority: 'lazy' as const },
  } : {}),
  ...(privateResidentPreview ? {
    [EALDHOLT_RESIDENT_PREVIEW_ASSET_ID]: { url: privateResidentPreview.actor.url, type: AssetType.GLTF, name: 'Private standing resident inspection', priority: 'lazy' as const },
  } : {}),
  'crownfall-atmosphere': atmosphere,
  'crownfall-menu': { url: publicUrl('ui/menu.uikitml'), type: AssetType.UIKitML, name: 'Crownfall Menu' },
  'crownfall-now-playing': { url: publicUrl('ui/now-playing.uikitml'), type: AssetType.UIKitML, name: 'Crownfall Now Playing', priority: 'lazy' },
  // Soundtrack URLs belong to shared/menu/soundtrack. Its single streaming
  // HTMLAudioElement owns transport; AssetManager does not decode six MP3s.
  // My Legacy's panels load on its first entry, never before Home is interactive.
  [LEGACY_MANIFEST.panelManifestId]: { url: publicUrl(LEGACY_MANIFEST.panelDocumentPath), type: AssetType.UIKitML, name: 'My Legacy Panel', priority: 'lazy' },
  [LEGACY_MANIFEST.dockManifestId]: { url: publicUrl(LEGACY_MANIFEST.dockDocumentPath), type: AssetType.UIKitML, name: 'My Legacy Dock', priority: 'lazy' },
  // The backdrop's generated copy: Idle only, 1024-pixel maps (shared/menu/derived-assets.ts, Q-09).
  sorcerer: { url: publicUrl(QUEST_SORCERER_MODEL), type: AssetType.GLTF, name: 'Crownfall Sorcerer', priority: 'lazy' },
  ...Object.fromEntries(ARENAS.map((arena, index) => [`arena-${index}`, { url: publicUrl(questMenuArt(arena.source)), type: AssetType.Texture, name: arena.label, priority: 'lazy' as const }])),
  // The Atlas diorama's albedo; the Home tile draws the same synced file.
  [QUEST_CHRONICLE_IDS.mapAsset]: { url: publicUrl(CHRONICLES_MAP.src), type: AssetType.Texture, name: CHRONICLES_TITLE, priority: 'lazy' },
  [ATLAS_BOOK_MATERIALS.questAsset]: { url: publicUrl(ATLAS_BOOK_MATERIALS.root + ATLAS_BOOK_MATERIALS.quest), type: AssetType.Texture, name: 'Atlas photo leather cover', priority: 'lazy' },
  ...archiveAssets(publicUrl),
});
