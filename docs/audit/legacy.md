# Audit detail: My Legacy (desktop)

Part of `docs/GAME_AUDIT_FIX_PLAN.md`. Severity and evidence labels are defined there.

Short names used below:

- `MG` = `main game/src/legacy`
- `SH` = `shared/legacy`
- `PUB` = `main game/public/assets/legacy/environment/aethelgard`

Line numbers are for commit `d04073b`.

**What players reach today.** Production My Legacy is `LegacyScreen` showing the Bannerhold
(`MG/environment/environment.ts`) or a source world (`MG/worlds/source-environment.ts`). The Ealdholt village is a
development-only route: `SH/aethelgard/development-route.ts:5` returns `null` unless the build is a development
build. Findings L-01 to L-07 affect players now. Findings L-10 to L-27 affect the village and should be fixed
before it ships.

Nothing here was run in a browser, and the private village model is not in the repository. Village costs come from
reading the code and from small Node measurements.

## Production

### L-01 · P1 · The automatic quality step-down cannot see a slow graphics card

- **Evidence (read, re-checked).** `MG/environment/environment.ts:309-313` records
  `cost = performance.now() - t0` around `renderFrame`, which is the time JavaScript spent submitting the frame.
  `MG/worlds/source-environment.ts:132` does the same and line 177 labels it `'js-submission'`.
  `MG/adaptive-quality.ts:3-5` says it expects the interval between rendered frames, which only the stand-in
  supplies (`MG/standin/createStandInEnvironment.ts:743-752`).
- **What the player sees.** On a weak GPU at 15 frames a second, submission still takes a few milliseconds, so the
  25 ms median test never fires and the quality never steps down.
- **Fix.** In both environments push the interval between consecutive rendered frames (drop stalls, as the
  stand-in does). Keep the JavaScript cost as a separate field.
- **Done when.** With `?legacyStats`, `__legacyStats().frameTimesMs` has a median near the real frame interval
  under GPU load, and the step-down notice appears.

### L-02 · P2 · Source worlds ignore a quality change, apart from the shadow switch

- **Evidence (read, re-checked for line 166).** `MG/worlds/source-environment.ts:45` sets `geometryProfile` in the
  constructor only. Line 81 sets `sun.castShadow` and the map size at start only. Line 166 `setQuality` only flips
  `renderer.shadowMap.enabled` and resizes. `LegacyLayer` keeps the screen mounted across Home.
- **What the player sees.** Low → High leaves the sun casting no shadow and the low-detail geometry in place.
  High → Low keeps the heavy geometry, so the automatic step-down saves little.
- **Fix.** In `CollectionDesktopEnvironment.setQuality`, reload the layout when the preset crosses the Low
  boundary. At minimum update `sun.castShadow` and the map size.
- **Done when.** `__legacyStats().render.geometryProfile` and the shadow pass counts change after a switch.

### L-03 · P2 · The shadow map is redrawn every frame

- **Evidence (read, re-checked by search).** No `shadowMap.autoUpdate = false` exists under `MG/environment/` or
  `MG/worlds/`. The Bannerhold map is 2048 on Medium and 4096 on High (`SH/environment/quality.ts:64,78`). With
  reduced motion the figures are static (`MG/environment/environment.ts:334` passes time 0) and the pass still
  runs.
- **What it costs.** A full shadow pass per frame on integrated graphics, the target hardware in
  `docs/legacy/PERFORMANCE.md`.
- **Fix.** `autoUpdate = false`, and set `needsUpdate` on a state or layout change. With motion on, refresh every
  second or third frame.
- **Done when.** `frameCounts.shadow` in `__legacyStats().passes` falls; GPU frame time is compared on real
  hardware.

### L-04 · P2 · A failed world rebuild is unhandled and leaves the screen busy

- **Evidence (read).** `MG/environment/environment.ts:351,487` call `void this.load(...)`. If the worker build
  rejects, the promise is unhandled and `loadingNation` is never cleared, so `busy` stays true.
- **Fix.** Add `.catch` to both calls, reset `loadingNation`, and call `options.onError()`, which already shows the
  Retry screen.
