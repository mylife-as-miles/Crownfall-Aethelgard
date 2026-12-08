import { EMPTY_STORY_PROGRESS, completePrologue, hasWatchedPrologue, storyChapters, type StoryProgress } from '../../shared/menu/story-progress';
import { canUnwind, createChroniclesScene, reduceChroniclesScene } from "../../shared/chronicles/scene-state";
import { CHRONICLES_CONTENT_POLICY } from "../../shared/chronicles/status";
import { encyclopediaAccess, getEncyclopedia } from "../../shared/chronicles/encyclopedia/catalogue";
import { createEncyclopediaState, reduceEncyclopedia } from "../../shared/chronicles/encyclopedia/navigation";
import type { EncyclopediaEvent, EncyclopediaState } from "../../shared/chronicles/encyclopedia/navigation";
import type { ChronicleCollectionId, ChroniclesFocus, ChroniclesLoad, ChroniclesSceneEvent, ChroniclesSceneState } from "../../shared/chronicles/types";
import { ARENAS, CHAPTERS, HOME_CONTENT, PLAY_CARDS, SETTINGS_CATEGORIES } from "../../shared/menu/content";
import type { HomeTileAction, MenuPanel, PlayCardId, SettingsCategory, ShowcaseView } from "../../shared/menu/types";
import { AUDIO_SETTINGS_COPY, DEFAULT_MENU_AUDIO_PREFERENCES, normalizeMenuAudioPreferences } from "../../shared/menu/audio";
import type { MenuAudioStatus } from "../../shared/menu/audio";
import { NOW_PLAYING_COPY } from '../../shared/menu/soundtrack';
import { SETTINGS_LICENSE_COPY, SETTINGS_STORAGE_COPY, STEAM_AUDIO_CREDIT } from "../../shared/menu/settings";
import { normalizeLocale, SUPPORTED_LOCALES, translate } from "../../shared/menu/localization";
import { DEFAULT_VIOLENCE_INTENSITY, VIOLENCE_COPY, cycleViolenceIntensity, normalizeViolenceIntensity, violenceIntensityRow } from "../../shared/menu/violence";
import { CREDITS_FILM_CLOSED, creditsFilmIsOpen, creditsFilmRow, reduceCreditsFilm } from "../../shared/menu/credits-film";
import type { CreditsFilmEvent, CreditsFilmState } from "../../shared/menu/credits-film";
import { OPENING_FILM_CLOSED, ealdholtFromLegacy, ealdholtOpeningClosed, markEaldholtOpeningSeen, markOpeningSeen, openingAtStartup, openingFilmIsOpen, openingFilmRow, openingStartupFinished, prologueFinished, prologueFromChapters, reduceOpeningFilm } from "../../shared/menu/opening-film";
import type { OpeningFilmEvent, OpeningFilmState, OpeningStorage } from "../../shared/menu/opening-film";
import type { PlayMode } from '../../shared/play/match';
import type { VrMenuPreferences } from '../../shared/play/embedded-vr-menu';

export type QuestPreferences = VrMenuPreferences;

export const QUEST_PREFERENCES_KEY = "crownfall.quest.preferences";
export const DEFAULT_QUEST_PREFERENCES: Readonly<QuestPreferences> = Object.freeze({
  locale: "en",
  motion: true, quality: "medium", showHints: true, textScale: 100,
  panelDistance: 1.5, panelHeight: "middle", posture: "seated", contrast: "standard",
  violence: DEFAULT_VIOLENCE_INTENSITY, subtitles: true, subtitleSize: "medium", ...DEFAULT_MENU_AUDIO_PREFERENCES,
});

const QUALITY = ["low", "medium", "high"] as const;
const TEXT_SCALE = [100, 125, 150] as const;
const PANEL_DISTANCE = [1.2, 1.5, 1.8] as const;
const PANEL_HEIGHT = ["lower", "middle", "higher"] as const;
/** Vertical offset, in metres, that each Menu Height applies to the menu and the My Legacy reading panel. */
export const QUEST_PANEL_HEIGHT_OFFSETS: Readonly<Record<QuestPreferences["panelHeight"], number>> = { lower: -0.08, middle: 0, higher: 0.08 };
const POSTURE = ["seated", "standing"] as const;
const CONTRAST = ["standard", "high"] as const;

function member<T extends string | number>(values: readonly T[], value: unknown, fallback: T): T {
  return values.includes(value as T) ? value as T : fallback;
}

