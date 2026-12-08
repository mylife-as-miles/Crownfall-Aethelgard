import { test } from "node:test";
import assert from "node:assert/strict";
import { CODEX_CATEGORY_NAMES, CODEX_STEP_TITLES, CODEX_UI, codexCategories, codexEntries, codexEntryHow, codexEntryLine, codexEntryTitle, codexVoiceKey, findCodexEntry, forgetCodexVisit, isNew, markCodexSeen, newCount, readCodexSeen } from "./codex";
import { LESSONS_MEMORY_KEY, readLessonsRecord, writeLessonsRecord } from "./memory";
import { placeOf } from "./plan";
import { LESSONS, lineKey } from "./registry";
import { LESSON_LOCALES } from "../play/tutorial/lines";

class MemoryStorage {
  values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
}
class RefusingStorage { getItem(): string | null { throw new Error("denied"); } setItem(): void { throw new Error("denied"); } }

const ids = (place: ReturnType<typeof placeOf>) => codexCategories(place).map(category => category.id);

test("desktop without the village: Basics, The Battle, Chronicles and Story; no My Legacy, Headset or Online", () => {
  assert.deepEqual(ids(placeOf("desktop", [])), ["basics", "battle", "story"]);
});

test("My Legacy is House Ealdholt only, and only where the village is installed; its walk is under Headset", () => {
  const desktop = codexCategories(placeOf("desktop", ["ealdholt"]));
  const legacy = desktop.find(category => category.id === "legacy")!;
  assert.ok(legacy.entries.every(entry => entry.lesson === "ealdholt"));
  assert.deepEqual(legacy.entries.map(entry => entry.step), ["time", "weather", "follow", "overview", "eagle", "map"]);
  assert.ok(!desktop.some(category => category.id === "headset"));
  const quest = codexCategories(placeOf("quest", ["ealdholt", "ealdholt-walk"]));
  assert.deepEqual(quest.find(category => category.id === "legacy")!.entries.map(entry => entry.step), ["tray", "eagle-seat", "perch"]);
  assert.deepEqual(quest.find(category => category.id === "headset")!.entries.map(entry => entry.id), ["ealdholt.teleport", "ealdholt.comfort"]);
  for (const category of [...desktop, ...quest]) for (const entry of category.entries) assert.doesNotMatch(entry.id, /banner/i);
});

test("Headset holds Mixed Reality and the hand menu where their capabilities are; Online needs online", () => {
  const quest = codexCategories(placeOf("quest", ["immersive-ar", "mr-table", "hand-menu", "hands", "online"]));
  assert.deepEqual(quest.find(category => category.id === "headset")!.entries.map(entry => entry.id),
    ["mixed-reality.enter", "mixed-reality.table", "mixed-reality.place", "hand-menu.palm", "hand-menu.choose", "hand-menu.close"]);
  assert.deepEqual(quest.find(category => category.id === "online")!.entries.map(entry => entry.step), ["create", "share", "join"]);
  assert.deepEqual(ids(placeOf("desktop", ["online"])), ["basics", "battle", "story", "online"]);
  assert.ok(!ids(placeOf("quest", ["immersive-ar"])).includes("headset"), "Mixed Reality needs the table placement too");
});

test("entries: one per step played here, both setups listed, the First Lesson as one entry", () => {
  const battle = codexCategories(placeOf("desktop", [])).find(category => category.id === "battle")!;
  assert.deepEqual(battle.entries.map(entry => entry.id), [
    "play-setup.field", "play-setup.clock", "play-setup.computer", "play-setup.rival", "play-setup.armies", "play-setup.start",
    "match.view", "match.move", "match.flip", "match.pause", "match.replays", "first",
  ]);
  const basics = codexCategories(placeOf("quest", [])).find(category => category.id === "basics")!;
  assert.ok(!basics.entries.some(entry => entry.id === "welcome.lessons"), "a desktop-only step is not in the Quest codex");
  assert.ok(!codexCategories(placeOf("quest", [])).some(category => category.entries.some(entry => entry.lesson === "match")), "In the battle is desktop only");
});

test("every step has a title, and every word is in six languages", () => {
  for (const lesson of LESSONS) for (const step of lesson.steps) assert.ok(CODEX_STEP_TITLES[lineKey(lesson.id, step.id)], `${lesson.id}.${step.id}`);
  for (const row of [...Object.values(CODEX_STEP_TITLES), ...Object.values(CODEX_CATEGORY_NAMES), ...Object.values(CODEX_UI)]) {
    assert.equal(row.length, 6);
    for (const text of row) assert.ok(text.trim().length > 0);
  }
  for (const key of Object.keys(CODEX_STEP_TITLES)) assert.ok(LESSONS.some(lesson => lesson.steps.some(step => lineKey(lesson.id, step.id) === key)), `stray title ${key}`);
});

