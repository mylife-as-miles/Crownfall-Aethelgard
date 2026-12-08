import { createEaldholtOpenWater } from './open-water-runtime.js';
import {createEaldholtGardenPlanting} from './garden-planting';
import {createEaldholtGardenLife,createGardenSoundscape} from './garden-life';
import type {MenuEffectsOutput} from '../../../../shared/menu/audio';
import {createBuildingDamageVisuals,type BuildingDamageVisuals} from './building-damage';
import {createBuildingEmergencySitesAsync,type BuildingEmergencySites} from './building-emergency-sites';
import {prepareVillageWorkplaces,type VillageWorkplaces} from './village-workplaces';
import {createDefaultCrowdLoader} from './characters/crowd-residents';
import {createEmergencyActionVisuals,type EmergencyActionVisuals} from './emergency-action-visuals';
import {createBuildingDisasterEffects,type BuildingDisasterEffects} from './building-disaster-effects';
import {createBuildingDisasterFrame,buildingDisasterIncidents} from '../../../../shared/legacy/aethelgard/observer/building-disaster-view';
import type {BuildingDisasterProjectionSource} from '../../../../shared/legacy/aethelgard/observer/building-disaster-projection';
import {createWorldResourceRetirementFence} from './world-resource-retirement';
import {createVillageNightLights, type VillageNightLights} from './village-night-lights';
import {NATURAL_RIPARIAN_NATIVE_ASSET_ID} from '../../../../shared/legacy/aethelgard/environment/natural-riparian-policy';
import {SCANNED_SHRUB_NATIVE_ASSET_ID,scannedShrubAssetMetadataMatches} from '../../../../shared/legacy/aethelgard/environment/scanned-shrub-assets';
import {borrowRealisticTreeSource,normalizeRealisticTreeSource} from './realistic-tree-source';
import {createWorldEnvironment,type WorldEnvironment} from './world-environment';
import {createWorldPresentationClock} from '../../../../shared/legacy/aethelgard/environment/world-presentation-clock';
import {createNativeObserverRecovery,describeNativeRecovery} from './native-observer-recovery';
import {describeVillageWorld} from '../../../../shared/legacy/aethelgard/environment/world-status';
import {createWorldRain,type WorldRain} from './world-rain';
import {getVillagePopulationTime} from '../../../../shared/legacy/aethelgard/characters/village-population-runtime';
import {createRegionalForest,type RegionalForest} from './regional-forest';
import {createRegionalLandmarks,type RegionalLandmarks} from './regional-landmarks';
import {loadEaldholtRegionalWoodland,type EaldholtRegionalWoodland} from './regional-woodland';
import {createWorldVoxelGI, type WorldVoxelGI} from './voxel-gi';
import {createAuthoredTerrainStream, type AuthoredTerrainStream} from './terrain-stream';
import {createAuthoredArchitectureSuffixVisibility, type AuthoredArchitectureSuffixVisibility} from './architecture-suffix-visibility';
import { createEaldholtWoodlandVisibility, type EaldholtWoodlandVisibility } from './woodland-visibility';
import {createEaldholtTreeHlod, type EaldholtTreeHlod} from './vegetation-hlod';
import {createVegetationPrototypeResources} from './vegetation-prototype';
import {createVegetationCellHlod, type VegetationCellHlod} from './vegetation-cell-hlod';
import {createGrassGroundLook, type GrassGroundLook} from './grass-ground-look';
import {identifySourceVegetation} from '../../../../shared/legacy/aethelgard/environment/source-vegetation-kind';
import {createVegetationPreparationWorker} from './vegetation-worker';
import {createWorldPreparationQueue, type WorldPreparationQueue} from '../../../../shared/legacy/aethelgard/environment/world-preparation-queue';
// Private development slices: unsaved preview or explicit inherited entry.
// The host owns navigation, pause and XR exit; the shared visit owns all saves.
import { AssetManager, Box3, InstancedMesh, Matrix4, Object3D, Vector3, PokeInteractable, RayInteractable } from '@iwsdk/core';
import type { Camera, Entity, UIKit, UIKitMLAsset, World } from '@iwsdk/core';
import { EALDHOLT_LOADING_COPY, EALDHOLT_PREVIEW_COPY as C } from '../../../../shared/legacy/aethelgard/copy';
import { EALDHOLT_INHERITED_COPY as I } from '../../../../shared/legacy/aethelgard/inherited-copy';
import { createBrowserInheritedSessionStore } from '../../../../shared/legacy/aethelgard/inherited-browser-store';
import { createInheritedVisit, type InheritedVisit, type InheritedVisitSnapshot } from '../../../../shared/legacy/aethelgard/inherited-visit';
import { createHouseholdRuntime, parseHouseholdRuntimeSeed, type HouseholdRuntime, type HouseholdRuntimeSnapshot } from '../../../../shared/legacy/aethelgard/household-runtime';
import { createBrowserHouseholdStore } from '../../../../shared/legacy/aethelgard/household-browser-store';
import { householdSeedUrl, loadHouseholdSeed } from '../../../../shared/legacy/aethelgard/household-seed-loader';
import { getHouseholdActivityPanel, HOUSEHOLD_RUNTIME_COPY } from '../../../../shared/legacy/aethelgard/household-runtime-copy';
import { EALDHOLT_PEOPLE_DRAFT, getEaldholtDraftDialogue } from '../../../../shared/legacy/aethelgard/people-draft';
import { getEaldholtDraftFollowup } from '../../../../shared/legacy/aethelgard/people-followups';
import { EALDHOLT_HOUSE } from '../../../../shared/legacy/aethelgard/house';
import { EALDHOLT_VILLAGE_VIEWS } from '../../../../shared/legacy/aethelgard/village-views';
import { describeInheritedBannerPart, INHERITED_BANNER_PARTS } from '../../../../shared/legacy/aethelgard/banner-editor';
import { defaultHeraldry, heraldryEquals } from '../../../../shared/legacy/content/heraldry';
import type { LegacyComfort, LegacyHostActions, LegacyHostStatus } from '../legacy-experience.js';
import { HeraldryTexture } from '../heraldry-texture.js';
import { captureEntityOwner, disposeOwnedEntity, isCurrentEntityOwner } from '../entity-owner.js';
import type { EntityOwner } from '../entity-owner.js';
import { spatialText } from '../spatial-text.js';
import type { MenuSound } from '../../../../shared/menu/audio';
import { EALDHOLT_PANEL, EALDHOLT_TOUCH, EALDHOLT_PREVIEW_ASSETS, EALDHOLT_PREVIEW_NAMES, EALDHOLT_PREVIEW_VIEWS, EALDHOLT_TOUCH_TARGETS, EALDHOLT_EAGLE_PERCHES, previewId as id, type EaldholtEaglePerch } from './preview-contract.js';
import { placeEaldholtTouchTray } from './preview-touch';
import { householdActivityReadingHeading, householdActivityReadingPages, householdActivityResidentIndex } from './household-activity-reading';
import { createEaldholtPreviewFlow, EALDHOLT_EDITOR_PAGES, EALDHOLT_PRESETS, inheritedPartRelevant, reduceEaldholtPreviewFlow } from './preview-flow.js';
import type { EaldholtPreviewEvent, EaldholtPreviewFlow } from './preview-flow.js';
import { EALDHOLT_MAX_ZOOM, EALDHOLT_PRESENTATION_TILT, EALDHOLT_SOURCE_SCALE, EALDHOLT_VIEWER_CLEARANCE, ealdholtFocusRadius, ealdholtTabletopView, ealdholtTurnDelta, ealdholtVillageDepth, ealdholtVillageDepthForView, ealdholtViewForwardSupport, ealdholtVillageElevation, placeEaldholtPreviewSky } from './preview-placement.js';
import { createEaldholtVillageFire } from './village-fire.js';
import type { EaldholtVillageFire } from './village-fire.js';
import { applyEaldholtWaterLook } from './water-look.js';
import type { EaldholtWaterLook } from './water-look.js';
import { applyEaldholtGroundAo } from './ground-look.js';
import type { EaldholtGroundLook } from './ground-look.js';
import { loadEaldholtGroundAlbedoDetail } from './ground-albedo-detail.js';
import type { EaldholtGroundAlbedoDetail } from './ground-albedo-detail.js';
import { loadEaldholtValleyGroundSet, type EaldholtValleyGroundSet } from './woodland-ground.js';
import { ealdholtPondProbeValleyArtStatus } from '../../../../shared/legacy/aethelgard/environment/woodland-ground.js';
import { applyEaldholtExportRepairs } from './export-repairs.js';
import type { EaldholtExportRepairHandle } from './export-repairs.js';
import { EaldholtModelOwner } from './preview-model-owner.js';
import { createEaldholtAtmosphere, type EaldholtAtmosphere } from './village-atmosphere.js';
import {createEaldholtRegionalHorizonView} from './regional-horizon-view.js';
import { createEaldholtRiverValley, type EaldholtRiverValley } from './river-valley.js';
import { createEaldholtRiverWoodland, type EaldholtRiverWoodland } from './river-woodland.js';
import { createEaldholtBankLandform, type EaldholtBankLandform } from './bank-landform.js';
import { createEaldholtCoastalContinuity, type EaldholtCoastalContinuity } from './coastal-continuity.js';
import { createEaldholtOuterContinuation, type EaldholtOuterContinuation } from './outer-continuation.js';
import { createEaldholtFarSurroundBridge, type EaldholtFarSurroundBridge } from './far-surround.js';
import { EALDHOLT_NATIVE_FAR_PROJECTION_READY } from '../../../../shared/legacy/aethelgard/environment/far-surround-projection';
import { createEaldholtRiverMargin, type EaldholtRiverMargin } from './river-margin.js';
import { createEaldholtWoodlandUnderstory, type EaldholtWoodlandUnderstory } from './woodland-understory.js';
import { createEaldholtFoliageDensity, type EaldholtFoliageDensity } from './foliage-density.js';
import { applyEaldholtFoliageCoverageMips, type EaldholtFoliageCoverageMips } from './foliage-coverage-mips.js';
import { applyEaldholtNeutralFill, type EaldholtNeutralFill } from './neutral-fill.js';
import { applyEaldholtPondShore, type EaldholtPondShore } from './pond-shore.js';
import { EALDHOLT_POND_PROBE_ASSET_ID, loadEaldholtPondProbeIdentity, readEaldholtPondProbeConfig } from '../../../../shared/legacy/aethelgard/environment/pond-probe-config.js';
import { applyEaldholtBorrowedPondProbe, loadEaldholtBorrowedPondProbeById, type EaldholtPondProbeBinding } from './pond-probe-texture.js';
import { ealdholtQuestPreviewModelUrl, ealdholtQuestReleaseVillage } from '../../assets.js';
import { EALDHOLT_RESIDENT_PREVIEW_ASSET_ID, EALDHOLT_RESIDENT_PREVIEW_ID, readEaldholtResidentPreviewInput, type EaldholtResidentPreviewInput } from '../../../../shared/legacy/aethelgard/resident-preview-input';
import { createEaldholtResidentActors, type EaldholtResidentActors } from './resident-actors';
import { loadNativeVerifiedResidentPreviewAsset, readNativeResidentSourceBounds } from './resident-preview-assets';
import { EALDHOLT_LOCAL_POND_NORMAL_STRENGTH, EALDHOLT_LOCAL_POND_ROUGHNESS } from '../../../../shared/legacy/aethelgard/environment/pond-probe.js';
import { placeEaldholtVillageDaylight, type EaldholtVillageDaylight } from './village-daylight';
import { EALDHOLT_INTERFACE_COPY as UI } from '../../../../shared/legacy/aethelgard/interface-copy';
import { EALDHOLT_UI_THEME } from '../../../../shared/legacy/aethelgard/ui-theme';
import { loadEaldholtPopulationSite, readEaldholtPopulationSiteInput, type EaldholtPopulationSiteInput } from '../../../../shared/legacy/aethelgard/characters/population-site-input';
import { applyVillageSiteRigidClearance, createEaldholtVillageSite, validateVillageSiteRigidClearance, validateVillageSiteWorkplaceAnchors, type VillageSiteLayout, type VillageSitePlaceBinding, type VillageSiteResidentPlaceBinding } from '../../../../shared/legacy/aethelgard/characters/village-site';
import { getHouseholdArtSet } from '../../../../shared/legacy/aethelgard/characters/household-art-sets';
import { createVillagePopulationStore, type VillagePopulationStore } from '../../../../shared/legacy/aethelgard/characters/village-population-store';
import { sampleVillagePopulationRuntime,type VillagePopulationRuntime } from '../../../../shared/legacy/aethelgard/characters/village-population-runtime';
import { createVillageAmbientLife } from '../../../../shared/legacy/aethelgard/characters/village-ambient-life';
import { EALDHOLT_POPULATION_ASSET_SHA256 } from '../../../../shared/legacy/aethelgard/characters/population-asset-integrity';
import { parsePopulationMotionEvidence } from '../../../../shared/legacy/aethelgard/characters/population-motion-clearance';
import { createEaldholtPopulationDiagnosticsCache, createEaldholtVillagePopulationView, type EaldholtVillagePopulationView } from './village-population-view';
import { emitLessonSignal, reportLessonCapability } from '../../../../shared/lessons/signals'; // [game-lessons]
import { chooseInheritedBannerPreset } from '../../../../shared/legacy/aethelgard/entry-draft'; // [lessons]
import * as WalkThree from '@iwsdk/core';
import { MeshBVH } from 'three-mesh-bvh';
import type { WalkObstacle } from '../../../../shared/legacy/exploration/walk';
import { EALDHOLT_WALK_COPY } from '../../../../shared/legacy/aethelgard/walk-copy';
import { buildVillageWalkGround, villageWalkTray, type VillageWalkBuild } from './village-walk';
import { VillageWalkView } from './village-walk-view';

const FADE = Array.from({ length: 13 }, (_, i) => ({ opacity: i / 12 }));
const NORMAL = { backgroundColor: EALDHOLT_UI_THEME.palette.raised, borderColor: EALDHOLT_UI_THEME.palette.border, borderWidth: 1.5 };
const HOVER = { backgroundColor: EALDHOLT_UI_THEME.palette.hover, borderColor: EALDHOLT_UI_THEME.palette.accent, borderWidth: 2 };
const PRIMARY = { backgroundColor: EALDHOLT_UI_THEME.palette.accent, borderColor: EALDHOLT_UI_THEME.palette.accent, borderWidth: 2 };
const SELECTED = { backgroundColor: EALDHOLT_UI_THEME.palette.accent, borderColor: EALDHOLT_UI_THEME.palette.accent, borderWidth: 2 };
const SELECTED_HOVER = { backgroundColor: EALDHOLT_UI_THEME.palette.accent, borderColor: EALDHOLT_UI_THEME.palette.ink, borderWidth: 2.5 };
const PRIMARY_HOVER = { backgroundColor: EALDHOLT_UI_THEME.palette.ink, borderColor: EALDHOLT_UI_THEME.palette.accent, borderWidth: 2.5 };
// Context tools read as the active village instrument row. Global navigation
// keeps its own quieter surface, without shrinking any hand target.
const CONTEXT = { backgroundColor: EALDHOLT_UI_THEME.palette.primary, borderColor: EALDHOLT_UI_THEME.palette.accent, borderWidth: 2 };
const CONTEXT_HOVER = { backgroundColor: EALDHOLT_UI_THEME.palette.primaryHover, borderColor: EALDHOLT_UI_THEME.palette.ink, borderWidth: 2.5 };
const GLOBAL = { backgroundColor: EALDHOLT_UI_THEME.palette.panel, borderColor: EALDHOLT_UI_THEME.palette.raised, borderWidth: 1 };
const GLOBAL_HOVER = { backgroundColor: EALDHOLT_UI_THEME.palette.raised, borderColor: EALDHOLT_UI_THEME.palette.border, borderWidth: 1.5 };
const LABEL_NORMAL = { color: EALDHOLT_UI_THEME.palette.ink };
const LABEL_SELECTED = { color: EALDHOLT_UI_THEME.palette.accentInk };
const LABEL_CONTEXT = { color: EALDHOLT_UI_THEME.palette.accent };
const LABEL_GLOBAL = { color: EALDHOLT_UI_THEME.palette.body };
const CONTEXT_NAMES = new Set(['TouchViews', 'TouchPeople', 'TouchCamera', 'TouchEagle', 'TouchWalk', 'TouchRebuild']);
const GLOBAL_NAMES = new Set(['TouchHome', 'TouchPlay', 'TouchPause', 'TouchBack']);
const PRIMARY_NAMES = new Set(['IntroContinue', 'BannerContinue', 'Customize', 'Resume', 'ConfirmEntry', 'SessionRetry',
  'TouchIntroContinue', 'TouchBannerContinue', 'TouchConfirmEntry', 'TouchResume', 'TouchSessionRetry']);
const ENABLED = { opacity: 1, pointerEvents: 'auto' as const };
const DISABLED = { opacity: .36, pointerEvents: 'none' as const };
const SHOW = { display: 'flex' as const };
const HIDE = { display: 'none' as const };
// [lessons] Point out the enabled controls on the actual tray.
const EALDHOLT_LESSON_CONTROLS: Readonly<Record<string, readonly string[]>> = {
  'ealdholt.quest.tray': ['TouchViews'],
  'ealdholt.quest.eagle': ['TouchEagle'],
  'ealdholt.quest.perches': EALDHOLT_EAGLE_PERCHES.map(perch => 'TouchPerch_' + perch),
  'ealdholt.quest.walk': ['TouchWalk'],
  'ealdholt.quest.walk-comfort': ['TouchWalkTurnLeft', 'TouchWalkTurnRight', 'TouchWalkVignette', 'TouchWalkTurnMode'],
};
const NO_LESSON_CONTROLS: readonly string[] = [];
export interface EaldholtPreviewActions extends LegacyHostActions { environmentAudioOutput?():import('../../../../shared/menu/audio').MenuEffectsOutput|null; feedback?(kind: MenuSound): void }

