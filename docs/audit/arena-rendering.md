# Audit detail: arenas, match loading, rendering and GPU memory

Part of `docs/GAME_AUDIT_FIX_PLAN.md`. Severity and evidence labels are defined there.

Short names used below:

- `ME` = `main game/src/play/MatchExperience.tsx`
- `ENV` = `main game/src/play/environment.ts`
- `SE` = `web/src/scene/sceneEngine.ts`
- `three/` = `main game/node_modules/three/`
- `G` = `main game/public/gameport` (the arena files; not in Git)
- s1 = `scene-01` Eclipse, s2 = `scene-02` Violet Night

Line numbers are for commit `d04073b`. The arena files are release `gameport-2026-11-03`.

## The arena files in numbers

Measured with `scripts/audit/arena/glb-stats.mjs`, `largest-meshes.mjs`, `unused-images.mjs` and
`lightmap-sampling.mjs`.

| | s1 arena | s1 environment | s2 arena | s2 environment |
| --- | --- | --- | --- | --- |
| GLB size | 71.2 MB | 202.2 MB | 71.2 MB | 322.6 MB |
| Light texture (EXR) size | 5.6 MB | 11.7 MB | 5.6 MB | 11.7 MB |
| Triangles, total | 754,842 | 2,067,769 | 754,842 | 5,112,469 |
| Triangles, visible (MossShell hidden) | 526,434 | 1,948,961 | 526,434 | 4,993,661 |
| Vertices | 705,820 | 2,606,100 | 705,820 | 4,261,899 |
| Geometry bytes | 37.5 MB | 129.6 MB | 37.5 MB | 235.5 MB |
| Embedded images (all 2048²) | 11 | 21 | 11 | 27 |
| Images that reach the GPU | 5 | 7 | 5 | 9 |
| Image bytes | 33.5 MB | 72.2 MB | 33.5 MB | 86.7 MB |
| Lit area reading a zero texel, as loaded | 49.8% | 29.1% | 49.6% | 29.7% |
| Lit area reading a zero texel, flipped | 6.5% | 7.0% | 6.4% | 7.4% |

- No file uses Draco, meshopt or KTX2. Every attribute is float32.
- Before a match is playable the browser makes 28 requests for 306 MB (Eclipse) or 426.5 MB (Violet Night),
  not counting JavaScript.

## P1

### A-01 · Rematch, "New exhibition" and Showcase view switches reload the whole battlefield

- **Evidence (measured, re-checked).** Runtime probe: "Rematch" made 82 requests, downloaded 271.85 MiB (285 MB) of
  arena again and created a new WebGL context.
- **Cause.** `main game/src/play/PlayRoute.tsx:15`: `key={round}` with `onRematch={() => setRound((n) => n + 1)}`
  remounts `MatchExperience`. `ME:98-110` then builds a new engine and awaits `active.load(...)` and
  `loadBakedEnvironment(...)`. `ENV:76-88` has no cache. The same pattern is at
  `main game/src/showcase/GameplayShowcase.tsx:52` (`key={`${setting}-${round}`}`) and
  `main game/src/Showcase.tsx:216` (`key={view}`).
- **What the player sees.** Every "Play again" is a full load: 28 files fetched or revalidated, parsed and uploaded
  again on a new canvas. The piece host answers `cache-control: no-cache`, so the 24 piece files are checked again
  each time as well.
- **Fix.** Rematch in place: `game.start(matchOptions(config))` plus `engine.resync()`, and reset
  `completed.current`, the replay state, notices and `matchId`. Keep the key remount for the error Retry only.
  Apply a quality change through `engine.setQuality`. Add a small cache of parsed arenas per setting, with a
  reference count and delayed eviction, so Showcase switches reuse it.
- **Done when.** The probe's rematch step shows no arena bytes and no new context. `data-match-ready` stays true
  through a rematch.

### A-02 · The arena light textures are sampled upside down

