// The bridge between the Quest's immersive library and the reader it projects (shared/play/embedded-vr-menu.ts and
// encyclopedia/embedded-commands.ts): the commands' channel, what the desktop reader does with each command, and the
// cue names both libraries share with the sound layer.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createEmbeddedCommandChannel, type EmbeddedDesktopCommands, type EmbeddedEncyclopediaCommand, type EmbeddedLibrarySound, type EmbeddedVrMenu } from "../play/embedded-vr-menu";
import { ENCYCLOPEDIA_LOCKED, ENCYCLOPEDIA_SHELVES, encyclopediaAccess, getEncyclopedia } from "./encyclopedia/catalogue";
import { encyclopediaCommandEvent, libraryRequestArticle } from "./encyclopedia/embedded-commands";
import { HURRY_SPEED, libraryCueAction, walkPace, WALK_STOP_AFTER } from "./encyclopedia/entrance-cues";
import { createEncyclopediaState, reduceEncyclopedia, type EncyclopediaPage, type EncyclopediaState } from "./encyclopedia/navigation";
import { CHRONICLES_CONTENT_POLICY } from "./status";

const catalogue = getEncyclopedia(CHRONICLES_CONTENT_POLICY, ENCYCLOPEDIA_LOCKED);
const article = catalogue.articles[0];
const recorder = () => {
  const commands: EmbeddedEncyclopediaCommand[] = [], sounds: EmbeddedLibrarySound[] = [];
  const receiver: EmbeddedDesktopCommands = { encyclopedia: (command) => commands.push(command), librarySound: (sound) => sounds.push(sound) };
  return { commands, sounds, receiver };
};

test("the channel holds the latest reader command until the desktop app connects, then hands it over", () => {
  const channel = createEmbeddedCommandChannel();
  assert.equal(channel.connected, false);
  channel.encyclopedia({ open: "a" });
  channel.encyclopedia({ list: "korvenia" });
  const first = recorder();
  const release = channel.connect(first.receiver);
  assert.equal(channel.connected, true);
  assert.deepEqual(first.commands, [{ list: "korvenia" }], "only the latest waiting command, delivered at once");
  channel.encyclopedia({ close: true });
  assert.deepEqual(first.commands.at(-1), { close: true });
  // A remount (StrictMode) registers again: the latest wins, and the old one letting go does not cut the new one off.
  const second = recorder();
  const releaseSecond = channel.connect(second.receiver);
  release();
  assert.equal(channel.connected, true);
  channel.encyclopedia({ open: "b" });
  assert.deepEqual(second.commands, [{ open: "b" }]);
  assert.equal(first.commands.length, 2);
  releaseSecond();
  assert.equal(channel.connected, false);
});

test("the room's sounds go to the desktop app only when something there plays them", () => {
  const channel = createEmbeddedCommandChannel();
  assert.equal(channel.librarySound({ book: "take" }), false, "nothing connected: the Quest plays it");
  channel.connect({ encyclopedia() { /* an older desktop app: no sounds */ } });
  assert.equal(channel.librarySound({ skip: true }), false);
  const { sounds, receiver } = recorder();
  channel.connect(receiver);
  assert.equal(channel.librarySound({ book: "open", place: { x: 0.2, y: -0.1, z: -0.5 } }), true);
  assert.deepEqual(sounds, [{ book: "open", place: { x: 0.2, y: -0.1, z: -0.5 } }]);
  channel.encyclopedia({ open: "x" });
  channel.reset();
  assert.equal(channel.connected, false);
  const late = recorder();
  channel.connect(late.receiver);
  assert.deepEqual(late.commands, [], "a reset forgets what was held");
});