export class QuestEaldholtPreview {
  private flow = createEaldholtPreviewFlow();
  private readonly visit: InheritedVisit;
  private visitSnapshot: InheritedVisitSnapshot;
  private overlay: 'confirm' | 'household' | 'activity' | 'session-error' | null = null;
  private villageSection: 'views' | 'camera' | 'eagle' | 'rebuild' | null = null;
  private lessonControls = NO_LESSON_CONTROLS;
  /** The seated eagle's-eye perch the tabletop is centred on, or null (shared/legacy/aethelgard/eagle). */
  private eaglePerch: EaldholtEaglePerch | null = null;
  private infoOpen = false;
  private editingPartIndex = 0;
  private personId: string | null = null;
  private response: string | null = null;
  private followupOpen = false;
  private conversationGeneration = 0;
  private householdRuntime: HouseholdRuntime | null = null;
  private householdSnapshot: HouseholdRuntimeSnapshot | null = null;
  private householdResidentIndex = 0;
  private householdResidentId: string | null = null;
  private householdDetailIndex = 0;
  private householdAbort: AbortController | null = null;
  private householdLoading = false;
  private householdFailed = false;
  private householdAttempted = false;
  private householdVisible = false;
  private householdEntry: InheritedVisitSnapshot['session'] = null;
  private householdUnsubscribe: (() => void) | null = null;
  private householdListening = false;
  private readonly householdYields = new Map<number, () => void>();
  private readonly householdVisibilityChanged = () => this.syncHouseholdVisibility();
  private status: LegacyHostStatus = { active: false, paused: false, pauseReason: '', entered: false, handTracked: false };
  private comfort: LegacyComfort = { quality: 'medium', posture: 'seated', textScale: 100, panelDistance: 1.5, panelHeight: 0, reducedMotion: false };
  private readonly elements = new Map<string, UIKit.Text>();
  private readonly enabled = new Map<string, boolean>();
  private readonly visible = new Map<string, boolean>();
  private readonly texts = new Map<string, string>();
  private readonly selected = new Set<string>();
  private readonly cleanup: (() => void)[] = [];
  private readonly heraldry = new HeraldryTexture(160, 280);
  private readonly presetHeraldry = EALDHOLT_PRESETS.map(() => new HeraldryTexture(64,112));
  private readonly pivot = new Object3D();
  private readonly anchorOwner: EntityOwner;
  private readonly panelOwner: EntityOwner;
  private readonly touchOwner: EntityOwner | null;
  private readonly pivotOwner: EntityOwner;
  private modelOwner: EntityOwner | null = null;
  private readonly modelSetup = new EaldholtModelOwner<{ resident: EaldholtResidentActors | null; daylight: EaldholtVillageDaylight; modelOwner: EntityOwner; fire: EaldholtVillageFire; nightLights:VillageNightLights; buildingDamageVisuals:BuildingDamageVisuals|null; buildingDamageError:string; gardenPlanting:ReturnType<typeof createEaldholtGardenPlanting>|null; gardenLife:ReturnType<typeof createEaldholtGardenLife>|null; atmosphere: EaldholtAtmosphere; riverValley: EaldholtRiverValley; woodland: EaldholtRiverWoodland; woodlandVisibility: EaldholtWoodlandVisibility | null; treeHlod: EaldholtTreeHlod | null; regionalWoodland:EaldholtRegionalWoodland|null; regionalForest:RegionalForest|null; regionalLandmarks:RegionalLandmarks|null; worldEnvironment:WorldEnvironment|null; worldRain:WorldRain|null; sourceVegetationHlod: VegetationCellHlod[]; sourceVegetationErrors: string[]; farGrassLook: GrassGroundLook | null; vegetationQueue: WorldPreparationQueue; terrainStream: AuthoredTerrainStream | null; architectureSuffix: AuthoredArchitectureSuffixVisibility; terrainStreamError: string; voxelGI: WorldVoxelGI; bankLandform: EaldholtBankLandform; coastalContinuity: EaldholtCoastalContinuity; riverMargin: EaldholtRiverMargin; woodlandUnderstory: EaldholtWoodlandUnderstory; foliageDensity: EaldholtFoliageDensity; coverageMips: EaldholtFoliageCoverageMips | null; neutralFill: EaldholtNeutralFill; pondShore: EaldholtPondShore | null; pondProbe: EaldholtPondProbeBinding | null; pondProbeTexture: Record<string, unknown> | null; waterLook: EaldholtWaterLook; openWater: ReturnType<typeof createEaldholtOpenWater>; groundLook: EaldholtGroundLook; groundAlbedo: EaldholtGroundAlbedoDetail; valleyGround: EaldholtValleyGroundSet | null; outerContinuation: EaldholtOuterContinuation; farBridge: EaldholtFarSurroundBridge; exportRepairs: EaldholtExportRepairHandle }>();
  private daylight: EaldholtVillageDaylight | null = null;
  private resident: EaldholtResidentActors | null = null;
  private residentInput: EaldholtResidentPreviewInput | null = null;
  private residentStatus: 'unconfigured' | 'loading' | 'ready' | 'error' | 'disposed' = 'unconfigured';
  private residentError = '';
  private residentElapsed = 0;
  private populationSiteInput: EaldholtPopulationSiteInput | null = null;
  private buildingEmergencySites: BuildingEmergencySites | null = null;
  private emergencyActionVisuals: EmergencyActionVisuals | null = null;
  private emergencyActionOwner: EntityOwner | null = null;
  private buildingDisasterEffects: BuildingDisasterEffects | null = null;
  private buildingDisasterOwner: EntityOwner | null = null;
  private workplaces:VillageWorkplaces|null=null;
  private workplaceOwner:ReturnType<typeof captureEntityOwner>|null=null;
  private populationDisasterSource: BuildingDisasterProjectionSource | null = null;
  private readonly worldPresentationClock=createWorldPresentationClock();
  private populationEmergencySite: VillageSiteLayout | null = null;
  private population: EaldholtVillagePopulationView | null = null;
  private populationOwner: EntityOwner | null = null;
  private populationStore: VillagePopulationStore | null = null;
  private populationWorldKey: string | null = null;
  private populationAbort: AbortController | null = null;
  private populationTimer: ReturnType<typeof setInterval> | null = null;
  private populationStatus: 'entry-required' | 'waiting-model' | 'not-configured' | 'loading' | 'ready' | 'error' | 'disposed' = 'entry-required';
  private populationError = '';
  private readonly populationScaledBounds = new Box3();
  private readonly populationScaleMatrix = new Matrix4().makeScale(EALDHOLT_SOURCE_SCALE, EALDHOLT_SOURCE_SCALE, EALDHOLT_SOURCE_SCALE);
  private recovery:ReturnType<typeof createNativeObserverRecovery>|null=null;
  private recoveryBuildingKey:string|null=null;
  private readonly populationPageHide = () => { this.populationStore?.flush(); this.recovery?.flush(); };
  private readonly populationDiagnosticsCache = createEaldholtPopulationDiagnosticsCache();
  private readonly residentFrame = { clockSeconds: 0, paused: false, reducedMotion: false,
    residents: [{ residentId: EALDHOLT_RESIDENT_PREVIEW_ID, motion: 'idle' as const }] };
  private fire: EaldholtVillageFire | null = null;
  private openWater: ReturnType<typeof createEaldholtOpenWater> | null = null;
  private nightLights:VillageNightLights|null=null;
  private gardenPlanting:ReturnType<typeof createEaldholtGardenPlanting>|null=null;
  private gardenLife:ReturnType<typeof createEaldholtGardenLife>|null=null;
  private gardenSound:ReturnType<typeof createGardenSoundscape>|null=null;
  private gardenAudioOutput:MenuEffectsOutput|null=null;
  private readonly gardenEye=new Vector3();
  private buildingDamageVisuals:BuildingDamageVisuals|null=null;
  private buildingDamageError='';
  private atmosphere: EaldholtAtmosphere | null = null;
  private riverValley: EaldholtRiverValley | null = null;
  private woodland: EaldholtRiverWoodland | null = null;
  private woodlandVisibility: EaldholtWoodlandVisibility | null = null;
  private treeHlod: EaldholtTreeHlod | null = null;
  private regionalWoodland:EaldholtRegionalWoodland|null=null;
  private regionalForest:RegionalForest|null=null;private regionalLandmarks:RegionalLandmarks|null=null;
  private worldEnvironment:WorldEnvironment|null=null;private worldRain:WorldRain|null=null;
  private sourceVegetationHlod: VegetationCellHlod[] = [];
  private sourceVegetationErrors: string[] = [];
  private farGrassLook: GrassGroundLook | null = null;
  private vegetationQueue: WorldPreparationQueue | null = null;
  private terrainStream: AuthoredTerrainStream | null = null;
  private architectureSuffix: AuthoredArchitectureSuffixVisibility | null = null;
  private terrainStreamError = "";
  private voxelGI: WorldVoxelGI | null = null;
  private readonly woodlandCameras: Camera[] = [];
  private bankLandform: EaldholtBankLandform | null = null;
  private coastalContinuity: EaldholtCoastalContinuity | null = null;
  private riverMargin: EaldholtRiverMargin | null = null;
  private woodlandUnderstory: EaldholtWoodlandUnderstory | null = null;
  private foliageDensity: EaldholtFoliageDensity | null = null;
  private readonly coverageMipsDiagnostic = import.meta.env.DEV && new URLSearchParams(location.search).has('ealdholtCoverageMips');
  private readonly coverageMipsRequested = !(this.coverageMipsDiagnostic && new URLSearchParams(location.search).get('ealdholtCoverageMips') === '0');
  private coverageMips: EaldholtFoliageCoverageMips | null = null;
  private coverageMipsStatus = this.coverageMipsRequested ? 'pending' : 'disabled';
  private coverageMipsError = '';
  private neutralFill: EaldholtNeutralFill | null = null;
  private readonly pondShoreRequested = import.meta.env.DEV && new URLSearchParams(location.search).get('ealdholtPondShore') === '1';
  private pondShore: EaldholtPondShore | null = null;
  private pondShoreStatus = this.pondShoreRequested ? 'pending' : 'disabled';
  private pondShoreError = '';
  private pondProbe: EaldholtPondProbeBinding | null = null;
  private pondProbeTexture: Record<string, unknown> | null = null;
  private pondProbeStatus = 'unconfigured';
  private pondProbeError = '';
  private waterLook: EaldholtWaterLook | null = null;
  private groundLook: EaldholtGroundLook | null = null;
  private groundAlbedo: EaldholtGroundAlbedoDetail | null = null;
  private valleyGround: EaldholtValleyGroundSet | null = null;
  private outerContinuation: EaldholtOuterContinuation | null = null;
  private farBridge: EaldholtFarSurroundBridge | null = null;
  private exportRepairs: EaldholtExportRepairHandle | null = null;
  private modelAbort: AbortController | null = null;
  private fireElapsed = 0;
  private loading = false;
  private modelAttempted = false;
  private failed = false;
  private disposed = false;
  private interactive = false;
  private touchInteractive = false;
  private touchPoke = false;
  private requested = 0;
  private fadeView: UIKit.Text | null = null;
  private fadeElapsed = .18;
  private fadeFrame = 12;
  private yaw = 0;
  private tilt = 0;
  private zoom = 1;
  private readonly hovered = new Set<string>();
  private panelY = -.08;
  private panelTargetY = -.08;
  private readonly modelBounds = new Box3();
  // Coordinates are converted once from source metres to the miniature scale.
  // Model bounds stay untranslated so every intermediate focus is conservative.
  private readonly focus = { x: 25 * EALDHOLT_SOURCE_SCALE, y: EALDHOLT_SOURCE_SCALE, z: 25 * EALDHOLT_SOURCE_SCALE };
  private readonly focusTarget = { ...this.focus };
  private modelRadius = 2.35;
  private modelDepth = ealdholtVillageDepth(2.35);
  private modelReferenceDepth = this.modelDepth;
  private modelForwardSupport = this.modelRadius * EALDHOLT_MAX_ZOOM;
  /** Walking at life size (./village-walk-view.ts): the village grows around the viewer from the tray's Walk. */
  private readonly walkView: VillageWalkView;
  /** The walk ground, built once when Walk is first chosen (it stays until the village is disposed). */
  private walkBuild: VillageWalkBuild | null = null;
  /** Why Walk could not start, shown on the reading panel until the next choice. */
  private walkNotice: string | null = null;
  private walkPhase = 'table';
  /** The village file's own nodes (the walk ground is read from these, never from the layers Crownfall adds). */
  private sourceNodes: Object3D[] = [];

  static async create(world: World, actions: EaldholtPreviewActions, startInVillage = false, mode: InheritedVisitSnapshot['mode'] = 'preview'): Promise<QuestEaldholtPreview> {
    // Development inspects the local village; a release build opens only the inherited village it bundled.
    if (!import.meta.env.DEV && (!ealdholtQuestReleaseVillage || mode !== 'inherited')) throw Error('House Ealdholt needs the bundled village in a release build.');
    const anchor = new Object3D(); anchor.name = EALDHOLT_PREVIEW_NAMES.anchor; anchor.visible = false;
    const anchorEntity = world.createTransformEntity(anchor);
    let panelEntity: Entity | null = null, touchEntity: Entity | null = null;
    try {
      const panel = await world.assets.instantiate<UIKitMLAsset>(EALDHOLT_PREVIEW_ASSETS.panel);
      panel.name = EALDHOLT_PREVIEW_NAMES.panel;
      panelEntity = world.createTransformEntity(panel, { parent: anchorEntity });
      const touch = await world.assets.instantiate<UIKitMLAsset>(EALDHOLT_PREVIEW_ASSETS.touch);
      if (touch) { touch.name = EALDHOLT_PREVIEW_NAMES.touch; touch.visible = false; touchEntity = world.createTransformEntity(touch, { parent: anchorEntity }); }
      return new QuestEaldholtPreview(world, actions, anchorEntity, panelEntity, panel, startInVillage, mode, touchEntity, touch);
    } catch (error) {
      touchEntity?.dispose(); panelEntity?.dispose(); anchorEntity.dispose({ disposeResources: false }); throw error;
    }
  }

  private constructor(
    private readonly world: World, private readonly actions: EaldholtPreviewActions,
    private readonly anchorEntity: Entity, private readonly panelEntity: Entity,
    private readonly panel: UIKitMLAsset, startInVillage: boolean, private readonly mode: InheritedVisitSnapshot['mode'],
    private readonly touchEntity: Entity | null, private readonly touch: UIKitMLAsset | null,
  ) {
    this.flow = createEaldholtPreviewFlow(mode === 'inherited' || startInVillage); // [lessons]
    this.visit = createInheritedVisit({ mode, store: mode === 'inherited' ? createBrowserInheritedSessionStore() : null, at: () => new Date().toISOString() });
    this.visitSnapshot = this.visit.getSnapshot();
    if (this.visitSnapshot.session) this.flow = { ...this.flow, view: 'village', draft: this.visitSnapshot.bannerDraft };
    else if (this.visitSnapshot.error) this.overlay = 'session-error';
    this.anchorOwner = captureEntityOwner(anchorEntity);
    this.panelOwner = captureEntityOwner(panelEntity);
    this.touchOwner = touchEntity ? captureEntityOwner(touchEntity) : null;
    this.pivot.name = EALDHOLT_PREVIEW_NAMES.village;
    this.pivotOwner = captureEntityOwner(world.createTransformEntity(this.pivot, { parent: anchorEntity }));
    this.walkView = new VillageWalkView({
      world, pivot: this.pivot,
      model: () => this.modelOwner && isCurrentEntityOwner(this.modelOwner) ? this.modelOwner.object : null,
      ground: () => this.ensureWalkGround(),
      residents: out => this.walkResidents(out),
      showWalk: () => { this.render(); },
      showTable: () => { this.applyView(true); this.render(); },
      // [game-lessons] The House Ealdholt lesson's walk gates on Quest: a teleport, then a turn or a comfort choice.
      teleported: () => emitLessonSignal('ealdholt.quest.teleport'),
      comforted: () => emitLessonSignal('ealdholt.quest.comfort'),
    });
    reportLessonCapability('ealdholt-walk', true);
    this.panel.requireElementById<UIKit.Image>(id('BannerImage')).setProperties({ src: this.heraldry.texture });
    this.panel.requireElementById<UIKit.Image>(id('VillageBannerImage')).setProperties({ src: this.heraldry.texture });
    this.presetHeraldry.forEach((texture,index) => { texture.show(EALDHOLT_PRESETS[index].heraldry); this.panel.requireElementById<UIKit.Image>(id('PresetBadge_'+index)).setProperties({src:texture.texture}); });
    this.bind('Info', () => { this.infoOpen = !this.infoOpen; this.render(); });
    this.bind('IntroContinue', () => this.dispatch({ type: 'intro-next' }));
    this.bind('IntroSkip', () => this.dispatch({ type: 'intro-skip' }));
    this.bind('BannerContinue', () => {
      if (this.mode === 'preview') this.dispatch({ type: 'banner-next' });
      else if (this.flow.draft.heraldry && !this.visitSnapshot.busy) { this.overlay = 'confirm'; this.render(); }
    });
    this.bind('BannerSkip', () => this.dispatch({ type: 'banner-skip' }));
    this.bind('Customize', () => this.dispatch({ type: 'edit' }));
    this.bind('EditBanner', () => {
      if (this.mode === 'inherited' && this.visitSnapshot.session) { this.overlay = 'household'; this.response = null; this.followupOpen = false; this.conversationGeneration++; this.retryHouseholdActivity(); this.render(); }
      else this.dispatch({ type: 'edit' });
    });
    this.bind('ConfirmEntry', () => { void this.confirmEntry(); });
    this.bind('ConfirmBack', () => { this.overlay = this.visitSnapshot.session ? 'session-error' : null; this.render(); });
    this.bind('HouseholdClose', () => { this.overlay = null; this.response = null; this.followupOpen = false; this.conversationGeneration++; this.render(); });
    if (this.touch) {
      this.bind('TouchHome',()=>this.actions.home()); this.bind('TouchPlay',()=>this.actions.play());
      this.bind('TouchPause',()=>this.status.paused?this.actions.resume():this.actions.pause());
      this.bind('TouchBack',()=>{this.back();});
      this.bind('TouchIntroContinue',()=>this.dispatch({type:'intro-next'}));
      this.bind('TouchIntroSkip',()=>this.dispatch({type:'intro-skip'}));
      this.bind('TouchCustomize',()=>this.dispatch({type:'edit'}));
      this.bind('TouchBannerContinue',()=>{
        if(this.mode==='preview')this.dispatch({type:'banner-next'});
        else if(this.flow.draft.heraldry&&!this.visitSnapshot.busy){this.overlay='confirm';this.render();}
      });
      EALDHOLT_PRESETS.forEach((preset,index)=>this.bind('TouchPreset_'+index,()=>this.dispatch({type:'preset',id:preset.id})));
      this.bind('TouchFieldPrevious',()=>this.moveEditingPart(-1)); this.bind('TouchFieldNext',()=>this.moveEditingPart(1));
      this.bind('TouchPartPrevious',()=>this.changeEditingPart(-1)); this.bind('TouchPartNext',()=>this.changeEditingPart(1));
      this.bind('TouchEditClose',()=>this.dispatch({type:'close-edit'}));
      // [lessons] Opening Views and Eagle confirms the control the current step teaches.
      this.bind('TouchViews',()=>{
        this.villageSection=this.villageSection==='views'?null:'views';
        this.render();
        if (this.villageSection === 'views') emitLessonSignal('ealdholt.quest.tray');
      });
      this.bind('TouchCamera',()=>{this.villageSection=this.villageSection==='camera'?null:'camera';this.render();});
      this.bind('TouchEagle',()=>{
        this.villageSection=this.villageSection==='eagle'?null:'eagle';
        this.render();
        if (this.villageSection === 'eagle') emitLessonSignal('ealdholt.quest.eagle');
      });
      for(const perch of EALDHOLT_EAGLE_PERCHES)this.bind('TouchPerch_'+perch,()=>this.riseToPerch(perch));
      this.bind('TouchRebuild',()=>{this.villageSection=this.villageSection==='rebuild'?null:'rebuild';this.render();});
      // Walk: the village at life size around the viewer; teleport and turns move them, the vignette steadies them.
      this.bind('TouchWalk',()=>this.toggleWalk());
      this.bind('TouchWalkLeave',()=>{this.walkView.sequence.requestLeave();this.render();});
      this.bind('TouchWalkTurnLeft',()=>this.walkView.turnBy(-1));
      this.bind('TouchWalkTurnRight',()=>this.walkView.turnBy(1));
      this.bind('TouchWalkVignette',()=>{const comfort=this.walkView.getComfort();this.walkView.setComfort({...comfort,vignette:!comfort.vignette});emitLessonSignal('ealdholt.quest.comfort');this.render();});
      this.bind('TouchWalkTurnMode',()=>{const comfort=this.walkView.getComfort();this.walkView.setComfort({...comfort,smoothTurn:!comfort.smoothTurn});emitLessonSignal('ealdholt.quest.comfort');this.render();});
      const selectRepair=(direction:number)=>{const snapshot=this.recovery?.snapshot();if(!snapshot)return;const view=describeNativeRecovery(snapshot,this.recoveryBuildingKey);const row=snapshot.rows[view.index+direction];if(row)this.recoveryBuildingKey=row.key;this.render();};
      this.bind('TouchRepairPrevious',()=>selectRepair(-1));this.bind('TouchRepairNext',()=>selectRepair(1));
      this.bind('TouchRepairStart',()=>{const snapshot=this.recovery?.snapshot();if(!snapshot)return;const view=describeNativeRecovery(snapshot,this.recoveryBuildingKey);if(view.canRebuild&&view.row?.crewId)this.recovery?.rebuild(view.row.key,view.row.crewId);this.render();});
      this.bind('TouchPeople',()=>{
        if(this.mode==='inherited'&&this.visitSnapshot.session){this.overlay='household';this.personId=null;this.villageSection=null;this.followupOpen=false;this.retryHouseholdActivity();this.render();}
      });
      EALDHOLT_VILLAGE_VIEWS.forEach(view=>this.bind('TouchInspect_'+view.id,()=>this.dispatch({type:'inspection-view',id:view.id})));
      this.bind('TouchOrbitLeft',()=>this.dispatch({type:'view',yaw:-.16})); this.bind('TouchOrbitRight',()=>this.dispatch({type:'view',yaw:.16}));
      this.bind('TouchTiltUp',()=>this.dispatch({type:'view',tilt:-.045}));this.bind('TouchTiltDown',()=>this.dispatch({type:'view',tilt:.045}));
      this.bind('TouchZoomIn',()=>this.dispatch({type:'view',zoom:.1}));this.bind('TouchZoomOut',()=>this.dispatch({type:'view',zoom:-.1}));
      this.bind('TouchResetView',()=>this.dispatch({type:'reset-view'}));
      this.bind('TouchConfirmEntry',()=>{void this.confirmEntry();});
      this.bind('TouchConfirmBack',()=>{if(!this.visitSnapshot.busy){this.overlay=this.visitSnapshot.session?'session-error':null;this.render();}});
      for(const index of [0,1] as const)this.bind('TouchOption_'+index,()=>{void this.chooseResponse(index);});
      this.bind('TouchFollowup',()=>{if(!this.personId||this.visitSnapshot.busy||this.visitSnapshot.error||this.overlay!=='household'||!getEaldholtDraftFollowup(this.personId,this.visitSnapshot.session))return;this.followupOpen=!this.followupOpen;this.render();});
      this.bind('TouchActivityOpen',()=>{const panel=this.activityPanel();if(!panel)return;this.overlay='activity';this.householdResidentIndex=0;this.householdResidentId=panel.residents[0].id;this.householdDetailIndex=0;this.response=null;this.followupOpen=false;this.conversationGeneration++;this.render();});
      this.bind('TouchActivityPrevious',()=>this.moveActivityResident(-1));this.bind('TouchActivityNext',()=>this.moveActivityResident(1));
      this.bind('TouchActivityDetail',()=>{const resident=this.activityPanel()?.residents[this.householdResidentIndex];if(this.overlay==='activity'&&resident){this.householdDetailIndex=(this.householdDetailIndex+1)%householdActivityReadingPages(resident).length;this.render();}});
      this.bind('TouchResume',()=>this.actions.resume());
      this.bind('TouchInfo',()=>{this.infoOpen=true;this.render();});
      this.bind('TouchRecenter',()=>this.actions.recenter());this.bind('TouchExit',()=>this.actions.exit());
      this.bind('TouchSessionRetry',()=>this.reloadVisit()); this.bind('TouchRetry',()=>{void this.loadModel();});
      this.bind('TouchEditBanner',()=>{this.infoOpen=false;this.villageSection=null;this.dispatch({type:'choose-banner'});});
    }
    this.bind('SessionRetry', () => { this.reloadVisit(); });
    EALDHOLT_PEOPLE_DRAFT.forEach((person, index) => {
      const choosePerson = () => { this.personId = person.id; this.response = null; this.followupOpen = false; this.conversationGeneration++; this.render(); };
      this.bind('HouseholdPerson_' + index, choosePerson);
      if (this.touch) this.bind('TouchPerson_' + index, choosePerson);
    });
    for (const index of [0, 1] as const) this.bind('HouseholdOption_' + index, () => { void this.chooseResponse(index); });
    this.bind('Home', () => this.actions.home()); this.bind('Play', () => this.actions.play());
    this.bind('Back', () => { this.back(); });
    this.bind('Pause', () => this.status.paused ? this.actions.resume() : this.actions.pause());
    this.bind('Resume', () => this.actions.resume()); this.bind('Exit', () => this.actions.exit());
    this.bind('Recenter', () => this.actions.recenter()); this.bind('Retry', () => { void this.loadModel(); });
    EALDHOLT_PRESETS.forEach((preset, index) => this.bind('Preset_' + index, () => this.dispatch({ type: 'preset', id: preset.id })));
    for (const page of [0, 1, 2] as const) this.bind('EditorPage_' + page, () => this.dispatch({ type: 'editor-page', page }));
    for (const part of INHERITED_BANNER_PARTS) for (const [prefix, step] of [['PartPrev_', -1], ['PartNext_', 1]] as const) {
      this.bind(prefix + part, () => this.dispatch({ type: 'part', part, step }));
    }
    this.bind('OrbitLeft', () => this.dispatch({ type: 'view', yaw: -.16 }));
    this.bind('OrbitRight', () => this.dispatch({ type: 'view', yaw: .16 }));
    this.bind('TiltUp', () => this.dispatch({ type: 'view', tilt: -.045 }));
    this.bind('TiltDown', () => this.dispatch({ type: 'view', tilt: .045 }));
    this.bind('ZoomIn', () => this.dispatch({ type: 'view', zoom: .1 }));
    this.bind('ZoomOut', () => this.dispatch({ type: 'view', zoom: -.1 }));
    this.bind('ResetView', () => this.dispatch({ type: 'reset-view' }));
    for (const view of EALDHOLT_VILLAGE_VIEWS) this.bind('Inspect_' + view.id, () => this.dispatch({ type: 'inspection-view', id: view.id }));
    this.cleanup.push(this.visit.subscribe(snapshot => {
      if (this.disposed) return;
      this.visitSnapshot = snapshot;
      if (this.mode === 'inherited') this.flow = { ...this.flow, draft: snapshot.bannerDraft };
      if (snapshot.busy || snapshot.error) this.followupOpen = false;
      this.syncHouseholdVisibility();
      this.syncPopulationEntry();
      this.render();
    }));
    this.render(); this.applyView(true);
  }

