# Ealdholt woodland ground: sources, decisions and proof (6-7 November 2026, round 2)

*Claude environment workflow, module "ground", revised after a second pair of independent critiques (art and
engineering). The private Elderbloom village is not in this container, so nothing here is in-situ evidence and no visual
score is claimed. The review renders run the real valley pipeline on a synthetic village (see "Evidence") under the
lighting of `origin/codex/play-baked-arenas` `bff6ab9`; SwiftShader frames say nothing about frame time. Nothing is wired
into either village caller: the wiring is in `docs/legacy/claude-integration/environment/` (`ground-README.md`).*

## Decision

| Layer | Poly Haven asset (CC0) | Author | Tile | Maps shipped (Desktop / Quest) | Folder | Modified at intake |
| --- | --- | --- | --- | --- | --- | --- |
| Meadow sward | `forrest_ground_01` "Forest Ground 01" | Rob Tuytel | 2 m | albedo + normal (1024 / 512 + 256) | `ground-meadow-v2` | Albedo graded to the village atlas olive (below) |
| Woodland floor | `forest_leaves_03` "Forest Leaves 03" | Dimitrios Savva, Rob Tuytel | 2.3 m | albedo (1024 / 512) | `ground-woodland-floor-v2` | Litter cooled 28% toward olive-grey |
| Exposed bank soil | `brown_mud_rocks_01` "Brown Mud Rocks 01" | Rob Tuytel | 1.3 m | albedo + normal + ORM (1024 / 512 + 256 + 256) | `ground-bank-v2` | ORM roughness remapped matte |
| Worn path earth | `rock_path` "Rock Path" | Amal Kumar | 2 m | held back (not committed) | `ground-path-v2` | None |
| Rock (unchanged) | `rock_surface` (already committed) | Amal Kumar | 2 m | existing albedo + normal | existing `textures/rock-*` | None |

`textures/` is `main game/public/assets/legacy/environment/aethelgard/textures/`. Each folder holds lossless WebP maps,
`manifest.json` (version 2), `provenance.json`, `SOURCES.md` and `CC0-1.0.txt`, following `grass-leafy-v1`. Only maps
the valley shader samples are prepared: the meadow's roughness is nearly constant (0.936 ± 0.032) and its AO is
what made it dull (mean 0.477), the litter's roughness is replaced by a constant, and rock_surface's ORM
(AO 0.855 ± 0.053, roughness 0.841 ± 0.030) becomes constants in the shader. Quest data maps are 256 px, as for the
existing earth/rock set. The Quest copies are the generated mirror made by `scripts/sync-legacy-environment-assets.mjs`.
The round-0 folders (`ground-*-v1`) are removed; nothing ever loaded them.

**Worn path earth is selected but held back.** The valley has no paths, and the village paths keep `stony_dirt_path`
in `ground-albedo-detail`: changing the village's own ground without an in-situ view would risk its paths, courtyard
and well. `node scripts/prepare-ealdholt-woodland-ground.mjs prepare … path --include-held-back` reproduces the folder
when an in-situ need is shown (it was prepared for the swatches in this review).

Measured on the committed Desktop albedos (classes under Method):

| Layer | Mean sRGB | Hue | Linear Y | Green | Olive | Warm | (G-R)/Y | Luminance macro (8x8) | Chroma macro (8x8 / 16x16) | Target Y |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Meadow v2 | 119,145,85 | 86° | 0.248 | 68% | 0% | 31% | +0.389 | 0.026 | 0.176 / 0.224 | 0.070 |
| Woodland floor v2 | 72,62,43 | 39° | 0.050 | 0% | 4% | 95% | -0.356 | 0.097 | 0.029 / 0.055 | 0.055 |
| Bank soil v2 | 90,79,63 | 36° | 0.082 | 1% | 2% | 93% | -0.292 | 0.115 | 0.051 / 0.067 | 0.060 |
| *source forrest_ground_01* | *147,137,97* | *48°* | *0.248* | *11%* | *22%* | *67%* | *-0.176* | *0.026* | *0.063 / 0.084* | |
| *leafy_grass (HEAD)* | *153,133,92* | *40°* | *0.244* | *5%* | *16%* | *79%* | *-0.344* | *0.041* | | |

## Round 2: what the critique found, and what changed

Matched numbers are display pixels of the synthetic village, masked by each variant's own blend weights (HEAD = borrowed
leafy_grass/stony_dirt_path; r1 = round 1; r2 = this revision). Sheets and metrics are listed under "Evidence".

