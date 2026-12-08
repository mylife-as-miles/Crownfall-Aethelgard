import { STORY_PROGRESS_COPY, readStoryProgress, saveStoryProgress, storyChapters, hasWatchedPrologue } from '../../shared/menu/story-progress';
import { openEmbeddedOriginalPlay, type EmbeddedOriginalPlay } from './play/embedded-original-play.js';
import { QUEST_ONLINE, QUEST_ONLINE_CARD, questOnlineEntry } from './play/online-availability.js'; // [vr-online]
import { QuestInkReveal } from './ink-reveal';
import {
  AnimationMixer, AssetManager, Box3, createSystem, Entity, LinearFilter, LoopRepeat, Mesh, MeshBasicMaterial,
  Object3D, PlaneGeometry, PokeInteractable, Quaternion, RayInteractable, SRGBColorSpace, Texture, UIKit, UIKitMLAsset, Vector3, VideoTexture, VisibilityState,
} from '@iwsdk/core';
import { CHRONICLE_EXHIBITS, CHRONICLE_LABELS, getChronicleRecord } from '../../shared/chronicles/content';
import { getOpenEntry } from '../../shared/chronicles/scene-state';
import { CHRONICLES_CONTENT_POLICY, getCanonMarker } from '../../shared/chronicles/status';
import { ARENAS, CHAPTERS, HOME_CONTENT, NAV_TABS, PLAY_CARDS, SETTINGS_CATEGORIES, SHOWCASE_CATEGORIES, getModalContent } from '../../shared/menu/content';
import { MENU_THEME } from '../../shared/menu/theme';
import { questMenuArt } from '../../shared/menu/derived-assets';
import type { HomeTileAction, SettingsCategory } from '../../shared/menu/types';
import { CrownfallQuestState } from './quest-components.js';
import {
  adjustQuestPreference, createQuestState, getQuestSettingsRows, normalizeQuestPreferences,
  QUEST_PANEL_HEIGHT_OFFSETS, QUEST_PREFERENCES_KEY, QUEST_VISIT_ARENAS, QUEST_VISIT_STEPS, reduceQuestState, questShowcaseFailureExit, questShowcaseRoute,
} from './quest-state.js';
import type { QuestEvent, QuestNavigationScreen, QuestPreferences, QuestState } from './quest-state.js';
import { QUEST_CHRONICLE_CONTROLS, QUEST_CHRONICLE_IDS, QUEST_CHRONICLE_LAYOUT, questText, QUEST_UI_LAYOUT, QUEST_VIEW_IDS, QUEST_SETTING_ROWS, QUEST_SHOWCASE_ACTION_IDS } from './ui-contract.js';
import { CrownfallAtmosphere } from './atmosphere.js';
import { ORIGINAL_PLAY_BUNDLE_ID, originalDesktopScreenEntry, originalPlayEntry, originalPlaySetupEntry, type OriginalDesktopScreen } from '../../shared/play/original-play-link';
import { KNIGHT_LESSON_MEMORY_KEY, LESSON_MATCH, readLessonMemory, shouldOfferLesson, writeLessonMemory } from '../../shared/play/tutorial/support'; // [vr-tutorial]
import { KNIGHT_LESSON_MATCH } from '../../shared/play/tutorial/knights'; // [vr-tutorial] the Knight's Harrow
import { LESSON_UI } from '../../shared/play/tutorial/lines';
// [game-lessons] The lessons on the Quest app's own screens (the menu, the village): a caption plate, George, the gates.
import { QuestLessonRunner, QUEST_NATIVE_LESSONS } from './lessons/quest-lessons.js';
import { QuestLessonPlate } from './lessons/quest-lesson-plate.js';
import { emitLessonSignal, onLessonSignal, reportedLessonCapabilities } from '../../shared/lessons/signals';
import { LESSONS_VOICE } from '../../web/src/assets/audio/lessons';
import type { LessonArea, LessonCapability, LessonId } from '../../shared/lessons/registry';
import { createEmbeddedCommandChannel, type EmbeddedEncyclopediaCommand, type EmbeddedVrMenu, type VrMenuInput } from '../../shared/play/embedded-vr-menu';
import { createDesktopScreenPanel, type DesktopScreenPanel } from './play/desktop-screen-panel.js';
// Type-only: My Legacy is a separate chunk, imported the first time its route opens.
import type { LegacyHostActions, QuestLegacyExperience } from './legacy/legacy-experience.js';
import { ealdholtVisitMode } from './legacy/aethelgard/preview-contract.js';
import { ealdholtQuestReleaseVillage } from './assets.js';
type LegacySurface = Pick<QuestLegacyExperience, 'placeAnchor' | 'sync' | 'setComfort' | 'update' | 'dispose'> & {
  readonly musicNoticeSafe?: boolean;
  // [lessons] Only the full Ealdholt experience exposes a lesson surface.
  readonly ealdholtLessonReady?: boolean;
  setEaldholtLessonTarget?(target: string | null): void;
};
type LegacyModule = typeof import('./legacy/legacy-experience.js') | typeof import('./legacy/aethelgard/preview-experience.js');
import type { QuestShowcaseExperience } from './showcase/showcase-experience.js';
import { RetryableModuleImport } from './retryable-import.js';
import { CrownfallMenuAudio, type MenuAudioStatus } from '../../shared/menu/audio';
import { resolveCrownfallSoundtrack } from '../../shared/menu/soundtrack';
import { QuestMusicNoticeState, questMusicNoticeSafe } from './now-playing';
import { QuestNowPlayingPanel } from './now-playing-panel';
import { SETTINGS_STORAGE_COPY, SETTINGS_RESET_COPY } from '../../shared/menu/settings';
import { QUEST_RESET_KEYS, resetQuestPreferences } from './quest-state.js';
import { ARCHIVE_PREVIEW_FRAMING, ArchiveController, chroniclesSelection } from './chronicles/archive-controller.js';
import { createHandSelectionWindow } from './hand-selection-window.js';
import { translate, type Locale } from '../../shared/menu/localization';
import { questMenuLabels } from './menu-localization.js';
import { applyQuestLocaleFont, prepareQuestLocaleFont } from './locale-fonts.js';
import { CREDITS_FILM_QUEST, creditsEntry, creditsFilmIsOpen, creditsFilmPlayback } from '../../shared/menu/credits-film';
import { CreditsFilmPlayer } from '../../shared/menu/credits-film-player';
import { questCreditsFilmShown, questOpeningShown, recordEaldholtOpeningSeen, recordQuestOpeningSeen } from './quest-state.js';
import { EALDHOLT_LOADING_COPY } from '../../shared/legacy/aethelgard/copy';
import { QUEST_FILM_LAYOUT } from './ui-contract.js';
import { OPENING_FILMS, OPENING_FILM_COPY, ealdholtOpeningSeen, ealdholtOpeningShouldPlay, openingFilmIsOpen, openingFilmIsStory, openingFilmPlayback, openingSeen } from '../../shared/menu/opening-film';
import type { OpeningCut } from '../../shared/menu/opening-film';

/** Which film a screen plays: the end credits, or a story film (the opening's cuts, the prologue or the House Ealdholt opening). One film is open at a time. */
type QuestFilmKind = 'credits' | 'opening';
/** A film's world-space screen; created on opening, disposed on closing. */
interface QuestFilmScreen {
  readonly kind: QuestFilmKind;
  /** The story film's cut (full, short, prologue or ealdholt); null for the end credits. */
  readonly cut: OpeningCut | null;
  readonly video: HTMLVideoElement;
  readonly player: CreditsFilmPlayer;
  readonly texture: VideoTexture;
  readonly geometry: PlaneGeometry;
  readonly material: MeshBasicMaterial;
  readonly mesh: Mesh;
  readonly entity: Entity;
  readonly release: () => void;
  started: number;
  frameTime: number;
  reportTime: number;
  poster: Texture | null;
}
import { adoptXrSession, endXrSession, launchXrSession } from './xr-launch.js';
import { questLaunchOptions, QuestMixedRealityMenu } from './play/mixed-reality.js'; // [vr-mr]
import { mixedRealityCopy, readXrDisplayMode, resolveXrDisplayMode, saveXrDisplayMode, type XrDisplayMode } from '../../shared/play/xr-display-mode'; // [vr-mr]
import { writeChanged, type UiWriteCounter } from './ui-writes.js';
import { ENCYCLOPEDIA_LOCKED, ENCYCLOPEDIA_SHELVES, encyclopediaAccess, getEncyclopedia, loadEncyclopediaArticle, loadEncyclopediaCorpus, unlockEncyclopedia, type EncyclopediaCatalogue } from '../../shared/chronicles/encyclopedia/catalogue';
import { ENCYCLOPEDIA_FINISHED, createLibrarySession, markRead, progressOf, setProgress as setEncyclopediaProgress, toggleBookmark as toggleEncyclopediaBookmark, type EncyclopediaLibrary } from '../../shared/chronicles/encyclopedia/library';
import { createSearchIndex, type EncyclopediaSearchIndex } from '../../shared/chronicles/encyclopedia/search';
import { articleText, asciiFold, paginateArticle, type ReadingPage } from '../../shared/chronicles/encyclopedia/text';
import { ENCYCLOPEDIA_COPY } from '../../shared/chronicles/encyclopedia/interface';
import type { EncyclopediaPage } from '../../shared/chronicles/encyclopedia/navigation';
import { defaultMode, encyclopediaView, listPageFor, shelfOf, typeKey, type EncyclopediaAction, type EncyclopediaContext } from './chronicles/encyclopedia-view.js';
import { QUEST_ENCYCLOPEDIA_ENTRANCE, QUEST_ENCYCLOPEDIA_IDS, QUEST_ENCYCLOPEDIA_KEYS, QUEST_ENCYCLOPEDIA_LAYOUT, QUEST_ENCYCLOPEDIA_MODES, type QuestEncyclopediaMode } from './ui-contract.js';
import { createEncyclopediaEntranceView, encyclopediaEntranceView, encyclopediaExitView, questEntranceStyle, type EncyclopediaEntranceView } from './chronicles/encyclopedia-entrance.js';
import type { EntranceStyle } from '../../shared/chronicles/encyclopedia/entrance';
import { createLibrarySoundRunner } from '../../shared/chronicles/encyclopedia/entrance-sound';
import { libraryCueAction, type LibraryBookAction } from '../../shared/chronicles/encyclopedia/entrance-cues';
// Type-only: the immersive library is a separate chunk, imported the first time Chronicles opens.
import type { ImmersiveLibrary, LibraryCue } from './chronicles/library-entrance/immersive-library.js';
import type { EncyclopediaShelf } from '../../shared/chronicles/encyclopedia/types';
import { watchProjectedReader, type ProjectedReaderState } from './chronicles/library-entrance/projected-reader.js';
import { immersiveLibraryActive, libraryBackdrop, libraryPanelShown, libraryReaderShown, librarySoundOnDesktop, listPress, showOnShelfTarget } from './chronicles/library-wiring.js';
import { libraryRequestArticle } from '../../shared/chronicles/encyclopedia/embedded-commands';
import { VIEW_AT_REST, VIEW_FADE_IN, VIEW_FADE_OUT, VIEW_TRANSITION_STEPS, viewTransitionStep } from './view-transition.js';

// Shared, frozen property sets: a redraw that writes them allocates nothing and sends UIKit nothing when unchanged.
const SHOWN = Object.freeze({ display: 'flex' });
const HIDDEN = Object.freeze({ display: 'none' });
const VIEW_ENTERING = Object.freeze({ ...VIEW_FADE_IN[0], pointerEvents: 'auto' });
const VIEW_LEAVING = Object.freeze({ ...VIEW_FADE_OUT[0], pointerEvents: 'none' });
const VIEW_ACTIVE = Object.freeze({ ...VIEW_AT_REST, pointerEvents: 'auto' });
const VIEW_INACTIVE = Object.freeze({ ...VIEW_AT_REST, pointerEvents: 'none' });

const SELECTION_GROUPS = {
  home: HOME_CONTENT.map(item => `Home_${item.action}`),
  play: PLAY_CARDS.map(item => `Play_${item.id}`),
  showcase: SHOWCASE_CATEGORIES.map(item => `Showcase_${item.id}`),
  chapters: CHAPTERS.map(item => `Chapter_${item.id}`),
  settings: SETTINGS_CATEGORIES.map(category => `Settings_${category}`),
} as const;

const VISIT_KEY = 'crownfall.quest.visit-complete';
// Browser preview framing for Chronicles: wider, tilted down to the monument and turned toward the control surface.
const PREVIEW_FRAMING = ARCHIVE_PREVIEW_FRAMING;
const PREVIEW_AXIS = new Vector3(1, 0, 0);
const PROJECTED_CONTROLLER_KEYS: Readonly<Record<string, string>> = { l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown', p: 'KeyQ', n: 'KeyE', b: 'Escape' };
const PREVIEW_UP = new Vector3(0, 1, 0);
/** This page's own base, kept: the embedded desktop match (play/embedded-original-play.ts) sets a <base> while it is open. */
const APP_BASE = document.baseURI;
const publicUrl = (path: string) => new URL(`${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`, APP_BASE).href;
declare const __CROWNFALL_RELEASE_VILLAGE__: unknown;
// A production build made without the release village can never take the village route, so this constant lets the
// bundler drop the village chunk from such builds (Q-10, T-07). Development and village builds keep it.
const VILLAGE_ROUTE_BUILT = import.meta.env.DEV
  || (typeof __CROWNFALL_RELEASE_VILLAGE__ !== 'undefined' && __CROWNFALL_RELEASE_VILLAGE__ !== null);
const currentEaldholtVisitMode = () => ealdholtVisitMode(import.meta.env.DEV, window.location.search,
  Boolean(import.meta.env.VITE_ELDERBLOOM_PREVIEW_URL), ealdholtQuestReleaseVillage !== null);
const ascii = (text: string) => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/·/g, '/');
function readPreferences(): { preferences: QuestPreferences; saved: boolean } {
  try { return { preferences: normalizeQuestPreferences(JSON.parse(localStorage.getItem(QUEST_PREFERENCES_KEY) || '{}')), saved: true }; }
  catch { return { preferences: normalizeQuestPreferences(null), saved: false }; }
}
function visitCompleted(): boolean { try { return localStorage.getItem(VISIT_KEY) === 'true'; } catch { return false; } }
/** localStorage, or null where the browser refuses it (the opening then counts every start as the first). */
function menuStorage(): Storage | null { try { return window.localStorage; } catch { return null; } }

/** The cinema a film plays in: how far back and how much larger the panel goes, where the picture's centre sits
 * against the eyes, and how dark the room becomes. 2.4 x the panel's scale makes the 896-unit film about 3.2 m wide. */
/** How far the sorcerer stands behind the menu panel, metres. */
const SORCERER_BEHIND_PANEL = 1.25;
const CINEMA = { distance: 3, scale: 2.4, eyeOffset: { seated: -.04, standing: -.08 }, dim: .94 } as const;