  private stopPopulation(): void {
    this.populationDiagnosticsCache.clear();this.worldPresentationClock.reset();
    this.populationAbort?.abort(); this.populationAbort = null;
    if (this.populationTimer !== null) clearInterval(this.populationTimer); this.populationTimer = null;
    this.recovery?.flush();this.recovery?.dispose();this.recovery=null;this.recoveryBuildingKey=null;
    this.disposeEmergencyPresentation();
    this.population?.dispose(); this.population = null;
    if (this.populationOwner) disposeOwnedEntity(this.populationOwner); this.populationOwner = null;
    this.populationStore?.attachSite(null); this.populationStore?.dispose(); this.populationStore = null; this.populationWorldKey = null;
    globalThis.removeEventListener('pagehide', this.populationPageHide);
    if (this.resident) this.resident.object.visible = true;
  }

  private disposeEmergencyPresentation():void {
    this.workplaces?.dispose();this.workplaces=null;if(this.workplaceOwner)disposeOwnedEntity(this.workplaceOwner);this.workplaceOwner=null;
    this.populationDisasterSource=null;this.populationEmergencySite=null;
    this.emergencyActionVisuals?.dispose();this.emergencyActionVisuals=null;
    if(this.emergencyActionOwner)disposeOwnedEntity(this.emergencyActionOwner);this.emergencyActionOwner=null;
    this.buildingDisasterEffects?.dispose();this.buildingDisasterEffects=null;
    if(this.buildingDisasterOwner)disposeOwnedEntity(this.buildingDisasterOwner);this.buildingDisasterOwner=null;
    this.buildingEmergencySites?.dispose();this.buildingEmergencySites=null;
  }

  /** A real saved entry owns this separate population sidecar. Introduction,
   * banner authoring and the unsaved preview never start its clock or assets. */
  private syncPopulationEntry(): void {
    const session = this.mode === 'inherited' && !this.visitSnapshot.error && this.flow.view === 'village' ? this.visitSnapshot.session : null;
    const worldKey = session ? JSON.stringify([session.house.id, session.entry.at, session.banner]) : null;
    if (this.disposed || !worldKey) {
      this.stopPopulation(); this.populationStatus = this.disposed ? 'disposed' : 'entry-required'; return;
    }
    if (this.populationWorldKey !== worldKey) {
      this.stopPopulation(); this.populationWorldKey = worldKey; this.populationError = ''; this.populationStatus = 'waiting-model';
      try {
        let storage: Storage | null = null; try { storage = globalThis.localStorage; } catch { /* Explicit memory clock on storage denial. */ }
        const store = createVillagePopulationStore({ entryIdentity: worldKey, storage }); this.populationStore = store;
        this.recovery=createNativeObserverRecovery({worldKey,storage,readPopulation:()=>store.getSnapshot(),
          readDisasterSource:()=>this.readPopulationDisasterSource(),
          readRequestedMilliseconds:()=>store.getSnapshot().clock.simulatedElapsedMilliseconds,
          readSites:()=>this.modelOwner&&isCurrentEntityOwner(this.modelOwner)&&this.buildingDamageVisuals?.stats.retirement==='active'?this.buildingDamageVisuals.sites():null,
          changed:()=>{if(this.disposed||this.populationStore!==store)return;this.applyRecoveryVisuals();this.render();}});
        this.populationTimer = setInterval(() => {
          if (this.disposed || this.populationStore !== store) return;
          try { store.advance();this.recovery?.advance(); }
          catch (error) {
            this.populationStatus = 'error'; this.populationError = error instanceof Error ? error.message : 'Population clock failed.';
            this.population?.setActive(false);
            if (this.populationTimer !== null) clearInterval(this.populationTimer); this.populationTimer = null;
          }
        }, 250);
        globalThis.addEventListener('pagehide', this.populationPageHide);
      } catch (error) {
        this.populationStatus = 'error'; this.populationError = error instanceof Error ? error.message : 'Population save could not be read.'; return;
      }
    }
    if (this.resident) this.resident.object.visible = false;
    if (this.population) { this.population.setActive(this.populationStatus !== 'error' && this.status.active && !this.status.paused); return; }
    if (this.populationAbort || this.populationStatus === 'error') return;
    if (!this.modelOwner || !isCurrentEntityOwner(this.modelOwner)) { this.populationStatus = 'waiting-model'; return; }
    if (!this.populationSiteInput) { this.populationStatus = 'not-configured'; return; }
    void this.startPopulation(worldKey, this.modelOwner, this.populationSiteInput);
  }

  private updateGarden():void {
    const state=this.worldEnvironment?.state;if(!state||!this.gardenPlanting?.anchor)return;
    const seconds=this.worldEnvironment?.animationSeconds??this.fireElapsed,active=this.status.active&&!this.status.paused&&this.flow.view==='village';
    this.gardenPlanting.update(seconds,!this.comfort.reducedMotion,{direction:state.wind,strength:state.windStrength});
    this.world.camera.getWorldPosition(this.gardenEye);this.modelOwner?.object.worldToLocal(this.gardenEye);
    const nearWater=Math.exp(-Math.hypot(this.gardenEye.x-this.gardenPlanting.anchor[0],this.gardenEye.z-this.gardenPlanting.anchor[2])/35);
    const frame={nearWater,animationSeconds:seconds,daylight:state.daylight,wind:state.wind,windStrength:state.windStrength,rain:state.rain,reducedMotion:this.comfort.reducedMotion,active,paused:!active};
    this.gardenLife?.update(frame);
    const output=this.actions.environmentAudioOutput?.()??null;
    if(output?.context!==this.gardenAudioOutput?.context||output?.destination!==this.gardenAudioOutput?.destination){
      this.gardenSound?.dispose();this.gardenSound=null;this.gardenAudioOutput=output;
      if(output){try{this.gardenSound=createGardenSoundscape(output.context,{destination:output.destination});this.gardenSound.setEnabled(true);}catch{this.gardenAudioOutput=null;}}
    }
    this.gardenSound?.setActive(active);this.gardenSound?.update(frame);
  }

  /** Presentation reads the atomically committed composite. It never advances
   * fire, arrivals, repair labour or the authoritative population from a draw. */
  private populationSnapshot():VillagePopulationRuntime|null {
    return this.recovery?.projectedPopulation()??this.populationStore?.getSnapshot()??null;
  }

  private readPopulationDisasterSource():BuildingDisasterProjectionSource|null {
    const source=this.populationDisasterSource,canonical=this.populationStore?.getSnapshot();
    if(!source||!canonical||!this.modelOwner||!isCurrentEntityOwner(this.modelOwner))return null;
    const navigation=canonical.navigation.profile===source.site.profile?canonical.navigation:
      canonical.navigationOther?.profile===source.site.profile?canonical.navigationOther:null;
    const identity=`${source.site.profile}:${source.site.sourceSha256}:${source.site.navigationRevision??'source-site'}`;
    // Canonical source ownership must exist BEFORE adoption. Attaching a site
    // afterward would change checkpoint evidence; it is never silently rebound.
    return navigation?.sourceSha256===source.site.sourceSha256&&navigation.siteIdentity===identity?source:null;
  }

  private applyRecoveryVisuals():void {
    const population=this.populationSnapshot(),visuals=this.buildingDamageVisuals;
    // Capture original source contacts before the first physical deformation.
    if(!this.buildingEmergencySites||!population||!visuals||!this.recovery)return;
    const time=getVillagePopulationTime(population);
    visuals.updateDisasters(this.recovery.buildingConditions(),time.absoluteWorldMinute+time.fractionalMinute);
  }

  private updateEmergencyEffects():void {
    const saved=this.recovery?.getSave();
    const seconds=this.worldEnvironment?.animationSeconds??this.fireElapsed;
    this.buildingDisasterEffects?.update(saved?.buildingFire?.status==='valid'?saved.buildingFire.state.buildings:[],
      this.worldEnvironment?.state??null,seconds,this.world.camera,this.comfort.reducedMotion);
    const workPopulation=this.populationSnapshot();if(workPopulation)this.workplaces?.syncSupply(workPopulation.timberSupply);
    const rows=this.population?.sample?.residents??[];
    this.emergencyActionVisuals?.update({clockSeconds:seconds,paused:this.status.paused,reducedMotion:this.comfort.reducedMotion,
      residents:rows.flatMap(row=>{const duty=row.emergency;if(!duty)return[];
        return[{residentId:row.residentId,incidentId:duty.incidentId,phase:duty.phase,qualified:duty.qualified,
          waterUnits:duty.waterUnits,stationId:duty.stationId,contactSourceActor:duty.contactSourceActor,
          prop:this.population?.emergencyPropFor(row.residentId,duty.phase==='repairing'?'repair-tool':'bucket')??null,
          station:duty.stationId?this.buildingEmergencySites?.contactFor(duty.stationId)??null:null,
          contactEvent:this.population?.emergencyContactEventFor(row.residentId)??null}];})});
  }

  private async startPopulation(worldKey: string, modelOwner: EntityOwner, input: EaldholtPopulationSiteInput): Promise<void> {
    const store = this.populationStore;
    if (!store) return;
    const abort = new AbortController(); this.populationAbort = abort; this.populationStatus = 'loading';
    let view: EaldholtVillagePopulationView | null = null, owner: EntityOwner | null = null;
    const current = () => !this.disposed && !abort.signal.aborted && this.populationWorldKey === worldKey
      && this.modelOwner === modelOwner && isCurrentEntityOwner(modelOwner) && this.populationStore === store;
    try {
      const raw = await loadEaldholtPopulationSite(input, abort.signal);
      if (!current()) return;
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('Population site evidence must be a data record.');
      const data = raw as Record<string, unknown>;
      const sourceSite: VillageSiteLayout = createEaldholtVillageSite({ profile: 'quest', modelSha256: input.source.sha256,
        binding: data.binding, certificate: data.certificate,
        placeBindings: data.placeBindings as readonly VillageSitePlaceBinding[],
        residentPlaceBindings: data.residentPlaceBindings as readonly VillageSiteResidentPlaceBinding[] });
      // Missing or malformed v2 lower-foot-band evidence holds the population.
      // Rejected measured anchors/routes never reach schedule projection.
      const site = applyVillageSiteRigidClearance(sourceSite, validateVillageSiteRigidClearance(sourceSite, data.rigidSourceClearance));
      const workplaceAnchors: Record<string, { readonly position: readonly [number, number, number]; readonly yawRadians: number }> = {};
      for (const row of validateVillageSiteWorkplaceAnchors(site, data.workplaceAnchors ?? [])) {
        if (getHouseholdArtSet(row.residentId)?.workPlaceId === row.placeId) {
          workplaceAnchors[row.residentId] = { position: row.sourceGroundPoint, yawRadians: row.yawRadians };
        }
      }
      const motionEvidence = data.motionEvidence == null ? null : parsePopulationMotionEvidence(data.motionEvidence);
      store.attachSite(site); store.advance();
      // The village life layer: errands for the villagers the strict population cannot show (presentation only).
      const ambient = createVillageAmbientLife(site, this.populationWorldKey ?? 'ealdholt');
      view = createEaldholtVillagePopulationView({ world: this.world, sourceRoot: modelOwner.object, ambient,
        readFollowedResidentId: () => this.personId,
        root: new URL('assets/legacy/environment/aethelgard/characters/', new URL(import.meta.env.BASE_URL, document.baseURI)).href,
        integritySha256: EALDHOLT_POPULATION_ASSET_SHA256, site, motionEvidence,
        focus: this.focus, sourceScale: EALDHOLT_SOURCE_SCALE, workplaceAnchors,
        readFrame: () => { const snapshot = this.populationSnapshot()??store.getSnapshot(); return { sample: ambient.apply(sampleVillagePopulationRuntime(snapshot, this.populationEmergencySite??site), snapshot.clock, snapshot.walkingSpeedMetresPerSecond),
          clockSeconds: snapshot.clock.simulatedElapsedMilliseconds / 1000, paused: this.status.paused, animationRate: 1 }; },
        onBoundsChanged: bounds => {
          if (!current()) return;
          this.populationScaledBounds.copy(bounds).applyMatrix4(this.populationScaleMatrix);
          this.modelBounds.union(this.populationScaledBounds);
        },
        onError: (residentId, error) => { if (current()) this.populationError = `${residentId}: ${error instanceof Error ? error.message : String(error)}`; },
      });
      // Keep the unplaced presenter inactive while loading its verified kit.
      // Source inspection must not mistake a generated actor/prop for the GLB.
      const equipment=await view.loadEmergencyWorkpieceTemplate('ealdholt-master-mason');
      if(!current()){view.dispose();return;}
      const catalogue=this.buildingDamageVisuals?.buildings();
      if(!catalogue?.length)throw Error('Disaster source catalogue is unavailable.');
      const siteIdentity=input.site.sha256;
      const emergencySites=await createBuildingEmergencySitesAsync({sourceRoot:modelOwner.object,sourceSha256:input.source.sha256,
        profile:'quest',site,siteIdentity,sourceMetadata:data,motionEvidence:data.motionEvidence,buildings:catalogue,
        repairEquipment:equipment?[equipment]:[],workpieceFor:id=>view?.emergencyWorkpieceFor(id)??null},{signal:abort.signal});
      if(!current()){emergencySites.dispose();view.dispose();return;}
      this.buildingEmergencySites=emergencySites;this.populationEmergencySite=emergencySites.site;
      owner=captureEntityOwner(this.world.createTransformEntity(view.object,{parent:modelOwner.entity}));
      this.population=view;this.populationOwner=owner;
      view.setEmergencySite(emergencySites.site);
      const workplaces=await prepareVillageWorkplaces({sites:emergencySites,siteIdentity,sourceRoot:modelOwner.object,loader:createDefaultCrowdLoader(),characterAssetRoot:new URL('assets/legacy/environment/aethelgard/characters/',new URL(import.meta.env.BASE_URL,document.baseURI)).href,signal:abort.signal});
      if(!current()){workplaces?.dispose();return;}
      if(workplaces){this.workplaces=workplaces;this.populationEmergencySite=workplaces.site;view.setWorkplaceSite(workplaces.site);this.workplaceOwner=captureEntityOwner(this.world.createTransformEntity(workplaces.object,{parent:modelOwner.entity}));}
      const initialObserved=store.getSnapshot();
      const groundHeight=(x:number,z:number)=>emergencySites.groundHeight(x,z);
      this.populationDisasterSource={buildings:catalogue,site:this.populationEmergencySite??emergencySites.site,workplaceFrame:this.workplaces?.frame,
        repairStationsAt:(save,absoluteMinute)=>emergencySites.stationsFor(buildingDisasterIncidents(save,absoluteMinute)),
        frameAt:(save,absoluteMinute)=>{
          const currentPopulation=this.populationSnapshot()??initialObserved;
          const checkpoint=save.buildingEmergency?.status==='valid'?save.buildingEmergency.state:null;
          // The callback may run through several unpublished minutes. Read its
          // own checkpoint, never last render's position or a future routine.
          const populationSnapshot=checkpoint?{...currentPopulation,clock:checkpoint.clock,life:checkpoint.life,
            navigation:checkpoint.navigation,navigationOther:checkpoint.navigationOther,buildingEmergency:checkpoint.buildingEmergency}:currentPopulation;
          return createBuildingDisasterFrame(save,{absoluteMinute,buildings:catalogue,
            site:this.populationEmergencySite??emergencySites.site,siteIdentity,associations:emergencySites.associations,
            stations:emergencySites.stationsFor(buildingDisasterIncidents(save,absoluteMinute)),obstacles:[],groundHeight,
            fireHazardsFor:binding=>emergencySites.fireHazardsFor(binding),
            secondsPerWorldMinute:populationSnapshot.clock.millisecondsPerWorldMinute/1000,populationSnapshot});
        }};
      const actionVisuals=createEmergencyActionVisuals({maxResidents:12});this.emergencyActionVisuals=actionVisuals;
      this.emergencyActionOwner=captureEntityOwner(this.world.createTransformEntity(actionVisuals.object,{parent:modelOwner.entity}));
      if(this.fire){const effects=createBuildingDisasterEffects({fire:this.fire.runtime,buildings:()=>catalogue,maxBuildings:16,maxLights:2});
        this.buildingDisasterEffects=effects;
        this.buildingDisasterOwner=captureEntityOwner(this.world.createTransformEntity(effects.object,{parent:modelOwner.entity}));}
      this.recovery?.advance();this.applyRecoveryVisuals();
      this.populationStatus = 'ready';view.setActive(this.status.active && !this.status.paused);
    } catch (error) {
      view?.dispose(); if (owner) disposeOwnedEntity(owner);
      if (current()) { this.disposeEmergencyPresentation();this.population=null;this.populationOwner=null;
        store.attachSite(null); this.populationStatus = 'error'; this.populationError = error instanceof Error ? error.message : 'Population presentation could not load.'; }
    } finally { if (this.populationAbort === abort) this.populationAbort = null; }
  }


