// node capture.mjs <stage-url> <frames-dir> [first] [last]
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
const require = createRequire(process.env.PLAYWRIGHT_FROM ?? new URL("../../../package.json", import.meta.url).pathname);
const { chromium } = require("playwright");
const [url, out, a = "0", b = "9999"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("console", (m) => { if (m.type() === "error") console.log("[page]", m.text().slice(0, 300)); });
page.on("pageerror", (e) => console.log("[pageerror]", String(e).slice(0, 300)));
await page.goto(url, { timeout: 120000 });
await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 300000 });
const n = await page.evaluate(() => fetch("data.json").then(r => r.json()).then(d => d.length));
let k = 0;
for (let i = Number(a); i < Math.min(n, Number(b) + 1); i++) {
  const frames = await page.evaluate((i) => window.setup(i), i);
  const step = Number(process.env.FRAME_STEP ?? 2);   // 2: every other 30 Hz frame, encoded at 15 fps
  for (let f = 0; f < frames; f += step) {
    await page.evaluate((f) => window.frame(f), f);
    const buf = await page.screenshot({ type: "jpeg", quality: 88 });
    writeFileSync(`${out}/${String(i).padStart(3, "0")}_${String(f).padStart(3, "0")}.jpg`, buf);
    k++;
  }
  console.log("segment", i, frames);
}
await browser.close();
console.log("frames", k);