| Critique | Round-2 change | Result (r1 -> r2 unless stated) |
| --- | --- | --- |
| Quest southern continuation shows straight-edged rock blocks (neutral palette scored as rock) | Rock from slope and height above water only (`EALDHOLT_VALLEY_ROCK`); the palette only sets reflectance. The leafy/stony fallback keeps the old rule | Rock on flat land in the Quest south plan: HEAD 15,855 px (hidden in tan), r1 15,855 px, **r2 0 px** |
| Steep faces show vertical green/brown barcode streaks from the top-down projection | Steepness from the larger of vertex slope and per-pixel face slope (interpolated vertex normals soften sharp steps); steep faces are bank soil at any height (rock where the rock rule applies), sampled biplanar side-on; top-down normal and ORM detail fade on them | Meadow weight on steep land at the steepest support-rectangle step (Desktop High): r1 59,518 px (green streaks, hue 87), **r2 377 px**; the face is soil, hue 36 (`steepFace` row) |
| Outer bends render as flat brown terraces bounded by rectangle creases; inner bends lawn to the water | The exposed band runs from the actual channel's waterline (`EALDHOLT_VALLEY_BANK_BAND`): 0.6 m on inner bends (with muddy breaks where the broad field is high) to 3.6 m on cut banks, widened by up to 1.6 m on steep bank slopes; the broad field scales the width before the edge ramp (intermittent scarps, 0.54-4.1 m on a full cut bank); the fine field keeps the scarp at 70-92% soil; a thin fringe marks the wettest waterline | No terraces: the support rectangles render meadow or floor; the band is darker brown at cut banks (hue 49-54, bank/meadow Y 0.59-0.67 in `cutBankAcross`/`cutBankPlan`). CPU twin on the real coastal valley (both profiles): no run of share >= 0.9 longer than 8 m at 0.5-2.5 m inland |
| Cut-bank split: exposure jumps within ~5.7 m; share x (1 - share) break-up inert at 1; inlet flare scored as a cut bank | Exposure smoothed along the channel (sigma 6.5 m, at least 1.5 sections), zeroed where the channel widens fast or is wider than 1.25-1.6x its median (the inlet), and faded over 12 m beyond the channel ends; the field offsets inputs, never the share | Test: every 10-90% exposure ramp along the river takes >= 10 m; inlet exposure < 0.05; zero beyond the ends (`woodland-ground.test.ts`, "channel twin") |
| Woodland floor khaki at eye level, olive-brown pads without shadows; moss term invisible | Herb/moss cover from a 2-6 m non-periodic patch field (30-92%, about 55% inside stands), a green herb fringe as cover falls, litter in deep cover (stand depth stored in the canopy texel); without shadow maps the ground under crowns takes 0.67x light at full cover | Eye-level interior, Desktop High: r1 hue 60, green 38%, warm 35% -> **r2 hue 93, green 88%, warm 2%** (floor/meadow Y 0.54 with tree shadows). Unshadowed copse, Desktop Low: r1 hue 69 -> r2 86 (floor/meadow 0.80); Quest: r1 hue 60, warm 40%, floor/meadow 0.93 -> r2 hue 72, olive 53%, warm 3%, floor/meadow 0.58 |
| Floor scope: village stands on lawn; bake palette forest floor is autumn tan (hue 38) | Bake palette forest floor = the valley's litter-and-herb composite (`EALDHOLT_WOODLAND_FLOOR_BAKE_HERB_SHARE` 0.3): hue 58, Y 0.055 | The woodland floor still covers the valley copses only (below) |
| Meadow is one green carpet (hue sd 0.45-0.62 deg) | Hue/value shifts around the atlas-anchored mean (`EALDHOLT_MEADOW_VARIATION`): lusher, darker green within 6-25 m of the waterline and in hollows (+6.5 deg, +18% saturation, 0.9x value); drier straw-olive on sun-facing slopes and broad dry patches (-7 deg, -18%, 1.08x); sedge-olive at wet margins (-4 deg, -22%) | Meadow 8 m blocks, Desktop High plan: HEAD hue sd 0.11 deg, r1 0.51 deg, **r2 4.79 deg** (range 76.6-92.9, saturation sd 8.5%, luminance CV 10%); 16 m blocks 3.78 deg; Quest plan 8 m blocks 5.6 deg (79.7-95.7) |
| Patches stale on Codex `bff6ab9`; Quest edits shared one-liners; calibration under the old sun | Both patches rebased (base commit and blobs in `ground-README.md`); Quest gets one `groundLayers` field and never touches the model-owner generic, staged return or assignment lines; loaders committed directly; every view re-rendered under `EALDHOLT_VILLAGE_DAYLIGHT` (Quest with the shadow-free sun) | Both patches pass `git apply --check` on this branch and on `bff6ab9`; the integrated copy builds and passes its suites (`ground-README.md`) |
| Fields are 1-2 m speckle; no anti-tiling on bank and floor | The photographic "fields" (32 px mips of a stone photo) were speckle, not fields. Two-octave hash value noise (`ealdholtValleyFields`, identical math in GLSL and the CPU twin) gives a broad 10-40 m field and a fine 2-6 m field; bank and floor photos blend a rotated, offset second sample like the meadow | Broad field autocovariance falls to half by about 12 m and to ~4% at 32 m (`field-noise-stats.txt`) |
| Doc accuracy | This document: support-rectangle creases remain (geometry), the band is subtle at distance, floors measured at eye level and without shadows, Quest plan and steep views added | See "Where the critique is not fully met" |
| Kit grades: flowers dulled; understory unproven | `flower` class: stems and leaves graded as foliage, petals kept by a hue/value mask (`ealdholtFlowerPetalWeight`, `ealdholtFlowerPixelGrade`); placement study on the review terrain | flower_empodium petal mean linear 0.348, 0.301, 0.080 kept; foliage part (Y 0.082) inside the foliage range. `kit-placement-study.png` |
| Worn-earth paths unproven; lanes end hard at the valley edge | Not changed: see below | Open |
| Canopy fill 103/91 ms cold, 215/289 ms at 4x throttle; one synchronous block | Only the active tier at load (others when first selected), closing at half resolution, hot loops without closures or `Math.hypot`, crown guard 512, callers yield a task before and after the fill | Cold in-browser fill, real adapter chain, fresh page each, medians of 3: Desktop **81 ms (1x), 126 ms (4x)**, Quest **22 ms (1x), 62 ms (4x)** (r1 on the same loaded machine: 502 / 297 ms and 42 / 116 ms). Paired cold Node runs: Desktop r1 ~262 ms vs r2 ~60 ms; Quest ~91 vs ~30 ms. The machine's load average was about 20 on 4 cores, so absolute numbers are loose |
| Meadow-failed fallback paints a stone lattice and restores the rectangles | Meadow and bank are one unit (`loadEaldholtValleyGroundSet`): if either fails, all woodland layers are released and `grass-leafy-v1` loads | Meadow manifest 404: the render is **pixel-identical to HEAD** (max channel difference 0 over 6.2 million values); loader tests cover the combination |
| Canopy frame spends texels inside the village | Crowns centred in the unshrunk source envelope never frame the texture; the texel budget (256² Desktop, 128² Quest) is shaped to the frame | Real adapter on the review village: Desktop 512x128 texels over 237x117 m = **0.46 x 0.91 m**; Quest 256x64 over 196x60 m = **0.77 x 0.93 m** (r1: 0.98-1.10 m and 1.75 m) |
| Silent canopy fallback | `fillEaldholtValleyCanopy` returns `{ status, reason }`, warns once; reasons reach the Desktop dataset and Quest diagnostics | Adapter tests |
| Registry and docs stale once the switch lands | `asset-candidates.ts` (+ test) and `ASSET_SOURCES_2026-11.md` hunks are in patch 2, so they land with the switch | Registry test passes on the integrated copy |
| Duplicated palette constants | Tests tie `EALDHOLT_VALLEY_PALETTE_REFERENCE` to the real valley builder and the prep script's `VILLAGE_ATLAS_OLIVE`/`VALLEY_GRASS_PALETTE` to their sources | `npm run test:legacy`, `npm run test:environment` |
| Prep tests outside CI; two serial load batches | `npm run test:environment`; the ground set starts before the albedo maps are awaited and both settle together | Loader test: all six woodland maps in one parallel batch |

