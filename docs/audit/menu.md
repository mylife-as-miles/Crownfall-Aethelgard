# Audit detail: desktop menu shell

Part of `docs/GAME_AUDIT_FIX_PLAN.md`. Severity and evidence labels are defined there.

Short names used below: `MG` = `main game`, `SH` = `shared`. Line numbers are for commit `d04073b`.

No finding here was run in a browser by the reviewer. Performance findings come from reading the code and
measuring files. The runtime probe covered the menu only for bytes, draw calls and contexts.

Remember the project rule: a change to shared content or behaviour must reach the Quest menu too.

## P2

### U-01 · Menu sound may stay off for the session if the first input is Esc or a gamepad button

- **Evidence (suspected; code path read and re-checked).** `SH/menu/audio.ts:193`: `if (this.unlocking) return
  this.unlocking;`. The latch clears only when `context.resume()` settles (`:228-234`). Two callers are not user
  gestures: the Esc key handler (`MG/src/useMenuAudio.ts:42-47`) and the gamepad poll (`MG/src/App.tsx:588,600,625`).
  A browser leaves `resume()` pending when there has been no gesture. Every later real click would then get the
  stuck promise and never call `resume()` again.
- **Not confirmed.** A browser test (Esc first, then clicks) ended with sound running, because automated key
  presses count as a user gesture. A browser may also start a suspended context when a sound source starts after a
  real gesture. Test this by hand: reload, press only Esc to skip the opening, then click, and read
  `main[data-audio-state]`.
- **Fix.** When `unlocking` is set and the context is still suspended, call `context.resume()` and `sync(true)`
  again inside the new gesture. Or do not latch on a pending resume. The unit test at `SH/menu/audio.test.ts:186-190`
  models a blocked resume as a rejection only; add a never-settling case.
- **Done when.** A unit test with a first `resume()` that never settles unlocks on the second call.

### U-02 · An unguarded `navigator.getGamepads()` can blank the page

- **Evidence (read, re-checked).** `MG/src/App.tsx:47-62` (`standardGamepad`, `anyGamepadConnected`) call
  `navigator.getGamepads?.()` with no try/catch. They run as a state initialiser (`:152`) and in the mount effect
  (`:549-550`). `MG/src/InputDiagram.tsx:8-10` already wraps the same call.
- **What the player sees.** Where the gamepad permission is denied (a `Permissions-Policy: gamepad=()` header, or
  a cross-origin frame without `allow="gamepad"`), the call throws during the first render. With no boundary above
  it (U-03) the page is blank.
- **Fix.** try/catch in both helpers, returning `null` and `false`.
- **Done when.** The preview served with `Permissions-Policy: gamepad=()` shows the menu.

### U-03 · There is no error boundary at the root

- **Evidence (read).** `MG/src/main.tsx:16-20` renders `<App />` bare. The only boundaries are `ShowcaseBoundary`
  (`MG/src/App.tsx:765,776`) and My Legacy's own.
- **What the player sees.** A throw anywhere in App, Home, Chapters, Settings, Chronicles, the films or the stage
  unmounts everything. The boot markup is already gone, so the player sees an empty dark page.
- **Fix.** A top-level boundary with a "Reload" screen. The Quest app needs its own honest equivalent (see Q-15).
- **Done when.** A throw injected in `HomeGrid` in development shows the reload screen.

### U-04 · The sorcerer and motes render every frame behind blurred screens and the loader

- **Evidence (read).** `suspended` at `MG/src/App.tsx:727,729` does not include `detailScreenOpen`, `panel` or
  boot. `MG/src/styles.css:179-183` puts `filter: blur(14px) brightness(.42)` on the stage layers, and
  `MG/src/MenuDialog.css:35-37` uses `backdrop-filter: blur(16px)`. The default `frameLimit` is 0
  (`MG/src/settings-types.ts:35`), which means the display's refresh rate.
- **What it costs.** On every Settings detail page, on Chapters and behind any dialog, two full-stage WebGL
  canvases update each frame, so the blur is recomputed each frame. The motes also run under the loading screen.
- **Fix.** A "frozen" mode for `detailScreenOpen || panel || boot.visible`: stop the animation frame and keep the
  last frame on screen. Consider a 60 fps default for the menu.
- **Done when.** A performance recording on Settings → Video shows no WebGL frames while the page is still.

### U-05 · About 9 MB must arrive before the menu shows

- **Evidence (measured).** Runtime probe: 42 requests and 9.05 MiB to the first menu frame: sorcerer model 4.02,
  images 2.7, video 1.23, fonts 0.55, JavaScript 0.34 (compressed), wasm 0.18. `MG/src/useBootLoading.ts:4-14`
  waits for all of it, with a "continue" escape after 12 s.
