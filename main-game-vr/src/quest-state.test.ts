import { EMPTY_STORY_PROGRESS, completePrologue, storyChapters, hasWatchedPrologue } from '../../shared/menu/story-progress';
import { STEAM_AUDIO_CREDIT } from "../../shared/menu/settings";
import assert from "node:assert/strict";
import test from "node:test";
import "./quest-localization.test";
import "./chronicles/archive-loading.test";
import "./xr-launch.test";
import "./retryable-import.test";
import { CHRONICLE_EXHIBITS, CHRONICLE_LABELS, CHRONICLE_RECORDS, CHRONICLES_TITLE, getChronicleRecords, getHotspotRecords } from "../../shared/chronicles/content";
import { RELIEF_SEGMENTS, buildReliefMesh, imageToRelief, intersectRelief, reliefHeightAt, reliefToImage } from "../../shared/chronicles/archive/relief";
import { CHRONICLES_SCENE_FIXTURE } from "../../shared/chronicles/scene-state.fixture";
import { canUnwind, createChroniclesScene } from "../../shared/chronicles/scene-state";
import type { ChroniclesSceneEvent } from "../../shared/chronicles/types";
import { ARCHIVE_BLUEPRINT } from "../../shared/chronicles/archive/blueprint";
import { CHRONICLES_PANEL, CHRONICLES_PANEL_LIFT, chroniclesPanelPose, controlSurfaceCheck, panelDegrees } from "./chronicles/control-surface";
import { ARENAS, CHAPTERS, SETTINGS_CATEGORIES, getModalContent } from "../../shared/menu/content";
import {
  DEFAULT_QUEST_PREFERENCES, QUEST_PREFERENCES_KEY, QUEST_VISIT_STEPS,
  adjustQuestPreference, createQuestState, getQuestSettingsRows,
  normalizeQuestPreferences, reduceQuestState, resetQuestPreferences,
  questShowcaseRoute, questShowcaseCanRun, questShowcaseFailureExit, questCreditsFilmShown, questOpeningShown, recordEaldholtOpeningSeen, recordQuestOpeningSeen,
} from "./quest-state";
import { CREDITS_FILM, CREDITS_FILM_COPY, creditsEntry, creditsFilmIsOpen, creditsFilmRow } from "../../shared/menu/credits-film";
import { EALDHOLT_OPENING_SEEN_KEY, OPENING_FILMS, OPENING_FILM_COPY, OPENING_SEEN_KEY, ealdholtOpeningSeen, openingFilmIsOpen, openingFilmRow, openingSeen } from "../../shared/menu/opening-film";
import type { QuestEvent, QuestState } from "./quest-state";
// The My Legacy panel flow and view-model suite runs with the Quest state suite (npm run test:quest).
import "./legacy/legacy-flow.test";
import { QUEST_FILM_LAYOUT, QUEST_UI_LAYOUT, QUEST_VIEW_IDS, questText } from "./ui-contract";

const apply = (state: QuestState, ...events: QuestEvent[]) => events.reduce(reduceQuestState, state);
const play = () => reduceQuestState(createQuestState(), { type: "nav", screen: "play" });
const chronicles = () => reduceQuestState(createQuestState(), { type: "home", panel: "chronicles" });

test('a failed Showcase download moves the visit only from the Showcase route (Q-13)', () => {
  const entered = apply(createQuestState(), { type: 'enter', firstVisit: false });
  const battles = apply(entered, { type: 'nav', screen: 'showcase' }, { type: 'showcase', view: 'battles' });
  assert.equal(questShowcaseFailureExit(battles), 'back');
  assert.equal(questShowcaseFailureExit(reduceQuestState(battles, { type: 'pause', reason: 'Tracking lost' })), 'pause-home');
  const home = reduceQuestState(entered, { type: 'pause', reason: 'Tracking lost' });
  assert.equal(questShowcaseFailureExit(home), null, 'paused on Home, the visit stays paused where it is');
  assert.equal(questShowcaseFailureExit(entered), null);
});

test('Showcase ownership survives Pause and Exit without allowing a hidden playback clock', () => {
  let state = apply(createQuestState(), { type: 'enter', firstVisit: false }, { type: 'nav', screen: 'showcase' }, { type: 'showcase', view: 'battles' });
  assert.equal(questShowcaseRoute(state), 'battles');
  assert.equal(questShowcaseCanRun(state), true);
  assert.equal(questShowcaseCanRun(state, true), false, 'background tabs cannot advance playback');
  state = reduceQuestState(state, { type: 'pause', reason: 'Tracking lost' });
  assert.equal(questShowcaseRoute(state), 'battles');
  assert.equal(questShowcaseCanRun(state), false);
  state = reduceQuestState(state, { type: 'resume' });
  assert.equal(questShowcaseCanRun(state), true);
  state = reduceQuestState(state, { type: 'exit' });
  assert.equal(questShowcaseRoute(state), 'battles', 'Exit retains the destination without retaining clock permission');
  assert.equal(questShowcaseCanRun(state), false);
  state = reduceQuestState(state, { type: 'nav', screen: 'home' });
  assert.equal(questShowcaseRoute(state), null);
  assert.equal(questShowcaseCanRun(state), false);
});

test("Quest preferences validate independently of unsafe desktop render controls", () => {
  assert.deepEqual(normalizeQuestPreferences(undefined), DEFAULT_QUEST_PREFERENCES);
  for (const invalid of [null, false, [], "saved", 1]) assert.deepEqual(normalizeQuestPreferences(invalid), DEFAULT_QUEST_PREFERENCES);
  const prefs = normalizeQuestPreferences({ motion: false, quality: "ultra", showHints: false, textScale: 999, panelDistance: 0, panelHeight: "ceiling",
    posture: "walking", contrast: "high", volume: 1000, frameLimit: 30, renderScale: 10, fullscreen: true });
  assert.equal(prefs.motion, false); assert.equal(prefs.showHints, false); assert.equal(prefs.contrast, "high");
  assert.equal(prefs.quality, "medium"); assert.equal(prefs.textScale, 100); assert.equal(prefs.panelDistance, 1.5);
  assert.equal(prefs.posture, "seated"); assert.equal(prefs.volume, 100); assert.equal(prefs.panelHeight, "middle");
  assert.equal(normalizeQuestPreferences({ panelHeight: "lower" }).panelHeight, "lower", "a saved Menu Height is kept");
  assert.equal("frameLimit" in prefs, false); assert.equal("renderScale" in prefs, false);
  assert.equal(normalizeQuestPreferences({ volume: -50 }).volume, 0);
  assert.equal(normalizeQuestPreferences({ volume: NaN }).volume, 65);
  assert.equal(normalizeQuestPreferences({ volume: Infinity }).volume, 65);
  assert.equal(QUEST_PREFERENCES_KEY, "crownfall.quest.preferences");
});

test("all supported adjustments are bounded cycles and read-only IDs cannot mutate", () => {
  const prefs = normalizeQuestPreferences(DEFAULT_QUEST_PREFERENCES);
  for (const [id, key, count] of [
    ["ambient-motion", "motion", 2], ["show-hints", "showHints", 2], ["contrast", "contrast", 2],
    ["quality", "quality", 3], ["text-scale", "textScale", 3], ["panel-distance", "panelDistance", 3], ["panel-height", "panelHeight", 3], ["posture", "posture", 2],
  ] as const) {
    let changed = prefs;
    for (let index = 0; index < count; index++) changed = adjustQuestPreference(changed, id);
    assert.deepEqual(changed, prefs, `${id} cycle returns to start`);
    assert.notEqual(adjustQuestPreference(prefs, id)[key], prefs[key]);
  }
  assert.equal(adjustQuestPreference(prefs, "headset-frame-rate"), prefs);
  assert.equal(adjustQuestPreference(prefs, "unknown"), prefs);
  assert.equal(adjustQuestPreference({ ...prefs, volume: 98 }, "master-volume").volume, 100);
  assert.equal(adjustQuestPreference({ ...prefs, volume: 100 }, "master-volume").volume, 100);
  assert.equal(adjustQuestPreference({ ...prefs, volume: 0 }, "master-volume", -1).volume, 0);
  assert.equal(adjustQuestPreference(prefs, 'quality', -1).quality, 'low');
  assert.equal(adjustQuestPreference(prefs, 'music-volume', -1).musicVolume, 30);
  assert.equal(adjustQuestPreference(prefs, 'sfx-volume', -1).sfxVolume, 65);
  assert.equal(adjustQuestPreference(prefs, 'music').music, false);
  assert.equal(adjustQuestPreference(prefs, 'sound-effects').soundEffects, false);
  // 3D Sound is shared with desktop: on by default, one press turns it off, and a category reset brings it back.
  assert.equal(prefs.spatialSound, true);
  const flat = adjustQuestPreference(prefs, 'spatial-sound');
  assert.equal(flat.spatialSound, false);
  assert.equal(getQuestSettingsRows('audio', flat).find(row => row.id === 'spatial-sound')!.value, 'Off');
  assert.match(getQuestSettingsRows('audio', prefs).find(row => row.id === 'spatial-sound')!.description, /headphones/);
  assert.equal(resetQuestPreferences(flat, 'audio').spatialSound, true);
  assert.equal(normalizeQuestPreferences({ ...flat }).spatialSound, false, 'it persists');
});