  private editingParts() { return INHERITED_BANNER_PARTS.filter(part=>inheritedPartRelevant(this.flow,part)); }
  private editingPart() { const parts=this.editingParts();return parts[Math.min(this.editingPartIndex,parts.length-1)]??'division'; }
  private moveEditingPart(direction:-1|1):void {
    if(this.flow.view!=='banner'||!this.flow.customizing)return;
    const parts=this.editingParts();this.editingPartIndex=(this.editingPartIndex+direction+parts.length)%parts.length;this.render();
  }
  private changeEditingPart(step:-1|1):void {
    const part=this.editingPart(); const page=EALDHOLT_EDITOR_PAGES.findIndex(parts=>parts.includes(part));
    if(this.flow.view!=='banner'||!this.flow.customizing||page<0)return;
    this.flow={...this.flow,editorPage:page as 0|1|2};this.dispatch({type:'part',part,step});
  }
  private activityPanel() {
    return this.mode === 'inherited' && this.visitSnapshot.session && !this.visitSnapshot.busy && !this.visitSnapshot.error
      && !this.householdLoading && !this.householdFailed ? getHouseholdActivityPanel(this.householdSnapshot) : null;
  }
  private moveActivityResident(direction: -1 | 1): void {
    const panel = this.activityPanel();
    if (this.overlay !== 'activity' || !panel) return;
    const index = Math.max(0, Math.min(panel.residents.length - 1, this.householdResidentIndex + direction));
    if (index === this.householdResidentIndex) return;
    this.householdResidentIndex = index; this.householdResidentId = panel.residents[index].id; this.householdDetailIndex = 0; this.render();
  }

  private householdConfigured(): boolean {
    return import.meta.env.DEV && this.mode === 'inherited'
      && typeof import.meta.env.VITE_ELDERBLOOM_HOUSEHOLD_FILE === 'string' && !!import.meta.env.VITE_ELDERBLOOM_HOUSEHOLD_FILE;
  }
  private sameHouseholdEntry(entry: NonNullable<InheritedVisitSnapshot['session']>): boolean {
    const current = this.visitSnapshot.session;
    return !!current && current.entry.at === entry.entry.at && heraldryEquals(current.banner.heraldry, entry.banner.heraldry);
  }
  private cancelHouseholdYields(): void {
    for (const [timer, resolve] of this.householdYields) { window.clearTimeout(timer); resolve(); }
    this.householdYields.clear();
  }
  private stopHouseholdActivity(): void {
    this.householdAbort?.abort(); this.householdAbort = null; this.householdLoading = false;
    this.householdUnsubscribe?.(); this.householdUnsubscribe = null;
    this.householdRuntime?.dispose(); this.householdRuntime = null;
    this.cancelHouseholdYields(); this.householdVisible = false;
  }
  private syncHouseholdVisibility(): void {
    if (this.disposed || !this.householdConfigured()) return;
    if (this.householdEntry && !this.sameHouseholdEntry(this.householdEntry)) {
      this.stopHouseholdActivity(); this.householdEntry = null; this.householdSnapshot = null; this.householdAttempted = false; this.householdFailed = false;
    }
    if (this.visitSnapshot.session && !this.householdListening) {
      this.householdListening = true; document.addEventListener('visibilitychange', this.householdVisibilityChanged);
      this.cleanup.push(() => document.removeEventListener('visibilitychange', this.householdVisibilityChanged));
    }
    const visible = this.status.active && !this.status.paused && !document.hidden && this.flow.view === 'village'
      && !!this.visitSnapshot.session && !this.visitSnapshot.error;
    this.householdVisible = visible;
    if (!visible) {
      if (this.householdAbort) { this.householdAbort.abort(); this.householdAbort = null; this.householdLoading = false; this.householdAttempted = false; }
      this.householdRuntime?.setVisible(false); this.cancelHouseholdYields(); return;
    }
    if (this.householdRuntime) this.householdRuntime.setVisible(true);
    else if (!this.householdAttempted && !this.visitSnapshot.busy) void this.loadHouseholdActivity();
  }
  private retryHouseholdActivity(): void {
    if (this.householdFailed || this.householdSnapshot?.phase === 'unavailable') {
      this.stopHouseholdActivity(); this.householdSnapshot = null; this.householdAttempted = false; this.householdFailed = false;
    }
    this.syncHouseholdVisibility();
    if (this.householdVisible) this.householdRuntime?.scheduleRun('retry');
  }
  private async loadHouseholdActivity(): Promise<void> {
    const entry = this.visitSnapshot.session;
    if (this.disposed || !this.householdConfigured() || !entry || this.visitSnapshot.busy || this.visitSnapshot.error
      || !this.householdVisible || this.householdAttempted || this.householdRuntime) return;
    const abort = new AbortController(); this.householdAbort = abort; this.householdEntry = entry;
    this.householdAttempted = true; this.householdLoading = true; this.householdFailed = false; this.render();
    const current = () => !this.disposed && !abort.signal.aborted && this.householdAbort === abort && this.householdVisible
      && this.status.active && !this.status.paused && !document.hidden && !this.visitSnapshot.error
      && this.sameHouseholdEntry(entry) && isCurrentEntityOwner(this.anchorOwner) && isCurrentEntityOwner(this.panelOwner);
    try {
      const base = import.meta.env.VITE_ELDERBLOOM_PREVIEW_URL;
      if (typeof base !== 'string' || !base) throw Error('Private household asset folder is unavailable.');
      const url = householdSeedUrl(base, import.meta.env.VITE_ELDERBLOOM_HOUSEHOLD_FILE);
      if (!url) throw Error('Private household file is unavailable.');
      const parsed = parseHouseholdRuntimeSeed(await loadHouseholdSeed(url, abort.signal));
      if (!parsed.ok) throw Error(parsed.error);
      if (!current()) return;
      const runtime = createHouseholdRuntime({ mode: 'inherited', seed: parsed.seed, confirmedEntry: entry,
        store: createBrowserHouseholdStore(parsed.seed.contentRevision), at: () => Date.now(), visible: true, live: true,
        schedule: (callback, delay) => { const timer = window.setTimeout(callback, delay); return () => window.clearTimeout(timer); },
        yieldControl: () => new Promise<void>(resolve => {
          const timer = window.setTimeout(() => { this.householdYields.delete(timer); resolve(); }, 0); this.householdYields.set(timer, resolve);
        }),
      });
      this.householdRuntime = runtime; this.householdSnapshot = runtime.getSnapshot(); this.householdLoading = false;
      this.householdUnsubscribe = runtime.subscribe(snapshot => {
        if (this.disposed || this.householdRuntime !== runtime) return;
        this.householdSnapshot = snapshot; this.render();
      });
      void runtime.run('visit');
    } catch {
      if (current()) this.householdFailed = true;
    } finally {
      if (this.householdAbort === abort) { this.householdAbort = null; this.householdLoading = false; if (!this.disposed) this.render(); }
    }
  }

  private element(name: string): UIKit.Text {
    const key = id(name); let element = this.elements.get(key);
    if (!element) { element = (name.startsWith('Touch') && name !== 'TouchHint' ? this.touch! : this.panel).requireElementById<UIKit.Text>(key); element.name = key; this.elements.set(key, element); }
    return element;
  }
  private bind(name: string, action: () => void): void {
    const element = this.element(name); this.enabled.set(name, false);
    const click = () => {
      if (this.disposed || !this.status.active || !this.enabled.get(name)) return;
      const semanticName = name.replace(/^Touch/, '');
      const sound: MenuSound = /^(Home|Back|IntroSkip|BannerSkip|Exit)$/.test(semanticName) ? 'back'
        : /^(IntroContinue|BannerContinue|Customize|EditBanner|Resume)$/.test(semanticName) ? 'confirm'
          : /^(Orbit|Tilt|Zoom|ResetView|EditorPage|Inspect_)/.test(semanticName) ? 'navigate' : 'select';
      this.actions.feedback?.(sound); action();
    };
    element.addEventListener('click', click);
    element.setProperties({ onHoverChange: (hover: boolean) => {
      if (!hover) { this.hovered.delete(name); this.style(name); this.syncTouchInteraction(); return; }
      if (!this.status.active || !this.enabled.get(name)) return;
      this.hovered.add(name);
      this.style(name); this.syncTouchInteraction();
    } });
    this.cleanup.push(() => { element.removeEventListener('click', click); element.setProperties({ onHoverChange: undefined }); });
  }
  private style(name: string): void {
    const selected = this.selected.has(name), primary = PRIMARY_NAMES.has(name), hovered = this.hovered.has(name);
    const context = CONTEXT_NAMES.has(name), global = GLOBAL_NAMES.has(name);
    this.element(name).setProperties(selected ? hovered ? SELECTED_HOVER : SELECTED
      : primary ? hovered ? PRIMARY_HOVER : PRIMARY
        : context ? hovered ? CONTEXT_HOVER : CONTEXT
          : global ? hovered ? GLOBAL_HOVER : GLOBAL : hovered ? HOVER : NORMAL);
    // [lessons] Keep the spotlight distinct from the button's selected and hover states.
    if (this.enabled.get(name) && this.lessonControls.includes(name)) {
      this.element(name).setProperties({ borderColor: '#ffe1a0', borderWidth: 4 });
    }
    this.element(name + '_Label').setProperties(selected || primary ? LABEL_SELECTED
      : context ? LABEL_CONTEXT : global ? LABEL_GLOBAL : LABEL_NORMAL);
  }
  private control(name: string, enabled: boolean, selected = false): void {
    this.enabled.set(name, enabled); if (selected) this.selected.add(name); else this.selected.delete(name);
    this.element(name).setProperties(enabled ? ENABLED : DISABLED); this.style(name);
  }
  private display(name: string, show: boolean): void {
    if (this.visible.get(name) === show) return; this.visible.set(name, show); this.element(name).setProperties(show ? SHOW : HIDE);
  }
  private text(name: string, value: string, preserveLineBreaks = false): void {
    value = preserveLineBreaks ? value.split('\n').map(spatialText).join('\n') : spatialText(value); if (this.texts.get(name) === value) return;
    this.texts.set(name, value); this.element(name).setProperties({ text: value });
  }
  /** Where a perch looks, source metres: the village, a regional landmark, the riverside viewpoint, or the whole land. */
  private eaglePerchTarget(perch: EaldholtEaglePerch): readonly [number, number, number] | null {
    const village = ealdholtTabletopView('overview')?.target ?? [25, 1, 25];
    if (perch === 'village' || perch === 'land') return village;
    if (perch === 'riverside') return this.riverValley?.viewpoint.target ?? null;
    const mark = this.regionalForest?.layout?.landmarks.find(entry => entry.id === perch);
    return mark ? [mark.x, mark.y, mark.z] : null;
  }
  /** A snap to a high perch: the tabletop re-centres on the place and draws back to show its surroundings. The
   * viewer never moves (stationary comfort); the existing focus blend eases the miniature, or snaps under reduced motion. */
  private riseToPerch(perch: EaldholtEaglePerch): void {
    const target = this.eaglePerchTarget(perch); if (!target) return;
    this.eaglePerch = perch;
    this.focusTarget.x = target[0] * EALDHOLT_SOURCE_SCALE; this.focusTarget.y = target[1] * EALDHOLT_SOURCE_SCALE; this.focusTarget.z = target[2] * EALDHOLT_SOURCE_SCALE;
    if (this.comfort.reducedMotion) { this.focus.x = this.focusTarget.x; this.focus.y = this.focusTarget.y; this.focus.z = this.focusTarget.z; }
    const wanted = perch === 'land' ? .7 : perch === 'village' ? 1 : .85;
    if (Math.abs(this.flow.zoom - wanted) > 1e-3) this.dispatch({ type: 'view', zoom: wanted - this.flow.zoom });
    this.render();
    emitLessonSignal('ealdholt.quest.perch'); // [lessons] Only a valid perch can finish the step.
  }
  private dispatch(event: EaldholtPreviewEvent): void {
    if (this.mode === 'inherited' && (this.overlay || this.visitSnapshot.busy || this.visitSnapshot.session && ['edit', 'preset', 'part', 'editor-page'].includes(event.type))) return;
    const before = this.flow; this.flow = reduceEaldholtPreviewFlow(before, event);
    if (before === this.flow) return;
    if (event.type === 'inspection-view') { this.villageSection = null; this.eaglePerch = null; }
    if (this.mode === 'inherited' && before.draft !== this.flow.draft && !this.visit.chooseBanner(this.flow.draft)) {
      this.flow = before; this.render(); return;
    }
    if (before.inspectionView !== this.flow.inspectionView) {
      const pose = this.flow.inspectionView === "riverside" && this.riverValley ? this.riverValley.viewpoint : ealdholtTabletopView(this.flow.inspectionView);
      if (pose) {
        this.focusTarget.x = pose.target[0] * EALDHOLT_SOURCE_SCALE;
        this.focusTarget.y = pose.target[1] * EALDHOLT_SOURCE_SCALE;
        this.focusTarget.z = pose.target[2] * EALDHOLT_SOURCE_SCALE;
      }
    }
    this.render();
    if (before.view !== this.flow.view && !this.comfort.reducedMotion) {
      this.fadeView = this.element('View_' + this.flow.view); this.fadeElapsed = 0; this.fadeFrame = 0; this.fadeView.setProperties(FADE[0]);
    }
    if (this.comfort.reducedMotion) this.applyView(true);
  }

  private reloadVisit(): void {
    if (this.disposed || !this.visit.load()) return;
    this.visitSnapshot = this.visit.getSnapshot();
    this.response = null; this.followupOpen = false; this.personId = null; this.infoOpen = false;
    if (this.visitSnapshot.session) this.flow = { ...this.flow, view: 'village', draft: this.visitSnapshot.bannerDraft };
    else this.flow = { ...this.flow, view: this.mode === 'inherited' ? 'village' : 'intro', draft: this.visitSnapshot.bannerDraft };
    if (this.overlay !== 'household') this.overlay = null;
    this.syncHouseholdVisibility();
    this.render();
    this.ensureInheritedEntry();
  }

  // [lessons] Full My Legacy opens directly under Ealdholt's arms, as on desktop.
  private ensureInheritedEntry(): void {
    if (this.mode !== 'inherited' || this.visitSnapshot.session || this.visitSnapshot.busy || this.visitSnapshot.error) return;
    const arms = chooseInheritedBannerPreset(this.visitSnapshot.bannerDraft, EALDHOLT_PRESETS[0].id);
    if (arms.ok && this.visit.chooseBanner(arms.draft)) void this.visit.confirmBanner();
  }

  private async confirmEntry(): Promise<void> {
    if (this.disposed || this.visitSnapshot.busy || this.overlay !== 'confirm') return;
    // An uncertain write may have been observed. An explicit retry re-reads it
    // before announcing saved entry; the failed result itself stays visible.
    if (this.visitSnapshot.session && this.visitSnapshot.error) { this.reloadVisit(); return; }
    const accepted = await this.visit.confirmBanner();
    if (this.disposed) return;
    this.visitSnapshot = this.visit.getSnapshot();
    if (accepted && this.visitSnapshot.session && !this.visitSnapshot.error) {
      this.flow = { ...this.flow, view: 'village', draft: this.visitSnapshot.bannerDraft }; this.overlay = null; this.villageSection = null;
    }
    this.syncHouseholdVisibility();
    this.render();
  }

  private async chooseResponse(index: 0 | 1): Promise<void> {
    if (this.disposed || this.visitSnapshot.busy || this.overlay !== 'household') return;
    if (this.visitSnapshot.error) { if (index === 0) this.reloadVisit(); return; }
    const personId = this.personId; if (!personId) return;
    const generation = this.conversationGeneration;
    const dialogue = getEaldholtDraftDialogue(personId, this.visitSnapshot.session);
    const option = dialogue?.options[index];
    if (!option) return;
    this.response = null;
    const accepted = await this.visit.chooseResponse(personId, option.id);
    if (this.disposed) return;
    this.visitSnapshot = this.visit.getSnapshot();
    if (accepted && !this.visitSnapshot.error && this.personId === personId && this.conversationGeneration === generation && this.overlay === 'household') this.response = option.response;
    this.render();
  }