export function normalizeQuestPreferences(value: unknown): QuestPreferences {
  const p = value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
  return {
    ...normalizeMenuAudioPreferences(p),
    locale: normalizeLocale(p.locale),
    motion: typeof p.motion === "boolean" ? p.motion : DEFAULT_QUEST_PREFERENCES.motion,
    quality: member(QUALITY, p.quality, DEFAULT_QUEST_PREFERENCES.quality),
    showHints: typeof p.showHints === "boolean" ? p.showHints : DEFAULT_QUEST_PREFERENCES.showHints,
    textScale: member(TEXT_SCALE, p.textScale, DEFAULT_QUEST_PREFERENCES.textScale),
    panelDistance: member(PANEL_DISTANCE, p.panelDistance, DEFAULT_QUEST_PREFERENCES.panelDistance),
    panelHeight: member(PANEL_HEIGHT, p.panelHeight, DEFAULT_QUEST_PREFERENCES.panelHeight),
    posture: member(POSTURE, p.posture, DEFAULT_QUEST_PREFERENCES.posture),
    contrast: member(CONTRAST, p.contrast, DEFAULT_QUEST_PREFERENCES.contrast),
    violence: normalizeViolenceIntensity(p.violence),
    subtitles: typeof p.subtitles === "boolean" ? p.subtitles : DEFAULT_QUEST_PREFERENCES.subtitles,
    subtitleSize: member(["small", "medium", "large"], p.subtitleSize, DEFAULT_QUEST_PREFERENCES.subtitleSize),
  };
}

export type QuestNavigationScreen = "home" | "play" | "showcase" | "settings";
/** "legacy" is the immersive My Legacy destination opened from the Home tile. */
export type QuestScreen = QuestNavigationScreen | "chapters" | "arenas" | "library" | "onboarding" | "visit" | "pause" | "legacy" | "chronicles" | "match-setup";
type ContentScreen = Exclude<QuestScreen, "pause">;
type ShowcaseOrigin = "home" | "play" | "chapters" | "settings";

export interface QuestState {
  screen: QuestScreen;
  previousScreen: ContentScreen;
  modal: MenuPanel | 'reset-settings';
  chapterIndex: number;
  arenaIndex: number;
  playMode: PlayMode | 'online-duel';
  library: "battles" | "replays";
  settingsCategory: SettingsCategory | null;
  visitStep: number;
  visitComplete: boolean;
  paused: boolean;
  pauseReason: string;
  entered: boolean;
  /** Onboarding appears on the first immersive entry of a page visit only, so re-entry keeps the current place. */
  introduced: boolean;
  /** Origins survive pause without overloading its previousScreen snapshot. */
  showcaseOrigin: ShowcaseOrigin;
  settingsOrigin: "home" | "play";
  /** The shared Chronicles scene state, kept through pause; the Home tile opens a new one at the Atlas. */
  chronicles: ChroniclesSceneState;
  /** The encyclopedia over Chronicles: open or not, the page and its history. */
  encyclopedia: EncyclopediaState;
  /** The end-credits film over the Credits page, kept (paused) through Pause. */
  creditsFilm: CreditsFilmState;
  /**
   * The story film on the film screen: the opening at the first immersive entry
   * of a page visit (the whole film on a first start, the title sequence
   * afterwards) or replayed from Credits, or the Story-mode prologue from the
   * Prologue entry in Chapters. Never open together with the end-credits film;
   * kept through Pause.
   */
  opening: OpeningFilmState;
  storyProgress: StoryProgress;
}

/** Detail ownership survives Pause, while simulation permission always follows the immersive session. */
export function questShowcaseRoute(state: QuestState): "arenas" | "battles" | "replays" | null {
  const screen = state.paused ? state.previousScreen : state.screen;
  return screen === "arenas" ? "arenas" : screen === "library" ? state.library : null;
}

/**
 * Where a failed Showcase download leaves the visit (Q-13): off the Showcase route it changes nothing, so a failure
 * that lands while the player is paused on Home or in My Legacy does not move them; on the route it leaves to Home
 * when paused, or back out of the Showcase screen.
 */
export function questShowcaseFailureExit(state: QuestState): "pause-home" | "back" | null {
  if (questShowcaseRoute(state) === null) return null;
  return state.paused ? "pause-home" : "back";
}

export function questShowcaseCanRun(state: QuestState, hidden = false): boolean {
  return questShowcaseRoute(state) !== null && state.entered && !state.paused && !state.modal && !hidden;
}


export type QuestEvent =
  | { type: "nav"; screen: QuestNavigationScreen }
  /** The encyclopedia over Chronicles, through the shared browsing reducer. */
  | { type: "encyclopedia"; event: EncyclopediaEvent }
  /**
   * film: play the House Ealdholt opening before My Legacy. The adapter decides, from the shared
   * ealdholtOpeningShouldPlay, on the first visit to My Legacy; the pinch on the tile is its gesture.
   */
  | { type: "home"; panel: HomeTileAction; film?: boolean }
  | { type: "play"; id: PlayCardId; /** [vr-online] this build offers online play */ online?: boolean }
  | { type: "chapter"; index: number }
  | { type: "showcase"; view: ShowcaseView }
  | { type: "arena"; index: number }
  /** film: open the end-credits film with Credits (the adapter decides from shared creditsEntry). */
  | { type: "category"; category: SettingsCategory; film?: boolean }
  | { type: "credits-film"; event: CreditsFilmEvent }
  /** Opening events go through the shared reducer; only the Credits replay opens it here (the startup opening opens on entry). */
  | { type: "opening"; event: OpeningFilmEvent }
  | { type: "reset-settings" }
  | { type: "exhibit"; exhibit: ChronicleCollectionId }
  | { type: "record"; id: string }
  | { type: "map"; x: number; y: number }
  | { type: "focus"; focus: ChroniclesFocus }
  | { type: "loaded"; result: Exclude<ChroniclesLoad, "loading"> }
  /** opening: what the startup opening needs to know (the adapter reads storage and the reduced-motion setting). */
  | { type: "enter"; firstVisit: boolean; opening?: { seen: boolean; reducedMotion: boolean } }
  | { type: "pause"; reason: string }
  | { type: "back" | "confirm" | "cancel" | "exit" | "start-visit" | "skip-visit" | "visit-next" | "visit-back" | "visit-finish" | "resume" | "pause-home" | "close-record" };

