// House Ealdholt's lesson against the village's real controls, read from their code: the village cannot be loaded on a
// machine without it installed, so these checks hold each step's gate and target to what the screens actually render
// and handle (desktop: AethelgardPreview, ObserverHud, EagleMinimap; Quest: the preview experience's near-hand tray and
// its walk at life size).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { lessonById, lineKey } from "../../../shared/lessons/registry";
import { LESSONS_LINES } from "../../../shared/lessons/lines";
import { lessonSteps, placeOf } from "../../../shared/lessons/plan";
import { EALDHOLT_VILLAGE_VIEWS } from "../../../shared/legacy/aethelgard/village-views";
import { EAGLE_COPY } from "../../../shared/legacy/aethelgard/eagle/eagle-copy";
import { DESKTOP_AREAS, DESKTOP_SIGNALS, DESKTOP_TARGETS } from "./bindings";

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");
const preview = read("../legacy/aethelgard/AethelgardPreview.tsx");
const observer = read("../legacy/aethelgard/observer/ObserverHud.tsx");
const minimap = read("../legacy/aethelgard/eagle/EagleMinimap.tsx");
const lesson = lessonById("ealdholt");

test("House Ealdholt is My Legacy's only lesson, offered on the village screen once it is ready", () => {
  const area = DESKTOP_AREAS.find(entry => entry.area === "legacy-ealdholt")!;
  assert.deepEqual(area.probe, { present: ".legacy-layer.is-active .ealdholt-preview[data-ealdholt-mode='inherited'][data-ealdholt-step='village'][data-ealdholt-world='ready']" });
  assert.match(preview, /className=\{`ealdholt-preview /);
  assert.match(preview, /data-ealdholt-step=\{step\}/);
  assert.match(preview, /data-ealdholt-world=\{loadState\}/);
  assert.equal(DESKTOP_AREAS.filter(entry => entry.area.startsWith("legacy")).length, 1, "no lesson area on the fallback screen");
  assert.deepEqual(lesson.requires, ["ealdholt"]);
});

test("desktop: God mode's time and sky, following a villager (ObserverHud)", () => {
  assert.deepEqual(DESKTOP_SIGNALS["ealdholt.time"], { emitted: true });
  assert.match(observer, /if \(next === speedRef\.current\) return;[\s\S]*?setSpeed\(next\);[\s\S]*?emitLessonSignal\("ealdholt\.time"\)/);
  assert.match(observer, /data-observer-speed=\{value\}/);
  assert.match(observer, /data-observer-time\b/);
  assert.deepEqual(DESKTOP_SIGNALS["ealdholt.weather"], { emitted: true });
  assert.match(observer, /weather\.current = commandWeather\(next, minute\.current\);[\s\S]*?emitLessonSignal\("ealdholt\.weather"\)/);
  assert.match(observer, /data-observer-sky=\{value\}/);
  assert.match(observer, /data-observer-sky="release"/);
  assert.match(observer, /data-observer-sky-group\b/);
  assert.deepEqual(DESKTOP_SIGNALS["ealdholt.follow"], { emitted: true });
  assert.match(observer, /if \(residentId\) emitLessonSignal\("ealdholt\.follow"\)/);
  assert.match(observer, /data-observer-follow=\{followed\?\.id \?\? ""\}/);
  assert.match(observer, /data-observer-open-watch/);
  assert.match(preview, /data-ealdholt-tool="watch"/);
  assert.deepEqual(DESKTOP_TARGETS["ealdholt.watch"]?.slice(0,2), ["[data-observer-panel='watch'] [data-observer-watch]", "[data-ealdholt-tool='watch']"]);
  assert.deepEqual(DESKTOP_TARGETS["ealdholt.time"], ["[data-observer-time]"]);
  assert.deepEqual(DESKTOP_TARGETS["ealdholt.weather"], ["[data-observer-sky-group]"]);
});

test("desktop: Views, then Overview, on the bottom bar", () => {
  assert.deepEqual(DESKTOP_SIGNALS["ealdholt.overview"], { click: "[data-ealdholt-view='overview']:enabled" });
  assert.ok(EALDHOLT_VILLAGE_VIEWS.some(view => view.id === "overview" && view.label === "Overview"));
  assert.match(preview, /data-ealdholt-view=\{pose\.id\}/);
  assert.match(preview, /data-ealdholt-tool="views"/);
  // The light is on Overview once the drawer is open, on Views before.
  assert.deepEqual(DESKTOP_TARGETS["ealdholt.views"], ["[data-ealdholt-view='overview']", "[data-ealdholt-tool='views']"]);
});

test("desktop: G or the bar's Eagle takes wing, G again returns to God mode; M opens the large map", () => {
  assert.match(preview, /event\.code === "KeyG"\) \{ toggleEagle\(true\)/);
  assert.match(preview, /event\.code === "KeyM"\) \{ setMapLarge/);
  assert.match(preview, /godMode: \(\) => toggleEagle\(false\)/, "in flight, the eagle's own G returns to God mode");
  assert.ok(EAGLE_COPY.desktopKeys.some(entry => entry.keys === "G" && entry.action === "God mode"));
  assert.ok(EAGLE_COPY.desktopKeys.some(entry => entry.keys === "M" && entry.action === "Large map"));
  assert.equal(EAGLE_COPY.desktopToggleKey, "G");
  assert.match(preview, /data-ealdholt-tool="eagle"/);
  assert.match(minimap, /data-ealdholt-eagle-flight/);
  assert.deepEqual(DESKTOP_SIGNALS["ealdholt.eagle-return"], { emitted: true, after: "ealdholt.eagle-enter" });
  assert.match(preview, /if \(wasFlying !== on\) emitLessonSignal\(on \? "ealdholt\.eagle-enter" : "ealdholt\.eagle-return"\)/);
  assert.deepEqual(DESKTOP_SIGNALS["ealdholt.map"], { emitted: true });
  assert.match(preview, /if \(mapLarge\) emitLessonSignal\("ealdholt\.map"\)/);
  assert.deepEqual(DESKTOP_TARGETS["ealdholt.map"], ["[data-ealdholt-minimap] button[aria-label='Large map (M)']"]);
  assert.match(minimap, /eagle-minimap\$\{large \? ' is-large' : ''\}/);
  assert.match(minimap, /data-ealdholt-minimap=/);
  // The how-to lines name the same keys.
  assert.match(LESSONS_LINES["ealdholt.eagle"]![0], /eagle/i);
});

test("desktop: the steps, in order, each with its spoken line", () => {
  const steps = lessonSteps(lesson, placeOf("desktop", ["ealdholt"]));
  assert.deepEqual(steps.map(step => step.id), ["time", "weather", "follow", "overview", "eagle", "map"]);
  for (const step of steps) {
    assert.ok(LESSONS_LINES[lineKey("ealdholt", step.id)], step.id);
    assert.ok(DESKTOP_SIGNALS[step.gate.signal], step.gate.signal);
    assert.ok(DESKTOP_TARGETS[step.target!]?.length, step.target!);
  }
});
