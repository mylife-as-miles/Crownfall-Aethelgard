import assert from "node:assert/strict";
import test from "node:test";
import { LESSONS, lineKey } from "../../../shared/lessons/registry";
import { LESSONS_LINES, LESSONS_LOCALES } from "../../../shared/lessons/lines";
import { reportLessonCapability } from "../../../shared/lessons/signals";
import { lessonSteps, placeOf } from "../../../shared/lessons/plan";
import { DESKTOP_AREAS, DESKTOP_SIGNALS, DESKTOP_TARGETS, probeKinds, type Probe } from "./bindings";
import { lessonsListRows, lessonsPlace } from "./lessons-list";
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
    for (const step of desktop) {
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

test("desktop offers the active lessons and omits House Ealdholt", () => {
  const ids = (has: Parameters<typeof lessonsListRows>[0]) => lessonsListRows(has, "en").map(row => row.id);
  assert.deepEqual(ids([]), ["first", "welcome", "play-setup", "match", "chapters", "chronicles", "settings"]);
  reportLessonCapability("ealdholt", true);
  try { assert.ok(!ids(lessonsPlace()).includes("ealdholt")); }
  finally { reportLessonCapability("ealdholt", false); }
  const row = lessonsListRows([], "fr")[1]!;
  assert.equal(row.title, "Bienvenue");
  assert.equal(row.status, "Pas encore suivie");
});

test("George is heard in the player's language, else in English, else the caption alone keeps its time", () => {
  const voice = { en: { "welcome.play": "en.mp3", "match.view": "en-view.mp3" }, fr: { "welcome.play": "fr.mp3" } };
  assert.deepEqual(narrationFor("welcome.play", "fr", voice), { url: "fr.mp3", voice: "own" });
  assert.deepEqual(narrationFor("match.view", "fr", voice), { url: "en-view.mp3", voice: "english" });
  assert.deepEqual(narrationFor("chapters.back", "fr", voice), { url: null, voice: "none" });
  assert.ok(captionSeconds("Short.") >= 2.2);
  assert.ok(captionSeconds("x".repeat(100)) > 5);
  // Every recording listed belongs to a line, in a known language.
  for (const [locale, lines] of Object.entries(LESSONS_VOICE)) {
    assert.ok(LESSONS_LOCALES.includes(locale as never), locale);
    for (const key of Object.keys(lines ?? {})) assert.ok(LESSONS_LINES[key], `${locale}: ${key}`);
  }
  for (const locale of LESSONS_LOCALES) {
    for (const step of LESSONS.find(item => item.id === "welcome")!.steps) {
      assert.ok(LESSONS_VOICE[locale]?.[lineKey("welcome", step.id)], `${locale} welcome.${step.id} is not voiced`);
    }
    assert.ok(!Object.keys(LESSONS_VOICE[locale] ?? {}).some(key => key.startsWith("ealdholt.")));
  }
});