export const QUEST_VISIT_ARENAS = ARENAS.slice(0, 3);
export const QUEST_VISIT_STEPS = QUEST_VISIT_ARENAS.length;

export function createQuestState(storyProgress: StoryProgress = EMPTY_STORY_PROGRESS): QuestState {
  return {
    screen: "home", previousScreen: "home", modal: null,
    chapterIndex: 0, arenaIndex: 0, playMode: "classic", library: "battles", settingsCategory: null,
    visitStep: 0, visitComplete: false, paused: false, pauseReason: "", entered: false, introduced: false,
    showcaseOrigin: "home", settingsOrigin: "home", chronicles: createChroniclesScene(), encyclopedia: createEncyclopediaState(), creditsFilm: CREDITS_FILM_CLOSED,
    opening: OPENING_FILM_CLOSED, storyProgress,
  };
}

/** Whether the end-credits film is the current view: open over Credits, not behind Pause or a dialog. */
export function questCreditsFilmShown(state: QuestState): boolean {
  return creditsFilmIsOpen(state.creditsFilm) && !state.paused && !state.modal && state.screen === "settings" && state.settingsCategory === "credits";
}

/** Whether the opening is the current view: open, not behind Pause or a dialog. It covers the menu, which waits beneath it. */
export function questOpeningShown(state: QuestState): boolean {
  return openingFilmIsOpen(state.opening) && !state.paused && !state.modal;
}

/**
 * The places the startup opening may cover: the menu's own views. My Legacy,
 * Chronicles and the Showcase arena and replay stages are world-space places of
 * their own; entering VR in one of them keeps it, and the opening plays at a
 * later start instead (nothing is recorded until it has played).
 */
const OPENING_PLACES: readonly QuestScreen[] = ["home", "play", "match-setup", "showcase", "chapters", "settings", "onboarding", "visit"];

/**
 * Records the first start once a startup opening closes by any route: ended,
 * skipped (Back or Skip), failed, Home from Pause, or leaving VR. Later starts
 * then show the title sequence. Returns whether it was recorded.
 */
export function recordQuestOpeningSeen(previous: QuestState, next: QuestState, storage: OpeningStorage | null | undefined): boolean {
  return openingStartupFinished(previous.opening, next.opening) && markOpeningSeen(storage);
}

/**
 * Records that the House Ealdholt opening has been shown once it closes after playing: ended, skipped (Skip or
 * Back), Home from Pause, or leaving VR. It then never plays again. A film that could not play is not recorded.
 * Returns whether it was recorded.
 */
export function recordEaldholtOpeningSeen(previous: QuestState, next: QuestState, storage: OpeningStorage | null | undefined): boolean {
  const closed = ealdholtOpeningClosed(previous.opening, next.opening);
  return closed !== null && closed !== "failed" && markEaldholtOpeningSeen(storage);
}

/** Film events go through the shared reducer; a no-op keeps the very same QuestState. */
function film(state: QuestState, event: CreditsFilmEvent): QuestState {
  const next = reduceCreditsFilm(state.creditsFilm, event);
  return next === state.creditsFilm ? state : { ...state, creditsFilm: next };
}
const closeFilm = (state: QuestState): QuestState => film(state, { type: "skip" });

/** Opening events go through the shared reducer; a no-op keeps the very same QuestState. */
function opening(state: QuestState, event: OpeningFilmEvent, advanceStory = true): QuestState {
  const next = reduceOpeningFilm(state.opening, event);
  if (next === state.opening) return state;
  if (advanceStory && prologueFinished(state.opening, next)
      && (state.screen === 'chapters' || state.paused && state.previousScreen === 'chapters')) {
    return { ...state, opening: next, storyProgress: completePrologue(state.storyProgress, new Date().toISOString()), chapterIndex: CHAPTERS.findIndex(chapter => chapter.id === 'chapter-01'), modal: 'chapter-preview' };
  }
  // The House Ealdholt opening leads into My Legacy when it ends, is skipped (Skip or Back) or cannot play.
  // Home from Pause and leaving VR only close it (advanceStory is false there), and a failure that lands
  // behind Pause leaves the player on Home.
  if (advanceStory && ealdholtOpeningClosed(state.opening, next) && state.screen === "home" && !state.paused) {
    return { ...state, opening: next, screen: "legacy", previousScreen: "legacy", modal: null };
  }
  return { ...state, opening: next };
}
const closeOpening = (state: QuestState, advanceStory = false): QuestState => opening(state, { type: "skip" }, advanceStory);
/** Media reports that may land after Pause was pressed: a film that fails, loses its sound or is refused it. */
const LATE_FILM_EVENTS: readonly string[] = ["failed", "muted", "blocked"];
/** While the opening covers the menu, only these act: its own events, Back (skip), Pause and the session. */
const OPENING_EVENTS: readonly QuestEvent["type"][] = ["opening", "back", "pause", "resume", "exit", "enter", "loaded"];

