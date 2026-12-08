// Chronicles encyclopedia, desktop interaction check (docs/chronicles/ENCYCLOPEDIA.md).
//
//   CROWNFALL_TEST_URL=http://127.0.0.1:5191 node scripts/verify-chronicles-encyclopedia.mjs
//   CHROMIUM_PATH   the Chromium binary (default: the Playwright default)
//   CROWNFALL_CAPTURES  where captures go (default: artifacts/chronicles/encyclopedia), so runs side by side keep apart
//
// Opens Chronicles from Home and enters the library: a shelf's bookcase, sorting and filtering,
// a book taken down and opened, the full page with its numbered paragraphs, internal links,
// Back and Forward, marks and a note made by selection and by a paragraph number, the
// notebook and its export, the book whose leaves turn (buttons, arrow keys, links, the end
// page), the page settings, search, the chronology, Escape back to the Atlas, the record
// doorway, an article's game played in Showcase and Back to the article, a narrow window and the
// Year 12 books that open after the Prologue; then the same
// reader as the Quest headset projects it; then, with motion on, the library's entrance (the doors,
// the hall, the shelf; a key or click going straight in; the doors closing on leaving; a narrow
// window) and its gentle form in the headset. Writes
// captures and verification.json to artifacts/chronicles/encyclopedia/.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { waitForBootReady } from "./boot-helpers.mjs";

const directory = process.env.CROWNFALL_CAPTURES || "artifacts/chronicles/encyclopedia";
await mkdir(directory, { recursive: true });
const target = new URL(process.env.CROWNFALL_TEST_URL || "http://127.0.0.1:5191");
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const checks = [];
const check = async (name, run) => {
  const started = Date.now();
  try { await run(); checks.push({ name, pass: true, ms: Date.now() - started }); console.log(`ok   ${name}`); }
  catch (error) { checks.push({ name, pass: false, error: String(error?.message ?? error) }); console.log(`FAIL ${name}\n     ${error?.message ?? error}`); }
};

const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, reducedMotion: "reduce", acceptDownloads: true });
const errors = [];
page.on("pageerror", (error) => errors.push(String(error)));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
await page.goto(target.href);
await waitForBootReady(page, { timeout: 300000 });

const room = page.locator(".enc-room");
const pageTitle = () => page.locator("#enc-article-title").textContent();
const waitTitleOn = (target, expected) => target.waitForFunction((value) => document.querySelector("#enc-article-title")?.textContent === value, expected, { timeout: 30000 });
const waitTitle = (expected) => page.waitForFunction((value) => document.querySelector("#enc-article-title")?.textContent === value, expected);
const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("crownfall.chronicles.encyclopedia.v1") || "{}"));
const shot = (name) => page.screenshot({ path: `${directory}/${name}.png` });

await check("Chronicles opens from Home with its encyclopedia doorway", async () => {
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.locator('.home-tile[aria-label="Chronicles"]').click();
  await page.locator(".chronicles-screen").waitFor();
  await page.locator(".chronicles-encyclopedia-open").waitFor();
});

await check("the doorway opens a shelf as a bookcase of books in runs by subject", async () => {
  await page.locator(".chronicles-encyclopedia-open").click();
  await room.waitFor();
  assert.equal(await page.locator(".chronicles-screen").getAttribute("data-reading"), "true");
  await page.locator('.enc-shelf[data-shelf="solforiz"]').click();
  await page.locator(".bookcase .bk").first().waitFor();
  const books = await page.locator(".bookcase .bk").count();
  assert.ok(books >= 40, `the Solforiz shelf holds its books (${books})`);
  const labels = await page.locator(".plank-label").allTextContents();
  assert.equal(new Set(labels).size, labels.length, "each subject stands together under one label");
  assert.ok(await page.locator(".plank").count() >= 2, "the books stand on more than one plank");
  await shot("01-bookcase");
});

await check("the shelf sorts by era and filters to bookmarked books", async () => {
  await page.locator(".lib-tools .enc-chip", { hasText: "Era" }).click();
  const eras = await page.locator(".plank-label").allTextContents();
  assert.ok(eras.some((text) => text.startsWith("Year 0")), `era labels: ${eras.join(", ")}`);
  await page.locator(".lib-tools .enc-chip", { hasText: "Bookmarked" }).click();
  await page.locator(".bookcase.is-empty").waitFor();
  await page.locator(".lib-tools .enc-chip", { hasText: "All" }).click();
  await page.locator(".lib-tools .enc-chip", { hasText: "Subject" }).click();
  await page.locator(".bookcase .bk").first().waitFor();
});

await check("a book taken down opens to its bookplate and its first page", async () => {
  await page.locator('.bk[data-book="solf-navigators"]').click();
  await page.locator(".ob-stage[data-phase='open']").waitFor();
  assert.match(await page.locator(".ob-title").textContent(), /Navigators/u);
  assert.ok(await page.locator(".ob-page .enc-marker").isVisible(), "an unapproved book shows its marker on the first page");
  assert.match(await page.locator(".ex-meta").textContent(), /^Shelf mark \d{3}$/u);
  assert.equal(await page.locator(".ob-read").textContent(), "Start reading→");
  await shot("02-book-in-hand");
  await page.keyboard.press("Escape");
  await page.locator(".ob-stage").waitFor({ state: "detached" });
  await page.locator('.bk[data-book="solf-navigators"]').click();
  await page.locator(".ob-read").click();
  await page.locator(".pg-body").waitFor();
  assert.equal(await pageTitle(), "The Navigators");
});

await check("the full page numbers its paragraphs and lists its contents and connections", async () => {
  const numbers = await page.locator(".pg-num").evaluateAll((items) => items.map((item) => Number(item.textContent)));
  assert.deepEqual(numbers.slice(0, 5), [1, 2, 3, 4, 5]);
  assert.ok(await page.locator(".pg--heading").count() >= 4, "sections have headings");
  assert.ok(await page.locator(".enc-toc li").count() >= 4, "the contents list its sections");
  assert.ok(await page.locator(".enc-aside .enc-aside-block h3", { hasText: "Mentioned in" }).count() === 1, "backlinks are listed");
  await shot("03-full-page");
});

await check("an internal link opens its article; Back and Forward walk the history", async () => {
  const link = page.locator(".pg-body .pg-link[data-link]").first();
  const name = await link.getAttribute("title");
  await link.click();
  await waitTitle(name);
  await page.getByRole("button", { name: "Back", exact: true }).first().click();
  await waitTitle("The Navigators");
  await page.getByRole("button", { name: "Forward", exact: true }).click();
  await waitTitle(name);
  await page.getByRole("button", { name: "Back", exact: true }).first().click();
  await waitTitle("The Navigators");
});

await check("selected words are marked, and a note is kept with them", async () => {
  const text = page.locator(".pg-body .pg--p .pg-text").nth(1);
  await text.scrollIntoViewIfNeeded();
  const box = await text.boundingBox();
  await page.mouse.move(box.x + 2, box.y + 8);
  await page.mouse.down();
  await page.mouse.move(box.x + 300, box.y + 10, { steps: 8 });
  await page.mouse.up();
  await page.locator(".pen-bar").waitFor();
  await page.locator(".pen-bar .pen-act").click();
  await page.locator(".pen-card textarea").fill("Ask a pilot from House Nishaq.");
  await page.locator(".pen-card .pen-act", { hasText: "Keep the note" }).click();
  await page.locator(".pen-note", { hasText: "House Nishaq" }).waitFor();
  const library = await stored();
  const marks = library.marks?.["solf-navigators"] ?? [];
  assert.equal(marks.length, 1);
  assert.equal(marks[0].note, "Ask a pilot from House Nishaq.");
  assert.ok(marks[0].quote.length > 10, "the mark keeps the words it marked");
  await page.keyboard.press("Escape");
  await page.locator(".pen-card").waitFor({ state: "detached" });
});

await check("a paragraph's number marks the whole paragraph, and its colour can change", async () => {
  await page.locator(".pg-num").nth(3).click();
  await page.locator(".pen-card").waitFor();
  await page.locator(".pen-card .pen-swatch[data-c='sky']").click();
  await page.keyboard.press("Escape");
  const marks = (await stored()).marks["solf-navigators"];
  assert.equal(marks.length, 2);
  assert.ok(marks.some((mark) => mark.color === "sky"));
  assert.equal(await page.locator(".pg-mark").count() >= 2, true);
  assert.equal(await page.locator(".pg-margin li").count(), 2, "the margin lists both marks");
  await shot("04-marks");
});

await check("the notebook lists marks with ¶ numbers and notes, and exports them as Markdown", async () => {
  await page.locator(".enc-notebook").click();
  await page.locator(".nb-entry").first().waitFor();
  await page.locator(".nb-foot", { hasText: "¶" }).first().waitFor();
  assert.ok(await page.locator(".nb-note", { hasText: "House Nishaq" }).isVisible());
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator(".enc-chip", { hasText: "Export the notebook" }).click()]);
  const text = await readFile(await download.path(), "utf8");
  assert.match(text, /^# Notebook/u);
  assert.ok(text.includes("## The Navigators") && text.includes("Ask a pilot from House Nishaq.") && text.includes("Working proposal"));
  await shot("05-notebook");
  await page.locator(".nb-foot .enc-chip", { hasText: "Show it on the page" }).first().click();
  await page.locator(".pg-mark.is-found").waitFor();
});