- **Done when.** A rejection injected into the build shows the error panel and Retry works.

### L-05 · P2 · The real environments do not handle a lost graphics context

- **Evidence (read, re-checked by search).** Under `MG`, `webglcontextlost` is handled only in
  `MG/standin/createStandInEnvironment.ts:233-234`. The Bannerhold, source worlds and the village have no
  listener.
- **What the player sees.** After a GPU reset or tab eviction the canvas stays black with no way to retry.
- **Fix.** Listen on the canvas, call `preventDefault`, pause, and route to `onError` or the stand-in.
- **Done when.** `WEBGL_lose_context.loseContext()` in the console shows the Retry screen.

### L-06 · P3 · Leaving a source world does not release its WebGL context

- **Evidence (read).** `MG/worlds/source-environment.ts:189` ends with `this.renderer.dispose();c.remove();`. The
  Bannerhold calls `forceContextLoss()` at `MG/environment/environment.ts:720`.
- **Fix.** Add `forceContextLoss()`.
- **Done when.** Twenty world switches give no "Too many active WebGL contexts" warning.

### L-07 · P3 · Village files and code are built into production although the route cannot be reached

- **Evidence (measured).** `main game/dist/assets/legacy/environment/aethelgard` is 175 MB and the
  `AethelgardPreview` chunk is about 1 MB.
- **Also.** `MG/aethelgard/characters/crowd-residents.ts:905` fetches character models with `cache: 'no-store'`, so
  they download again on every visit although their hash is checked anyway (35 MB for the crowd). By design
  (`main game/src/LegacyLayer.tsx:64-72`) the hidden layer keeps the village's GPU pools while the player is on
  Home or Play.
- **Fix.** Leave the village assets and chunk out of builds that are not previews. Use the default cache for the
  character models. Consider trimming the pools after the layer has been hidden for a while.
- **Done when.** `du -sh "main game/dist"` drops by about 175 MB.

## Ealdholt village (development-only today)

### L-10 · P1 · The preparation queue runs one job per frame with 64 KiB upload pages

- **Evidence (read, re-checked).** `SH/aethelgard/environment/world-preparation-queue.ts:29-50` takes one job per
  `step()`. `MG/aethelgard/world-buffer-upload.ts:42-44` queues one job per 64 KiB page.
  `MG/aethelgard/village-view.ts:863` steps once per rendered frame, after the 30 fps limiter at line 846.
- **What it costs.** At most 30–60 jobs a second and 1.9–3.8 MiB of geometry a second, however fast the GPU is.
  `docs/CODEX_HANDOFF.md:397-399` records a 600 s readiness timeout under software rendering.
- **Fix.** In `step()`, keep running synchronous jobs until about 4 ms or `frameBytes` is spent, and stop at the
  first asynchronous job. Raise the page size to 256 KiB–1 MiB.
- **Done when.** `data-world-preparation` completes more jobs per second, and the time to
  `data-initial-woodland-preparation="ready"` falls.

### L-11 · P1 · A fixed 30 fps cap ignores the player's frame limit

- **Evidence (read, re-checked).** `MG/aethelgard/village-view.ts:843-846`:
  `limit = quality.frameLimit ? Math.min(quality.frameLimit, movingWorld ? 30 : 120) : movingWorld ? 30 : 0`.
  `movingWorld` is true whenever the fire or the population animates, which is always outside reduced motion.
- **What the player sees.** Orbit and zoom run at 30 Hz at most with 60, 120 or unlimited selected.
  `docs/legacy/PERFORMANCE.md` asks for 60 fps and says "Honour the frame limit".
- **Fix.** Call `controls.update()` before the limiter. Use the player's limit while the camera moves or a pose
  transition runs, and 30 Hz only for ambient animation.
- **Done when.** `data-render-frames` rises about 60 a second during an orbit drag.

### L-12 · P1 · Vegetation triangle budgets are 3 to 8 times the project's own limits

