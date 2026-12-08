import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { LESSONS_HOW, LESSONS_LINES, LESSONS_LOCALES } from "./lines";
import { LESSON_HOW, LESSON_LINES, LESSON_LOCALES } from "../play/tutorial/lines";
import { isRich, parseRichText, plainText, resolveAction, segmentGlyph, type RichSegment } from "./rich-text";

test("plain text passes through as one text segment", () => {
  assert.deepEqual(parseRichText("Choose a battlefield."), [{ type: "text", text: "Choose a battlefield." }]);
  assert.deepEqual(parseRichText(""), []);
  assert.equal(isRich("Choose a battlefield."), false);
});

test("keywords, keys, pad buttons, gestures and mouse actions parse in order", () => {
  const segments = parseRichText("Press {key:G} to take *wing*, {pad:A} on a pad, {hand:pinch} or {mouse:wheel}.");
  assert.deepEqual(segments.map(s => s.type), ["text", "glyph", "text", "mark", "text", "glyph", "text", "glyph", "text", "glyph", "text"]);
  const glyphs = segments.filter((s): s is Extract<RichSegment, { type: "glyph" }> => s.type === "glyph").map(s => s.glyph);
  assert.deepEqual(glyphs.map(g => [g.kind, g.name, g.label]), [["key", "G", "G"], ["pad", "A", "A"], ["hand", "pinch", "pinch"], ["mouse", "wheel", "wheel"]]);
  assert.equal(plainText("Press {key:G} to take *wing*."), "Press G to take wing.");
  assert.equal(isRich("*Pinch* the pawn"), true);
});

test("a token's own words are its plain text and its legend", () => {
  const [glyph] = parseRichText("{key:Shift|Mayús}");
  assert.equal(glyph!.type, "glyph");
  assert.deepEqual(glyph!.type === "glyph" && glyph!.glyph, { kind: "key", name: "Shift", label: "Mayús", worded: true });
  assert.equal(plainText("mantén {key:Shift|Mayús} y pulsa {key:←} o {key:→}"), "mantén Mayús y pulsa ← o →");
  assert.equal(plainText("{hand:pinch|Pincez} le pion"), "Pincez le pion");
});

test("actions resolve per input, for the glyph and the words", () => {
  assert.deepEqual([resolveAction("select", "mouse").name, resolveAction("select", "gamepad").name, resolveAction("select", "hands").name, resolveAction("select", "controllers").name], ["Enter", "A", "pinch", "trigger"]);
  assert.deepEqual(["next", "hear", "skip", "back"].map(a => resolveAction(a as never, "gamepad").name), ["A", "Y", "X", "B"]);
  assert.equal(plainText("Press {in:select} to choose.", "gamepad"), "Press A to choose.");
  assert.equal(plainText("Press {in:select} to choose."), "Press Enter to choose.");
  const [action] = parseRichText("{in:next|Continuer}");
  assert.equal(segmentGlyph(action!, "gamepad")!.label, "Continuer");
  assert.equal(segmentGlyph(action!, "gamepad")!.name, "A");
});

test("placeholders, unknown tokens, unmatched stars and escapes stay as text", () => {
  assert.deepEqual(parseRichText("Click {control}."), [{ type: "text", text: "Click {control}." }]);
  assert.equal(plainText("{nope:x} {pad:Q} {hand:wave} {in:dance}"), "{nope:x} {pad:Q} {hand:wave} {in:dance}");
  assert.equal(plainText("2 * 3 = 6"), "2 * 3 = 6");
  assert.equal(plainText("a ** b"), "a ** b");
  assert.equal(plainText("* spaced *"), "* spaced *");
  assert.equal(plainText("\\*literal\\* and \\{key:G\\}"), "*literal* and {key:G}");
  assert.equal(plainText("+ or −, ← or →"), "+ or −, ← or →");
  assert.equal(plainText("{key:+} or {key:−}"), "+ or −");
});

test("CJK keywords and full-width punctuation keep their words", () => {
  assert.equal(plainText("从*“主页”*开始"), "从“主页”开始");
  assert.equal(plainText("「*ホーム*」へ"), "「ホーム」へ");
});

// The narration check: every spoken line, marks and all, reads as exactly the sentence George was recorded saying (the
// last take that passed its check, in takes.json), in every language, for the lessons and for the First Lesson.
function voicedTakes(set: "lessons" | "tutorial"): Map<string, string> {
  const url = new URL(`../../web/src/assets/audio/${set}/takes.json`, import.meta.url);
  const takes = JSON.parse(readFileSync(url, "utf8")).takes as { locale: string; line: string; text: string; passed: boolean }[];
  const last = new Map<string, string>();
  for (const take of takes) if (take.passed) last.set(`${take.locale}|${take.line}`, take.text);
  return last;
}

test("every lesson line's plain text is the sentence George speaks, in all six languages", () => {
  const voiced = voicedTakes("lessons");
  let checked = 0;
  for (const [key, row] of Object.entries(LESSONS_LINES)) row.forEach((text, index) => {
    const spoken = voiced.get(`${LESSONS_LOCALES[index]}|${key}`);
    assert.ok(spoken !== undefined, `${key} ${LESSONS_LOCALES[index]} was never voiced`);
    for (const input of ["mouse", "gamepad", "hands", "controllers"] as const) assert.equal(plainText(text, input), spoken, `${key} ${LESSONS_LOCALES[index]} (${input})`);
    checked += 1;
  });
  assert.equal(checked, Object.keys(LESSONS_LINES).length * LESSONS_LOCALES.length);
});

test("every First Lesson line's plain text is the sentence George speaks, in all six languages", () => {
  const voiced = voicedTakes("tutorial");
  for (const [id, row] of Object.entries(LESSON_LINES)) row.forEach((text, index) => {
    assert.equal(plainText(text), voiced.get(`${LESSON_LOCALES[index]}|${id}`), `${id} ${LESSON_LOCALES[index]}`);
  });
});

test("every how-to line parses, and its marks never leave a stray star or token", () => {
  const rows = [
    ...Object.values(LESSONS_HOW).flatMap(inputs => Object.values(inputs)),
    ...Object.values(LESSON_HOW).flatMap(inputs => Object.values(inputs)),
  ];
  for (const row of rows) for (const text of row!) {
    const plain = plainText(text);
    assert.doesNotMatch(plain, /\{(in|key|pad|hand|mouse):/, text);
    if (isRich(text)) assert.doesNotMatch(plain, /(^|\s)\*\S|\S\*($|\s)/, text);
  }
});