await check("the book: a cover, leaves of text, page turns by button and arrow key, marks on the leaves", async () => {
  await page.locator(".pg-mode").click();
  await page.locator(".bk-spread").waitFor();
  await page.locator(".pg-tools .enc-chip").first().waitFor();
  await page.locator(".bk-spread .stf__item:visible").first().waitFor();
  // Back to the cover, then through the book.
  for (let i = 0; i < 40 && !(await page.locator(".bk-turn.is-prev").isDisabled()); i++) {
    const current = await page.locator(".bk-count").textContent();
    await page.locator(".bk-turn.is-prev").click();
    await page.waitForFunction((label) => document.querySelector(".bk-count")?.textContent !== label, current);
  }
  await page.locator(".bk-spread .bk-page.is-cover:visible").waitFor();
  // The leaves are page-flip's (react-pageflip, HTML mode): every page is in the book, the open ones shown.
  assert.equal(await page.locator(".bk-spread .stf__item").count(), await page.locator(".bk-spread .bk-page").count(), "every page is a leaf of the flip book");
  assert.equal(await page.locator(".bk-spread .bk-page.is-cover:visible").count(), 1, "the book opens at its cover");
  assert.equal(await page.locator(".bk-spread .bk-page:visible").count(), 1, "the cover stands alone");
  await page.locator(".bk-turn.is-next").click();
  await page.waitForFunction(() => [...document.querySelectorAll(".bk-spread .bk-page .bk-text")].filter((item) => item.getClientRects().length).length === 2);
  assert.match(await page.locator(".bk-count").textContent(), /^1–2 \/ \d+$/u);
  const overflow = await page.locator(".bk-spread .bk-page .bk-text:visible").evaluateAll((items) => items.map((item) => item.scrollHeight - item.clientHeight));
  assert.ok(overflow.every((value) => value <= 1), `no leaf overflows its text block (${overflow})`);
  assert.ok(await page.locator(".bk-spread .pg-mark:visible").count() >= 1, "marks show on the book's leaves");
  assert.deepEqual(await page.locator(".bk-spread .bk-folio:visible").allTextContents(), ["1", "2"], "the leaves carry their folios");
  await shot("06-book-spread");
  await page.locator("body").press("ArrowRight");
  await page.waitForFunction(() => /^3–4/u.test(document.querySelector(".bk-count")?.textContent ?? ""));
  await page.locator("body").press("ArrowLeft");
  await page.waitForFunction(() => /^1–2/u.test(document.querySelector(".bk-count")?.textContent ?? ""));
  const stored1 = await stored();
  assert.ok(stored1.progress?.["solf-navigators"] > 0, "turning pages records how far the reader is");
});

await check("every leaf of a long book fits its page, and the book ends with its end page", async () => {
  for (let i = 0; i < 60 && !(await page.locator(".bk-turn.is-next").isDisabled()); i++) {
    await page.locator(".bk-turn.is-next").click();
    const overflow = await page.locator(".bk-spread .bk-page .bk-text:visible").evaluateAll((items) => items.map((item) => item.scrollHeight - item.clientHeight));
    assert.ok(overflow.every((value) => value <= 1), `a leaf overflows (${overflow})`);
  }
  await page.locator(".bk-end").waitFor();
  assert.ok(await page.locator(".bk-spread .bk-page.is-end:visible").count() === 1, "the end board is open");
  assert.ok(await page.locator(".bk-end-list .pg-link").count() > 0, "the end page offers related reading");
  await shot("07-book-end");
  const next = await page.locator(".bk-end-list .pg-link").first().textContent();
  await page.locator(".bk-end-list .pg-link").first().click();
  await waitTitle(next);
  await page.locator(".bk-spread .bk-page.is-cover").waitFor();
  assert.equal(await page.locator(".bk-spread .bk-page.is-cover:visible").count(), 1, "a link from a book opens the next book at its cover");
  await page.getByRole("button", { name: "Back", exact: true }).first().click();
  await waitTitle("The Navigators");
});

await check("the page settings set the night theme, the type size and a single leaf", async () => {
  await page.getByRole("button", { name: "Page", exact: true }).click();
  await page.locator(".pg-settings .enc-chip", { hasText: "Night" }).click();
  await page.locator(".pg-settings .pg-size-2").click();
  await page.locator(".pg-settings .enc-chip", { hasText: "Two pages" }).click();
  assert.equal(await room.getAttribute("data-theme"), "night");
  assert.equal(await room.getAttribute("data-size"), "2");
  await page.waitForFunction(() => !document.querySelector(".bk-stage")?.classList.contains("is-spread"));
  const library = await stored();
  assert.deepEqual(library.settings, { theme: "night", size: 2, spread: false });
  await page.locator(".bk-turn.is-next").click();
  await shot("08-book-night");
  await page.locator(".pg-settings .enc-chip", { hasText: "Parchment" }).click();
  await page.locator(".pg-settings .pg-size-1").click();
  await page.locator(".pg-settings .enc-chip", { hasText: "Two pages" }).click();
  await page.keyboard.press("Escape");
});

await check("search finds article contents and opens a result", async () => {
  await page.locator(".enc-search input").fill("leviathan carcass refinery");
  await page.locator(".enc-room[data-page='search']").waitFor();
  await page.waitForFunction(() => document.querySelectorAll(".enc-entry").length > 0, undefined, { timeout: 30000 });
  await shot("09-search");
  const first = await page.locator(".enc-entry .enc-entry-title").first().textContent();
  await page.locator(".enc-entry").first().click();
  await waitTitle(first);
  await page.locator(".enc-search input").fill("Vane");
  await page.waitForFunction(() => document.querySelector(".enc-entry .enc-entry-title")?.textContent === "Vane", undefined, { timeout: 30000 });
});

await check("a bookmark is kept in the browser and stands in the notebook's bookcase", async () => {
  await page.locator(".enc-entry").first().click();
  await page.locator(".enc-bookmark").click();
  assert.equal(await page.locator(".enc-bookmark").getAttribute("aria-pressed"), "true");
  const library = await stored();
  assert.ok(library.bookmarks?.includes("shared-vane"), "the bookmark is stored");
  assert.ok(library.read && library.read["shared-vane"] > 0, "the article is marked read");
  await page.locator(".enc-notebook").click();
  await page.locator('.bookcase .bk[data-book="shared-vane"]').waitFor();
});

await check("the chronology lists dated articles by era", async () => {
  await page.locator(".enc-chip", { hasText: "Chronology" }).click();
  assert.ok(await page.locator(".enc-chronology li").count() > 100);
});

await check("without a hall, Show on the shelf from a search result or a chronology row finds the book in the reader's bookcase", async () => {
  // From the chronology: every row offers it.
  const row = page.locator(".enc-chronology li").nth(3);
  const id = await row.locator(".enc-show-shelf").getAttribute("data-show-shelf");
  await row.locator(".enc-show-shelf").click();
  await page.locator(`.enc-room[data-page="portal"] .bookcase .bk[data-book="${id}"].is-sought`).waitFor();
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("data-book")), id, "the book found has the focus");
  // From search.
  await page.locator(".enc-search input").fill("Vane");
  await page.waitForFunction(() => document.querySelector(".enc-entry .enc-entry-title")?.textContent === "Vane", undefined, { timeout: 30000 });
  assert.equal(await page.locator(".enc-entry-row").count(), await page.locator(".enc-entry").count(), "every result offers it");
  await page.locator('.enc-show-shelf[data-show-shelf="shared-vane"]').click();
  await page.locator('.enc-room[data-shelf="shared"] .bookcase .bk[data-book="shared-vane"].is-sought').waitFor();
  const box = await page.locator('.bk[data-book="shared-vane"]').boundingBox();
  const main = await page.locator(".enc-main").boundingBox();
  assert.ok(box && main && box.y >= main.y - 1 && box.y + box.height <= main.y + main.height + 1, "the book is brought into view");
  await shot("47-list-show-on-shelf");
});

await check("arrow keys walk the bookcase by where the books stand, and Enter takes one down", async () => {
  await page.locator('.enc-shelf[data-shelf="korvenia"]').click();
  await page.locator(".bookcase .bk").first().focus();
  const first = await page.evaluate(() => document.activeElement?.getAttribute("data-book"));
  await page.keyboard.press("ArrowRight");
  const second = await page.evaluate(() => document.activeElement?.getAttribute("data-book"));
  assert.ok(second && second !== first, "ArrowRight moves to the next book");
  await page.keyboard.press("Enter");
  await page.locator(".ob-stage[data-phase='open']").waitFor();
  await page.keyboard.press("Escape");
  await page.locator(".ob-stage").waitFor({ state: "detached" });
});