- **Evidence (measured and seen, re-checked).**
  - `ENV:10` sets `lightmap.flipY = false`. `three/examples/jsm/loaders/EXRLoader.js:2493` writes rows bottom-up
    (`EXRDecoder.height - 1 - true_y`). glTF's second UV set is top-down. Node `cf_lm_tile` values match the file's
    UVs only as `1 - v`.
  - `node scripts/audit/arena/lightmap-sampling.mjs "$G/scene-01/arena.glb" "$G/scene-01/arena.exr"`: 49.76% of the
    lit area samples a zero texel as loaded, 6.47% with V flipped. The other three files give 29.1% → 7.0%,
    49.6% → 6.4% and 29.7% → 7.4%. Eleven arena pillars and steles are 100% black as loaded.
  - `main game/scripts/audit-lightmap-ab.mjs` loaded Eclipse both ways. As loaded, the scenery beside the board is
    black with patches lit by the wrong part of the texture. Flipped, the checkered ritual floor and the row of
    pillars behind the board are lit. Picture: `docs/audit/eclipse-lightmap-as-loaded-vs-flipped.jpg`.
- **What the player sees.** About 126,000 arena triangles and 853,000 environment triangles are black or lit from
  the wrong place. This is very likely the "zero-valued black regions" that `main game/README.md:30` blames on the
  supplied lightmaps.
- **Fix.** `lightmap.flipY = true` in `prepareBakedMeshes` (the A/B test used this and it worked on a DataTexture),
  or `lightmap.repeat.set(1, -1); lightmap.offset.set(0, 1)`. Update the assertion at
  `main game/src/play/environment.test.ts:19`. Correct the README sentence.
- **Done when.** The A/B script's two screenshots match each other; the creator approves the new look of both
  arenas; what stays black is covered by A-23.

### A-03 · The arena is 291 MB (Eclipse) or 411 MB (Violet Night), uncompressed

- **Evidence (measured).** Sizes in the table above. `ENV:81` creates `new GLTFLoader()` with no decoders.
  `gzip -1` on `arena.glb` gives 49.3 MB, only 31% smaller, so transport compression will not fix it.
- **What it costs.** Violet Night takes 66 s at 50 Mbit/s and 5.5 minutes at 10 Mbit/s. `GLTFLoader` copies the
  binary chunk twice (`three/examples/jsm/loaders/GLTFLoader.js:1885`, `:3058`), so the s2 environment peaks near
  1.4 GB of memory while loading (estimate). The probe measured a 939 MiB JS heap after the load.
- **Fix.** A build step with gltf-transform on the artist's export: `dedup`, `prune`, `simplify` (A-04),
  `quantize`, `meshopt`, textures to KTX2 or WebP. Then wire `setMeshoptDecoder` and `KTX2Loader` at `ENV:81`.
  A-04, A-06, A-11, A-12, A-13 and A-24 are parts of this step.
- **Target (estimate).** About 40 MB for Eclipse and 50 MB for Violet Night; GPU textures from about 335 MB to
  about 85 MB.
- **Done when.** `glb-stats.mjs` and the probe show the new totals, and the A/B screenshots show no visible loss.

### A-04 · In Violet Night, three far-off scan props are 61% of all triangles

- **Evidence (measured, re-checked).** `node scripts/audit/arena/largest-meshes.mjs "$G/scene-02/environment.glb"`:
  `Mesh_0.003` has 1,353,210 triangles in a 15 × 18 × 15 m box 202 m from the board. `Mesh_0` and `Mesh_0.002` have
  845,745 each with byte-identical geometry, 106 m and 133 m away. Together 3.04 M of 4.99 M visible triangles,
  about 116 MB of the file, plus six 2048² images.
- **Fix.** Simplify each to 20,000 triangles or fewer. Share one geometry for the identical pair. Bake them down
  to one 1024² colour texture.
- **Done when.** The same script lists none of them above 20,000 triangles; the probe's Violet Night triangle count
  drops by about 3 M.

### A-05 · The GPU memory of a finished match is not released

- **Evidence (read, re-checked for the cited lines; probe counts measured).**
  - `ME:125-126`: `active?.dispose(); if (world) disposeBakedGroup(world);`. The engine disposes the renderer
    first (`SE:3592`), which resets its property map (`three/src/renderers/webgl/WebGLProperties.js:40`). The later
    texture disposals then return early (`three/src/renderers/webgl/WebGLTextures.js:362`).
  - `SE:3557-3593` never calls `renderer.forceContextLoss()`. My Legacy, the Chronicles atlas and the village do.
  - Module-level caches are never disposed and keep each old renderer's listeners: `web/src/scene/pieces.ts:1173-1193`,
    `spells.ts:45,132`, `weapons.ts:677`, `rankBadges.ts:373` (`disposeRankBadgeTextures` has no caller).
  - Figures still in motion are skipped at `SE:3575-3576`; `pieces.ts:1500-1514` disposes template geometry and
    materials but not textures.
  - Probe: seven WebGL contexts created in one session; textures created rose 114 → 257 → 361 across three loads.
