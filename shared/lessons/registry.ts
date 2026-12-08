/**
 * Every lesson in Crownfall, as data: the First Lesson (shared/play/tutorial, played on the real board by its own
 * runtime) and the short lessons for each part of the game, built on the same pattern. A lesson belongs to an area of
 * the game and is a few steps. Each step names its spoken line (lines.ts, `<lesson>.<step>`), the real action that opens
 * it (a gate: a named signal the platform reads from the screen's own state or events), the control it points to (a
 * target: the spotlight and the ghost pointer or hand go there) and the gesture shown first. What a signal or a target
 * is on a given screen lives with that screen's platform (main game/src/lessons/bindings.ts on desktop, the Quest menu
 * system on Quest), so a lesson here is only words, gates and demonstrations.
 *
 * A step or a lesson that needs something a build or a device lacks (the full village, tracked hands, immersive AR,
 * vr-hands' palm menu, Online Duel) is left out where it is missing (plan.ts). The milestone-2 lessons (Mixed Reality,
 * the hand menu, Online Duel) are here as data and gates only; their screens live on other branches, which only need to
 * report the capability and emit the signals (signals.ts).
 */

export type LessonId =
  | "first" | "welcome" | "ealdholt" | "play-setup" | "match" | "chapters" | "chronicles" | "showcase" | "settings"
  | "mixed-reality" | "hand-menu" | "online-duel";

/** Where in the game a lesson is offered. */
export type LessonArea =
  | "menu" | "legacy-ealdholt" | "play-setup" | "match" | "match-board" | "chapters" | "chronicles" | "showcase" | "settings"
  | "mr-table" | "hand-menu" | "online";

export type LessonPlatform = "desktop" | "quest";
/** The input a how-to line is written for. Desktop: the mouse and keyboard, or a gamepad. Quest: hands or controllers. */
export type LessonInput = "hands" | "controllers" | "mouse" | "gamepad";

/** What a lesson or step may need. A capability missing here hides it (plan.ts). */
export type LessonCapability =
  /** The full village, House Ealdholt, is installed in this build. My Legacy's only lesson is House Ealdholt's: a build
   * without the village has no My Legacy lesson. */
  | "ealdholt"
  /** The village's Quest experience offers walking at life size, with teleport and the comfort vignette (reported by
   * main-game-vr/src/legacy/aethelgard/preview-experience.ts while it is up). */
  | "ealdholt-walk"
  /** Tracked hands in a headset. */
  | "hands"
  /** The device offers WebXR `immersive-ar`, and the Mixed Reality table placement exists in this build (vr-mr). */
  | "immersive-ar" | "mr-table"
  /** vr-hands' palm menu (`__crownfallXRHandMenu`). */
  | "hand-menu"
  /** Online Duel's rooms exist in this build (vr-online). */
  | "online"
  /** The setup is for a game against the computer, or for a Local Duel. */
  | "classic" | "local-duel";

/** A step opens on a signal: something the player did, as the platform reads it. */
export interface LessonGate { readonly signal: string }

/** The gesture shown before the player tries: the desktop ghost pointer, and the ghost hand in a headset. */
export interface LessonDemo {
  /** press: over the target and press; drag: across it; key: a key glyph over it; hover: rest on it; none. */
  readonly pointer: "press" | "drag" | "key" | "hover" | "none";
  /** The key shown with the pointer (e.g. "G", "M"), when the step has one. */
  readonly key?: string;
  /** In a headset: a pinch at the target, a fingertip poke (the near-hand tray), or a point. */
  readonly hand?: "pinch" | "poke" | "point" | "none";
}

export interface LessonStepDef {
  readonly id: string;
  readonly gate: LessonGate;
  /** The control the step is about (spotlight and demonstration), by name; null for none. */
  readonly target: string | null;
  readonly demo: LessonDemo;
  /** Where the step is played; every platform of its lesson when absent. */
  readonly platforms?: readonly LessonPlatform[];
  /** Played only where every one of these is offered. */
  readonly needs?: readonly LessonCapability[];
}