test("all six settings pages are hand-readable and advertise only supported actions", () => {
  const prefs = normalizeQuestPreferences(DEFAULT_QUEST_PREFERENCES);
  for (const category of SETTINGS_CATEGORIES) {
    const rows = getQuestSettingsRows(category, prefs, "Left hand tracked");
    assert.ok(rows.length > 0 && rows.length <= 10);
    assert.equal(new Set(rows.map(row => row.id)).size, rows.length);
    for (const row of rows) {
      assert.ok(row.label && row.value && row.description);
      if (row.action && !['test-audio', 'next-track', 'save-preferences', 'pause-resume', 'recenter', 'exit-vr', 'play-credits', 'play-opening'].includes(row.action)) assert.notEqual(adjustQuestPreference(prefs, row.action), prefs);
    }
  }
  const video = getQuestSettingsRows("video", prefs);
  assert.equal(video.some(row => /fullscreen|vsync|frame-limit|resolution-scale/.test(row.id)), false);
  assert.ok(video.filter(row => /headset-/.test(row.id)).every(row => !row.action));
  assert.equal(getQuestSettingsRows("input", prefs, "Left hand tracked")[0].value, "Left hand tracked");
  assert.ok(getQuestSettingsRows('audio', prefs).every(row => !/not connected|unavailable in this build/.test(row.description)));
  assert.match(getQuestSettingsRows("controls", prefs).map(row => row.description).join(" "), /do not need to pair a controller/);
});

test('category reset is explicit, guarded and preserves unrelated preferences', () => {
  const prefs = normalizeQuestPreferences({ ...DEFAULT_QUEST_PREFERENCES, volume: 0, music: false, quality: 'high', panelDistance: 1.8, contrast: 'high', motion: false });
  const audio = resetQuestPreferences(prefs, 'audio');
  assert.equal(audio.volume, 65); assert.equal(audio.music, true);
  assert.equal(audio.quality, 'high'); assert.equal(audio.panelDistance, 1.8); assert.equal(audio.contrast, 'high'); assert.equal(audio.motion, false);
  assert.equal(prefs.volume, 0, 'a reset preview cannot change the original preferences');
  const video = resetQuestPreferences(prefs, 'video');
  assert.equal(video.panelDistance, 1.5); assert.equal(video.quality, 'medium'); assert.equal(video.volume, 0);
  assert.deepEqual(resetQuestPreferences(prefs, 'credits'), prefs);
  assert.equal(reduceQuestState(createQuestState(), { type: 'reset-settings' }).modal, null);
  let state = apply(createQuestState(), { type: 'nav', screen: 'settings' }, { type: 'category', category: 'audio' }, { type: 'reset-settings' });
  assert.equal(state.modal, 'reset-settings');
  assert.equal(reduceQuestState(state, { type: 'nav', screen: 'play' }), state);
  state = reduceQuestState(state, { type: 'cancel' });
  assert.equal(state.modal, null); assert.equal(state.settingsCategory, 'audio');
  assert.equal(reduceQuestState(apply(state, { type: 'category', category: 'credits' }), { type: 'reset-settings' }).modal, null);
});

test('saved status, audio playback and tracking expose runtime information honestly', () => {
  const prefs = normalizeQuestPreferences({ volume: 40 });
  assert.equal(prefs.volume, 40); assert.equal(prefs.musicVolume, 35); assert.equal(prefs.music, true);
  const general = getQuestSettingsRows('general', prefs, '', { saved: false });
  const save = general.find(row => row.id === 'save-preferences')!;
  assert.equal(save.value, 'This visit only'); assert.equal(save.action, 'save-preferences');
  assert.equal(getQuestSettingsRows('general', prefs).find(row => row.id === 'save-preferences')!.action, undefined);
  const audio = getQuestSettingsRows('audio', prefs, '', { audio: 'running' });
  assert.equal(audio.find(row => row.id === 'audio-playback')!.value, 'Ready');
  assert.equal(audio.find(row => row.id === 'audio-device')!.action, undefined);
  const unsupported = getQuestSettingsRows('audio', prefs, '', { audio: 'unsupported' }).find(row => row.id === 'test-audio')!;
  assert.equal(unsupported.action, undefined); assert.equal(unsupported.value, 'Unavailable in this browser');
  assert.equal(getQuestSettingsRows('controls', prefs, '', { entered: true }).find(row => row.id === 'exit-vr')!.action, 'exit-vr');
  assert.equal(getQuestSettingsRows('controls', prefs).find(row => row.id === 'exit-vr')!.action, undefined);
});

test('Next track is a persistent audio action rather than a preference mutation, with honest stream state',()=>{
  const prefs=normalizeQuestPreferences(DEFAULT_QUEST_PREFERENCES),rows=getQuestSettingsRows('audio',prefs,'',{audio:'running',music:'blocked'});
  assert.equal(rows.length,10);assert.equal(rows[3].id,'next-track');assert.equal(rows[3].label,'Next track');assert.equal(rows[3].action,'next-track');
  assert.equal(adjustQuestPreference(prefs,'next-track'),prefs);
  assert.equal(rows.find(row=>row.id==='audio-playback')!.value,'Select to enable music');
  assert.equal(getQuestSettingsRows('audio',prefs,'',{audio:'unsupported'}).find(row=>row.id==='next-track')!.action,undefined);
  const current={trackId:'known',title:'Known title',sequence:1,playing:false};
  const paused=getQuestSettingsRows('audio',prefs,'',{audio:'running',music:'paused',nowPlaying:current}).find(row=>row.id==='audio-playback')!;
  assert.equal(paused.value,'Known title');assert.match(paused.description,/Known title\nCrownfall soundtrack\nPaused/);
  const credited=getQuestSettingsRows('audio',prefs,'',{audio:'running',music:'playing',nowPlaying:{...current,playing:true,artist:'Supplied artist'}}).find(row=>row.id==='audio-playback')!;
  assert.match(credited.description,/Supplied artist\nPlaying/);
});

test("modal previews gate behind-menu actions without starting gameplay", () => {
  const state = reduceQuestState(play(), { type: "play", id: "online-duel" });
  assert.equal(state.modal, "online-duel");
  for (const event of [
    { type: "nav", screen: "home" }, { type: "play", id: "chapters" }, { type: "chapter", index: 0 },
    { type: "start-visit" }, { type: "category", category: "video" },
  ] satisfies QuestEvent[]) assert.equal(reduceQuestState(state, event), state);
  for (const type of ["confirm", "cancel", "back"] as const) {
    const closed = reduceQuestState(state, { type });
    assert.equal(closed.modal, null); assert.equal(closed.screen, "play");
  }
  const quit = reduceQuestState(play(), { type: "back" });
  assert.equal(quit.modal, "quit");
  assert.equal(reduceQuestState(quit, { type: "cancel" }).screen, "play");
  assert.equal(reduceQuestState(quit, { type: "confirm" }).screen, "home");
  assert.equal(reduceQuestState(createQuestState(), { type: "play", id: "classic" }).modal, null, "hidden mode action is rejected");
});

test("all supplied Home destinations and modes keep truthful preview behavior", () => {
  for (const panel of ["herald"] as const) {
    const state = reduceQuestState(createQuestState(), { type: "home", panel });
    assert.equal(state.modal, panel); assert.match(getModalContent(panel).description, /unavailable in this build/);
    assert.equal(reduceQuestState(state, { type: "confirm" }).screen, "home");
  }
  const legacy = reduceQuestState(createQuestState(), { type: "home", panel: "legacy" });
  assert.equal(legacy.screen, "legacy", "My Legacy opens its immersive destination");
  assert.equal(legacy.modal, null, "My Legacy is not an information modal");
  for (const id of ["classic", "local-duel", "online-duel"] as const) {
    const state = reduceQuestState(play(), { type: "play", id });
    if (id === 'online-duel') {
      assert.equal(state.modal, id);
      assert.equal(reduceQuestState(state, { type: 'confirm' }).screen, 'play');
    } else {
      assert.equal(state.modal, null);
      assert.equal(state.screen, 'match-setup');
      assert.equal(state.playMode, id);
      assert.equal(reduceQuestState(state, { type: 'back' }).screen, 'play');
    }
  }
});

test("the Prologue plays its film while numbered chapters start locked and invalid indexes never launch", () => {
  const chapters = reduceQuestState(play(), { type: "play", id: "chapters" });
  assert.equal(chapters.screen, "chapters");
  assert.equal(CHAPTERS.length, 15, "the Prologue and 14 numbered chapters fill the 5 x 3 grid");
  assert.deepEqual([CHAPTERS[0].id, CHAPTERS[0].film, CHAPTERS[0].locked], ["prologue", "prologue", false]);
  for (let index = 0; index < CHAPTERS.length; index++) {
    const selected = reduceQuestState(chapters, { type: "chapter", index });
    assert.equal(selected.chapterIndex, index);
    assert.equal(selected.modal, null, "numbered chapters remain locked before watching the Prologue");
    assert.equal(selected.opening.phase, index === 0 ? "starting" : "closed", "only the Prologue opens a film");
    assert.equal(selected.screen, "chapters");
  }
  for (const index of [-1, CHAPTERS.length, NaN, Infinity, 0.5]) assert.equal(reduceQuestState(chapters, { type: "chapter", index }), chapters);
  assert.equal(reduceQuestState(chapters, { type: "back" }).screen, "play");
});