- **What it costs (estimate).** About 335–380 MB of arena textures and 67 MB of figure textures stay allocated per
  finished match until the browser evicts the old context. After several rematches a context loss or crash is
  likely (suspected).
- **Fix.** Dispose the world before the engine. Dispose the module-level caches and the figures in motion. End
  `SceneEngine.dispose()` with `renderer.forceContextLoss()`. `main game/src/showcase/GameplayStage.tsx:52` must
  then key its `<canvas>` by `${setting}-${attempt}`, because it reuses one canvas across engines.
- **Done when.** `webglcontextlost` fires on unmount. Twenty rematches give no "Too many active WebGL contexts"
  warning. GPU memory in the browser's task manager is flat across five rematches.

### A-06 · Most embedded images are downloaded and decoded but never drawn

- **Evidence (measured, re-checked for s1 arena).** `node scripts/audit/arena/unused-images.mjs <file>`: images
  reaching the GPU are 5 of 11 (arena), 7 of 21 (s1 environment) and 9 of 27 (s2 environment).
- **Cause.** `ENV:28-31` replaces vertex-lit materials with a `MeshBasicMaterial` that keeps only `map`. The normal
  and metal-roughness textures are dropped but were already fetched and decoded. `disposeBakedGroup` sees only the
  current materials, so the orphaned bitmaps are never closed.
- **What it costs.** 71 MB (s1) or 79.5 MB (s2) of download, and 336 MB or 403 MB of decoded pixels.
- **Fix.** Strip those textures in the build step (clear the unused slots, then `prune`).
- **Done when.** The script prints an empty `imagesDecodedButNeverRendered`.

### A-07 · Loading runs in sequence, the bar barely moves, and a load cannot be cancelled

- **Evidence (read, re-checked).** `ME:106` awaits the figures, and only then `ME:109` starts the arena. `ENV:99`
  reports `progress(++completed / 2)`: two steps for 214–334 MB. `loadAsync` is called with no progress callback
  and no abort signal (`ENV:76-88`); `ME:106-110` only checks `cancelled` after each await.
- **What the player sees.** The bar sits at 50% while 77 MB loads, then at 75% while 70–78% of all bytes download
  and parse. Pressing Back mid-load keeps downloading up to 400 MB; starting again doubles it.
- **Fix.** Load figures and arena together with `Promise.all`. Report byte progress from
  `loadAsync(url, onProgress)` weighted by file size. Fetch with an `AbortController` and `parseAsync`, and abort in
  the effect cleanup; the same for `factory.load`.
- **Done when.** On a throttled connection the bar moves steadily. Back mid-load shows cancelled requests in the
  network panel.

### A-08 · The match starts, with the clock running, before anything is on the graphics card

- **Evidence (read; long task measured).** `ME:111-120` runs `setBakedWorld` → `start()` → `game.start(...)` →
  `setReady(true)`. There is no `compileAsync`, `initTexture` or warm-up frame anywhere in `web/src/scene` or
  `main game/src/play`. The probe saw a 5.3 s block of the main thread during the load (inflated by software
  rendering).
- **What the player sees.** The first frame compiles every shader and uploads 12–14 large textures, two 33.5 MB
  light textures and all geometry in view, after the loading screen has gone. Meshes outside the first view upload
  when the opening camera move reaches them.
- **Fix.** Before `game.start`: `await renderer.compileAsync(scene, camera)`, call `renderer.initTexture()` on each
  texture over several frames, and draw one frame with culling off behind the loading screen.
- **Done when.** A performance recording of a match start shows no long task after `data-match-ready="true"`.

### A-09 · Nothing scales the arena for a weak machine, and the match ignores the frame-rate limit

- **Evidence (read, re-checked).** `SE:641-653` renders on every animation frame. `main game/src/App.tsx:765`
  passes `quality`, `renderScale` and `reducedMotion` to `PlayRoute` but not `frameLimit`. `QUALITY_SETTINGS` has
  no arena field. The automatic downgrade (`SE:905-916`) only removes post-processing and idle animation, once.