export class CrownfallMenuSystem extends createSystem({ state: { required: [CrownfallQuestState] } }) {
  private panel!: UIKitMLAsset;
  private stateEntity!: Entity;
  private anchor!: Object3D;
  private menuObject!: Object3D;
  private heroAnchor!: Object3D;
  private atmosphere!: CrownfallAtmosphere;
  private atmosphereObject!: Object3D;
  private legacy: LegacySurface | null = null;
  private legacyActions!: LegacyHostActions;
  /** My Legacy is loaded on first entry: idle until then, loading while its chunk and panels arrive. */
  private legacyLoad: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
  private readonly legacyModule = new RetryableModuleImport(
    (): Promise<LegacyModule> => VILLAGE_ROUTE_BUILT && currentEaldholtVisitMode()
      ? import('./legacy/aethelgard/preview-experience.js')
      : import('./legacy/legacy-experience.js'),
    (url): Promise<LegacyModule> => import(/* @vite-ignore */ url),
    () => window.location.href,
  );
  private showcase: QuestShowcaseExperience | null = null;
  private showcaseLoad: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
  private showcaseStatus = '';
  private readonly showcaseModule = new RetryableModuleImport(
    () => import('./showcase/showcase-experience.js'),
    (url): Promise<typeof import('./showcase/showcase-experience.js')> => import(/* @vite-ignore */ url),
    () => window.location.href,
  );
  private legacyStatus = '';
  private heroStatus = '';
  /** A film covers the menu (it is drawn in front, the room at 20%): the sorcerer and atmosphere stand down (Q-06). */
  private filmCovering = false;
  /** A dialog is over the menu: the backdrop holds still behind it (Q-06). */
  private dialogOver = false;
  private sessionStatus = '';
  /** True while a film plays on the cinema screen (applyComfort). */
  private cinema = false;
  /** False while My Legacy replaces the menu views, sorcerer and atmosphere. */
  private menuShown = true;
  private chronicles!: ArchiveController;
  // The encyclopedia reader: the list shown on the left, its screenful, the reader's library,
  // the open article's pages, and the search indexes (titles at once, full texts on first search).
  private encMode: QuestEncyclopediaMode = 'index';
  private encListPage = 0;
  private encPageKey = '';
  private readonly encLibrarySession = createLibrarySession(() => typeof localStorage === 'undefined' ? null : localStorage);
  private encLibrary: EncyclopediaLibrary = this.encLibrarySession.refresh();
  private encProgressKey = '';
  private encPages: { id: string; pages: readonly ReadingPage[] } | null = null;
  private encFailed: string | null = null;
  private encLoading: string | null = null;
  /** Search indexes for the catalogue they were built from (it grows when the Year 12 articles unlock). */
  private encQuick: { catalogue: EncyclopediaCatalogue; index: EncyclopediaSearchIndex } | null = null;
  private encFull: { catalogue: EncyclopediaCatalogue; index: EncyclopediaSearchIndex } | null = null;
  private encUnlocking = false;
  private encFullLoading = false;
  private encSlots: (EncyclopediaAction | null)[] = [];
  /** [chronicles] "Show on the shelf" on the native panel: offered in the title row, armed, and the book found on its list. */
  private encShelfOffered = false;
  private encShelfPick = false;
  private encSought: string | null = null;
  private encPrev: EncyclopediaAction | null = null;
  private encNext: EncyclopediaAction | null = null;
  // The library's doors (encyclopedia-entrance.ts): the sequence playing, on the performance clock, and whether
  // the reader has been entered this session. Their frame and property objects are reused, so a frame allocates
  // nothing, and the change-only writer sends UIKit only what moved.
  private encEntrance: { kind: 'enter' | 'exit'; style: EntranceStyle; start: number } | null = null;
  private encEnteredBefore = false;
  /** An exit's closed doors stay over the outgoing reader until its fade is over, then are hidden. */
  private encDoorsLinger = false;
  /** The library's ambience is asked for (the native reader is open and the visit not paused). */
  private encAmbience = false;
  private readonly encBookAt = new Vector3();
  /** The library's sound (shared entrance-sound.ts): the doors from the shared cue sheet (entrance-cues.ts), the
   * hall's ambience while the reader is open, and the books. It plays into the menu's effects bus, so the visitor's
   * Master and Effects volume, the Sound Effects switch and every suspension (pause, hidden, a film, the projected
   * desktop) apply. It starts nothing while the page is hidden or the visit paused, and never resumes audio itself.
   * No footsteps here: the Quest visitor stands still. */
  private readonly encSound = createLibrarySoundRunner({
    output: () => this.audio.effectsOutput(), base: new URL(import.meta.env.BASE_URL, APP_BASE), quiet: () => document.hidden || this.state.paused,
  });
  /**
   * [chronicles] The immersive library (chronicles/library-entrance/): the doors and the reading room drawn around the
   * visitor, loaded and built when Chronicles first opens (null until built, or if it could not be). In the browser
   * preview it stands in for the native panel's doors; in XR, for the projected reader's. The projected reader's state
   * as its markup last showed it, the watcher that reads it, and the shelf whose list the room's List control opened.
   */
  private library: ImmersiveLibrary | null = null;
  private libraryLoad: Promise<void> | null = null;
  private libraryCatalogue: EncyclopediaCatalogue | null = null;
  private projectedReader: ProjectedReaderState = { reading: false, shelf: null, page: null };
  private stopReaderWatch: (() => void) | null = null;
  private libraryList: EncyclopediaShelf | null = null;
  /** The room shows a book a reader asked for ("Show on the shelf"): the reader stands aside until it is asked for again. */
  private libraryShowing = false;
  /** The library replaces the sorcerer and the atmosphere; the menu's scene dim with the library's dark joined to it. */
  private libraryBackdropHidden = false;
  private libraryDim = 0;
  /** Quest to desktop: the projected reader's commands and the room's sounds (shared/play/embedded-vr-menu.ts). */
  private readonly desktopCommands = createEmbeddedCommandChannel();
  private readonly encEntranceFrame: EncyclopediaEntranceView = createEncyclopediaEntranceView();
  private readonly encEntranceWrites = {
    overlay: { opacity: 1 }, hall: { opacity: 1 },
    left: { transformScaleX: 1, transformTranslateX: 0 }, right: { transformScaleX: 1, transformTranslateX: 0 },
    lamps: Array.from({ length: QUEST_ENCYCLOPEDIA_ENTRANCE.lamps.count }, () => ({ opacity: 1 })),
  };
  private elements = new Map<string, UIKit.Text>();
  private state: QuestState = createQuestState(readStoryProgress(menuStorage()));
  private initialPreferences = readPreferences();
  private preferences = this.initialPreferences.preferences;
  private renderedLocale: Locale | null = null;
  private localeRequest = 0;
  private preferencesPersisted = this.initialPreferences.saved;
  private projectedInput: VrMenuInput = 'hands';
  private projectedKeys = '';
  private readonly projectedListeners = new Set<() => void>();
  private projectedSnapshot: ReturnType<EmbeddedVrMenu['snapshot']> = {
    preferences: this.preferences, saved: this.preferencesPersisted, input: 'hands', playing: false, paused: false, immersiveLibrary: false,
  };
  private readonly projectedSettings: EmbeddedVrMenu = {
    snapshot: () => this.projectedSnapshot,
    subscribe: listener => { this.projectedListeners.add(listener); return () => this.projectedListeners.delete(listener); },
    apply: patch => this.applyProjectedPreferences(normalizeQuestPreferences({ ...this.preferences, ...patch })),
    retrySave: () => { this.persistPreferences(); this.publishProjectedSettings(); },
    reset: category => this.applyProjectedPreferences(resetQuestPreferences(this.preferences, category)),
    navigate: screen => this.returnFromArena(screen),
    // [game-lessons] A lesson of this app's own screens asked for in the desktop Settings page: played on its screen.
    lesson: id => this.replayLesson(id as LessonId),
    command: action => {
      if (action === 'recenter') this.recenter();
      else if (action === 'pause') this.dispatch({ type: 'pause', reason: 'Take your time. Your place is kept.' });
      else void this.exit();
    },
    // [chronicles] The projected Chronicles screen registers what it answers to: the room's commands and sounds.
    connect: commands => this.desktopCommands.connect(commands),
    // [chronicles] The projected reader's "Show on the shelf": the room shows the book (checked against this app's
    // catalogue, so an unknown or gated article does nothing); false and the reader finds it in its own list.
    library: request => {
      const id = libraryRequestArticle(request, (article) => this.encCatalogue().visible(article));
      return !!id && this.libraryProjected() && this.showInRoom(id);
    },
  };

  private audio = new CrownfallMenuAudio({tracks:resolveCrownfallSoundtrack(new URL(import.meta.env.BASE_URL,APP_BASE))});
  private readonly musicNotice = new QuestMusicNoticeState();
  private nowPlayingPanel:QuestNowPlayingPanel|null=null;
  private nowPlayingLoading=false;
  private nowPlayingError='';
  private nowPlayingAttempt=-1;
  private nowPlayingVillage=false;
  private readonly musicNoticePolicy={screen:'home',paused:false,modal:false,hidden:false,loading:false,legacySafe:false};
  private mixer: AnimationMixer | null = null;
  private hero: Entity | null = null;
  private alive = true;
  /** [game-lessons] The lessons on this app's own screens, their caption plate and George's voice. */
  private lessons!: QuestLessonRunner;
  private lessonPlate: QuestLessonPlate | null = null;
  private lessonPlateKey = '';
  private readonly lessonVoice = new Audio();
  private lessonVoiceUntil = 0;
  private loadingHero = false;
  private modelFailed = false;
  private leftTracked = false;
  private rightTracked = false;
  private lastHandTime = 0;
  /** When the hands were last looked for: ten times a second is plenty for a 750 ms threshold (Q-08). */
  private handsPolledAt = -Infinity;
  private needRecenter = false;
  private settingsIndex = 0;
  private selected = { home: 'Home_legacy', play: 'Play_local-duel', showcase: 'Showcase_battles', chapters: 'Chapter_prologue', settings: 'Settings_general' };
  private sceneDim = 0;
  private sceneTint = 0x0a0805;
  private activeView: string | null = null;
  private outgoingView: string | null = null;
  private transitionTime = 0;
  private inkReveal: QuestInkReveal | null = null;
  /** Elements looked up by id that a panel may not have (art, icons, plates): null once known to be absent. */
  private optionalElements = new Map<string, UIKit.Text | null>();
  /** UIKit calls sent and unchanged writes dropped, and full redraws run (Q-16): read by the development probe. */
  private readonly uiWrites: UiWriteCounter = { calls: 0, skipped: 0 };
  private redraws = 0;
  /** Inside a press, render() only marks the menu for one redraw at the end of the press (Q-16). */
  private renderDepth = 0;
  private renderPending = false;
  /** A one-off notice on the status line (a locked chapter), cleared by the next change of state. */
  private noticeStatus = '';
  private originalPlayPending = false;
  /** [vr-tutorial] The First Lesson: offered by itself until taken or turned down on this device; asked for by its button. */
  private lessonOffered = shouldOfferLesson(readLessonMemory(menuStorage()));
  private lessonRequested: false | 'first' | 'knights' = false;
  /** The desktop match loaded into this page (embedded-original-play.ts), once Start match has asked for it. */
  private embeddedMatch: EmbeddedOriginalPlay | null = null;
  /** True once this menu's VR session has gone to the embedded match (until Back to Play brings it back). */
  private embeddedInVR = false;
  /** The desktop's Play route (kingdom reveal, match setup, loading screen) on a panel in place of the menu. */
  private desktopScreen: DesktopScreenPanel | null = null;
  /** The preferences the audio was last configured with: configure() runs only when they change. */
  private configuredPreferences: QuestPreferences | null = null;
  private activeTime = 0;
  private atmosphereTime = 0;
  private observationTime = 0;
  private canEnter = false;
  /** [vr-mr] The headset offers immersive-ar: Mixed Reality is offered beside Enter VR. */
  private canEnterMR = false;
  private mixedRealityMenu!: QuestMixedRealityMenu;
  private entering = false;
  private exiting = false;
  private headPosition = new Vector3();
  private headDirection = new Vector3();
  private headRotation = new Quaternion();
  private previewView = 0;
  private previewBase: { fov: number; quaternion: Quaternion } | null = null;
  private previewTilt = new Quaternion();
  private previewTurn = new Quaternion();
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  /** The one open film's screen: the end credits or the opening, never both. */
  private film: QuestFilmScreen | null = null;
  /** Whether this browser has recorded a finished startup opening; read once, then kept as it records. */
  private openingRecorded = openingSeen(menuStorage());
  /** True only inside a pinch or touch callback: the trusted input that may unmute the film. */
  private pressing = false;

  init(): void {
    this.panel = this.world.requireSceneObject<UIKitMLAsset>('menu-panel');
    const savedLocale = this.preferences.locale;
    if (savedLocale !== 'en') {
      this.preferences = { ...this.preferences, locale: 'en' };
      void this.changeLocale(savedLocale);
    }
    this.stateEntity = this.world.requireSceneEntity('menu-panel');
    this.anchor = this.world.requireSceneEntity('experience-anchor').object3D!;
    this.menuObject = this.stateEntity.object3D!;
    this.inkReveal = new QuestInkReveal(this.menuObject);
    this.cleanupFuncs.push(() => this.inkReveal?.dispose());
    this.initLessons(); // [game-lessons]
    this.heroAnchor = this.world.requireSceneEntity('sorcerer-anchor').object3D!;
    this.atmosphereObject = this.world.requireSceneObject<Object3D>('atmosphere-anchor');
    this.atmosphere = new CrownfallAtmosphere(this.atmosphereObject);
    this.mixedRealityMenu = new QuestMixedRealityMenu(this.atmosphereObject); // [vr-mr]
    if (import.meta.env.DEV) {
      const scope = globalThis as typeof globalThis & { __crownfallSettingsDiagnostics?: () => unknown };
      const observe = () => ({
        audio: this.audio.status,
        musicNotice:{current:this.musicNotice.current,loading:this.nowPlayingLoading,error:this.nowPlayingError,safe:this.musicNoticeAllowed()},
        showcase: this.showcase?.diagnostics || null,
        contrastOpacity: (this.atmosphereObject.getObjectByName('Desktop Scene Veil') as Object3D & { material: { opacity: number } }).material.opacity,
        mediumMotes: this.atmosphereObject.getObjectByName('Desktop Motes medium')?.visible,
        highMotes: this.atmosphereObject.getObjectByName('Desktop Motes high')?.visible,
        previewPixelRatio: this.world.renderer.getPixelRatio(),
        foveation: this.world.renderer.xr.getFoveation(),
        // [lessons] Lets the emulator check the current gate without exporting a village frame.
        lesson: { area: this.lessonArea(), id: this.lessons.lessonId, step: this.lessons.stepId,
          target: this.lessons.target, showing: this.lessonPlate?.shown?.visible ?? false },
        menuPosition: this.menuObject.position.toArray(), menuScale: this.menuObject.scale.toArray(),
        redraws: { full: this.redraws, uikitCalls: this.uiWrites.calls, unchangedSkipped: this.uiWrites.skipped },
      });
      scope.__crownfallSettingsDiagnostics = observe;
      this.cleanupFuncs.push(() => { if (scope.__crownfallSettingsDiagnostics === observe) delete scope.__crownfallSettingsDiagnostics; });
    }
    this.legacyActions = {
      home: () => this.dispatch(this.state.paused ? { type: 'pause-home' } : { type: 'back' }),
      play: () => {
        if (this.state.paused) this.dispatch({ type: 'pause-home' });
        this.dispatch({ type: 'nav', screen: 'play' });
      },
      pause: () => this.dispatch({ type: 'pause', reason: 'Take your time. Your place is kept.' }),
      resume: () => { if (!this.state.entered || this.leftTracked || this.rightTracked) this.dispatch({ type: 'resume' }); },
      exit: () => { void this.exit(); },
      recenter: () => this.recenter(),
    };
    // The archive is placed from the anchor, which recenter moves to the head pose.
    this.chronicles = new ArchiveController({
      world: this.world, anchor: this.anchor, panel: this.panel, panelObject: this.menuObject, stateEntity: this.stateEntity, view: this.world.camera,
      select: id => this.dispatch({ type: 'record', id }),
      ground: (x, y) => this.dispatch({ type: 'map', x, y }),
      loaded: result => this.dispatch({ type: 'loaded', result }),
    });
    const bind = (id: string, callback: () => void) => {
      const element = this.element(id);
      element.name = id;
      const activate = () => {
        // The unlock settles the audio status, which redraws what shows it (audioChanged); no second menu redraw.
        void this.audio.unlock().then(() => {
          if (!this.alive) return;
          if (!id.startsWith('Setting_')) this.audio.play(id === 'Btn_Back' ? 'back' : id === 'Btn_Cancel' ? 'cancel' : id === 'Btn_Confirm' ? 'confirm' : 'select');
        });
        this.selectControl(id);
        this.pressing = true; this.renderDepth++;
        // One redraw per press, at its end and still inside it, so a film it starts may play with sound (Q-16).
        // [chronicles] A press while the library's doors play skips them to the end. A press in the reader (its
        // doors included) does only that; one outside it (Back, Pause, Recenter, Exit VR) also does its own work.
        try { if (!this.skipEncEntrance() || !id.startsWith('Enc_')) callback(); } finally { this.renderDepth--; try { this.flushRender(); } finally { this.pressing = false; } }
      };
      element.addEventListener('click', activate);
      element.setProperties({ onHoverChange: (hover: boolean) => { if (hover) { this.selectControl(id); if (id === 'Home_legacy') emitLessonSignal('menu.home.legacy'); } } }); // [game-lessons]
      this.cleanupFuncs.push(() => { element.removeEventListener('click', activate); element.setProperties({ onHoverChange: undefined }); });
    };
    for (const tab of NAV_TABS) bind(`Nav_${tab.aria}`, () => this.dispatch({ type: 'nav', screen: tab.aria.toLowerCase() as 'home' | 'play' | 'showcase' | 'settings' }));
    // The My Legacy tile plays the House Ealdholt opening first on a first visit to the inherited village: this
    // pinch is the gesture its sound needs, as the Prologue entry's is. Every other tile, and later visits, open at once.
    for (const item of HOME_CONTENT) bind(`Home_${item.action}`, () => this.dispatch({
      type: 'home', panel: item.action as HomeTileAction, film: item.destination === 'legacy' && this.ealdholtOpeningDue(),
    }));
    for (const item of PLAY_CARDS) bind(`Play_${item.id}`, () => this.dispatch({ type: 'play', id: item.id, ...(item.id === 'online-duel' && QUEST_ONLINE.config ? { online: true } : {}) })); // [vr-online]
    // [vr-tutorial] The First Lesson opens the desktop match on its own board (shared/play/tutorial); Not now is remembered.
    bind('Play_Lesson', () => { writeLessonMemory(menuStorage(), 'started'); this.lessonOffered = false; this.lessonRequested = 'first'; this.dispatch({ type: 'play', id: 'classic' }); });
    // [vr-tutorial] The Knight's Harrow: the brutal Gambit, taught on the same desktop match, Solforiz against Korvenia.
    bind('Play_KnightLesson', () => { writeLessonMemory(menuStorage(), 'started', new Date(), KNIGHT_LESSON_MEMORY_KEY); this.lessonRequested = 'knights'; this.dispatch({ type: 'play', id: 'classic' }); });
    bind('Play_LessonLater', () => { writeLessonMemory(menuStorage(), 'dismissed'); this.lessonOffered = false; this.render(); });
    // The Prologue entry plays the prologue film in this pinch (the gesture its sound needs); others preview or report a lock.
    CHAPTERS.forEach((_, index) => bind(`Chapter_${CHAPTERS[index].id}`, () => {
      this.dispatch({ type: 'chapter', index });
      if (storyChapters(this.state.storyProgress)[index].locked) { this.noticeStatus = index === 1 ? STORY_PROGRESS_COPY.unlock : STORY_PROGRESS_COPY.locked; this.render(); }
    }));
    for (const item of SHOWCASE_CATEGORIES) bind(`Showcase_${item.id}`, () => this.dispatch({ type: 'showcase', view: item.id }));
    ARENAS.forEach((_, index) => bind(`Arena_${index}`, () => this.dispatch({ type: 'arena', index })));
    // Credits plays the end-credits film on this press, unless motion is reduced (then its Play row waits).
    for (const category of SETTINGS_CATEGORIES) bind(`Settings_${category}`, () => {
      this.settingsIndex = 0;
      this.dispatch({ type: 'category', category, film: !this.state.entered && category === 'credits' && creditsEntry({ reducedMotion: this.motionReduced() }) === 'film' });
    });
    for (let index = 0; index < QUEST_SETTING_ROWS; index++) {
      bind(`Setting_${index}`, () => this.adjustSetting(index));
      bind(`Setting_Decrease_${index}`, () => this.adjustSetting(index, -1));
      bind(`Setting_Increase_${index}`, () => this.adjustSetting(index, 1));
    }
    bind('Btn_ResetSettings', () => this.dispatch({ type: 'reset-settings' }));
    for (const exhibit of CHRONICLE_EXHIBITS) bind(QUEST_CHRONICLE_IDS.tab(exhibit.id), () => this.dispatch({ type: 'exhibit', exhibit: exhibit.id }));
    for (const record of QUEST_CHRONICLE_CONTROLS) bind(QUEST_CHRONICLE_IDS.control(record), () => this.dispatch({ type: 'record', id: record.id }));
    // The encyclopedia: its doorway in the archive, then every target of its reader.
    const enc = QUEST_ENCYCLOPEDIA_IDS;
    bind(enc.open, () => this.openEncyclopedia());
    bind(enc.close, () => this.dispatch({ type: 'encyclopedia', event: { type: 'close' } }));
    // The doors take every press over the reader while they show; the press rule above skips them.
    bind(QUEST_ENCYCLOPEDIA_ENTRANCE.ids.overlay, () => undefined);
    for (const mode of QUEST_ENCYCLOPEDIA_MODES) bind(enc.mode(mode), () => this.encAct({ kind: 'mode', mode }));
    for (let index = 0; index < QUEST_ENCYCLOPEDIA_LAYOUT.slots; index++) bind(enc.slot(index), () => this.encAct(this.encSlots[index] ?? null));
    bind(enc.listPrev, () => { this.encListPage = Math.max(0, this.encListPage - 1); this.render(); });
    bind(enc.listNext, () => { this.encListPage++; this.render(); });
    bind(enc.prevPage, () => this.encAct(this.encPrev));
    bind(enc.nextPage, () => this.encAct(this.encNext));
    // [chronicles] The native reader shows where the desktop screen is not used, so the game cannot play here:
    // in the headset this article is read on the desktop screen, whose Watch control plays it.
    // Off an article the same control is "Show on the shelf": it arms the next book row pressed.
    bind(enc.watch, () => {
      if (this.encShelfOffered) { this.encShelfPick = !this.encShelfPick; this.render(); return; }
      this.browserStatus(this.state.entered ? ENCYCLOPEDIA_COPY.watchUnavailable : ENCYCLOPEDIA_COPY.watchInHeadset);
    });
    bind(enc.bookmark, () => { const page = this.state.encyclopedia.page; if (page.kind === 'article') this.encAct({ kind: 'bookmark', id: page.id }); });
    for (const key of QUEST_ENCYCLOPEDIA_KEYS) bind(enc.key(key), () => this.encKey(key));
    const actions: Record<string, QuestEvent> = {
      Btn_Back: { type: 'back' }, Btn_Confirm: { type: 'confirm' }, Btn_Cancel: { type: 'cancel' },
      Btn_StartVisit: { type: 'start-visit' }, Btn_VisitReplay: { type: 'start-visit' }, Btn_SkipVisit: { type: 'skip-visit' },
      Btn_VisitNext: { type: 'visit-next' }, Btn_VisitBack: { type: 'visit-back' }, Btn_VisitFinish: { type: 'visit-finish' },
      Btn_Pause: { type: 'pause', reason: 'Take your time. Your place is kept.' }, Btn_PauseHome: { type: 'pause-home' },
    };
    for (const [id, event] of Object.entries(actions)) bind(id, () => this.dispatch(event));
    bind('Btn_Resume', () => { if (!this.state.entered || this.leftTracked || this.rightTracked) this.dispatch({ type: 'resume' }); });
    // The opening's prompt: this pinch is the gesture its sound needs, so Begin starts it in this call stack.
    bind('Btn_OpeningBegin', () => this.dispatch({ type: 'opening', event: { type: 'begin' } }));
    bind('Btn_OpeningSkip', () => this.dispatch({ type: 'opening', event: { type: 'skip' } }));
    bind('Btn_StorySkip', () => this.dispatch({ type: 'opening', event: { type: 'skip' } }));
    bind('Btn_Recenter', () => this.recenter());
    bind('Btn_EnterVR', () => { void this.enter(); });
    bind('Btn_Exit', () => { void this.exit(); });
    bind('Btn_RetryCreature', () => { void this.loadHero(); });
    const enterButton = document.getElementById('enter-vr');
    const enterFromBrowser = () => { void this.audio.unlock(); void this.enter('vr'); };
    enterButton?.addEventListener('click', enterFromBrowser);
    this.cleanupFuncs.push(() => enterButton?.removeEventListener('click', enterFromBrowser));
    // [vr-mr] Mixed Reality beside Enter VR (shown where the headset offers immersive-ar).
    const mixedButton = document.getElementById('enter-mr');
    const enterMixedFromBrowser = () => { void this.audio.unlock(); void this.enter('mr'); };
    mixedButton?.addEventListener('click', enterMixedFromBrowser);
    this.cleanupFuncs.push(() => mixedButton?.removeEventListener('click', enterMixedFromBrowser));
    const onDocumentVisibility = () => { if (document.hidden) this.dispatch({ type: 'pause', reason: 'Your visit was paused while you were away.' }); this.syncAudio(); };
    document.addEventListener('visibilitychange', onDocumentVisibility);
    this.cleanupFuncs.push(() => document.removeEventListener('visibilitychange', onDocumentVisibility));
    const onMotion = () => { this.applyComfort(); this.render(); };
    this.reducedMotion.addEventListener('change', onMotion);
    this.cleanupFuncs.push(() => this.reducedMotion.removeEventListener('change', onMotion));
    this.cleanupFuncs.push(this.world.visibilityState.subscribe(visibility => this.onVisibility(visibility)));
    const handSelection = createHandSelectionWindow(this.world.input.xr);
    this.cleanupFuncs.push(() => handSelection.dispose());
    this.cleanupFuncs.push(this.world.onXRFrame(frame => { handSelection.update(); this.onHandsFrame(frame); }));
    this.cleanupFuncs.push(this.audio.subscribe(status=>this.audioChanged(status)));
    this.cleanupFuncs.push(() => { this.stopReaderWatch?.(); this.stopReaderWatch = null; this.library?.dispose(); this.library = null; this.desktopCommands.reset(); });
    this.cleanupFuncs.push(() => { this.alive = false; this.desktopScreen?.dispose(); void this.embeddedMatch?.close(); this.closeFilm(); this.musicNotice.dispose(); this.nowPlayingPanel?.dispose(); this.nowPlayingPanel=null; this.encSound.dispose(); this.audio.dispose(); this.atmosphere.dispose(); this.chronicles.dispose(); this.showcase?.dispose(); this.showcase = null; this.legacy?.dispose(); this.legacy = null; this.mixer?.stopAllAction(); if (this.hero) this.hero.dispose(); });
    if (navigator.xr) void navigator.xr.isSessionSupported('immersive-vr').then(supported => { this.canEnter = supported; this.render(); }).catch(() => this.browserStatus('VR availability could not be checked. Try opening this page in your headset browser.'));
    if (navigator.xr) void navigator.xr.isSessionSupported('immersive-ar').then(supported => { this.canEnterMR = supported; this.render(); }).catch(() => undefined); // [vr-mr]
    // Explicit development-only accommodation for software headset emulation.
    // Production headset rendering keeps the native framebuffer scale.
    const emulatorScale = Number(import.meta.env.VITE_CROWNFALL_EMULATOR_SCALE || 1);
    if (import.meta.env.DEV && emulatorScale >= .2 && emulatorScale < 1) {
      this.world.renderer.xr.setFramebufferScaleFactor(emulatorScale);
    }
    this.applyComfort();
    this.audioChanged(this.audio.status);
    this.render();
    void this.loadHero();
    // Home is bound and drawn: the launch-to-interactive mark that verification reads.
    performance.mark('crownfall:menu-ready');
  }