await check("Escape walks back through the history and then returns to the Atlas", async () => {
  for (let i = 0; i < 40 && await room.count(); i++) {
    await page.locator("body").press("Escape");
    await page.waitForTimeout(60);
  }
  assert.equal(await room.count(), 0, "the encyclopedia closed");
  await page.locator(".chronicles-screen").waitFor();
  assert.equal(await page.locator(".chronicles-screen").getAttribute("data-reading"), null);
});

await check("a nation's record opens that nation's shelf", async () => {
  const hotspot = page.locator('.chronicles-hotspot[data-nation="solforiz"]');
  await hotspot.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.locator(".chronicles-record-more").waitFor();
  await page.locator(".chronicles-record-more").click();
  await page.waitForFunction(() => document.querySelector(".enc-room")?.getAttribute("data-shelf") === "solforiz");
  await page.locator(".enc-close").click();
  assert.equal(await room.count(), 0);
});

await check("an article with a game plays it in Showcase, and Back returns to the article", async () => {
  await page.locator(".chronicles-encyclopedia-open").click();
  await room.waitFor();
  await page.locator(".enc-search input").fill("Knight's Harrow lantern fee");
  await page.waitForFunction(() => [...document.querySelectorAll(".enc-entry .enc-entry-title")].some((item) => item.textContent === "The Knight's Harrow"), undefined, { timeout: 30000 });
  await page.locator(".enc-entry", { hasText: "The Knight's Harrow" }).first().click();
  await waitTitle("The Knight's Harrow");
  const watch = page.locator(".pg-watch");
  assert.equal(await watch.count(), 1, "the article offers its game");
  assert.match(await watch.textContent(), /Watch the Gambit/u);
  assert.equal(await watch.getAttribute("title"), "All 108 moves, played on the board");
  await shot("16-watch-article");
  await watch.click();
  await page.locator(".showcase-detail--replays").waitFor({ timeout: 60000 });
  assert.equal(await room.count(), 0, "the reader gave way to Showcase");
  await page.waitForTimeout(1500);
  await shot("17-watch-showcase");
  await page.locator("body").press("Escape");
  await waitTitle("The Knight's Harrow");
  assert.equal(await page.locator(".pg-watch").count(), 1, "back on the article that played it");
  // Another article has no game.
  await page.locator(".pg-body .pg-link[data-link='shared-great-judgments']").first().click();
  await waitTitle("Great Judgments of the Concord");
  assert.equal(await page.locator(".pg-watch").count(), 0);
  await page.locator(".enc-close").click();
  assert.equal(await room.count(), 0);
});

await check("a narrow window keeps the library and the book usable", async () => {
  await page.setViewportSize({ width: 820, height: 640 });
  await page.locator(".chronicles-encyclopedia-open").click();
  await page.locator(".bookcase .bk").first().waitFor();
  const overflow = await page.evaluate(() => document.querySelector(".enc-room").scrollWidth - document.querySelector(".enc-room").clientWidth);
  assert.ok(overflow <= 1, `no sideways overflow (${overflow}px)`);
  await page.locator(".bookcase .bk").nth(2).click();
  await page.locator(".ob-flip").click();
  await page.locator(".bk-spread").waitFor();
  assert.equal(await page.locator(".bk-stage.is-spread").count(), 0, "a narrow window shows one leaf");
  await page.locator(".pg-mode").click();
  await page.locator(".pg-body").waitFor();
  assert.ok(await page.locator(".enc-article-foot .enc-aside-link").first().isVisible(), "related reading shows under the article");
  await shot("10-narrow");
});

await check("the Year 12 books stand on the Aethelgard shelf only once the Prologue has been watched", async () => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.locator('.enc-shelf[data-shelf="aethelgard"]').click();
  await page.locator(".bookcase .bk").first().waitFor();
  const before = await page.locator(".bookcase .bk").count();
  assert.equal(await page.locator('.bk[data-book="aeth-high-seat"]').count(), 0, "no Year 12 book before the Prologue");
  await page.evaluate(() => localStorage.setItem("crownfall.story.progress.v1", JSON.stringify({ version: 1, prologue: { state: "completed", completedAt: new Date().toISOString() } })));
  await page.reload();
  await waitForBootReady(page, { timeout: 300000 });
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.locator('.home-tile[aria-label="Chronicles"]').click();
  await page.locator(".chronicles-encyclopedia-open").click();
  await page.locator('.enc-shelf[data-shelf="aethelgard"]').click();
  await page.locator('.bk[data-book="aeth-high-seat"]').waitFor({ timeout: 30000 });
  const after = await page.locator(".bookcase .bk").count();
  assert.equal(after - before, 6, `six Year 12 books join the shelf (${before} to ${after})`);
  await shot("15-after-prologue");
  await page.locator('.bk[data-book="aeth-high-seat"]').click();
  assert.ok(await page.locator(".ob-page .enc-marker").isVisible(), "a Year 12 book is a working proposal with its marker");
  await page.locator(".ob-read").click();
  await page.locator(".pg-body").waitFor();
  assert.ok(await page.locator(".enc-aside .enc-aside-block h3", { hasText: "Mentioned in" }).count() === 1, "it lists the articles that mention it");
  await page.locator(".enc-search input").fill("seven that remained");
  await page.waitForFunction(() => [...document.querySelectorAll(".enc-entry .enc-entry-title")].length > 0, undefined, { timeout: 30000 });
  await page.evaluate(() => localStorage.removeItem("crownfall.story.progress.v1"));
});

// ---------------------------------------------------------------- projected (the Quest desktop screen)
// The Quest app opens this same page with ?questDesktopScreen=chronicles and a bridge on window; a
// ray or pinch then presses the control under it. A stand-in bridge reproduces that here, so the
// projected reader is checked as the headset shows it: no scrolling, no keyboard.
const projected = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
projected.on("pageerror", (error) => errors.push(String(error)));
await projected.addInitScript(() => {
  const preferences = { locale: "en", motion: false, quality: "medium", showHints: true, textScale: 100, panelDistance: 1.5, panelHeight: "middle", posture: "seated", contrast: "standard", violence: "standard", subtitles: true, subtitleSize: "medium", volume: 0, musicVolume: 0, sfxVolume: 0, music: false, soundEffects: false };
  const snapshot = { preferences, saved: true, input: "hands", playing: false, paused: false };
  window.__crownfallVrMenu = { snapshot: () => snapshot, subscribe: () => () => {}, apply() {}, retrySave() {}, reset() {}, navigate() {}, command() {} };
});
const projectedUrl = new URL(target.href); projectedUrl.searchParams.set("embedded", "1"); projectedUrl.searchParams.set("questDesktopScreen", "chronicles");
const small = () => projected.evaluate(() => [...document.querySelectorAll(".enc-room button")].filter((button) => {
  const box = button.getBoundingClientRect();
  const main = document.querySelector(".enc-main")?.getBoundingClientRect();
  const shown = box.width > 0 && box.height > 0 && (!main || !button.closest(".enc-main") || (box.bottom > main.top && box.top < main.bottom));
  return shown && !button.classList.contains("pg-link") && box.height < 30;
}).map((button) => `${button.className}: ${Math.round(button.getBoundingClientRect().height)}px`));