- **What it costs.** 2.57 M (Eclipse) or 4.26 M (Violet Night) triangles and 725 draw calls per frame on every
  preset, at the display's full refresh rate, even while waiting for a move.
- **Fix.** Honour `frameLimit` in `frame()`. Add per-preset arena detail (A-04, A-14) and hide the far ring on Low.
  Consider drawing the static baked layer once and reusing it while the camera is still.
- **Done when.** `renderer.info.render.triangles` differs by preset, and the frame counter matches the chosen
  limit.

## P2

### A-10 · The render-scale path overrides the preset's resolution cap

- **Evidence (read, re-checked).** `ME:104` always calls `setRenderScale`. `SE:3478` then sets
  `scaledPixelRatio(window.devicePixelRatio, this.renderScale)`, which is `min(devicePixelRatio, 1.5) × scale / 100`
  (`shared/menu/render-resolution.ts:4`). `web/src/scene/quality.ts:54` says `maxPixelRatio: 1` for Low. `SE:3235`
  does the same on the automatic downgrade.
- **What it costs.** Low on a high-density screen renders 1.8 to 2.25 times the pixels it should. The downgrade
  never lowers resolution.
- **Fix.** `Math.min(scaledPixelRatio(...), settings.maxPixelRatio)` in both places.
- **Done when.** `renderer.getPixelRatio()` is 1 or less on Low.

### A-11 · Every baked material is double-sided

- **Evidence (measured).** `glb-stats.mjs` in full mode shows double-sided on all 26, 55 and 58 materials. `ENV:30`
  copies `side: material.side`.
- **What it costs.** No back-face culling on 2.5–5.5 M triangles.
- **Fix.** Front-side for closed meshes; keep double-sided only for the four fern cut-outs and other thin foliage.
  Do it in the build step or in `prepareBakedMeshes`.
- **Done when.** A visual check finds no holes; GPU frame time drops on real hardware.

### A-12 · Unused vertex attributes and float32 geometry

- **Evidence (measured).** Every primitive carries position, normal and two UV sets as float32. Vertex-lit
  primitives with no texture (1.40 M triangles) need only position and colour. In s2: normals 51 MB, first UV set
  34 MB, second UV set 34 MB.
- **Fix.** Delete unused attributes per lighting mode in the build step, then `quantize` and `meshopt`.
- **Done when.** `geometryBytesByAttribute` in `glb-stats.mjs` shows the reduction (estimate: 5 to 6 times
  smaller).

### A-13 · The same bytes are stored several times, inside files and across them

- **Evidence (measured).** `duplicate-bytes.mjs`: 9.6 MB of identical buffer views in the arena (385 of 747 views),
  12.9 MB in the s1 environment, 31.5 MB in the s2 environment. `shared-bytes.mjs`: s1 and s2 share 55.8 MB of
  arena and 174 MB of environment byte for byte.
- **What it costs.** Switching arena downloads about 230 MB the browser already has.
- **Fix.** `dedup()`. Split into a shared base file with content-hashed external textures, plus a small per-arena
  overlay (vertex colours, colour atlas, light textures, s2 extras).
- **Done when.** Both scripts report near zero.

### A-14 · 725 draw calls per frame: nothing is merged, and one material is made per mesh

- **Evidence (measured and read).** Probe: 725 draw calls per frame in Eclipse, 727 in Violet Night. `ENV:28`
  makes a new `MeshBasicMaterial` per mesh (115 + about 200 instances from 12 + about 28 sources). No mesh is
  reused. The board is 64 separate tile meshes (`web/src/scene/board.ts:263`). Each figure is a skinned mesh plus
  3–7 weapon meshes, a glow, a shadow and a badge.
- **Fix.** Cache replacement materials by (source, scale). Merge static vertex-lit meshes in spatial clusters with
  `BufferGeometryUtils.mergeGeometries` or `BatchedMesh`. Use `InstancedMesh` for tiles and figure discs.
- **Done when.** The probe shows about 250 draw calls or fewer with the board idle.

### A-15 · Lightmapped meshes run the full lighting shader and then zero the result

- **Evidence (read, re-checked).** `ENV:38-41` patches `MeshStandardMaterial` to set irradiance, direct diffuse,
  direct specular and indirect specular to zero. Four lights are in the scene (`SE:568`).
- **Fix.** `new MeshBasicMaterial({ map, lightMap, lightMapIntensity: Math.PI })`. It gives the same result here
  and lets `scene.environment` stay on for the figures (A-18).
