import { getChronicleRecords, getHotspotRecords } from '../../shared/chronicles/content';
import type { ChronicleCollectionId, ChronicleRecord } from '../../shared/chronicles/types';
import { MENU_LAYOUT } from '../../shared/menu/theme';
import { CREDITS_FILM } from '../../shared/menu/credits-film';

// Stable native UIKitML IDs. Runtime wiring lives in the menu system.
export const QUEST_VIEW_IDS = [
  'View_Home', 'View_Play', 'View_Showcase', 'View_Chapters',
  'View_Settings', 'View_Arenas', 'View_Library', 'View_Modal',
  'View_Onboarding', 'View_Visit', 'View_Pause', 'View_SettingsDetail',
  'View_Chronicles', 'View_Film', 'View_Encyclopedia',
] as const;

export type QuestViewId = typeof QUEST_VIEW_IDS[number];

export const QUEST_FIXED_ACTION_IDS = [
  'Nav_Home', 'Nav_Play', 'Nav_Showcase', 'Nav_Settings',
  'Btn_Back', 'Btn_VisitReplay', 'Btn_Pause', 'Btn_Recenter', 'Btn_Exit', 'Btn_EnterVR',
  'Btn_RetryCreature',
  'Btn_ResetSettings',
  'Btn_Confirm', 'Btn_Cancel', 'Btn_StartVisit', 'Btn_SkipVisit',
  'Btn_VisitNext', 'Btn_VisitBack', 'Btn_VisitFinish',
  'Btn_Resume', 'Btn_PauseHome',
  // The opening's press-to-begin prompt on the film screen (Quest Browser plays sound only from a pinch).
  'Btn_OpeningBegin', 'Btn_OpeningSkip',
] as const;

export const QUEST_FIXED_TEXT_IDS = [
  'Modal_Title', 'Modal_Description', 'Modal_Note',
  'Settings_Title', 'Settings_Description', 'Settings_Category', 'Settings_Status',
  'Onboarding_Title', 'Onboarding_Body',
  'Visit_Title', 'Visit_Body', 'Visit_Count',
  'Arena_Title', 'Arena_Count',
  'Pause_Title', 'Pause_Body',
  'Status_Tracking', 'Status_Hint', 'Status_Boot',
  'Chronicles_Title', 'Record_Title', 'Record_Label', 'Record_Meaning', 'Record_Body',
  'Opening_Prompt', 'Opening_Note',
] as const;

export const QUEST_SETTING_ROWS = 10;

/** Native, hand-sized playback and archive controls. These IDs are generated, never inferred from labels. */
export const QUEST_SHOWCASE_ACTION_IDS = [
  'Showcase_First', 'Showcase_Previous', 'Showcase_Play', 'Showcase_Next', 'Showcase_Last',
  'Showcase_Speed', 'Showcase_Save', 'Showcase_Generate', 'Showcase_Archive',
  'Showcase_Create', 'Showcase_PagePrevious', 'Showcase_PageNext', 'Showcase_Reload',
  'Showcase_DeleteCancel', 'Showcase_DeleteConfirm', 'Showcase_Retry',
  ...Array.from({ length: 5 }, (_, i) => `Showcase_Seek_${i}`),
  ...Array.from({ length: 4 }, (_, i) => `Showcase_Arena_${i}`),
  ...Array.from({ length: 3 }, (_, i) => `Showcase_Replay_${i}`),
  ...Array.from({ length: 3 }, (_, i) => `Showcase_Delete_${i}`),
] as const;

export const QUEST_SHOWCASE_TEXT_IDS = [
  'Showcase_Title', 'Showcase_State', 'Showcase_Move', 'Showcase_Turn', 'Showcase_Count',
  'Showcase_Result', 'Showcase_Notice', 'Showcase_Progress', 'Showcase_Page',
  'Showcase_EmptyTitle', 'Showcase_EmptyBody', 'Showcase_DeleteTitle', 'Showcase_DeleteBody',
  ...Array.from({ length: 3 }, (_, i) => `Showcase_ReplayTitle_${i}`),
  ...Array.from({ length: 3 }, (_, i) => `Showcase_ReplayDetail_${i}`),
] as const;
// Platform adaptation shared by the generator and runtime: UIKitML builds each
// Barlow atlas with UIKit's default printable-ASCII charset, so typographic
// dashes, curly quotes and middle dots are shown in their ASCII forms on Quest.
export const questText = (value: string): string => value.replace(/[‘’]/gu, "'").replace(/[“”]/gu, '"').replace(/[–—]/gu, '-').replace(/·/gu, '/');