test("Showcase and Settings detail Back paths retain origin and selection", () => {
  let state = apply(play(), { type: "nav", screen: "showcase" }, { type: "showcase", view: "arenas" }, { type: "arena", index: 3 });
  assert.equal(state.arenaIndex, 3);
  for (const index of [-1, ARENAS.length, 0.5]) assert.equal(reduceQuestState(state, { type: "arena", index }), state);
  state = reduceQuestState(state, { type: "back" }); assert.equal(state.screen, "showcase");
  state = reduceQuestState(state, { type: "back" }); assert.equal(state.screen, "play");
  state = apply(state, { type: "nav", screen: "settings" }, { type: "category", category: "video" });
  assert.equal(state.settingsCategory, "video");
  state = apply(state, { type: "nav", screen: "showcase" }, { type: "showcase", view: "replays" });
  assert.equal(state.screen, "library"); assert.equal(state.library, "replays");
  state = apply(state, { type: "back" }, { type: "back" });
  assert.equal(state.screen, "settings"); assert.equal(state.settingsCategory, "video");
  state = reduceQuestState(state, { type: "back" }); assert.equal(state.settingsCategory, null);
  state = reduceQuestState(state, { type: "back" }); assert.equal(state.screen, "play");
  const fromHome = apply(createQuestState(), { type: "nav", screen: "settings" }, { type: "nav", screen: "settings" }, { type: "back" });
  assert.equal(fromHome.screen, "home", "reselecting Settings does not overwrite the Home origin");
});

test("pause, repeat pause, exit and re-entry retain the exact underlying dialog context", () => {
  const original = apply(createQuestState(completePrologue(EMPTY_STORY_PROGRESS, '2026-11-11T12:00:00Z')), { type: "nav", screen: "play" }, { type: "play", id: "chapters" }, { type: "chapter", index: 1 });
  let state = reduceQuestState({ ...original, entered: true }, { type: "pause", reason: "Hands out of view" });
  assert.equal(state.screen, "pause"); assert.equal(state.previousScreen, "chapters"); assert.equal(state.modal, "chapter-preview");
  state = reduceQuestState(state, { type: "pause", reason: "Session hidden" });
  assert.equal(state.previousScreen, "chapters");
  for (const event of [{ type: "confirm" }, { type: "cancel" }, { type: "back" }, { type: "nav", screen: "home" }] satisfies QuestEvent[]) assert.equal(reduceQuestState(state, event), state);
  state = reduceQuestState(state, { type: "exit" }); assert.equal(state.entered, false);
  state = reduceQuestState(state, { type: "enter", firstVisit: false }); assert.equal(state.paused, true); assert.equal(state.entered, true);
  state = reduceQuestState(state, { type: "resume" });
  assert.equal(state.screen, "chapters"); assert.equal(state.modal, "chapter-preview"); assert.equal(state.chapterIndex, 1); assert.equal(state.pauseReason, "");
  const home = apply(state, { type: "pause", reason: "Break" }, { type: "pause-home" });
  assert.equal(home.screen, "home"); assert.equal(home.modal, null); assert.equal(home.paused, false);
});

test("short visit requires three real steps and explicit Finish, with no timer or fake progress", () => {
  let state = reduceQuestState(createQuestState(), { type: "enter", firstVisit: true });
  assert.equal(state.screen, "play"); assert.equal(state.entered, true);
  state = apply(state, { type: "nav", screen: "home" }, { type: "start-visit" });
  assert.equal(state.screen, "visit"); assert.equal(state.visitStep, 0); assert.equal(QUEST_VISIT_STEPS, 3);
  assert.equal(reduceQuestState(state, { type: "visit-finish" }), state);
  assert.equal(reduceQuestState(state, { type: "visit-back" }), state);
  state = reduceQuestState(state, { type: "visit-next" });
  const stepOne = state;
  state = apply(state, { type: "pause", reason: "Break" }, { type: "resume" });
  assert.equal(state.visitStep, stepOne.visitStep); assert.equal(state.screen, "visit");
  state = reduceQuestState(state, { type: "exit" });
  state = reduceQuestState(state, { type: "enter", firstVisit: false }); assert.equal(state.visitStep, 1);
  state = reduceQuestState(state, { type: "visit-next" });
  assert.equal(state.visitStep, 2); assert.equal(reduceQuestState(state, { type: "visit-next" }), state);
  state = reduceQuestState(state, { type: "visit-finish" });
  assert.equal(state.visitComplete, true); assert.equal(state.screen, "visit");
  assert.equal(reduceQuestState(state, { type: "visit-next" }), state);
  assert.equal(reduceQuestState(state, { type: "back" }).screen, "home");
  const restarted = reduceQuestState(state, { type: "start-visit" }); assert.equal(restarted.visitStep, 0); assert.equal(restarted.visitComplete, false);
  assert.equal(reduceQuestState(restarted, { type: "skip-visit" }).screen, "home");
});

test("My Legacy is a route: Back returns Home, pause/resume and exit/re-entry keep the Legacy place", () => {
  const home = createQuestState();
  let state = reduceQuestState({ ...home, entered: true, introduced: true }, { type: "home", panel: "legacy" });
  assert.equal(state.screen, "legacy"); assert.equal(state.previousScreen, "legacy");
  for (const event of [{ type: "confirm" }, { type: "cancel" }, { type: "start-visit" }, { type: "play", id: "classic" },
    { type: "category", category: "video" }, { type: "home", panel: "chronicles" }] satisfies QuestEvent[]) {
    assert.equal(reduceQuestState(state, event), state, `${event.type} cannot act behind My Legacy`);
  }
  assert.equal(reduceQuestState(state, { type: "back" }).screen, "home");
  state = reduceQuestState(state, { type: "pause", reason: "Bring a hand into view" });
  assert.equal(state.screen, "pause"); assert.equal(state.previousScreen, "legacy"); assert.equal(state.paused, true);
  assert.equal(reduceQuestState(state, { type: "back" }), state, "Back is held while paused");
  state = reduceQuestState(state, { type: "resume" });
  assert.equal(state.screen, "legacy"); assert.equal(state.paused, false); assert.equal(state.pauseReason, "");
  state = apply(state, { type: "exit" }, { type: "enter", firstVisit: true });
  assert.equal(state.screen, "legacy", "re-entry keeps My Legacy even before the visit was completed");
  assert.equal(state.entered, true);
  const pausedHome = apply(state, { type: "pause", reason: "Break" }, { type: "pause-home" });
  assert.equal(pausedHome.screen, "home"); assert.equal(pausedHome.paused, false);
  assert.equal(reduceQuestState(apply(play(), { type: "nav", screen: "home" }), { type: "home", panel: "legacy" }).screen, "legacy");
  assert.equal(reduceQuestState(play(), { type: "home", panel: "legacy" }).screen, "play", "the Home tile only acts on Home");
});

test("the first immersive entry of a visit lands on Play, as desktop opens; no welcome page", () => {
  let state = reduceQuestState(createQuestState(), { type: "enter", firstVisit: true });
  assert.equal(state.screen, "play"); assert.equal(state.introduced, true);
  state = apply(state, { type: "nav", screen: "settings" }, { type: "exit" }, { type: "enter", firstVisit: true });
  assert.equal(state.screen, "settings", "a later entry returns to the same place");
});

test("the Chronicles Home tile opens the archive at the Atlas, not a dialog", () => {
  const state = chronicles();
  assert.equal(state.screen, "chronicles"); assert.equal(state.modal, null);
  assert.deepEqual(state.chronicles, createChroniclesScene(), "the Atlas overview, nothing open, while the archive builds");
  assert.equal(reduceQuestState(play(), { type: "home", panel: "chronicles" }).screen, "play", "only Home opens Chronicles");
  for (const event of [
    { type: "exhibit", exhibit: "laws" }, { type: "record", id: "korvenia" }, { type: "map", x: 0.15, y: 0.17 },
    { type: "focus", focus: { kind: "nation", nation: "korvenia" } }, { type: "loaded", result: "ready" }, { type: "close-record" },
  ] satisfies QuestEvent[]) {
    const home = createQuestState();
    assert.equal(reduceQuestState(home, event), home, `${event.type} is ignored outside Chronicles`);
  }
});

test("exhibits switch, each kind of record opens, and records stay within their exhibit", () => {
  let state = chronicles();
  for (const exhibit of CHRONICLE_EXHIBITS) {
    state = reduceQuestState(state, { type: "exhibit", exhibit: exhibit.id });
    assert.equal(state.chronicles.collection, exhibit.id); assert.equal(state.chronicles.entryId, null);
    for (const record of getChronicleRecords(exhibit.id)) {
      state = reduceQuestState(state, { type: "record", id: record.id });
      assert.equal(state.chronicles.entryId, record.id); assert.equal(state.screen, "chronicles");
    }
    const other = CHRONICLE_EXHIBITS.find(item => item.id !== exhibit.id)!;
    assert.equal(reduceQuestState(state, { type: "record", id: getChronicleRecords(other.id)[0].id }), state, "another exhibit's record is rejected");
    assert.equal(reduceQuestState(state, { type: "record", id: "unknown" }), state);
    const switched = reduceQuestState(state, { type: "exhibit", exhibit: other.id });
    assert.equal(switched.chronicles.collection, other.id); assert.equal(switched.chronicles.entryId, null, "switching exhibits closes the record");
  }
  assert.equal(reduceQuestState(state, { type: "exhibit", exhibit: "unknown" as "atlas" }), state);
  assert.equal(reduceQuestState(state, { type: "exhibit", exhibit: "contested" }), state, "the dormant Contested Record has no tab to open");
  state = reduceQuestState(state, { type: "record", id: "the-muster" });
  assert.equal(reduceQuestState(state, { type: "close-record" }).chronicles.entryId, null);
});

