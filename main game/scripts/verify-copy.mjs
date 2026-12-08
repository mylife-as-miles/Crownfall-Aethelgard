import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { waitForBootReady } from "./boot-helpers.mjs";
import { chapterGrid, chaptersRegion, chapterName } from "./chapters-helpers.mjs";

const origin = process.env.CROWNFALL_TEST_URL || "http://localhost:5173";
const domOnly = process.env.CROWNFALL_DOM_ONLY === "1";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const results = [];
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  await mkdir("artifacts/copy", { recursive: true });
  const inspect = async (state, viewport) => {
    const result = await page.locator("dialog").evaluate((dialog) => {
      const box = dialog.getBoundingClientRect();
      const offenders = [...dialog.querySelectorAll("h1, p, label, button, .empty-state")]
        .filter((element) => {
          const rect = element.getBoundingClientRect();
          return rect.width > 0 && (element.scrollWidth > element.clientWidth + 1 || rect.left < box.left || rect.right > box.right);
        })
        .map((element) => element.textContent.trim());
      return {
        text: dialog.innerText,
        horizontalOverflow: dialog.scrollWidth > dialog.clientWidth + 1,
        verticalScrollAvailable: dialog.scrollHeight > dialog.clientHeight + 1,
        offenders,
      };
    });
    assert.equal(result.horizontalOverflow, false, `${state}: dialog overflow`);
    assert.deepEqual(result.offenders, [], `${state}: clipped text`);
    assert.doesNotMatch(result.text, /EXAMPLE|Fallen Crown|journey|other worlds/i);
    if (["online", "chapter-01"].includes(state)) {
      if (state === "chapter-01") assert.match(result.text, /coming soon/i);
      else assert.match(result.text, /no matchmaking service is connected/i);
      assert.equal(await page.locator("dialog input, dialog form, dialog .save-slot").count(), 0);
      assert.equal(await page.locator("dialog button").count(), state === "chapter-01" ? 1 : 2);
    }
    results.push({ viewport, state, ...result });
    if (!domOnly && ((viewport.width === 1280 && state === "online") || (viewport.width === 844 && state === "settings"))) {
      await page.locator("dialog").screenshot({ path: `artifacts/copy/${state}-${viewport.width}.png` });
    }
  };
  for (const viewport of [{ width: 1280, height: 720 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    // Isolate DOM copy checks from the 3D renderer. Actual-model captures are in verify-layout.
    await page.goto(`${origin}/?model=none`);
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem("crownfall.story.progress.v1", JSON.stringify({ version: 1, prologue: { state: "completed", completedAt: "2026-11-11T12:00:00.000Z" } }));
    });
    await page.reload();
    await waitForBootReady(page);
    await page.evaluate(() => document.fonts.ready);
    const online = page.getByRole("button", { name: "Online Duel", exact: true });
    if ((await online.innerText()).includes("Unavailable in this build.")) {
      await online.click();
      await page.waitForFunction(() => document.querySelector("dialog").open);
      await inspect("online", viewport);
      await page.keyboard.press("Escape");
    }
    await page.getByRole("button", { name: "Chapters", exact: true }).click();
    await chapterGrid(page).waitFor();
    await chapterGrid(page).getByRole("button", { name: chapterName(1), exact: true }).click();
    await page.getByRole("heading", { name: chapterName(1), exact: true }).waitFor();
    await inspect("chapter-01", viewport);
    await page.keyboard.press("Escape");
    await chaptersRegion(page).getByRole("button", { name: "Back", exact: true }).click();
  }
  await writeFile("artifacts/copy-fit-verification.json", JSON.stringify({ passed: true, domOnly, scope: "Online Duel and Chapter One previews at desktop and landscape. My Legacy is a destination screen verified by verify-legacy.mjs. Settings, Match Replays and Chapters have dedicated screen verification. DOM-only model=none probe; actual GLB menu renders verified separately.", results }, null, 2) + "\n");
  console.log(`PASS ${results.length} modal copy states: no horizontal overflow or clipped text; truthful preview copy; desktop and landscape.`);
} finally {
  await browser.close();
}