// Chronicles names its panes and controls from shared ids: one tab per exhibit
// and one button per Atlas hotspot, Interregnum stop and Laws article. The
// Atlas map itself is a world-space diorama whose objects carry the diorama,
// marker and ground names. Back closes an open record, so the record panel
// needs no close control. A wordless bar shows while the archive builds, and
// the record panel carries a chip for the canon marker of unapproved words.
const CHRONICLE_CONTROL_PREFIX = { atlas: 'Hotspot', interregnum: 'Stop', laws: 'Article' } as const;
export const QUEST_CHRONICLE_IDS = {
  record: 'Record_Panel',
  diorama: 'Atlas_Diorama',
  ground: 'Atlas_Ground',
  /** The manifest asset the diorama drapes with the painting. */
  mapAsset: 'chronicles-map',
  loading: 'Chronicles_Loading',
  loadingFill: 'Chronicles_Loading_Fill',
  failure: 'Chronicles_Load_Failure',
  recordMarker: 'Record_Marker',
  tab: (exhibit: ChronicleCollectionId): string => `Exhibit_${exhibit}`,
  pane: (exhibit: ChronicleCollectionId): string => `Chronicles_${exhibit}`,
  control: (record: Pick<ChronicleRecord, 'id' | 'exhibit'>): string => `${CHRONICLE_CONTROL_PREFIX[record.exhibit]}_${record.id}`,
  marker: (record: Pick<ChronicleRecord, 'id'>): string => `Marker_${record.id}`,
} as const;
/** Records with their own button, in exhibit order. Nation accounts have none yet. */
export const QUEST_CHRONICLE_CONTROLS: readonly ChronicleRecord[] = [
  ...getHotspotRecords(), ...getChronicleRecords('interregnum'), ...getChronicleRecords('laws'),
];
/**
 * The record panel's column and its top on each exhibit, below that exhibit's
 * controls, and the lower edge of the footer row the diorama keeps below.
 */
export const QUEST_CHRONICLE_LAYOUT = {
  record: { x: 361, width: 558 },
  recordTop: { atlas: 150, interregnum: 316, laws: 272 },
  footer: 660,
  /** The loading bar's track, between the tabs and the exhibit controls. */
  loading: { x: 128, y: 127, width: 1024, height: 8 },
} as const;
/**
 * Every region the Chronicles view draws in while the archive is open, in panel
 * units: the tab and control band, the record column at its tallest, and the
 * footer actions shown in XR (Back; Pause, Recenter and Exit VR). The control
 * surface keeps these clear of the monument, and check:sync keeps the
 * generated view inside them.
 */
export const QUEST_CHRONICLE_EXTENT: readonly { id: string; x: number; y: number; width: number; height: number }[] = [
  { id: 'band', x: 105, y: 68, width: 1070, height: 232 },
  { id: 'record', x: 361, y: 150, width: 558, height: 440 },
  { id: 'back', x: 105, y: 610, width: 90, height: 50 },
  { id: 'actions', x: 580, y: 610, width: 266, height: 50 },
];

/**
 * The encyclopedia reader on Quest (docs/chronicles/ENCYCLOPEDIA.md): its own view over the
 * menu panel at the menu's pose, opened from Chronicles. A column of lists on the left
 * (shelves, the index, an article's contents, the links on the page, related reading, search
 * by keypad, bookmarks) and the page on the right, read a page at a time with Previous and
 * Next. Every target is at least the menu's 50-unit hit size; text is never under 16 units.
 */
export type QuestEncyclopediaMode = 'shelves' | 'index' | 'contents' | 'links' | 'related' | 'marks' | 'search' | 'results' | 'bookmarks';
export const QUEST_ENCYCLOPEDIA_MODES: readonly QuestEncyclopediaMode[] = ['shelves', 'index', 'contents', 'links', 'related', 'marks', 'search', 'bookmarks'];
export const QUEST_ENCYCLOPEDIA_KEYS: readonly string[] = [...'abcdefghijklmnopqrstuvwxyz'.split(''), 'space', 'delete', 'clear', 'results'];
export const QUEST_ENCYCLOPEDIA_IDS = {
  view: 'View_Encyclopedia',
  /** The doorway in the Chronicles view's tab band. */
  open: 'Chronicles_Encyclopedia',
  title: 'Enc_Title', crumb: 'Enc_Crumb', heading: 'Enc_Heading', meta: 'Enc_Meta', text: 'Enc_Text', page: 'Enc_Page',
  prevPage: 'Enc_PrevPage', nextPage: 'Enc_NextPage', bookmark: 'Enc_Bookmark', close: 'Enc_Close',
  /** An article's game on the board (replays.ts): beside the title, shown only for an article that has one. */
  watch: 'Enc_Watch',
  listPrev: 'Enc_ListPrev', listNext: 'Enc_ListNext', listCount: 'Enc_ListCount', listPane: 'Enc_List',
  query: 'Enc_Query', keypad: 'Enc_Keypad',
  mode: (mode: QuestEncyclopediaMode): string => `Enc_Mode_${mode}`,
  slot: (index: number): string => `Enc_Slot_${index}`,
  key: (key: string): string => `Enc_Key_${key}`,
} as const;
export const QUEST_ENCYCLOPEDIA_LAYOUT = {
  /** List slots shown at once in the left column. */
  slots: 6,
  left: { x: 105, width: 370 },
  right: { x: 500, width: 675 },
  rows: { title: 60, modes: 116, list: 228, pager: 556 },
  slotHeight: 50,
  gap: 4,
  /** Characters per page of article text at 17-unit type in the reading column. */
  pageBudget: 640,
  /** The reading column's text block: top and height. */
  text: { y: 246, height: 300 },
  /** Watch the Gambit, at the right of the title row; the title narrows to clear it while it shows. */
  watch: { width: 200, gap: 10 },
} as const;