/** Chronicles events go through the shared reducer; a no-op keeps the very same QuestState. */
function chronicles(state: QuestState, event: ChroniclesSceneEvent): QuestState {
  const scene = reduceChroniclesScene(state.chronicles, event, CHRONICLES_CONTENT_POLICY);
  return scene === state.chronicles ? state : { ...state, chronicles: scene };
}

/** Encyclopedia events go through the shared reducer under the shared content policy. */
function encyclopedia(state: QuestState, event: EncyclopediaEvent): QuestState {
  // The Year 12 articles are browsable once the Prologue has been watched and their module has loaded.
  const next = reduceEncyclopedia(state.encyclopedia, event, getEncyclopedia(CHRONICLES_CONTENT_POLICY, encyclopediaAccess(hasWatchedPrologue(state.storyProgress))));
  return next === state.encyclopedia ? state : { ...state, encyclopedia: next };
}

function content(state: QuestState, screen: ContentScreen): QuestState {
  // The film belongs to the Credits page: any other place closes it. So does
  // the opening or the prologue (reached here only by Home from Pause, or the
  // first entry), so leaving Chapters by any route closes the prologue.
  return { ...closeOpening(closeFilm(state)), screen, previousScreen: screen };
}

function nav(state: QuestState, screen: QuestNavigationScreen): QuestState {
  if (screen === "showcase") {
    const origin: ShowcaseOrigin = ["home", "play", "chapters", "settings"].includes(state.screen)
      ? state.screen as ShowcaseOrigin : state.showcaseOrigin;
    return { ...content(state, screen), showcaseOrigin: origin };
  }
  if (screen === "settings") {
    const origin = state.screen === "settings" ? state.settingsOrigin : state.screen === "home" ? "home"
      : state.screen === "showcase" || state.screen === "arenas" || state.screen === "library"
        ? state.showcaseOrigin === "home" ? "home" : "play" : "play";
    return { ...content(state, screen), settingsOrigin: origin, settingsCategory: null };
  }
  return { ...content(state, screen), settingsCategory: null };
}