test("an entry's title, line, how-to line and voice key", () => {
  const all = codexEntries(placeOf("desktop", ["ealdholt"]));
  const eagle = all.find(entry => entry.id === "ealdholt.eagle")!;
  assert.equal(codexEntryTitle(eagle, "en"), "The eagle");
  assert.match(codexEntryLine(eagle, "en"), /eagle/i);
  assert.match(codexEntryHow(eagle, "mouse", "en", name => name), /G/);
  assert.equal(codexVoiceKey(eagle), "ealdholt.eagle");
  const first = all.find(entry => entry.id === "first")!;
  assert.equal(codexEntryTitle(first, "fr"), "La première leçon");
  assert.match(codexEntryLine(first, "en"), /board/);
  assert.equal(codexVoiceKey(first), null);
  assert.equal(codexEntryHow(first, "mouse", "en", name => name), "");
  for (const locale of LESSON_LOCALES) for (const entry of all) { assert.ok(codexEntryTitle(entry, locale)); assert.ok(codexEntryLine(entry, locale)); }
});

test("findCodexEntry: the step's entry, else the lesson's first, else null", () => {
  const place = placeOf("desktop", []);
  assert.equal(findCodexEntry(place, "chronicles", "record")?.id, "chronicles.record");
  assert.equal(findCodexEntry(place, "chronicles")?.id, "chronicles.eras");
  assert.equal(findCodexEntry(place, "first")?.id, "first");
  assert.equal(findCodexEntry(place, "ealdholt"), null);
});

test("seen: kept in crownfall.lessons beside the lessons' records, which keep it when they write", () => {
  forgetCodexVisit();
  const storage = new MemoryStorage();
  const entry = codexEntries(placeOf("desktop", [])).find(item => item.id === "settings.language")!;
  assert.equal(isNew(entry, storage), true);
  writeLessonsRecord(storage, "welcome", "started");
  assert.equal(markCodexSeen(entry, storage), true);
  assert.equal(isNew(entry, storage), false);
  const raw = JSON.parse(storage.getItem(LESSONS_MEMORY_KEY)!);
  assert.deepEqual(raw.codex, { seen: ["settings.language"] });
  assert.equal(raw.welcome.status, "started");
  writeLessonsRecord(storage, "chapters", "skipped");
  assert.deepEqual(JSON.parse(storage.getItem(LESSONS_MEMORY_KEY)!).codex, { seen: ["settings.language"] }, "a lesson's write keeps the codex field");
  assert.equal(readLessonsRecord(storage, "welcome")?.status, "started", "the codex field is not read as a lesson");
});

test("a lesson taken to the end has no new entries; a tab counts its new ones", () => {
  forgetCodexVisit();
  const storage = new MemoryStorage();
  const story = codexCategories(placeOf("desktop", [])).find(category => category.id === "story")!;
  assert.equal(newCount(story, storage), 7);
  writeLessonsRecord(storage, "chapters", "completed");
  assert.equal(newCount(story, storage), 5);
  markCodexSeen(story.entries.find(entry => entry.lesson === "showcase")!, storage);
  assert.equal(newCount(story, storage), 4);
});

test("without storage, or with refused storage, the codex works and remembers for this visit", () => {
  forgetCodexVisit();
  const entry = codexEntries(placeOf("desktop", []))[0]!;
  assert.equal(isNew(entry, null), true);
  assert.equal(markCodexSeen(entry, null), false);
  assert.equal(isNew(entry, null), false);
  forgetCodexVisit();
  const refusing = new RefusingStorage();
  assert.equal(isNew(entry, refusing), true);
  assert.equal(markCodexSeen(entry, refusing), false);
  assert.equal(isNew(entry, refusing), false);
  assert.ok(readCodexSeen(refusing).has(entry.id));
  forgetCodexVisit();
  const damaged = new MemoryStorage();
  damaged.setItem(LESSONS_MEMORY_KEY, "{not json");
  assert.equal(isNew(entry, damaged), true);
  damaged.setItem(LESSONS_MEMORY_KEY, JSON.stringify({ codex: { seen: [3, entry.id] } }));
  assert.equal(isNew(entry, damaged), false);
});