  private element(id: string): UIKit.Text {
    let result = this.elements.get(id);
    if (!result) { result = this.panel.requireElementById<UIKit.Text>(id); result.name = id; this.elements.set(id, result); }
    return result;
  }
  /** An element a panel may lack; looked up once. */
  private optionalElement(id: string): UIKit.Text | null {
    let result = this.optionalElements.get(id);
    if (result === undefined) { result = this.panel.getElementById<UIKit.Text>(id) ?? null; this.optionalElements.set(id, result); }
    return result;
  }
  /** Writes only the properties that differ from what the element holds (Q-16). */
  private set(id: string, properties: Readonly<Record<string, unknown>>): void { writeChanged(this.element(id), properties, this.uiWrites); }
  private setOptional(id: string, properties: Readonly<Record<string, unknown>>): void {
    const element = this.optionalElement(id);
    if (element) writeChanged(element, properties, this.uiWrites);
  }
  private text(id: string, value: string): void { this.set(id, { text: questText(translate(value, this.preferences.locale)) }); }
  private display(id: string, visible: boolean): void { this.set(id, visible ? SHOWN : HIDDEN); }
  private finishTransition(): void {
    if (this.outgoingView) {
      this.display(this.outgoingView, false);
      this.set(this.outgoingView, VIEW_INACTIVE);
    }
    this.outgoingView = null;
    if (this.activeView) this.set(this.activeView, VIEW_ACTIVE);
  }
  private showView(view: string): void {
    const motion = this.preferences.motion && !this.reducedMotion.matches;
    if (this.activeView === view) { if (!motion) this.finishTransition(); return; }
    this.finishTransition();
    const previous = this.activeView;
    this.activeView = view;
    const ink = view === 'View_Chapters' || view === 'View_Chronicles' || view === 'View_Modal' && this.state.modal === 'chapter-preview';
    if (ink && motion) this.inkReveal?.start(); else this.inkReveal?.cancel();
    for (const id of QUEST_VIEW_IDS) this.display(id, id === view || motion && id === previous);
    if (previous && motion) {
      this.outgoingView = previous; this.transitionTime = 0;
      this.set(view, VIEW_ENTERING);
      this.set(previous, VIEW_LEAVING);
    } else this.set(view, VIEW_ACTIVE);
  }
  private selectControl(id: string): void {
    if (this.state.modal || this.state.paused) return;
    if (id.startsWith('Setting_') && this.state.settingsCategory) {
      const index = Number(id.split('_').pop());
      if (Number.isInteger(index) && this.settingsIndex !== index) {
        this.audio.play('navigate');
        this.settingsIndex = index; this.renderSettings(this.state.settingsCategory); this.writeState();
      }
      return;
    }
    for (const group of Object.keys(SELECTION_GROUPS) as (keyof typeof SELECTION_GROUPS)[]) {
      if (SELECTION_GROUPS[group].includes(id) && this.selected[group] !== id) {
        this.audio.play('navigate');
        this.selected[group] = id; this.styleSelections(); this.writeState(); return;
      }
    }
  }
  private styleSelections(): void {
    for (const group of Object.keys(SELECTION_GROUPS) as (keyof typeof SELECTION_GROUPS)[]) {
      for (const id of SELECTION_GROUPS[group]) {
        const selected = this.selected[group] === id;
        const settings = group === 'settings';
        const locked = group === 'chapters' && storyChapters(this.state.storyProgress).find(item => `Chapter_${item.id}` === id)?.locked;
        this.set(id, {
          borderWidth: selected ? 1.6 : .5,
          borderColor: selected ? settings ? '#c88917' : MENU_THEME.colors.accent : '#39352a',
        });
        this.setOptional(`${id}_Title`, { color: locked ? '#777268' : selected ? settings ? '#d99320' : MENU_THEME.colors.accent : settings ? '#a29c8e' : MENU_THEME.colors.inactiveHeading });
        if (!settings) this.setOptional(`${id}_Art`, { color: '#ffffff', opacity: group === 'chapters' ? locked ? .1166 : selected ? .7616 : .4896 : selected ? 1 : .82 });
        if (settings) {
          const category = id.slice('Settings_'.length);
          this.setOptional(`${id}_Icon`, { src: publicUrl(`assets/decorations/settings-${category}-${selected ? 'selected' : 'inactive'}.svg`) });
        }
      }
    }
  }
  private dispatch(event: QuestEvent): void {
    if (event.type === 'back' && !this.state.modal && !openingFilmIsOpen(this.state.opening) && this.showcase?.back()) { this.render(); return; }
    if (event.type === 'showcase' && this.showcaseLoad === 'failed') { this.showcaseLoad = 'idle'; this.showcaseStatus = ''; }
    if (event.type === 'confirm' && this.state.modal === 'reset-settings' && this.state.settingsCategory && !this.state.paused) {
      if (this.state.settingsCategory === 'general') { ++this.localeRequest; this.sessionStatus = ''; }
      this.preferences = resetQuestPreferences(this.preferences, this.state.settingsCategory);
      this.persistPreferences(); this.applyComfort();
      if (this.state.settingsCategory === 'video') this.recenter();
    }
    const next = reduceQuestState(this.state, event);
    if (next === this.state) return;
    const previous = this.state;
    this.noticeStatus = '';
    this.state = next;
    if (previous.storyProgress !== next.storyProgress) saveStoryProgress(next.storyProgress, menuStorage());
    // [game-lessons] Welcome's gates: the menu's tabs, as the player opens them.
    if (previous.screen !== next.screen && (next.screen === 'home' || next.screen === 'play' || next.screen === 'settings')) emitLessonSignal(`menu.${next.screen}`);
    if (previous.chapterIndex !== next.chapterIndex) this.selected.chapters = `Chapter_${CHAPTERS[next.chapterIndex].id}`;
    if (next.visitComplete) { try { localStorage.setItem(VISIT_KEY, 'true'); } catch { /* Memory-only visit remains usable. */ } }
    // A startup opening closed by any route (ended, skipped, failed, Home, Exit VR): later starts show the title sequence.
    if (recordQuestOpeningSeen(previous, next, menuStorage())) this.openingRecorded = true;
    // The House Ealdholt opening plays once: shown (ended or skipped), it is recorded under its own key.
    recordEaldholtOpeningSeen(previous, next, menuStorage());
    this.syncEncEntrance(previous, next);
    this.render();
  }
  /**
   * Whether choosing My Legacy plays the House Ealdholt opening first, on the first visit in every build, by the
   * decision desktop makes (not seen, motion not reduced, not automation unless ?opening=legacy).
   * My Legacy's own Quest flow follows the film unchanged, its existing introduction and banner steps included.
   */
  private ealdholtOpeningDue(): boolean {
    // In every build: the film is a finished cut in public/video, not the licensed village development builds load.
    return ealdholtOpeningShouldPlay({
      seen: ealdholtOpeningSeen(menuStorage()), reducedMotion: this.motionReduced(),
      automated: navigator.webdriver === true, search: window.location.search,
    });
  }

