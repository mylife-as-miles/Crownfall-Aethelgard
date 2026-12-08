# Audit detail: Quest app (`main-game-vr/`)

Part of `docs/GAME_AUDIT_FIX_PLAN.md`. Severity and evidence labels are defined there.

Short names used below:

- `SYS` = `main-game-vr/src/crownfall-system.ts`
- `NM` = `main-game-vr/node_modules`

Line numbers are for commit `d04073b`.

**No headset was available.** Every frame-time and memory claim here comes from reading code and measuring files.
Each one needs confirming on a Quest before and after the fix. Read the scoped instructions and skills in
`main-game-vr/` before changing this app, and keep the desktop menu in step.

## P1

### Q-01 · A failed Enter VR or Exit VR shows nothing

- **Evidence (read, re-checked).** `SYS:976`: `try { await this.world.launchXR(); }`. `SYS:985`:
  `try { await this.world.exitXR(); }`. IWSDK declares both as returning `void`
  (`NM/@iwsdk/core/dist/ecs/world.d.ts:148,153`) and logs the rejection itself
  (`NM/@iwsdk/core/dist/init/xr.js:313,321`). `main-game-vr/iwsdk.config.json:16-17` sets hand tracking to
  `"required": true`.
- **What the player sees.** If the session is refused (permission denied, or a browser without hand tracking),
  nothing is thrown. The "VR could not start…" message at `SYS:977` never shows and Enter VR does nothing.
- **On exit.** `dispatch({type:'exit'})` (`SYS:997`) runs before the session has ended, and the "Exit did not
  finish" branch (`SYS:986-996`) cannot be reached. `exit()` has no `finally`: a throw in `showcase.suspend()` or
  `render()` leaves `exiting = true` for good, with audio suspended and Exit ignored (`SYS:981`).
- **Fix.** After `launchXR()`, wait until `world.sessionRequestPending` is false and report failure when there is
  no `world.xrSession`. For exit, `await this.world.xrSession?.end()` inside try/finally. Consider making hand
  tracking optional.
- **Done when.** A unit test with a stub world whose `launchXR` starts no session shows the failure message. In
  the emulator, a rejected session writes the message to `#quest-status`.

### Q-02 · Losing hand tracking pauses films, and a controller user cannot resume

- **Evidence (read, re-checked).** `SYS:968`: with no hand tracked for 750 ms and the visit not paused, the app
  dispatches `pause`. Resume is hidden and refused without a tracked hand (`SYS:466`, `SYS:266`). `source.hand` is
  undefined for a controller (`SYS:960`).
- **What the player sees, films.** The opening (241 s), the prologue (356 s) and the credits (182 s) pause whenever
  both hands rest out of view for 0.75 s. The viewer has to raise a hand and pinch Resume each time.
- **What the player sees, controllers.** A player who pressed Enter VR with a controller is paused 750 ms later
  with no Resume button. Settings calls controllers "Optional".
- **Decision needed.** The app is hands-first by design. The creator decides whether films should pause on lost
  tracking and whether a controller may resume.
- **Fix (proposed).** Do not auto-pause while a film is playing (`openingFilmIsOpen`, `questCreditsFilmShown`), or
  use a much longer grace period there. Treat a tracked controller as valid input for Resume.
- **Done when.** In the emulator with hands hidden, the opening plays through. With controllers only, the visit is
  usable.

### Q-03 · Menu art is 29 separate 2048-pixel textures, about 272 MB of GPU memory

- **Evidence (read and measured).** `NM/@pmndrs/uikit/dist/components/image.js:202,216` creates a texture per
  `<img>` with its own `TextureLoader.loadAsync`; three's cache is off. `main-game-vr/public/ui/menu.uikitml` has
  86 `<img>` elements, 29 of them raster: `card-new` ×8, `card-resume` ×6, `card-load` ×5, `card-browse` ×6 and
  `herald-board` at 2048×1143; `my-legacy` at 1529×2048; `chronicles-map` at 2048×1529.