/** Pure state only: the runtime owns actual XR entry, tracking and rendering. */
export function reduceQuestState(state: QuestState, event: QuestEvent): QuestState {
  // The archive's load report is not navigation: it lands while paused over Chronicles.
  // So is a film that fails or loses its sound just as Pause is pressed.
  const lateFilm = (event.type === "credits-film" || event.type === "opening") && LATE_FILM_EVENTS.includes(event.event.type);
  if (state.paused && !lateFilm && !["pause", "resume", "pause-home", "exit", "enter", "loaded"].includes(event.type)) return state;
  if (state.modal && !["confirm", "cancel", "back", "pause", "resume", "pause-home", "exit", "enter"].includes(event.type)) return state;
  // The menu waits, inert, beneath the opening.
  if (openingFilmIsOpen(state.opening) && !state.paused && !OPENING_EVENTS.includes(event.type)) return state;

  switch (event.type) {
    case "enter": {
      // The first entry of a page visit lands on Play, as desktop opens (main game/src/App.tsx); the menu's hint
      // line (Status_Hint) teaches point and pinch instead of a separate welcome page, and the short visit stays
      // reachable from the menu. A visit that already moved elsewhere in the preview, or a re-entry, keeps its place.
      const entered: QuestState = !state.introduced && !state.paused && state.screen === "home"
        ? { ...content(state, "play"), entered: true, introduced: true, modal: null, pauseReason: "" }
        : { ...state, entered: true, introduced: true };
      // The first immersive entry of a page visit starts Crownfall: the opening
      // plays on the cinema screen over the menu (crownfall-system.ts applyComfort).
      const cut = !state.introduced && event.opening ? openingAtStartup(event.opening) : null;
      if (!cut || !OPENING_PLACES.includes(entered.paused ? entered.previousScreen : entered.screen)) return entered;
      return opening({ ...closeFilm(entered), modal: null }, { type: "open", cut, origin: "startup" });
    }
    case "exit":
      // Leaving VR returns from the film to the Credits page; Play end credits replays it.
      // It also closes the opening, which then counts as started.
      return state.entered ? { ...closeOpening(closeFilm(state)), entered: false } : state;
    case "pause":
      return {
        ...state, previousScreen: state.screen === "pause" ? state.previousScreen : state.screen,
        screen: "pause", paused: true, pauseReason: event.reason.trim() || "Paused",
      };
    case "resume":
      return state.paused ? { ...state, screen: state.previousScreen, paused: false, pauseReason: "" } : state;
    case "pause-home":
      return state.paused
        ? { ...content(state, "home"), modal: null, settingsCategory: null, paused: false, pauseReason: "" } : state;
    case "confirm":
      if (!state.modal) return state;
      return state.modal === "quit" ? { ...nav(state, "home"), modal: null } : { ...state, modal: null };
    case "cancel":
      return state.modal ? { ...state, modal: null } : state;
    case "nav":
      return ["home", "play", "showcase", "settings"].includes(event.screen) ? nav(state, event.screen) : state;
    case "home": {
      const tile = state.screen === "home" ? HOME_CONTENT.find(item => item.action === event.panel) : undefined;
      if (!tile) return state;
      // The first visit to My Legacy plays its opening over Home first; My Legacy is not entered,
      // so nothing of the village loads, until that film has closed.
      if (tile.destination === "legacy" && event.film) return opening({ ...closeFilm(state), modal: null }, ealdholtFromLegacy());
      if (tile.destination === "legacy") return { ...content(state, "legacy"), modal: null };
      return tile.destination === "chronicles"
        ? { ...content(state, "chronicles"), chronicles: createChroniclesScene(), encyclopedia: createEncyclopediaState() } : { ...state, modal: event.panel };
    }
    case "play":
      if (state.screen !== "play" || !PLAY_CARDS.some(item => item.id === event.id)) return state;
      if (event.id === 'classic' || event.id === 'local-duel') return { ...content(state, 'match-setup'), playMode: event.id };
      // [vr-online] Online Duel opens the desktop's online lobby on the same panel, where online play is offered.
      if (event.id === 'online-duel' && event.online) return { ...content(state, 'match-setup'), playMode: 'online-duel' };
      return event.id === "chapters" ? content(state, "chapters") : { ...state, modal: event.id };
    case "chapter": {
      if (state.screen !== "chapters" || !Number.isInteger(event.index)) return state;
      const chapter = storyChapters(state.storyProgress)[event.index];
      if (!chapter) return state;
      // The Prologue entry plays its film, started by this pinch (no Begin prompt, no
      // preview dialog); Back returns to Chapters with the entry still chosen.
      if (chapter.film === "prologue" && !chapter.locked) return opening({ ...closeFilm(state), chapterIndex: event.index, modal: null }, prologueFromChapters());
      return { ...state, chapterIndex: event.index, modal: !chapter.locked && chapter.previewable ? "chapter-preview" : null };
    }
    case "showcase":
      if (!["showcase", "arenas", "library"].includes(state.screen)) return state;
      if (event.view === "overview") return content(state, "showcase");
      if (event.view === "arenas") return content(state, "arenas");
      return event.view === "battles" || event.view === "replays"
        ? { ...content(state, "library"), library: event.view } : state;
    case "arena":
      return state.screen === "arenas" && Number.isInteger(event.index) && !!ARENAS[event.index]
        ? { ...state, arenaIndex: event.index } : state;
    case "category": {
      if (state.screen !== "settings" || !SETTINGS_CATEGORIES.includes(event.category)) return state;
      const next = { ...state, settingsCategory: event.category };
      return event.category === "credits" && event.film ? film(next, { type: "open" }) : next;
    }
    case "credits-film": {
      const screen = state.paused ? state.previousScreen : state.screen;
      return screen === "settings" && state.settingsCategory === "credits" ? film(state, event.event) : state;
    }
    case "opening": {
      if (event.event.type !== "open") return opening(state, event.event);
      // Play the opening, on the Credits page: it replaces nothing but the
      // end-credits film (one film at a time) and returns to Credits. The
      // startup opening opens on entry, and the prologue from its Chapters entry.
      if (event.event.origin !== "credits" || state.screen !== "settings" || state.settingsCategory !== "credits") return state;
      return opening(closeFilm(state), event.event);
    }
    case "reset-settings":
      return state.screen === "settings" && state.settingsCategory && QUEST_RESET_KEYS[state.settingsCategory].length
        ? { ...state, modal: 'reset-settings' } : state;
    case "encyclopedia":
      return state.screen === "chronicles" ? encyclopedia(state, event.event) : state;
    case "exhibit":
      return state.screen === "chronicles" && !state.encyclopedia.open ? chronicles(state, { type: "collection", collection: event.exhibit }) : state;
    case "record":
      return state.screen === "chronicles" ? chronicles(state, { type: "entry", id: event.id }) : state;
    case "map":
      return state.screen === "chronicles" ? chronicles(state, { type: "map", x: event.x, y: event.y }) : state;
    case "focus":
      return state.screen === "chronicles" ? chronicles(state, { type: "focus", focus: event.focus }) : state;
    case "loaded":
      return state.screen === "chronicles" || state.paused && state.previousScreen === "chronicles"
        ? chronicles(state, { type: "loaded", result: event.result }) : state;
    case "close-record":
      return state.screen === "chronicles" && state.chronicles.entryId !== null ? chronicles(state, { type: "back" }) : state;
    case "start-visit":
      return ["home", "onboarding", "visit"].includes(state.screen)
        ? { ...content(state, "visit"), visitStep: 0, visitComplete: false } : state;
    case "skip-visit":
      return state.screen === "onboarding" || state.screen === "visit" ? content(state, "home") : state;
    case "visit-next":
      return state.screen === "visit" && !state.visitComplete && state.visitStep < QUEST_VISIT_STEPS - 1
        ? { ...state, visitStep: state.visitStep + 1 } : state;
    case "visit-back":
      return state.screen === "visit" && !state.visitComplete && state.visitStep > 0
        ? { ...state, visitStep: state.visitStep - 1 } : state;
    case "visit-finish":
      return state.screen === "visit" && !state.visitComplete && state.visitStep === QUEST_VISIT_STEPS - 1
        ? { ...state, visitComplete: true } : state;
    case "back":
      if (state.modal) return { ...state, modal: null };
      // Back skips the film: to the menu as it was at startup, to the Credits page on a
      // replay, to Chapters (the Prologue entry still chosen) from the prologue.
      if (openingFilmIsOpen(state.opening)) return closeOpening(state, true);
      // Back skips the film to the Credits page beneath it.
      if (creditsFilmIsOpen(state.creditsFilm)) return closeFilm(state);
      if (state.screen === 'match-setup') return content(state, 'play');
      if (state.screen === "chapters") return content(state, "play");
      // Back in the encyclopedia walks its history, then returns to the archive.
      if (state.screen === "chronicles" && state.encyclopedia.open) return encyclopedia(state, { type: "back" });
      if (state.screen === "chronicles") return canUnwind(state.chronicles) ? chronicles(state, { type: "back" }) : content(state, "home");
      if (state.screen === "arenas" || state.screen === "library") return content(state, "showcase");
      if (state.screen === "showcase") return content(state, state.showcaseOrigin);
      if (state.screen === "settings") return state.settingsCategory
        ? { ...state, settingsCategory: null } : nav(state, state.settingsOrigin);
      if (state.screen === "play") return { ...state, modal: "quit" };
      if (state.screen === "home") return content(state, "play");
      if (state.screen === "onboarding" || state.screen === "legacy") return content(state, "home");
      if (state.screen === "visit") return state.visitComplete ? content(state, "home")
        : state.visitStep > 0 ? { ...state, visitStep: state.visitStep - 1 } : content(state, "onboarding");
      return state;
  }
}