- **Evidence (read).** Tree budget at `MG/aethelgard/village-view.ts:692`: 9,000,000 / 3,000,000 / 700,000.
  Groundcover at `SH/aethelgard/environment/groundcover-visibility.ts:4-6`: 3,000,000 / 900,000 / 200,000.
  `MG/aethelgard/regional-groundcover.ts:41` adds 400,000 / 250,000 / 120,000. `docs/legacy/PERFORMANCE.md` allows
  1.5 M / 800 k / 300 k in view.
- **What it costs.** Until the simplified cells are ready (minutes, see L-10), cells draw authored geometry up to
  these budgets. Low alone admits about 1 M plant triangles.
- **Fix.** Derive the budgets from the PERFORMANCE table. Keep source geometry only for the nearest cells while
  preparing.
- **Done when.** `data-render-triangles` and `data-visible-plant-triangles` stay inside the table for each preset
  during preparation.

### L-13 · P2 · The sun moves four times a second and each move re-sorts and redraws the shadows

- **Evidence (read).** The clock ticks every 250 ms (`village-view.ts:281-308`) at 4,000 ms per world minute
  (`SH/aethelgard/characters/village-population-store.ts:29`). Each tick exceeds the 0.015 threshold at
  `MG/aethelgard/world-environment.ts:119`, so `setSunDirection` marks the shadows dirty (`village-view.ts:1606`).
  Then line 765 sorts the casters with two `Box3.distanceToPoint` calls per comparison and line 773 runs a full
  shadow pass, for a sun move of 0.016°.
- **Fix.** Mark the shadows dirty only when the sun has moved more than about 0.5° since the last shadow render.
  Cache the caster selection.
- **Done when.** With a still camera, `shadowMap.needsUpdate` is set a handful of times a minute, not 240.

### L-14 · P2 · Regional instance buffers are rebuilt and re-uploaded every 180 ms whatever the camera does

- **Evidence (read and measured).** `MG/aethelgard/regional-forest.ts:117` gates only on time; lines 131-137
  recompose every visible tree and set `instanceMatrix.needsUpdate = true`. The same pattern is in
  `regional-rocks.ts:33-42` and `regional-groundcover.ts:38-48`. three uploads the whole buffer. Measured in Node:
  40,000 instances cost 1.7 ms and 4.13 MB of upload per tick, about 23 MB a second.
- **Fix.** Skip when the camera matrices, the near set and the ready flags are unchanged. Precompute per-variant
  matrices once and copy ranges. Use `addUpdateRange`.
- **Done when.** An upload counter reads 0 per second with a still camera.

### L-15 · P2 · Near-detail resources are destroyed on every tick once unreferenced

- **Evidence (read).** `MG/aethelgard/regional-forest.ts:138` calls `resources.trim()` each tick. `trim()` retires
  every entry with no references (`SH/aethelgard/environment/vegetation-resource-pool.ts`), although the pool
  already evicts by budget.
- **What the player sees.** When the last near cell of a variant leaves, its geometry, atlases, materials and
  shaders are freed and then rebuilt through the slow queue for the next cell. Near detail arrives late while
  flying.
- **Fix.** Remove the per-tick `trim()`. Trim on dispose or memory pressure only.
- **Done when.** Evictions and builds in `data-regional-forest-resources` stay flat while orbiting one area.

### L-16 · P2 · Lighting assignments grow without limit, then the lighting switches off

- **Evidence (read).** `MG/aethelgard/voxel-gi.ts:102` pushes an entry per mesh and never removes entries for
  retired cells. Line 93 throws above 50,000; the catch at 171-173 sets `failed = true`, so the global
  illumination stays off for the session. Line 69 and `world-environment.ts:38` stop cloning materials at 512.
- **What the player sees.** After long roaming, disposed meshes are still held, then the lighting dies. After 512
  clones, new cells look different from old ones. The time to failure is an estimate (hundreds of cell
  creations).
- **Fix.** Prune entries whose mesh has left the scene. Key clones by program cache key. Dispose a clone with its
  original.
- **Done when.** After ten minutes of flying, the `data-voxel-g-i` material and assignment counts are flat.

### L-17 · P2 · Lighting and weather registries walk the whole model on a timer

