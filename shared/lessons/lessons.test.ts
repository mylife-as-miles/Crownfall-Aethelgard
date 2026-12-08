import assert from "node:assert/strict";
import test from "node:test";
import { SUPPORTED_LOCALES, translate } from "../menu/localization";
import { PIDGIN_TRANSLATIONS } from "../menu/pidgin";
import { LESSON_MEMORY_KEY, readLessonMemory } from "../play/tutorial/support";
import { LESSONS, lessonById, lineKey, type LessonCapability, type LessonInput } from "./registry";
import { CONTROL_NAMES, LESSONS_HOW, LESSONS_HOW_TEMPLATES, LESSONS_LINES, LESSONS_LOCALES, LESSONS_MENU_TRANSLATIONS, LESSONS_SUMMARIES, LESSONS_TITLES, LESSONS_UI, lessonsCharacters, lessonsHow, lessonsLine, lessonsUi, type Six } from "./lines";
import { currentLessonStep, reduceSteps, startSteps, awaitedSignal } from "./machine";
import { LESSONS_MEMORY_KEY, SessionLessonMemory, readLessonsMemory, readLessonsRecord, shouldOfferLessons, writeLessonsRecord } from "./memory";
import { lessonForArea, lessonOffered, lessonSteps, listedLessonIds, placeOf } from "./plan";
import { emitLessonSignal, onLessonSignal, reportLessonCapability, reportedLessonCapabilities } from "./signals";

class MemoryStorage { readonly data = new Map<string, string>(); getItem(key: string) { return this.data.get(key) ?? null; } setItem(key: string, value: string) { this.data.set(key, value); } }
class FullStorage { getItem() { return null; } setItem(): void { throw new Error("QuotaExceededError"); } }

const INPUTS: Record<"desktop" | "quest", readonly LessonInput[]> = { desktop: ["mouse", "gamepad"], quest: ["hands", "controllers"] };
const allRows = (): [string, Six][] => [
  ...Object.entries(LESSONS_LINES), ...Object.entries(LESSONS_TITLES), ...Object.entries(LESSONS_SUMMARIES), ...Object.entries(LESSONS_UI),
  ...Object.entries(LESSONS_HOW).flatMap(([key, inputs]) => Object.entries(inputs).map(([input, row]) => [`${key}.${input}`, row!] as [string, Six])),
  ...Object.entries(LESSONS_HOW_TEMPLATES).flatMap(([kind, inputs]) => Object.entries(inputs).map(([input, row]) => [`template.${kind}.${input}`, row] as [string, Six])),
];

test("the lessons speak the game's six languages, in the game's order", () => {
  assert.deepEqual([...LESSONS_LOCALES], SUPPORTED_LOCALES.map(item => item.value));
});

test("every line, title, summary, label and how-to line exists in all six languages, placeholders intact", () => {
  // Names that stay the same in every language: the house, and the observer panels' English labels on screen.
  const proper = /Ealdholt|^Show me/;
  for (const [id, row] of allRows()) {
    assert.equal(row.length, 6, id);
    row.forEach((text, index) => {
      assert.ok(text.trim().length > 0, `${id} is empty in ${LESSONS_LOCALES[index]}`);
      assert.equal(text, text.trim(), `${id} has stray spaces in ${LESSONS_LOCALES[index]}`);
      assert.deepEqual(text.match(/\{\w+\}/g)?.sort() ?? [], row[0].match(/\{\w+\}/g)?.sort() ?? [], `${id} placeholders in ${LESSONS_LOCALES[index]}`);
    });
    if (!proper.test(row[0])) for (const index of [1, 2, 3, 4]) if (row[0].length > 12) assert.notEqual(row[index], row[0], `${id} untranslated in ${LESSONS_LOCALES[index]}`);
  }
});

test("every step of every lesson has its spoken line, and every lesson its title and summary", () => {
  for (const lesson of LESSONS) {
    assert.ok(LESSONS_TITLES[lesson.id] && LESSONS_SUMMARIES[lesson.id], lesson.id);
    for (const step of lesson.steps) assert.ok(LESSONS_LINES[lineKey(lesson.id, step.id)], `${lesson.id}.${step.id} has no line`);
    assert.equal(new Set(lesson.steps.map(step => step.id)).size, lesson.steps.length, `${lesson.id} repeats a step id`);
  }
  // No orphan lines.
  const keys = new Set(LESSONS.flatMap(lesson => lesson.steps.map(step => lineKey(lesson.id, step.id))));
  for (const key of Object.keys(LESSONS_LINES)) assert.ok(keys.has(key as never), `${key} belongs to no step`);
  for (const key of Object.keys(LESSONS_HOW)) assert.ok(keys.has(key as never), `how-to ${key} belongs to no step`);
});