- **What it costs.** 272 MB once every view has been shown, 363 MB with mip levels. Chapters alone uploads 14
  images of 9.4 MB each the first time it opens inside VR. `Visit_Image` reloads a 2048 image on each step
  (`SYS:455`). The art is drawn at about 320–815 pixels on a Quest 3, so it is 3 to 8 times oversized.
- **Fix.** Generate Quest-size copies (1024 pixels wide or less) in `scripts/sync-menu-assets.mjs`. Load each
  unique image once through `AssetManager.loadTexture` and pass the texture as `src`, as
  `main-game-vr/src/legacy/legacy-experience.ts:223` already does.
- **Done when.** `renderer.info.memory.textures` falls, and opening Chapters on a headset does not drop frames.

### Q-04 · The film texture is uploaded on every headset frame instead of every film frame

- **Evidence (read, re-checked).** `SYS:700`:
  `if (video.readyState >= 2 && video.currentTime !== film.frameTime) { …; film.texture.needsUpdate = true; }`.
  `currentTime` is a continuous clock, so it differs on every rendered frame. This overrides three's own
  per-video-frame gating in `VideoTexture`.
- **What it costs (not measured).** 72–90 uploads a second of a 24 fps film, at 1280×720 or 1920×1080, during the
  first thing a new player sees.
- **Fix.** Where `requestVideoFrameCallback` exists, leave `needsUpdate` to `VideoTexture`. Otherwise compare
  `Math.floor(video.currentTime * framesPerSecond)`.
- **Done when.** On a headset, `film.texture.version` rises about 24 times a second.

## P2

### Q-05 · My Legacy allocates on every frame inside `update()`

- **Evidence (read).** `main-game-vr/src/legacy/environment/environment.ts:464` calls
  `this.exploration.getSnapshot()` each frame in a method commented "Allocation-free". The same call is at
  `main-game-vr/src/legacy/worlds/source-environment.ts:94`, which also pushes and shifts an array each frame.
  `shared/legacy/exploration/controller.ts:64-70` builds an array, four objects and spreads on each call.
- **What it costs.** 15–25 objects per frame while My Legacy is open, so periodic garbage-collection pauses.
- **Fix.** Cache the snapshot in `SceneExplorationController` and invalidate it in `publish()` and the setters.
  Use a ring buffer as `environment.ts:459-461` does.
- **Done when.** An allocation profile with My Legacy open is flat.

### Q-06 · The sorcerer and atmosphere keep animating behind films and dialogs

- **Evidence (read).** `SYS:470` dims the scene to 0.8 for a dialog, pause or film. `SYS:1066-1074` stops the
  animation only for `paused || archive`. The backdrop is a full-view wash, a blended aura, motes and a full-view
  veil (`main-game-vr/src/scene-assets/atmosphere.scene-asset.ts:141-173`).
- **What it costs.** An 80,910-triangle, 142-joint skinned figure and three or four blended full-view layers are
  drawn at 20% visibility while a video decodes and uploads.
- **Fix.** While a film shows, set `heroAnchor.visible = false` and hide the aura and motes. Stop the animation
  under a dialog.
- **Done when.** GPU frame time during the opening falls on a headset.

### Q-07 · The end-credits film is 1920×1080 on a screen about 48° wide

- **Evidence (read).** `shared/menu/credits-film.ts:13-14` sets 1920×1080. `main-game-vr/src/ui-contract.ts:121-122`
  documents a 1.34 m, 48° screen, which is about 1,000–1,200 display pixels across.
- **What it costs.** 2.25 times the upload size of the 720p films with no visible gain. It compounds Q-04.
- **Fix.** Add a 1280×720 Quest encode in the asset sync, with its own provenance record so `check:sync` still
  passes.
- **Done when.** Frame time during the credits matches the other films on a headset.

### Q-08 · The hand-tracking poll allocates every frame, and each tracking change redraws the whole menu

- **Evidence (read).** `SYS:959-961` iterates the input sources and asks for a joint pose each frame.
  `SYS:965-967` calls `this.render()` when tracking changes.
- **What it costs.** Two pose objects and an iterator per frame. A hand entering or leaving view triggers about
  250 `setProperties` calls and 55 `setValue` calls.