  /** Redraws the menu; inside a press it marks one redraw for the press's end instead (Q-16). */
  private render(): void {
    if (this.renderDepth > 0) { this.renderPending = true; return; }
    this.renderPending = false;
    this.redraw();
  }
  private flushRender(): void {
    if (this.renderDepth === 0 && this.renderPending) this.render();
  }
  /** [vr-tutorial] The First Lesson's row under the Play cards: its button, and the offer while it stands. */
  private renderLessonEntry(): void {
    const locale = this.preferences.locale;
    this.text('Play_Lesson_Label', this.lessonOffered ? 'Take the First Lesson' : 'First Lesson');
    this.display('Play_LessonOffer', this.lessonOffered); this.display('Play_LessonLater', this.lessonOffered);
    // The Knight's Harrow stands where the offer stands, once the offer has been answered.
    this.display('Play_KnightLesson', !this.lessonOffered);
    this.set('Play_KnightLesson_Label', { text: questText(translate(LESSON_UI.knightButton[0], locale)) });
    if (this.lessonOffered) this.set('Play_LessonOffer', { text: questText(`${translate('New to Crownfall?', locale)} ${translate('Learn by playing: a voiced lesson on the real board, about three minutes.', locale)}`) });
  }
  private redraw(): void {
    if (this.state.screen === 'play') this.renderLessonEntry(); // [vr-tutorial]
    this.redraws++;
    this.publishProjectedSettings();
    const s = this.state;
    if (this.renderedLocale !== this.preferences.locale) {
      if (this.preferences.locale === 'en') applyQuestLocaleFont(this.panel, 'en', {});
      for (const [id, label] of Object.entries(questMenuLabels(this.preferences.locale))) {
        this.setOptional(id, { text: questText(label) });
      }
      this.renderedLocale = this.preferences.locale;
    }
    // [vr-online] Where online play is offered, the Online Duel card says so instead of "Unavailable in this build".
    if (QUEST_ONLINE_CARD) { this.text('Play_online-duel_Subtitle', QUEST_ONLINE_CARD.subtitle); this.setOptional('Play_online-duel_Description', { text: questText(translate(QUEST_ONLINE_CARD.description, this.preferences.locale)) }); }
    this.syncAudio();
    const watched = hasWatchedPrologue(s.storyProgress);
    this.display('Chapter_chapter-01_Lock', !watched);
    this.display('Chapter_chapter-01_Availability', watched);
    this.set('Chapter_chapter-01_Shade', { src: publicUrl(`assets/decorations/${watched ? 'chapter-scrim' : 'chapter-locked-scrim'}.svg`) });
    const filmShown = questCreditsFilmShown(s);
    // The opening covers whatever menu view it opened over; that view returns when it closes.
    const openingShown = questOpeningShown(s);
    const anyFilmShown = filmShown || openingShown;
    this.filmCovering = anyFilmShown; this.dialogOver = !!s.modal;
    const desktopRoute = s.entered ? this.desktopRoute(s) : null;
    // [chronicles] Leaving the reader, its doors close over it before the archive returns.
    const readerShown = s.encyclopedia.open || this.encEntrance?.kind === 'exit';
    const view = s.paused ? 'View_Pause' : s.modal ? 'View_Modal' : anyFilmShown ? 'View_Film'
      : desktopRoute === 'credits' || desktopRoute === 'settings' ? 'View_Settings'
      : desktopRoute ? 'View_Play'
      : s.screen === 'settings' && s.settingsCategory ? 'View_SettingsDetail'
      : s.screen === 'chronicles' && readerShown ? QUEST_ENCYCLOPEDIA_IDS.view
      : ({ home: 'View_Home', play: 'View_Play', 'match-setup': 'View_Play', showcase: 'View_Showcase', chapters: 'View_Chapters', settings: 'View_Settings', arenas: 'View_Arenas', library: 'View_Library', onboarding: 'View_Onboarding', visit: 'View_Visit', pause: 'View_Pause', legacy: 'View_Home', chronicles: 'View_Chronicles' } as const)[s.screen];
    this.showView(view);
    this.syncLegacy();
    this.syncShowcase();
    const detail = s.screen === 'chronicles' || s.screen === 'chapters' || s.screen === 'match-setup' || s.screen === 'settings' && !!s.settingsCategory;
    const navigationVisible = !s.modal && !this.showcase?.hasModal && !s.paused && !detail && !anyFilmShown && s.screen !== 'onboarding' && s.screen !== 'visit';
    for (const tab of NAV_TABS) {
      const id = `Nav_${tab.aria}`;
      this.display(id, navigationVisible);
      const selected = s.screen === tab.aria.toLowerCase() || tab.aria === 'Play' && s.screen === 'chapters' || tab.aria === 'Showcase' && (s.screen === 'arenas' || s.screen === 'library');
      this.set(id, { borderWidth: 0 });
      this.set(`${id}_Plate`, { opacity: selected ? 1 : 0 });
      this.set(`${id}_Title`, { color: selected ? '#19120a' : '#c1bbac', opacity: selected ? 1 : .54 });
    }
    this.display('Btn_VisitReplay', s.screen === 'home' && !s.modal && !s.paused && !anyFilmShown);
    this.display('Btn_Pause', s.entered && !s.paused);
    this.display('Btn_Recenter', s.entered);
    this.display('Btn_Exit', s.entered);
    this.display('Btn_EnterVR', !s.entered && this.canEnter);
    const storyShown = openingShown && openingFilmIsStory(s.opening.cut);
    this.display('Btn_Back', !s.paused && !s.modal && !storyShown);
    this.display('Btn_StorySkip', storyShown);
    this.display('Btn_ResetSettings', s.screen === 'settings' && !!s.settingsCategory && !s.modal && !s.paused && !anyFilmShown && QUEST_RESET_KEYS[s.settingsCategory!].length > 0);
    this.display('Status_Tracking', false);
    this.renderStatus();
    this.display('Btn_RetryCreature', this.modelFailed && s.screen !== 'chronicles');
    this.renderTrackingText();
    if (s.modal) {
      const copy = s.modal === 'reset-settings' ? SETTINGS_RESET_COPY : getModalContent(s.modal, storyChapters(s.storyProgress)[s.chapterIndex]);
      this.text('Modal_Title', copy.title.toUpperCase()); this.text('Modal_Description', copy.description);
      this.text('Modal_Note', copy.note || ''); this.display('Modal_Note', !!copy.note);
    }
    if (s.screen === 'settings' && s.settingsCategory) this.renderSettings(s.settingsCategory);
    this.display('Opening_Waiting', openingShown && s.opening.phase === 'waiting' && !openingFilmIsStory(s.opening.cut));
    this.display('Btn_Cancel', s.modal !== 'chapter-preview');
    this.text('Btn_Confirm_Label', s.modal === 'chapter-preview' ? 'Back to chapters' : 'Confirm');
    this.syncFilm();
    if (s.screen === 'match-setup') { this.heroAnchor.visible = false; }
    // The archive lives while Chronicles is open, pause included, and shows only on its screen.
    this.chronicles.sync({
      open: !desktopRoute && !readerShown && (s.screen === 'chronicles' || s.paused && s.previousScreen === 'chronicles'), shown: !desktopRoute && !readerShown && s.screen === 'chronicles', scene: s.chronicles,
      posture: this.preferences.posture, textScale: this.preferences.textScale, quality: this.preferences.quality,
      motion: this.preferences.motion && !this.reducedMotion.matches,
    });
    // The sorcerer steps off stage while a film plays on the cinema screen.
    if (this.hero?.object3D) this.hero.object3D.visible = !this.chronicles.open && !(anyFilmShown && !s.modal && !s.paused);
    if (s.screen === 'chronicles' && !desktopRoute) { if (s.encyclopedia.open) this.renderEncyclopedia(); else if (!readerShown) this.renderChronicles(); }
    if (s.screen === 'chronicles') this.syncLibraryItems();
    if (s.screen === 'arenas') {
      this.text('Arena_Title', ARENAS[s.arenaIndex].label.toUpperCase());
      this.text('Arena_Count', `${s.arenaIndex + 1} / ${ARENAS.length}`);
      ARENAS.forEach((_, index) => this.set(`Arena_${index}`, { borderColor: index === s.arenaIndex ? MENU_THEME.colors.activeTab : '#39352a', borderWidth: index === s.arenaIndex ? 1.6 : .5 }));
    }
    if (s.screen === 'visit') {
      const arena = QUEST_VISIT_ARENAS[s.visitStep];
      this.set('Visit_Image', { src: publicUrl(questMenuArt(arena.source)) });
      this.text('Visit_Title', s.visitComplete ? 'VISIT COMPLETE' : arena.label.toUpperCase());
      this.text('Visit_Count', s.visitComplete ? 'Three arenas explored' : `${s.visitStep + 1} / ${QUEST_VISIT_STEPS}`);
      this.text('Visit_Body', s.visitComplete ? 'A moment in Crownfall, complete. Select Back to explore the menu, or Exit VR to leave. Your menu preferences are kept.' : `${arena.alt}. Take a look around. Select Next when you are ready.`);
      this.display('Btn_VisitBack', s.visitStep > 0 && !s.visitComplete);
      this.display('Btn_VisitNext', s.visitStep < QUEST_VISIT_STEPS - 1 && !s.visitComplete);
      this.display('Btn_VisitFinish', s.visitStep === QUEST_VISIT_STEPS - 1 && !s.visitComplete);
      this.set('Visit_Scrim', { opacity: 0 });
    }
    if (s.paused) {
      this.text('Pause_Title', 'PAUSED'); this.text('Pause_Body', s.pauseReason);
      this.display('Btn_Resume', !s.entered || this.leftTracked || this.rightTracked);
    }
    this.set('Scene_Scrim', { opacity: 0 });
    const complete = s.screen === 'visit' && s.visitComplete;
    // A film darkens the room like a cinema.
    const cinema = (anyFilmShown || this.desktopScreenShown() && !!this.desktopScreen?.showingFilm) && !s.modal && !s.paused;
    if (cinema !== this.cinema) { this.cinema = cinema; this.applyComfort(); }
    this.syncDesktopPlay();
    this.sceneDim = Math.max(cinema ? CINEMA.dim : s.modal || s.paused || anyFilmShown ? .8 : detail ? .58 : complete ? .3 : 0, this.preferences.contrast === 'high' ? .76 : 0);
    this.sceneTint = complete && !s.modal && !s.paused ? 0x39270c : 0x0a0805;
    this.styleSelections();
    document.body.dataset.xr = s.entered ? 'presenting' : 'browser';
    const entry = document.getElementById('enter-vr') as HTMLButtonElement | null;
    if (entry) entry.disabled = !this.canEnter || this.entering;
    const mixedEntry = document.getElementById('enter-mr') as HTMLButtonElement | null; // [vr-mr]
    if (mixedEntry) {
      mixedEntry.hidden = !this.canEnterMR; mixedEntry.disabled = !this.canEnterMR || this.entering;
      const label = mixedRealityCopy(this.preferences.locale).mixedReality;
      if (mixedEntry.textContent !== label) mixedEntry.textContent = label;
    }
    this.writeState();
  }

  /** Details own a lazy board stage. The overview keeps the approved menu and animated sorcerer. */
  private syncShowcase(): void {
    const s = this.state;
    const route = questShowcaseRoute(s);
    const active = route !== null;
    if (active && !this.showcase && this.showcaseLoad === 'idle') this.loadShowcase();
    if (active && !this.showcase) {
      for (const id of QUEST_SHOWCASE_ACTION_IDS) this.set(id, { pointerEvents: 'none', opacity: .35 });
      if (route !== 'arenas') {
        this.display('Showcase_Loading', true); this.display('Showcase_Retry', false);
        this.text('Showcase_Progress', 'Preparing Showcase...');
      }
    }
    this.showcase?.sync({
      locale: this.preferences.locale,
      active, view: route || 'battles',
      entered: s.entered, paused: s.paused, hidden: document.hidden, obscured: !!s.modal || this.exiting,
      arena: s.arenaIndex,
    });
    // [chronicles] The immersive library replaces the sorcerer and the atmosphere while it is shown.
    if (this.menuShown) { const hidden = active || this.libraryBackdropHidden; this.heroAnchor.visible = !hidden; this.atmosphereObject.visible = !hidden; }
  }
  private desktopRoute(state = this.state): 'match-setup' | OriginalDesktopScreen | null {
    const screen = state.paused ? state.previousScreen : state.screen;
    if (screen === 'match-setup' || screen === 'chapters' || screen === 'chronicles') return screen;
    return screen === 'settings' ? 'settings' : null;
  }
  private desktopScreenShown(): boolean {
    const s = this.state;
    return !!this.desktopScreen && !this.embeddedInVR && s.entered && !s.paused && !s.modal && this.desktopRoute() !== null;
  }
  /** [chronicles] The desktop screen in use and in view: it stands aside while the visitor browses the immersive room. */
  private desktopScreenVisible(): boolean {
    if (!this.desktopScreenShown()) return false;
    const library = this.libraryProjected() ? this.library?.state ?? null : null;
    return libraryReaderShown(library, { page: this.projectedReader.page, listOpen: this.libraryList !== null, showing: this.libraryShowing });
  }
  /** [chronicles] The Chronicles reader is the projected desktop app's (in XR), not the native panel's. */
  private libraryProjected(): boolean {
    return !!this.desktopScreen && this.state.entered && this.desktopRoute() === 'chronicles';
  }
  /** Render the packaged desktop route at the menu's existing surface or in its film placement. */
  private syncDesktopPlay(): void {
    const route = this.desktopRoute();
    if (!route && this.embeddedMatch) this.returnFromArena();
    if (this.state.entered && !this.state.paused && route && !this.embeddedMatch && !this.originalPlayPending) void this.openDesktopPlay(route);
    const shown = this.desktopScreenShown();
    this.desktopScreen?.setShown(this.desktopScreenVisible());
    if (shown) {
      const surface = this.desktopScreen!;
      surface.place(this.menuObject, (surface.showingFilm ? QUEST_FILM_LAYOUT.screen.width : QUEST_UI_LAYOUT.width) / 100);
      this.setMenuShown(false);
    }
  }
  private async openDesktopPlay(route: 'match-setup' | OriginalDesktopScreen): Promise<void> {
    this.originalPlayPending = true;
    const base = new URL(import.meta.env.BASE_URL, APP_BASE);
    const lesson = route === 'match-setup' ? this.lessonRequested : false; this.lessonRequested = false; // [vr-tutorial]
    const entry = lesson ? originalPlayEntry(base, lesson === 'knights' ? KNIGHT_LESSON_MATCH : LESSON_MATCH) : route === 'match-setup' ? originalPlaySetupEntry(base, this.state.playMode) : originalDesktopScreenEntry(base, route);
    if (route === 'match-setup' && this.state.playMode === 'online-duel') questOnlineEntry(entry); // [vr-online]
    const stillHere = () => this.alive && this.desktopRoute() === route;
    try {
      const response = await fetch(new URL('bundle.json', entry), { cache: 'no-store' });
      if (!response.ok || (await response.json() as { id?: string }).id !== ORIGINAL_PLAY_BUNDLE_ID) {
        throw new Error('The desktop app is unavailable in this build.');
      }
      if (!stillHere()) return;
      window.__crownfallVrMenu = this.projectedSettings;
      const desktop = await openEmbeddedOriginalPlay(entry, {
        onStatus: status => { if (status.phase === 'ready') this.handOverToArena(); },
        onBack: () => this.returnFromArena(),
      });
      if (!stillHere()) { await desktop.close(); delete window.__crownfallVrMenu; return; }
      this.embeddedMatch = desktop;
      const root = document.getElementById('root');
      if (!root) throw new Error('The desktop screen did not open.');
      this.desktopScreen = createDesktopScreenPanel(this.world, root, () => { if (this.alive) this.render(); });
      // [chronicles] The projected reader opening, changing page and closing drives the immersive library.
      if (route === 'chronicles') { this.stopReaderWatch?.(); this.stopReaderWatch = watchProjectedReader(root, reader => this.onProjectedReader(reader)); }
      if (desktop.status.phase === 'ready') this.handOverToArena();
    } catch (error) {
      console.error('[Menu] The desktop screen could not open.', error);
      await this.embeddedMatch?.close(); this.embeddedMatch = null;
      this.endProjectedLibrary();
      delete window.__crownfallVrMenu;
      if (stillHere()) this.dispatch({ type: 'back' });
    } finally {
      this.originalPlayPending = false;
      if (this.alive) this.render();
    }
  }
  /** The embedded match is staged: this menu's VR session goes to it (shared/play/xr-session-lease.ts). */
  private handOverToArena(): void {
    const match = this.embeddedMatch, session = this.world.renderer.xr.getSession();
    if (!match || !session || this.embeddedInVR) return;
    this.embeddedInVR = true;
    this.publishProjectedSettings();
    void match.enterVR(session).catch(error => {
      // The match could not draw it: this menu takes its session straight back.
      console.error('[Play] The arena could not take over VR.', error);
      this.embeddedInVR = false;
      this.publishProjectedSettings();
      void adoptXrSession(this.world, session);
    });
  }
  /**
   * Back (or Back to Play) in the desktop's Play route: it lets go of the VR session (if the arena had it) and closes,
   * and this menu shows Play again, taking the session back (a re-entry keeps its place and plays no opening).
   */
  private returnFromArena(destination?: QuestNavigationScreen): void {
    const match = this.embeddedMatch;
    if (!match) return;
    this.originalPlayPending = true;
    this.embeddedMatch = null; this.embeddedInVR = false;
    this.desktopScreen?.dispose(); this.desktopScreen = null;
    this.endProjectedLibrary();
    this.state = { ...this.state, storyProgress: readStoryProgress(menuStorage()) };
    if (destination) this.dispatch({ type: 'nav', screen: destination });
    else if (this.desktopRoute()) this.dispatch({ type: 'back' });
    void match.close()
      .then(async session => { if (session) await adoptXrSession(this.world, session); })
      .catch(error => { console.error('[Play] Could not return from the arena.', error); this.browserStatus('Enter VR to return to the menu.'); })
      .finally(() => { delete window.__crownfallVrMenu; this.originalPlayPending = false; if (this.alive) this.render(); });
  }
  private loadShowcase(): void {
    this.showcaseLoad = 'loading'; this.showcaseStatus = 'Preparing Showcase...';
    this.stateEntity.setValue(CrownfallQuestState, 'showcaseLoad', 'loading');
    this.showcaseModule.load()
      .then(({ QuestShowcaseExperience }) => QuestShowcaseExperience.create(this.world, this.stateEntity, this.panel, {
        navigate: view => this.dispatch({ type: 'showcase', view }),
        refresh: () => this.render(),
        activate: id => {
          this.stateEntity.setValue(CrownfallQuestState, 'selectedControl', id);
          void this.audio.unlock().then(() => { if (this.alive) this.audio.play(id === 'Showcase_DeleteConfirm' ? 'confirm' : id === 'Showcase_DeleteCancel' ? 'cancel' : 'select'); });
        },
      }))
      .then(showcase => {
        if (!this.alive) { showcase.dispose(); return; }
        this.showcase = showcase; this.showcaseLoad = 'ready'; this.showcaseStatus = '';
        this.applyComfort(); this.render();
      })
      .catch((error: unknown) => {
        console.error('[Showcase] Showcase could not be loaded.', error);
        if (!this.alive) return;
        this.showcaseLoad = 'failed';
        this.stateEntity.setValue(CrownfallQuestState, 'showcaseLoad', 'failed');
        this.showcaseStatus = this.showcaseModule.reloadRequired ? 'Showcase could not open. Reload Crownfall to retry.' : 'Showcase could not open. Choose a Showcase tile to retry.';
        const exit = questShowcaseFailureExit(this.state);
        if (exit) this.dispatch({ type: exit });
        else this.render();
      });
  }

  /** My Legacy replaces the menu panel, sorcerer and atmosphere while it is the current place, including when paused. */
  private syncLegacy(): void {
    const s = this.state;
    const active = s.screen === 'legacy' || (s.paused && s.previousScreen === 'legacy');
    if (active && !this.legacy) this.loadLegacy();
    const legacy = this.legacy;
    // Until My Legacy has loaded, Home stays in view with its status line, so the visit is never left blank.
    if (!legacy) { this.setMenuShown(!this.desktopScreenShown()); return; }
    if (active && this.menuShown) legacy.placeAnchor(this.anchor.position, this.anchor.rotation.y, false);
    // Keep one poke target set registered at all times so fingertip touch never toggles off between them.
    if (!active) this.setMenuShown(!this.desktopScreenShown());
    legacy.sync({ active, paused: s.paused, pauseReason: s.pauseReason, entered: s.entered, handTracked: this.leftTracked || this.rightTracked });
    if (active) this.setMenuShown(false);
  }
  /**
   * Loads My Legacy the first time its route opens: its chunk, its two lazy panel documents and its session.
   * A failure returns to Home with an honest status line; choosing My Legacy again retries.
   */
  // ------------------------------------------------------------------ [game-lessons] the lessons on this app's screens

  private initLessons(): void {
    const anchorEntity = this.world.requireSceneEntity('experience-anchor');
    this.lessons = new QuestLessonRunner({
      locale: () => this.preferences.locale,
      input: () => this.projectedInput,
      capabilities: () => this.lessonCapabilities(),
      translate: text => translate(text, this.preferences.locale),
      speak: (key, text) => this.speakLesson(key, text),
      speaking: () => !this.lessonVoice.paused && !this.lessonVoice.ended || performance.now() / 1000 < this.lessonVoiceUntil,
      stopSpeaking: () => { this.lessonVoice.pause(); this.lessonVoiceUntil = 0; },
      reducedMotion: () => this.motionReduced(), // [lessons-ui] a steady glow on the plate
    }, menuStorage);
    this.lessons.setOffers(!(navigator.webdriver && !new URLSearchParams(window.location.search).has('lessons')));
    this.lessonPlate = new QuestLessonPlate(this.world, anchorEntity, button => { this.audio.play(button === 'later' || button === 'skip-lesson' ? 'back' : 'select'); this.lessons.press(button); });
    this.lessonVoice.preload = 'auto';
    const stop = onLessonSignal(signal => this.lessons.signal(signal));
    this.cleanupFuncs.push(() => { stop(); this.lessonVoice.pause(); this.lessonVoice.removeAttribute('src'); this.lessonPlate?.dispose(); this.lessonPlate = null; });
  }

  /** What this build and headset offer the lessons. */
  private lessonCapabilities(): LessonCapability[] {
    const village = VILLAGE_ROUTE_BUILT && currentEaldholtVisitMode() === 'inherited';
    return [...(village ? ['ealdholt' as const] : []), ...(this.projectedInput === 'hands' ? ['hands' as const] : []), ...reportedLessonCapabilities()];
  }

  /** George says a lesson line: in the player's language, else in English, else the caption alone for its reading time. */
  private speakLesson(key: string, text: string): void {
    const url = LESSONS_VOICE[this.preferences.locale]?.[key] ?? LESSONS_VOICE.en?.[key];
    this.lessonVoiceUntil = performance.now() / 1000 + Math.max(2.2, text.length * 0.06);
    if (!url || !this.preferences.volume) { this.lessonVoice.pause(); return; }
    this.lessonVoice.src = url;
    this.lessonVoice.volume = Math.max(0, Math.min(1, this.preferences.volume / 100));
    void this.lessonVoice.play().catch(() => { /* the caption keeps its time */ });
  }