test("lessons are short: three to six steps on each platform, each line brief, a step's line under about 9 s", () => {
  const assume: LessonCapability[] = ["ealdholt", "ealdholt-walk", "hands", "immersive-ar", "mr-table", "hand-menu", "online", "classic"];
  for (const lesson of LESSONS.filter(item => item.runtime === "steps")) {
    for (const platform of lesson.platforms) {
      const steps = lessonSteps(lesson, placeOf(platform, assume));
      assert.ok(steps.length >= 3 || lesson.id === "chapters" || lesson.id === "showcase", `${lesson.id} on ${platform}: ${steps.length} steps`);
      assert.ok(steps.length <= 6, `${lesson.id} on ${platform}: ${steps.length} steps`);
    }
    for (const step of lesson.steps) assert.ok(LESSONS_LINES[lineKey(lesson.id, step.id)]![0].length <= 100, `${lesson.id}.${step.id} is long`);
  }
});

test("every step has a how-to line for every input of its platforms, in every language", () => {
  for (const lesson of LESSONS) for (const step of lesson.steps) {
    for (const platform of step.platforms ?? lesson.platforms) for (const input of INPUTS[platform]) for (const locale of LESSONS_LOCALES) {
      const how = lessonsHow(lineKey(lesson.id, step.id), input, locale, step.demo, step.target, text => translate(text, locale));
      // A step with no target and no own line says it all in its caption (the teleport, the palm, the table).
      if (!step.target && !LESSONS_HOW[lineKey(lesson.id, step.id)]) continue;
      assert.ok(how.length > 0, `${lesson.id}.${step.id} ${input} ${locale}`);
      assert.doesNotMatch(how, /\{\w+\}/, `${lesson.id}.${step.id} ${input} ${locale} leaves a placeholder`);
    }
  }
  assert.equal(lessonsHow("welcome.home", "mouse", "es", lessonById("welcome").steps[0]!.demo, "menu.tab.home", text => translate(text, "es")), "Haz clic en Inicio.");
  assert.equal(lessonsHow("ealdholt.eagle", "mouse", "en", { pointer: "key", key: "G" }, "ealdholt.eagle", text => text), "Press G, or Eagle on the bar below, to fly. G again returns you.");
  assert.equal(lessonsHow("match.flip", "mouse", "en", { pointer: "key", key: "F" }, "match.flip", text => text), "Press F, or click Flip board.");
  assert.equal(lessonsHow("welcome.home", "gamepad", "en", { pointer: "press" }, "menu.tab.home", text => text, { select: "×" }), "Move to Home and press ×.");
  for (const name of Object.values(CONTROL_NAMES)) assert.ok(name.trim().length > 0);
});