- **Evidence (read).** `MG/aethelgard/voxel-gi.ts:152` re-registers every second; lines 65-67 build a string per
  mesh before the cache lookup. `world-environment.ts:110` scans every 5 s (`:84-95`).
- **Fix.** Cache the variant per geometry in a `WeakMap`. Skip registered meshes with a `WeakSet`. Register when a
  cell is created.
- **Done when.** `performance.mark` around `register()` shows it running on cell creation only.

### L-18 · P2 · One shared cache lets lighting volumes push out vegetation atlases

- **Evidence (read and computed).** One 64 MiB, 128-entry budget (`SH/aethelgard/environment/world-bake-cache.ts:33`)
  with eviction by last use across all kinds (`world-bake-idb.ts:71-78`).
  `MG/aethelgard/voxel-prepare.worker.ts:32-34` stores a volume per camera grid cell. A High volume is 1.00 MiB;
  the regional atlases total about 25 MiB.
- **What the player sees.** One roaming session on High evicts the atlases, and the next visit captures them
  again.
- **Fix.** A sub-budget per kind, parsed from the `v1:<kind>:` key prefix, evicting within a kind first.
- **Done when.** After roaming on High and reloading, cache hits equal the atlas count and misses are 0.

### L-19 · P2 · Shader time is the age of the save, so motion gets coarser as the save gets older

- **Evidence (read).** `MG/aethelgard/village-view.ts:1605` sets `animationSeconds` to seconds since the world was
  created. It feeds `cfEnvironmentSeconds` (`world-environment.ts:115`) and `uEaldholtRippleTime`
  (`MG/aethelgard/river-valley.ts:67`), used at `SH/aethelgard/environment/environment-material-shader.ts:17,30`.
- **What the player sees.** A 32-bit float steps by 0.0625 s for a 7-day-old save and 0.25 s at 30 days, so wind,
  rain and the river stutter more with age.
- **Fix.** Compute the phases in JavaScript doubles and upload them wrapped, or upload a wrapped time whose period
  matches the shader frequencies.
- **Done when.** A test save with `createdAt` 30 days back shows smooth river and wind.

### L-20 · P2 · The population save is 837 KB per world, rewritten every 15 s and never pruned

- **Evidence (measured).** With the real store and an in-memory Storage: 837,272 bytes of JSON; the first create
  and flush took 96 ms. `SH/aethelgard/characters/village-population-store.ts:23` uses one key per world; line 54
  flushes every 15 s; lines 38-42 read, stringify, write and read back. No code removes old
  `crownfall.ealdholt.population.v1:*` keys.
- **What breaks.** About six worlds would fill a 5 M-character localStorage quota (estimate), after which other
  saves on the site start failing.
- **Fix.** Persist only the clock, roster facts, generation and identity. Rebuild the static population from the
  constant. Delete keys for superseded worlds.
- **Done when.** The key is a few kilobytes; a quota test with six worlds passes.

### L-21 · P2 · Entering the village downloads 51 MB in 33 requests before the private model

- **Evidence (measured).** Ground textures 11.8 MB, grass 5.7 MB, `vegetation-desktop.glb` 11.5 MB and its ten
  PNGs 5.3 MB, far landmarks 12.8 MB, rocks 3.8 MB. No GLB uses compression. `PUB/regional-v1/temple-ruins-far.glb`
  is 10.0 MB for 103,000 triangles. `rocks-desktop.glb` and `rocks-far.glb` use the same nine textures but load
  through separate loaders (`village-view.ts:387,1658`), so the textures are decoded and uploaded twice.
- **Fix.** gltf-transform `prune`, `weld`, `quantize` and `meshopt`. WebP or KTX2 for data maps. Share one texture
  set for the rocks. Load the temple far model later.
- **Done when.** The network panel shows about half the bytes.

### L-22 · P2 · Low does not take the cheaper path in several places

- **Evidence (read).** `MG/aethelgard/ground-albedo-detail.ts:65` always passes `'desktop'`, so Low still loads six
  1024² maps. `village-view.ts:487` always uses `antialias: true`. Cloud steps, grass maps, atmosphere, horizon,
  regional model and atlas tile size are fixed at load, so a switch to Low at run time changes none of them.