export interface QuestSettingsRow {
  id: string;
  label: string;
  value: string;
  description: string;
  action?: string;
}

function getQuestSettingsRowsEnglish(
  category: SettingsCategory,
  prefs: QuestPreferences,
  tracking = "Waiting for hands",
  runtime: { saved?: boolean; audio?: MenuAudioStatus['state']; music?:MenuAudioStatus['musicState']; nowPlaying?:MenuAudioStatus['nowPlaying']; entered?: boolean; reducedMotion?: boolean } = {},
): readonly QuestSettingsRow[] {
  switch (category) {
    case "general": return [
      { id: "language", label: "Language", value: SUPPORTED_LOCALES.find(item => item.value === prefs.locale)!.label, action: "language", description: "Choose the menu language." },
      { id: "experience", label: "Experience", value: "Quest - hands first", description: "Use either hand to point and pinch, or touch a button. A controller is not required." },
      { id: "ambient-motion", label: "Ambient Motion", value: prefs.motion ? "On" : "Off", action: "ambient-motion", description: "Animate the sorcerer and ambient effects. Your device's reduced-motion setting also applies." },
      { id: "show-hints", label: "Hand Hints", value: prefs.showHints ? "On" : "Off", action: "show-hints", description: "Show reminders for hand selection, pause and returning to the menu." },
      { ...violenceIntensityRow(prefs.violence, { match: true }),
        description: `${VIOLENCE_COPY.description}\n${VIOLENCE_COPY.questMatches}`,
        action: "violence-intensity" },
      { id: "contrast", label: "Contrast", value: prefs.contrast === "high" ? "High" : "Standard", action: "contrast", description: "Increase panel contrast to keep text clear against the room." },
      { id: "save-preferences", label: "Save Preferences", value: runtime.saved === false ? SETTINGS_STORAGE_COPY.session : SETTINGS_STORAGE_COPY.saved, description: runtime.saved === false ? SETTINGS_STORAGE_COPY.sessionDescription : SETTINGS_STORAGE_COPY.savedDescription, ...(runtime.saved === false ? { action: 'save-preferences' } : {}) },
    ];
    case "controls": return [
      { id: "point-pinch", label: "Point + Pinch", value: "Select", description: "Aim at a button with either hand, then pinch to select it." },
      { id: "touch", label: "Touch", value: "Select nearby buttons", description: "Press a nearby button with your fingertip, then lift your finger away." },
      { id: "back", label: "Back", value: "On-screen button", description: "Select Back to return one step. In a dialog, Cancel returns to the same selection." },
      { id: "pause-resume", label: "Pause", value: "Pause now", action: 'pause-resume', description: "Select to take a break. Select Resume when you are ready; your place is kept." },
      { id: "recenter", label: "Recenter Menu", value: "Recenter now", action: 'recenter', description: "Move the menu in front of your current view without moving your viewpoint." },
      { id: "exit-vr", label: "Exit VR", value: runtime.entered ? "Return to browser" : "Not in VR", ...(runtime.entered ? { action: 'exit-vr' } : {}), description: "Return to the browser at any time. No keyboard or controller button is needed." },
      { id: "controllers", label: "Controllers", value: "Optional", description: "Hands are the primary input. You do not need to pair a controller to finish the visit." },
    ];
    case "input": return [
      { id: "hand-tracking", label: "Hand Tracking", value: tracking, description: "Current hand visibility is reported by the immersive session. Bring a hand into view to recover tracking." },
      { id: "supported-hands", label: "Supported Hands", value: "Left + right", description: "Either hand can select menu controls. You do not need to use both hands at once." },
      { id: "interaction", label: "Interaction", value: "Pinch + touch", description: "Point and pinch from a comfortable distance, or directly touch nearby controls." },
      { id: "tracking-loss", label: "Tracking Loss", value: "Pause and recover", description: "Your place is retained when the session pauses. Bring a hand back, then select Resume." },
    ];
    case "video": return [
      { id: "quality", label: "Render Quality", value: prefs.quality[0].toUpperCase() + prefs.quality.slice(1), action: "quality", description: "Adjust effects complexity, preview resolution and peripheral shading where supported. The headset controls native frame timing." },
      { id: "text-scale", label: "Text Size", value: `${prefs.textScale}%`, action: "text-scale", description: "Enlarge the menu and its text to 100%, 125% or 150%." },
      { id: "panel-distance", label: "Menu Distance", value: `${prefs.panelDistance.toFixed(1)} m`, action: "panel-distance", description: "Place the menu and My Legacy's panel 1.2, 1.5 or 1.8 metres away. Recenter keeps them in front of your current view." },
      { id: "panel-height", label: "Menu Height", value: prefs.panelHeight[0].toUpperCase() + prefs.panelHeight.slice(1), action: "panel-height", description: "Set the menu and My Legacy's panel lower, at the middle or higher in your view. Your viewpoint never moves." },
      { id: "posture", label: "Posture", value: prefs.posture === "seated" ? "Seated" : "Standing", action: "posture", description: "Adjust the menu for seated or standing use without artificial movement of your viewpoint." },
      { id: "headset-resolution", label: "Display Resolution", value: "Headset managed", description: "The immersive session controls the headset display. Desktop window resolution settings do not apply here." },
      { id: "headset-frame-rate", label: "Frame Timing", value: "Headset managed", description: "Head tracking uses the headset's immersive frame timing. This menu does not apply a desktop frame-rate cap." },
      { id: "locomotion", label: "Locomotion", value: "Stationary", description: "Menus and the short visit can be used from one place. No joystick movement is required." },
    ];
    case "audio": return [
      { id: "master-volume", ...AUDIO_SETTINGS_COPY.masterVolume, value: `${prefs.volume}%`, action: "master-volume" },
      { id: "music", ...AUDIO_SETTINGS_COPY.music, value: prefs.music ? 'On' : 'Off', action: 'music' },
      { id: "music-volume", ...AUDIO_SETTINGS_COPY.musicVolume, value: `${prefs.musicVolume}%`, action: 'music-volume' },
      { id:'next-track',...AUDIO_SETTINGS_COPY.nextTrack,value:runtime.audio==='unsupported'?NOW_PLAYING_COPY.unavailable:'Next',...(runtime.audio==='unsupported'?{}:{action:'next-track'}) },
      { id: "sound-effects", ...AUDIO_SETTINGS_COPY.soundEffects, value: prefs.soundEffects ? 'On' : 'Off', action: 'sound-effects' },
      { id: "sfx-volume", ...AUDIO_SETTINGS_COPY.sfxVolume, value: `${prefs.sfxVolume}%`, action: 'sfx-volume' },
      // Shared with desktop: the match's sounds placed around your head (shared/play/spatial-sound.ts).
      { id: "spatial-sound", ...AUDIO_SETTINGS_COPY.spatialSound, value: prefs.spatialSound ? 'On' : 'Off', action: 'spatial-sound' },
      { id: "test-audio", ...AUDIO_SETTINGS_COPY.test, value: runtime.audio === 'unsupported' ? AUDIO_SETTINGS_COPY.status.unsupported : 'Play', ...(runtime.audio === 'unsupported' ? {} : { action: 'test-audio' }) },
      { id: "audio-playback", ...AUDIO_SETTINGS_COPY.playback,
        value:runtime.audio==='unsupported'?AUDIO_SETTINGS_COPY.status.unsupported:runtime.nowPlaying?.title??(runtime.music?AUDIO_SETTINGS_COPY.musicStatus[runtime.music]:AUDIO_SETTINGS_COPY.status[runtime.audio || 'locked']),
        ...(runtime.nowPlaying?{description:`${runtime.nowPlaying.title}\n${runtime.nowPlaying.artist||NOW_PLAYING_COPY.collection}\n${runtime.music?AUDIO_SETTINGS_COPY.musicStatus[runtime.music]:runtime.nowPlaying.playing?AUDIO_SETTINGS_COPY.musicStatus.playing:AUDIO_SETTINGS_COPY.musicStatus.paused}`}:{}) },
      { id: "audio-device", ...AUDIO_SETTINGS_COPY.output },
    ];
    case "credits": return [
      // Shared with desktop: replays the end-credits film on the screen in front of you.
      { ...creditsFilmRow({ reducedMotion: !!runtime.reducedMotion }), action: "play-credits" },
      // Shared with desktop: replays the whole opening film on the same screen, then returns here.
      { ...openingFilmRow({ reducedMotion: !!runtime.reducedMotion }), action: "play-opening" },
      { id: "project", label: "Project", value: "Crownfall", description: "Crownfall: Aethelgard. A hands-first immersive menu and short environment-artwork visit." },
      { id: "technology", label: "Built With", value: "Immersive Web SDK", description: "The Quest version uses IWSDK and native spatial UI; shared Crownfall content also drives the desktop menu." },
      { id: "artwork", label: "Artwork + Sorcerer", value: "Supplied assets", description: "The environment images, Home artwork and animated sorcerer were supplied for Crownfall." },
      { id: "typefaces", label: "Typefaces", value: "Barlow + spatial text", description: "The desktop menu uses Barlow and Barlow Condensed. Quest uses readable native spatial text." },
      // Shared with desktop: the arenas' reverb, baked offline (web/sound-design/rooms).
      { ...STEAM_AUDIO_CREDIT },
      { id: "licenses", label: "Licenses", value: "Included notices", description: SETTINGS_LICENSE_COPY },
    ];
  }
}