### Where the critique is not fully met

* **Banks are painted, not shaped.** The band reads as a darker brown strip at the waterline that widens on cut banks; at
  overview distance a 1-4 m band is thin. Real scarps need the bank landform to cut steeper faces; the shader already
  textures steep faces as soil side-on.
* **Support-rectangle creases remain.** The unraised rectangles still produce paired dark and bright shading lines along
  their steps (geometry). Request to the landform owner: ramp the rectangle edges to about 35 degrees or less.
* **The woodland floor covers the valley copses only.** In-village stands (66% of generated Desktop trees and 80% of
  Quest trees stand inside the source envelope in critic runs) still stand on the baked lawn, and source-model crowns are
  not fed to any canopy. The bake palette now has the matching floor colour; feeding stands into the bake
  (`ealdholtCanopyLaasFields`) or a canopy term in `ground-look` needs the private model. The valley floor is kept soft:
  green-dominant herb cover with litter patches, 0.54-0.80x the meadow's luminance depending on shadows.
* **The Desktop floor now reads green-dominant at eye level** (88% green-classed pixels: moss and herb over cooled litter
  in shade). Herb share, fringe and deep-litter constants are art direction pending in-situ review.
* **Worn-earth paths and lane continuation are not delivered.** `rock_path` stays held back. The valley cannot see where
  village lanes reach the source envelope without the private model, so there is no lane mask; a lane that reaches the
  envelope would now end against green meadow. Check in situ; the planned fix is a lane-entry mask from the village's
  own trodden ground, fading 10-20 m into the valley with `rock_path`.