await check("projected: Chronicles opens straight into the archive as the Quest screen does", async () => {
  await projected.goto(projectedUrl.href);
  await projected.locator(".chronicles-encyclopedia-open").waitFor({ timeout: 300000 });
});
await check("projected: the bookcase turns a screen at a time and its controls are hand-sized", async () => {
  await projected.locator(".chronicles-encyclopedia-open").click();
  await projected.locator(".enc-room--projected .bookcase .bk").first().waitFor();
  assert.equal(await projected.evaluate(() => getComputedStyle(document.querySelector(".enc-main")).overflowY), "hidden", "no scrolling by gesture");
  const clipped = await projected.evaluate(() => [...document.querySelectorAll(".enc-shelf")].filter((item) => item.getBoundingClientRect().bottom > document.querySelector(".enc-nav").getBoundingClientRect().bottom).length);
  assert.equal(clipped, 0, "every shelf is reachable in the headset");
  assert.deepEqual(await small(), [], "buttons under 30px tall at a 1280x720 panel");
  await projected.screenshot({ path: `${directory}/11-projected-bookcase.png` });
  await projected.locator(".enc-pager-turn", { hasText: "Next page" }).click();
  await projected.waitForFunction(() => /^2 of/u.test(document.querySelector(".enc-pager-label")?.textContent ?? ""));
});
await check("projected: a book is taken down and read as a book, its leaves turned by buttons", async () => {
  await projected.locator(".enc-pager-turn", { hasText: "Previous page" }).click();
  await projected.locator(".bookcase .bk").nth(3).click();
  await projected.locator(".ob-stage.is-projected[data-phase='open']").waitFor();
  assert.deepEqual(await small(), [], "the book in the hands has hand-sized controls");
  await projected.locator(".ob-flip").click();
  await projected.locator(".bk-spread").waitFor();
  await projected.locator(".bk-turn.is-next").click();
  await projected.locator(".bk-turn.is-next").click();
  await projected.waitForFunction(() => /^3–4/u.test(document.querySelector(".bk-count")?.textContent ?? ""));
  const size = await projected.evaluate(() => parseFloat(getComputedStyle([...document.querySelectorAll(".bk-spread .bk-page .bk-text")].find((item) => item.getClientRects().length)).fontSize));
  assert.ok(size >= 18, `book type is at least 18px in the headset (${size}px)`);
  assert.deepEqual(await small(), [], "the book's controls are hand-sized");
  await projected.screenshot({ path: `${directory}/12-projected-book.png` });
});
await check("projected: the full page turns by buttons and a paragraph is marked by its number, without a keyboard", async () => {
  await projected.locator(".pg-mode").click();
  await projected.locator(".pg-body").waitFor();
  assert.match(await projected.locator(".enc-pager-label").textContent(), /^\d+ of \d+$/u);
  await projected.locator(".pg-num").first().click();
  await projected.locator(".pen-card").waitFor();
  assert.equal(await projected.locator(".pen-card textarea, .pen-card .pen-act", { hasText: "Add a note" }).count(), 0, "no note without a keyboard");
  const size = await projected.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".pg-body .pg--p")).fontSize));
  assert.ok(size >= 20, `reading type is at least 20px in the headset (${size}px)`);
  assert.deepEqual(await small(), [], "the full page's controls are hand-sized");
  await projected.screenshot({ path: `${directory}/13-projected-full.png` });
  await projected.locator(".pen-card .pen-act", { hasText: "Remove the mark" }).click();
});
await check("projected: an article with a game offers it with a hand-sized control", async () => {
  await projected.locator(".enc-search input").click();
  await projected.locator(".enc-keypad").waitFor();
  for (const key of ["h", "a", "r", "r", "o", "w"]) await projected.locator(`.enc-key[data-key="${key}"]`).click();
  await projected.waitForFunction(() => [...document.querySelectorAll(".enc-entry .enc-entry-title")].some((item) => item.textContent === "The Knight's Harrow"), undefined, { timeout: 30000 });
  await projected.locator(".enc-entry", { hasText: "The Knight's Harrow" }).first().click();
  await projected.waitForFunction(() => document.querySelector("#enc-article-title")?.textContent === "The Knight's Harrow");
  const box = await projected.locator(".pg-watch").boundingBox();
  assert.ok(box && box.height >= 30, `Watch the Gambit is hand-sized (${box?.height}px)`);
  await projected.screenshot({ path: `${directory}/18-projected-watch.png` });
  await projected.locator(".enc-search input").click();
  for (let i = 0; i < 6; i++) await projected.locator('.enc-key[data-key="delete"]').click();
});
await check("projected: on a narrower panel the page keeps its width and the pager stays under it", async () => {
  // A headset's desktop screen can render below 1280 px; the narrow layouts once dropped the pager
  // area, which then fell into an implicit column and squeezed the page to a word a line.
  for (const width of [1024, 900]) {
    const narrow = await browser.newPage({ viewport: { width, height: Math.round(width * 720 / 1280) }, reducedMotion: "reduce" });
    await narrow.addInitScript(() => {
      const preferences = { locale: "en", motion: false, quality: "medium", showHints: true, textScale: 100, panelDistance: 1.5, panelHeight: "middle", posture: "seated", contrast: "standard", violence: "standard", subtitles: true, subtitleSize: "medium", volume: 0, musicVolume: 0, sfxVolume: 0, music: false, soundEffects: false };
      const snapshot = { preferences, saved: true, input: "hands", playing: false, paused: false };
      window.__crownfallVrMenu = { snapshot: () => snapshot, subscribe: () => () => {}, apply() {}, retrySave() {}, reset() {}, navigate() {}, command() {} };
    });
    await narrow.goto(projectedUrl.href);
    await narrow.locator(".chronicles-encyclopedia-open").waitFor({ timeout: 300000 });
    await narrow.locator(".chronicles-encyclopedia-open").click();
    await narrow.locator(".enc-room .bookcase .bk").first().waitFor({ timeout: 120000 });
    await narrow.locator(".enc-room .bookcase .bk").first().click();
    await narrow.locator(".ob-read").click();
    await narrow.locator(".pg-body").waitFor({ timeout: 60000 });
    const main = await narrow.locator(".enc-main").boundingBox(), pager = await narrow.locator(".enc-pager").boundingBox();
    assert.ok(main && main.width >= width * 0.55, `the page keeps its width at ${width} px (${main?.width})`);
    assert.ok(pager && pager.y >= main.y + main.height - 2 && pager.x < main.x + main.width && pager.x + pager.width > main.x, `the pager sits under the page at ${width} px`);
    if (width === 900) await narrow.screenshot({ path: `${directory}/40-projected-narrow-reader.png` });
    await narrow.close();
  }
});
await check("projected: the keypad searches without a keyboard", async () => {
  await projected.locator(".enc-search input").click();
  await projected.locator(".enc-keypad").waitFor();
  assert.equal(await projected.locator(".enc-search input").getAttribute("readonly"), "");
  for (const key of ["v", "a", "n", "e"]) await projected.locator(`.enc-key[data-key="${key}"]`).click();
  await projected.waitForFunction(() => document.querySelector(".enc-entry .enc-entry-title")?.textContent === "Vane", undefined, { timeout: 30000 });
  await projected.locator('.enc-key[data-key="delete"]').click();
  assert.equal(await projected.locator(".enc-keypad-query").evaluate((element) => element.firstChild?.textContent), "van");
  assert.equal(await projected.locator(".enc-chip", { hasText: "Export the notebook" }).count(), 0);
  await projected.screenshot({ path: `${directory}/14-projected-search.png` });
});

// ---------------------------------------------------------------- the library's entrance, with motion
// The pages above run with reduced motion, so the library opens as a still cross-fade. Here motion is
// on: the doors, the hall and the shelf (shared/chronicles/encyclopedia/entrance.ts). A capture holds the
// entrance at a moment with data-hold (milliseconds into it) so each phase is photographed as drawn.
const motion = await browser.newPage({ viewport: { width: 1600, height: 900 }, reducedMotion: "no-preference" });
// The hall is drawn in real time: under a software renderer (SwiftShader) one of its frames can take seconds.
motion.setDefaultTimeout(120000);
motion.on("pageerror", (error) => errors.push(String(error)));
// Installed before the app, so it hears each press first: the moment a press is dispatched (not when it was queued).
await motion.addInitScript(() => {
  for (const type of ["keydown", "click"]) window.addEventListener(type, () => { window.__dispatched = performance.now(); }, { capture: true });
});
const entrance = motion.locator(".ent");
const motionRoom = motion.locator(".enc-room");
const holdAt = (target, ms) => target.evaluate((value) => { const element = document.querySelector(".ent"); if (element) element.dataset.hold = String(value); }, ms);
const release = (target) => target.evaluate(() => { const element = document.querySelector(".ent"); if (element) delete element.dataset.hold; });
const drawn = (target) => target.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 500)))));
const entranceState = (target) => target.evaluate(() => {
  const element = document.querySelector(".ent");
  return element ? { style: element.dataset.style, mode: element.dataset.mode, phase: element.dataset.phase, shelf: element.dataset.shelf } : null;
});
const mainBox = (target) => target.evaluate(() => {
  const main = document.querySelector(".enc-main");
  return main ? [main.offsetLeft, main.offsetTop, main.offsetWidth, main.offsetHeight] : null;
});
// The real-time library: built ahead of the click, then walked (library/hall, library/LibraryWalk.tsx).
const renderer = (target) => target.evaluate(() => document.querySelector(".ent")?.dataset.renderer ?? null);
const entData = (target) => target.evaluate(() => ({ ...document.querySelector(".ent")?.dataset }));
const walkData = (target) => target.evaluate(() => ({ ...document.querySelector(".lib-walk-view")?.dataset }));
const walking = (target) => target.evaluate(() => !!document.querySelector(".enc-room[data-walk]"));
const hallReady = (target, timeout = 900000) => target.waitForFunction(() => ["ready", "failed", "off"].includes(document.querySelector(".chronicles-screen")?.dataset.libraryHall), undefined, { timeout });
/** In the hall, the reader's own bookcase is one press away: "List view". */
const toList = async (target) => { if (await walking(target)) { await target.locator(".lib-walk-list").click(); await target.locator(".enc-room:not([data-walk]) .bookcase .bk").first().waitFor(); } };
const pose = async (target) => (await walkData(target)).pose?.split(",").map(Number) ?? null;
/** A press that goes straight in, timed in the page from the press to the entrance leaving the DOM. */
const goesStraightIn = async (target, press) => {
  await target.evaluate(() => {
    // From the press's dispatch (stamped by a listener installed before the app's) to the entrance leaving the DOM.
    window.__dispatched = 0;
    window.__wentIn = new Promise((done) => {
      new MutationObserver((_, observer) => { if (!document.querySelector(".ent")) { observer.disconnect(); done(performance.now() - window.__dispatched); } }).observe(document.body, { childList: true, subtree: true });
    });
  });
  await press();
  await target.locator(".ent").waitFor({ state: "detached", timeout: 60000 });
  const wentIn = await target.evaluate(() => window.__wentIn);
  assert.ok(wentIn < 1000, `went straight in (${Math.round(wentIn)} ms)`);
};
const closeReader = async (target) => {
  for (let i = 0; i < 40 && await target.locator(".enc-room").count(); i++) {
    await target.locator("body").press("Escape");
    await target.waitForTimeout(80);
  }
};