test("a lesson or a step for something missing here is hidden", () => {
  const desktop = (...has: LessonCapability[]) => placeOf("desktop", has);
  const quest = (...has: LessonCapability[]) => placeOf("quest", has);
  // My Legacy's only lesson is House Ealdholt's: without the full village there is no My Legacy lesson at all.
  assert.equal(lessonForArea("legacy-ealdholt", desktop()), null);
  assert.equal(lessonForArea("legacy-ealdholt", desktop("ealdholt"))?.id, "ealdholt");
  assert.ok(!LESSONS.some(lesson => /bannerhold/i.test(lesson.id + lesson.area)), "no lesson for the Bannerhold fallback");
  assert.ok(!Object.keys(LESSONS_LINES).some(key => key.startsWith("bannerhold.")));
  // The Ealdholt lesson's desktop steps on desktop, its tray steps on Quest.
  assert.deepEqual(lessonSteps(lessonById("ealdholt"), desktop("ealdholt")).map(step => step.id), ["time", "weather", "follow", "overview", "eagle", "map"]);
  assert.deepEqual(lessonSteps(lessonById("ealdholt"), quest("ealdholt")).map(step => step.id), ["tray", "eagle-seat", "perch"]);
  // Where the village's Quest experience reports its walk: teleport, then the comfort vignette and turning.
  assert.deepEqual(lessonSteps(lessonById("ealdholt"), quest("ealdholt", "ealdholt-walk")).map(step => step.id), ["tray", "eagle-seat", "perch", "teleport", "comfort"]);
  // Classic or Local Duel decide the setup's middle steps.
  assert.deepEqual(lessonSteps(lessonById("play-setup"), desktop("classic")).map(step => step.id), ["field", "clock", "computer", "rival", "start"]);
  assert.deepEqual(lessonSteps(lessonById("play-setup"), desktop("local-duel")).map(step => step.id), ["field", "clock", "armies", "start"]);
  // The Quest menu cannot see the desktop Settings page's General tile: Welcome ends at Settings there.
  assert.deepEqual(lessonSteps(lessonById("welcome"), quest()).map(step => step.id), ["home", "legacy", "play", "settings"]);
  // Milestone 2: no immersive-ar, no Mixed Reality lesson; no hand menu or hands, no hand-menu lesson; no online, no Online Duel.
  assert.equal(lessonForArea("mr-table", quest("mr-table")), null);
  assert.equal(lessonForArea("mr-table", quest("immersive-ar", "mr-table"))?.id, "mixed-reality");
  assert.equal(lessonForArea("hand-menu", quest("hand-menu")), null);
  assert.equal(lessonForArea("hand-menu", quest("hand-menu", "hands"))?.id, "hand-menu");
  assert.equal(lessonForArea("online", desktop()), null);
  assert.equal(lessonForArea("online", desktop("online"))?.id, "online-duel");
  // The Lessons list: what this build and device offer.
  assert.deepEqual(listedLessonIds(desktop()), ["first", "welcome", "play-setup", "match", "chapters", "chronicles", "showcase", "settings"]);
  assert.equal(lessonOffered(lessonById("ealdholt"), quest()), false);
  assert.deepEqual(listedLessonIds(desktop("ealdholt")), ["first", "welcome", "ealdholt", "play-setup", "match", "chapters", "chronicles", "showcase", "settings"]);
  assert.ok(listedLessonIds(quest("ealdholt", "hands", "hand-menu")).includes("hand-menu"));
  assert.ok(!listedLessonIds(quest("ealdholt")).includes("mixed-reality"));
});

test("the step machine opens a step only on its own signal, and Skip step and Skip lesson always work", () => {
  const steps = lessonSteps(lessonById("welcome"), placeOf("desktop", []));
  let state = startSteps("welcome", steps);
  assert.equal(awaitedSignal(state), "menu.home");
  state = reduceSteps(state, { type: "signal", signal: "menu.play" });
  assert.equal(state.passed, false, "another step's signal does not open this one");
  state = reduceSteps(state, { type: "next" });
  assert.equal(state.index, 0, "next waits for the gate");
  state = reduceSteps(state, { type: "signal", signal: "menu.home" });
  assert.equal(state.passed, true);
  assert.equal(awaitedSignal(state), null);
  state = reduceSteps(state, { type: "next" });
  assert.equal(currentLessonStep(state)?.id, "legacy");
  state = reduceSteps(state, { type: "skip-step" });
  assert.deepEqual(state.skipped, ["legacy"]);
  for (const signal of ["menu.play", "menu.settings", "menu.settings.general"]) { state = reduceSteps(state, { type: "signal", signal }); state = reduceSteps(state, { type: "next" }); }
  assert.equal(state.outcome, "completed");
  assert.equal(reduceSteps(state, { type: "skip-lesson" }), state, "an ended lesson stays ended");
  const skipped = reduceSteps(startSteps("welcome", steps), { type: "skip-lesson" });
  assert.equal(skipped.outcome, "skipped");
  assert.equal(skipped.skipped.length, steps.length);
  let all = startSteps("welcome", steps);
  for (const _ of steps) all = reduceSteps(all, { type: "skip-step" });
  assert.equal(all.outcome, "skipped", "skipping every step is skipping the lesson");
  assert.throws(() => startSteps("ealdholt", []));
});