/**
 * The entrance to the library on the native panel (shared/chronicles/encyclopedia/entrance.ts): a flat,
 * stationary adaptation of the desktop's doors. A wall over the whole reader with a lintel bearing the
 * library's title and a row of lamps, and two tall leaves in the doorway that narrow toward their hinges
 * (the swing seen face on) while the lamps are lit, then the wall fades to the reader. Nothing travels
 * toward the visitor. Hidden (display none) except while the doors play; while shown it takes every press
 * in the reader, and a press skips to the end. Ids start with `Enc_`, so the reader's press rule covers them.
 */
const ENC_AREA = {
  x: QUEST_ENCYCLOPEDIA_LAYOUT.left.x,
  y: QUEST_ENCYCLOPEDIA_LAYOUT.rows.title,
  width: QUEST_ENCYCLOPEDIA_LAYOUT.right.x + QUEST_ENCYCLOPEDIA_LAYOUT.right.width - QUEST_ENCYCLOPEDIA_LAYOUT.left.x,
  height: QUEST_ENCYCLOPEDIA_LAYOUT.rows.pager + QUEST_ENCYCLOPEDIA_LAYOUT.slotHeight - QUEST_ENCYCLOPEDIA_LAYOUT.rows.title,
} as const;
const ENC_DOORWAY = { width: 360, y: 168 } as const;
export const QUEST_ENCYCLOPEDIA_ENTRANCE = {
  ids: {
    overlay: 'Enc_Entrance', hall: 'Enc_Entrance_Hall', doorLeft: 'Enc_Door_Left', doorRight: 'Enc_Door_Right',
    lintel: 'Enc_Lintel', lintelTitle: 'Enc_Lintel_Title',
    lamp: (index: number): string => `Enc_Lamp_${index}`,
  },
  /** The wall: the reader's whole extent, from the title row to the foot of the pager row. */
  area: ENC_AREA,
  /** The lintel over the doorway, in panel units; the title and the lamp row are placed inside it. */
  lintel: { x: ENC_AREA.x + ENC_AREA.width / 2 - 300, y: 72, width: 600, height: 80, titleY: 10, titleHeight: 32, titleSize: 26 },
  lamps: { count: 7, size: 12, gap: 30, y: 56 },
  /** The doorway the two leaves fill, centred under the lintel, down to the threshold. */
  doorway: {
    x: ENC_AREA.x + ENC_AREA.width / 2 - ENC_DOORWAY.width / 2, y: ENC_DOORWAY.y, width: ENC_DOORWAY.width,
    height: ENC_AREA.y + ENC_AREA.height - 10 - ENC_DOORWAY.y,
  },
  /** How much of its width each leaf gives up when fully open: a sliver stays at the hinge. */
  openShare: 0.86,
  /** Opacity of an unlit lamp, and of the hall's lamplight before any lamp is lit (1 with all lit). */
  lampDim: 0.2, hallDim: 0.3,
  /** Above every element of the reader (its text is at 3). */
  zIndex: 8,
} as const;

/**
 * The film screen (the end credits, the opening and the prologue), in panel units on the
 * desktop reference grid. It is a 16:9 world-space video plane parented to the
 * menu panel, so it follows Menu Distance, Height, Posture, Text Size and
 * Recenter exactly as the panel does. At the default 1.5 m it is about 1.34 m
 * wide (48 degrees), above the footer row that keeps Back, Pause, Recenter and
 * Exit VR in reach. While the opening waits for its pinch the plane is hidden
 * and the framed black screen shows the prompt with Begin and Skip.
 */
const FILM_WIDTH = MENU_LAYOUT.reference.width * 0.7;
const FILM_HEIGHT = FILM_WIDTH * CREDITS_FILM.height / CREDITS_FILM.width;
export const QUEST_FILM_LAYOUT = {
  screen: { x: (MENU_LAYOUT.reference.width - FILM_WIDTH) / 2, y: 40, width: FILM_WIDTH, height: FILM_HEIGHT },
  /** The plane sits this far in front of the panel surface, in panel-local units (100 panel units = 1). */
  depth: 0.02,
  name: 'Crownfall End Credits Screen',
  openingName: 'Crownfall Opening Screen',
  prologueName: 'Crownfall Prologue Screen',
  ealdholtName: 'Crownfall House Ealdholt Screen',
  /** The opening's prompt, note and its two hand-sized actions, centred on the screen. */
  prompt: { y: 40 + FILM_HEIGHT / 2 - 82, height: 30, noteY: 40 + FILM_HEIGHT / 2 - 40, actionY: 40 + FILM_HEIGHT / 2 + 40 },
} as const;

export const QUEST_UI_LAYOUT = {
  width: MENU_LAYOUT.reference.width,
  height: MENU_LAYOUT.reference.height,
  authoredScale: 0.15,
  minimumHitSize: 50,
  manifestId: 'crownfall-menu',
  documentPath: 'ui/menu.uikitml',
} as const;