* **Kit placement is a study.** The kit uses Poly Haven's 1k glTF exports with JPG textures (no alpha), so foliage reads
  thin; integration and Quest cards belong to the understory module.

## Meadow grade (round 1, calibrated against displayed pixels)

`gradeLivingSward` (deterministic; every parameter in `ground-meadow-v2/provenance.json`):

1. **Hard mask.** Pixels with hue >= 38° (3° anti-alias edge), saturation >= 0.15 and value >= 0.07 are grass
   blades or straw (67.5% weight); red-brown litter, soil, grey twigs and dark crevices (29.6%) are bit-identical.
   `swatches/meadow-mask-thresholds-30-34-38-42.png` compares thresholds; 38° keeps leaves and twigs brown.
2. **Direction.** One linear-chromaticity offset from the vegetation centre (0.431, 0.415, 0.154) toward the photo's
   own strongest living greens (hue 75-150°, saturation >= 0.3: chromaticity 0.351, 0.511, 0.138). Per-pixel linear
   luminance is restored, so the mean stays 0.248 and straw stays lighter and yellower than blades. 6,817 pixels
   (0.65%) needed one chromaticity channel clamped at zero; their luminance is still restored.
3. **Amount.** Bisection to a tile mean (G-R)/Y of +0.389 (strength 2.535), the village ground atlas olive's own index.

Round-1 calibration (earlier sun at -65,109,50), real valley geometry, Desktop High; round 2 keeps the grade:

| Albedo target (G-R)/Y | Display hue (plan / normal / overview) | Green share | Display Y |
| --- | --- | --- | --- |
| r0 (+0.233, ramp grade, 22% mud) | 68.7° / 68.6° / 67.1° | 44% / 52% / 36% | 0.069 / 0.074 / 0.080 |
| +0.389 (chosen) | 85.0° / 85.1° / 85.2° | 93% / 80% / 93% | 0.080 / 0.086 / 0.089 |
| +0.45 (probe) | 88.5° / 88.8° / 88.6° | 96% / 83% / 95% | 0.087 / 0.093 / 0.096 |
| village atlas strip (reference) | 84.8° / – / 84.5° | 97% / – / 96% | 0.077 / – / 0.081 |

The lowest allowed target already exceeds the critique's display floor (hue >= 75°, green >= 60%) and matches the
atlas strip's hue, so it is the choice; the meadow target luminance 0.070 matches the atlas olive (Y 0.0694).
Candidates: `swatches/meadow-grade-candidates.png` (1:1 crops and 4x4 tilings of leafy_grass, the source, the round-0
grade and three v2 targets). The 4x4 tiling shows the trade-off of protecting litter: brown clusters repeat inside the
2 m tile. The valley therefore blends a second meadow sample (rotated 37°, offset, 3.7 m tile) wherever a broad,
non-periodic photographic field is high, so no single lattice survives across 30-60 m.

## Blend contract (round 2)

`shared/legacy/aethelgard/environment/woodland-ground.ts` holds the contract, its CPU twins and the GLSL generator
`patchEaldholtWoodlandValleySurface` (tested in `woodland-ground.test.ts`; patch 1 makes `river-surface.ts` dispatch to it).

* **Classes.** Rock = smoothstep(0.10, 0.38, vertex slope) x smoothstep(0.25, 3 m, height above water) x (1 - 0.5 wetness).
  Steep = smoothstep(0.35, 0.60, max(vertex slope, face slope)). Bank = (1 - rock) x max(band, steep); meadow is the
  rest; the selected tier's canopy cover (break-up by the broad field on partial cover only) turns meadow into floor.
  Weights sum to 1 (`ealdholtValleyGroundWeights`).
* **Band.** `ealdholtValleyBankBandShare`: width = (0.6 + 3.0 e) x (0.15 + 1.0 f) + 1.6 x smoothstep(0.18, 0.45, slope)
  x (0.4 + 0.6 e) + 1.1 x smoothstep(0.72, 0.94, f) x (1 - e) metres, with e the bank's exposure and f the broad field;
  share = (1 - smoothstep(0.5 w, w, distance)) x reach x (0.70 + 0.22 fine), at least 0.7 x smoothstep(0.6, 0.92, wetness).