  /** The lessons' area on screen now: the menu in the headset, or My Legacy's village (House Ealdholt) once loaded. */
  private lessonArea(): LessonArea | null {
    const s = this.state;
    if (!s.entered || s.paused || s.modal || openingFilmIsOpen(s.opening) || questCreditsFilmShown(s)) return null;
    if (s.screen === 'legacy') return !this.menuShown && this.legacy?.ealdholtLessonReady ? 'legacy-ealdholt' : null;
    return this.menuShown && (s.screen === 'home' || s.screen === 'play' || s.screen === 'settings') ? 'menu' : null;
  }

  private replayLesson(id: LessonId): void {
    if (!QUEST_NATIVE_LESSONS.includes(id)) return;
    this.lessons.replay(id);
    if (id === 'welcome') this.returnFromArena('play');
    else if (id === 'ealdholt') { this.returnFromArena('home'); this.dispatch({ type: 'home', panel: 'legacy', film: false }); }
  }

  private updateLessons(delta: number): void {
    if (!this.lessonPlate) return;
    const area = this.lessonArea();
    this.lessons.setArea(area);
    this.lessons.update(delta);
    const model = this.lessons.model();
    // Hide a running card immediately if the village is covered or goes away.
    if (this.state.screen === 'legacy' && area !== 'legacy-ealdholt') model.visible = false;
    const target = area === 'legacy-ealdholt' && model.visible ? this.lessons.target : null;
    this.legacy?.setEaldholtLessonTarget?.(target);
    if (target && this.projectedInput === 'hands' && !this.motionReduced()) {
      model.gesture = this.lessons.stepId === 'teleport' ? 'pinch' : 'poke';
    }
    const key = JSON.stringify(model);
    if (key !== this.lessonPlateKey) { this.lessonPlateKey = key; this.lessonPlate.update(model); }
    if (!model.visible) return;
    this.lessonPlate.advanceGesture(delta);
    // Below the menu panel on the menu; below eye level, ahead and a little left, in My Legacy (clear of the near-hand tray).
    if (this.state.screen === 'legacy') this.lessonPlate.place(-0.08, -0.3, -0.64);
    else this.lessonPlate.place(0, this.menuObject.position.y - 0.47, this.menuObject.position.z + 0.12);
    this.lessonPlate.setTouch(this.state.screen === 'legacy');
  }

  private loadLegacy(): void {
    if (this.legacyLoad === 'loading' || this.legacyLoad === 'ready') return;
    this.legacyLoad = 'loading';
    // The inherited village names itself with My Legacy's shared loading title and status; the Bannerhold keeps its own line.
    this.legacyStatus = currentEaldholtVisitMode() === 'inherited'
      ? `${EALDHOLT_LOADING_COPY.title}: ${EALDHOLT_LOADING_COPY.progressLabel}...` : 'Preparing My Legacy...';
    performance.mark('crownfall:legacy-requested');
    this.legacyModule.load()
      .then((module): Promise<LegacySurface> => 'QuestEaldholtPreview' in module
        ? module.QuestEaldholtPreview.create(this.world, { ...this.legacyActions, environmentAudioOutput:()=>this.audio.effectsOutput(), feedback: (kind) => this.audio.play(kind) }, false,
          currentEaldholtVisitMode() ?? 'preview')
        : module.QuestLegacyExperience.create(this.world, this.stateEntity, this.legacyActions))
      .then((legacy) => {
        if (!this.alive) { legacy.dispose(); return; }
        this.legacy = legacy;
        if (import.meta.env.DEV && currentEaldholtVisitMode()) {
          // Read-only observations for the real-input verification harness (development builds only).
          const scope = window as Window & { __crownfallEaldholtPreview?: { snapshot(): unknown } };
          const probe = Object.freeze({ snapshot: () => 'diagnostics' in legacy ? legacy.diagnostics : null });
          scope.__crownfallEaldholtPreview = probe;
          this.cleanupFuncs.push(() => { if (scope.__crownfallEaldholtPreview === probe) delete scope.__crownfallEaldholtPreview; });
        }
        this.legacyLoad = 'ready';
        this.legacyStatus = '';
        performance.mark('crownfall:legacy-ready');
        this.applyComfort();
        this.render();
      })
      .catch((error: unknown) => {
        console.error('[My Legacy] My Legacy could not be loaded.', error);
        if (!this.alive) return;
        this.legacyLoad = 'failed';
        this.legacyStatus = this.legacyModule.reloadRequired
          ? 'My Legacy could not open. Reload Crownfall to retry.'
          : 'My Legacy could not open. Select My Legacy again to retry.';
        if (this.state.screen === 'legacy') this.dispatch({ type: 'back' });
        // A download can fail after tracking loss or an explicit Pause. Leave
        // the failed route there too; otherwise the paused Legacy view retries
        // on every render instead of keeping Home available.
        else if (this.state.paused && this.state.previousScreen === 'legacy') this.dispatch({ type: 'pause-home' });
        else this.render();
      });
  }
  /** The menu's status line: My Legacy loading or failing comes first, then a sorcerer that could not load. */
  private renderStatus(): void {
    const status = this.noticeStatus || this.legacyStatus || this.showcaseStatus || this.sessionStatus || (this.modelFailed ? this.heroStatus : '');
    if (status) this.text('Status_Boot', status);
    this.display('Status_Boot', status.length > 0);
    this.display('Status_Hint', !status && this.preferences.showHints && this.state.entered && !this.state.paused && !this.state.modal);
  }
  private setMenuShown(shown: boolean): void {
    if (this.menuShown === shown) return;
    this.menuShown = shown;
    this.menuObject.visible = shown;
    this.heroAnchor.visible = shown;
    this.atmosphereObject.visible = shown;
    // The hidden menu also leaves the interactable lists, so it can hold no hover or press while My Legacy is shown.
    if (shown) this.stateEntity.addComponent(RayInteractable).addComponent(PokeInteractable);
    else this.stateEntity.removeComponent(RayInteractable).removeComponent(PokeInteractable);
  }
  private motionReduced(): boolean { return !this.preferences.motion || this.reducedMotion.matches; }

  /**
   * A film screen exists only while its film is open: the opening or the end
   * credits, never both. It is drawn only while it is the current view, so Pause
   * (with Resume) and dialogs are never covered, and it plays only while shown in
   * an active, visible session. While the opening waits for Begin the plane is
   * hidden, the film holds silent on its first frame and the prompt shows instead.
   */
  private syncFilm(): void {
    const s = this.state;
    const kind: QuestFilmKind | null = openingFilmIsOpen(s.opening) ? 'opening' : creditsFilmIsOpen(s.creditsFilm) ? 'credits' : null;
    const cut = kind === 'opening' ? s.opening.cut : null;
    if (!kind || this.film && (this.film.kind !== kind || this.film.cut !== cut)) this.closeFilm();
    if (!kind) return;
    const film = this.film ?? this.openFilm(kind, cut);
    if (!film) return;
    const shown = kind === 'opening' ? questOpeningShown(s) : questCreditsFilmShown(s);
    const blocked = !shown || document.hidden || this.exiting || (s.introduced && !s.entered);
    const playback = kind === 'opening' ? openingFilmPlayback(s.opening, blocked) : creditsFilmPlayback(s.creditsFilm, blocked);
    const sequence = kind === 'opening' ? s.opening.sequence : s.creditsFilm.sequence;
    film.mesh.visible = shown && playback !== 'hold';
    if (playback === 'hold') film.player.hold();
    else if (playback === 'pause') film.player.pause();
    else if (playback === 'play' && film.started !== sequence) {
      // A new playthrough starts on the press that asked for it (Begin, or a
      // Credits row); that press unmutes it. On Quest the startup opening always
      // waits for Begin first, so a refusal after it plays silently with a notice.
      film.started = sequence;
      film.player.start(kind === 'opening' || this.pressing);
    } else if (playback === 'play' && film.video.paused) film.player.resume(this.pressing);
  }
  private openFilm(kind: QuestFilmKind, cut: OpeningCut | null): QuestFilmScreen | null {
    const label = kind === 'credits' ? '[Credits] The end-credits film' : cut === 'prologue' ? '[Prologue] The prologue film'
      : cut === 'ealdholt' ? '[My Legacy] The House Ealdholt opening' : '[Opening] The opening film';
    let video: HTMLVideoElement | null = null;
    // Kept outside the try so a later failure can stop it: a detached film element otherwise keeps buffering (Q-21).
    let opened: CreditsFilmPlayer | null = null;
    try {
      video = document.createElement('video');
      // Attached but invisible: some browsers only decode frames for connected elements.
      video.setAttribute('aria-hidden', 'true');
      video.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none;';
      document.body.appendChild(video);
      const element = video;
      const player: CreditsFilmPlayer = opened = new CreditsFilmPlayer(element, {
        src: publicUrl(kind === 'opening' && cut ? OPENING_FILMS[cut].src : CREDITS_FILM_QUEST.src),
        onEvent: event => {
          if (!this.alive || this.film?.player !== player) return;
          if (kind === 'opening') this.dispatch({ type: 'opening', event: { type: event } });
          // The end credits never hold for a press ('blocked' belongs to the opening).
          else if (event !== 'blocked') this.dispatch({ type: 'credits-film', event: { type: event } });
        },
      });
      const texture = new VideoTexture(element);
      texture.colorSpace = SRGBColorSpace;
      texture.minFilter = LinearFilter; texture.magFilter = LinearFilter; texture.generateMipmaps = false;
      const { screen, depth, name, openingName, prologueName, ealdholtName } = QUEST_FILM_LAYOUT;
      const geometry = new PlaneGeometry(screen.width / 100, screen.height / 100);
      const material = new MeshBasicMaterial({ map: texture, toneMapped: false });
      const mesh = new Mesh(geometry, material);
      mesh.name = kind === 'credits' ? name : cut === 'prologue' ? prologueName : cut === 'ealdholt' ? ealdholtName : openingName;
      // Panel units map to the panel's local space at 100 units per local unit, centred.
      mesh.position.set((screen.x + screen.width / 2 - QUEST_UI_LAYOUT.width / 2) / 100, (QUEST_UI_LAYOUT.height / 2 - (screen.y + screen.height / 2)) / 100, depth);
      mesh.visible = false;
      // Parented to the menu panel: Menu Distance, Height, Posture, Text Size and Recenter all apply.
      const entity = this.world.createTransformEntity(mesh, { parent: this.stateEntity });
      // Either film pauses the soundtrack in place. The end credits' score follows Master and
      // Music; the story films (the opening, the prologue, the House Ealdholt opening) are cinematics and follow Master only.
      const release = this.audio.attachFilm(element, kind === 'opening' ? 'cinematic' : 'music');
      this.film = { kind, cut, video: element, player, texture, geometry, material, mesh, entity, release, started: 0, frameTime: -1, reportTime: 0, poster: null };
      if (kind === 'opening' && cut && !openingFilmIsStory(cut)) {
        const owner = this.film;
        void AssetManager.loadTextureById('crownfall-launch-artwork').then(poster => {
          if (this.film !== owner) return;
          poster.colorSpace = SRGBColorSpace; owner.poster = poster;
          if (element.readyState < 2) { material.map = poster; material.needsUpdate = true; }
        }).catch(() => {});
      }
      return this.film;
    } catch (error) {
      console.error(`${label} could not open.`, error);
      try { opened?.dispose(); } catch { /* The element goes either way. */ }
      video?.remove();
      queueMicrotask(() => {
        if (!this.alive) return;
        this.dispatch(kind === 'opening' ? { type: 'opening', event: { type: 'failed' } } : { type: 'credits-film', event: { type: 'failed' } });
      });
      return null;
    }
  }
  /** Releases the audio route, the element, the texture and the screen. */
  private closeFilm(): void {
    const film = this.film;
    if (!film) return;
    this.film = null;
    film.release();
    film.player.dispose();
    film.mesh.visible = false;
    film.texture.dispose(); film.material.dispose(); film.geometry.dispose();
    film.entity.dispose();
    film.video.remove();
  }
  /** Uploads a frame only when the film has advanced, whether or not the browser reports video frames during XR. */
  private refreshFilm(delta: number): void {
    const film = this.film;
    if (!film || !film.mesh.visible) return;
    const video = film.video;
    if (video.readyState >= 2 && video.currentTime !== film.frameTime) {
      film.frameTime = video.currentTime; film.texture.needsUpdate = true;
      if (film.material.map !== film.texture) { film.material.map = film.texture; film.material.needsUpdate = true; }
    }
    film.reportTime += delta;
    if (film.reportTime >= .25) {
      film.reportTime = 0;
      this.stateEntity.setValue(CrownfallQuestState, film.kind === 'opening' ? 'openingTime' : 'creditsFilmTime', video.currentTime);
      this.stateEntity.setValue(CrownfallQuestState, film.kind === 'opening' ? 'openingMuted' : 'creditsFilmMuted', video.muted);
    }
  }
  private trackingLabel(): string {
    return this.leftTracked && this.rightTracked ? 'Both hands ready' : this.leftTracked ? 'Left hand ready' : this.rightTracked ? 'Right hand ready' : 'Bring a hand into view';
  }
  private renderTrackingText(): void {
    this.text('Status_Hint', `${this.trackingLabel()} / Point and pinch, or touch a button.`);
    this.text('Status_Tracking', this.state.entered ? this.trackingLabel() : 'Hands-first / no controller required');
  }
  /**
   * A hand came into or left view: redraw only what shows tracking (Q-08). That is the two tracking lines, Resume on
   * the pause view, the open settings rows (they name the hands), My Legacy's hand state and the state component.
   */
  private renderTracking(): void {
    const s = this.state;
    this.renderTrackingText();
    if (s.paused) this.display('Btn_Resume', !s.entered || this.leftTracked || this.rightTracked);
    if (s.screen === 'settings' && s.settingsCategory) this.renderSettings(s.settingsCategory);
    if (this.legacy) this.syncLegacy();
    this.putState('handsTracked', this.leftTracked || this.rightTracked);
    this.putState('leftTracked', this.leftTracked); this.putState('rightTracked', this.rightTracked);
  }
  private renderSettings(category: SettingsCategory): void {
    const rows = this.settingsRows(category);
    this.settingsIndex = Math.min(this.settingsIndex, rows.length - 1);
    this.text('Settings_Title', rows[this.settingsIndex]?.label || category.toUpperCase());
    this.text('Settings_Category', category.toUpperCase());
    this.display('Settings_Category', category === 'video');
    this.text('Settings_Description', rows[this.settingsIndex]?.description || 'Select a setting.');
    const highContrast = this.preferences.contrast === 'high';
    this.set('Settings_Description', { color: highContrast ? '#f1e9d8' : '#a19d91' });
    const audioError = category === 'audio' ? this.audio.status.error : '';
    this.text('Settings_Status', audioError || (this.preferencesPersisted ? SETTINGS_STORAGE_COPY.saved : SETTINGS_STORAGE_COPY.session));
    this.set('Settings_Status', { color: this.preferencesPersisted && !audioError ? '#b9c4aa' : '#e5a13a' });
    for (let index = 0; index < QUEST_SETTING_ROWS; index++) {
      const row = rows[index]; this.display(`Setting_Row_${index}`, !!row); this.display(`Setting_${index}`, !!row);
      if (!row) continue;
      this.text(`Setting_Label_${index}`, row.label); this.text(`Setting_Value_${index}`, row.value);
      const selected = index === this.settingsIndex;
      this.set(`Setting_${index}`, { borderWidth: 0 });
      this.set(`Setting_${index}_Surface`, { backgroundColor: selected ? '#c5bca9' : index % 2 ? '#231f19' : '#1b1813', opacity: highContrast ? selected ? .24 : .95 : selected ? .1 : index % 2 ? .45 : .52 });
      this.set(`Setting_Label_${index}`, { color: selected ? MENU_THEME.colors.accent : highContrast ? '#f1e9d8' : '#aaa79d' });
      this.set(`Setting_Value_${index}`, { color: selected ? MENU_THEME.colors.accent : highContrast ? '#f1e9d8' : '#aaa79d' });
      const adjustable = !!row.action && !['test-audio', 'next-track', 'save-preferences', 'recenter', 'pause-resume', 'exit-vr', 'play-credits', 'play-opening'].includes(row.action);
      this.display(`Setting_Decrease_${index}`, adjustable);
      this.display(`Setting_Increase_${index}`, adjustable);
    }
  }
  /** Opens the encyclopedia on the shelf of the nation the archive is showing, or the shared history. */
  private openEncyclopedia(): void {
    this.encLibrary = this.encLibrarySession.refresh();
    this.encFailed = null;
    this.encLoading = null;
    this.encPages = null;
    this.encProgressKey = '';
    const scene = this.state.chronicles;
    const entry = getOpenEntry(scene, CHRONICLES_CONTENT_POLICY);
    const nation = scene.focus.kind === 'nation' ? scene.focus.nation : entry?.nation;
    const page: EncyclopediaPage = scene.collection === 'atlas' && nation ? { kind: 'portal', shelf: nation }
      : entry && scene.collection !== 'atlas' ? { kind: 'article', id: entry.id, section: -1, page: 0 } : { kind: 'portal', shelf: nation ?? 'shared' };
    this.dispatch({ type: 'encyclopedia', event: { type: 'open', page } });
  }
  /** Whether the native reader is the one shown for this state (in XR the projected desktop reader is). */
  private nativeReader(s: QuestState): boolean {
    return s.screen === 'chronicles' && s.encyclopedia.open && !(s.entered && this.desktopRoute(s));
  }
  /**
   * [chronicles] The library's doors on the native panel. Opening the reader plays the entrance in the style the
   * shared sequence gives a headset (gentle, or still under reduced motion); closing it back to the archive plays
   * the doors shutting first. Any other way out (Home, a pause, a dialog) drops the doors at once.
   */
  private syncEncEntrance(previous: QuestState, next: QuestState): void {
    const reduced = this.motionReduced();
    // [chronicles] The native reader changed page: it was asked for something, so it is no longer standing aside.
    if (previous.encyclopedia.page !== next.encyclopedia.page) this.stopShowing();
    // The doors' sound: fetched as the archive opens, cut by a pause or by leaving the archive mid-sequence.
    if (next.screen === 'chronicles' && previous.screen !== 'chronicles') { this.encSound.preload(); this.loadLibrary(); }
    if ((next.paused && !previous.paused) || (previous.screen === 'chronicles' && next.screen !== 'chronicles')) this.encSound.skip();
    // The hall's ambience while the native reader is open; it fades as the doors close or the visit pauses.
    const inLibrary = this.nativeReader(next) && !next.paused;
    if (inLibrary !== this.encAmbience) { this.encAmbience = inLibrary; this.encSound.ambience(inLibrary); }
    if (!previous.encyclopedia.open && this.nativeReader(next)) {
      const style = questEntranceStyle(reduced, this.encEnteredBefore);
      this.encEnteredBefore = true;
      // The immersive library plays the doors around the visitor where it is built; otherwise the panel's own doors.
      if (this.libraryEnter(style, shelfOf(next.encyclopedia.page, this.encCatalogue()) ?? 'shared')) this.encSound.start(style, 'enter');
      else this.startEncEntrance('enter', style);
      return;
    }
    const backToArchive = next.screen === 'chronicles' && !next.encyclopedia.open && !next.paused && !next.modal;
    if (previous.encyclopedia.open && this.nativeReader(previous) && backToArchive && !(next.entered && this.desktopRoute(next))) {
      const style = questEntranceStyle(reduced, true);
      if (this.libraryShown()) { this.library!.exit(); this.encSound.start(style, 'exit'); }
      else this.startEncEntrance('exit', style);
      return;
    }
    if (this.encEntrance?.kind === 'exit' && !backToArchive) this.endEncEntrance(false, false); // dispatch redraws
    // [chronicles] The native reader's room: a book read and put down goes back to its shelf; any other way out of the
    // reader (Home, entering the headset's projected reader) takes the room away. A pause or a dialog keeps it.
    if (!(next.entered && this.desktopRoute(next)) && this.libraryShown()) {
      if (previous.encyclopedia.page.kind === 'article' && next.encyclopedia.page.kind !== 'article') this.library!.returnBook();
      if (!this.nativeReader(next) && !next.paused && !next.modal) { this.library!.exit(); this.encSound.skip(); }
    }
  }
  private startEncEntrance(kind: 'enter' | 'exit', style: EntranceStyle): void {
    this.encDoorsLinger = false;
    this.encEntrance = { kind, style, start: performance.now() };
    this.encSound.start(style, kind);
    // The first frame is written now, so the reader never shows for a frame before its doors.
    this.driveEncEntrance(this.encEntrance.start);
  }
  /** Writes the doors for the moment `now`; ends the sequence on its last frame. Called every frame while it plays. */
  private driveEncEntrance(now: number): void {
    const run = this.encEntrance;
    if (!run) return;
    const frame = run.kind === 'enter'
      ? encyclopediaEntranceView(run.style, now - run.start, this.encEntranceFrame)
      : encyclopediaExitView(run.style, now - run.start, this.encEntranceFrame);
    const ids = QUEST_ENCYCLOPEDIA_ENTRANCE.ids, writes = this.encEntranceWrites;
    this.display(ids.overlay, frame.shown);
    if (frame.shown) {
      writes.overlay.opacity = frame.opacity; this.set(ids.overlay, writes.overlay);
      writes.hall.opacity = frame.hallGlow; this.set(ids.hall, writes.hall);
      writes.left.transformScaleX = frame.doorScale; writes.left.transformTranslateX = frame.leftOffset; this.set(ids.doorLeft, writes.left);
      writes.right.transformScaleX = frame.doorScale; writes.right.transformTranslateX = frame.rightOffset; this.set(ids.doorRight, writes.right);
      for (let index = 0; index < writes.lamps.length; index++) { writes.lamps[index].opacity = frame.lamps[index]; this.set(ids.lamp(index), writes.lamps[index]); }
    }
    if (frame.done) this.endEncEntrance(true);
  }
  /**
   * Ends the doors. The entrance hides them at once, so they never take a press from the reader. The exit
   * shows the archive, its closed doors fading out with the reader's view and hidden once that fade is over.
   */
  private endEncEntrance(finished: boolean, redraw = true): void {
    const run = this.encEntrance;
    if (!run) return;
    this.encEntrance = null;
    // Dropped (Home, a pause, a dialog): the sound goes with the doors. Finished: its tail rings out.
    if (!finished) this.encSound.skip();
    if (run.kind === 'exit' && finished) this.encDoorsLinger = true;
    else this.display(QUEST_ENCYCLOPEDIA_ENTRANCE.ids.overlay, false);
    if (run.kind === 'exit' && redraw) this.render();
  }
  /**
   * [chronicles] A book's sound: taken, opened, put back, or a ray or fingertip coming onto it (`hover`, rate-limited
   * and very quiet). Given the book's object, the sound is placed where the book is, relative to the head (an HRTF
   * panner on the menu's own audio graph: IWSDK's PositionalAudio uses three's separate AudioContext, which the
   * visitor's volume, Sound Effects switch and suspension rules do not reach).
   */
  libraryBookSound(action: LibraryBookAction, book?: Object3D | Vector3): void {
    let place: Vector3 | undefined;
    if (book) {
      const head = this.player.head;
      head.updateWorldMatrix(true, false);
      if (book instanceof Vector3) this.encBookAt.copy(book); else book.getWorldPosition(this.encBookAt);
      place = head.worldToLocal(this.encBookAt);
    }
    // While the projected desktop screen is in use, this app's audio is suspended and the desktop app's is sounding.
    if (librarySoundOnDesktop(this.desktopScreenShown(), this.desktopCommands.connected)
      && this.desktopCommands.librarySound({ book: action, ...(place ? { place: { x: place.x, y: place.y, z: place.z } } : {}) })) return;
    this.encSound.book(action, place);
  }