- **Fix.** Pass the profile to the ground loader. Rebuild these on a preset change, or ask the player to re-enter.
- **Done when.** On Low the network panel shows the `*-quest-*` ground maps.

### L-23 · P2 · About 93 attribute writes and 33 `JSON.stringify` calls on every frame

- **Evidence (counted in code).** `village-view.ts`: 56 writes and 30 stringifies in `render()` (813-1018), 24 and
  2 in `cullPlants()` (686-745), 13 in `reportPopulation()` (251-267). Line 817 writes even on skipped frames.
  None is behind a development or trace flag.
- **Fix.** Put them behind the existing `graphicsTracing` flag, or throttle to twice a second with change checks.
- **Done when.** A performance recording shows no per-frame attribute writes on `.ealdholt-world`.

### L-24 · P2 · World assembly is one long synchronous chain after the model parses

- **Evidence (read; length suspected).** No awaits between the builders at `village-view.ts:1276-1363`,
  `1437-1524` and `1569-1682`, including `prepareVegetationMips()` (622-679) and one `createVegetationCellHlod`
  per plant cell (1665-1668).
- **What the player sees.** Probably multi-second freezes during loading; `docs/legacy/PERFORMANCE.md` allows
  200 ms.
- **Fix.** Yield between steps and recheck `disposed`. Move the pure buffer builders to a worker.
- **Done when.** A `longtask` observer during entry reports nothing over 200 ms.

### L-25 · P2 · A full queue becomes a permanent failure

- **Evidence (read; trigger suspected).** `world-preparation-queue.ts:22-24` rejects when 64 jobs are queued.
  `MG/aethelgard/terrain-stream.ts:168-171` then marks the source failed for good.
  `MG/aethelgard/vegetation-cell-hlod.ts:174` sets `status = 'error'`, so the cell keeps full-detail geometry.
- **Fix.** Treat this rejection as retryable with a back-off, as `voxel-gi.ts:85` already does.
- **Done when.** With `maximumJobs` lowered in a test, cells and terrain recover.

### L-26 · P2 · A throw in the village frame loop freezes the world with no message

- **Evidence (read).** `village-view.ts:813-1018` has no try/catch. A throw leaves the frame handle at 0 with no
  reschedule and no `onError`. `gpuFrame.submitted()` and `woodlandVisibility.update` throw by design.
- **Fix.** Wrap the frame body and call `options.onError()`.
- **Done when.** A throw injected in `update` shows the error panel.

### L-27 · P3 · Allocations in the frame path

- **Evidence (read and measured).** `cullPlants` uses `filter`, `map`, `sort`, `flatMap` and `new Set` each frame
  (`village-view.ts:694-719`). `voxel-gi.ts:150,157,162` allocates a lighting object and runs two stringifies per
  frame. `regional-rocks.ts:38` creates 4,096 `subarray` views per tick (0.25 ms measured). Every plant cell's
  simplified model is updated each frame, visible or not (`village-view.ts:906`).
- **Fix.** Reuse scratch arrays, compare numeric signatures, skip culled cells.

## Checked and found sound

- No synchronous GPU waits on the frame path.
- Every worker is terminated on dispose or abort.
- The bake cache validates digests and evicts in a transaction; the vegetation pool and terrain residency are
  bounded in bytes.
- Village `dispose()` waits for the queue to idle before releasing the renderer and its context.
- Woodland visibility and tree simplification upload instance data only when membership changes; rain is animated
  on the GPU.
- Bannerhold: the build runs in a worker, textures decode off the main thread, shaders compile before the reveal,
  post-processing is off on Low, the pixel ratio is capped per preset, and the old world is disposed on rebuild.

## Not covered

- `SH/worlds/**` (about 106,000 lines of vendored source worlds) and the builders under `SH/environment/**` beyond
  `quality.ts`.
- Character runtime: `crowd-residents.ts`, `household-residents.ts` and `SH/aethelgard/characters/*` were skimmed
  only.
- Most of `LegacyScreen.tsx`, the panels and the CSS.
- Any run-time measurement: no browser, no GPU timings, no private village model.