- **Fix.** Poll about ten times a second (the threshold is 750 ms). On a change update only `Status_Hint`,
  `Status_Tracking`, `Btn_Resume` and the state component.
- **Done when.** The emulator's allocation timeline is flat with hands still.

### Q-09 · The sorcerer model is heavy for a menu backdrop

- **Evidence (measured).** `main-game-vr/public/models/crownfall-sorcerer.glb` (4.22 MB): 80,910 triangles, 71,921
  vertices, 142 joints, a double-sided material, three 2048² WebP maps (50 MB decoded, 67 MB with mip levels) and
  three clips of which only Idle plays (`SYS:1026`). `public/` holds no KTX2 files.
- **Fix.** A Quest copy with the unused clips stripped, normal and roughness maps at 1024, and KTX2 textures. KTX2
  needs the transcoder hosted locally; the default path is unpkg
  (`NM/@iwsdk/core/dist/asset/loaders/gltf-loader.js:31,50`).
- **Done when.** `renderer.info` and frame time improve on a headset.

### Q-10 · Most of the deployed weight is files the Quest app never requests

- **Evidence (measured).** `main-game-vr/public` is 276 MB: `assets` 182 MB (of which `assets/legacy` 178 MB),
  `video` 65 MB, `audio` 23 MB, `models` 4.1 MB. `assets/legacy/environment/aethelgard` is 175 MB and includes
  `*-desktop*` models of 6.7–13.7 MB. Production code reads only `assets/legacy/environment/textures/` (3.5 MB;
  `main-game-vr/src/legacy/environment/constants.ts:6`). `SYS:99-101` imports the village preview behind a run-time
  test, so the build emits a development-only chunk of about 1 MB.
- **Fix.** Filter `scripts/sync-legacy-environment-assets.mjs` to Quest files. Guard the import with
  `import.meta.env.DEV &&`. Gate the five `ealdholt-regional-*` entries in `main-game-vr/src/assets.ts:29-33`.
- **Done when.** `du -sh main-game-vr/dist` after a build is about 100 MB.

### Q-11 · Fonts are converted to atlases on every cold start, before the first frame

- **Evidence (read; cost not measured).** `menu.uikitml` declares four Barlow weights.
  `NM/@iwsdk/core/dist/ui/uikitml.js` `preloadTTFFonts` awaits each in turn.
  `NM/@pmndrs/uikit/dist/loaders/ttf.js:50-56` generates them in a wasm worker with no stored cache.
- **What it costs.** Four downloads (332 kB) and four atlas generations on the Quest's processor at each launch.
- **Fix.** Pre-bake the atlases at build time or cache them in IndexedDB. Weights 300 and 500 are used by two
  rules and one rule; folding them into 400 and 600 halves the work.
- **Done when.** `main-game-vr/scripts/measure-launch.ts` and a headset both show a shorter start.

### Q-12 · The first view of the Showcase stage probably drops frames

- **Evidence (read; suspected).** `main-game-vr/src/scene-assets/showcase.scene-asset.ts:19` builds everything
  synchronously. Line 24 gives each of ten materials its own program key, so ten shaders compile on first draw.
  There is no `compileAsync`, unlike `main-game-vr/src/legacy/worlds/source-environment.ts:83`.
- **Fix.** `await renderer.compileAsync(root, camera, scene)` while "Preparing Showcase…" shows. Instance the
  pieces by type.
- **Done when.** The frame timeline on a headset shows no long frame when Battles first opens.

## P3

### Q-13 · A failed Showcase download un-pauses the visit from any screen

- **Evidence (read).** `SYS:522`: `if (this.state.paused) this.dispatch({ type: 'pause-home' });`. The My Legacy
  handler checks the route first (`SYS:583`).
- **Fix.** Act only when `questShowcaseRoute(this.state) !== null`. Add a case to `quest-state.test.ts`.

### Q-14 · The Chronicles chunk has no retry and fails silently

- **Evidence (read).** `main-game-vr/src/chronicles/archive-controller.ts:233` imports the runtime with a silent
  `.catch` at `:242`. Showcase and My Legacy use `RetryableModuleImport` because a browser keeps a failed module
  URL (`main-game-vr/src/retryable-import.ts:1`).
