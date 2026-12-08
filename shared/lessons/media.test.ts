import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { LESSON_MEDIA_FILES } from "../../web/src/assets/lessons-media/index";
import { LESSON_MEDIA_POSTERS } from "../../web/src/assets/lessons-media/posters";
import { LESSONS, type LessonId } from "./registry";
import { LESSON_MEDIA, lessonMedia, lessonPoster } from "./media";

const DIR = fileURLToPath(new URL("../../web/src/assets/lessons-media/", import.meta.url));
const KB = 1024;
const steps = LESSONS.filter(lesson => lesson.runtime === "steps").flatMap(lesson => lesson.steps.map(step => `${lesson.id}.${step.id}`));
const fileOf = (url: string) => decodeURIComponent(new URL(url).pathname.split("/").pop()!);

test("every media entry names a real lesson step", () => {
  for (const key of Object.keys(LESSON_MEDIA)) assert.ok(steps.includes(key), `${key} is not a step in the registry`);
});

test("a step without media gives null, and an unknown lesson or step gives null", () => {
  assert.equal(lessonMedia("first", "move"), null);
  assert.equal(lessonMedia("welcome", "no-such-step"), null);
  assert.equal(lessonPoster("welcome" as LessonId, "no-such-step"), null);
});

test("House Ealdholt, Mixed Reality, the hand menu and Online Duel are drawn in code, never recorded", () => {
  for (const [key, entry] of Object.entries(LESSON_MEDIA)) {
    if (/^(ealdholt|mixed-reality|hand-menu|online-duel)\./.test(key)) assert.equal(entry.kind, "drawn", key);
  }
  for (const files of Object.values(LESSON_MEDIA_FILES)) assert.ok(!/bannerhold/i.test(JSON.stringify(files)));
  for (const entry of Object.values(LESSON_MEDIA)) assert.ok(!/bannerhold/i.test(entry.alt + entry.file));
});

test("what a step's media returns: a clip has a video and a poster, a drawn plate a poster only; alt and focus kept", () => {
  for (const [key, entry] of Object.entries(LESSON_MEDIA)) {
    const [lesson, step] = key.split(".") as [LessonId, string];
    const media = lessonMedia(lesson, step);
    if (!LESSON_MEDIA_FILES[entry.file]) { assert.equal(media, null, `${key} has no files yet`); continue; }
    assert.ok(media, key);
    assert.equal(media.alt, entry.alt);
    assert.ok(media.alt.length > 10 && media.alt.length < 160, `${key} alt`);
    assert.match(media.poster, /\.webp(\?|$)/, `${key} poster`);
    if (entry.kind === "clip") assert.match(media.video ?? "", /\.webm(\?|$)/, `${key} is a clip`);
    else assert.equal(media.video, undefined, `${key} is drawn`);
    if (entry.focus) { assert.deepEqual(media.focus, [...entry.focus]); for (const v of media.focus!) assert.ok(v >= 0 && v <= 1); }
    assert.equal(lessonPoster(lesson, step), media.poster);
  }
});

test("every listed file is on disk, and nothing on disk is unlisted", () => {
  const listed = new Set<string>();
  for (const [id, files] of Object.entries(LESSON_MEDIA_FILES)) {
    for (const url of [files.poster, files.video].filter((item): item is string => !!item)) {
      const name = fileOf(url);
      assert.ok(name.startsWith(id + "."), `${id} points at ${name}`);
      assert.ok(existsSync(DIR + name), `${name} is missing`);
      listed.add(name);
    }
  }
  const media = readdirSync(DIR).filter(name => /\.(webm|webp|mp4|jpe?g|png)$/.test(name));
  assert.deepEqual(media.filter(name => !listed.has(name)), [], "files on disk that index.ts does not list");
  for (const entry of Object.values(LESSON_MEDIA)) if (LESSON_MEDIA_FILES[entry.file]) assert.ok(LESSON_MEDIA_FILES[entry.file]);
});

test("the media keep their budget: a clip at most 600 KB, a poster at most 60 KB, the whole set at most 12 MB", () => {
  let total = 0;
  for (const name of readdirSync(DIR)) {
    if (!/\.(webm|webp)$/.test(name)) continue;
    const size = statSync(DIR + name).size;
    total += size;
    if (name.endsWith(".webm")) assert.ok(size <= 600 * KB, `${name} is ${Math.round(size / KB)} KB`);
    else assert.ok(size <= 60 * KB, `${name} is ${Math.round(size / KB)} KB`);
  }
  assert.ok(total <= 12 * KB * KB, `the set is ${(total / KB / KB).toFixed(1)} MB`);
});

test("every file's origin is recorded in PROVENANCE.md", () => {
  const provenance = existsSync(DIR + "PROVENANCE.md") ? readFileSync(DIR + "PROVENANCE.md", "utf8") : "";
  for (const id of Object.keys(LESSON_MEDIA_FILES)) assert.ok(provenance.includes(`\`${id}\``), `${id} is not in PROVENANCE.md`);
});

test("every step of every lesson has its demonstration, a clip where the screen was recorded", () => {
  for (const key of steps) {
    const [lesson, step] = key.split(".") as [LessonId, string];
    const media = lessonMedia(lesson, step);
    assert.ok(media, `${key} has no media`);
    if (LESSON_MEDIA[key]!.kind === "clip") assert.ok(media.video, `${key} has no clip`);
  }
});

test("the posters' own list (the Quest's) names the same stills as the full list, and no clip", () => {
  assert.deepEqual(Object.keys(LESSON_MEDIA_POSTERS).sort(), Object.keys(LESSON_MEDIA_FILES).sort());
  for (const [id, url] of Object.entries(LESSON_MEDIA_POSTERS)) { assert.equal(url, LESSON_MEDIA_FILES[id]!.poster); assert.doesNotMatch(url, /\.webm/); }
  const source = readFileSync(fileURLToPath(new URL("./media-poster.ts", import.meta.url)), "utf8");
  assert.doesNotMatch(source, /lessons-media\/index|from "\.\/media"/, "media-poster.ts must not import the clips");
});