await check("entrance: Chronicles opens with motion on", async () => {
  await motion.goto(target.href);
  await waitForBootReady(motion, { timeout: 300000 });
  await motion.getByRole("tab", { name: "Home", exact: true }).click();
  await motion.locator('.home-tile[aria-label="Chronicles"]').click();
  await motion.waitForFunction(() => ["ready", "flat", "failed"].includes(document.querySelector(".chronicles-screen")?.dataset.load), undefined, { timeout: 120000 });
});

await check("entrance: the hall is built ahead of the click, on idle", async () => {
  await hallReady(motion);
  assert.equal(await motion.locator(".chronicles-screen").getAttribute("data-library-hall"), "ready", "the real-time hall is ready before the doorway is pressed");
});

await check("entrance: the first opening walks in: doors, open, hall and the shelf asked for", async () => {
  await motion.locator(".chronicles-encyclopedia-open").click();
  await entrance.waitFor();
  await holdAt(motion, 0);
  const first = await entranceState(motion);
  assert.equal(first.style, "full", "the first opening of a session is the full walk");
  assert.equal(first.mode, "enter");
  assert.equal(await motionRoom.count(), 1, "the reader is laid out underneath from the start");
  assert.equal(await motionRoom.evaluate((element) => getComputedStyle(element).opacity), "0", "and veiled until the entrance gives way");
  assert.equal(await motion.locator(".chronicles-screen").getAttribute("data-reading"), "true");
  const webgl = (await renderer(motion)) === "webgl";
  assert.ok(webgl, "the walk in is drawn in real time (data-renderer=webgl)");
  const data = await entData(motion);
  assert.equal(data.inscription, "The Chronicles Library", "the lintel is cut with the library's name");
  // The run's own phase lengths (the hall's walk is timed by its distance at a walking speed): doors, open, hall, arrive.
  const [doors, open, hall, arrive] = data.timing.split(",").map(Number);
  assert.ok(hall >= 1800 && hall <= 6000, `the hall phase is timed by its distance (${hall} ms)`);
  const frames = [], speeds = [];
  for (const [phase, ms, name] of [["doors", 520, "19-entrance-doors"], ["open", doors + open * 0.55, "20-entrance-open"], ["hall", doors + open + hall * 0.75, "21-entrance-hall"],
    ["hall", doors + open + hall * 0.97, null], ["arrive", doors + open + hall + arrive * 0.4, null], ["arrive", doors + open + hall + arrive * 0.9, "22-entrance-arrive"]]) {
    await holdAt(motion, Math.round(ms));
    await drawn(motion);
    const state = await entData(motion);
    assert.equal(state.phase, phase, `${Math.round(ms)} ms is in the ${phase} phase`);
    // Never quicker than a brisk walk (HALL_WALK.speed, 4 m/s), and standing still once arrived.
    assert.ok(Number(state.speed) <= 4.05, `the view glides at a walking pace (${state.speed} m/s at ${Math.round(ms)} ms)`);
    speeds.push(state.speed);
    if (phase === "open") assert.ok(Number(state.swing) > 0.05, `the doors swing (${state.swing})`);
    if (name === "21-entrance-hall") {
      assert.ok(Number(state.lit) >= 4, `lamps along the hall are lit (${state.lit})`);
      assert.ok(Number(state.travel) > 10, `the view goes into the hall (${state.travel} m)`);
    }
    if (name === "22-entrance-arrive") assert.equal(Number(state.speed), 0, "the visitor stands before the section");
    frames.push(`${phase} ${state.frameMs} ms`);
    if (name) await motion.screenshot({ path: `${directory}/${name}.png` });
  }
  console.log(`     frame times while held (SwiftShader, mean ms between drawn frames): ${frames.join(", ")}; speeds ${speeds.join(", ")} m/s`);
});

await check("entrance: a key goes straight in, is spent on the entrance, and leaves the reader usable without a shift", async () => {
  const during = await mainBox(motion);
  const shelf = await motionRoom.getAttribute("data-shelf");
  // Timed in the page: a software renderer's next frame can hold the page for seconds after the entrance has gone.
  await goesStraightIn(motion, () => motion.keyboard.press("KeyE"));
  assert.equal(await motionRoom.getAttribute("data-shelf"), shelf, "the key did not reach the reader (E would change the shelf)");
  assert.equal(await motionRoom.getAttribute("data-entering"), null);
  assert.equal(await motionRoom.evaluate((element) => element.getAttribute("style")), null, "no style is left on the reader");
  assert.equal(await motionRoom.evaluate((element) => getComputedStyle(element).opacity), "1");
  assert.deepEqual(await mainBox(motion), during, "the page lies where it lay under the doors");
  // Focus is where the reader puts it (the entrance never takes it): it may not be inside the entrance.
  const focused = await motion.evaluate(() => ({ tag: document.activeElement?.tagName, inEntrance: !!document.activeElement?.closest?.(".ent") }));
  assert.equal(focused.inEntrance, false, `focus is not left in the entrance (${focused.tag})`);
  assert.ok(await walking(motion), "the visitor stands in the hall");
  await motion.screenshot({ path: `${directory}/29-hall-arrived.png` });
  await toList(motion);
  await motion.locator(".bookcase .bk").nth(1).click();
  await motion.locator(".ob-stage[data-phase='open']").waitFor({ timeout: 15000 });
  await motion.keyboard.press("Escape");
  await motion.locator(".ob-stage").waitFor({ state: "detached", timeout: 15000 });
  await motion.screenshot({ path: `${directory}/23-entrance-reader.png` });
});

// ---------------------------------------------------------------- walking the hall (library/LibraryWalk.tsx)
let shelfIds = [];
await check("hall: arriving, the visitor stands before the section asked for, its own books in reach", async () => {
  shelfIds = await motion.locator(".enc-main .bookcase .bk").evaluateAll((elements) => elements.map((element) => element.dataset.book));
  await motion.locator(".lib-walk-back").click();
  await motion.locator(".enc-room[data-walk]").waitFor();
  await drawn(motion);
  const data = await walkData(motion);
  const near = (data.near ?? "").split(" ").filter(Boolean).map((entry) => entry.split("@")[0]);
  assert.ok(near.length >= 3, `books of the section are in view (${data.near})`);
  for (const id of near) assert.ok(shelfIds.includes(id), `${id} belongs to the shelf asked for`);
  console.log(`     walking (SwiftShader): ${data.frameMs} ms a frame, ${data.calls} draw calls, ${data.triangles} triangles`);
});

await check("hall: walking forward moves the visitor, and the cases stop them", async () => {
  const before = await pose(motion);
  // Held until the visitor has gone a little way and then a while more: a software renderer's frames are slow.
  await motion.keyboard.down("KeyW");
  await motion.waitForFunction((from) => {
    const at = document.querySelector(".lib-walk-view")?.dataset.pose?.split(",").map(Number);
    return at && Math.hypot(at[0] - from[0], at[1] - from[1]) > 0.6;
  }, before, { timeout: 120000, polling: 250 });
  await motion.waitForTimeout(4000);
  await motion.keyboard.up("KeyW");
  await motion.waitForTimeout(500);
  const after = await pose(motion);
  const moved = Math.hypot(after[0] - before[0], after[1] - before[1]);
  assert.ok(moved > 0.4, `the visitor walked (${moved.toFixed(2)} m)`);
  assert.ok(Math.abs(after[0]) < 3.8, `the bookcases stop them short of the books (x ${after[0]})`);
  await motion.screenshot({ path: `${directory}/30-hall-walked.png` });
  await motion.keyboard.down("KeyS");
  await motion.waitForFunction((from) => {
    const at = document.querySelector(".lib-walk-view")?.dataset.pose?.split(",").map(Number);
    return at && Math.hypot(at[0] - from[0], at[1] - from[1]) > 0.5;
  }, after, { timeout: 120000, polling: 250 });
  await motion.keyboard.up("KeyS");
  await motion.waitForTimeout(500);
});