- **Detail.** 1.37 MB of the images are not needed for the first screen (my-legacy, herald-board, chronicles-map,
  creature.webp). The model carries three 2048² textures (2.49 MB) and three clips, of which only Idle plays
  (`MG/src/CreatureStage.tsx:345-347`). Card art is 2048×1143 for a slot of about 295×447 CSS pixels at 1080p. The
  seven Barlow fonts are TTF.
- **Fix.** Gate boot only on first-screen art and the model. WOFF2 fonts. Strip the unused clips. 1024² model
  textures. Smaller card variants. The Quest copies are generated from these files, so check `npm run check:sync`.
- **Done when.** The probe's first step shows about 5 MiB or less.

### U-06 · An opening that starts in a hidden tab sticks on "Starting the film…"

- **Evidence (read).** `MG/src/OpeningFilm.tsx:70-83` evaluates `openingFilmPlayback(state, document.hidden)` only
  when `state` changes. The visibility listener at `:60` only dispatches `pause` on hide.
- **What the player sees.** Click during loading, switch tab, let boot finish in the background, come back: a
  black screen until A or Space is pressed twice, or Skip.
- **Fix.** Track visibility in component state and add it to the effect's dependencies, or dispatch `pause` when
  the film opens hidden so the screen shows "Paused / Resume".
- **Done when.** The scenario above shows the film or a Resume prompt on return.

### U-07 · Some asset URLs start at the site root although the build uses a relative base

- **Evidence (read, re-checked).** `MG/vite.config.ts:11` sets `base: "./"`. `MG/src/LoadingScreen.tsx:51` uses
  `src="/assets/environments/card-resume.webp"`. `SH/menu/content.ts:73,88,105,134-142` and
  `SH/chronicles/content.ts:25` use `/assets/...` too. Everything else goes through `import.meta.env.BASE_URL`,
  including the boot loader (`MG/src/useBootLoading.ts:46`).
- **What breaks.** Served under a sub-path such as `/crownfall/`, boot reports success and then Home, Chapters,
  the Showcase tiles, the loader art and the Chronicles map all fail to load.
- **Fix.** Resolve these through `BASE_URL` in the desktop adapter. Keep the shared content free of a leading
  slash, or resolve it per platform.
- **Done when.** `vite preview --base=/x/` shows every image.

### U-08 · Menu WebGL contexts are rebuilt on every return from a match and never force-released

- **Evidence (read; context counts measured).** `MG/src/App.tsx:723` passes `quality="low"` while in Chronicles or
  a match. That disposes the mote renderer (`MG/src/Atmosphere.tsx:154,262-271`) and builds a new one, with a
  shader compile, on every return. Toggling Ambient Motion does the same. The probe counted a new context each
  time the player came back from a match. `renderer.dispose()` is not followed by `forceContextLoss()` at
  `MG/src/Atmosphere.tsx:269`, `MG/src/CreatureStage.tsx:156` or `MG/src/showcase/ShowcaseStage.ts:79`.