test("a bridge without the channel (an older Quest page, a test's stand-in) stays valid", () => {
  const snapshot = { preferences: {} as never, saved: true, input: "hands" as const, playing: false, paused: false };
  const bridge: EmbeddedVrMenu = { snapshot: () => snapshot, subscribe: () => () => {}, apply() {}, retrySave() {}, reset() {}, navigate() {}, command() {} };
  assert.equal(bridge.connect, undefined);
  assert.equal(bridge.snapshot().immersiveLibrary, undefined, "no flag: the reader keeps its own doors");
  // Types only: neither app takes the other's runtime through the bridge.
  const source = readFileSync(new URL("../play/embedded-vr-menu.ts", import.meta.url), "utf8");
  for (const line of source.split("\n").filter((text) => /^import\b/u.test(text))) assert.match(line, /^import type /u, line);
  assert.doesNotMatch(source, /@iwsdk|from ["']three|from ["']react/u);
});

test("the projected reader opens a taken book's article, a shelf's list, or closes", () => {
  const closed = createEncyclopediaState();
  const context = (state: EncyclopediaState) => ({ open: state.open, page: state.page, visible: (id: string) => catalogue.visible(id) });
  const apply = (state: EncyclopediaState, command: unknown) => {
    const event = encyclopediaCommandEvent(command, context(state));
    return event ? reduceEncyclopedia(state, event, catalogue) : state;
  };
  // Closed: a book taken down opens the reader at its article.
  const reading = apply(closed, { open: article.id });
  assert.equal(reading.open, true);
  assert.deepEqual(reading.page, { kind: "article", id: article.id, section: 0, page: 0 } satisfies EncyclopediaPage);
  // Open: List goes to the shelf's portal (and Back returns to the article).
  const list = apply(reading, { list: "solforiz" });
  assert.deepEqual(list.page, { kind: "portal", shelf: "solforiz" });
  assert.deepEqual(list.back.at(-1), reading.page);
  // The page already shown asks for nothing.
  assert.equal(encyclopediaCommandEvent({ list: "solforiz" }, context(list)), null);
  assert.equal(encyclopediaCommandEvent({ open: article.id }, context(reading)), null);
  // Return to the Atlas closes the reader; closing a closed reader does nothing.
  assert.equal(apply(list, { close: true }).open, false);
  assert.equal(encyclopediaCommandEvent({ close: true }, context(closed)), null);
  for (const shelf of ENCYCLOPEDIA_SHELVES) assert.deepEqual(encyclopediaCommandEvent({ list: shelf }, context(closed)), { type: "open", page: { kind: "portal", shelf } });
});

test("a command the reader cannot honour does nothing: hidden articles, unknown shelves, anything malformed", () => {
  const context = { open: false, page: createEncyclopediaState().page, visible: (id: string) => catalogue.visible(id) };
  assert.equal(encyclopediaCommandEvent({ open: "no-such-article" }, context), null);
  // The Prologue gate holds across the bridge: an article the visitor's catalogue does not show is not opened.
  assert.equal(encyclopediaCommandEvent({ open: article.id }, { ...context, visible: () => false }), null);
  for (const bad of [null, undefined, 3, "open", {}, { list: "nowhere" }, { open: 7 }, { close: "yes" }, { list: null }]) {
    assert.equal(encyclopediaCommandEvent(bad, context), null, JSON.stringify(bad));
  }
});

test("both libraries' cues name the same book sounds; a step's speed becomes a walking pace", () => {
  assert.deepEqual(["take-book", "book-open", "book-return", "hover", "book-hover"].map(libraryCueAction), ["take", "open", "return", "hover", "hover"]);
  for (const other of ["step", "doors-open", "hall-reveal", "arrive", "close", undefined, 4]) assert.equal(libraryCueAction(other), null);
  // The hall's step cues give metres a second: walking (1.45) is about half pace, hurrying (Shift) is full.
  assert.equal(walkPace(HURRY_SPEED), 1);
  assert.ok(Math.abs(walkPace(1.45) - 0.5) < 1e-9);
  assert.equal(walkPace(10), 1);
  for (const still of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) assert.equal(walkPace(still), 0);
  // The steps stop soon after the hall stops cueing them: a cue comes every 0.72 m, so at a walk about every 500 ms.
  assert.ok(WALK_STOP_AFTER > (0.72 / 1.45) * 1000 && WALK_STOP_AFTER < 1000);
});

test("the desktop app answers the bridge: Chronicles connects, the reader skips its doors only in the immersive library", () => {
  const read = (path: string) => readFileSync(new URL(`../../main game/src/${path}`, import.meta.url), "utf8");
  const app = read("App.tsx"), chronicles = read("Chronicles.tsx"), entrance = read("chronicles/library/LibraryEntrance.tsx");
  assert.match(app, /<Chronicles [^\n]*effectsOutput=\{audio\.effectsOutput\} vrBridge=\{vrMenu\} immersiveLibrary=\{!!vr\?\.immersiveLibrary\}/u);
  assert.match(chronicles, /vrBridge\.connect\(\{/u, "connected while the Chronicles screen is mounted, released on unmount");
  assert.match(chronicles, /encyclopediaCommandEvent\(command, /u, "every command checked before it reaches the reducer");
  assert.match(chronicles, /immersive=\{!!projected && immersiveLibrary\}/u, "only the projected reader can be immersive");
  // The sound starts with every run, the immersive one included; then the doors are skipped.
  assert.match(entrance, /sound\.start\(style, reading \? "enter" : "exit"\);\n\s+\/\/[^\n]*\n\s+if \(immersive\) return;/u);
  assert.match(entrance, /const skip = \(\) => \{ if \(!over\) sound\.skip\(\); finish\(\); \};/u);
});

test("Show on the shelf crosses to the room only as { show: id } for an article the visitor's catalogue shows", () => {
  const visible = (id: string) => catalogue.visible(id);
  for (const item of catalogue.articles.slice(0, 20)) assert.equal(libraryRequestArticle({ show: item.id }, visible), item.id);
  // Unknown and gated articles do nothing: the Prologue gate holds this way across the bridge too.
  assert.equal(libraryRequestArticle({ show: "no-such-article" }, visible), null);
  const unlocked = getEncyclopedia(CHRONICLES_CONTENT_POLICY, encyclopediaAccess(true));
  const gated = unlocked.articles.find((item) => !catalogue.visible(item.id));
  if (gated) assert.equal(libraryRequestArticle({ show: gated.id }, visible), null, `${gated.id} is behind the Prologue`);
  assert.equal(libraryRequestArticle({ show: article.id }, () => false), null);
  // Anything malformed does nothing, and the visibility check is never asked about it.
  let asked = 0;
  const counting = (id: string) => { asked++; return visible(id); };
  for (const bad of [null, undefined, 3, "show", [], [{ show: article.id }], {}, { show: 7 }, { show: "" }, { show: null }, { open: article.id }, { show: "x".repeat(200) }]) {
    assert.equal(libraryRequestArticle(bad, counting), null, JSON.stringify(bad));
  }
  assert.equal(asked, 0);
  // Extra fields are ignored: only the article is read.
  assert.equal(libraryRequestArticle({ show: article.id, list: "korvenia" }, visible), article.id);
});

test("the projected reader asks the room only in the immersive library, and does it itself when the room declines", () => {
  const read = (path: string) => readFileSync(new URL(`../../main game/src/${path}`, import.meta.url), "utf8");
  const chronicles = read("Chronicles.tsx"), encyclopedia = read("chronicles/Encyclopedia.tsx");
  assert.match(chronicles, /projected && immersiveLibrary && vrBridge\?\.library/u, "only with the room shown in a session");
  assert.match(chronicles, /vrBridge\.library!\(\{ show: id \}\) === true/u);
  assert.match(encyclopedia, /if \(projected && showInRoom\?\.\(item\.id\)\) return;/u, "the room took it: the reader stays as it is");
  // A bridge without the method (an older Quest page) keeps the bookcase fallback.
  const snapshot = { preferences: {} as never, saved: true, input: "hands" as const, playing: false, paused: false };
  const bridge: EmbeddedVrMenu = { snapshot: () => snapshot, subscribe: () => () => {}, apply() {}, retrySave() {}, reset() {}, navigate() {}, command() {} };
  assert.equal(bridge.library, undefined);
});