await check("hall: aiming at a book names it; taking it opens the reader at that article; closing returns to the same spot", async () => {
  await drawn(motion);
  const near = ((await walkData(motion)).near ?? "").split(" ").filter(Boolean);
  assert.ok(near.length > 0, "a book is within reach");
  const [id, at] = near[0].split("@");
  const [x, y] = at.split(",").map(Number);
  const title = (await motion.locator(`.bk[data-book="${id}"]`).getAttribute("aria-label")).split(". ")[0];
  await motion.mouse.move(x - 8, y - 8);
  await motion.mouse.move(x, y);
  await motion.waitForFunction((book) => document.querySelector(".lib-walk-view")?.dataset.hover === book, id, { timeout: 30000 });
  await motion.locator(".lib-walk-tip").waitFor();
  assert.equal(await motion.locator(".lib-walk-tip-title").textContent(), title, "the reticle's card names the book");
  await motion.screenshot({ path: `${directory}/31-hall-book-named.png` });
  const spot = await pose(motion);
  // The book comes to the visitor and opens in the hall first: held at a moment of its opening for a capture.
  await motion.evaluate(() => { window.__hallHoldTake = 1650; });
  await motion.mouse.click(x, y);
  await motion.waitForFunction(() => document.querySelector(".lib-walk-view")?.dataset.holding, undefined, { timeout: 30000 });
  await drawn(motion);
  await drawn(motion);
  assert.equal(await motion.locator(".ob-stage").count(), 0, "the hall's book is still opening: the reader's has not taken over");
  await motion.screenshot({ path: `${directory}/35-hall-book-opening.png` });
  await motion.evaluate(() => { delete window.__hallHoldTake; });
  await motion.locator(".ob-stage[data-phase='open']").waitFor({ timeout: 90000 });
  await motion.waitForTimeout(600);
  // The hall stays behind the reader's book, held still, blurred and dimmed; the reader's book took over at its box.
  assert.equal(await motion.locator(".ob-stage.is-from-hall").count(), 1, "the reader's book took over from the hall's");
  assert.equal(await motion.locator(".lib-walk.is-holding").count(), 1, "the hall is kept behind the book");
  const filter = await motion.locator(".lib-walk-view > canvas").evaluate((element) => getComputedStyle(element).filter);
  assert.match(filter, /blur\(6px\).*brightness\(0\.45\)/u, `the hall behind is blurred and dimmed (${filter})`);
  await motion.screenshot({ path: `${directory}/32-hall-book-taken.png` });
  await motion.locator(".ob-stage button", { hasText: /^(Start reading|Continue|Read again)/u }).first().click();
  await waitTitleOn(motion, title);
  await motion.locator(".enc-main .enc-status[aria-busy='true']").waitFor({ state: "detached", timeout: 30000 }).catch(() => undefined);
  await motion.waitForTimeout(500);
  await motion.screenshot({ path: `${directory}/33-hall-book-read.png` });
  await motion.keyboard.press("Escape");
  await motion.locator(".enc-room[data-walk]").waitFor({ timeout: 60000 });
  await drawn(motion);
  const back = await pose(motion);
  assert.ok(Math.hypot(back[0] - spot[0], back[1] - spot[1]) < 0.05 && Math.abs(back[2] - spot[2]) < 0.01, `back where they stood (${back} against ${spot})`);
  await motion.waitForFunction(() => document.querySelector(".lib-walk-view")?.dataset.holding === "", undefined, { timeout: 60000 });
});

await check("hall: a book taken to turn its pages opens the turning book at its cover", async () => {
  await drawn(motion);
  const near = ((await walkData(motion)).near ?? "").split(" ").filter(Boolean);
  assert.ok(near.length > 1, "books are within reach");
  const [id, at] = near[1].split("@");
  const [x, y] = at.split(",").map(Number);
  await motion.mouse.move(x - 8, y - 8);
  await motion.mouse.move(x, y);
  await motion.waitForFunction((book) => document.querySelector(".lib-walk-view")?.dataset.hover === book, id, { timeout: 30000 });
  await motion.mouse.click(x, y);
  await motion.locator(".ob-stage[data-phase='open'] .ob-flip").first().waitFor({ timeout: 90000 });
  await motion.locator(".ob-stage .ob-flip").first().click();
  await motion.locator(".flip-cover.is-cover").first().waitFor({ timeout: 60000 });
  await motion.waitForTimeout(800);
  await motion.screenshot({ path: `${directory}/38-hall-book-pages.png` });
  await motion.keyboard.press("Escape");
  await motion.locator(".enc-room[data-walk]").waitFor({ timeout: 60000 });
  await motion.waitForFunction(() => document.querySelector(".lib-walk-view")?.dataset.holding === "", undefined, { timeout: 60000 });
});

// The stair, the gallery and the ladder: the visitor is stood at each (window.__hallChecks) and walks from there.
const standAt = (target, place) => target.evaluate((detail) => { window.__hallChecks = true; window.dispatchEvent(new CustomEvent("crownfall:library-place", { detail })); }, place);
const holdKey = async (target, key, until, timeout = 150000) => {
  await target.keyboard.down(key);
  try { await target.waitForFunction(until, undefined, { timeout, polling: 250 }); } finally { await target.keyboard.up(key); }
  await target.waitForTimeout(400);
};
const chromeState = (target) => target.evaluate(() => document.querySelector(".enc-room")?.dataset.walkChrome ?? null);
const barOpacity = (target) => target.evaluate(() => Number(getComputedStyle(document.querySelector(".enc-room > .enc-bar")).opacity));
const aim = (target) => target.evaluate(() => document.querySelector(".lib-walk-reticle")?.dataset.aim ?? null);

await check("hall: the bar and shelves are away while walking and come back faint when still; legible key hints rest while moving; Tab opens the list", async () => {
  const hints = await motion.evaluate(() => {
    const hint = document.querySelector(".lib-walk-hint");
    return { size: hint ? parseFloat(getComputedStyle(hint).fontSize) : 0, alpha: hint ? getComputedStyle(hint).color : "", keys: document.querySelectorAll(".lib-walk-hints .lib-walk-key").length,
      list: document.querySelector(".lib-walk-list .lib-walk-key")?.textContent, device: document.querySelector(".lib-walk")?.dataset.device };
  });
  assert.ok(hints.size >= 14 && hints.keys >= 8, `keycap hints at a legible size (${JSON.stringify(hints)})`);
  assert.equal(hints.device, "keyboard", "the hints follow the keyboard, the device last used");
  assert.equal(hints.list, "Tab", "List view has a key");
  // Measured while still walking: a software renderer's next frame after the key is let go may already be "still".
  await motion.keyboard.down("KeyS");
  try {
    await motion.waitForFunction(() => document.querySelector(".lib-walk")?.dataset.quiet === "true", undefined, { timeout: 120000, polling: 100 });
    assert.equal(await chromeState(motion), "hidden", "walking, the bar and shelves are away");
    await motion.waitForTimeout(450);
    assert.ok(await barOpacity(motion) < 0.05, "the bar is not drawn over the hall while walking");
    await motion.screenshot({ path: `${directory}/41-hall-walking-clear.png` });
  } finally { await motion.keyboard.up("KeyS"); }
  await motion.waitForFunction(() => document.querySelector(".enc-room")?.dataset.walkChrome === "peek", undefined, { timeout: 90000 });
  await motion.waitForFunction(() => document.querySelector(".lib-walk")?.dataset.quiet === "false", undefined, { timeout: 30000 });
  await motion.waitForTimeout(500);
  const faint = await barOpacity(motion);
  assert.ok(faint > 0.2 && faint < 0.5, `still, the bar comes back faint (${faint})`);
  await motion.screenshot({ path: `${directory}/42-hall-still.png` });
  await motion.keyboard.press("Tab");
  await motion.locator(".enc-room:not([data-walk]) .bookcase .bk").first().waitFor();
  assert.equal(await barOpacity(motion), 1, "Tab: the reader's own bookcase, its bar back");
  await motion.locator(".lib-walk-back").click();
  await motion.locator(".enc-room[data-walk]").waitFor();
});

await check("hall: R and F (and Page Up and Down) look up and down; the reticle is a gold dot over a book, a hollow ring over a volume", async () => {
  const pitch = () => Number(document.querySelector(".lib-walk-view")?.dataset.pose?.split(",")[3]);
  await standAt(motion, { x: -2.3, z: -7.6, yaw: Math.PI / 2, pitch: 0, y: 0 });
  await drawn(motion);
  await holdKey(motion, "KeyR", () => Number(document.querySelector(".lib-walk-view")?.dataset.pose?.split(",")[3]) > 0.1);
  await holdKey(motion, "PageDown", () => Number(document.querySelector(".lib-walk-view")?.dataset.pose?.split(",")[3]) < 0.05);
  await holdKey(motion, "KeyF", () => Number(document.querySelector(".lib-walk-view")?.dataset.pose?.split(",")[3]) < -0.05);
  assert.ok(await motion.evaluate(pitch) < 0, "R raised the view, Page Down and F lowered it");
  // Up at the archive's volumes over the section's rows.
  await standAt(motion, { pitch: 0.42 });
  await motion.waitForFunction(() => document.querySelector(".lib-walk-reticle")?.dataset.aim === "volume", undefined, { timeout: 60000 });
  assert.equal(await motion.locator(".lib-walk-tip").count(), 0, "a volume of the archive is not offered to take");
  await drawn(motion);
  await motion.screenshot({ path: `${directory}/43-hall-volume-ring.png` });
  await standAt(motion, { pitch: -0.07 });
  await motion.waitForFunction(() => document.querySelector(".lib-walk-reticle")?.dataset.aim === "book", undefined, { timeout: 60000 });
  await motion.locator(".lib-walk-tip").waitFor();
  const tip = await motion.locator(".lib-walk-tip").boundingBox();
  assert.ok(tip && tip.x >= 0 && tip.x + tip.width <= 1600, "the card is in view");
  await drawn(motion);
  await motion.screenshot({ path: `${directory}/44-hall-book-dot.png` });
});