test("each map hotspot opens its nation while empty ground and the centre do nothing", () => {
  const atlas = chronicles();
  for (const record of getHotspotRecords()) {
    const hit = reduceQuestState(atlas, { type: "map", x: record.hotspot.x, y: record.hotspot.y });
    assert.equal(hit.chronicles.entryId, record.id);
    assert.deepEqual(hit.chronicles.focus, { kind: "nation", nation: record.nation }, "a hotspot brings its nation's focus");
    assert.equal(reduceQuestState(atlas, { type: "record", id: record.id }).chronicles.entryId, record.id);
  }
  for (const [x, y] of [[0.5, 0.5], [0.45, 0.4], [0.02, 0.95], [NaN, 0.2], [-1, -1]]) {
    assert.equal(reduceQuestState(atlas, { type: "map", x, y }), atlas, `empty ground at ${x}, ${y}`);
  }
  const laws = reduceQuestState(atlas, { type: "exhibit", exhibit: "laws" });
  assert.equal(reduceQuestState(laws, { type: "map", x: 0.15, y: 0.17 }), laws, "the map only answers on the Atlas");
});

test("a ray onto the Atlas diorama's bare ground selects only where a hotspot is", () => {
  // The diorama refines a ray on its ground stand-in against the drawn surface,
  // then dispatches the hit as map fractions; a seated eye looks down from the south.
  const width = 0.95, mesh = buildReliefMesh(width, RELIEF_SEGMENTS.quest), eye = [0, 0.5, mesh.depth / 2 + 0.36] as const;
  const pick = (x: number, y: number) => {
    const [tx, tz] = imageToRelief(x, y, width), ty = reliefHeightAt(x, y) * width;
    const t = intersectRelief(mesh, eye[0], eye[1], eye[2], tx - eye[0], ty - eye[1], tz - eye[2]);
    assert.ok(t > 0, `the ray reaches the relief at ${x}, ${y}`);
    const [hx, hy] = reliefToImage(eye[0] + (tx - eye[0]) * t, eye[2] + (tz - eye[2]) * t, width);
    return reduceQuestState(chronicles(), { type: "map", x: hx, y: hy });
  };
  for (const [x, y] of [[0.5, 0.5], [0.4, 0.35], [0.62, 0.86]]) assert.equal(pick(x, y).chronicles.entryId, null, `bare ground at ${x}, ${y}`);
  for (const record of getHotspotRecords()) assert.equal(pick(record.hotspot.x, record.hotspot.y).chronicles.entryId, record.id);
});

test("Back closes an open record first, then the nation, then returns Home", () => {
  let state = reduceQuestState(chronicles(), { type: "record", id: "aethelgard" });
  assert.equal(canUnwind(state.chronicles), true);
  state = reduceQuestState(state, { type: "back" });
  assert.equal(state.screen, "chronicles"); assert.equal(state.chronicles.entryId, null, "the record closes before anything else");
  assert.deepEqual(state.chronicles.focus, { kind: "nation", nation: "aethelgard" });
  state = reduceQuestState(state, { type: "back" });
  assert.equal(state.screen, "chronicles"); assert.deepEqual(state.chronicles.focus, { kind: "overview" });
  assert.equal(canUnwind(state.chronicles), false);
  state = reduceQuestState(state, { type: "back" });
  assert.equal(state.screen, "home"); assert.equal(state.modal, null);
  const laws = apply(chronicles(), { type: "exhibit", exhibit: "laws" }, { type: "record", id: "law-of-the-pawn" }, { type: "back" });
  assert.equal(laws.screen, "chronicles", "an article closes first"); assert.equal(laws.chronicles.collection, "laws");
  assert.equal(reduceQuestState(laws, { type: "back" }).screen, "home", "a collection overview is the last step before Home");
  const reopened = reduceQuestState(apply(laws, { type: "back" }), { type: "home", panel: "chronicles" });
  assert.deepEqual(reopened.chronicles, createChroniclesScene(), "the Home tile reopens the Atlas with a fresh archive state");
});

test("close-record closes only an open record and never unwinds the nation", () => {
  const focused = apply(chronicles(), { type: "record", id: "solforiz" }, { type: "close-record" });
  assert.equal(focused.chronicles.entryId, null); assert.deepEqual(focused.chronicles.focus, { kind: "nation", nation: "solforiz" });
  assert.equal(reduceQuestState(focused, { type: "close-record" }), focused, "with nothing open it changes nothing");
});

test("pause and resume keep the Chronicles collection and open record", () => {
  const original = apply(chronicles(), { type: "exhibit", exhibit: "interregnum" }, { type: "record", id: "year-19" });
  let state = reduceQuestState({ ...original, entered: true }, { type: "pause", reason: "Hands out of view" });
  assert.equal(state.screen, "pause"); assert.equal(state.previousScreen, "chronicles");
  for (const event of [
    { type: "back" }, { type: "exhibit", exhibit: "laws" }, { type: "record", id: "year-0" }, { type: "close-record" },
    { type: "map", x: 0.15, y: 0.17 }, { type: "focus", focus: { kind: "overview" } },
  ] satisfies QuestEvent[]) {
    assert.equal(reduceQuestState(state, event), state, `${event.type} waits for Resume`);
  }
  state = reduceQuestState(state, { type: "resume" });
  assert.equal(state.screen, "chronicles"); assert.equal(state.chronicles.collection, "interregnum"); assert.equal(state.chronicles.entryId, "year-19");
  assert.equal(state.chronicles, original.chronicles, "the scene state survives pause untouched");
  const home = apply(state, { type: "pause", reason: "Break" }, { type: "pause-home" });
  assert.equal(home.screen, "home");
});

test("the archive's load report lands while paused over Chronicles, moves forward only, and is ignored elsewhere", () => {
  const paused = reduceQuestState({ ...chronicles(), entered: true }, { type: "pause", reason: "Your headset paused the visit." });
  const ready = reduceQuestState(paused, { type: "loaded", result: "ready" });
  assert.equal(ready.chronicles.load, "ready", "a room that finishes building during a pause reports it");
  assert.equal(ready.screen, "pause"); assert.equal(ready.paused, true);
  assert.equal(reduceQuestState(ready, { type: "loaded", result: "ready" }), ready, "a repeated report is a no-op");
  assert.equal(reduceQuestState(ready, { type: "resume" }).chronicles.load, "ready");
  const flat = reduceQuestState(reduceQuestState(ready, { type: "resume" }), { type: "loaded", result: "flat" });
  assert.equal(flat.chronicles.load, "flat");
  const pausedHome = reduceQuestState({ ...createQuestState(), entered: true }, { type: "pause", reason: "Break" });
  assert.equal(reduceQuestState(pausedHome, { type: "loaded", result: "ready" }), pausedHome, "a pause over another screen ignores it");
});

test("the shared parity fixture replays identically through the Quest events", () => {
  // Each shared event goes through the Quest event that carries it on Quest.
  const quest = (event: ChroniclesSceneEvent): QuestEvent => {
    switch (event.type) {
      case "collection": return { type: "exhibit", exhibit: event.collection };
      case "entry": return { type: "record", id: event.id };
      case "map": return { type: "map", x: event.x, y: event.y };
      case "focus": return { type: "focus", focus: event.focus };
      case "loaded": return { type: "loaded", result: event.result };
      case "back": return { type: "back" };
    }
  };
  let state = chronicles();
  assert.deepEqual(state.chronicles, CHRONICLES_SCENE_FIXTURE.start);
  for (const [index, step] of CHRONICLES_SCENE_FIXTURE.steps.entries()) {
    const label = `step ${index + 1}: ${step.note}`;
    const before = state;
    state = reduceQuestState(state, quest(step.event));
    if (step.unchanged && step.event.type === "back" && !canUnwind(before.chronicles)) {
      // Back with nothing left to close: the shared state stays and Quest returns Home.
      assert.equal(state.screen, "home", label); assert.equal(state.chronicles, before.chronicles, label);
      continue;
    }
    assert.equal(state.screen, "chronicles", label);
    assert.deepEqual(state.chronicles, step.expect, label);
    assert.equal(canUnwind(state.chronicles), step.canUnwind, label);
    if (step.unchanged) assert.equal(state, before, `${label} keeps the same QuestState`);
    else assert.notEqual(state, before, label);
  }
  assert.equal(state.screen, "home", "the fixture ends where Back returns Home");
});

test("Chronicles copy renders exactly on Quest except its dashes, which the shared adaptation maps", () => {
  // UIKitML builds each @font-face Barlow atlas with UIKit's default TTF charset.
  const atlas = new Set(" \tABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!?.,;:'\"()-[]{}@#$%&*+=/\\<>");
  const copy = [CHRONICLES_TITLE, ...CHRONICLE_EXHIBITS.map(item => item.title), ...Object.values(CHRONICLE_LABELS).flatMap(item => [item.name, item.meaning]), ...CHRONICLE_RECORDS.flatMap(item => [item.title, item.body])];
  for (const value of copy) {
    for (const glyph of questText(value)) assert.ok(atlas.has(glyph), `${JSON.stringify(glyph)} in ${value}`);
    assert.equal(questText(value), value.replace(/[–—]/gu, "-"), "only dashes change; quotes and apostrophes stay exact");
  }
});