export interface LessonDef {
  readonly id: LessonId;
  readonly area: LessonArea;
  /** 1: this branch. 2: the screens are on other branches (vr-mr, vr-hands, vr-online); data and gates only. */
  readonly milestone: 1 | 2;
  readonly platforms: readonly LessonPlatform[];
  /** The lesson exists only where every one of these is offered. */
  readonly requires?: readonly LessonCapability[];
  /** "steps": played by the lesson host from these steps. "first-lesson": the First Lesson's own runtime on the board. */
  readonly runtime: "steps" | "first-lesson";
  readonly steps: readonly LessonStepDef[];
}

const press = { pointer: "press", hand: "pinch" } as const satisfies LessonDemo;
const hover = { pointer: "hover", hand: "point" } as const satisfies LessonDemo;
const poke = { pointer: "press", hand: "poke" } as const satisfies LessonDemo;
const step = (id: string, signal: string, target: string | null, demo: LessonDemo, extra: Partial<LessonStepDef> = {}): LessonStepDef =>
  Object.freeze({ id, gate: Object.freeze({ signal }), target, demo, ...extra });
const desktop = ["desktop"] as const satisfies readonly LessonPlatform[];
const quest = ["quest"] as const satisfies readonly LessonPlatform[];

export const LESSONS: readonly LessonDef[] = Object.freeze([
  // The First Lesson: the board itself (shared/play/tutorial/script.ts holds its steps; its runtime plays them).
  { id: "first", area: "match-board", milestone: 1, platforms: ["desktop", "quest"], runtime: "first-lesson", steps: [] },

  // 1. Welcome: the menu, on the first start, after the opening film.
  {
    id: "welcome", area: "menu", milestone: 1, platforms: ["desktop", "quest"], runtime: "steps", steps: [
      step("home", "menu.home", "menu.tab.home", press),
      step("legacy", "menu.home.legacy", "menu.home.legacy", hover),
      step("play", "menu.play", "menu.tab.play", press),
      step("settings", "menu.settings", "menu.tab.settings", press),
      // On Quest, Settings opens the desktop's own Settings page, whose General tile the Quest menu cannot see.
      step("lessons", "menu.settings.general", "menu.settings.general", press, { platforms: desktop }),
    ],
  },

  // 2. My Legacy with the full village: House Ealdholt, God mode by default.
  {
    id: "ealdholt", area: "legacy-ealdholt", milestone: 1, platforms: ["desktop", "quest"], requires: ["ealdholt"], runtime: "steps", steps: [
      step("time", "ealdholt.time", "ealdholt.time", press, { platforms: desktop }),
      step("weather", "ealdholt.weather", "ealdholt.weather", press, { platforms: desktop }),
      step("follow", "ealdholt.follow", "ealdholt.watch", press, { platforms: desktop }),
      step("overview", "ealdholt.overview", "ealdholt.views", press, { platforms: desktop }),
      step("eagle", "ealdholt.eagle-return", "ealdholt.eagle", { pointer: "key", key: "G" }, { platforms: desktop }),
      step("map", "ealdholt.map", "ealdholt.map", { pointer: "key", key: "M" }, { platforms: desktop }),
      step("tray", "ealdholt.quest.tray", "ealdholt.quest.tray", poke, { platforms: quest }),
      step("eagle-seat", "ealdholt.quest.eagle", "ealdholt.quest.eagle", poke, { platforms: quest }),
      step("perch", "ealdholt.quest.perch", "ealdholt.quest.perches", poke, { platforms: quest }),
      // Walk at life size: a teleport opens the next step; a turn or a comfort choice (vignette, turning) ends it.
      step("teleport", "ealdholt.quest.teleport", "ealdholt.quest.walk", poke, { platforms: quest, needs: ["ealdholt-walk"] }),
      step("comfort", "ealdholt.quest.comfort", "ealdholt.quest.walk-comfort", poke, { platforms: quest, needs: ["ealdholt-walk"] }),
    ],
  },

  // 3. Play setup: battlefield, clock, the computer or the two kingdoms, and the start (the First Lesson for the board).
  {
    id: "play-setup", area: "play-setup", milestone: 1, platforms: ["desktop", "quest"], runtime: "steps", steps: [
      step("field", "setup.field", "setup.fields", press),
      step("clock", "setup.clock", "setup.clock", press),
      step("computer", "setup.strength", "setup.strength", press, { needs: ["classic"] }),
      step("rival", "setup.rival", "setup.rival", press, { needs: ["classic"] }),
      step("armies", "setup.armies", "setup.armies", press, { needs: ["local-duel"] }),
      step("start", "setup.start", "setup.start", press),
    ],
  },

  // 4. In the match, beyond the First Lesson: the view, a duel, the pause menu, the replays. On desktop: in a headset the
  // First Lesson teaches the world (it reads the VR rig), and the match's own pause menu is the same.
  {
    id: "match", area: "match", milestone: 1, platforms: ["desktop"], runtime: "steps", steps: [
      step("view", "match.view", "match.view", { pointer: "drag", hand: "pinch" }),
      step("move", "match.moved", null, { pointer: "none", hand: "pinch" }),
      step("flip", "match.flip", "match.flip", { pointer: "key", key: "F" }),
      step("pause", "match.paused", "match.pause", { pointer: "key", key: "Esc" }),
      step("replays", "match.resumed", "match.resume", press),
    ],
  },

  // 5. One short lesson each.
  {
    id: "chapters", area: "chapters", milestone: 1, platforms: ["desktop", "quest"], runtime: "steps", steps: [
      step("prologue", "chapters.browse", "chapters.grid", hover),
      step("back", "chapters.left", "chapters.back", press),
    ],
  },
  {
    id: "chronicles", area: "chronicles", milestone: 1, platforms: ["desktop", "quest"], runtime: "steps", steps: [
      step("eras", "chronicles.browse", "chronicles.timeline", press),
      step("record", "chronicles.record", "chronicles.records", press),
      step("back", "chronicles.left", "chronicles.back", press),
    ],
  },
  {
    id: "showcase", area: "showcase", milestone: 1, platforms: ["desktop", "quest"], runtime: "steps", steps: [
      step("choose", "showcase.browse", "showcase.categories", hover),
      step("open", "showcase.opened", "showcase.categories", press),
    ],
  },
  {
    id: "settings", area: "settings", milestone: 1, platforms: ["desktop", "quest"], runtime: "steps", steps: [
      step("general", "settings.general", "settings.general", press),
      step("language", "settings.language", "settings.language", press),
      step("back", "settings.left", "settings.back", press),
    ],
  },

  // 6. Milestone 2: their screens are on vr-mr, vr-hands and vr-online. Data and gates only.
  {
    id: "mixed-reality", area: "mr-table", milestone: 2, platforms: ["quest"], requires: ["immersive-ar", "mr-table"], runtime: "steps", steps: [
      step("enter", "mr.entered", "mr.enter", press),
      step("table", "mr.table-found", "mr.table", { pointer: "none", hand: "point" }),
      step("place", "mr.placed", "mr.table", { pointer: "none", hand: "pinch" }),
    ],
  },
  {
    id: "hand-menu", area: "hand-menu", milestone: 2, platforms: ["quest"], requires: ["hand-menu", "hands"], runtime: "steps", steps: [
      step("palm", "hands.menu-open", null, { pointer: "none", hand: "point" }),
      step("choose", "hands.menu-choice", "hands.menu", { pointer: "none", hand: "poke" }),
      step("close", "hands.menu-closed", null, { pointer: "none", hand: "point" }),
    ],
  },
  {
    id: "online-duel", area: "online", milestone: 2, platforms: ["desktop", "quest"], requires: ["online"], runtime: "steps", steps: [
      step("create", "online.room-created", "online.create", press),
      step("share", "online.code-shown", "online.code", hover),
      step("join", "online.joined", "online.join", press),
    ],
  },
] satisfies readonly LessonDef[]);

export function lessonById(id: LessonId): LessonDef {
  const lesson = LESSONS.find(item => item.id === id);
  if (!lesson) throw new Error(`No lesson ${id}`);
  return lesson;
}

/** The voiced line of a step: `<lesson>.<step>`. */
export type LessonLineKey = `${LessonId}.${string}`;
export const lineKey = (lesson: LessonId, stepId: string): LessonLineKey => `${lesson}.${stepId}`;