- **Fix.** Use `RetryableModuleImport` and log the error.

### Q-15 · Errors are swallowed without a log

- **Evidence (read).** `main-game-vr/src/index.ts:17` (boot failure), `SYS:1036` (sorcerer load), `SYS:977`.
- **Fix.** `console.error` in each, so a headset failure leaves a trace.

### Q-16 · Every press runs two or three full menu redraws

- **Evidence (read).** `SYS:223-227`, `SYS:832-836` and `SYS:844`. `text()` and `display()` (`SYS:310-311`) always
  call `setProperties`. `syncAudio()` (`SYS:770-773`) triggers `writeState()` (`SYS:807`).
- **Fix.** Cache the last value per element, as `main-game-vr/src/legacy/legacy-experience.ts:935-946` does. Redraw
  once per press.

### Q-17 · The view transition animates a layout property each frame

- **Evidence (read; suspected cost).** `SYS:148-155` builds tables of `positionLeft`; `SYS:1050-1051` applies them
  each frame for 0.24 s.
- **Fix.** Animate a transform instead. Confirm on a headset.

### Q-18 · The Showcase panel allocates on every snapshot and hover

- **Evidence (read).** `main-game-vr/src/showcase/showcase-experience.ts:209`, `:249`
  (`new Date(...).toLocaleDateString('en-GB')`), `:117-121`.
- **Fix.** Hoist the id list, cache the formatted date per entry, cache control state.

### Q-19 · IWSDK walks the whole scene every frame to find panels

- **Evidence (read; SDK code).** `NM/@iwsdk/core/dist/ui/ui.js:61-68`. The menu has 576 UIKit elements; My Legacy
  adds about 650 that stay attached.
- **Fix.** Report it upstream. Dispose the My Legacy panels on leaving if a headset profile shows a cost.

### Q-20 · The development harness can be reached in production

- **Evidence (read).** `main-game-vr/src/index.ts:7-8,13`: `?legacyEnvironment` registers the harness instead of
  the menu, and the build contains its chunk.
- **Fix.** Guard it with `import.meta.env.DEV`.

### Q-21 · A failed film open leaves a video loading

- **Evidence (read).** `SYS:673-681` only removes the element. If a step after `new CreditsFilmPlayer` throws, the
  player is never disposed and the detached element keeps buffering up to 31.6 MB.
- **Fix.** Call `player?.dispose()` in the catch.

### Q-22 · The village preview allocates in its frame loop (development-only)

- **Evidence (read).** `main-game-vr/src/legacy/aethelgard/regional-forest.ts:110-130` and
  `terrain-stream.ts:189-190`.
- **Fix.** Fix with the desktop village items (L-14, L-27) before the village ships.

## Checked and found sound

- Project rules: no `destroy()`, no direct `three` import, no raw model or texture loaders, no signal `.value`
  reads in the menu's `update()`. Every listener in `CrownfallMenuSystem.init` has a teardown.
- Menu `update()` allocates nothing in XR apart from Q-08.
- Chronicles: allocation-free frame paths, a 3 ms sliced build and full GPU release on close.
- Bannerhold environment: clean frame path apart from Q-05; uploads staged through `AssetManager`.
- Films and audio: `closeFilm` releases the audio route, texture, entity and element. The soundtrack uses one
  streaming element with `preload='none'`.
- `quest-state.ts`: dialogs cannot stack, the films are mutually exclusive, and pause gating is consistent apart
  from Q-02 and Q-13.
- Rendering setup: shadows off, multiview on, largest texture 2048, no source maps in the build.
- Start-up code: 2.74 MB is preloaded; Showcase, My Legacy and the archive are separate lazy chunks.
- Tests: 1,031 of 1,031 pass. The old "Nonmanifold coastal transition" failure no longer reproduces.

## Not reached

- `legacy-view-model.ts`, `legacy-flow.ts` and `legacy-staging.ts` internals.
- Most of `legacy/aethelgard` (development-only).
- The main-thread cost of building a source world during XR.
- Pointer raycast cost over hidden UIKit elements.
- Any real frame, memory or cold-start measurement on a Quest.