  private async loadModel(): Promise<void> {
    if (this.loading || this.modelOwner || this.disposed) return;
    const request = ++this.requested; this.modelAttempted = true; this.loading = true; this.failed = false; this.render();
    const abort = new AbortController(); this.modelAbort = abort;
    try {
      this.pondProbeStatus = 'unconfigured'; this.pondProbeError = '';
      this.coverageMipsStatus = this.coverageMipsRequested ? 'loading' : 'disabled'; this.coverageMipsError = '';
      this.pondShoreStatus = this.pondShoreRequested ? 'loading' : 'disabled'; this.pondShoreError = '';
      let probeConfig;
      try { probeConfig = import.meta.env.DEV ? readEaldholtPondProbeConfig(import.meta.env.VITE_ELDERBLOOM_POND_PROBES, 'quest', ealdholtQuestPreviewModelUrl) : ealdholtQuestReleaseVillage?.pondProbe ?? null; }
      catch (error) { this.pondProbeStatus = 'error'; this.pondProbeError = error instanceof Error ? error.message : 'Private pond probe configuration failed.'; throw error; }
      if (probeConfig) this.pondProbeStatus = 'loading';
      let residentInput: EaldholtResidentPreviewInput | null;
      try { residentInput = import.meta.env.DEV ? readEaldholtResidentPreviewInput(import.meta.env.VITE_ELDERBLOOM_RESIDENT_PREVIEW, 'quest', ealdholtQuestPreviewModelUrl) : null; }
      catch (error) { this.residentStatus = 'error'; this.residentError = error instanceof Error ? error.message : 'Private resident configuration failed.'; throw error; }
      this.residentInput = residentInput; this.residentStatus = residentInput ? 'loading' : 'unconfigured'; this.residentError = '';
      // Bind a later population site to the exact model bytes the SDK parses.
      // Reading configuration loads no character assets, site or world clock.
      const populationSiteInput = import.meta.env.DEV
        ? readEaldholtPopulationSiteInput(import.meta.env.VITE_ELDERBLOOM_POPULATION_SITE_INPUT, 'quest', ealdholtQuestPreviewModelUrl) : null;
      this.populationSiteInput = populationSiteInput;
      if (populationSiteInput && residentInput && (populationSiteInput.source.sha256 !== residentInput.source.sha256
        || populationSiteInput.source.bytes !== residentInput.source.bytes)) throw Error('Population site and resident preview refer to different village bytes.');
      let residentTemplate = null;
      let gltf;
      if (residentInput) {
        [gltf, residentTemplate] = await Promise.all([
          loadNativeVerifiedResidentPreviewAsset(this.world, EALDHOLT_PREVIEW_ASSETS.model, residentInput.source, abort.signal),
          loadNativeVerifiedResidentPreviewAsset(this.world, EALDHOLT_RESIDENT_PREVIEW_ASSET_ID, residentInput.actor, abort.signal),
        ]);
      } else if (populationSiteInput) {
        gltf = await loadNativeVerifiedResidentPreviewAsset(this.world, EALDHOLT_PREVIEW_ASSETS.model, populationSiteInput.source, abort.signal);
      } else {
        await AssetManager.loadGLTFById(EALDHOLT_PREVIEW_ASSETS.model);
        gltf = AssetManager.getGLTF(EALDHOLT_PREVIEW_ASSETS.model);
      }
      if (this.disposed || request !== this.requested || !isCurrentEntityOwner(this.pivotOwner) || !isCurrentEntityOwner(this.anchorOwner)) return;
      if (!gltf) throw Error('Village asset unavailable.');
      let rawSourceBounds: Box3 | null = null;
      if (residentInput || populationSiteInput) {
        rawSourceBounds = readNativeResidentSourceBounds(gltf.scene);
      }
      // Snap the pending view before staging resources. Nothing below publishes
      // a model owner until water, fire and both ECS entities are fully ready.
      this.applyView(true);
      let sourceNodes: Object3D[] = [];
      const staged = await this.modelSetup.createAsync(async own => {
        const producerSettled=this.modelSetup.whenSettled;
        let buildingDamageVisuals:BuildingDamageVisuals|null=null;
        let buildingDamageError='';
        const object = gltf.scene.clone(true); object.name = 'House Ealdholt Model';
        sourceNodes = [...object.children]; // Before any Crownfall layer joins the village.
        own(() => {
          // Detach immediately; release only clone-local instance buffers after
          // every late setup/material reader and the last submitted GPU command.
          const retiring=buildingDamageVisuals;
          const release=()=>object.traverse(child=>{if(child instanceof InstancedMesh)child.dispose();});
          if(!retiring){release();return;}
          retiring.dispose();void retiring.whenRetired.then(()=>{if(retiring.stats.retirement==='retired')release();});
        });
        object.scale.setScalar(EALDHOLT_SOURCE_SCALE); object.position.set(0, 0, 0);
        object.traverse(child => { if ('castShadow' in child) child.castShadow = false; });
        let modelOwner: EntityOwner | null = null;
        // Register the eventual entity release first so all material layers
        // unwind before the clone is detached and its instance buffers released.
        own(() => { if (modelOwner) disposeOwnedEntity(modelOwner); });
        // Borrow the world's existing IBL texture. Explicit material binding
        // lets the water gain apply without changing the scene or making a probe.
        const openWater = createEaldholtOpenWater(this.world.renderer, { profile: 'quest', quality: this.comfort.quality, signal: abort.signal }); own(() => openWater.dispose());
        const waterLook = applyEaldholtWaterLook(object, this.world.scene.environment, { metresPerWorldUnit: 1 / EALDHOLT_SOURCE_SCALE, openWater }); own(() => { waterLook.dispose(); });
        const groundLook = applyEaldholtGroundAo(object); own(() => { groundLook.dispose(); });
        const textureDirectory = new URL('assets/legacy/environment/aethelgard/textures/', new URL(import.meta.env.BASE_URL, document.baseURI)).href;
        const groundAlbedo = await loadEaldholtGroundAlbedoDetail(object, textureDirectory, abort.signal);
        own(() => { groundAlbedo.dispose(); });
        let valleyGround: EaldholtValleyGroundSet | null = null;
        try {
          valleyGround = await loadEaldholtValleyGroundSet(textureDirectory, 'quest', {
            woodlandFloor: false, fallbackDirectory: 'grass-meadow-v1', signal: abort.signal });
          const ownedGround = valleyGround; own(() => { ownedGround.dispose(); });
        } catch (error) { if (abort.signal.aborted) throw error; }
        const riverValley = createEaldholtRiverValley(object, valleyGround?.earth ?? groundAlbedo.surfaceMaps.earth, { profile: 'quest', environment: this.world.scene.environment, rockMaps: groundAlbedo.surfaceMaps.rock, grassMaps: valleyGround?.grass, openWater });
        own(() => { riverValley.dispose(); }); object.add(riverValley.object);
        const bankLandform = createEaldholtBankLandform(object, riverValley.object, null, { profile: 'quest' });
        own(() => { bankLandform.dispose(); });
        const coastalContinuity = createEaldholtCoastalContinuity(object, riverValley.object, bankLandform, { profile: 'quest' });
        own(() => { coastalContinuity.dispose(); });
        const outerContinuation = createEaldholtOuterContinuation(object, riverValley.object, { profile: 'quest' });
        own(() => { outerContinuation.dispose(); }); riverValley.object.add(outerContinuation.object);
        const woodland = createEaldholtRiverWoodland(object, riverValley.object, { profile: "quest" });
        const borrowedRealisticTree=borrowRealisticTreeSource(woodland,residentInput?.source.sha256??populationSiteInput?.source.sha256);
        const realisticTreeSource=borrowedRealisticTree?normalizeRealisticTreeSource(borrowedRealisticTree):null;
        own(() => { woodland.dispose(); }); object.add(woodland.object);
        const woodlandVisibility = woodland.instanceCount > 0 ? createEaldholtWoodlandVisibility(woodland.object) : null;
        if (woodlandVisibility) own(() => { woodlandVisibility.dispose(); });
        const riverMargin = createEaldholtRiverMargin(object, riverValley.object, groundAlbedo.surfaceMaps.rock, { profile: 'quest' });
        own(() => { riverMargin.dispose(); }); object.add(riverMargin.object);
        const woodlandUnderstory = createEaldholtWoodlandUnderstory(object, riverValley.object, {
          profile: 'quest', woodlandPlacements: woodland.placements ?? [], canopyRadius: woodland.canopyRadius ?? 0,
        });
        own(() => { woodlandUnderstory.dispose(); }); object.add(woodlandUnderstory.object);
        const foliageDensity = createEaldholtFoliageDensity(object, 'high');
        own(() => { foliageDensity.dispose(); });
        // Measure the complete HIGH pool before selecting a density. Installed
        // exact HIGH boxes keep all later quality changes within this envelope.
        // Include the entire real river and canopy in conservative placement.
        this.modelBounds.setFromObject(object);
        if (this.modelBounds.isEmpty()) throw Error('Village asset has no finite bounds.');
        const farBridge = createEaldholtFarSurroundBridge(object, riverValley.object, { profile: 'quest', localBounds: {
          min: [this.modelBounds.min.x / EALDHOLT_SOURCE_SCALE, this.modelBounds.min.y / EALDHOLT_SOURCE_SCALE, this.modelBounds.min.z / EALDHOLT_SOURCE_SCALE],
          max: [this.modelBounds.max.x / EALDHOLT_SOURCE_SCALE, this.modelBounds.max.y / EALDHOLT_SOURCE_SCALE, this.modelBounds.max.z / EALDHOLT_SOURCE_SCALE],
        } });
        own(() => { farBridge.dispose(); }); object.add(farBridge.object);
        this.modelBounds.setFromObject(object); // Include every actual bridge solid.

        this.modelRadius = ealdholtFocusRadius(this.modelBounds, this.focus);
        this.modelReferenceDepth = ealdholtVillageDepth(this.modelRadius);
        this.modelDepth = this.modelReferenceDepth;
        this.pivot.position.z = -this.modelDepth;
        foliageDensity.setQuality(this.comfort.quality);
        object.position.set(-this.focus.x, -this.focus.y, -this.focus.z);
        abort.signal.throwIfAborted();
        if (this.disposed || request !== this.requested || !isCurrentEntityOwner(this.pivotOwner) || !isCurrentEntityOwner(this.anchorOwner)) throw Error('Village setup owner is no longer available.');
        const exportRepairs = applyEaldholtExportRepairs(object); own(() => { exportRepairs.dispose(); });
        let coverageMips: EaldholtFoliageCoverageMips | null = null;
        if (this.coverageMipsRequested) {
          this.coverageMipsStatus = 'preparing';
          try {
            coverageMips = await applyEaldholtFoliageCoverageMips(object, {
              signal: abort.signal,
              selectMaterial(mesh, material) {
                // Verified Native Forest05 leaf slot: material 33 / image 115,
                // UV2, cutoff .333299994. Family identity prevents the shared
                // leaf material from changing unrelated tree/flower actors.
                if (material.name !== 'Elderbloom_material_33' || material.alphaTest <= 0) return false;
                for (let node: Object3D | null = mesh; node && node !== object; node = node.parent) {
                  const family = node.userData.crownfallWoodlandPrototype?.family
                    ?? node.userData.crownfallRiverWoodland?.sourceFamily;
                  if (/SM_BlackAlder_Forest_05(?:[_ .-]|$)/.test(node.name)
                    || typeof family === 'string' && /SM_BlackAlder_Forest_05(?:[_ .-]|$)/.test(family)) return true;
                }
                return false;
              },
            });
            const binding = coverageMips; own(() => { binding.dispose(); });
            abort.signal.throwIfAborted();
            if (this.disposed || request !== this.requested || !isCurrentEntityOwner(this.pivotOwner) || !isCurrentEntityOwner(this.anchorOwner)) throw Error('Foliage mip setup owner is no longer available.');
            this.coverageMipsStatus = coverageMips.textureCount ? 'applied' : 'skipped';
          } catch (error) {
            if (abort.signal.aborted || this.disposed || request !== this.requested || !isCurrentEntityOwner(this.pivotOwner) || !isCurrentEntityOwner(this.anchorOwner)) throw error;
            // Failed readback/build staging restores the borrowed baseline.
            this.coverageMipsStatus = 'error'; this.coverageMipsError = error instanceof Error ? error.message : 'Foliage mip preparation failed.';
          }
        }
        let pondProbe: EaldholtPondProbeBinding | null = null;
        let pondProbeTexture: Record<string, unknown> | null = null;
        if (probeConfig) {
          try {
            const identity = await loadEaldholtPondProbeIdentity(probeConfig, abort.signal);
            const texture = await loadEaldholtBorrowedPondProbeById(EALDHOLT_POND_PROBE_ASSET_ID, abort.signal);
            if (this.disposed || request !== this.requested || !isCurrentEntityOwner(this.pivotOwner)) throw Error('Private pond probe setup owner is no longer available.');
            pondProbe = applyEaldholtBorrowedPondProbe(object, texture, { identity, expected: probeConfig,
              roughness: EALDHOLT_LOCAL_POND_ROUGHNESS, normalScaleMultiplier: EALDHOLT_LOCAL_POND_NORMAL_STRENGTH });
            const binding = pondProbe; own(() => { binding.dispose(); });
            const image = texture.image as { width?: number; height?: number } | undefined;
            pondProbeTexture = { source: 'asset-manager-hdr', profile: identity.profile, modelSha256: identity.modelSha256,
              lightingVersion: identity.lightingVersion, valleyArtVersion: identity.valleyArtVersion ?? null,
              valleyArtStatus: ealdholtPondProbeValleyArtStatus(identity.valleyArtVersion, riverValley.artVersion), roughness: EALDHOLT_LOCAL_POND_ROUGHNESS, width: image?.width, height: image?.height,
              normalScaleMultiplier: pondProbe.normalScaleMultiplier, normalScales: pondProbe.normalScales,
              format: texture.format, type: texture.type, colorSpace: texture.colorSpace, mapping: texture.mapping, flipY: texture.flipY };
          } catch (error) {
            this.pondProbeStatus = 'error'; this.pondProbeError = error instanceof Error ? error.message : 'Private pond reflection could not be loaded.';
            throw error;
          }
        }
        const neutralFill = applyEaldholtNeutralFill(object, this.world.scene.environment, this.world.scene.environmentRotation); own(() => { neutralFill.dispose(); });
        let pondShore: EaldholtPondShore | null = null;
        if (this.pondShoreRequested) {
          this.pondShoreStatus = 'preparing';
          try {
            abort.signal.throwIfAborted();
            if (this.disposed || request !== this.requested || !isCurrentEntityOwner(this.pivotOwner) || !isCurrentEntityOwner(this.anchorOwner)) throw Error('Pond shore setup owner is no longer available.');
            const binding = applyEaldholtPondShore(object, { signal: abort.signal });
            own(() => { binding.dispose(); }); pondShore = binding;
            this.pondShoreStatus = 'applied';
          } catch (error) {
            if (abort.signal.aborted || this.disposed || request !== this.requested || !isCurrentEntityOwner(this.pivotOwner) || !isCurrentEntityOwner(this.anchorOwner)) throw error;
            this.pondShoreStatus = 'unsupported'; this.pondShoreError = error instanceof Error ? error.message : 'Pond shore qualification failed.';
          }
        }
        // Actor creation follows every environment material pass. Its source
        // metres inherit the village scale, centring and presentation tilt once.
        let resident: EaldholtResidentActors | null = null;
        if (residentInput && residentTemplate && rawSourceBounds) {
          abort.signal.throwIfAborted();
          if (this.disposed || request !== this.requested || !isCurrentEntityOwner(this.pivotOwner) || !isCurrentEntityOwner(this.anchorOwner)) throw Error('Resident setup owner is no longer available.');
          const clips = residentTemplate.animations.filter(clip => clip.name === residentInput.idleClip);
          if (clips.length !== 1) throw Error('Resident inspection requires one exact qualified idle clip.');
          resident = createEaldholtResidentActors(residentTemplate, [{ residentId: EALDHOLT_RESIDENT_PREVIEW_ID,
            position: residentInput.position, yawRadians: residentInput.yawRadians }], { clips: { idle: clips[0] } });
          const ownedResident = resident; own(() => { ownedResident.dispose(); });
          for (let i = 0; i < 3; i++) if (Math.abs(resident.bounds.min.getComponent(i) - residentInput.idleEnvelope.min[i]) > 1e-5
            || Math.abs(resident.bounds.max.getComponent(i) - residentInput.idleEnvelope.max[i]) > 1e-5) throw Error('Actual resident idle envelope differs from its private proof.');
          if (!rawSourceBounds.clone().expandByScalar(1e-5).containsBox(resident.bounds)) throw Error('Resident idle envelope lies outside the original village source bounds.');
          this.modelBounds.union(resident.bounds.clone().applyMatrix4(new Matrix4().makeScale(EALDHOLT_SOURCE_SCALE, EALDHOLT_SOURCE_SCALE, EALDHOLT_SOURCE_SCALE)));
          this.modelRadius = ealdholtFocusRadius(this.modelBounds, this.focus);
          this.modelReferenceDepth = ealdholtVillageDepth(this.modelRadius); this.modelDepth = this.modelReferenceDepth;
          this.pivot.position.z = -this.modelDepth;
          resident.object.name = EALDHOLT_PREVIEW_NAMES.resident;
          resident.object.userData.crownfallGardenDynamic=true; // A generated moving actor cannot define a static garden footprint.
        }
        // The detached clone cannot draw partially configured materials while
        // asynchronous surface setup is still pending.
        modelOwner = captureEntityOwner(this.world.createTransformEntity(object, { parent: this.pivotOwner.entity }));
        const daylight = placeEaldholtVillageDaylight(this.world, modelOwner, own);
        if (resident) {
          const residentOwner = captureEntityOwner(this.world.createTransformEntity(resident.object, { parent: modelOwner.entity }));
          own(() => { disposeOwnedEntity(residentOwner); });
        }
        const fire = createEaldholtVillageFire({ renderer: this.world.renderer }); own(() => { fire.dispose(); });
        const fireOwner = captureEntityOwner(this.world.createTransformEntity(fire.rootObject3D, { parent: modelOwner.entity }));
        own(() => { disposeOwnedEntity(fireOwner); });
        const nightLights=createVillageNightLights(object,{isExtinguished:p=>buildingDamageVisuals?.containsSourcePoint(p)??false});own(()=>nightLights.dispose());
        const nightOwner=captureEntityOwner(this.world.createTransformEntity(nightLights.object,{parent:modelOwner.entity}));own(()=>disposeOwnedEntity(nightOwner));
        if (this.status.active && !this.status.paused) fire.update(this.fireElapsed, this.comfort.reducedMotion,p=>buildingDamageVisuals?.containsSourcePoint(p)??false,undefined);
        // This visual sky belongs to the preview anchor, outside the complete
        // solid village envelope. Orbit, presentation tilt and zoom move only
        // the miniature; the sky remains upright around the stationary viewer.
        const packet = farBridge.projectionPacket;
        const atmosphere = createEaldholtAtmosphere({ profile: 'quest', center: [0, 0, 0], radius: 1000,
          farProjection: EALDHOLT_NATIVE_FAR_PROJECTION_READY ? { source: object, packet, grassMap: valleyGround?.grass?.albedo ?? null,
            grassTileMetres: valleyGround?.grass?.tileMetres, grassSourceAssetId: valleyGround?.grass?.sourceAssetId } : undefined });
        own(() => { atmosphere.dispose(); });
        placeEaldholtPreviewSky(this.world, this.anchorOwner, atmosphere.object, own);
        const vegetationQueue = createWorldPreparationQueue(() => {}, 64, 1024 * 1024, 4, 'wait'); own(() => { vegetationQueue.dispose(); }); // L-25: a full queue waits, never fails
        const regionalHorizon=createEaldholtRegionalHorizonView({geography:packet.geography,profile:'quest',rock:groundAlbedo.surfaceMaps.rock,
          renderer:this.world.renderer,scene:this.world.scene,camera:this.world.camera,queue:vegetationQueue,signal:abort.signal,changed(){}});
        object.add(regionalHorizon.object);object.userData.crownfallRegionalHorizonStats=regionalHorizon.stats;
        own(()=>{regionalHorizon.dispose();delete object.userData.crownfallRegionalHorizonStats;});
        let treeHlod: EaldholtTreeHlod | null = null;
        let regionalWoodland:EaldholtRegionalWoodland|null=null;let regionalForest:RegionalForest|null=null;let regionalLandmarks:RegionalLandmarks|null=null;
        const sourceVegetationHlod: VegetationCellHlod[] = [], sourceVegetationErrors: string[] = [];
        let farGrassLook: GrassGroundLook | null = null;
        if (woodlandVisibility) {
          const worker = createVegetationPreparationWorker(abort.signal); own(() => { worker.dispose(); });
          const bakeSource = residentInput?.source ?? populationSiteInput?.source;
          const resources = createVegetationPrototypeResources(this.world.renderer, vegetationQueue, worker, 32 * 1024 * 1024,
            bakeSource ? {worldRegion: 'ealdholt-authored-region', sourceSha256: bakeSource.sha256, backend: 'iwsdk-r185-webgl2-capture-v1'} : undefined);
          own(() => { resources.dispose(); });
          treeHlod = createEaldholtTreeHlod(woodland.object, woodlandVisibility, {renderer: this.world.renderer,
            scene: this.world.scene, camera: this.world.camera, queue: vegetationQueue, worker, resources,
            signal: abort.signal, changed: () => {}, native: true});
          const ownedHlod = treeHlod; own(() => { ownedHlod.dispose(); });
          if(woodland.placements?.length&&woodland.canopyRadius){
            try{
              regionalWoodland=await loadEaldholtRegionalWoodland({sourceRoot:object,sourceWoodland:woodland.object,
                sourcePlacement:woodland.placements[0],canopyRadius:woodland.canopyRadius,existing:woodland.placements,
                geography:packet.geography,native:true,signal:abort.signal});
              object.add(regionalWoodland.object);
              regionalWoodland.start({renderer:this.world.renderer,scene:this.world.scene,camera:this.world.camera,
                queue:vegetationQueue,worker,resources,signal:abort.signal,changed(){},native:true,atlasTileSize:64});
              const regional=regionalWoodland;own(()=>regional.dispose());
            }catch(cause){if(abort.signal.aborted)throw cause;sourceVegetationErrors.push('Regional forest: '+(cause instanceof Error?cause.message:String(cause)));}
          }

          const loadRegional=async(id:string)=>{await AssetManager.loadGLTFById(id);abort.signal.throwIfAborted();const asset=AssetManager.getGLTF(id);if(!asset)throw Error('Regional model unavailable: '+id);if(id===SCANNED_SHRUB_NATIVE_ASSET_ID&&!scannedShrubAssetMetadataMatches((asset as {asset?:{extras?:unknown}}).asset?.extras,true))throw Error('Scanned undergrowth GLB provenance does not match its manifest.');return asset.scene;};
          const loadNaturalRiparian=async()=>{await AssetManager.loadGLTFById(NATURAL_RIPARIAN_NATIVE_ASSET_ID);abort.signal.throwIfAborted();const asset=AssetManager.getGLTF(NATURAL_RIPARIAN_NATIVE_ASSET_ID);if(!asset)throw Error('Natural bank source unavailable.');return asset;};
          regionalLandmarks=createRegionalLandmarks({sourceRoot:object,camera:this.world.camera,native:true,load:id=>loadRegional('ealdholt-regional-'+id),signal:abort.signal,changed(){}});object.add(regionalLandmarks.object);
          const landmarks=regionalLandmarks;own(()=>landmarks.dispose());
          try{const prototypes=await loadRegional('ealdholt-regional-vegetation');
            regionalForest=createRegionalForest({sourceRoot:object,prototypes,geography:packet.geography,realisticTreeSource,loadScannedShrub:()=>loadRegional(SCANNED_SHRUB_NATIVE_ASSET_ID),loadNaturalRiparian,land:[],landOwners:[riverValley.object,...(farBridge?[farBridge.object]:[])],conditions:()=>worldEnvironment?.state??null,loadRocks:detail=>loadRegional('ealdholt-regional-rocks-'+detail),loadLitter:()=>AssetManager.loadTexture(import.meta.env.BASE_URL+'assets/legacy/environment/aethelgard/regional-v1/textures/woodland-litter.png'),renderer:this.world.renderer,scene:this.world.scene,camera:this.world.camera,queue:vegetationQueue,worker,signal:abort.signal,changed(){},native:true,active:()=>!this.world.renderer.xr.isPresenting});
            object.add(regionalForest.object);const forest=regionalForest;own(()=>forest.dispose());
          }catch(cause){if(abort.signal.aborted)throw cause;sourceVegetationErrors.push('Regional expansion: '+String(cause));}
          const cells: {node: Object3D; kind: 'tree' | 'groundcover'}[] = [];
          object.traverse(node => {const kind = identifySourceVegetation(node.name, node.userData, node.parent === object); if (kind) cells.push({node, kind});});
          own(() => {for (const tree of sourceVegetationHlod) tree.dispose();});
          for (const cell of cells) {try {sourceVegetationHlod.push(createVegetationCellHlod(cell.node, {renderer: this.world.renderer,
            scene: this.world.scene, camera: this.world.camera, resources, signal: abort.signal, changed() {}, native: true, tileSize: 64, sourceRoot: object, kind: cell.kind === 'groundcover' ? 'grass' : 'tree'}));}
            catch (cause) {sourceVegetationErrors.push(cause instanceof Error ? cause.message : String(cause));}}
          farGrassLook = createGrassGroundLook(object, sourceVegetationHlod.filter(cell => cell.stats.kind === 'grass'), {renderer: this.world.renderer, worker, queue: vegetationQueue, signal: abort.signal, changed() {}, native: true});
          const ownedGround = farGrassLook; own(() => {ownedGround.dispose();});
        }
        const sourceSha256=residentInput?.source.sha256??populationSiteInput?.source.sha256;
        if(sourceSha256){
          const fence=createWorldResourceRetirementFence(this.world.renderer,vegetationQueue);
          try{buildingDamageVisuals=createBuildingDamageVisuals({sourceRoot:object,sourceSha256,profile:'quest',physicalCollapse:{groundHeight:(x,z)=>this.buildingEmergencySites?.groundHeight(x,z)??NaN,secondsPerWorldMinute:()=>this.populationStore?this.populationStore.getSnapshot().clock.millisecondsPerWorldMinute/1000:NaN},retirementFence:async()=>{await producerSettled;await fence();}});
            const owner=buildingDamageVisuals;own(()=>owner.dispose());
          }catch(error){buildingDamageError=error instanceof Error?error.message:'Source building catalogue unavailable.';}
        }
        let gardenPlanting:ReturnType<typeof createEaldholtGardenPlanting>|null=null,gardenLife:ReturnType<typeof createEaldholtGardenLife>|null=null;
        try{gardenPlanting=createEaldholtGardenPlanting(object,{profile:'quest'});object.add(gardenPlanting.object);const plants=gardenPlanting;own(()=>plants.dispose());
          if(plants.anchor){gardenLife=createEaldholtGardenLife(object,{anchor:plants.anchor,native:true});object.add(gardenLife.object);const life=gardenLife;own(()=>life.dispose());}
        }catch(error){sourceVegetationErrors.push('Garden planting: '+String(error));}
        let lastClockTime:ReturnType<typeof getVillagePopulationTime>|null=null;
        const worldEnvironment=createWorldEnvironment({sourceRoot:object,atmosphere:atmosphere.object,scene:this.world.scene,renderer:this.world.renderer,camera:this.world.camera,sun:daylight.sun,queue:vegetationQueue,signal:abort.signal,native:true,
          quality:()=>this.comfort.quality,reducedMotion:()=>this.comfort.reducedMotion,changed(){},
          override:()=>lastClockTime?this.recovery?.environmentOverrideAt(lastClockTime.absoluteWorldMinute):undefined,
          statusChanged:status=>{if(!this.disposed&&this.flow.view==='village')this.text('HouseContext',`${UI.context} · ${describeVillageWorld(status).compact}`);},
          readClock:()=>{if(!this.populationStore||!this.populationWorldKey)return null;
            const snapshot=this.populationSnapshot()??this.populationStore.getSnapshot();
            const presentation=this.worldPresentationClock.sample(snapshot,performance.now(),this.status.active&&!this.status.paused?1:0);
            lastClockTime=presentation.time;
            return{...presentation,worldKey:this.populationWorldKey};},
          setSunDirection(direction){daylight.sun.position.copy(daylight.sun.target.position).addScaledVector(direction,145);}});
        own(()=>worldEnvironment.dispose());const worldRain=createWorldRain(object,this.world.camera,true);own(()=>worldRain.dispose());
        let terrainStream: AuthoredTerrainStream | null = null, terrainStreamError = '';
        try {
          terrainStream = createAuthoredTerrainStream({sourceRoot: object, renderer: this.world.renderer, scene: this.world.scene,
            camera: this.world.camera, queue: vegetationQueue, maximumBytes: 16 * 1024 * 1024, wake() {},
            active: () => this.populationWorldKey !== null,
            prepareEnabled: () => this.populationWorldKey !== null && !this.world.renderer.xr.isPresenting});
          const terrain = terrainStream; own(() => {terrain.dispose();});
        } catch (cause) {terrainStreamError = cause instanceof Error ? cause.message : String(cause);}
        const voxelGI = createWorldVoxelGI({sourceRoot: object, renderer: this.world.renderer, scene: this.world.scene,
          camera: this.world.camera, queue: vegetationQueue, signal: abort.signal, native: true,
          active: () => this.populationWorldKey !== null, prepareEnabled: () => false, preset: () => this.comfort.quality,
          readCloudField: () => worldEnvironment.cloudField,
          readSourceLighting() {throw Error('Native uses the explicit ambient lighting fallback.');}, wake() {}, service() {}});
        own(() => {voxelGI.dispose();});
        // The current compact Native source is deliberately held by this
        // source-specific optimization; XR/shadows also retain complete draws.
        const architectureSuffix=createAuthoredArchitectureSuffixVisibility({sourceRoot:object,
          sourceSha256:residentInput?.source.sha256??populationSiteInput?.source.sha256,
          renderer:this.world.renderer,scene:this.world.scene,camera:this.world.camera});
        own(()=>architectureSuffix.dispose());
        return { resident, daylight, modelOwner, treeHlod, regionalWoodland, regionalForest, regionalLandmarks, worldEnvironment, worldRain, sourceVegetationHlod, sourceVegetationErrors, farGrassLook, vegetationQueue, terrainStream, architectureSuffix, terrainStreamError, voxelGI, waterLook, openWater, groundLook, groundAlbedo, valleyGround, outerContinuation, farBridge, exportRepairs, fire, nightLights, buildingDamageVisuals, buildingDamageError, gardenPlanting, gardenLife, atmosphere, riverValley, woodland, woodlandVisibility, bankLandform, coastalContinuity, riverMargin, woodlandUnderstory, foliageDensity, coverageMips, neutralFill, pondShore, pondProbe, pondProbeTexture };
      });
      if (this.disposed || request !== this.requested) return;
      this.sourceNodes = sourceNodes; this.walkBuild?.dispose(); this.walkBuild = null;
      this.resident = staged.resident; this.residentElapsed = 0;
      this.daylight = staged.daylight;
      this.residentStatus = staged.resident ? 'ready' : 'unconfigured';
      this.modelOwner = staged.modelOwner; this.waterLook = staged.waterLook; this.openWater = staged.openWater; this.groundLook = staged.groundLook;
      this.groundAlbedo = staged.groundAlbedo; this.valleyGround = staged.valleyGround; this.exportRepairs = staged.exportRepairs; this.fire = staged.fire; this.nightLights=staged.nightLights; this.buildingDamageVisuals=staged.buildingDamageVisuals; this.buildingDamageError=staged.buildingDamageError; this.gardenPlanting=staged.gardenPlanting;this.gardenLife=staged.gardenLife;this.applyRecoveryVisuals(); this.atmosphere = staged.atmosphere; this.riverValley = staged.riverValley; this.woodland = staged.woodland; this.woodlandVisibility = staged.woodlandVisibility; this.neutralFill = staged.neutralFill;
      this.treeHlod = staged.treeHlod;this.regionalWoodland=staged.regionalWoodland;this.regionalForest=staged.regionalForest;this.regionalLandmarks=staged.regionalLandmarks;this.worldEnvironment=staged.worldEnvironment;this.worldRain=staged.worldRain; this.sourceVegetationHlod = staged.sourceVegetationHlod; this.sourceVegetationErrors = staged.sourceVegetationErrors; this.farGrassLook = staged.farGrassLook; this.vegetationQueue = staged.vegetationQueue; this.terrainStream = staged.terrainStream; this.architectureSuffix = staged.architectureSuffix; this.terrainStreamError = staged.terrainStreamError; this.voxelGI = staged.voxelGI;
      this.outerContinuation = staged.outerContinuation;
      this.farBridge = staged.farBridge;
      this.riverMargin = staged.riverMargin; this.woodlandUnderstory = staged.woodlandUnderstory; this.foliageDensity = staged.foliageDensity; this.coverageMips = staged.coverageMips; this.pondShore = staged.pondShore;
      this.bankLandform = staged.bankLandform;
      this.coastalContinuity = staged.coastalContinuity;
      this.pondProbe = staged.pondProbe; this.pondProbeTexture = staged.pondProbeTexture;
      this.pondProbeStatus = staged.pondProbe ? 'bound' : 'unconfigured';
      this.syncPopulationEntry();
      if (this.flow.inspectionView === 'riverside') {
        const target = staged.riverValley.viewpoint.target;
        this.focusTarget.x = target[0] * EALDHOLT_SOURCE_SCALE;
        this.focusTarget.y = target[1] * EALDHOLT_SOURCE_SCALE;
        this.focusTarget.z = target[2] * EALDHOLT_SOURCE_SCALE;
      }
    } catch (error) {
      if (!this.disposed && request === this.requested) {
        this.failed = true;
        if (this.residentStatus === 'loading') { this.residentStatus = 'error'; this.residentError = error instanceof Error ? error.message : 'Resident inspection setup failed.'; }
        if (this.pondShoreRequested && this.pondShoreStatus !== 'unsupported') {
          this.pondShoreStatus = 'rolled-back'; this.pondShoreError = error instanceof Error ? error.message : 'Village setup did not finish.';
        }
        if (this.coverageMipsRequested && this.coverageMipsStatus !== 'error') {
          this.coverageMipsStatus = 'rolled-back'; this.coverageMipsError = error instanceof Error ? error.message : 'Village setup did not finish.';
        }
        if (this.pondProbeStatus === 'loading') {
          this.pondProbeStatus = 'error'; this.pondProbeError = error instanceof Error ? error.message : 'Configured pond reflection setup did not finish.';
        }
      }
    }
    finally {
      if (this.modelAbort === abort) this.modelAbort = null;
      if (!this.disposed && request === this.requested) { this.loading = false; this.render(); }
    }
  }