- **Done when.** Fewer programs in `renderer.info.programs`; screenshots match.

### A-16 · A 4× anti-aliased canvas is allocated and not used

- **Evidence (read).** `SE:522`: `antialias: settings.msaaSamples > 0`; `web/src/scene/quality.ts:93` sets 4 on
  High. `web/src/scene/postfx.ts:125-130` renders the scene into its own targets, and SMAA does the smoothing.
- **What it costs.** A 4× colour and depth buffer (about 120 MB at 2592×1458) and a resolve each frame, for a
  full-screen quad.
- **Fix.** Create the renderer with `antialias: false` when post-processing is on, or give the composer targets
  `samples: 4` and drop SMAA.
- **Done when.** GPU memory is lower on High with equal edge quality.

### A-17 · Sky and fog are about five times brighter on Medium and High than on Low

- **Evidence (read).** `SE:825` sets exposure 5 in a baked arena. With the composer, `OutputPass` applies exposure
  and tone mapping to the whole frame, background and fog included. In direct rendering (Low, safe mode, the
  post-processing bypass) fog and background are applied after tone mapping. The colours at `SE:3182-3183` are
  the same on both paths. The lava plane and eclipse ring ignore fog (`ShaderMaterial`).
- **What the player sees.** The look shifts when the automatic downgrade fires.
- **Fix.** Author fog and background per path (divide by exposure on the composer path). Add fog to the atmosphere
  shaders.
- **Done when.** Low and Medium screenshots of the same view match in sky and fog.

### A-18 · Metals have no ambient light in the baked arenas

- **Evidence (read, re-checked for `SE:841-844`).** In a baked arena `scene.environment = null` and only an ambient
  light at 0.45 remains. Steel has metalness 0.98 and gold 1 (`web/src/scene/weapons.ts:634-635`); board trim 0.95
  (`web/src/scene/board.ts:334`). Ambient light feeds diffuse only.
- **What the player sees.** Weapons and board trim are near black apart from the camera lamp's highlight.
- **Fix.** Keep a small environment map for the figures and board. With A-15 the baked scenery ignores it.
- **Done when.** Swords and trim show reflections in a match; the creator approves.

### A-19 · Figures cast no real shadows in the baked arenas

- **Evidence (read).** The only shadow-casting light is `keyLight` in `hall.group`
  (`web/src/scene/environment.ts:57`). `SE:3164` hides that group in a baked arena. `shadowMap.enabled` stays true
  and figures keep `castShadow = true`.
- **What the player sees.** Only blob shadows, so figures look as if they float.
- **Fix.** One directional shadow light aligned with the baked key direction, a 1024–2048 map and a tight frustum
  over the board, lighting only the board and figures.
- **Done when.** The creator approves the look; shadow pass cost is measured on real hardware.

### A-20 · Context loss and restore

See M-10 in `docs/audit/match-logic.md`. It covers the match clock, the error screen and the lost baked preset.

### A-21 · Figure models come from a third-party host with caching off

- **Evidence (measured).** `web/src/assets/generated.ts:10`: `MODEL_BASE = "https://r2-pub.rork.com/generated-3d-models/…"`.
  74 files, 26.5 MB in all; every response has `cache-control: no-cache` and no content encoding. 24 files
  (12 rigs at 14.8 MB, 12 idle clips at 0.58 MB) block the start of a match.
- **What it costs.** 24 round trips to a host outside the project on every match start. If the host is down the
  game shows stand-in figures.
- **Fix.** Host them with the game under content-hashed, immutable URLs. Apply meshopt and quantisation (the files
  are about 80% float geometry; estimate 15 MB → 5 MB).
- **Done when.** The probe shows no requests to another host during a match.

### A-22 · Light textures are decoded on the main thread, 33.5 MB each, with no mip levels

- **Evidence (measured).** `lightmap-sampling.mjs` prints 308–400 ms to decode each EXR in Node. Each is 2048² with
  four half-float channels (33.5 MB). `ENV:82` uses `EXRLoader`; the loader sets `generateMipmaps: false`.
- **What it costs.** About 0.7 s of blocked main thread per match, 67 MB of memory and 67 MB on the GPU, and
  shimmer at a distance.
- **Fix.** Convert in the build step to KTX2 (UASTC HDR or BC6H) or RGBM WebP with mip levels, or decode in a
  worker.