- **What it costs.** Up to four live contexts at once (sorcerer, motes, My Legacy, and one of atlas, Showcase or
  match), plus dead ones waiting for garbage collection. Browsers evict the oldest context past a limit
  (suspected: it could be the menu's).
- **Fix.** Keep the mote renderer and suspend it. Call `forceContextLoss()` on real disposal.
- **Done when.** The probe shows two menu contexts for the whole session.

## P3

### U-09 · A failed opening or prologue closes silently and still counts as seen

- **Evidence (read).** `SH/menu/opening-film.ts:234-235` closes with `notice: 'failed'`, but the status is only
  read inside `MG/src/OpeningFilm.tsx:46`, which unmounts on close. `markOpeningSeen` still runs
  (`MG/src/App.tsx:375-378`).
- **What the player sees.** If the 31.6 MB prologue fails to load, Chapters flashes black and returns with no
  message. A failure on the first run downgrades every later start to the short titles.
- **Fix.** Show `opening.notice` on Chapters or the menu. Do not mark the opening seen on `failed`.

### U-10 · Each tick of a settings slider re-renders the whole app and writes storage

- **Evidence (read).** `MG/src/SettingsDetail.tsx:196` → `setPreferences` → `localStorage.setItem` at
  `MG/src/App.tsx:433-440`, plus two `JSON.stringify` calls each in
  `MG/src/play/match-audio-settings.ts:11-12` and `MG/src/useMenuAudio.ts:14-16`. App has no memoised children, so
  Atmosphere's 105 SVG paths re-render too.
- **Fix.** Debounce the write by about 250 ms. `memo` Atmosphere, CreatureStage and LegacyLayer.

### U-11 · A KTX2 loader and a wasm blob sit unused in the entry chunk and point at a third-party CDN

- **Evidence (read and measured).** `MG/src/CreatureStage.tsx:195-201` sets the transcoder path to
  `https://cdn.jsdelivr.net/npm/three@0.185.1/...`. The shipped model needs only WebP textures and Draco. The
  entry chunk holds a 38,976-character base64 wasm and the loader, about 60 kB of 404 kB.
- **Fix.** Remove it, or import it only when a `?model=` file needs KTX2 and use three's bundled transcoder.

### U-12 · The Draco worker and its wasm heap live for the whole session

- **Evidence (read).** `MG/src/CreatureStage.tsx:194,200` dispose the decoders only on unmount or retry.
- **Fix.** Dispose both right after the load succeeds or fails.

### U-13 · Gamepad Y on Credits opens a "Reset these settings?" dialog that does nothing

- **Evidence (read).** `MG/src/App.tsx:663-665` calls `detailRef.current?.reset()` for any category.
  `MG/src/SettingsDetail.tsx:152` always opens the dialog; `applyReset` (`:147-151`) has no credits branch.
- **Fix.** Make `reset()` do nothing when `category === "credits"`.

### U-14 · The gamepad poll unlocks audio every frame while a button is held; LB and RB auto-repeat

- **Evidence (read).** `MG/src/App.tsx:625` has no cooldown. `:666-670` has no held latch, so holding RB switches
  tab every 250 ms and mounts the lazy Showcase and its worker on each lap.
- **Fix.** Unlock only on a press edge. Add held latches for LB, RB and Y.

### U-15 · Focus is not placed when a lazy screen finishes loading

- **Evidence (read).** `MG/src/App.tsx:413` calls `showcaseRef.current?.focus()` while the fallback is still up,
  and nothing runs again after the chunk arrives. For `screen === "match"`, the key handler (`:453`) and the pad
  poll (`:561`) return early, so the error screen's buttons are reachable by mouse or Tab only.
- **Fix.** Focus on Showcase mount. Focus the boundary's Back button when it renders.

### U-16 · Showcase import: choosing the same file twice does nothing

- **Evidence (read).** The file input's `onChange` at `MG/src/Showcase.tsx:245` never clears `event.target.value`.
- **Fix.** Set `event.target.value = ""` after reading.

### U-17 · A failed match says "Showcase could not be opened"

- **Evidence (read).** `MG/src/App.tsx:765,776` use the same un-keyed `ShowcaseBoundary`. Its message is fixed at
  `MG/src/showcase/ShowcaseBoundary.tsx:10`.
- **Fix.** Add a `label` prop and distinct keys.

### U-18 · Two animations repaint every frame

- **Evidence (read).** `MG/src/effects/atmosphere.css:12-21,116` animates `stroke-dashoffset` on paths inside a
  blurred group (`MG/src/Atmosphere.tsx:281-303`), at Medium and High. `MG/src/LoadingScreen.css:64,68` rotates an
  SVG child inside a `drop-shadow` filter during boot. Neither property can run on the compositor.
- **Fix.** Bake the glow into the stroke, or animate a transform or opacity layer.

## Checked and found sound

- Lazy loading holds (measured). The entry chunk pulls only three, the model loader and menu code. Showcase, the
  match engine, My Legacy and the atlas are separate chunks. There is one copy of three.
- Media does not preload. No `<video>` exists until a film opens. The soundtrack uses `preload="none"`.
- Loops stop when they should: the sorcerer and motes pause for My Legacy, a match, Chronicles, films, Showcase
  sub-views and a hidden tab. The gamepad loop runs only with a pad connected and outside a match.
- Cleanup is correct in App effects, `useMenuAudio`, NowPlaying, InputDiagram, Chronicles, Showcase, MenuTransition
  and the film players.
- Dialogs: the double Esc path is idempotent; focus returns on close.
- Boot: per-asset 20 s timeouts, retry and the 12 s continue path. Preference normalisation and the
  storage-failure path.
- Replays: the pipeline validates PGN, runs in a worker that is terminated per job, and handles aborts and a
  corrupt archive.
- Runtime probe: no page errors and no failed requests across the menu and all tabs.

## Not reached

- `MG/src/chronicles/scene/atlas-*.ts` and `archive-*.ts`, `SH/showcase/stage-*.ts`, `SH/chronicles/archive/`, and
  most of `Showcase.css`, `Chronicles.css` and `SettingsDetail.css`.
- The cost of MenuTransition's exit snapshot on large screens.
- About 1 MB in `public/` (NotoSerif, GeistSerif, `card-host.webp`, `reference.jpg`) is not referenced by desktop
  or shared source. It may be a source for the Quest sync; this was not confirmed.
