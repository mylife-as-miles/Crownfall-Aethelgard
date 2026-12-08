import assert from "node:assert/strict";
import test from "node:test";
import { LESSONS, lineKey } from "../../../shared/lessons/registry";
import { LESSONS_LINES, LESSONS_LOCALES } from "../../../shared/lessons/lines";
import { lessonSteps, placeOf, QUEST_NATIVE_LESSONS } from "../../../shared/lessons/plan";
import { DESKTOP_AREAS, DESKTOP_SIGNALS, DESKTOP_TARGETS, probeKinds, type Probe } from "./bindings";
import { lessonsListRows } from "./lessons-list";
import { captionSeconds, narrationFor } from "./narrator";
import { LESSONS_VOICE } from "../../../web/src/assets/audio/lessons";

const KNOWN_KINDS = new Set(["present", "absent", "click", "key", "changed", "grows", "drag", "hover", "wheel", "stick", "emitted"]);
const selectorsOf = (probe: Probe, into: string[] = []): string[] => {
  if ("any" in probe) probe.any.forEach(inner => selectorsOf(inner, into));
  else if ("all" in probe) probe.all.forEach(inner => selectorsOf(inner, into));
  else if ("sequence" in probe) probe.sequence.forEach(inner => selectorsOf(inner, into));
  else for (const key of ["present", "absent", "click", "changed", "grows", "drag", "hover", "wheel"] as const) if (key in probe) into.push((probe as Record<string, string>)[key]!);
  return into;
};

test("every step a desktop screen plays has its gate read from the page, and its target named", () => {
  for (const lesson of LESSONS.filter(item => item.runtime === "steps")) {
    // The steps played by the desktop app: on desktop, and the screens the Quest app embeds.
    const desktop = lessonSteps(lesson, placeOf("desktop", ["ealdholt", "classic", "local-duel", "online"]));
    const embedded = QUEST_NATIVE_LESSONS.includes(lesson.id) ? [] : lessonSteps(lesson, placeOf("quest", ["classic", "local-duel"]));
    for (const step of [...desktop, ...embedded]) {
      if (lesson.milestone === 2) continue;
      assert.ok(DESKTOP_SIGNALS[step.gate.signal], `${lesson.id}.${step.id}: no binding for ${step.gate.signal}`);
      if (step.target) assert.ok(DESKTOP_TARGETS[step.target]?.length, `${lesson.id}.${step.id}: no target ${step.target}`);
    }
  }
});

test("every binding is read by a probe the host knows, through selectors the page can parse", () => {
  for (const [signal, probe] of Object.entries(DESKTOP_SIGNALS)) {
    for (const kind of probeKinds(probe)) assert.ok(KNOWN_KINDS.has(kind), `${signal}: ${kind}`);
    for (const selector of selectorsOf(probe)) assert.ok(selector.trim().length > 0 && !/[{}]/.test(selector), `${signal}: ${selector}`);
  }
  for (const { area, probe } of DESKTOP_AREAS) {
    // Areas are read as they stand (no memory): only the stateless kinds.
    for (const kind of probeKinds(probe)) assert.ok(kind === "present" || kind === "absent", `${area}: ${kind}`);
  }
  // Every desktop area of a milestone-1 lesson can be seen.
  const seen = new Set(DESKTOP_AREAS.map(entry => entry.area));
  for (const lesson of LESSONS.filter(item => item.milestone === 1 && item.runtime === "steps")) assert.ok(seen.has(lesson.area), lesson.area);
});

test("the Lessons list shows what this build offers: House Ealdholt only with the full village, no My Legacy lesson without it", () => {
  const ids = (has: Parameters<typeof lessonsListRows>[1]) => lessonsListRows("desktop", has, "en").map(row => row.id);
  assert.deepEqual(ids([]), ["first", "welcome", "play-setup", "match", "chapters", "chronicles", "showcase", "settings"]);
  assert.deepEqual(ids(["ealdholt"]), ["first", "welcome", "ealdholt", "play-setup", "match", "chapters", "chronicles", "showcase", "settings"]);
  // Inside the Quest app: the embedded desktop screens' lessons, and its own screens' when it can play them.
  assert.deepEqual(lessonsListRows("quest", [], "en").map(row => row.id), ["first", "play-setup", "chapters", "chronicles", "settings"]);
  assert.ok(lessonsListRows("quest", ["hands"], "en", true).some(row => row.id === "welcome"));
  const row = lessonsListRows("desktop", [], "fr")[1]!;
  assert.equal(row.title, "Bienvenue");
  assert.equal(row.status, "Pas encore suivie");
});

test("George is heard in the player's language, else in English, else the caption alone keeps its time", () => {
  const voice = { en: { "welcome.home": "en.mp3", "match.view": "en-view.mp3" }, fr: { "welcome.home": "fr.mp3" } };
  assert.deepEqual(narrationFor("welcome.home", "fr", voice), { url: "fr.mp3", voice: "own" });
  assert.deepEqual(narrationFor("match.view", "fr", voice), { url: "en-view.mp3", voice: "english" });
  assert.deepEqual(narrationFor("chapters.back", "fr", voice), { url: null, voice: "none" });
  assert.ok(captionSeconds("Short.") >= 2.2);
  assert.ok(captionSeconds("x".repeat(100)) > 5);
  // Every recording listed belongs to a line, in a known language.
  for (const [locale, lines] of Object.entries(LESSONS_VOICE)) {
    assert.ok(LESSONS_LOCALES.includes(locale as never), locale);
    for (const key of Object.keys(lines ?? {})) assert.ok(LESSONS_LINES[key], `${locale}: ${key}`);
  }
  // Welcome and House Ealdholt are voiced in all six languages (the creator's priority).
  for (const locale of LESSONS_LOCALES) for (const lesson of ["welcome", "ealdholt"] as const) {
    for (const step of LESSONS.find(item => item.id === lesson)!.steps) assert.ok(LESSONS_VOICE[locale]?.[lineKey(lesson, step.id)], `${locale} ${lesson}.${step.id} is not voiced`);
  }
});