test("the Chronicles control surface: body text at 1 degree or more, targets at their menu size or larger, the monument clear", () => {
  // Computed from the blueprint vantages, as the runtime places the panel.
  const peak = buildReliefMesh(ARCHIVE_BLUEPRINT.monument.quest.reliefWidth, 64).maxHeight;
  for (const posture of ["seated", "standing"] as const) {
    for (const textScale of [100, 125, 150] as const) {
      const label = `${posture} at ${textScale}%`, pose = chroniclesPanelPose(posture, textScale);
      const menuTarget = panelDegrees(QUEST_UI_LAYOUT.minimumHitSize, QUEST_UI_LAYOUT.authoredScale * textScale / 100, DEFAULT_QUEST_PREFERENCES.panelDistance);
      assert.ok(panelDegrees(CHRONICLES_PANEL.bodyUnits, pose.scale, pose.distance) >= CHRONICLES_PANEL.bodyDegrees - 1e-9, `${label}: 16-unit body text`);
      assert.ok(panelDegrees(CHRONICLES_PANEL.recordBodyUnits, pose.scale, pose.distance) >= CHRONICLES_PANEL.bodyDegrees, `${label}: the record body`);
      assert.ok(panelDegrees(QUEST_UI_LAYOUT.minimumHitSize, pose.scale, pose.distance) >= menuTarget - 1e-9, `${label}: targets keep at least the menu's angular size`);
      const check = controlSurfaceCheck(posture, textScale, peak);
      assert.ok(check.upright >= 1 && check.tilted >= 1, `${label}: the drawn view clears the monument by ${check.upright.toFixed(2)} and ${check.tilted.toFixed(2)} degrees`);
      // The lift is close to the least that clears: 3 cm less overlaps or comes within a degree.
      const lift = CHRONICLES_PANEL_LIFT[posture][textScale];
      if (lift >= 0.03) {
        const lower = controlSurfaceCheck(posture, textScale, peak, lift - 0.03);
        assert.ok(lower.upright < 1 || lower.tilted < 1, `${label}: the lift is no larger than it needs to be`);
      }
      const bearing = Math.atan2(pose.position[0], -pose.position[2]) * 180 / Math.PI;
      assert.ok(Math.abs(bearing) <= 60, `${label}: the panel centre stays inside the comfort cone`);
      assert.ok(pose.distance > 0.9 && pose.distance < 1.1, `${label}: the panel stays at the blueprint's arm's-length distance`);
    }
  }
  // The blueprint's own 0.86 m surface would show 16-unit text at about 0.6 degrees, which is why the panel grows.
  const surface = ARCHIVE_BLUEPRINT.viewpoints.quest[0].controlSurface;
  assert.ok(panelDegrees(16, surface.width / 12.8, chroniclesPanelPose("seated", 100).distance) < 0.7);
});

const settings = () => apply(createQuestState(), { type: "enter", firstVisit: false }, { type: "nav", screen: "settings" });
const credits = (film = true) => reduceQuestState(settings(), { type: "category", category: "credits", film });

test("choosing Credits plays the end-credits film over the Credits page; Back returns there, then to Settings", () => {
  let state = credits();
  assert.equal(state.settingsCategory, "credits");
  assert.deepEqual(state.creditsFilm, { phase: "starting", notice: null, sequence: 1 });
  assert.equal(questCreditsFilmShown(state), true);
  state = reduceQuestState(state, { type: "credits-film", event: { type: "playing" } });
  assert.equal(state.creditsFilm.phase, "playing");
  state = reduceQuestState(state, { type: "back" });
  assert.equal(state.creditsFilm.phase, "closed", "Back skips the film");
  assert.equal(state.screen, "settings"); assert.equal(state.settingsCategory, "credits", "the Credits page opens beneath it");
  assert.equal(questCreditsFilmShown(state), false);
  state = reduceQuestState(state, { type: "back" });
  assert.equal(state.settingsCategory, null);
});

test("reduced motion opens the notices page; Play end credits starts the film; the natural end returns to Credits", () => {
  assert.equal(creditsEntry({ reducedMotion: true }), "notices");
  let state = credits(false);
  assert.equal(state.creditsFilm.phase, "closed");
  assert.equal(reduceQuestState(settings(), { type: "category", category: "audio", film: true }).creditsFilm.phase, "closed", "only Credits opens a film");
  state = reduceQuestState(state, { type: "credits-film", event: { type: "open" } });
  assert.equal(state.creditsFilm.phase, "starting");
  state = apply(state, { type: "credits-film", event: { type: "playing" } }, { type: "credits-film", event: { type: "ended" } });
  assert.deepEqual([state.screen, state.settingsCategory, state.creditsFilm.phase], ["settings", "credits", "closed"]);
  state = reduceQuestState(state, { type: "credits-film", event: { type: "open" } });
  assert.equal(state.creditsFilm.sequence, 2, "a replay is a new playthrough");
});

test("Pause keeps the film behind an explicit Resume; Home, nav and Exit VR close it", () => {
  let state = apply(credits(), { type: "credits-film", event: { type: "playing" } }, { type: "pause", reason: "Tracking lost" });
  assert.equal(state.screen, "pause"); assert.equal(state.creditsFilm.phase, "playing");
  assert.equal(questCreditsFilmShown(state), false, "the screen yields to the Pause view and its Resume");
  assert.equal(reduceQuestState(state, { type: "credits-film", event: { type: "toggle" } }), state, "film input waits behind Pause");
  const failed = reduceQuestState(state, { type: "credits-film", event: { type: "failed" } });
  assert.deepEqual([failed.creditsFilm.phase, failed.creditsFilm.notice], ["closed", "failed"], "a late failure still lands");
  state = reduceQuestState(state, { type: "resume" });
  assert.equal(questCreditsFilmShown(state), true);
  assert.equal(reduceQuestState(reduceQuestState(state, { type: "pause", reason: "Paused" }), { type: "pause-home" }).creditsFilm.phase, "closed");
  assert.equal(reduceQuestState(state, { type: "exit" }).creditsFilm.phase, "closed", "leaving VR returns to the Credits page");
  assert.equal(reduceQuestState(state, { type: "exit" }).settingsCategory, "credits");
  assert.equal(reduceQuestState(state, { type: "nav", screen: "home" }).creditsFilm.phase, "closed");
});

test("film events are ignored away from the Credits page", () => {
  const audio = reduceQuestState(settings(), { type: "category", category: "audio" });
  assert.equal(reduceQuestState(audio, { type: "credits-film", event: { type: "open" } }), audio);
  const home = createQuestState();
  assert.equal(reduceQuestState(home, { type: "credits-film", event: { type: "open" } }), home);
  const muted = reduceQuestState(credits(), { type: "credits-film", event: { type: "muted" } });
  assert.equal(muted.creditsFilm.notice, "muted");
});

test("the Credits page leads with the shared Play end credits row and keeps every notice", () => {
  const prefs = normalizeQuestPreferences(DEFAULT_QUEST_PREFERENCES);
  const rows = getQuestSettingsRows("credits", prefs);
  const shared = creditsFilmRow({ reducedMotion: false });
  assert.deepEqual({ id: rows[0].id, label: rows[0].label, value: rows[0].value, description: rows[0].description, action: rows[0].action },
    { ...shared, action: "play-credits" });
  // Play the opening follows it, as on desktop.
  assert.deepEqual({ id: rows[1].id, label: rows[1].label, value: rows[1].value, description: rows[1].description, action: rows[1].action },
    { ...openingFilmRow({ reducedMotion: false }), action: "play-opening" });
  assert.deepEqual(rows.slice(2).map(row => row.id), ["project", "technology", "artwork", "typefaces", "steam-audio", "licenses"]);
  // The arenas' reverb credit is the desktop's own row, shared (shared/menu/settings.ts).
  const steam = rows.find(row => row.id === "steam-audio")!;
  assert.deepEqual([steam.label, steam.value, steam.description], [STEAM_AUDIO_CREDIT.label, STEAM_AUDIO_CREDIT.value, STEAM_AUDIO_CREDIT.description]);
  assert.equal(adjustQuestPreference(prefs, "play-opening"), prefs, "playing the opening never changes preferences");
  assert.ok(getQuestSettingsRows("credits", prefs, undefined, { reducedMotion: true })[1].description.endsWith(OPENING_FILM_COPY.row.reducedMotion));
  assert.equal(adjustQuestPreference(prefs, "play-credits"), prefs, "playing the film never changes preferences");
  assert.ok(getQuestSettingsRows("credits", prefs, undefined, { reducedMotion: true })[0].description.endsWith(CREDITS_FILM_COPY.row.reducedMotion));
  assert.equal(questText(CREDITS_FILM_COPY.title), "Crownfall: Aethelgard - End Credits");
});