test("one storage key remembers every lesson; the First Lesson keeps crownfall.firstLesson", () => {
  const storage = new MemoryStorage();
  assert.equal(readLessonsRecord(storage, "welcome"), null);
  assert.equal(shouldOfferLessons(readLessonsRecord(storage, "welcome")), true);
  assert.ok(writeLessonsRecord(storage, "welcome", "dismissed", new Date("2026-11-20T10:00:00Z")));
  assert.ok(writeLessonsRecord(storage, "ealdholt", "completed", new Date("2026-11-20T10:01:00Z")));
  assert.deepEqual(readLessonsRecord(storage, "welcome"), { status: "dismissed", at: "2026-11-20T10:00:00.000Z" });
  assert.equal(shouldOfferLessons(readLessonsRecord(storage, "welcome")), false);
  assert.deepEqual([...storage.data.keys()], [LESSONS_MEMORY_KEY]);
  // Completed is never downgraded.
  writeLessonsRecord(storage, "ealdholt", "skipped");
  assert.equal(readLessonsRecord(storage, "ealdholt")?.status, "completed");
  // The First Lesson reads and writes its own key, with its own meaning.
  writeLessonsRecord(storage, "first", "completed", new Date("2026-11-20T10:02:00Z"));
  assert.deepEqual(readLessonMemory(storage), { status: "completed", at: "2026-11-20T10:02:00.000Z" });
  assert.ok(storage.data.has(LESSON_MEMORY_KEY));
  assert.equal(readLessonsMemory(storage).first?.status, "completed");
  assert.equal(JSON.parse(storage.data.get(LESSONS_MEMORY_KEY)!).first, undefined);
  // Damaged or foreign data is ignored.
  storage.setItem(LESSONS_MEMORY_KEY, "{not json");
  assert.equal(readLessonsRecord(storage, "welcome"), null);
  storage.setItem(LESSONS_MEMORY_KEY, JSON.stringify({ welcome: { status: "bogus", at: "x" }, nope: { status: "completed", at: "x" } }));
  assert.deepEqual(readLessonsMemory(storage), { first: { status: "completed", at: "2026-11-20T10:02:00.000Z" } });
  // No storage, or storage that refuses: nothing breaks.
  assert.equal(readLessonsRecord(null, "welcome"), null);
  assert.equal(writeLessonsRecord(null, "welcome", "completed"), false);
  assert.equal(writeLessonsRecord(new FullStorage(), "welcome", "completed"), false);
});

test("without storage a lesson is still offered only once a visit", () => {
  const memory = new SessionLessonMemory(() => new FullStorage());
  assert.equal(memory.shouldOffer("welcome"), true);
  memory.write("welcome", "dismissed");
  assert.equal(memory.shouldOffer("welcome"), false);
  memory.write("welcome", "completed");
  memory.write("welcome", "skipped");
  assert.equal(memory.record("welcome")?.status, "completed");
  const broken = new SessionLessonMemory(() => { throw new Error("SecurityError"); });
  assert.equal(broken.shouldOffer("match"), true);
  broken.write("match", "started");
  assert.equal(broken.shouldOffer("match"), false);
  const stored = new SessionLessonMemory(() => storage);
  const storage = new MemoryStorage();
  stored.write("chapters", "completed");
  assert.equal(readLessonsRecord(storage, "chapters")?.status, "completed");
});

test("signals and capabilities reach their listeners", () => {
  const heard: string[] = [];
  const stop = onLessonSignal(signal => heard.push(signal));
  emitLessonSignal("ealdholt.quest.tray");
  stop();
  emitLessonSignal("ealdholt.quest.eagle");
  assert.deepEqual(heard, ["ealdholt.quest.tray"]);
  reportLessonCapability("online", true);
  assert.ok(reportedLessonCapabilities().includes("online"));
  reportLessonCapability("online", false);
  assert.ok(!reportedLessonCapabilities().includes("online"));
});

test("the lessons' menu words are in the menus' translation table, so the Quest font atlas has them", () => {
  for (const [source, row] of Object.entries(LESSONS_MENU_TRANSLATIONS)) {
    (["es", "fr", "zh-CN", "ja"] as const).forEach((locale, index) => {
      const shown = translate(source, locale);
      // A row the menus already had keeps the menus' wording; a new one is the lessons' own.
      assert.ok(shown === row[index] || shown !== source || row[index] === source, `${source} in ${locale}`);
    });
    assert.ok(PIDGIN_TRANSLATIONS[source], `${source} in pcm`);
  }
  assert.equal(translate("Lessons", "fr"), "Leçons");
  assert.equal(translate("Show me", "ja"), "教えて");
  assert.equal(lessonsUi("stepOf", "es", { n: 2, total: 5 }), "Paso 2 de 5");
  assert.equal(lessonsUi("showMeLabel", "en", { title: "Welcome" }), "Show me: Welcome");
  // The caption is the line's plain words (its rich-text marks are for the cards: rich-text.ts).
  assert.equal(lessonsLine("welcome.home", "en"), "Welcome to the hall of Crownfall. Begin at Home, where your house is kept.");
});

test("the voiced lines stay within the character budget", () => {
  // Welcome and House Ealdholt first, in all six languages; then the rest (web/src/assets/audio/lessons/PROVENANCE.md).
  const keys = Object.keys(LESSONS_LINES).filter(key => !/^(mixed-reality|hand-menu|online-duel)\./.test(key));
  const total = LESSONS_LOCALES.reduce((sum, locale) => sum + lessonsCharacters(keys, locale), 0);
  assert.ok(total < 15000, `all voiced lines once: ${total} characters`);
});