await check("hall: Show on the shelf from search leaves the reader, blinks to the book's bay with its name in the lower third, and marks the book", async () => {
  await motion.evaluate(() => {
    window.__places = [];
    new MutationObserver(() => { const place = document.querySelector(".lib-walk-place"); if (place && !window.__places.includes(place.textContent)) window.__places.push(place.textContent); })
      .observe(document.body, { childList: true, subtree: true });
  });
  await motion.keyboard.press("Tab");
  await motion.locator(".enc-room:not([data-walk]) .bookcase .bk").first().waitFor();
  const from = await pose(motion);
  await motion.locator(".enc-search input").fill("Vane");
  await motion.waitForFunction(() => document.querySelector(".enc-entry .enc-entry-title")?.textContent === "Vane", undefined, { timeout: 60000 });
  await motion.locator('.enc-show-shelf[data-show-shelf="shared-vane"]').click();
  await motion.locator('.enc-room[data-walk][data-shelf="shared"]').waitFor({ timeout: 60000 });
  await motion.waitForFunction(() => document.querySelector(".lib-walk-view")?.dataset.found === "shared-vane", undefined, { timeout: 150000 });
  const at = await pose(motion);
  assert.ok(Math.hypot(at[0] - from[0], at[1] - from[1]) > 4, `the visitor went to the book's bay (${from} to ${at})`);
  await motion.waitForFunction(() => window.__places.some((text) => /Between the Powers/u.test(text)), undefined, { timeout: 30000 });
  const places = await motion.evaluate(() => window.__places);
  assert.ok(places.some((text) => /^Between the Powers·\d+ volumes$/u.test(text)), `the section's name in the lower third (${places.join(" | ")})`);
  await drawn(motion);
  assert.equal(await aim(motion), "book", "the reticle is on the book");
  assert.equal((await walkData(motion)).hover, "shared-vane", "standing before the book, looking at it");
  await motion.screenshot({ path: `${directory}/45-hall-shown-on-shelf.png` });
});

await check("hall: a second press skips the book's coming down: it is open at once and the reader's book takes over", async () => {
  // Held early in its flight (a software renderer's frames are slower than the whole movement), then skipped.
  await motion.evaluate(() => { window.__hallHoldTake = 300; });
  await motion.keyboard.press("KeyE");
  await motion.waitForFunction(() => document.querySelector(".lib-walk-view")?.dataset.holding === "shared-vane", undefined, { timeout: 60000 });
  await drawn(motion);
  assert.equal(await motion.locator(".ob-stage").count(), 0, "the book is still coming down");
  await motion.keyboard.press("KeyE");
  await motion.evaluate(() => { delete window.__hallHoldTake; });
  await motion.locator(".ob-stage[data-phase='open']").waitFor({ timeout: 60000 });
  assert.equal((await walkData(motion)).skipped, "true", "the second press skipped to the open book");
  assert.equal(await motionRoom.getAttribute("data-shelf"), "shared", "the second E did not change the shelf");
  await motion.waitForTimeout(700);
  await motion.screenshot({ path: `${directory}/46-hall-take-skipped.png` });
  await motion.keyboard.press("Escape");
  await motion.locator(".enc-room[data-walk]").waitFor({ timeout: 60000 });
  await motion.waitForFunction(() => document.querySelector(".lib-walk-view")?.dataset.holding === "", undefined, { timeout: 60000 });
});
await check("hall: the stair climbs to the right gallery, whose walk is railed and runs the hall's length", async () => {
  await standAt(motion, { x: 2.68, z: -22.2, yaw: 0, pitch: 0.05, y: 0 });
  await drawn(motion);
  await holdKey(motion, "KeyW", () => Number(document.querySelector(".lib-walk-view")?.dataset.pose?.split(",")[1]) < -26.35);
  const top = await pose(motion);
  assert.ok(Math.abs(top[4] - 3.2) < 0.01 && top[1] < -26.3, `up the stair to the landing, level with the gallery (${top})`);
  // From the landing, back down the stair and the hall to the doors.
  await standAt(motion, { yaw: Math.PI + 0.25, pitch: -0.32 });
  await drawn(motion);
  await motion.screenshot({ path: `${directory}/36-hall-stair.png` });
  await standAt(motion, { yaw: -Math.PI / 2, pitch: 0 });
  await holdKey(motion, "KeyW", () => Number(document.querySelector(".lib-walk-view")?.dataset.pose?.split(",")[0]) > 3.45);
  await standAt(motion, { yaw: 0.0, pitch: 0 });
  await holdKey(motion, "KeyS", () => Number(document.querySelector(".lib-walk-view")?.dataset.pose?.split(",")[1]) > -23.5);
  const along = await pose(motion);
  assert.ok(along[0] > 3.4 && Math.abs(along[4] - 3.2) < 0.01, `along the gallery at its height (${along})`);
  // The balustrade holds: walking toward the aisle goes nowhere.
  await standAt(motion, { yaw: Math.PI / 2, pitch: -0.3 });
  await motion.keyboard.down("KeyW");
  await motion.waitForTimeout(3000);
  await motion.keyboard.up("KeyW");
  const railed = await pose(motion);
  assert.ok(railed[0] > 3.4 && Math.abs(railed[4] - 3.2) < 0.01, `the rail keeps the visitor on the gallery (${railed})`);
  await standAt(motion, { yaw: 0.35, pitch: -0.22 });
  await drawn(motion);
  await motion.screenshot({ path: `${directory}/37-hall-gallery.png` });
  // Back down to stand before the section again.
  await standAt(motion, { x: -2.3, z: -7.6, yaw: Math.PI / 2, pitch: -0.07, y: 0 });
});

await check("hall: E on the rolling ladder rolls it along its rail", async () => {
  await standAt(motion, { x: -1.5, z: -3.9, yaw: Math.PI / 2 - 0.05, pitch: 0.1, y: 0 });
  await motion.waitForFunction(() => document.querySelector(".lib-walk-view")?.dataset.pick === "ladder", undefined, { timeout: 60000 });
  await motion.locator(".lib-walk-tip.is-ladder").waitFor();
  const from = Number((await walkData(motion)).ladder);
  await motion.keyboard.press("KeyE");
  await motion.waitForFunction((start) => Math.abs(Number(document.querySelector(".lib-walk-view")?.dataset.ladder) - start) > 1, from, { timeout: 60000 });
  await motion.waitForTimeout(3500);
  await drawn(motion);
  const to = Number((await walkData(motion)).ladder);
  assert.ok(Math.abs(to - from) > 2, `the ladder rolled along its rail (${from} to ${to})`);
  // Turned to where it came to rest.
  await standAt(motion, { yaw: Math.atan2(2.0, -(to + 3.9)), pitch: 0.12 });
  await drawn(motion);
  await motion.screenshot({ path: `${directory}/39-hall-ladder.png` });
  await standAt(motion, { x: -2.3, z: -7.6, yaw: Math.PI / 2, pitch: -0.07, y: 0 });
  await drawn(motion);
});

await check("hall: List view shows the reader's own bookcase, and Walk the library returns to the hall", async () => {
  await motion.locator(".lib-walk-list").click();
  await motion.locator(".enc-room:not([data-walk]) .bookcase .bk").first().waitFor();
  await motion.locator(".lib-walk-back").click();
  await motion.locator(".enc-room[data-walk]").waitFor();
});

await check("entrance: leaving closes the doors on the hall, then the archive returns", async () => {
  // The bar comes back over the hall once the visitor is still.
  await motion.waitForFunction(() => document.querySelector(".enc-room")?.dataset.walkChrome !== "hidden", undefined, { timeout: 60000 });
  await motion.locator(".enc-close").click();
  assert.equal(await motionRoom.count(), 0, "the reader closes at once");
  await entrance.waitFor({ state: "attached", timeout: 60000 });
  await holdAt(motion, 300);
  const state = await entranceState(motion);
  assert.equal(state.mode, "exit");
  assert.equal(await entrance.evaluate((element) => getComputedStyle(element).pointerEvents), "none", "closing never holds the archive's controls");
  await drawn(motion);
  if (await renderer(motion) === "webgl") {
    const swing = Number((await entData(motion)).swing);
    assert.ok(swing > 0 && swing < 1, `the hall's doors are closing (${swing})`);
  } else {
    const angle = await motion.locator(".ent-door.is-left").evaluate((element) => Number(/rotateY\(([-\d.]+)deg\)/u.exec(element.style.transform)?.[1]));
    assert.ok(angle > 0 && angle < 104, `the doors are closing (${angle} degrees)`);
  }
  await motion.screenshot({ path: `${directory}/24-entrance-closing.png` });
  await release(motion);
  await entrance.waitFor({ state: "detached", timeout: 180000 });
  assert.equal(await motion.locator(".chronicles-screen").getAttribute("data-reading"), null);
  assert.ok(await motion.locator(".chronicles-encyclopedia-open").isVisible(), "the archive is back");
});