* **Bank sections.** `createEaldholtBankExposureSections(channelSamples, 64)`: both bank lines of the actual channel
  (inlet widening included), smoothed over 9 m, outward curvature against the channel's 90th percentile, zeroed by the
  flare masks and smoothed along the channel; `sampleEaldholtBankSection` returns waterline distance, exposure and reach
  exactly as the shader.
* **Fields.** `ealdholtValleyFields(x, z)`: broad = 0.62 n(rotated/23 m) + 0.38 n(/9.7 m), fine = 0.6 n(/4.6 m) +
  0.4 n(/2.3 m), each through smoothstep(0.3, 0.7); n is value noise with a fract-only hash. The photos keep their
  luminance macro (x 0.65-1.35, mixed at 0.45).
* **Reflectance.** Every layer displays target x (palette Y / class reference)^0.45 (`ealdholtValleyLayerAlbedo`; meadow
  0.070, bank 0.060, floor 0.055, path 0.089 on the reference palettes).
* **Floor.** `ealdholtWoodlandHerbShare`: max(0.30 + 0.62 x smoothstep(0.2, 0.8, patch), 0.85 x (1 - smoothstep(0.40, 0.95,
  cover))) x (1 - 0.7 depth); herb = meadow photo x (0.62, 0.92, 0.50) at 1.1x the floor target. Canopy texels store
  0.8 cover plus 0.2 depth once cover is full (`ealdholtCanopyDecode`).
* **Shade.** Without shadow maps the ground's diffuse light and direct specular x (1 - 0.33 cover) (`ealdholtCanopyShade`);
  the valley sets the strength from `setCanopyQuality(tier, { shadowMaps })`.
* **Meadow variation.** `ealdholtMeadowVariation` (CPU twin of the shader's gain): lush = 0.9 max(near water, hollow,
  low broad field); dry = 0.85 max(sun-facing slope, high broad field) x (1 - lush); sedge = 0.8 x smoothstep(0.18, 0.5,
  wetness); luminance-neutral linear gains times value. The sun direction is `EALDHOLT_VILLAGE_DAYLIGHT.sunOffset`; a
  test compares it with Codex's `daylight.ts` once that module is on this branch.
* **Cost.** No new samplers (8 custom including `map`, plus envMap and dfgLUT, plus one shadow map: 12 Desktop, 11 Quest,
  measured with `gl.getActiveUniform`). Photo fetches: 7 always (bank macro x2, meadow x2, meadow normal, plus the canopy
  where the floor exists), with bank (2, +2 on steep faces), rock (1, +2 on steep faces) and floor (2) fetches inside
  branches with explicit LODs, so open meadow skips them. Uniform vectors: about 135 on Desktop (64 for the sections).

## Canopy field (round 2)

`createEaldholtCanopyCoverField(bounds, crowns, size, tiers, options)`: R/G/B = low/medium/high prefixes of the crown
list (river woodland `crownfallFoliageDensity.counts`). Each crown fills its drip line up to a stand-density cap (lone
0.4, pair about 0.56, copse about 0.84, stand 1); a circular closing at half resolution joins stands; stand depth is
recorded once cover is full. `compute` selects the tiers to fill (the valley fills the active one at load and the others
when first selected; equal crown counts copy). Frames ignore crowns centred in the source envelope; the layout keeps the
texel budget and follows the frame's aspect. Guards: at most 512 crowns, 100 m per crown.

## Kit grades and placement study

`EALDHOLT_WOODLAND_KIT_GRADES` (rock Y 0.09-0.11, saturation <= 0.25; wood 0.04-0.06, <= 0.35; foliage 0.06-0.085,
<= 0.45; flower: foliage limits for stems and leaves only). Measured means (alpha-weighted, unused black texels
excluded): boulder_01 Y 0.126 -> 0.110; rock_07 0.133 -> 0.110; namaqualand_boulders_01 0.189 -> 0.110; root_cluster_01
0.076 -> 0.060; dead_tree_trunk 0.035 -> 0.040; shrub_03 0.160 -> 0.085; grass_medium_02 0.268 -> 0.085; flower_empodium
stems and leaves 0.082 (unchanged but for saturation), petals (36% of used texels) kept. The study places shrubs 1-3 m
outside copse edges, root plates on banks with exposure > 0.55, flower drifts 5-9 m from inner-bend water and partly
buried rock groups (35% sunk) on bank tops (`kit-placement-study.png`).