  /** The tray's Walk: grow the village to life size around the viewer at a safe start, or return to the tabletop. */
  private toggleWalk(): void {
    const sequence = this.walkView.sequence;
    if (sequence.active) { sequence.requestLeave(); this.render(); return; }
    this.villageSection = null; this.walkNotice = null;
    if (!sequence.requestEnter()) this.walkNotice = this.walkView.reason ?? EALDHOLT_WALK_COPY.noGround;
    this.render();
  }

  /** The walk ground, built once from the village's own nodes the first time Walk is chosen. */
  private ensureWalkGround(): Pick<VillageWalkBuild, 'ground' | 'reason'> {
    if (this.walkBuild) return this.walkBuild;
    const model = this.modelOwner && isCurrentEntityOwner(this.modelOwner) ? this.modelOwner.object : null;
    if (!model || !this.sourceNodes.length) return { ground: null, reason: EALDHOLT_WALK_COPY.loading };
    this.walkBuild = buildVillageWalkGround(WalkThree, MeshBVH, model, this.sourceNodes, () => performance.now());
    return this.walkBuild;
  }

  /** Residents the walker stops at and a teleport may not land on (source metres). Allocation-free. */
  private walkResidents(out: WalkObstacle[]): number {
    let count = 0;
    const rows = this.population?.sample?.residents;
    if (rows) for (let i = 0; i < rows.length && count < out.length; i++) {
      const position = rows[i].position; if (!position) continue;
      const slot = out[count++]; slot.x = position[0]; slot.z = position[2]; slot.radius = .35;
    }
    const standing = this.resident?.object.visible ? this.residentInput?.position : null;
    if (standing && count < out.length) { const slot = out[count++]; slot.x = standing[0]; slot.z = standing[2]; slot.radius = .35; }
    return count;
  }