- **Done when.** No long task from EXR decoding; texture memory is lower.

### A-23 · Some texels are still unbaked after the flip

- **Evidence (measured).** With V flipped, 6.4–7.4% of lit area still samples zero. Worst nodes:
  `CFCL_Rib_H_mid_13` 62%, `RitualInlay_Glow` 34%, `Stairs_RockMass` 31%, `FarSil_WallBack` 16%. The script lists
  them per node.
- **Fix.** Dilate the islands in the bake or at load, or clamp to a small floor in the shader.
- **Done when.** The script's flipped figure is under 1% for every node.

### A-24 · Hidden MossShell meshes are still shipped and parsed

- **Evidence (measured, re-checked).** `ENV:15` hides every node named `MossShell`. They are 228,408 triangles in
  the arena (30% of it) and 118,808 in the environment.
- **Fix.** Strip them in the build step until the corrected bake arrives.
- **Done when.** `glb-stats.mjs` reports `moss.tris` as 0.

## P3

### A-25 · Figure disposal misses textures and bone textures

- **Evidence (read).** `web/src/scene/pieces.ts:1505-1511` disposes geometry and materials only.
  `PieceView.dispose` (`pieces.ts:1092`) never calls `skeleton.dispose()`.
- **What it costs.** Each `rebuildPieces` (undo, quality change, new game) orphans 32 bone textures.
- **Fix.** Dispose material maps in the factory and the skeleton in the view.
- **Done when.** `renderer.info.memory.textures` is flat across repeated undo.

### A-26 · Effects are not pooled

- **Evidence (read).** `web/src/scene/effects.ts:120-131` creates a geometry and a `PointsMaterial` per burst;
  `:190` a `SpriteMaterial` per puff; `:75` allows 220 puffs.
- **Fix.** One pooled `Points` or instanced-quad system.
- **Done when.** Draw calls during a capture stay near the idle count.

### A-27 · Opacity fades do nothing on figures that have already been drawn

- **Evidence (read).** `web/src/scene/pieces.ts:963` sets `material.transparent = value < 1` with no `needsUpdate`.
  three compiles `#define OPAQUE` from `transparent` (`three/src/renderers/webgl/WebGLPrograms.js:262`) and does not
  re-check it.
- **What the player sees.** The fade into the tray and the "thinning" at death pop instead of blending.
- **Fix.** Create figure materials with `transparent: true`, or set `needsUpdate` when the flag flips.
- **Done when.** A captured figure visibly fades as it arrives in the tray.

### A-28 · Colour grade and SMAA run before exposure

- **Evidence (read).** `web/src/scene/postfx.ts:17` says "Runs after tone mapping", but `OutputPass` is last
  (`:169-175`). `:60` clamps `(graded - 0.5) * 1.06 + 0.5`, which zeroes linear values below about 0.028. SMAA's
  fixed 0.1 threshold sees values five times darker than the display.
- **Fix.** Move grade and SMAA after tone mapping, or rescale by exposure.
- **Done when.** A/B screenshots show shadow detail kept and edges smoothed in dark areas.

### A-29 · The hidden procedural hall is still built and updated

- **Evidence (read).** `SE:664-665` calls `hall.update` and `battlefield.update` while both groups are hidden. The
  constructor builds an environment probe that baked mode then drops (`SE:583`, `SE:842`). Static objects keep
  `matrixAutoUpdate`. `web/src/scene/pieces.ts:1051` allocates a closure per figure per frame.
- **Fix.** Skip updates when a group is hidden. Set `matrixAutoUpdate = false` on the baked world. Build the hall
  only when it is used.
- **Done when.** A CPU profile of `frame()` shows no hall or battlefield work in a baked arena.

## Checked and found sound

- Pointer picking: one raycast against 32 box colliders and 64 tiles per pointer move; no scene traversal.
- `frame()` allocates very little in the common path.
- Spell lights are pooled, so no shader recompiles mid-fight.
- No shadow passes, SSAO or depth of field run in baked matches.
- Engine-owned resources (board, hall, composer targets, environment probe) are disposed before the renderer.
- The 29 clones of the colour atlas share one GPU texture.
- The figure download queue (four in parallel, with retries) and the lazy clip warm-up.
- Code splitting: `sceneEngine` is a 211 kB lazy chunk and three is split out.