  // ---------------------------------------------------------------- [chronicles] the immersive library
  /** Loads and builds the library the first time Chronicles opens. A failure leaves the doors to the panels. */
  private loadLibrary(): void {
    if (this.libraryLoad) return;
    this.libraryLoad = import('./chronicles/library-entrance/immersive-library.js').then(({ createImmersiveLibraryEntrance }) => {
      if (!this.alive) return;
      const catalogue = this.encCatalogue();
      this.libraryCatalogue = catalogue;
      const library = createImmersiveLibraryEntrance(this.world, {
        view: this.world.camera,
        quality: this.preferences.quality,
        items: ENCYCLOPEDIA_SHELVES.flatMap(shelf => catalogue.shelf(shelf)),
        markerOf: item => getCanonMarker(item.canonStatus, CHRONICLES_CONTENT_POLICY),
        onExitVR: () => void this.exit(),
        onReturnToAtlas: () => this.libraryCommand({ close: true }),
        onTakeBook: item => { this.libraryList = null; this.libraryCommand({ open: item.id }); },
        // A book taken in the room is read where it is held, its leaves turned, as the desktop hall's book is; its
        // place is kept in the headset's own reading record as the leaves turn.
        loadArticle: id => { this.libraryList = null; return loadEncyclopediaArticle(id, CHRONICLES_CONTENT_POLICY, this.encAccess()); },
        onProgress: (id, share) => { this.encLibrary = this.encLibrarySession.update((value) => setEncyclopediaProgress(value, id, share)); },
        onList: shelf => this.libraryListPress(shelf),
        onCue: (name, at) => this.libraryCue(name, at),
        onSkip: () => this.librarySkip(),
      });
      this.library = library;
      this.placeLibrary();
      return library.prepare().then(() => { if (this.alive) this.render(); });
    }).catch((error: unknown) => {
      console.error('[Chronicles] The immersive library could not be built; the doors stay on the reader.', error);
      this.library?.dispose(); this.library = null;
    });
  }
  /** Places the library from the recentred anchor, as the archive is placed. */
  private placeLibrary(): void {
    this.library?.place({
      head: [this.anchor.position.x, this.anchor.position.y, this.anchor.position.z], yaw: this.anchor.rotation.y,
      posture: this.preferences.posture, panelDistance: this.preferences.panelDistance,
      floorY: this.world.renderer.xr.isPresenting ? 0 : undefined,
    });
  }
  /** Plays the library's entrance onto `shelf`'s section; false when it is not built (the caller plays the panel's doors). */
  private libraryEnter(style: EntranceStyle, shelf: EncyclopediaShelf): boolean {
    const library = this.library;
    if (!library?.ready) return false;
    this.placeLibrary();
    this.libraryList = null;
    this.libraryShowing = false;
    return library.enter(style, shelf);
  }
  /** The library is on view, or coming into it. */
  private libraryShown(): boolean {
    const state = this.library?.state;
    return !!state && (state.configuration !== 'hidden' || state.mode === 'enter');
  }
  /** The visible catalogue changed (the Year 12 articles unlocked): the room's shelves follow it. */
  private syncLibraryItems(): void {
    if (!this.library) return;
    const catalogue = this.encCatalogue();
    if (catalogue === this.libraryCatalogue) return;
    this.libraryCatalogue = catalogue;
    this.library.setItems(ENCYCLOPEDIA_SHELVES.flatMap(shelf => catalogue.shelf(shelf)));
  }
  /** The projected reader opened, changed page or closed (XR): the room enters, puts a book back, or leaves. */
  private onProjectedReader(reader: ProjectedReaderState): void {
    const previous = this.projectedReader;
    this.projectedReader = reader;
    // The reader changed page or closed: it was asked for something, so it no longer stands aside for a shown book.
    if (reader.page !== previous.page || reader.shelf !== previous.shelf || reader.reading !== previous.reading) this.stopShowing();
    if (reader.reading && !previous.reading) this.libraryEnter(questEntranceStyle(this.motionReduced(), true), reader.shelf ?? 'shared');
    else if (!reader.reading) { this.libraryList = null; if (this.libraryShown()) this.library!.exit(); }
    else if (previous.page === 'article' && reader.page !== 'article') this.library?.returnBook();
    if (this.alive) this.render();
  }
  /** The desktop screen closed: the room goes with it. */
  private endProjectedLibrary(): void {
    this.stopReaderWatch?.(); this.stopReaderWatch = null;
    this.projectedReader = { reading: false, shelf: null, page: null };
    this.libraryList = null;
    this.libraryShowing = false;
    this.desktopCommands.reset();
    if (this.libraryShown() && !this.nativeReader(this.state)) this.library!.exit();
  }
  /** What the room asks of the reader: in XR the projected desktop reader, over the bridge; otherwise the native one. */
  private libraryCommand(command: EmbeddedEncyclopediaCommand): void {
    this.stopShowing();
    if (this.libraryProjected()) { this.desktopCommands.encyclopedia(command); return; }
    if ('close' in command) this.dispatch({ type: 'encyclopedia', event: { type: 'close' } });
    else if ('open' in command) this.dispatch({ type: 'encyclopedia', event: { type: 'go', page: { kind: 'article', id: command.open, section: -1, page: 0 } } });
    else this.dispatch({ type: 'encyclopedia', event: { type: 'go', page: { kind: 'portal', shelf: command.list } } });
  }
  /** The room's List: the shelf's list on the reader; in XR, pressed again for the same shelf, the room again. */
  private libraryListPress(shelf: EncyclopediaShelf): void {
    if (!this.libraryProjected()) { this.libraryCommand({ list: shelf }); return; }
    const press = listPress(this.libraryList, shelf);
    this.libraryList = press.open as EncyclopediaShelf | null;
    if (press.show) this.libraryCommand({ list: shelf });
  }
  /** The room's sounds. A book's is placed where the book is; the doors, the light and the arrival are on the entrance's
   * cue sheet, which the runner already plays from the start of the run (here, or in XR the projected reader's). */
  private libraryCue(name: LibraryCue, at: Vector3): void {
    const action = libraryCueAction(name);
    if (action) this.libraryBookSound(action, at);
  }
  /** A press skipped the room's entrance: its sound is cut short too. */
  private librarySkip(): void {
    if (!librarySoundOnDesktop(this.desktopScreenShown(), this.desktopCommands.connected) || !this.desktopCommands.librarySound({ skip: true })) this.encSound.skip();
  }
  /** Each frame: the room, then what it hides (the backdrop, the reader while the doors or the room are in view). */
  private updateLibrary(delta: number, motion: boolean): void {
    const library = this.library;
    if (!library) return;
    library.update(delta, motion);
    const state = library.state;
    const backdrop = libraryBackdrop(state, this.sceneDim);
    this.libraryDim = backdrop.dim;
    if (backdrop.hidden !== this.libraryBackdropHidden) {
      this.libraryBackdropHidden = backdrop.hidden;
      if (backdrop.hidden) { this.heroAnchor.visible = false; this.atmosphereObject.visible = false; }
      else this.render();
    }
    this.desktopScreen?.setShown(this.desktopScreenVisible());
    if (this.libraryShowing && (state.configuration !== 'inside' || state.marked === null) && state.mode !== 'enter') this.libraryShowing = false;
    const panel = this.menuShown && libraryPanelShown(state, this.libraryShowing && this.nativeReader(this.state));
    if (this.menuObject.visible !== panel) this.menuObject.visible = panel;
  }
  /** A press while the doors play: they finish at once (the reader is ready, or the archive returns). */
  private skipEncEntrance(): boolean {
    if (!this.encEntrance) return false;
    this.encSound.skip();
    // Its last frame: the entrance hides its doors; the exit's stand closed over the outgoing reader.
    this.driveEncEntrance(Number.POSITIVE_INFINITY);
    return true;
  }
  private encAct(action: EncyclopediaAction | null): void {
    if (!action) return;
    if (action.kind === 'mode') {
      this.encMode = action.mode; this.encListPage = 0;
      if (action.mode === 'search' && this.state.encyclopedia.page.kind !== 'search') this.dispatch({ type: 'encyclopedia', event: { type: 'go', page: { kind: 'search', query: '' } } });
      else this.render();
      return;
    }
    if (action.kind === 'bookmark') {
      this.encLibrary = this.encLibrarySession.update((value) => toggleEncyclopediaBookmark(value, action.id));
      this.render();
      return;
    }
    if (action.kind === 'shelf') { this.encShowOnShelf(action.id); return; }
    this.dispatch({ type: 'encyclopedia', event: action.event });
  }
  /**
   * [chronicles] "Show on the shelf" from the native panel: the immersive room shows the book where it is in view (the
   * panel stands aside); otherwise the panel opens the book's shelf, at its category's list, with the book's row marked.
   */
  private encShowOnShelf(id: string): void {
    this.encShelfPick = false;
    const catalogue = this.encCatalogue(), item = catalogue.visible(id) ? catalogue.summary(id) : undefined;
    if (!item) { this.render(); return; }
    if (this.nativeReader(this.state) && this.showInRoom(id)) { this.render(); return; }
    this.encSought = id;
    this.dispatch({ type: 'encyclopedia', event: { type: 'go', page: { kind: 'category', shelf: item.shelf, category: item.category } } });
  }
  /** [chronicles] The reader was asked for again: it comes back, and the room's shown book (with its label) ends. */
  private stopShowing(): void {
    if (!this.libraryShowing) return;
    this.libraryShowing = false;
    this.library?.endShow();
  }
  /** [chronicles] The room shows `id` when it is in view or coming in; the reader in use stands aside. False: it cannot. */
  private showInRoom(id: string): boolean {
    const library = this.library;
    if (!library || showOnShelfTarget(library.state, library.ready) !== 'room' || !library.show(id)) return false;
    this.libraryList = null;
    this.libraryShowing = true;
    if (this.alive) this.render();
    return true;
  }
  private encKey(key: string): void {
    const page = this.state.encyclopedia.page;
    if (key === 'results') { this.encMode = 'results'; this.encListPage = 0; this.render(); return; }
    const query = typeKey(page.kind === 'search' ? page.query : '', key);
    this.dispatch({ type: 'encyclopedia', event: { type: page.kind === 'search' ? 'replace' : 'go', page: { kind: 'search', query } } });
  }
  /** The open article's pages, loaded on demand; the panel redraws when they arrive. */
  private encArticle(id: string): readonly ReadingPage[] | null {
    if (this.encPages?.id === id) return this.encPages.pages;
    if (this.encLoading === id || this.encFailed === id) return null;
    this.encLoading = id;
    loadEncyclopediaArticle(id, CHRONICLES_CONTENT_POLICY, this.encAccess()).then((article) => {
      if (this.encLoading !== id) return;
      this.encLoading = null;
      const { open, page } = this.state.encyclopedia;
      if (!this.alive || !open || page.kind !== 'article' || page.id !== id) return;
      if (!article) { this.encFailed = id; this.render(); return; }
      const pages = paginateArticle(article, QUEST_ENCYCLOPEDIA_LAYOUT.pageBudget, ENCYCLOPEDIA_COPY.overview);
      this.encPages = { id, pages };
      this.encLibrary = this.encLibrarySession.update((value) => markRead(value, id, Date.now()));
      // An article opened at its start reopens where the reader stopped, on either platform.
      const share = progressOf(this.encLibrary, id);
      if (page.page === 0 && page.section < 0 && share > 0.02 && share < ENCYCLOPEDIA_FINISHED && pages.length > 1) {
        const at = Math.min(pages.length - 1, Math.round(share * (pages.length - 1)));
        this.dispatch({ type: 'encyclopedia', event: { type: 'replace', page: { kind: 'article', id, section: pages[at].section, page: at } } });
      } else this.render();
    }, () => {
      if (this.encLoading !== id) return;
      this.encLoading = null;
      const { open, page } = this.state.encyclopedia;
      if (this.alive && open && page.kind === 'article' && page.id === id) {
        this.encFailed = id;
        this.render();
      }
    });
    return null;
  }
  /** What the reader's story opens in the encyclopedia: the Year 12 articles once the Prologue has been watched. */
  private encAccess() { return encyclopediaAccess(hasWatchedPrologue(this.state.storyProgress)); }
  /** The catalogue for the reader's story; starts loading the Year 12 articles the first time they are opened. */
  private encCatalogue(): EncyclopediaCatalogue {
    const access = this.encAccess();
    const catalogue = getEncyclopedia(CHRONICLES_CONTENT_POLICY, access);
    if (CHRONICLES_CONTENT_POLICY.showUnapproved && access.prologue && catalogue === getEncyclopedia(CHRONICLES_CONTENT_POLICY) && !this.encUnlocking) {
      this.encUnlocking = true;
      unlockEncyclopedia(access).then(() => { if (this.alive) this.render(); }, () => { this.encUnlocking = false; });
    }
    return catalogue;
  }
  private encSearch(query: string) {
    const catalogue = this.encCatalogue();
    if (this.encQuick?.catalogue !== catalogue) {
      this.encQuick = { catalogue, index: createSearchIndex(catalogue.articles.map((item) => ({ id: item.id, title: item.title, headings: item.headings, summary: item.summary, text: '' }))) };
    }
    if (query.trim() && this.encFull?.catalogue !== catalogue && !this.encFullLoading) {
      this.encFullLoading = true;
      const access = catalogue === getEncyclopedia(CHRONICLES_CONTENT_POLICY) ? ENCYCLOPEDIA_LOCKED : this.encAccess();
      loadEncyclopediaCorpus(CHRONICLES_CONTENT_POLICY, access).then((articles) => {
        this.encFullLoading = false;
        this.encFull = { catalogue, index: createSearchIndex(articles.map((item) => ({ id: item.id, title: item.title, headings: item.headings, summary: item.summary, text: articleText(item) }))) };
        if (this.alive && this.state.encyclopedia.page.kind === 'search') this.render();
      }, () => { this.encFullLoading = false; });
    }
    const index = this.encFull?.catalogue === catalogue ? this.encFull.index : this.encQuick.index;
    return query.trim() ? index.search(query, { limit: 60, accept: catalogue.visible }) : [];
  }
  private renderEncyclopedia(): void {
    const enc = QUEST_ENCYCLOPEDIA_IDS;
    // The doors show only while they play (a reader shown again after a pause or on leaving XR has none).
    if (!this.encEntrance) this.display(QUEST_ENCYCLOPEDIA_ENTRANCE.ids.overlay, false);
    const state = this.state.encyclopedia, page = state.page;
    if (page.kind !== 'article' || page.id !== this.encFailed) this.encFailed = null;
    const catalogue = this.encCatalogue();
    // A new page opens on its own list, at the screenful holding where you are.
    const key = page.kind === 'article' ? `article:${page.id}` : page.kind === 'portal' || page.kind === 'category' ? `${page.kind}:${shelfOf(page, catalogue)}:${page.kind === 'category' ? page.category : ''}` : page.kind;
    const ctx: EncyclopediaContext = {
      catalogue, policy: CHRONICLES_CONTENT_POLICY, state, library: this.encLibrary,
      pages: page.kind === 'article' && catalogue.visible(page.id) ? this.encArticle(page.id) : null,
      failed: page.kind === 'article' && this.encFailed === page.id,
      hits: page.kind === 'search' ? this.encSearch(page.query) : [],
      sought: this.encSought,
    };
    // Persist a page turn once. An unrelated render must not rewrite a newer position.
    if (page.kind === 'article' && ctx.pages?.length) {
      const index = Math.min(page.page, ctx.pages.length - 1);
      const progressKey = page.id + ':' + index;
      if (this.encProgressKey !== progressKey) {
        this.encProgressKey = progressKey;
        const share = ctx.pages.length > 1 ? index / (ctx.pages.length - 1) : 1;
        this.encLibrary = this.encLibrarySession.update((value) => setEncyclopediaProgress(value, page.id, share));
      }
    } else this.encProgressKey = '';
    if (key !== this.encPageKey) {
      this.encPageKey = key;
      // A new page puts "Show on the shelf" down, and leaves the book it found behind.
      this.encShelfPick = false;
      if (!(page.kind === 'category' && this.encSought && catalogue.summary(this.encSought)?.category === page.category)) this.encSought = null;
      this.encMode = page.kind === 'search' && this.encMode === 'results' ? 'results' : defaultMode(page);
      this.encListPage = listPageFor(ctx, this.encMode);
    }
    const model = encyclopediaView({ ...ctx, library: this.encLibrary }, { mode: this.encMode, listPage: this.encListPage, shelfPick: this.encShelfPick });
    this.encListPage = model.listPage;
    const write = (id: string, value: string) => this.set(id, { text: asciiFold(value) });
    write(enc.crumb, model.crumb); write(enc.title, model.title); write(enc.meta, model.meta);
    write(enc.heading, model.heading); write(enc.text, model.text); write(enc.page, model.pageLabel);
    this.display(enc.prevPage, !!model.previousPage); this.display(enc.nextPage, !!model.nextPage);
    this.encPrev = model.previousPage; this.encNext = model.nextPage;
    this.display(enc.bookmark, !!model.bookmark);
    if (model.bookmark) write(`${enc.bookmark}_Label`, model.bookmark.label);
    // An article's game plays on the desktop screen in the headset; the title narrows to clear the control. Off an
    // article the same control is "Show on the shelf" (armed: "Pick a book", outlined).
    const titleAction = model.watch ?? model.shelf;
    this.encShelfOffered = !model.watch && !!model.shelf;
    this.display(enc.watch, !!titleAction);
    if (titleAction) {
      write(`${enc.watch}_Label`, titleAction.label);
      const armed = !!model.shelf?.on && !model.watch;
      this.set(enc.watch, { borderColor: armed ? MENU_THEME.colors.activeTab : '#6d5834', borderWidth: armed ? 2 : 1 });
    }
    const encLayout = QUEST_ENCYCLOPEDIA_LAYOUT;
    this.set(enc.title, { width: titleAction ? encLayout.right.width - encLayout.watch.width - encLayout.watch.gap : encLayout.right.width });
    this.display(enc.keypad, model.keypad); this.display(enc.listPane, !model.keypad);
    if (model.keypad) write(enc.query, `${ENCYCLOPEDIA_COPY.search}: ${model.query}_`);
    for (const mode of QUEST_ENCYCLOPEDIA_MODES) {
      const selected = mode === model.mode || (mode === 'search' && model.mode === 'results');
      this.set(enc.mode(mode), { borderColor: selected ? MENU_THEME.colors.activeTab : '#6d5834', borderWidth: selected ? 2 : 1 });
    }
    this.encSlots = [];
    for (let index = 0; index < QUEST_ENCYCLOPEDIA_LAYOUT.slots; index++) {
      const slot = model.slots[index];
      this.display(enc.slot(index), !!slot);
      this.encSlots.push(slot?.action ?? null);
      if (!slot) continue;
      write(`${enc.slot(index)}_Title`, slot.title); write(`${enc.slot(index)}_Detail`, slot.detail);
      this.set(enc.slot(index), { borderColor: slot.selected ? MENU_THEME.colors.activeTab : '#39352a', borderWidth: slot.selected ? 2 : 1 });
    }
    write(enc.listCount, model.listLabel);
    this.display(enc.listPrev, model.listPage > 0); this.display(enc.listNext, model.listPage < model.listPages - 1);
  }
  private renderChronicles(): void {
    const scene = this.state.chronicles, marked = chroniclesSelection(scene);
    for (const exhibit of CHRONICLE_EXHIBITS) {
      const tab = QUEST_CHRONICLE_IDS.tab(exhibit.id), selected = exhibit.id === scene.collection;
      this.display(QUEST_CHRONICLE_IDS.pane(exhibit.id), selected);
      this.set(`${tab}_Plate`, { opacity: selected ? 1 : 0 });
      this.set(`${tab}_Title`, { color: selected ? '#19120a' : '#c1bbac', opacity: selected ? 1 : .54 });
    }
    for (const item of QUEST_CHRONICLE_CONTROLS) {
      const control = QUEST_CHRONICLE_IDS.control(item), selected = item.id === marked;
      this.set(`${control}_Mark`, { opacity: selected ? 1 : 0 });
      this.setOptional(`${control}_Plate`, { opacity: selected ? .1 : 0 });
      this.setOptional(`${control}_Title`, { color: selected ? MENU_THEME.colors.modalHeading : MENU_THEME.colors.inactiveHeading });
    }
    // The record panel shows registry entries under the content policy, with the marker beside unapproved words.
    const entry = getOpenEntry(scene, CHRONICLES_CONTENT_POLICY);
    this.display(QUEST_CHRONICLE_IDS.record, !!entry);
    if (!entry) return;
    this.set(QUEST_CHRONICLE_IDS.record, { positionTop: entry.collection === 'contested' ? QUEST_CHRONICLE_LAYOUT.recordTop.atlas : QUEST_CHRONICLE_LAYOUT.recordTop[entry.collection] });
    const label = entry.label ? CHRONICLE_LABELS[entry.label] : undefined;
    this.text('Record_Label', label?.name ?? ''); this.text('Record_Meaning', label?.meaning ?? '');
    this.text('Record_Title', entry.title); this.text('Record_Body', entry.body);
    const marker = getCanonMarker(entry.canonStatus, CHRONICLES_CONTENT_POLICY);
    this.text(QUEST_CHRONICLE_IDS.recordMarker, marker ?? ''); this.display(QUEST_CHRONICLE_IDS.recordMarker, !!marker);
  }
  private settingsRows(category: SettingsCategory) {
    const audio=this.audio.status;
    return getQuestSettingsRows(category, this.preferences, this.trackingLabel(), { saved: this.preferencesPersisted, audio: audio.state, music:audio.musicState, nowPlaying:audio.nowPlaying, entered: this.state.entered, reducedMotion: this.motionReduced() });
  }
  private persistPreferences(): void {
    try { localStorage.setItem(QUEST_PREFERENCES_KEY, JSON.stringify(this.preferences)); this.preferencesPersisted = true; }
    catch { this.preferencesPersisted = false; }
  }
  private publishProjectedSettings(): void {
    const old = this.projectedSnapshot;
    const immersiveLibrary = immersiveLibraryActive(!!this.library?.ready, this.state.entered);
    if (old.preferences === this.preferences && old.saved === this.preferencesPersisted && old.input === this.projectedInput && old.playing === this.embeddedInVR && old.paused === this.state.paused && old.immersiveLibrary === immersiveLibrary) return;
    this.projectedSnapshot = { preferences: this.preferences, saved: this.preferencesPersisted, input: this.projectedInput, playing: this.embeddedInVR, paused: this.state.paused, immersiveLibrary };
    for (const listener of this.projectedListeners) listener();
  }
  private applyProjectedPreferences(next: QuestPreferences): void {
    const previous = this.preferences, locale = next.locale;
    this.preferences = { ...next, locale: previous.locale };
    this.persistPreferences();
    this.applyComfort();
    if (previous.panelDistance !== next.panelDistance || previous.panelHeight !== next.panelHeight || previous.posture !== next.posture) this.recenter();
    if (locale !== previous.locale) void this.changeLocale(locale);
    this.render();
  }
  private syncAudio(): void {
    // configure() republishes the audio status, which redraws the audio rows and the state component; it runs only
    // when the preferences change, not on every redraw (Q-16).
    if (this.configuredPreferences !== this.preferences) { this.configuredPreferences = this.preferences; this.audio.configure(this.preferences); }
    this.audio.setSuspended(this.exiting || this.state.paused || this.desktopScreenShown() || this.embeddedInVR || document.hidden || this.state.introduced && !this.state.entered);
  }
  private musicNoticeAllowed():boolean{
    const policy=this.musicNoticePolicy;
    policy.screen=this.state.screen;policy.paused=this.state.paused;policy.modal=!!this.state.modal||!!this.showcase?.hasModal;
    policy.hidden=document.hidden||this.entering||this.exiting;
    policy.loading=this.loadingHero||this.legacyLoad==='loading'||this.showcaseLoad==='loading';
    policy.legacySafe=this.legacy?.musicNoticeSafe===true;
    return questMusicNoticeSafe(policy);
  }
  private audioChanged(status:MenuAudioStatus):void{
    if(!this.alive)return;
    this.musicNotice.observe(status,this.musicNoticeAllowed());
    if(this.nowPlayingPanel&&(this.state.screen==='legacy')!==this.nowPlayingVillage)this.placeMusicNotice();
    this.syncMusicNotice(0);
    const notice=this.musicNotice.current;
    const attempt=notice?.sequence??status.nowPlaying?.sequence??0;
    // Preload only the tiny notice while the real streaming transport loads;
    // no MP3 is fetched/decoded by AssetManager. A late UI result still cannot
    // revive an expired/unsafe sequence.
    const preparing=this.musicNoticeAllowed()&&(status.musicState==='loading'||status.musicState==='playing');
    if((notice||preparing)&&!this.nowPlayingPanel&&!this.nowPlayingLoading&&this.nowPlayingAttempt!==attempt){
      this.nowPlayingLoading=true;this.nowPlayingAttempt=attempt;this.nowPlayingError='';
      void QuestNowPlayingPanel.create(this.world).then(panel=>{
        if(!this.alive){panel.dispose();return;}
        this.nowPlayingLoading=false;this.nowPlayingPanel=panel;this.nowPlayingVillage=this.state.screen==='legacy';
        this.placeMusicNotice();this.syncMusicNotice(0);
      }).catch((error:unknown)=>{
        if(!this.alive)return;this.nowPlayingLoading=false;this.nowPlayingError='The music notice could not be displayed.';
        console.warn('[Music] Now Playing notice could not be displayed.',error);
      });
    }
    // Media events refresh actual status without render()->configure()->event
    // recursion or making network/media completion a navigation dependency.
    if(this.state.screen==='settings'&&this.state.settingsCategory==='audio')this.renderSettings('audio');
    this.writeState();
  }
  private syncMusicNotice(delta:number):void{
    if(!this.musicNoticeAllowed())this.musicNotice.hide();
    const opacity=this.musicNotice.advance(delta,!this.preferences.motion||this.reducedMotion.matches);
    this.nowPlayingPanel?.show(this.musicNotice.current,opacity);
  }
  private placeMusicNotice():void{
    this.nowPlayingVillage=this.state.screen==='legacy';
    const p=this.preferences;
    this.nowPlayingPanel?.place({posture:p.posture,textScale:p.textScale,panelDistance:p.panelDistance,panelHeight:QUEST_PANEL_HEIGHT_OFFSETS[p.panelHeight]},this.nowPlayingVillage);
  }
  private adjustSetting(index: number, direction: 1 | -1 = 1): void {
    if (this.state.modal || this.state.paused || !this.state.settingsCategory) return;
    const row = this.settingsRows(this.state.settingsCategory)[index];
    if (!row) return;
    this.settingsIndex = index;
    if (row.action === 'recenter') this.recenter();
    else if (row.action === 'pause-resume') this.dispatch({ type: 'pause', reason: 'Take your time. Your place is kept.' });
    else if (row.action === 'exit-vr') void this.exit();
    else if (row.action === 'save-preferences') this.persistPreferences();
    else if(row.action==='next-track'){void this.audio.unlock();this.audio.nextTrack();}
    else if (row.action === 'play-credits') this.dispatch({ type: 'credits-film', event: { type: 'open' } });
    // Play the opening: the whole film on the film screen, started by this pinch; it returns to Credits.
    else if (row.action === 'play-opening') this.dispatch({ type: 'opening', event: { type: 'open', cut: 'full', origin: 'credits' } });
    void this.audio.unlock().then(() => {
      if (!this.alive) return;
      this.audio.play(row.action === 'test-audio' ? 'confirm' : 'select');
    });
    const before = this.preferences;
    const next = adjustQuestPreference(before, row.id, direction);
    if (before.locale !== next.locale) { void this.changeLocale(next.locale); return; }
    this.preferences = next;
    if (before !== this.preferences) {
      this.persistPreferences();
      this.applyComfort();
      if (before.panelDistance !== this.preferences.panelDistance || before.panelHeight !== this.preferences.panelHeight || before.posture !== this.preferences.posture) this.recenter();
    }
    this.render();
  }
  private async changeLocale(locale: Locale): Promise<void> {
    const request = ++this.localeRequest;
    this.sessionStatus = 'Preparing language...';
    try {
      const families = await prepareQuestLocaleFont(locale, new URL(import.meta.env.BASE_URL, APP_BASE).href);
      if (!this.alive || request !== this.localeRequest) return;
      applyQuestLocaleFont(this.panel, locale, families);
      this.preferences = { ...this.preferences, locale };
      this.persistPreferences(); this.sessionStatus = ''; this.render();
    } catch (error) {
      if (!this.alive || request !== this.localeRequest) return;
      console.warn('[Menu] Language could not load.', error);
      this.sessionStatus = 'Language could not load. Try again.'; this.render();
    }
  }
  private applyComfort(): void {
    this.placeMusicNotice();
    // Enlarge the entire desktop design uniformly. A35-unit detail row is
    // physically hand-sized without altering the approved visual proportions.
    this.menuObject.scale.setScalar(QUEST_UI_LAYOUT.authoredScale * this.preferences.textScale / 100);
    const height = QUEST_PANEL_HEIGHT_OFFSETS[this.preferences.panelHeight];
    this.menuObject.position.set(0, (this.preferences.posture === 'seated' ? -.12 : -.2) + height, -this.preferences.panelDistance);
    if (this.cinema) {
      // The cinema: while a film plays, the panel (and the film screen on it) moves back to CINEMA.distance and grows
      // by CINEMA.scale, so the picture is about 3.2 m wide at 3 m with its centre at eye level. Its Skip and status row
      // grow with it, so they keep about their hand-sized angle. The sorcerer and the atmosphere step out (render).
      const cinemaScale = QUEST_UI_LAYOUT.authoredScale * CINEMA.scale;
      const filmCentre = (QUEST_UI_LAYOUT.height / 2 - (QUEST_FILM_LAYOUT.screen.y + QUEST_FILM_LAYOUT.screen.height / 2)) / 100 * cinemaScale;
      this.menuObject.scale.setScalar(cinemaScale);
      this.menuObject.position.set(0, CINEMA.eyeOffset[this.preferences.posture] - (this.desktopScreen?.showingFilm ? 0 : filmCentre), -CINEMA.distance);
    }
    // 1.25 m behind the panel: at 0.85 his outstretched arm reached past the panel and was drawn over the Online Duel
    // card; on desktop the cards sit in front of him (the menu is drawn over the creature).
    this.heroAnchor.position.z = -this.preferences.panelDistance - SORCERER_BEHIND_PANEL;
    this.atmosphereObject.position.set(0, this.preferences.posture === 'seated' ? -.12 : -.2, -this.preferences.panelDistance - .85);
    this.atmosphereObject.scale.setScalar(.22 * this.preferences.textScale / 100);
    // While the archive is open the panel keeps the control-surface pose instead.
    this.chronicles.comfort();
    this.world.renderer.xr.setFoveation({ low: 1, medium: .5, high: 0 }[this.preferences.quality]);
    this.legacy?.setComfort({
      quality: this.preferences.quality, posture: this.preferences.posture, textScale: this.preferences.textScale,
      panelDistance: this.preferences.panelDistance, panelHeight: height,
      reducedMotion: !this.preferences.motion || this.reducedMotion.matches,
    });
    this.showcase?.setComfort({
      quality: this.preferences.quality, posture: this.preferences.posture, textScale: this.preferences.textScale,
      panelDistance: this.preferences.panelDistance, panelHeight: height,
      reducedMotion: !this.preferences.motion || this.reducedMotion.matches,
    });
    if (!this.world.renderer.xr.isPresenting) this.world.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5) * { low: .75, medium: 1, high: 1.15 }[this.preferences.quality]);
  }
  private recenter(now = false): void {
    // In Chronicles the archive re-places the panel and the room under its fade.
    if (!now && this.chronicles.recenter(() => this.recenter(true))) return;
    this.player.head.updateWorldMatrix(true, false);
    this.player.head.getWorldPosition(this.headPosition);
    this.player.head.getWorldQuaternion(this.headRotation);
    this.headDirection.set(0, 0, -1).applyQuaternion(this.headRotation);
    if (this.headDirection.x * this.headDirection.x + this.headDirection.z * this.headDirection.z < .001) return;
    this.anchor.position.copy(this.headPosition);
    this.anchor.rotation.set(0, Math.atan2(-this.headDirection.x, -this.headDirection.z), 0);
    this.legacy?.placeAnchor(this.anchor.position, this.anchor.rotation.y, true);
    this.placeLibrary();
    this.applyComfort();
  }
  /** Writes one state field only when it differs from what the component holds (Q-16): other writers stay correct. */
  private putState(key: keyof typeof CrownfallQuestState.schema, value: string | number | boolean): void {
    if (this.stateEntity.getValue(CrownfallQuestState, key) !== value) this.stateEntity.setValue(CrownfallQuestState, key, value as never);
  }
  private writeState(): void {
    const s = this.state;
    this.putState('screen', s.screen); this.putState('modal', s.modal || '');
    this.putState('category', s.settingsCategory || ''); this.putState('entered', s.entered);
    this.putState('paused', s.paused); this.putState('pauseReason', s.pauseReason);
    this.putState('visitStep', s.visitStep); this.putState('visitComplete', s.visitComplete);
    this.putState('chapterIndex', s.chapterIndex); this.putState('arenaIndex', s.arenaIndex);
    this.putState('quality', this.preferences.quality); this.putState('textScale', this.preferences.textScale);
    this.putState('locale', this.preferences.locale);
    this.putState('panelDistance', this.preferences.panelDistance); this.putState('posture', this.preferences.posture);
    this.putState('panelHeight', this.preferences.panelHeight);
    this.putState('legacyLoad', this.legacyLoad === 'idle' ? '' : this.legacyLoad);
    this.putState('motion', this.preferences.motion);
    this.putState('showHints', this.preferences.showHints); this.putState('contrast', this.preferences.contrast);
    this.putState('volume', this.preferences.volume); this.putState('musicVolume', this.preferences.musicVolume); this.putState('sfxVolume', this.preferences.sfxVolume);
    this.putState('music', this.preferences.music); this.putState('soundEffects', this.preferences.soundEffects);
    this.putState('spatialSound', this.preferences.spatialSound);
    const audio = this.audio.status;
    this.putState('audioState', audio.state); this.putState('audioPlaying', audio.musicPlaying);
    this.putState('creditsFilm', s.creditsFilm.phase); this.putState('creditsFilmNotice', s.creditsFilm.notice || '');
    this.putState('creditsFilmScreen', this.film?.kind === 'credits' && this.film.mesh.visible);
    this.putState('openingFilm', s.opening.phase); this.putState('openingNotice', s.opening.notice || '');
    this.putState('openingCut', openingFilmIsOpen(s.opening) ? s.opening.cut : '');
    this.putState('openingOrigin', openingFilmIsOpen(s.opening) ? s.opening.origin : '');
    this.putState('openingScreen', this.film?.kind === 'opening' && this.film.mesh.visible);
    this.putState('openingSeen', this.openingRecorded);
    this.putState('settingsSaved', this.preferencesPersisted);
    this.putState('settingsStatus', this.preferencesPersisted ? SETTINGS_STORAGE_COPY.saved : SETTINGS_STORAGE_COPY.session);
    this.putState('handsTracked', this.leftTracked || this.rightTracked);
    this.putState('leftTracked', this.leftTracked); this.putState('rightTracked', this.rightTracked);
    this.putState('modelReady', !!this.hero);
    this.putState('playMode', s.playMode);
    const group = s.screen === 'settings' ? 'settings' : s.screen === 'chapters' ? 'chapters' : s.screen === 'showcase' || s.screen === 'arenas' || s.screen === 'library' ? 'showcase' : s.screen === 'play' || s.screen === 'match-setup' ? 'play' : 'home';
    // Chronicles reports its open record's control, then a focused nation's, or its collection tab.
    const marked = s.screen === 'chronicles' ? chroniclesSelection(s.chronicles) : null;
    const record = marked ? getChronicleRecord(marked) : undefined;
    this.putState('selectedControl', s.screen === 'chronicles' ? record ? QUEST_CHRONICLE_IDS.control(record) : QUEST_CHRONICLE_IDS.tab(s.chronicles.collection)
      : this.showcase?.selection || (s.screen === 'settings' && s.settingsCategory ? `Setting_${this.settingsIndex}` : this.selected[group]));
  }

  // Browser preview only: a desktop window cannot look around the archive, so
  // while it is presented the camera tilts down to the monument, turns toward
  // the control surface and widens. In XR the head is the camera and nothing moves.
  private framePreview(delta: number, motion: boolean): void {
    if (this.state.entered) { this.previewView = 0; this.previewBase = null; return; }
    const target = this.state.screen === 'chronicles' && this.chronicles.presenting ? 1 : 0;
    if (target === this.previewView) return;
    const camera = this.world.camera;
    this.previewBase ??= { fov: camera.fov, quaternion: camera.quaternion.clone() };
    this.previewView = motion ? Math.max(0, Math.min(1, this.previewView + Math.sign(target - this.previewView) * delta / PREVIEW_FRAMING.seconds)) : target;
    const t = this.previewView * this.previewView * (3 - 2 * this.previewView);
    camera.fov = this.previewBase.fov + (PREVIEW_FRAMING.fov - this.previewBase.fov) * t;
    camera.quaternion.copy(this.previewTurn.setFromAxisAngle(PREVIEW_UP, PREVIEW_FRAMING.turn * t)).multiply(this.previewBase.quaternion)
      .multiply(this.previewTilt.setFromAxisAngle(PREVIEW_AXIS, PREVIEW_FRAMING.tilt * t));
    camera.updateProjectionMatrix();
    if (this.previewView === 0) this.previewBase = null;
  }

  private onVisibility(visibility: VisibilityState): void {
    if (visibility === VisibilityState.Visible) {
      if (!this.state.entered) {
        this.lastHandTime = performance.now(); this.needRecenter = true;
        // The first entry of a page visit starts Crownfall: the whole opening on a first start, the
        // title sequence afterwards, nothing with reduced motion. It waits for a Begin pinch.
        this.dispatch({ type: 'enter', firstVisit: !visitCompleted(), opening: { seen: openingSeen(menuStorage()), reducedMotion: this.motionReduced() } });
      }
    } else if (visibility === VisibilityState.NonImmersive) {
      if (this.state.entered) this.dispatch({ type: 'exit' });
      this.leftTracked = false; this.rightTracked = false; this.render();
    } else if (this.state.entered) {
      this.dispatch({ type: 'pause', reason: 'Your headset paused the visit. Select Resume when you are ready.' });
    }
  }
  private onHandsFrame(frame: XRFrame): void {
    const space = this.world.xrReferenceSpace, session = this.world.xrSession;
    if (!space || !session || !this.state.entered) return;
    if (this.needRecenter && frame.getViewerPose(space)) { this.needRecenter = false; this.recenter(); }
    // Each look asks for a joint pose per hand (new objects); the pause threshold is 750 ms, so 100 ms apart is enough.
    const now = performance.now();
    if (now - this.handsPolledAt < 100) return;
    this.handsPolledAt = now;
    let left = false, right = false, controller = false;
    for (const source of session.inputSources) {
      const wrist = source.hand?.get('wrist');
      if (wrist) {
        if (!frame.getJointPose?.(wrist, space)) continue;
        if (source.handedness === 'left') left = true; else right = true;
      } else if (source.gripSpace && frame.getPose(source.gripSpace, space)) controller = true;
    }
    // A tracked controller is a player present too (Q-02): someone holding controllers has no tracked hands at all.
    if (left || right || controller) this.lastHandTime = now;
    const input: VrMenuInput = controller ? 'controllers' : 'hands';
    if (input !== this.projectedInput) {
      this.projectedInput = input;
      this.publishProjectedSettings();
    }
    if (left !== this.leftTracked || right !== this.rightTracked) {
      this.leftTracked = left; this.rightTracked = right; this.renderTracking();
    }
    // A film keeps playing with no hand in view (Q-02): hands are naturally lowered to watch one.
    const watching = openingFilmIsOpen(this.state.opening) || creditsFilmIsOpen(this.state.creditsFilm) || !!this.desktopScreen?.showingFilm;
    if (!left && !right && !controller && !watching && now - this.lastHandTime > 750 && !this.state.paused) {
      this.dispatch({ type: 'pause', reason: 'Bring a hand into view, then select Resume. Your place is kept.' });
    }
  }
  /** [vr-mr] `requested`: the key art's choice (remembered); the in-panel Enter VR uses the remembered one. */
  private async enter(requested?: XrDisplayMode): Promise<void> {
    if (this.entering || this.state.entered) return;
    if (!this.canEnter && !(requested === 'mr' && this.canEnterMR)) { this.browserStatus('Open this version in a headset browser with hand tracking. You can still preview the room here.'); return; }
    const mode = resolveXrDisplayMode(requested ?? readXrDisplayMode(menuStorage()), this.canEnterMR);
    if (requested) saveXrDisplayMode(menuStorage(), mode);
    this.sessionStatus = ''; this.entering = true; this.render();
    // IWSDK never throws for a refused session (Q-01): the outcome is read from the session once the request settles.
    try {
      if (await launchXrSession(this.world, { xr: questLaunchOptions(mode) }) === 'refused') this.browserStatus(mode === 'mr' ? 'Mixed Reality could not start. Allow passthrough in your headset browser and try again, or choose Enter VR.' : 'VR could not start. Allow hand tracking in your headset browser and try again.');
    } finally { this.entering = false; if (this.alive) this.render(); }
  }
  private async exit(): Promise<void> {
    if (this.exiting) return;
    this.exiting = true; this.sessionStatus = 'Leaving VR...';
    try {
      this.render();
      // Halt playback before awaiting the headset's asynchronous exit acknowledgement.
      this.showcase?.suspend();
      // exitXR() returns before the session has ended (Q-01); ending the session itself is awaited.
      try { await endXrSession(this.world); }
      catch {
        // An ended-session acknowledgement can reject after XR has already left.
        // The observed session state determines whether Exit actually failed.
        if (this.world.renderer.xr.isPresenting && this.state.entered) {
          this.sessionStatus = 'Exit did not finish. Try Exit VR again.';
          this.browserStatus(this.sessionStatus);
          return;
        }
      }
      if (this.state.entered) this.dispatch({ type: 'exit' });
      this.sessionStatus = '';
      this.browserStatus('Your place is kept. Enter VR again to continue.');
    } finally {
      // A throw on the way (a Showcase that cannot suspend) must not leave Exit ignored for good.
      this.exiting = false;
      if (this.alive) this.render();
    }
  }
  private browserStatus(message: string): void {
    const status = document.getElementById('quest-status'); if (status) status.textContent = translate(message, this.preferences.locale);
  }
  private async loadHero(): Promise<void> {
    if (this.loadingHero || this.hero) return;
    this.loadingHero = true; this.modelFailed = false; this.heroStatus = 'The sorcerer is arriving. The menu is ready.';
    this.renderStatus();
    this.display('Btn_RetryCreature', false);
    AssetManager.loadingManager.setURLModifier(url => {
      const name = new URL(url, APP_BASE).pathname.split('/').pop();
      return name && ['draco_wasm_wrapper.js', 'draco_decoder.wasm', 'draco_decoder.js'].includes(name)
        ? publicUrl(`decoders/draco/${name}`) : url;
    });
    try {
      await AssetManager.loadGLTFById('sorcerer');
      if (!this.alive) return;
      const gltf = AssetManager.getGLTF('sorcerer');
      if (!gltf) throw new Error('Sorcerer is unavailable');
      const model = gltf.scene, bounds = new Box3().setFromObject(model);
      const size = bounds.getSize(new Vector3()), center = bounds.getCenter(new Vector3());
      if (!Number.isFinite(size.y) || size.y <= 0) throw new Error('Invalid sorcerer bounds');
      const scale = 2.8 / size.y;
      model.scale.multiplyScalar(scale);
      model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
      const idle = gltf.animations.find(clip => /^idle$/i.test(clip.name));
      if (!idle) throw new Error('Sorcerer Idle is missing');
      this.hero = this.world.createTransformEntity(model, { parent: this.world.requireSceneEntity('sorcerer-anchor') });
      model.name = 'Crownfall Sorcerer';
      model.visible = !this.chronicles.open;
      this.mixer = new AnimationMixer(model);
      this.mixer.clipAction(idle).setLoop(LoopRepeat, Infinity).setEffectiveTimeScale(1).play();
      this.heroStatus = 'Crownfall / menu and arena preview';
      this.renderStatus();
      this.writeState();
    } catch (error) {
      console.error('[Crownfall] The sorcerer could not load.', error);
      if (!this.alive) return;
      this.modelFailed = true;
      this.heroStatus = 'The sorcerer could not load. You can keep exploring or retry.';
      this.renderStatus();
      this.display('Btn_RetryCreature', true);
    } finally { this.loadingHero = false; }
  }
  private projectedControllerInput(delta: number): void {
    const sources = this.world.xrSession?.inputSources;
    if (!sources || !this.desktopScreenShown()) { this.projectedKeys = ''; return; }
    let keys = '';
    for (const source of sources) {
      const pad = source.gamepad;
      if (source.hand || !pad || pad.mapping !== 'xr-standard') continue;
      if (source.handedness === 'left') {
        const x = pad.axes[2] ?? 0, y = pad.axes[3] ?? 0;
        if (Math.max(Math.abs(x), Math.abs(y)) > .6) keys += Math.abs(x) > Math.abs(y) ? x < 0 ? 'l' : 'r' : y < 0 ? 'u' : 'd';
        if (pad.buttons[4]?.pressed) keys += 'p';
      } else if (source.handedness === 'right') {
        if (pad.buttons[4]?.pressed) keys += 'n';
        if (pad.buttons[5]?.pressed) keys += 'b';
        const scroll = pad.axes[3] ?? 0;
        if (Math.abs(scroll) > .25) {
          const reading = document.querySelector<HTMLElement>('#root .chronicles-record, #root .settings-detail-list');
          reading?.scrollBy(0, scroll * Math.min(.05, delta) * 520);
        }
      }
    }
    const previous = this.projectedKeys;
    if (previous === keys) return;
    this.projectedKeys = keys;
    for (const key of keys) {
      if (previous.includes(key)) continue;
      const code = PROJECTED_CONTROLLER_KEYS[key];
      const target = document.querySelector('#root dialog:modal') ?? document.querySelector('#root .menu-shell') ?? document.body;
      target.dispatchEvent(new KeyboardEvent('keydown', { key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code, code, bubbles: true, cancelable: true }));
    }
  }
  update(delta: number, time: number): void {
    this.updateLessons(delta); // [game-lessons]
    this.projectedControllerInput(delta);
    this.syncMusicNotice(delta);
    this.refreshFilm(delta);
    this.inkReveal?.update(delta);
    if (!this.preferences.motion || this.reducedMotion.matches) this.inkReveal?.cancel();
    if (this.outgoingView) {
      // A transform and an opacity per frame, no layout property (Q-17).
      this.transitionTime += delta;
      const step = viewTransitionStep(this.transitionTime);
      this.set(this.activeView!, VIEW_FADE_IN[step]);
      this.set(this.outgoingView, VIEW_FADE_OUT[step]);
      if (step === VIEW_TRANSITION_STEPS || !this.preferences.motion || this.reducedMotion.matches) this.finishTransition();
    }
    // [chronicles] The library's doors, on the performance clock; an exit's closed doors go once the reader's view has.
    if (this.encEntrance) this.driveEncEntrance(performance.now());
    if (this.encDoorsLinger && !this.outgoingView) { this.encDoorsLinger = false; this.display(QUEST_ENCYCLOPEDIA_ENTRANCE.ids.overlay, false); }
    this.showcase?.update(delta);
    const motion = this.preferences.motion && !this.reducedMotion.matches;
    const paused = this.state.paused || document.hidden;
    // Finish archive exit fades even if Legacy or Showcase takes over the menu.
    this.chronicles.update(delta, motion && !paused);
    this.updateLibrary(delta, motion && !paused);
    this.framePreview(delta, motion);
    // One render loop at a time: the hidden sorcerer and atmosphere stop while My Legacy is shown.
    if (!this.menuShown) { this.legacy?.update(delta, time); return; }
    if (!this.heroAnchor.visible) return;
    // While the archive is open it is the only moving thing: the atmosphere
    // holds still out of sight and the hidden sorcerer stops animating. Both
    // return when the room closes, at the black point of the exit fade.
    const archive = this.chronicles.open;
    // Behind a film the 80,000-triangle sorcerer and the blended layers would be drawn at a fifth of their light while
    // the video uploads, so they are hidden; behind a dialog they hold still (Q-06).
    const covered = archive || this.filmCovering || this.libraryBackdropHidden;
    const held = paused || covered || this.dialogOver;
    if (motion && !held) this.atmosphereTime += delta;
    this.atmosphere.update(this.atmosphereTime, motion, held, this.preferences.quality, this.library ? this.libraryDim : this.sceneDim, this.sceneTint);
    this.atmosphereObject.visible = !covered;
    if (this.hero?.object3D) this.hero.object3D.visible = !covered;
    this.mixedRealityMenu.sync(this.world.xrSession, this.hero?.object3D); // [vr-mr] the backdrop stands down over passthrough
    if (!this.mixer || held || !motion) return;
    this.activeTime += delta;
    this.mixer.update(delta);
    this.heroAnchor.rotation.y = -.47 + Math.sin(this.activeTime * .22) * .018;
    this.heroAnchor.position.y = -2.08 + Math.sin(this.activeTime * .6) * .012;
    this.observationTime += delta;
    if (this.observationTime >= .25) {
      this.observationTime = 0;
      this.stateEntity.setValue(CrownfallQuestState, 'animationTime', this.mixer.time);
    }
  }
}