  private render(): void {
    if(this.disposed)return;
    const active=this.status.active,paused=this.status.paused,view=this.flow.view;
    const saved=this.visitSnapshot.session,busy=this.visitSnapshot.busy,inherited=this.mode==='inherited';
    const activityPanel=this.activityPanel();if(this.overlay==='activity'&&!activityPanel)this.overlay='household';
    const shownView=this.infoOpen?'info':paused?'pause':this.overlay==='household'&&!this.personId?'people':this.overlay??view;
    // At life size the reading panel steps aside: the village is all around, and the near tray holds every control.
    const walkShowing=this.walkView.showing;this.panel.visible=!walkShowing;
    this.anchorOwner.object.visible=active;if(this.atmosphere)this.atmosphere.object.visible=active;this.setInteractive(active&&!walkShowing);
    for(const name of EALDHOLT_PREVIEW_VIEWS)this.display('View_'+name,active&&name===shownView);
    for(const name of this.enabled.keys())this.control(name,false);
    for(const target of EALDHOLT_TOUCH_TARGETS)this.display(target.name,false);
    const touch=(name:string,show:boolean,enabled=show,selected=false)=>{this.display(name,show);this.control(name,enabled,selected);};
    this.text('HouseTitle',UI.house);this.control('Info',active&&!paused);
    this.text('HouseContext', view==='village'&&this.worldEnvironment?.state ? `${UI.context} · ${describeVillageWorld(this.worldEnvironment.state).compact}` : UI.context);
    this.text('InfoBody',this.visitSnapshot.error?I.entryError:saved?I.saved:inherited?UI.fullInfo:UI.previewInfo);
    for(const name of ['TouchHome','TouchPlay'])touch(name,active);
    touch('TouchBack',active,active&&(!paused||this.infoOpen));
    touch('TouchPause',active,active&&(!paused||this.status.handTracked));this.text('TouchPause_Label',paused?UI.resume:UI.pause);
    const available=active&&!paused&&!this.infoOpen&&!this.overlay;
    const intro=available&&view==='intro'&&!saved&&!busy;
    touch('TouchIntroContinue',intro);touch('TouchIntroSkip',intro);
    const editing=available&&view==='banner'&&!saved&&!busy;
    const design=this.flow.draft.heraldry;
    this.display('BannerImage',view==='banner'&&design!==null);
    this.display('BannerPlaceholder',view==='banner'&&design===null&&!this.flow.customizing);
    if(design)this.heraldry.show(design as Parameters<HeraldryTexture['show']>[0]);
    this.display('BannerStatus',false);this.display('CommitConsequence',view==='banner'&&inherited&&!saved);
    this.display('Editor',editing&&this.flow.customizing);this.display('PresetRail',editing&&!this.flow.customizing);
    this.element('BannerImage').setProperties({positionLeft:this.flow.customizing?78:277,positionTop:this.flow.customizing?200:106,width:this.flow.customizing?96:146,height:this.flow.customizing?166:234});
    EALDHOLT_PRESETS.forEach((preset,index)=>{
      const selected=design!==null&&heraldryEquals(preset.heraldry,design as Parameters<HeraldryTexture['show']>[0]);
      touch('TouchPreset_'+index,editing&&!this.flow.customizing,editing&&!this.flow.customizing,selected);
      this.element('PresetBadge_'+index).setProperties({borderColor:selected?EALDHOLT_UI_THEME.palette.accent:EALDHOLT_UI_THEME.palette.border,borderWidth:selected?2:0});
    });
    touch('TouchCustomize',editing&&!this.flow.customizing);touch('TouchEditClose',editing&&this.flow.customizing);
    touch('TouchBannerContinue',editing,editing&&design!==null);
    this.text('TouchBannerContinue_Label',inherited?UI.begin:UI.visitVillage);
    const part=this.editingPart(),parts=this.editingParts(),displayed=design??defaultHeraldry('aethelgard');
    const fieldLabels={division:C.fields.division,field0:C.fields.firstField,field1:C.fields.secondField,ordinary:C.fields.ordinary,ordinaryTincture:C.fields.ordinaryColour,charge:C.fields.charge,chargeTincture:C.fields.chargeColour};
    this.text('EditorFieldLabel',fieldLabels[part]);this.text('EditorFieldValue',describeInheritedBannerPart(displayed,part));
    this.text('EditorFieldCount',`${parts.indexOf(part)+1}/${parts.length}`);
    for(const name of ['TouchFieldPrevious','TouchFieldNext','TouchPartPrevious','TouchPartNext'])touch(name,editing&&this.flow.customizing);
    for(const legacyPart of INHERITED_BANNER_PARTS)this.text('Value_'+legacyPart,describeInheritedBannerPart(displayed,legacyPart));
    const viewing=available&&view==='village',ready=this.modelOwner!==null;
    this.display('VillageBannerImage',viewing&&design!==null);this.display('Status',viewing&&(!ready||this.walkNotice!==null));
    // The inherited village waits under My Legacy's shared loading title and status, as desktop's loading screen does.
    this.text('Status',ready&&this.walkNotice?this.walkNotice:this.failed?C.error.title:inherited?`${EALDHOLT_LOADING_COPY.title}: ${EALDHOLT_LOADING_COPY.progressLabel}`:C.loading.title);
    const sequence=this.walkView.sequence;
    const walkTray=villageWalkTray({viewing,ready,walking:sequence.active,transitioning:sequence.active&&!sequence.steering,comfort:this.walkView.getComfort(),reducedMotion:this.comfort.reducedMotion});
    const tabletop=walkTray.tabletopTools;
    touch('TouchWalk',walkTray.walk.visible,walkTray.walk.enabled,walkTray.walk.selected);
    for(const [name,button] of [['TouchWalkLeave',walkTray.leave],['TouchWalkTurnLeft',walkTray.turnLeft],['TouchWalkTurnRight',walkTray.turnRight],['TouchWalkVignette',walkTray.vignette],['TouchWalkTurnMode',walkTray.turnMode]] as const){
      touch(name,button.visible,button.enabled,button.selected);if(button.visible)this.text(name+'_Label',button.label);
    }
    touch('TouchRetry',viewing&&this.failed,viewing&&this.failed&&!this.loading);
    touch('TouchViews',viewing,viewing&&ready&&tabletop,this.villageSection==='views');
    touch('TouchPeople',viewing,viewing&&inherited&&saved!==null&&tabletop);touch('TouchCamera',viewing,viewing&&ready&&tabletop,this.villageSection==='camera');
    touch('TouchEagle',viewing,viewing&&ready&&tabletop,this.villageSection==='eagle');
    for(const perch of EALDHOLT_EAGLE_PERCHES){const shown=viewing&&ready&&this.villageSection==='eagle';touch('TouchPerch_'+perch,shown,shown&&this.eaglePerchTarget(perch)!==null,this.eaglePerch===perch);}
    for(const entry of EALDHOLT_VILLAGE_VIEWS)touch('TouchInspect_'+entry.id,viewing&&ready&&this.villageSection==='views',viewing&&ready&&this.villageSection==='views',this.flow.inspectionView===entry.id);
    const repairing=viewing&&inherited&&saved!==null&&this.villageSection==='rebuild';
    touch('TouchRebuild',viewing&&inherited&&saved!==null,viewing&&ready&&this.recovery!==null&&tabletop,this.villageSection==='rebuild');
    this.display('TouchRecoveryStatus',repairing);
    const recovery=this.recovery?.snapshot(),repairView=recovery?describeNativeRecovery(recovery,this.recoveryBuildingKey):null;
    if(repairView){this.recoveryBuildingKey=repairView.selectedKey;this.text('TouchRecoveryStatus',repairView.reading);}
    touch('TouchRepairPrevious',repairing,repairing&&!!repairView?.canPrevious);
    touch('TouchRepairNext',repairing,repairing&&!!repairView?.canNext);
    touch('TouchRepairStart',repairing,repairing&&!!repairView?.canRebuild);
    const camera=viewing&&ready&&this.villageSection==='camera';
    touch('TouchOrbitLeft',camera,camera&&this.flow.yaw>-Math.PI);touch('TouchOrbitRight',camera,camera&&this.flow.yaw<Math.PI);
    touch('TouchTiltUp',camera,camera&&this.flow.tilt>-.18);touch('TouchTiltDown',camera,camera&&this.flow.tilt<.18);
    touch('TouchZoomIn',camera,camera&&this.flow.zoom<EALDHOLT_MAX_ZOOM);touch('TouchZoomOut',camera,camera&&this.flow.zoom>.7);touch('TouchResetView',camera);
    const confirming=active&&!paused&&!this.infoOpen&&this.overlay==='confirm';
    touch('TouchConfirmEntry',confirming,confirming&&!busy);touch('TouchConfirmBack',confirming,confirming&&!busy);
    this.text('TouchConfirmEntry_Label',this.visitSnapshot.error?UI.retry:UI.begin);
    this.display('ConfirmMessage',confirming&&(busy||!!this.visitSnapshot.error));this.text('ConfirmMessage',busy?I.saving:I.entryError);
    const household=active&&!paused&&!this.infoOpen&&this.overlay==='household';
    this.text('PeoplePrompt',this.householdLoading?HOUSEHOLD_RUNTIME_COPY.loading:this.householdFailed||this.householdSnapshot?.phase==='unavailable'?HOUSEHOLD_RUNTIME_COPY.error:I.choosePerson);
    const person=this.personId?EALDHOLT_PEOPLE_DRAFT.find(person=>person.id===this.personId):null;
    const dialogue=this.personId&&saved?getEaldholtDraftDialogue(this.personId,saved):undefined;
    const acknowledged=!busy&&!this.visitSnapshot.error;
    const followup=household&&this.personId&&acknowledged?getEaldholtDraftFollowup(this.personId,saved):null;
    const questionOpen=this.followupOpen&&followup!==null;
    EALDHOLT_PEOPLE_DRAFT.forEach((person,index)=>touch('TouchPerson_'+index,household&&!this.personId,household&&!this.personId&&!busy));
    touch('TouchActivityOpen',household&&!this.personId&&activityPanel!==null);
    this.text('HouseholdSpeaker',person?.roleLabel??UI.people);
    this.text('HouseholdGreeting',questionOpen?followup!.reply:dialogue?acknowledged?this.response??dialogue.greeting:person?.greeting??I.entryError:I.contentUnavailable);
    this.element('HouseholdGreeting').setProperties({positionTop:questionOpen?218:198});
    this.text('HouseholdPrompt',dialogue?.prompt??'');this.display('HouseholdPrompt',household&&!!dialogue?.prompt&&!questionOpen&&!this.visitSnapshot.error);
    this.display('HouseholdQuestion',household&&questionOpen);this.text('HouseholdQuestion',questionOpen?followup!.question:'');
    this.display('HouseholdMessage',household&&!!this.personId&&!!this.visitSnapshot.error);this.display('HouseholdResponse',false);
    const recorded=!!dialogue?.recordedOptionId;this.display('HouseholdRecorded',household&&recorded&&acknowledged);
    for(const index of [0,1]as const){const retry=!!this.visitSnapshot.error&&index===0,option=!this.visitSnapshot.error&&dialogue?.options[index];touch('TouchOption_'+index,household&&!!this.personId&&!followup&&(retry||!!option),household&&!!this.personId&&!busy&&!followup&&(retry||!!option));this.text('TouchOption_'+index+'_Label',retry?UI.retry:option?option.label:'');}
    touch('TouchFollowup',!!followup,!!followup);this.text('TouchFollowup_Label',UI.details);
    const activity=active&&!paused&&!this.infoOpen&&this.overlay==='activity'&&activityPanel!==null;
    this.householdResidentIndex=householdActivityResidentIndex(activityPanel?.residents??[],this.householdResidentId);
    const resident=activityPanel?.residents[this.householdResidentIndex];if(resident&&resident.id!==this.householdResidentId){this.householdResidentId=resident.id;this.householdDetailIndex=0;}
    const pages=resident?householdActivityReadingPages(resident):[];this.householdDetailIndex=Math.max(0,Math.min(this.householdDetailIndex,Math.max(0,pages.length-1)));const page=pages[this.householdDetailIndex];
    this.text('ActivityResident',resident?householdActivityReadingHeading(resident.label):'');this.text('ActivityRole',resident?householdActivityReadingHeading(resident.role)+'\n'+householdActivityReadingHeading(resident.household):'',true);
    this.text('ActivityField',page?.label??'');this.text('ActivityPage',pages.length?`${this.householdDetailIndex+1}/${pages.length}`:'');this.text('ActivityBody',page?.text??'',true);
    touch('TouchActivityPrevious',activity,activity&&this.householdResidentIndex>0);touch('TouchActivityNext',activity,activity&&this.householdResidentIndex+1<(activityPanel?.residents.length??0));touch('TouchActivityDetail',activity,activity&&pages.length>1);
    const pause=active&&paused&&!this.infoOpen;
    touch('TouchResume',pause,pause&&this.status.handTracked);touch('TouchInfo',pause);touch('TouchRecenter',pause);touch('TouchExit',pause);
    const sessionError=active&&!paused&&!this.infoOpen&&this.overlay==='session-error';this.text('SessionError',this.visitSnapshot.error??I.unavailable);touch('TouchSessionRetry',sessionError,sessionError&&!busy);
    touch('TouchEditBanner',!saved&&(camera||active&&!paused&&this.infoOpen&&view==='village'));
    if(this.touch)this.touch.visible=active;
    this.stagePanel();this.syncTouchInteraction();
  }

  private stagePanel(): void {
    const d = Math.max(1.2, Math.min(1.8, this.comfort.panelDistance));
    this.panelTargetY = -.08 + this.comfort.panelHeight;
    if (!this.status.active || this.status.paused || this.comfort.reducedMotion || this.overlay) this.panelY = this.panelTargetY;
    this.panel.position.set(0, this.panelY, -d);
    this.panel.rotation.set(Math.atan2(this.panelY, d), 0, 0);
    this.panel.scale.setScalar(EALDHOLT_PANEL.scale * (d / EALDHOLT_PANEL.distance) * Math.max(1, Math.min(1.5, this.comfort.textScale / 100)));
    if (this.touch) {
      const placement = placeEaldholtTouchTray(this.comfort);
      this.touch.position.set(...placement.position); this.touch.rotation.set(placement.pitch, 0, 0); this.touch.scale.setScalar(placement.scale);
    }
  }
  private setInteractive(interactive: boolean): void {
    if (this.interactive === interactive) return; this.interactive = interactive;
    if (interactive) { this.panelEntity.addComponent(RayInteractable); if (this.mode === 'preview') this.panelEntity.addComponent(PokeInteractable); }
    else { this.panelEntity.removeComponent(RayInteractable); this.panelEntity.removeComponent(PokeInteractable); }
  }
  private syncTouchInteraction(): void {
    if (!this.touchEntity || !this.touchOwner || !isCurrentEntityOwner(this.touchOwner)) return;
    const active = !this.disposed && this.status.active;
    if (active !== this.touchInteractive) {
      this.touchInteractive = active;
      if (active) this.touchEntity.addComponent(RayInteractable); else this.touchEntity.removeComponent(RayInteractable);
    }
    // A deliberate ray hover on the distant reading/navigation surface keeps
    // that ray available when a resting finger is near the modal tray.
    const poke = active && ![...this.hovered].some(name => !name.startsWith('Touch') && this.enabled.get(name));
    if (poke !== this.touchPoke) {
      this.touchPoke = poke;
      if (poke) this.touchEntity.addComponent(PokeInteractable); else this.touchEntity.removeComponent(PokeInteractable);
    }
  }
  private applyView(snap: boolean, delta = 0): void {
    // At life size the walk owns the pivot and the model's place; the tabletop's view waits, unchanged, for the return.
    if (this.walkView?.showing) { this.pondProbe?.update(); return; }
    const blend = snap ? 1 : 1 - Math.exp(-Math.min(.1, Math.max(0, delta)) * 16);
    this.yaw += ealdholtTurnDelta(this.yaw, this.flow.yaw) * blend;
    this.tilt += (this.flow.tilt - this.tilt) * blend; this.zoom += (this.flow.zoom - this.zoom) * blend;
    this.focus.x += (this.focusTarget.x - this.focus.x) * blend;
    this.focus.y += (this.focusTarget.y - this.focus.y) * blend;
    this.focus.z += (this.focusTarget.z - this.focus.z) * blend;
    if (this.modelOwner && isCurrentEntityOwner(this.modelOwner)) {
      this.modelOwner.object.position.set(-this.focus.x, -this.focus.y, -this.focus.z);
      this.modelRadius = ealdholtFocusRadius(this.modelBounds, this.focus);
      this.modelReferenceDepth = ealdholtVillageDepth(this.modelRadius);
      // Use every rendered solid's bounds at the pose being drawn. The full
      // rotating terrain stays in the clearance calculation, without forcing
      // the default village to the worst possible future rotation's distance.
      const pitch = EALDHOLT_PRESENTATION_TILT + this.tilt;
      this.modelForwardSupport = ealdholtViewForwardSupport(this.modelBounds, this.focus, pitch, this.yaw, this.zoom);
      this.modelDepth = ealdholtVillageDepthForView(this.modelBounds, this.focus, pitch, this.yaw, this.zoom);
    }
    this.pivot.position.set(0, ealdholtVillageElevation(this.modelDepth, this.comfort, this.modelReferenceDepth), -this.modelDepth);
    this.pivot.rotation.set(EALDHOLT_PRESENTATION_TILT + this.tilt, this.yaw, 0); this.pivot.scale.setScalar(this.zoom);
    this.pondProbe?.update();
  }

  sync(status: LegacyHostStatus): void {
    if (this.disposed || !isCurrentEntityOwner(this.anchorOwner) || !isCurrentEntityOwner(this.panelOwner)) return;
    const changed = status.active !== this.status.active || status.paused !== this.status.paused || status.handTracked !== this.status.handTracked || status.entered !== this.status.entered;
    if (this.status.active && !status.active) { this.response = null; this.followupOpen = false; this.hovered.clear(); this.conversationGeneration++; }
    if (this.status.active && !status.active) this.walkView.reset();
    else if (status.paused && !this.status.paused) this.walkView.finish();
    this.gardenSound?.setActive(status.active&&!status.paused&&this.flow.view==='village');
    const clock=this.populationSnapshot();if(clock)this.worldPresentationClock.sample(clock,performance.now(),status.active&&!status.paused?1:0);
    this.status = status;
    if (changed) {
      if (status.active) this.ensureInheritedEntry();
      this.syncHouseholdVisibility(); this.syncPopulationEntry(); this.render();
    }
    if (status.active && !this.modelAttempted) void this.loadModel();
  }
  enter(startInVillage?: boolean): void {
    if (this.mode === 'preview' && startInVillage === true && this.flow.view === 'intro') this.flow = { ...this.flow, view: 'village' };
    this.sync({ ...this.status, active: true });
  }
  open(startInVillage?: boolean): void { this.enter(startInVillage); }
  leave(): void { this.sync({ ...this.status, active: false }); }
  setPaused(paused: boolean): void { this.sync({ ...this.status, paused }); }
  setComfort(comfort: LegacyComfort): void {
    const qualityChanged = this.comfort.quality !== comfort.quality;
    this.comfort = comfort; this.foliageDensity?.setQuality(comfort.quality); this.walkView.setReducedMotion(comfort.reducedMotion);
    if (qualityChanged) this.woodlandVisibility?.restore(comfort.quality);
    this.stagePanel(); this.applyView(true);
    if (this.status.active && !this.status.paused) this.fire?.update(this.worldEnvironment?.animationSeconds??this.fireElapsed, comfort.reducedMotion,p=>this.buildingDamageVisuals?.containsSourcePoint(p)??false,this.worldEnvironment?.state);
    if (comfort.reducedMotion) { this.fadeElapsed = .18; this.fadeFrame = 12; this.fadeView?.setProperties(FADE[12]); }
  }
  placeAnchor(position: Vector3, yaw: number, _recentered = false): void { this.anchorOwner.object.position.copy(position); this.anchorOwner.object.rotation.set(0, yaw, 0); }
  back(): boolean {
    if(!this.status.active)return false;
    if(this.infoOpen){this.infoOpen=false;this.render();}
    else if(this.status.paused)return true;
    else if(this.walkView.sequence.active){this.walkView.sequence.requestLeave();this.render();}
    else if(this.overlay==='confirm'&&this.visitSnapshot.busy||this.overlay==='session-error')this.actions.home();
    else if(this.overlay==='activity'){this.overlay='household';this.personId=null;this.render();}
    else if(this.overlay==='household'&&this.followupOpen){this.followupOpen=false;this.render();}
    else if(this.overlay==='household'&&this.personId){this.personId=null;this.response=null;this.followupOpen=false;this.conversationGeneration++;this.render();}
    else if(this.overlay==='household'||this.overlay==='confirm'){this.overlay=this.overlay==='confirm'&&this.visitSnapshot.session?'session-error':null;this.render();}
    else if(this.villageSection){this.villageSection=null;this.render();}
    else if(this.flow.view==='banner'&&this.flow.customizing)this.dispatch({type:'close-edit'});
    else if(this.flow.view==='banner')this.dispatch({type:'back'});
    else this.actions.home();
    return true;
  }