await check("entrance: later openings are short, play through by themselves, and a click goes straight in", async () => {
  await motion.locator(".chronicles-encyclopedia-open").click();
  await entrance.waitFor();
  assert.equal((await entranceState(motion)).style, "short");
  if (await renderer(motion) === "webgl") assert.equal(Number((await entData(motion)).timing.split(",")[2]), 150, "a later opening cuts on a flare of light, not a walk through the hall");
  await entrance.waitFor({ state: "detached", timeout: 120000 });
  await toList(motion);
  await motion.locator(".bookcase .bk").first().waitFor();
  assert.equal(await motionRoom.getAttribute("data-entering"), null);
  await closeReader(motion);
  // The doors close over the hall first: eleven or more drawn frames, seconds each under a software renderer.
  await entrance.waitFor({ state: "detached", timeout: 120000 });
  await motion.locator(".chronicles-encyclopedia-open").click();
  await entrance.waitFor();
  await goesStraightIn(motion, () => motion.mouse.click(800, 450));
  assert.equal(await motion.locator(".ob-stage").count(), 0, "the click that went in took no book down");
  await toList(motion);
  await motion.locator(".bookcase .bk").first().click();
  await motion.locator(".ob-stage[data-phase='open']").waitFor({ timeout: 15000 });
  await motion.keyboard.press("Escape");
  await motion.locator(".ob-stage").waitFor({ state: "detached", timeout: 15000 });
  await closeReader(motion);
});

await check("entrance: a narrow window keeps the doors and the hall in frame", async () => {
  await motion.setViewportSize({ width: 820, height: 640 });
  await entrance.waitFor({ state: "detached", timeout: 120000 });
  await motion.locator(".chronicles-encyclopedia-open").click();
  await entrance.waitFor();
  await holdAt(motion, 120);
  await drawn(motion);
  const lintel = await renderer(motion) === "webgl"
    ? (await entData(motion)).lintel?.split(",").map(Number).reduce((box, value, index) => ({ ...box, [["x", "y", "width", "height"][index]]: value }), {})
    : await motion.locator(".ent-lintel span").boundingBox();
  assert.ok(lintel && lintel.x >= 0 && lintel.x + lintel.width <= 820 && lintel.y >= 0, `the library's name is in view (${JSON.stringify(lintel)})`);
  await motion.screenshot({ path: `${directory}/25-entrance-narrow-doors.png` });
  // A later opening cuts on a flare of light to stand at the section: held once it has settled there.
  const [d, o, h, a] = (await entData(motion)).timing.split(",").map(Number);
  await holdAt(motion, Math.round(d + o + h + a * 0.8));
  await drawn(motion);
  await motion.screenshot({ path: `${directory}/26-entrance-narrow-hall.png` });
  await goesStraightIn(motion, () => motion.keyboard.press("Enter"));
  await toList(motion);
  const overflow = await motion.evaluate(() => document.querySelector(".enc-room").scrollWidth - document.querySelector(".enc-room").clientWidth);
  assert.ok(overflow <= 1, `no sideways overflow (${overflow}px)`);
  await closeReader(motion);
  await motion.setViewportSize({ width: 1600, height: 900 });
});

// ---------------------------------------------------------------- the entrance in a headset (gentle)
// The walked hall's page is done with: closed, so its next hall (built on idle) does not share the software GPU.
await motion.close();
const gentle = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: "no-preference" });
gentle.on("pageerror", (error) => errors.push(String(error)));
await gentle.addInitScript(() => {
  const preferences = { locale: "en", motion: true, quality: "medium", showHints: true, textScale: 100, panelDistance: 1.5, panelHeight: "middle", posture: "seated", contrast: "standard", violence: "standard", subtitles: true, subtitleSize: "medium", volume: 0, musicVolume: 0, sfxVolume: 0, music: false, soundEffects: false };
  const snapshot = { preferences, saved: true, input: "hands", playing: false, paused: false };
  window.__crownfallVrMenu = { snapshot: () => snapshot, subscribe: () => () => {}, apply() {}, retrySave() {}, reset() {}, navigate() {}, command() {} };
});
await check("projected: the entrance is gentle: the doors open and the lamps light, nothing comes toward the visitor", async () => {
  await gentle.goto(projectedUrl.href);
  await gentle.locator(".chronicles-encyclopedia-open").waitFor({ timeout: 300000 });
  await gentle.locator(".chronicles-encyclopedia-open").click();
  await gentle.locator(".ent").waitFor();
  await holdAt(gentle, 0);
  assert.equal((await entranceState(gentle)).style, "gentle");
  assert.equal(await renderer(gentle), "css", "the headset's projected reader keeps the CSS doors (no WebGL through its DOM-to-image path)");
  assert.ok(await gentle.locator(".ent-door").count() === 2, "two CSS doors");
  const camera = () => gentle.locator(".ent-camera").first().evaluate((element) => element.style.transform);
  const still = await camera();
  for (const ms of [250, 1100, 1700]) {
    await holdAt(gentle, ms);
    await drawn(gentle);
    assert.equal(await camera(), still, `the view does not travel (${ms} ms)`);
    if (ms === 1100) {
      assert.equal((await entranceState(gentle)).phase, "open");
      assert.ok(await gentle.locator(".ent-halo.is-lit").count() >= 2, "lamps light as the doors open");
      await gentle.screenshot({ path: `${directory}/27-projected-entrance.png` });
    }
  }
  assert.equal(await gentle.locator(".ent-skip").isVisible(), true);
  await release(gentle);
  await gentle.locator(".ent").waitFor({ state: "detached", timeout: 60000 });
  await gentle.locator(".enc-room--projected .bookcase .bk").first().waitFor();
  const small = await gentle.evaluate(() => [...document.querySelectorAll(".enc-room button")].filter((button) => {
    const box = button.getBoundingClientRect();
    const main = document.querySelector(".enc-main")?.getBoundingClientRect();
    const shown = box.width > 0 && box.height > 0 && (!main || !button.closest(".enc-main") || (box.bottom > main.top && box.top < main.bottom));
    return shown && !button.classList.contains("pg-link") && box.height < 30;
  }).map((button) => `${button.className}: ${Math.round(button.getBoundingClientRect().height)}px`));
  assert.deepEqual(small, [], "the reader the entrance gives way to has hand-sized controls");
  await gentle.screenshot({ path: `${directory}/28-projected-after-entrance.png` });
});

// ---------------------------------------------------------------- the hall refused WebGL
await check("fallback: with WebGL refused to the hall, the CSS doors and the reader's bookcase, as before", async () => {
  const plain = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: "no-preference" });
  plain.setDefaultTimeout(300000);
  plain.setDefaultNavigationTimeout(300000);
  plain.on("pageerror", (error) => errors.push(String(error)));
  await plain.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (this.dataset && "libraryHall" in this.dataset && /webgl/u.test(type)) return null;
      return original.call(this, type, ...rest);
    };
  });
  await plain.goto(target.href);
  await waitForBootReady(plain, { timeout: 300000 });
  await plain.getByRole("tab", { name: "Home", exact: true }).click();
  await plain.locator('.home-tile[aria-label="Chronicles"]').click();
  await plain.locator(".chronicles-encyclopedia-open").waitFor();
  await plain.waitForFunction(() => document.querySelector(".chronicles-screen")?.dataset.libraryHall === "failed", undefined, { timeout: 120000 });
  await plain.locator(".chronicles-encyclopedia-open").click();
  await plain.locator(".ent").waitFor();
  assert.equal(await renderer(plain), "css", "the entrance draws its CSS doors");
  assert.equal(await plain.locator(".ent-door").count(), 2);
  await plain.locator(".ent").waitFor({ state: "detached", timeout: 120000 });
  assert.equal(await walking(plain), false, "no hall to walk");
  await plain.locator(".bookcase .bk").first().waitFor();
  await plain.screenshot({ path: `${directory}/34-fallback-no-webgl.png` });
  await plain.close();
});

const relevant = errors.filter((text) => !/favicon|ERR_FILE_NOT_FOUND|net::ERR/u.test(text));
checks.push({ name: "no page errors", pass: relevant.length === 0, errors: relevant.slice(0, 10) });
await writeFile(`${directory}/verification.json`, JSON.stringify({ target: target.href, when: new Date().toISOString(), checks }, null, 1));
await browser.close();
const failed = checks.filter((item) => !item.pass);
console.log(`${checks.length - failed.length}/${checks.length} checks passed`);
if (relevant.length) console.log("page errors:", relevant.slice(0, 5));
process.exitCode = failed.length ? 1 : 0;