/** Localize presentation fields; stable native IDs and action routing stay unchanged. */
export function getQuestSettingsRows(...args: Parameters<typeof getQuestSettingsRowsEnglish>): readonly QuestSettingsRow[] {
  const locale = args[1].locale;
  return getQuestSettingsRowsEnglish(...args).map(row => ({
    ...row, label: translate(row.label, locale), value: translate(row.value, locale),
    description: row.description.split('\n').map(line => translate(line, locale)).join('\n'),
  }));
}

function cycle<T>(values: readonly T[], value: T, direction: number): T {
  return values[(values.indexOf(value) + direction + values.length) % values.length];
}

/** Unknown and read-only row IDs never mutate preferences. */
export function adjustQuestPreference(prefs: QuestPreferences, id: string, direction: 1 | -1 = 1): QuestPreferences {
  const volume = (value: number) => Math.max(0, Math.min(100, value + direction * 5));
  switch (id) {
    case "language": return { ...prefs, locale: cycle(SUPPORTED_LOCALES.map(item => item.value), prefs.locale, direction) };
    case "ambient-motion": return { ...prefs, motion: !prefs.motion };
    case "show-hints": return { ...prefs, showHints: !prefs.showHints };
    case "contrast": return { ...prefs, contrast: cycle(CONTRAST, prefs.contrast, direction) };
    case "violence-intensity": return { ...prefs, violence: cycleViolenceIntensity(prefs.violence, direction) };
    case "quality": return { ...prefs, quality: cycle(QUALITY, prefs.quality, direction) };
    case "text-scale": return { ...prefs, textScale: cycle(TEXT_SCALE, prefs.textScale, direction) };
    case "panel-distance": return { ...prefs, panelDistance: cycle(PANEL_DISTANCE, prefs.panelDistance, direction) };
    case "panel-height": return { ...prefs, panelHeight: cycle(PANEL_HEIGHT, prefs.panelHeight, direction) };
    case "posture": return { ...prefs, posture: cycle(POSTURE, prefs.posture, direction) };
    case "master-volume": return { ...prefs, volume: volume(prefs.volume) };
    case "music-volume": return { ...prefs, musicVolume: volume(prefs.musicVolume) };
    case "sfx-volume": return { ...prefs, sfxVolume: volume(prefs.sfxVolume) };
    case "music": return { ...prefs, music: !prefs.music };
    case "sound-effects": return { ...prefs, soundEffects: !prefs.soundEffects };
    case "spatial-sound": return { ...prefs, spatialSound: !prefs.spatialSound };
    default: return prefs;
  }
}

export const QUEST_RESET_KEYS: Readonly<Record<SettingsCategory, readonly (keyof QuestPreferences)[]>> = {
  general: ['locale', 'motion', 'showHints', 'contrast', 'violence'], controls: [], input: [],
  video: ['quality', 'textScale', 'panelDistance', 'panelHeight', 'posture'],
  audio: ['volume', 'musicVolume', 'sfxVolume', 'music', 'soundEffects', 'spatialSound', 'subtitles', 'subtitleSize'], credits: [],
};

export function resetQuestPreferences(prefs: QuestPreferences, category: SettingsCategory): QuestPreferences {
  const next = { ...prefs };
  for (const key of QUEST_RESET_KEYS[category]) Object.assign(next, { [key]: DEFAULT_QUEST_PREFERENCES[key] });
  return next;
}