  update(delta: number, _time?: number): void {
    if (this.disposed || !this.status.active || this.status.paused) return;
    this.applyView(this.comfort.reducedMotion, delta);
    this.walkView.update(delta);
    if (this.walkView.sequence.phase !== this.walkPhase) { this.walkPhase = this.walkView.sequence.phase; this.render(); }
    // Bake before immersive entry; retain source geometry if preparation is pending in XR.
    if (!this.world.renderer.xr.isPresenting) this.vegetationQueue?.step();
    if (this.woodlandVisibility) {
      const xr = this.world.renderer.xr;
      if (xr.isPresenting) {
        this.world.camera.parent?.updateWorldMatrix(true, false); xr.updateCamera(this.world.camera);
        const stereo = xr.getCamera();
        if (stereo.cameras.length === 2) { this.woodlandCameras[0] = stereo.cameras[0]; this.woodlandCameras[1] = stereo.cameras[1]; this.woodlandCameras.length = 2; }
        else { this.woodlandCameras[0] = stereo; this.woodlandCameras.length = 1; }
      } else { this.world.camera.updateWorldMatrix(true, false); this.woodlandCameras[0] = this.world.camera; this.woodlandCameras.length = 1; }
      this.woodlandVisibility.update(this.woodlandCameras, this.comfort.quality);
      this.treeHlod?.update(performance.now(), this.woodlandCameras[0], this.comfort.quality, this.comfort.reducedMotion);
      this.regionalWoodland?.update(this.woodlandCameras,performance.now(),this.comfort.quality,this.comfort.reducedMotion);
      this.regionalForest?.update(this.world.camera,performance.now(),this.comfort.quality,this.comfort.reducedMotion);
      if(this.regionalForest?.layout)this.regionalLandmarks?.update(this.regionalForest.layout.landmarks);
      this.farGrassLook?.update(this.woodlandCameras[0], this.comfort.quality);
      for (const tree of this.sourceVegetationHlod) tree.update(performance.now(), this.woodlandCameras[0], this.comfort.quality, this.comfort.reducedMotion);
    }
    this.terrainStream?.update(this.woodlandCameras.length ? this.woodlandCameras : [this.world.camera], performance.now(), this.comfort.quality);
    // The local clock excludes inactive and paused time; all flames are static
    // under reduced motion and own no dynamic lights or model resources.
    if (!this.comfort.reducedMotion) this.fireElapsed += Math.min(.1, Math.max(0, delta));
    if (this.resident && !this.populationStore) {
      const step = Math.min(.1, Math.max(0, delta));
      if (!this.comfort.reducedMotion) this.residentElapsed += step;
      this.residentFrame.clockSeconds = this.residentElapsed; this.residentFrame.reducedMotion = this.comfort.reducedMotion;
      this.resident.update(step, this.residentFrame);
    }
    this.applyRecoveryVisuals();
    this.population?.update(Math.min(.1, Math.max(0, delta)), this.comfort.reducedMotion);
    this.worldEnvironment?.update(performance.now());
    this.updateEmergencyEffects();
    this.voxelGI?.update(this.world.camera,performance.now());
    this.nightLights?.update(this.worldEnvironment?.state??null,this.world.camera,this.comfort.quality);this.worldRain?.update(this.worldEnvironment?.state??null,this.worldEnvironment?.animationSeconds??0,this.comfort.reducedMotion);
    this.fire?.update(this.worldEnvironment?.animationSeconds??this.fireElapsed, this.comfort.reducedMotion,p=>this.buildingDamageVisuals?.containsSourcePoint(p)??false,this.worldEnvironment?.state);
    this.updateGarden();
    this.openWater?.update(this.worldEnvironment?.animationSeconds??this.fireElapsed, !this.comfort.reducedMotion, this.worldEnvironment?.state);
    this.waterLook?.update(this.worldEnvironment?.animationSeconds??this.fireElapsed, !this.comfort.reducedMotion, this.worldEnvironment?.state);
    this.atmosphere?.update(this.worldEnvironment?.animationSeconds??this.fireElapsed, !this.comfort.reducedMotion);
    this.riverValley?.update(this.worldEnvironment?.animationSeconds??this.fireElapsed, !this.comfort.reducedMotion, this.worldEnvironment?.state);
    this.panelY += (this.panelTargetY - this.panelY) * (this.comfort.reducedMotion ? 1 : 1 - Math.exp(-Math.min(.1, Math.max(0, delta)) * 16));
    this.panel.position.y = this.panelY; this.panel.rotation.x = Math.atan2(this.panelY, -this.panel.position.z);
    if (this.fadeView && this.fadeFrame < 12) {
      this.fadeElapsed += Math.max(0, delta); const frame = Math.min(12, Math.floor(this.fadeElapsed / .18 * 12));
      if (frame !== this.fadeFrame) { this.fadeFrame = frame; this.fadeView.setProperties(FADE[frame]); }
    }
  }
  /** Public presentation policy only: no saved data or diagnostic inspection. */
  get musicNoticeSafe(): boolean {
    return this.status.active&&!this.status.paused&&this.flow.view==='village'&&!this.overlay&&!this.infoOpen&&!this.villageSection&&!this.walkView.sequence.active&&!this.loading&&!this.failed
      &&Math.abs(this.panelY-this.panelTargetY)<.01;
  }
  // [lessons] A ready panel is not sufficient: the village model must own the live scene.
  get ealdholtLessonReady(): boolean {
    return this.mode === 'inherited' && this.status.active && !this.status.paused && !this.disposed
      && this.flow.view === 'village' && !this.loading && !this.failed && this.modelOwner !== null
      && !this.overlay && !this.infoOpen;
  }
  setEaldholtLessonTarget(target: string | null): void {
    const next = (target ? EALDHOLT_LESSON_CONTROLS[target] : undefined) ?? NO_LESSON_CONTROLS;
    if (next === this.lessonControls || !this.touch) return;
    const before = this.lessonControls;
    this.lessonControls = next;
    for (const name of before) this.style(name);
    for (const name of next) this.style(name);
  }
  get diagnostics() {
    const life = this.populationSnapshot()?.life;
    const selectedId = this.overlay === 'activity' ? this.householdResidentId : this.personId;
    const populationLife = this.population?.snapshot.life;
    const selectedResident = selectedId ? populationLife?.residents[selectedId] ?? null : null;
    const selectedHousehold = selectedResident ? {
      state: life?.households.find(row => row.householdId === selectedResident.householdId) ?? null,
      members: selectedResident.householdMemberIds.map(id => populationLife?.residents[id] ?? null),
    } : null;
    return { houseId: EALDHOLT_HOUSE.id, view: this.flow.view, bannerOrigin: this.flow.bannerOrigin, active: this.status.active && !this.disposed, disposed: this.disposed, paused: this.status.paused,
      modelReady: this.modelOwner !== null && isCurrentEntityOwner(this.modelOwner), loading: this.loading && !this.disposed, error: this.failed,
      daylight: this.daylight?.diagnostics ?? null,
      regionalWoodland:this.regionalWoodland?.stats??null,
      worldEnvironment:this.worldEnvironment?.stats??null,worldRain:this.worldRain?.stats??null,
      regionalForest:this.regionalForest?.stats??null,regionalLandmarks:this.regionalLandmarks?.stats??null,
      regionalHorizon:this.modelOwner?.object.userData.crownfallRegionalHorizonStats??null,
      residentPreview: { status: this.residentStatus, count: this.resident?.actors.length ?? 0, visible: this.resident?.object.visible ?? false, error: this.residentError,
        usage: 'standing-visual-only', savedActivity: false, actorSha256: this.residentInput?.actor.sha256 ?? null,
        sourceSha256: this.residentInput?.source.sha256 ?? null, proofSha256: this.residentInput?.proofSha256 ?? null,
        revision: this.residentInput?.revision ?? null, idleClip: this.residentInput?.idleClip ?? null,
        actualIdleEnvelopeVerified: this.residentStatus === 'ready', sourceRootFrame: 'unit-original-source-metres' },
      population: { status: this.populationStatus, error: this.populationError, registered: this.populationStore ? 100 : 0,
        persistence: this.populationStore?.persistence ?? null, persistenceError: this.populationStore?.error ?? null,
        sourceSha256: this.populationSiteInput?.source.sha256 ?? null, siteSha256: this.populationSiteInput?.site.sha256 ?? null,
        sourceFrame: 'original-source-metres', inheritsSourceScaleOnce: this.populationOwner !== null,
        sidecarKey: this.populationStore?.key ?? null, presentation: this.population?.snapshot ?? null,
        life: this.populationDiagnosticsCache.read(life),
        selectedResident, selectedHousehold },
      chosenBanner: this.flow.draft.heraldry !== null, customizing: this.flow.customizing, editorPage: this.flow.editorPage, yaw: this.flow.yaw, tilt: this.flow.tilt, zoom: this.flow.zoom, storageWrites: this.mode === 'preview' ? 0 : null,
      walk: { phase: this.walkView.sequence.phase, fade: +this.walkView.fade.toFixed(3), vignette: +this.walkView.vignetteStrength.toFixed(3),
        yaw: +this.walkView.yaw.toFixed(4), aiming: this.walkView.aiming, aimValid: this.walkView.aimValid, comfort: this.walkView.getComfort(),
        reason: this.walkView.reason, notice: this.walkNotice, buildMilliseconds: this.walkBuild?.milliseconds ?? null,
        triangles: this.walkBuild?.triangles ?? null, ...this.walkView.debug },
      mode: this.mode, overlay: this.overlay, toolDrawer: this.villageSection, editingPart: this.flow.customizing ? this.editingPart() : null, personId: this.personId, infoOpen: this.infoOpen, enabledActions: [...this.enabled].filter(([,enabled])=>enabled).map(([name])=>name), sessionSaved: this.visitSnapshot.session !== null, sessionBusy: this.visitSnapshot.busy,
      householdActivity: { phase: this.disposed ? 'disposed' : this.householdLoading ? 'loading' : this.householdFailed ? 'unavailable' : this.householdSnapshot?.phase
        ?? (!this.householdConfigured() ? 'disabled' : !this.visitSnapshot.session ? 'entry-required' : 'idle'),
        deferredSteps: this.householdSnapshot?.deferredSteps ?? 0, completedTasks: this.householdSnapshot?.completedTasks ?? 0, totalTasks: this.householdSnapshot?.totalTasks ?? 0,
        residentCount: this.activityPanel()?.residents.length ?? 0, selectedResidentIndex: this.householdResidentIndex, selectedResidentId: this.householdResidentId, detailIndex: this.householdDetailIndex },
      touchTrayVisible: this.touch?.visible === true, touchTrayPokeEnabled: this.touchPoke, followupOpen: this.followupOpen,
      touchTrayPose: this.touch ? { position: { x: this.touch.position.x, y: this.touch.position.y, z: this.touch.position.z },
        pitchRadians: this.touch.rotation.x, scale: this.touch.scale.x, widthMetres: EALDHOLT_TOUCH.width / 100 * this.touch.scale.x,
        heightMetres: EALDHOLT_TOUCH.height / 100 * this.touch.scale.x } : null,
      readingPanelPose: { position: { x: this.panel.position.x, y: this.panel.position.y, z: this.panel.position.z },
        pitchRadians: this.panel.rotation.x, scale: this.panel.scale.x,
        visibleBottomUnits: EALDHOLT_TOUCH.readingBottom },
      sessionError: this.visitSnapshot.error, recordedChoices: this.visitSnapshot.session?.choices.length ?? 0,
      inspectionView: this.flow.inspectionView, focusMetres: { ...this.focus }, targetFocusMetres: { ...this.focusTarget },
      presentationTiltRadians: EALDHOLT_PRESENTATION_TILT, miniatureTiltRadians: EALDHOLT_PRESENTATION_TILT + this.tilt,
      miniatureElevationMetres: this.pivot.position.y,
      actualYawRadians: this.yaw, actualTiltDeltaRadians: this.tilt, actualZoom: this.zoom,
      gardenPlanting:this.gardenPlanting?.stats??null,gardenLife:this.gardenLife?.stats??null,buildingDamage:this.buildingDamageVisuals?.stats??null, buildingDamageError:this.buildingDamageError,buildingEmergencySites:this.buildingEmergencySites?.diagnostics??null,buildingDisasterEffects:this.buildingDisasterEffects?.diagnostics??null,emergencyActions:this.emergencyActionVisuals?.diagnostics??null,disasterProjection:this.recovery?.snapshot()??null, nightLights:this.nightLights?.stats??null, openWater:this.openWater?.diagnostics??null,proceduralFire:this.fire?.runtime.diagnostics??null,hearthEffectReady: this.fire !== null && !this.disposed, hearthTriangles: this.fire?.triangleCount ?? 0, hearthDynamicLights: 0,
      waterLookMaterialCount: this.waterLook?.materialCount ?? 0,
      pondProbeStatus: this.pondProbeStatus, pondProbeError: this.pondProbeError,
      pondProbeMaterialCount: this.pondProbe?.materialCount ?? 0, pondProbeTexture: this.pondProbeTexture,
      riverTriangles: (this.riverValley?.triangles ?? 0) + (this.bankLandform?.trianglesAdded ?? 0) + (this.outerContinuation?.triangles ?? 0) + (this.farBridge?.triangles ?? 0),
      riverDrawCalls: (this.riverValley?.drawCalls ?? 0) + (this.outerContinuation?.drawCalls ?? 0) + (this.farBridge?.drawCalls ?? 0), riverBufferBytes: (this.riverValley?.bufferBytes ?? 0) + (this.outerContinuation?.bufferBytes ?? 0) + (this.farBridge?.bufferBytes ?? 0),
      outerContinuation: this.outerContinuation ? { triangles: this.outerContinuation.triangles, drawCalls: this.outerContinuation.drawCalls,
        bufferBytes: this.outerContinuation.bufferBytes, landContourRows: this.outerContinuation.landContourRows, landform: this.outerContinuation.landform, southWidth: this.outerContinuation.southWidth, westWidth: this.outerContinuation.westWidth } : null,
      bankLandform: this.bankLandform ? { trianglesAdded: this.bankLandform.trianglesAdded, bufferBytes: this.bankLandform.bufferBytes,
        bufferBytesAdded: this.bankLandform.bufferBytesAdded, movedVertices: this.bankLandform.movedVertices,
        maximumRaise: this.bankLandform.maximumRaise, protectedFootprints: this.bankLandform.protectedFootprints.length } : null,
      coastalContinuity: this.coastalContinuity ? { verticesChanged: this.coastalContinuity.verticesChanged,
        maximumRaise: this.coastalContinuity.maximumRaise, outerBoundaryVerticesChanged: this.coastalContinuity.outerBoundaryVerticesChanged,
        cpuPatchBytes: this.coastalContinuity.cpuPatchBytes, trianglesAdded: 0, drawCallsAdded: 0 } : null,
      woodlandAcceptedRegions: this.woodland?.object.userData.crownfallRiverWoodland?.acceptedRegionCounts ?? null,
      woodlandComposition: this.woodland?.object.userData.crownfallRiverWoodland?.composition ?? null,
      woodlandSpatialVisibility: this.woodlandVisibility?.stats ?? null,
      treeHlod: this.treeHlod?.stats ?? null, sourceVegetationHlod: this.sourceVegetationHlod.map(tree => tree.stats), sourceVegetationErrors: this.sourceVegetationErrors, grassGroundField: this.farGrassLook?.stats ?? null, worldPreparation: this.vegetationQueue?.stats ?? null, terrainStreaming: this.terrainStream?.stats ?? null, terrainStreamingError: this.terrainStreamError, voxelGI: this.voxelGI?.stats ?? null,
      woodlandTriangles: this.woodland?.triangles ?? 0, woodlandDrawCalls: this.woodland?.drawCalls ?? 0, woodlandInstances: this.woodland?.instanceCount ?? 0, neutralFillMaterials: this.neutralFill?.materialCount ?? 0,
      neutralFillBoundEnvironmentMaterials: this.neutralFill?.boundEnvironmentMaterialCount ?? 0,
      neutralFillLocalEnvironmentIntensity: this.neutralFill?.boundEnvironmentIntensity ?? null,
      riverMarginTriangles: this.riverMargin?.triangles ?? 0, riverMarginDrawCalls: this.riverMargin?.drawCalls ?? 0,
      riverMarginGrassInstances: this.riverMargin?.grassInstanceCount ?? 0, riverMarginStoneInstances: this.riverMargin?.stoneInstanceCount ?? 0,
      riverMarginStoneFormsPerGroup: this.riverMargin?.stoneFormsPerGroup ?? 0, riverMarginOwnedGeometryBytes: this.riverMargin?.ownedGeometryBytes ?? 0,
      woodlandUnderstory: this.woodlandUnderstory ? { instances: this.woodlandUnderstory.instanceCount,
        triangles: this.woodlandUnderstory.triangles, drawCalls: this.woodlandUnderstory.drawCalls,
        sourceFamily: this.woodlandUnderstory.sourceGrassFamily, sourceRoots: this.woodlandUnderstory.sourceRootCount,
        ownedInstanceBytes: this.woodlandUnderstory.ownedInstanceBytes } : null,
      foliageDensity: this.foliageDensity?.diagnostics ?? null,
      foliageCoverageMips: {
        requested: this.coverageMipsRequested, status: this.coverageMipsStatus, error: this.coverageMipsError,
        target: 'Forest05 leaf material 33 only', appearanceDiagnostic: this.coverageMipsDiagnostic,
        materialCount: this.coverageMips?.materialCount ?? 0, textureCount: this.coverageMips?.textureCount ?? 0,
        sourceMapCount: this.coverageMips?.sourceMapCount ?? 0, mipLevelCount: this.coverageMips?.mipLevelCount ?? 0,
        extraTextureBytes: this.coverageMips?.extraTextureBytes ?? 0, buildMilliseconds: this.coverageMips?.buildMilliseconds ?? 0,
        maps: this.coverageMips?.maps ?? [], skipReasons: this.coverageMips?.diagnostics ?? [],
      },
      pondShore: {
        requested: this.pondShoreRequested, appearanceDiagnostic: this.pondShoreRequested,
        status: this.pondShoreStatus, error: this.pondShoreError, recoveredDepth: false,
        materialCount: this.pondShore?.materialCount ?? 0, pondMaterials: this.pondShore?.pondMaterials ?? 0,
        terrainMaterials: this.pondShore?.terrainMaterials ?? 0, groundcoverMaterials: this.pondShore?.groundcoverMaterials ?? 0,
        textureCount: this.pondShore?.textureCount ?? 0, textureBytes: this.pondShore?.textureBytes ?? 0,
        qualification: this.pondShore?.outline ?? null, field: this.pondShore?.field ?? null,
        skipReasons: this.pondShore?.diagnostics ?? [], frameValid: this.pondShore?.frameValid ?? null,
      },
      architectureSuffixVisibility: this.architectureSuffix?.stats ?? null,
      environmentTime: this.fireElapsed, cloudDrawCalls: this.atmosphere?.drawCalls ?? 0,
      farSurround: this.farBridge ? { ...(this.atmosphere?.farProjection ?? {
        enabled: false, withheld: true, mode: 'local-bridge-only', reason: 'unqualified-local-water-and-land-interface',
      }),
        localBridge: this.farBridge ? { triangles: this.farBridge.triangles, drawCalls: this.farBridge.drawCalls,
          bufferBytes: this.farBridge.bufferBytes, bounds: this.farBridge.bounds, localBounds: this.farBridge.localBounds,
          extraTextureBytes: 0, completeSolidBoundsRequired: true } : null } : null,
      skyAnchorRelative: this.atmosphere?.object.parent === this.anchorOwner.object,
      skyVisible: this.status.active && !this.disposed && this.atmosphere?.object.visible === true,
      cloudTriangles: this.atmosphere?.triangles ?? 0, cloudTextureBytesEstimate: this.atmosphere?.textureBytesWithMipsEstimate ?? 0,
      groundAoMaterialCount: this.groundLook?.materialCount ?? 0,
      groundAlbedoMaterialCount: this.groundAlbedo?.materialCount ?? 0, groundAlbedoTextureCount: this.groundAlbedo?.textureCount ?? 0,
      groundAlbedoExtraTextureBytesEstimate: this.groundAlbedo?.extraTextureBytesWithMipsEstimate ?? 0,
      valleyGrass: { status: this.disposed ? 'disposed' : this.valleyGround?.grass ? 'ready' : 'fallback', mode: this.valleyGround?.mode ?? 'fallback', layers: this.valleyGround?.layers ?? null, reasons: this.valleyGround?.reasons ?? [], artVersion: this.riverValley?.artVersion ?? null, sourceAssetId: this.valleyGround?.grass?.sourceAssetId ?? null, tileMetres: this.valleyGround?.grass?.tileMetres ?? null, textureCount: this.valleyGround?.textureCount ?? 0,
        extraTextureBytesWithMipsEstimate: this.valleyGround?.extraTextureBytesWithMipsEstimate ?? 0 },
      exportRepairOwnedMaterialCount: this.exportRepairs?.ownedReplacementCount ?? 0,
      sheenRoughnessFloorCount: this.exportRepairs?.sheenRoughnessFloorCount ?? 0,
      modelRadiusMetres: this.modelRadius, modelDepthMetres: this.modelDepth,
      completeMiniatureSolidBoundsMetres: this.modelBounds.isEmpty() ? null : {
        min: { x: this.modelBounds.min.x, y: this.modelBounds.min.y, z: this.modelBounds.min.z },
        max: { x: this.modelBounds.max.x, y: this.modelBounds.max.y, z: this.modelBounds.max.z },
      },
      modelConservativeReferenceDepthMetres: this.modelReferenceDepth, modelForwardSupportMetres: this.modelForwardSupport,
      minimumViewerClearanceMetres: this.modelDepth - this.modelForwardSupport, clearanceMethod: 'complete-aabb-current-pose',
      requiredViewerClearanceMetres: EALDHOLT_VIEWER_CLEARANCE };
  }
  dispose(): void {
    if (this.disposed) return; this.disposed = true; ++this.requested;
    this.walkView.dispose(); this.walkBuild?.dispose(); this.walkBuild = null; reportLessonCapability('ealdholt-walk', false);
    this.gardenSound?.dispose();this.gardenSound=null;this.gardenAudioOutput=null;
    this.stopPopulation(); this.populationStatus = 'disposed';
    this.stopHouseholdActivity();
    this.visit.dispose(); this.followupOpen = false;
    this.modelAbort?.abort(); this.modelAbort = null;
    if (isCurrentEntityOwner(this.panelOwner)) this.setInteractive(false);
    this.syncTouchInteraction();
    for (const cleanup of this.cleanup) cleanup(); this.cleanup.length = 0;
    try { this.modelSetup.dispose(); }
    finally {
      this.resident = null; this.residentStatus = 'disposed';
      this.daylight = null;
      this.valleyGround = null;
      this.outerContinuation = null;
      this.farBridge = null;
      this.modelOwner = null; this.fire = null; this.nightLights=null; this.buildingDamageVisuals=null; this.buildingDamageError=''; this.gardenPlanting=null;this.gardenLife=null; this.atmosphere = null; this.riverValley = null; this.woodland = null; this.woodlandVisibility = null; this.treeHlod = null;this.regionalWoodland=null;this.regionalForest=null;this.regionalLandmarks=null;this.worldEnvironment=null;this.worldRain=null; this.sourceVegetationHlod = []; this.sourceVegetationErrors = []; this.farGrassLook = null; this.vegetationQueue = null; this.terrainStream = null; this.architectureSuffix = null; this.terrainStreamError = ""; this.voxelGI = null; this.woodlandCameras.length = 0; this.bankLandform = null; this.coastalContinuity = null; this.riverMargin = null; this.woodlandUnderstory = null; this.foliageDensity = null; this.neutralFill = null; this.waterLook = null; this.openWater = null; this.groundLook = null; this.groundAlbedo = null; this.exportRepairs = null;
      this.pondProbe = null; this.pondProbeTexture = null;
      this.coverageMips = null; this.coverageMipsStatus = 'disposed';
      this.pondShore = null; this.pondShoreStatus = 'disposed';
      this.pondProbeStatus = 'disposed';
      disposeOwnedEntity(this.pivotOwner);
      if (isCurrentEntityOwner(this.panelOwner)) this.panelOwner.entity.dispose();
      if (this.touchOwner) disposeOwnedEntity(this.touchOwner);
      disposeOwnedEntity(this.anchorOwner); this.heraldry.dispose(); this.presetHeraldry.forEach(texture=>texture.dispose()); this.elements.clear();
    }
  }
}