test("the film screen is a 16:9 plane inside the menu panel, above the footer that keeps Back and Exit VR", () => {
  const { screen } = QUEST_FILM_LAYOUT;
  assert.ok(QUEST_VIEW_IDS.includes("View_Film"));
  assert.ok(Math.abs(screen.width / screen.height - CREDITS_FILM.width / CREDITS_FILM.height) < 1e-9);
  assert.ok(screen.x >= 0 && screen.y >= 0 && screen.x + screen.width <= QUEST_UI_LAYOUT.width);
  assert.ok(Math.abs(screen.x + screen.width / 2 - QUEST_UI_LAYOUT.width / 2) < 1e-9, "centred on the panel");
  assert.ok(screen.y + screen.height <= 610, "the film stays above the footer (Back, Pause, Recenter, Exit VR at y=610)");
  // World size at the default comfort: 100 panel units per local unit, panel scale 0.15, 1.5 m away.
  const metres = screen.width / 100 * QUEST_UI_LAYOUT.authoredScale;
  const degrees = 2 * Math.atan(metres / 2 / 1.5) * 180 / Math.PI;
  assert.ok(metres > 1.2 && metres < 1.5, `${metres} m wide`);
  assert.ok(degrees > 40 && degrees < 55, `${degrees} degrees wide`);
});

// The opening: at the first immersive entry of a page visit (the whole film on a first start, the title
// sequence afterwards, nothing with reduced motion), waiting for a Begin pinch; or replayed from Credits.
const firstStart = { seen: false, reducedMotion: false };
const laterStart = { seen: true, reducedMotion: false };
class MemoryStorage {
  values = new Map<string, string>();
  getItem(key: string) { return this.values.has(key) ? this.values.get(key)! : null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
}
/** A returning player's state on the Video settings page in the browser preview, before entering VR. */
const videoPage = () => apply(createQuestState(), { type: "nav", screen: "settings" }, { type: "category", category: "video" });

test("the first start automatically plays the opening over the inert menu", () => {
  let state = reduceQuestState(createQuestState(), { type: "enter", firstVisit: true, opening: firstStart });
  assert.deepEqual(state.opening, { phase: "starting", notice: null, sequence: 1, cut: "full", origin: "startup" });
  assert.equal(state.screen, "play", "the Play menu waits beneath the opening");
  assert.equal(questOpeningShown(state), true); assert.equal(questCreditsFilmShown(state), false);
  for (const event of [{ type: "nav", screen: "home" }, { type: "start-visit" }, { type: "skip-visit" }, { type: "home", panel: "chronicles" },
    { type: "category", category: "credits", film: true }, { type: "credits-film", event: { type: "open" } }] satisfies QuestEvent[]) {
    assert.equal(reduceQuestState(state, event), state, `${event.type} cannot act behind the opening`);
  }
  state = apply(state, { type: "back" }, { type: "exit" }, { type: "enter", firstVisit: true, opening: firstStart });
  assert.equal(openingFilmIsOpen(state.opening), false, "only the first entry of a page visit starts Crownfall");
  assert.equal(openingFilmIsOpen(reduceQuestState(createQuestState(), { type: "enter", firstVisit: true }).opening), false, "no opening without its start details");
});

test("later starts play only the title sequence; reduced motion plays nothing at startup", () => {
  const later = reduceQuestState(videoPage(), { type: "enter", firstVisit: false, opening: laterStart });
  assert.deepEqual([later.opening.phase, later.opening.cut, later.opening.origin], ["starting", "short", "startup"]);
  for (const seen of [false, true]) {
    const still = reduceQuestState(createQuestState(), { type: "enter", firstVisit: true, opening: { seen, reducedMotion: true } });
    assert.equal(openingFilmIsOpen(still.opening), false);
    assert.equal(still.screen, "play");
  }
});

test("Begin starts the opening as a new playthrough; Back skips it to the menu as it was", () => {
  let state = reduceQuestState(videoPage(), { type: "enter", firstVisit: false, opening: laterStart });
  assert.equal(questOpeningShown(state), true);
  state = reduceQuestState(state, { type: "opening", event: { type: "begin" } });
  assert.deepEqual([state.opening.phase, state.opening.sequence], ["starting", 1], "the Begin pinch starts it from the first frame");
  state = reduceQuestState(state, { type: "opening", event: { type: "playing" } });
  assert.equal(state.opening.phase, "playing");
  state = reduceQuestState(state, { type: "back" });
  assert.equal(state.opening.phase, "closed", "Back skips the opening");
  assert.deepEqual([state.screen, state.settingsCategory, state.entered], ["settings", "video", true], "the menu is as it was");
  assert.equal(questOpeningShown(state), false);
  const waiting = reduceQuestState(videoPage(), { type: "enter", firstVisit: false, opening: laterStart });
  const skipped = reduceQuestState(waiting, { type: "opening", event: { type: "skip" } });
  assert.deepEqual([skipped.opening.phase, skipped.screen, skipped.settingsCategory], ["closed", "settings", "video"], "Skip on the prompt lands there too");
  assert.equal(reduceQuestState(waiting, { type: "back" }).opening.phase, "closed", "Back skips the waiting prompt");
  const blocked = apply(waiting, { type: "opening", event: { type: "begin" } }, { type: "opening", event: { type: "blocked" } });
  assert.equal(blocked.opening.phase, "waiting", "a refused start waits for another pinch");
});

test("a startup opening that closes by any route records the first start; a Credits replay does not", () => {
  const begun = (from = reduceQuestState(createQuestState(), { type: "enter", firstVisit: true, opening: firstStart })) =>
    apply(from, { type: "opening", event: { type: "begin" } }, { type: "opening", event: { type: "playing" } });
  const routes: [string, (state: QuestState) => QuestState][] = [
    ["Back", state => reduceQuestState(state, { type: "back" })],
    ["the end", state => reduceQuestState(state, { type: "opening", event: { type: "ended" } })],
    ["a failure", state => reduceQuestState(state, { type: "opening", event: { type: "failed" } })],
    ["Skip while waiting", () => reduceQuestState(reduceQuestState(createQuestState(), { type: "enter", firstVisit: true, opening: firstStart }), { type: "opening", event: { type: "skip" } })],
    ["Exit VR", state => reduceQuestState(state, { type: "exit" })],
    ["Home from Pause", state => apply(state, { type: "pause", reason: "Break" }, { type: "pause-home" })],
  ];
  for (const [route, close] of routes) {
    const storage = new MemoryStorage();
    const before = route === "Skip while waiting" ? reduceQuestState(createQuestState(), { type: "enter", firstVisit: true, opening: firstStart }) : begun();
    const after = close(before);
    assert.equal(openingFilmIsOpen(after.opening), false, route);
    assert.equal(recordQuestOpeningSeen(before, after, storage), true, route);
    assert.equal(storage.getItem(OPENING_SEEN_KEY), OPENING_FILMS.full.id, route);
    // The next page visit then starts with the title sequence.
    const next = reduceQuestState(createQuestState(), { type: "enter", firstVisit: true, opening: { seen: openingSeen(storage), reducedMotion: false } });
    assert.equal(next.opening.cut, "short", route);
  }
  const storage = new MemoryStorage();
  const playing = begun();
  assert.equal(recordQuestOpeningSeen(createQuestState(), playing, storage), false, "opening is not finishing");
  assert.equal(recordQuestOpeningSeen(playing, reduceQuestState(playing, { type: "pause", reason: "Break" }), storage), false, "Pause keeps it open");
  const replay = apply(credits(false), { type: "opening", event: { type: "open", cut: "full", origin: "credits" } });
  assert.equal(recordQuestOpeningSeen(replay, reduceQuestState(replay, { type: "opening", event: { type: "ended" } }), storage), false);
  assert.equal(openingSeen(storage), false);
  const refusing = { getItem(): string | null { throw new Error("SecurityError"); }, setItem() { throw new Error("QuotaExceededError"); } };
  assert.equal(recordQuestOpeningSeen(playing, reduceQuestState(playing, { type: "back" }), refusing), false, "storage that refuses never throws");
  assert.equal(recordQuestOpeningSeen(playing, reduceQuestState(playing, { type: "back" }), null), false);
});

test("Pause keeps the opening behind an explicit Resume; a late failure still lands", () => {
  let state = reduceQuestState(createQuestState(), { type: "enter", firstVisit: true, opening: firstStart });
  state = reduceQuestState(state, { type: "pause", reason: "Bring a hand into view" });
  assert.equal(questOpeningShown(state), false, "the screen yields to the Pause view and its Resume");
  assert.equal(reduceQuestState(state, { type: "opening", event: { type: "begin" } }), state, "Begin waits behind Pause");
  assert.equal(reduceQuestState(state, { type: "back" }), state, "Back is held while paused");
  state = reduceQuestState(state, { type: "resume" });
  assert.deepEqual([questOpeningShown(state), state.opening.phase], [true, "starting"]);
  state = apply(state, { type: "opening", event: { type: "begin" } }, { type: "opening", event: { type: "playing" } }, { type: "pause", reason: "Break" });
  assert.equal(state.opening.phase, "playing", "the film keeps its place; the runtime pauses the media while hidden");
  const failed = reduceQuestState(state, { type: "opening", event: { type: "failed" } });
  assert.deepEqual([failed.opening.phase, failed.opening.notice], ["closed", "failed"]);
  const muted = reduceQuestState(state, { type: "opening", event: { type: "muted" } });
  assert.equal(muted.opening.notice, "muted");
  assert.equal(reduceQuestState(state, { type: "exit" }).opening.phase, "closed", "leaving VR closes it");
});

test("Play the opening replays the whole film from Credits, started by its pinch, and returns to Credits", () => {
  let state = credits(false);
  state = reduceQuestState(state, { type: "opening", event: { type: "open", cut: "full", origin: "credits" } });
  assert.deepEqual(state.opening, { phase: "starting", notice: null, sequence: 1, cut: "full", origin: "credits" }, "no Begin prompt: the row's pinch starts it");
  assert.equal(questOpeningShown(state), true);
  state = apply(state, { type: "opening", event: { type: "playing" } }, { type: "opening", event: { type: "ended" } });
  assert.deepEqual([state.screen, state.settingsCategory, state.opening.phase], ["settings", "credits", "closed"]);
  state = apply(state, { type: "opening", event: { type: "open", cut: "full", origin: "credits" } }, { type: "back" });
  assert.deepEqual([state.screen, state.settingsCategory, state.opening.phase], ["settings", "credits", "closed"], "Back returns to Credits");
  assert.equal(state.opening.sequence, 2, "a replay is a new playthrough");
  state = reduceQuestState(state, { type: "back" });
  assert.equal(state.settingsCategory, null, "a second Back leaves Credits as before");
  const audio = reduceQuestState(settings(), { type: "category", category: "audio" });
  assert.equal(reduceQuestState(audio, { type: "opening", event: { type: "open", cut: "full", origin: "credits" } }), audio, "only the Credits page replays it");
  assert.equal(reduceQuestState(credits(false), { type: "opening", event: { type: "open", cut: "short", origin: "startup" } }).opening.phase, "closed", "the startup opening opens only on entry");
});

test("the opening and the end-credits film are never open together", () => {
  // The end credits playing in the browser preview, then the first entry: the opening replaces them.
  const preview = reduceQuestState(apply(createQuestState(), { type: "nav", screen: "settings" }), { type: "category", category: "credits", film: true });
  assert.equal(creditsFilmIsOpen(preview.creditsFilm), true);
  const entered = reduceQuestState(preview, { type: "enter", firstVisit: false, opening: laterStart });
  assert.deepEqual([entered.creditsFilm.phase, entered.opening.phase, entered.settingsCategory], ["closed", "starting", "credits"]);
  // Play the opening replaces a playing end-credits film (its own row is behind the film, but the rule holds).
  const replay = reduceQuestState(apply(credits(), { type: "credits-film", event: { type: "playing" } }), { type: "opening", event: { type: "open", cut: "full", origin: "credits" } });
  assert.deepEqual([replay.creditsFilm.phase, replay.opening.phase], ["closed", "starting"]);
  assert.equal(reduceQuestState(replay, { type: "credits-film", event: { type: "open" } }), replay, "Play end credits waits behind the opening");
  // A deterministic walk through every event that opens, closes or covers either film.
  const pool: QuestEvent[] = [
    { type: "enter", firstVisit: true, opening: firstStart }, { type: "enter", firstVisit: false, opening: laterStart }, { type: "exit" },
    { type: "nav", screen: "settings" }, { type: "nav", screen: "home" }, { type: "category", category: "credits", film: true },
    { type: "category", category: "credits" }, { type: "credits-film", event: { type: "open" } }, { type: "credits-film", event: { type: "playing" } },
    { type: "credits-film", event: { type: "ended" } }, { type: "opening", event: { type: "open", cut: "full", origin: "credits" } },
    { type: "opening", event: { type: "begin" } }, { type: "opening", event: { type: "playing" } }, { type: "opening", event: { type: "blocked" } },
    { type: "opening", event: { type: "ended" } }, { type: "opening", event: { type: "failed" } }, { type: "back" },
    { type: "pause", reason: "Break" }, { type: "resume" }, { type: "pause-home" }, { type: "skip-visit" }, { type: "confirm" }, { type: "cancel" },
    { type: "nav", screen: "play" }, { type: "play", id: "chapters" }, { type: "chapter", index: 0 }, { type: "chapter", index: 1 },
  ];
  let seed = 7;
  const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  let openings = 0, both = 0;
  for (let walk = 0; walk < 300; walk++) {
    let state = createQuestState();
    for (let step = 0; step < 40; step++) {
      state = reduceQuestState(state, pool[Math.floor(random() * pool.length)]);
      if (openingFilmIsOpen(state.opening)) openings++;
      if (openingFilmIsOpen(state.opening) && creditsFilmIsOpen(state.creditsFilm)) both++;
      assert.ok(!(questOpeningShown(state) && questCreditsFilmShown(state)));
      if (questOpeningShown(state)) assert.equal(state.modal, null, "no dialog under the opening");
    }
  }
  assert.ok(openings > 100, `the walk reaches the opening (${openings} steps)`);
  assert.equal(both, 0);
});

test("the startup opening leaves My Legacy, Chronicles and the Showcase stages to a later start", () => {
  const places: [string, QuestState][] = [
    ["legacy", reduceQuestState(createQuestState(), { type: "home", panel: "legacy" })],
    ["chronicles", chronicles()],
    ["arenas", apply(createQuestState(), { type: "nav", screen: "showcase" }, { type: "showcase", view: "arenas" })],
    ["library", apply(createQuestState(), { type: "nav", screen: "showcase" }, { type: "showcase", view: "battles" })],
  ];
  for (const [place, state] of places) {
    assert.equal(state.screen, place);
    const entered = reduceQuestState(state, { type: "enter", firstVisit: false, opening: laterStart });
    assert.deepEqual([entered.screen, openingFilmIsOpen(entered.opening)], [place, false], place);
  }
  // Match setup is a menu view too; Pause keeps its opening behind Resume.
  const dialog = reduceQuestState(apply(play(), { type: "play", id: "classic" }), { type: "enter", firstVisit: false, opening: laterStart });
  assert.equal(dialog.screen, "match-setup");
  assert.deepEqual([dialog.modal, dialog.opening.phase], [null, "starting"]);
  const paused = reduceQuestState(reduceQuestState(play(), { type: "pause", reason: "Away" }), { type: "enter", firstVisit: false, opening: laterStart });
  assert.deepEqual([paused.paused, paused.opening.phase, questOpeningShown(paused)], [true, "starting", false]);
});

test("the opening's Quest copy is printable ASCII and both cuts fit the 16:9 film screen", () => {
  const strings = (value: unknown): string[] => typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];
  for (const copy of strings(OPENING_FILM_COPY)) assert.match(questText(copy), /^[\x20-\x7e]*$/u, copy);
  assert.equal(questText(OPENING_FILM_COPY.title.toUpperCase()), "CROWNFALL: AETHELGARD - OPENING");
  const { screen } = QUEST_FILM_LAYOUT;
  for (const film of Object.values(OPENING_FILMS)) assert.ok(Math.abs(screen.width / screen.height - film.width / film.height) < 1e-9, film.id);
  assert.notEqual(QUEST_FILM_LAYOUT.openingName, QUEST_FILM_LAYOUT.name);
  // The prompt and its two hand-sized actions sit inside the screen, above the caption and the footer.
  const { prompt } = QUEST_FILM_LAYOUT;
  assert.ok(prompt.y > screen.y && prompt.actionY - 9 + QUEST_UI_LAYOUT.minimumHitSize < screen.y + screen.height);
});

