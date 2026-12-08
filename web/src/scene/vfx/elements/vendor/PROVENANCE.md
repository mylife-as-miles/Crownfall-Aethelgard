# Where this copy comes from

- **What:** the Patch block *Elements* (https://patch.gg/patch/elements): Ultra Elements by Humpalumps (MIT, code and art,
  https://github.com/Humpalumps/ultra-elements), set up for games by Patch (MIT). It is code only: no textures, models or sounds.
- **Release:** 1.0.8 (`latest_release.version` in the block's API answer, `api/project.json`).
- **Git commit of the block's source:** `46c41423a0bc5afadb766b3ffa14b0e286cca64a` (2026-11-04). Inside it, Ultra Elements
  is upstream commit `698b720c81d8f1f282bae53633d72413b5c4408d` (`lib/ultra-elements/VENDOR.md`, with the five fixes Patch made).
- **Licences, kept with the copy:** `LICENSE` (Patch and Humpalumps, MIT), `CREDITS.txt`, `lib/ultra-elements/LICENSE`
  (Humpalumps, MIT), `lib/ultra-elements/THIRD_PARTY_NOTICES.md` (three.js, Ultra-Water, WebGL Water, Hash without Sine,
  Inigo Quilez; all MIT). Credit line: "Ultra Elements by Humpalumps (MIT)".
- **three.js:** the block pins 0.186.1; Crownfall's `web/` and `main game/` pin 0.186.0. Nothing here depends on the patch level.

## What is here

| Path | What |
|---|---|
| `elements.js` | Patch's library around Ultra Elements (MIT). Kept for reference and provenance: Crownfall does not import it, because it draws the whole frame. `../world.ts` builds the same world from the same parts inside the match's own frame, adapted from it. |
| `lib/ultra-elements/src/` | Ultra Elements' source: the 29 spell modules (`spells/`), the effect systems (`vfx/`), the sky, arena material and the rest it needs (`scene/`, `engine/`). |
| `lib/ultra-elements/*.md` | The author's README, SPELLBOOK, PLAN, CONTRIBUTING, VENDOR and THIRD_PARTY_NOTICES. |
| `index.js`, `index.d.ts` | Crownfall's: one import of the parts `world.ts` uses, and loose types for them (the library is plain JavaScript and is not type-checked; Crownfall's strict settings are unchanged for the rest of the code). |

## Left out

The demo page (`index.html`, `demo.js`), `thumbs/`, `cover.jpg`, `fonts/`, `examples/`, the build scripts (`build.mjs`,
`make-recipe.mjs`, `make-thumbs.mjs`, `vite.config.mjs`, `package.json`, `package-lock.json`), `recipe.json`,
`lib/patch-block.js` (the block page's message helper), and from Ultra Elements: `src/main.js` (upstream's own page),
`src/engine/capture.js` and `src/engine/urlState.js` (the demo's recorder and page-address state, used only by `main.js`).
`tuning.js` and `spells.json` are not copied: what Crownfall needs of them (which settings Size, Intensity, the shared
controls and the colours mean per spell; each spell's timing and shape) is ported to
`shared/play/elements-runtime.ts`, with tests.

## What Crownfall changed

Each change is marked `Crownfall:` in the file.

| File | Change | Why |
|---|---|---|
| `lib/ultra-elements/src/spells/index.js` | The 29 spell modules imported by name instead of Vite's `import.meta.glob`. | Loads the same in Crownfall's Vite build and in node. The same modules the glob found. |
| `lib/ultra-elements/src/engine/quality.js` | The tier is not read from the page address (`?q=`) or the pointer; `setTier(name)` sets it in place before the world is built. | Crownfall's match page has its own `?q=` and its own tiers (`shared/play/elements-runtime.ts` `libraryTier`). |
| `lib/ultra-elements/src/spells/cast.js` | A cast takes a `timeScale`, its own clock against the world's. | The block's Speed control, per cast, so two spells at once can each have their own. |
| `lib/ultra-elements/src/vfx/common.js` | The training ground's pool moved out beyond the wall (centre x 9.75 to 60). | Crownfall draws no pool, and where it was is the board's edge: the floor dipped there and spells reached for water that is not there. |
| `lib/ultra-elements/src/vfx/FxTarget.js` | The void's negative-shell term written with its smoothstep edges in order and never equal. | With the shell off its edges were both 0, which GLSL leaves undefined; the software renderer (SwiftShader) then washed the whole FX composite lavender and turned bright effects dark. Same picture on a GPU. |
| `lib/ultra-elements/src/spells/void/portal.js` | Portal's far ring opens beside and a little behind the victim as the camera sees it. | Placed past the victim along the cast, it could stand between the camera and the piece and hide it. |
| `lib/ultra-elements/src/spells/water.js` | The droplets the charge lifts rise from the stone a step in front of the caster. | They rose from a fixed point in the training ground's pool, which on the board is off its edge. |
| `lib/ultra-elements/src/spells/water/tsunami.js` | The swell feeds from the stone where it rises. | It fed from the nearest pool water: with the pool moved away, from far off the board. |
| `lib/ultra-elements/src/vfx/common.js` | The training ground's eight pillars moved a kilometre out (ring 14 m to 1000 m), and its rim wall taken out of the floor's distance field (GLSL and JS): the floor only. `ARENA.boardHalf` (8.2 m) added. | Nothing of the training ground acts in the match: 7 and 9 board units out, unseen, Thunderstorm struck the pillars, Ball Lightning arced to them, Cyclone stopped at them, particles and projectiles met the wall. `ARENA.radius` stays as the limit spells place themselves within. |
| `lib/ultra-elements/src/spells/lightning/thunderstorm.glsl.js` | The storm's wet film stops at the board's edge, and its reflection shows no rim wall. | The film was a disk 9 board units across, lying at the board's height beyond its edge; the wall it mirrored is not there. |
| `lib/ultra-elements/src/vfx/common.js` (`FX_OUT_GLSL`) | Every soft translucent thing (smoke, dust, spray, glow media) fades out within about a metre of the camera (0.3 to 1.4 m). | The match's spell shot moves in close on the piece as the blow lands, often into the spell's own cloud, which then filled the frame with one flat wash. The library's own sparks already fade so (its glow shader). |
| `lib/ultra-elements/src/vfx/ParticleFluid.glsl.js`, `ParticleFluid.js` | The FLIP fluid's whitewater takes its domain's colours: spray and bubbles the water's tint (pale), foam its foam tint. | They were lit pure white whatever the tint. |
| `lib/ultra-elements/src/spells/water.js` | `tintWaterKinds`: the water particles (drops, splashes, spray, mist) take the casting spell's tint, paler for the finer ones. | They had fixed near-white colours, so every spray read white. Used by Tidal Lance, Geyser and Tsunami. |
| `lib/ultra-elements/src/spells/water/tsunami.js`, `tsunami.glsl.js` | Tsunami tints the water particles it borrows, and its crash spray and mane puffs carry its tint (pale) over the foam colour. | The crash's spray was the foam colour alone, lit by the sun: a white mass. |