## Offline bake palette

`EALDHOLT_WOODLAND_GROUND_BAKE_PALETTE` (drop-in for `LAAS_DRY_REVIEW_PALETTE`): soil (path) [0.1076, 0.0862, 0.0623],
grass [0.0525, 0.0797, 0.0256], forest floor = the valley's litter-and-herb composite at herb share 0.3 (hue 58 at
Y 0.055; round 1 was pure litter at hue 38), rock [0.1279, 0.0950, 0.0670]. Re-baking the village needs the private model.

## Integration, cost and validation

* **Patches** (`docs/legacy/claude-integration/environment/`): `ground-01-valley-blend.patch` (shader dispatch, both
  adapters, pond-probe art version) and `ground-02-village-callers.patch` (both callers, asset registry). Bases, checks and
  validation numbers: `ground-README.md`.
* **Download and GPU** (manifest estimates, full RGBA8 mip chains; not measured GPU memory): unchanged maps since round 1.
  Desktop +6.4 MB download and +17.0 MB GPU over HEAD's leafy_grass with the floor (canopy texture 256 KiB); Quest
  +0.34 MB and +1.11 MB (canopy 64 KiB). In the fallback the cost equals HEAD. 0 draw calls and 0 triangles added.

## Method

* **Sources.** `verdant_trail` and `namaqualand` (Poly Haven `collections` API and the `collection: …` category),
  the private-kit ids first (`grass_medium_02`, `shrub_03`, `dirt_floor`, `namaqualand_boulders_01`,
  `flower_empodium`), the committed `leafy_grass`, `stony_dirt_path` and `rock_surface`, and the closest library
  materials: 37 ground, grass, forest-floor, path, bank and rock textures, each checked against the files API size and
  MD5. No Poly Haven ground scan is green-dominant. The Namaqualand ground textures are all arid (100% warm); none is
  adopted, and the biome is not transplanted.
* **Licence.** The Poly Haven licence page states "Our assets are all licensed as CC0"; each selected asset page
  declares `"license":"https://creativecommons.org/publicdomain/zero/1.0/"` and "CC0 1.0 Universal". Page and legal-code
  hashes are in each `provenance.json`.
* **Colour statistics** (`measureGroundAlbedo`, recorded in each manifest): linear Rec. 709 Y; HSV classes (neutral when
  saturation < 0.12 or value < 0.04; green [70°,170°), olive [55°,70°), warm [345°,55°)); (G-R)/Y of the linear mean;
  macro variation as the luminance coefficient of variation of 8x8 block means, plus the standard deviation of block
  (G-R)/Y at 8x8 and 16x16.