// The Story-mode prologue, "The Name They Buried", plays from the Prologue entry in Chapters.
const chaptersPage = () => apply(createQuestState(), { type: "enter", firstVisit: false }, { type: "nav", screen: "play" }, { type: "play", id: "chapters" });

test("the Prologue entry plays the prologue film from its own pinch and returns to Chapters", () => {
  let state = reduceQuestState(chaptersPage(), { type: "chapter", index: 0 });
  assert.deepEqual(state.opening, { phase: "starting", notice: null, sequence: 1, cut: "prologue", origin: "chapters" }, "no Begin prompt: the tile pinch starts it");
  assert.deepEqual([state.screen, state.chapterIndex, state.modal], ["chapters", 0, null], "no preview dialog");
  assert.equal(questOpeningShown(state), true);
  for (const event of [{ type: "chapter", index: 1 }, { type: "nav", screen: "home" }, { type: "credits-film", event: { type: "open" } }] satisfies QuestEvent[]) {
    assert.equal(reduceQuestState(state, event), state, `${event.type} waits behind the prologue`);
  }
  state = apply(state, { type: "opening", event: { type: "playing" } }, { type: "opening", event: { type: "ended" } });
  assert.deepEqual([state.screen, state.chapterIndex, state.opening.phase, state.modal], ["chapters", 1, "closed", "chapter-preview"], "the end introduces Chapter One");
  assert.equal(hasWatchedPrologue(state.storyProgress), true);
  assert.equal(storyChapters(state.storyProgress)[1].status, 'coming-soon');
  state = reduceQuestState(state, { type: "confirm" });
  state = reduceQuestState(state, { type: "chapter", index: 0 });
  assert.equal(state.opening.sequence, 2, "choosing it again is a new playthrough");
  assert.equal(reduceQuestState(state, { type: "back" }).screen, "chapters", "Back skips the film, not Chapters");
  assert.equal(apply(state, { type: "back" }, { type: "back" }).screen, "play", "Back skips a replay to selection, then leaves Chapters");
});

test("Back skips the prologue without completing it; leaving Chapters by any route closes it", () => {
  const playing = apply(chaptersPage(), { type: "chapter", index: 0 }, { type: "opening", event: { type: "playing" } });
  const back = reduceQuestState(playing, { type: "back" });
  assert.deepEqual([back.opening.phase, back.screen, back.chapterIndex, back.modal], ["closed", "chapters", 0, null]);
  assert.equal(hasWatchedPrologue(back.storyProgress), false);
  // Pause holds it behind Resume; Home from Pause and Exit VR close it.
  const paused = reduceQuestState(playing, { type: "pause", reason: "Break" });
  assert.deepEqual([questOpeningShown(paused), paused.opening.phase], [false, "playing"]);
  assert.equal(questOpeningShown(reduceQuestState(paused, { type: "resume" })), true);
  const home = reduceQuestState(paused, { type: "pause-home" });
  assert.deepEqual([home.screen, home.opening.phase], ["home", "closed"]);
  assert.equal(reduceQuestState(playing, { type: "exit" }).opening.phase, "closed");
  const failed = reduceQuestState(paused, { type: "opening", event: { type: "failed" } });
  assert.deepEqual([failed.opening.phase, failed.opening.notice, failed.screen], ["closed", "failed", "pause"], "a late failure still lands");
  // The first entry of a page visit replaces a prologue started in the browser preview with the startup opening.
  const preview = apply(createQuestState(), { type: "nav", screen: "play" }, { type: "play", id: "chapters" }, { type: "chapter", index: 0 });
  const entered = reduceQuestState(preview, { type: "enter", firstVisit: false, opening: laterStart });
  assert.deepEqual([entered.opening.cut, entered.opening.origin, entered.opening.phase, entered.screen], ["short", "startup", "starting", "chapters"]);
});

test("the prologue never records the first start, by any route", () => {
  const playing = apply(chaptersPage(), { type: "chapter", index: 0 }, { type: "opening", event: { type: "playing" } });
  const storage = new MemoryStorage();
  for (const close of [{ type: "back" }, { type: "exit" }, { type: "opening", event: { type: "ended" } }, { type: "opening", event: { type: "failed" } }] satisfies QuestEvent[]) {
    const after = reduceQuestState(playing, close);
    assert.equal(openingFilmIsOpen(after.opening), false, close.type);
    assert.equal(recordQuestOpeningSeen(playing, after, storage), false, close.type);
  }
  assert.equal(recordQuestOpeningSeen(playing, apply(playing, { type: "pause", reason: "Break" }, { type: "pause-home" }), storage), false);
  assert.equal(openingSeen(storage), false);
  assert.equal(questText(OPENING_FILM_COPY.titles.prologue.toUpperCase()), "CROWNFALL: AETHELGARD - PROLOGUE");
  assert.notEqual(QUEST_FILM_LAYOUT.prologueName, QUEST_FILM_LAYOUT.openingName);
});

// The House Ealdholt opening plays once, from the My Legacy tile, before a first visit to My Legacy (in every build).
const homePage = () => apply(createQuestState(), { type: "enter", firstVisit: false }, { type: "nav", screen: "home" });
const legacyFilm = () => reduceQuestState(homePage(), { type: "home", panel: "legacy", film: true });

test("the My Legacy tile plays the House Ealdholt opening from its own pinch, and My Legacy follows it", () => {
  let state = legacyFilm();
  assert.deepEqual(state.opening, { phase: "starting", notice: null, sequence: 1, cut: "ealdholt", origin: "legacy" }, "no Begin prompt: the tile pinch starts it");
  assert.deepEqual([state.screen, state.modal], ["home", null], "My Legacy is not entered, so nothing of the village loads, while the film plays");
  assert.equal(questOpeningShown(state), true);
  for (const event of [{ type: "home", panel: "legacy" }, { type: "home", panel: "legacy", film: true }, { type: "nav", screen: "play" }, { type: "credits-film", event: { type: "open" } }] satisfies QuestEvent[]) {
    assert.equal(reduceQuestState(state, event), state, `${event.type} waits behind the film`);
  }
  state = apply(state, { type: "opening", event: { type: "playing" } }, { type: "opening", event: { type: "ended" } });
  assert.deepEqual([state.screen, state.previousScreen, state.opening.phase, state.modal], ["legacy", "legacy", "closed", null], "its end opens My Legacy");
  assert.equal(reduceQuestState(state, { type: "back" }).screen, "home", "Back then leaves My Legacy as before");
  // Skip (the film's own action) and Back both skip into My Legacy; a film that cannot play still opens it.
  const playing = reduceQuestState(legacyFilm(), { type: "opening", event: { type: "playing" } });
  for (const close of [{ type: "back" }, { type: "opening", event: { type: "skip" } }, { type: "opening", event: { type: "failed" } }] satisfies QuestEvent[]) {
    const after = reduceQuestState(playing, close);
    assert.deepEqual([after.screen, after.opening.phase], ["legacy", "closed"], close.type);
  }
  // Without the film (a later visit, reduced motion, automation, or the Bannerhold) the tile opens My Legacy at once.
  const direct = reduceQuestState(homePage(), { type: "home", panel: "legacy" });
  assert.deepEqual([direct.screen, direct.opening.phase], ["legacy", "closed"]);
  assert.equal(reduceQuestState(homePage(), { type: "home", panel: "chronicles", film: true }).opening.phase, "closed", "only My Legacy has this film");
  assert.equal(questText(OPENING_FILM_COPY.titles.ealdholt.toUpperCase()), "HOUSE EALDHOLT");
  assert.equal(new Set([QUEST_FILM_LAYOUT.name, QUEST_FILM_LAYOUT.openingName, QUEST_FILM_LAYOUT.prologueName, QUEST_FILM_LAYOUT.ealdholtName]).size, 4);
});

test("Pause holds the House Ealdholt opening; Home from Pause and leaving VR close it without entering My Legacy", () => {
  const playing = reduceQuestState(legacyFilm(), { type: "opening", event: { type: "playing" } });
  const paused = reduceQuestState(playing, { type: "pause", reason: "Break" });
  assert.deepEqual([questOpeningShown(paused), paused.opening.phase, paused.previousScreen], [false, "playing", "home"]);
  assert.equal(questOpeningShown(reduceQuestState(paused, { type: "resume" })), true);
  const home = reduceQuestState(paused, { type: "pause-home" });
  assert.deepEqual([home.screen, home.opening.phase, home.paused], ["home", "closed", false]);
  const left = reduceQuestState(playing, { type: "exit" });
  assert.deepEqual([left.screen, left.opening.phase, left.entered], ["home", "closed", false]);
  const failed = reduceQuestState(paused, { type: "opening", event: { type: "failed" } });
  assert.deepEqual([failed.opening.phase, failed.opening.notice, failed.screen, failed.previousScreen], ["closed", "failed", "pause", "home"], "a failure behind Pause leaves Home in place");
  // The first entry of a page visit replaces a film started in the browser preview with the startup opening.
  const preview = reduceQuestState(reduceQuestState(createQuestState(), { type: "nav", screen: "home" }), { type: "home", panel: "legacy", film: true });
  const entered = reduceQuestState(preview, { type: "enter", firstVisit: false, opening: laterStart });
  assert.deepEqual([entered.opening.cut, entered.opening.origin, entered.screen], ["short", "startup", "play"]);
});

test("the House Ealdholt opening is recorded once shown, under its own key, and never as the first start", () => {
  const playing = reduceQuestState(legacyFilm(), { type: "opening", event: { type: "playing" } });
  for (const close of [{ type: "back" }, { type: "exit" }, { type: "opening", event: { type: "skip" } }, { type: "opening", event: { type: "ended" } }] satisfies QuestEvent[]) {
    const storage = new MemoryStorage(), after = reduceQuestState(playing, close);
    assert.equal(recordEaldholtOpeningSeen(playing, after, storage), true, close.type);
    assert.equal(recordQuestOpeningSeen(playing, after, storage), false, close.type);
    assert.deepEqual([...storage.values.keys()], [EALDHOLT_OPENING_SEEN_KEY], close.type);
    assert.equal(recordEaldholtOpeningSeen(after, after, new MemoryStorage()), false, "recorded as it closes, once");
  }
  const storage = new MemoryStorage();
  assert.equal(recordEaldholtOpeningSeen(playing, apply(playing, { type: "pause", reason: "Break" }, { type: "pause-home" }), storage), true, "Home from Pause");
  assert.equal(ealdholtOpeningSeen(storage), true);
  const unrecorded = new MemoryStorage();
  assert.equal(recordEaldholtOpeningSeen(playing, reduceQuestState(playing, { type: "opening", event: { type: "failed" } }), unrecorded), false, "a film that could not play is offered again");
  assert.equal(recordEaldholtOpeningSeen(homePage(), legacyFilm(), unrecorded), false, "opening is not closing");
  assert.equal(recordEaldholtOpeningSeen(playing, reduceQuestState(playing, { type: "pause", reason: "Break" }), unrecorded), false, "Pause keeps it open");
  const prologue = apply(chaptersPage(), { type: "chapter", index: 0 }, { type: "opening", event: { type: "playing" } });
  assert.equal(recordEaldholtOpeningSeen(prologue, reduceQuestState(prologue, { type: "back" }), unrecorded), false, "no other film counts");
  assert.equal(unrecorded.values.size, 0);
  const refusing = { getItem(): string | null { throw new Error("SecurityError"); }, setItem() { throw new Error("QuotaExceededError"); } };
  assert.equal(recordEaldholtOpeningSeen(playing, reduceQuestState(playing, { type: "back" }), refusing), false, "storage that refuses never throws");
  assert.equal(recordEaldholtOpeningSeen(playing, reduceQuestState(playing, { type: "back" }), null), false);
});