* **Rendering.** three.js r185 in headless Chromium (SwiftShader). Desktop lighting follows `village-view.ts` at
  `origin/codex/play-baked-arenas` `bff6ab9`: procedural daylight panorama through PMREM, hemisphere fill 0.18,
  `EALDHOLT_VILLAGE_DAYLIGHT` (#fff0da sun at 2.6 from +65,109,50, shadow maps on High and Medium), ACES, fog 150-420 m,
  and the real `applyEaldholtNeutralFill`. The Quest profile approximates the Native scene: the menu scene's IBL gradient,
  hemisphere fill 0.45, warm key 1.7 and teal rim 1.5, ACES exposure 0.72, plus the shadow-free village sun Codex added in
  `a981434`; the model frame is the world frame (the miniature's tilt and the menu point light are left out). Display
  regions come from class passes written by each variant's own shader (blend weights, canopy cover, wetness, face slope).
  Round-1 numbers used the earlier sun at (-65,109,50) and the Desktop sun on the Quest profile; every number below is
  re-measured under this lighting.

<details><summary>Candidate measurements (official 1k diffuse)</summary>

| Asset | Collection | Tile m | Mean sRGB | Hue | Mean linear Y | Green | Olive | Warm | Neutral | (G-R)/Y | Macro |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `leafy_grass` | library | 2.00 | 153,133,92 | 40 | 0.244 | 5% | 16% | 79% | 0% | -0.344 | 0.041 |
| `forrest_ground_01` | library | 2.00 | 147,137,97 | 48 | 0.248 | 11% | 22% | 67% | 0% | -0.175 | 0.025 |
| `sparse_grass` | library | 2.00 | 81,63,23 | 41 | 0.053 | 0% | 14% | 86% | 0% | -0.612 | 0.058 |
| `grass_path_2` | library | 1.00 | 145,132,103 | 41 | 0.236 | 0% | 3% | 96% | 1% | -0.219 | 0.147 |
| `grass_path_3` | library | 1.00 | 118,106,80 | 41 | 0.147 | 0% | 0% | 100% | 0% | -0.247 | 0.157 |
| `grass_ground` | library | 2.51 | 111,97,63 | 42 | 0.122 | 0% | 5% | 95% | 0% | -0.319 | 0.032 |
| `brown_mud_leaves_01` | library | 1.30 | 104,89,55 | 42 | 0.103 | 8% | 11% | 81% | 0% | -0.380 | 0.063 |
| `aerial_grass_rock` | library | 15.00 | 115,98,47 | 45 | 0.126 | 0% | 3% | 97% | 0% | -0.379 | 0.120 |
| `forest_leaves_02` | library | 3.00 | 148,117,68 | 37 | 0.195 | 0% | 1% | 99% | 0% | -0.595 | 0.163 |
| `forest_leaves_03` | library | 2.30 | 75,61,37 | 38 | 0.050 | 0% | 1% | 99% | 0% | -0.495 | 0.098 |
| `forest_leaves_04` | Verdant Trail | 1.50 | 134,100,67 | 30 | 0.147 | 0% | 0% | 100% | 0% | -0.755 | 0.140 |
| `leaves_forest_ground` | library | 1.26 | 123,97,60 | 35 | 0.130 | 0% | 0% | 100% | 0% | -0.614 | 0.134 |
| `dry_decay_leaves` | library | 2.00 | 116,78,53 | 24 | 0.094 | 0% | 0% | 100% | 0% | -1.027 | 0.069 |
| `forest_floor` | library | 2.14 | 166,134,94 | 33 | 0.259 | 0% | 0% | 100% | 0% | -0.562 | 0.084 |
| `mud_forest` | library | 2.35 | 58,41,22 | 32 | 0.025 | 0% | 1% | 98% | 0% | -0.808 | 0.159 |
| `forrest_ground_03` | library | 2.00 | 160,131,105 | 28 | 0.247 | 0% | 0% | 100% | 0% | -0.493 | 0.054 |
| `forest_ground_05` | library | 2.00 | 89,69,47 | 31 | 0.065 | 0% | 0% | 100% | 0% | -0.619 | 0.019 |
| `forest_ground_06` | library | 2.11 | 91,69,47 | 30 | 0.066 | 0% | 0% | 100% | 0% | -0.673 | 0.025 |
| `dirt_floor` | Verdant Trail | 2.07 | 183,140,101 | 29 | 0.298 | 0% | 0% | 100% | 0% | -0.704 | 0.013 |
| `stony_dirt_path` | library | 2.17 | 80,62,46 | 28 | 0.053 | 0% | 0% | 100% | 0% | -0.587 | 0.138 |
| `rock_path` | library | 2.00 | 99,89,76 | 34 | 0.104 | 0% | 0% | 99% | 1% | -0.241 | 0.036 |
| `raked_dirt` | library | 2.00 | 112,99,81 | 35 | 0.130 | 0% | 0% | 100% | 0% | -0.280 | 0.026 |
| `rocky_trail` | library | 2.00 | 149,130,108 | 32 | 0.234 | 0% | 0% | 100% | 0% | -0.322 | 0.016 |
| `park_dirt` | library | 3.00 | 123,102,64 | 39 | 0.141 | 1% | 2% | 97% | 0% | -0.455 | 0.065 |
| `forest_ground_04` | Verdant Trail | 3.15 | 109,93,72 | 34 | 0.115 | 0% | 0% | 100% | 0% | -0.381 | 0.037 |
| `brown_mud_rocks_01` | library | 1.30 | 90,79,63 | 36 | 0.082 | 1% | 2% | 93% | 4% | -0.292 | 0.115 |
| `rocks_ground_01` | Verdant Trail | 2.00 | 142,132,118 | 35 | 0.235 | 0% | 0% | 80% | 20% | -0.167 | 0.105 |
| `roots` | library | 1.67 | 116,96,69 | 34 | 0.125 | 0% | 0% | 100% | 0% | -0.476 | 0.030 |
| `coast_sand_01` | Verdant Trail | 15.00 | 131,116,93 | 36 | 0.181 | 0% | 0% | 100% | 0% | -0.295 | 0.064 |
| `gravelly_sand` | Namaqualand | 2.48 | 147,112,78 | 30 | 0.183 | 0% | 0% | 100% | 0% | -0.710 | 0.032 |
| `sandy_gravel_02` | Namaqualand | 2.53 | 154,116,83 | 28 | 0.200 | 0% | 0% | 100% | 0% | -0.753 | 0.081 |
| `cliff_side` | Namaqualand | 1.83 | 127,85,52 | 26 | 0.113 | 0% | 0% | 100% | 0% | -1.068 | 0.287 |
| `rock_face` | Namaqualand | 2.38 | 98,70,50 | 25 | 0.072 | 0% | 0% | 100% | 0% | -0.831 | 0.103 |
| `rock_surface` | library | 2.00 | 111,97,82 | 31 | 0.125 | 0% | 0% | 100% | 0% | -0.329 | 0.079 |
| `mossy_rock` | library | 3.00 | 113,111,90 | 55 | 0.156 | 3% | 37% | 27% | 33% | -0.046 | 0.138 |
| `lichen_rock` | Verdant Trail | 2.00 | 75,66,56 | 32 | 0.057 | 1% | 2% | 92% | 5% | -0.264 | 0.225 |
| `rock_face_03` | Verdant Trail | 2.70 | 132,106,82 | 29 | 0.159 | 0% | 0% | 100% | 0% | -0.545 | 0.131 |

Per-layer reasons are unchanged from round 0: `forrest_ground_01` has the most continuous sward and the most even
luminance tiling; `forest_leaves_03` is the darkest, most even broadleaf litter; `brown_mud_rocks_01` is tagged
"riverbank, wet ground, rocky soil"; `rock_path` is low-saturation trodden earth (the private-kit `dirt_floor` is
orange-tan, saturation 0.46, Y 0.298, and would bring the tan back). `mossy_rock` stays a later crag candidate.
</details>

## Evidence (local to this workflow; not committed)

All under `/tmp/claude-0/-home-user-Crownfall/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/environment-evidence/revise-ground-r2/`:

* `sheets/desktop-high-A-head-r1-r2.png`, `desktop-high-B-head-r1-r2.png`: HEAD | r1 | r2 in plan, overview, normal
  distance, Quest-miniature-equivalent, riverside, village boundary, cut bank (along, across, plan), steepest face, copse
  interior and copse oblique, Desktop High with shadow maps.
* `sheets/desktop-low-head-r1-r2.png`, `desktop-low-B-head-r1-r2.png`: Desktop Low (no shadow maps).
* `sheets/quest-medium-head-r1-r2.png`, `quest-medium-B-head-r1-r2.png`: the Quest profile, including the south plan over
  the continuation and the miniature-equivalent view.
* `sheets/class-weights-r1-r2.png`, `class-weights-banks-steep.png`: the real shaders' blend weights.
* `sheets/kit-placement-study.png`, `sheets/fallback-meadow-failed-vs-head.png`.
* `metrics/metrics.json` / `metrics.txt` (every region number above), `canopy-timing-browser.txt`,
  `canopy-timing-node-paired.txt`, `field-noise-stats.txt`, `bank-sections-review-village.txt`, `kit-means-and-grades.json`,
  and the validation logs.
* `renders/*.png` + `.json`: raw captures (display block, then weights and fields class blocks) with sampler census,
  canopy layout, ground-set status and anchors.
* `notes.txt`: harness description and reproduction.

The harness is synthetic: a 200 x 160 m terrain coloured with the shared ground-atlas palette and a few boxes; trees are
leaf-textured proxies placed by the real woodland adapter; the Quest profile is the Desktop adapter set with profile
`quest`, not IWSDK. It is not the Elderbloom village.

## Reproduce

```
node scripts/prepare-ealdholt-woodland-ground.mjs fetch PRIVATE_INTAKE_DIRECTORY
node scripts/prepare-ealdholt-woodland-ground.mjs prepare PRIVATE_INTAKE_DIRECTORY "main game/public/assets/legacy/environment/aethelgard/textures"
npm run test:environment
main-game-vr/node_modules/.bin/tsx --test shared/legacy/aethelgard/environment/woodland-ground.test.ts
```

`fetch` sends the User-Agent `Crownfall-ealdholt-ground-intake/2 (…)` and writes a download only after its URL, size
and MD5 match both the live files API and the frozen identity. `prepare` refuses to overwrite an existing folder. Two
runs (node v22.23.4, sharp 0.35.4) produced byte-identical folders.

## Limitations

* No in-situ result exists. The real valley pipeline ran, but on a synthetic village; the real village edge, its atlas,
  ground detail and AO, the real alder crowns and the private Native candidate were absent.
* Software rendering proves shader compilation and appearance only; frame time and GPU memory were not measured. The
  canopy timings were taken on a heavily loaded container.
* Targets, the 0.45 palette-follow exponent, band widths, herb shares, shade and meadow shifts are working art direction
  pending in-situ review and creator approval.
