# Crownfall Quest

The hands-first Meta Quest version of the approved Crownfall menu. It was created with `npm create @iwsdk@latest` and currently pins IWSDK `1.1.0-rc.2`. Node 24 is recommended; the package declares the SDK-supported Node ranges, starting at 20.19.

From the repository root:

```sh
npm run setup
npm run dev:quest
npm run build
npm run test:quest
npm run check:sync
```

`dev:quest` uses the IWSDK-managed server and browser. Its HTTPS endpoint is normally `https://localhost:8081/`; the CLI also reports network addresses for a headset on the same network. Use an HTTPS host for a production WebXR experience. No production deployment is performed by these scripts.

The setup helper skips the optional CUDA download used by IWSDK's development-reference helper; both app runtimes and CPU reference tooling remain available. Direct installation on Linux can use `ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci`.

## The hand-only visit

Native hand rays accept a deliberate pinch held for up to 5,000 ms, then released on the same target. `src/hand-selection-window.ts` configures the SDK's public ray-pointer click window only while that side's primary input is a hand; switching to a controller restores its original timing. The normal SDK hit test, release and click route remain responsible for activation. Holds longer than five seconds and releases away from the original target do not activate it. This production accessibility policy is independent of development rendering settings; physical Quest tracking and performance still require on-headset verification.

Open the page in a Quest browser, enable hand tracking and select Enter VR with the browser's hand pointer. No controller pairing is required. The immersive session requests hand tracking as a required feature; unsupported or denied entry leaves the browser preview and a retryable explanation.

The first visit explains pointing and pinching, and direct fingertip presses on nearby controls. Start a short three-arena visit or skip to the menu. Next and Previous are hand buttons; Finish creates a visibly distinct completion state. Home also offers Short visit so the moment can be replayed. Back returns to the menu, and Exit VR returns to the browser. There are no timed gates or artificial waiting periods, and the visit can finish well within ten minutes. The short visit remains an artwork/menu experience. Showcase separately runs local computer exhibitions, original 3D arena stages and device-local replay playback. Player mode launches, campaign progression, online duels and the playable game's match history remain unconnected.

All Home, Play, Showcase, chapter, settings and modal controls are native spatial UIKitML buttons. Their design follows the desktop1280×720 canvas: full artwork with the same focal crops, overlaid Barlow headings, original card/grid proportions, unboxed navigation, patterned settings tiles and borderless dialogs. The whole canvas scales uniformly in world space so compact35-unit rows remain hand-sized; controls do not become a different dashboard. Both `RayInteractable` and `PokeInteractable` are authored on the panel. Back, Pause, Recenter and Exit VR remain discoverable without a keyboard or controller. Covered actions are blocked while outgoing views briefly fade.

The menu stays in world space, rather than following every head movement. Recenter places the room in front of the current view without moving or tilting the viewer. Either hand works; the other hand may remain out of view. Losing both tracked hands or backgrounding the immersive session pauses and retains the current menu, dialog and visit step. Bring a hand back and select Resume. Explicit Exit and re-entry retain the in-memory place; completed onboarding and comfort preferences persist on this browser.

## The First Lesson

<!-- [vr-tutorial] -->
Play → First Lesson (offered by itself once, under the cards, with Not now) opens the packaged desktop match on a
scripted board inside this page, and the match takes the VR session as every Quest match does. Ten short steps, voiced by
George (the opening film's narrator) with subtitles in all six languages: look at the board, move a pawn to the glowing
square, take the rival's pawn (a real cinematic duel), move, resize and turn the world, open the palm menu (only once
vr-hands' hand menu exists), give a mate in one, then "Now, a real battle" continues as a normal Classic game in the same
session. A translucent ghost hand shows each gesture over the board first. Skip step and Skip lesson are always there.
Details, files and what was verified: [docs/first-lesson.md](../docs/first-lesson.md). Emulator runs only; nothing was
tried on a physical Quest.

## Lessons

Every part of the game has a short voiced lesson (`docs/lessons.md`). Each one is offered once, on the first visit, with
Show me or Not now, and can be replayed from Settings > General > Lessons.
- **On the Quest app's own screens** (`src/lessons/`), a caption plate shows George's words, the hands or controllers line,
  and Hear it again, Skip step and Skip lesson. The plate is drawn on a canvas, like the walk panel, so no glyph atlas is
  needed. It sits below the menu panel on the menu, and ahead and below eye level in My Legacy.
- **Welcome** plays on the menu. Its gates are the tabs opened and Chronicles pointed at.
- **House Ealdholt** plays in the full village: the near-hand tray, Eagle, and a perch; then, while the village offers
  its walk (`ealdholt-walk`), a teleport and the comfort vignette (a turn, or a comfort choice on the tray).
- My Legacy has no other lesson: where the village is not installed, none is offered there.
- **Embedded desktop screens** (Play setup, Chapters, Chronicles, Settings, the match) play their lessons through the
  desktop app's own host, drawn on the panel.
- Nothing here was tried on a physical Quest.

## Mixed Reality: play on your real table

Where the headset offers `immersive-ar` (Quest 3, 3S, Pro), the key art shows **Mixed Reality** beside Enter VR; it is
hidden where it is not offered. A WebXR session keeps its mode for its whole life and the match inherits the menu's
session (`shared/play/xr-session-lease.ts`), so the choice is made there, and remembered on this browser
(`shared/play/xr-display-mode.ts`, key `crownfall.xr.display-mode`; the in-panel Enter VR of the browser preview uses it).
Mixed Reality asks IWSDK for `immersive-ar` with hand tracking, hit-test, plane detection and anchors, all optional
(`src/play/mixed-reality.ts`), so controllers, or a headset without one of them, still open it. Every part reads the
session's `environmentBlendMode`: `alpha-blend` is Mixed Reality.

**The menu** floats in the room: IWSDK drops its sky dome and clears to transparent, and the menu's warm wash, spirit
aura and the sorcerer (who stands below the floor line behind the panel, hidden by the dome in VR) stand down; the
panel, its light motes and the dialogs' veil stay. Films keep their screen (it floats in the room, and the cinema veil
dims the room behind it). Showcase stages, Chronicles and My Legacy's village are not Mixed Reality yet: they draw their
own opaque worlds as in VR (the village keeps its own sky dome; the Showcase surround stands in the room).

**The match** (`web/src/scene/xr/mixed-reality/`, hooked into `SceneEngine` by small `[vr-mr]` blocks) draws only the
board, the figures and their effects over passthrough. The arena's look pipeline (HDR target, bloom, grade) writes an
opaque frame, so in Mixed Reality the engine draws the scene straight into the headset framebuffer instead: the baked
arena with its sky, panorama, lamps and fog stands down, the clear is transparent, tone mapping is ACES in the
materials (which leaves alpha alone), a plain studio environment replaces the arena's eclipse panorama for reflections,
and one warm room key from above (fixed in the room, not in the board) casts the figures' and the board's shadows onto
the real table through a `ShadowMaterial` catcher, with a soft contact shadow under the base. All of it is swapped in
for the draw and put back after it, so the desktop and VR frames are untouched. The match opening still plays on its
cinema screen, which then floats in the room.

**Placing the board.** When the match starts (after its opening), a footprint of light lies where the board will stand,
in the board's marker language: the frame in the `select` gold with an ivory core, the eight-by-eight grid faint inside
it, corner marks, a bright bar on the player's side, and under it the board's size ("0.80 m across") and what to do. It
follows the hand's or controller's ray over real horizontal surfaces (hit-test), else detected planes (which also give
the table's size: the first board fits the table's narrower side, 0.4 to 1.4 m), else a stand-in table in front at
table height (dashed frame, "No table found"). A pinch or a trigger places it, its centre on the point, facing the
player (the far side for a player on Black), its base on the surface. A WebXR anchor keeps it where it is when the player
recentres. **Move board** on the match HUD places it again (the action is ready for vr-hands' hand menu,
`moveBoardAction`/`offerMoveBoard`), and Reset view brings it back to where it was placed. The next match in the same
session stands on the same table without placing.

**On the table.** One hand (a pinch off the squares, or a trigger) slides the board along the table; two hands resize
it (0.4 to 1.4 m across) and turn it about its centre; the right stick resizes and snap-turns it, the left stick slides
it. A pinch at a figure still carries it, a ray pinch on a square still plays, and the HUD's flip turns the board on the
spot. The HUD rides just beyond the board's far edge, turned to the player. A detected table pulls the board to its
middle and lines it up with its edges (two players at one table land on the same spot; notes for co-located online play
are in the vr-mr hand-back).

**Real hands in front.** Mixed Reality also asks for depth sensing (GPU, float32, optional). Where the headset gives it
(Quest 3 and Pro; Quest 3S has no depth sensor) the board's frame is drawn into a two-eye target and composited per eye,
faded softly where the room's depth is nearer than the board (nine depth taps, a 1.5 cm band; anything within 2.5 cm
behind a real surface still shows, so the board's base and shadows on the table stay). No material is changed, so every
figure, effect and marker is covered. Without depth the board is drawn over the room unoccluded.

**Cost.** Mixed Reality drops the arena (most of the frame's triangles and draw calls), its bloom and grade passes; it
adds one 1024 shadow map (512 on Low) for the figures and the board, two quads on the table, the footprint's two draws
while placing, and with depth one target and a full-screen pass per eye (the VR look already draws through such a target).
Nothing is allocated per frame once the board is placed and still.

**Verified in emulation only** (no physical Quest was used): the desktop match in Playwright's Chromium with IWER as a
Quest 3 in `immersive-ar` (alpha-blend, hands), over a scratch synthetic room (IWER's own synthetic-environment package is
not installed in the desktop app; the harness implements its interface: a drawn room as passthrough, a table and the
floor as detected planes, hit-test and a depth image that includes the emulated hands). Shown there: Enter MR beside
Enter VR; the footprint fitted to the table (0.75 m on a 0.85 m deep table) with its size and hint; the board placed over
passthrough, base on the table, figures casting shadows; two-hand resizing (0.75 to 1.06 m); e4, d5 and exd5 played by
pinching figures and carrying them (the hand's pinch over the board), and the capture duel fought on the table; the
dashed stand-in footprint with no hit-test and no planes; soft occlusion by the emulated hands; and the same pose in
`immersive-vr` drawing the arena as before. IWSDK's own development runtime (its IWER build with the synthetic
environment module and recorded rooms) also runs under the desktop match in the harness: in its sunlit living room the
footprint settles on the round dining table (0.80 m), the board stands on it, the real vase on the table hides the board
behind it through the room's depth image, and two hands resize it to 1.11 m. The emulator harness forces an alpha channel on the page's WebGL canvas so the browser
composites the room under it (a Quest's compositor always has the layer's alpha). Still to check on a headset: hit-test
and plane quality on real tables, anchor stability across recentring, the depth format the browser grants and the
occlusion's look, frame rate, and comfort.

## Showcase

AI Battles prepares a legal local computer exhibition with hand controls for play/pause, previous/next move, start/end, five timeline stops, speed, arena choice, saving and a new exhibition. Arenas selects among four original artwork-inspired stages. Match Replays opens the device-local archive, with paging, archive reload and cancellable deletion. No controller, typing or file picker is required for these flows; desktop file import/export is a separate platform adaptation. The stationary display never moves the viewer. Pause, hidden sessions and Exit halt playback; Resume keeps the position and leaves playback paused until selected. Ambient motion off removes cosmetic motion while explicit playback still advances.

Showcase uses its own lazy-loaded rules and storage, isolated from player chess and My Legacy. It is a bounded exhibition heuristic rather than a competitive engine. See [runtime limits](../shared/showcase/README.md) and [original stage provenance](../shared/showcase/STAGE.md). Software XR evidence does not establish physical headset comfort, tracking or frame rate.

## Online Duel

Play → Online Duel opens the desktop app's online lobby on the menu panel, as Classic and Local Duel open the desktop
match setup there (`src/play/desktop-screen-panel.ts`, ray, pinch or fingertip): Create room shows the five-letter code
large; Join room has a letter keypad whose keys are 6.8% of the panel's width (13 cm on the default panel, about 4
degrees at the farthest Menu Distance; `main game/src/play/online/keypad.test.ts` holds them to the 3-degree and 3.5 cm
gates); the name is chosen from a list, so no keyboard is needed. The match then takes the session as any match does,
with the online panel in the HUD. The card opens only where the build offers online play (`src/play/online-availability.ts`:
the two `VITE_CROWNFALL_ONLINE_*` settings in both apps' `.env.local`, or the local transport in a development build,
passed to the embedded production desktop bundle as `onlineLocal=1`); elsewhere it keeps its "Unavailable in this build"
dialog. Protocol, provisioning and cost: [`docs/online-play.md`](../docs/online-play.md). Not yet run in the IWSDK
runtime (it needs the packaged desktop build) and not on a headset.

## Quest settings

The six categories retain Crownfall's labels but use headset-appropriate controls. General changes ambient motion, visible hand hints and panel contrast. Controls includes working Pause, Recenter and Exit actions; Input reports actual current wrist tracking. Video offers render quality, larger menu/text sizes, menu distance, menu height and seated/standing placement; distance and height also place My Legacy's reading panel. Headset resolution and frame timing stay managed by the immersive session; desktop frame caps and fullscreen controls are not applied to VR. Render quality changes effects complexity, preview resolution and headset foveation where supported. Credits identifies the supplied assets and SDK.

Audio uses the same gesture-unlocked Web Audio graph as desktop: original procedural ambience and menu feedback, master volume, independent music/effects toggles and levels, and Test Sound. **3D Sound** (shared with desktop, on by default) places a match's sounds around your head with the browser's HRTF; the match itself runs in the desktop Play app, whose mixer follows the head pose in VR ([how](../web/sound-design/rooms/README.md)). There are no external recordings. Pause, visibility loss and Exit silence playback. Browser/headset audio output remains system-managed; unsupported playback is labelled rather than offering a fake test action.

Preferences apply immediately and save automatically under a separate Quest storage key. A failed write shows "This visit only"; the General save row retries without discarding live changes. Native arrows decrease/increase values, volume clamps at 0/100, and Reset defaults asks for confirmation before resetting only the current page. Information-only pages have no reset or adjustment arrows. `node scripts/verify-settings.mjs` exercises the settings through active emulated hands and restores the original preferences; `npm run test:settings` at the repository root covers shared audio and desktop preference migration.

Fresh results are in [settings-functional/verification.json](artifacts/settings-functional/verification.json), with the original runs retained. The result combines completed native input groups with explicit Exit postconditions: the SDK rejected the last hand-command acknowledgement after Exit had already ended XR. Session, application, audio and browser-success state confirm the exit. Native inactive-channel gain readings are not treated as sound meters; the shared engine's silence is measured by the desktop analyser. The [current settings sheet](artifacts/ui-runtime-review.jpg) is a compact layout check, not physical-headset or fine-text certification.

The real sorcerer loads lazily through IWSDK's `AssetManager`, after the menu is usable. Its named Idle loops at authored speed. The warm background wash, teal/gold shader motes, aura and light palette follow desktop. Quality changes particle density; pausing/reduced motion freeze their clock and the rig. Model failure leaves the menu operational and exposes Retry creature. The existing local Draco decoders are remapped through the public loading manager.

## My Legacy

Home → My Legacy opens the immersive Legacy destination as its own place (the `legacy` route), not an information dialog. While it is shown the menu panel, the sorcerer and the menu atmosphere are hidden and stop updating; Return to Home restores them. Chess matches are not connected to My Legacy in this build: accepting a challenge records the acceptance and shows "Awaiting the board", and no match result is ever invented.

**Lazy by design.** Nothing of My Legacy loads before Home is interactive. `src/crownfall-system.ts` only holds a type import; the first time the `legacy` route opens it `import()`s `src/legacy/legacy-experience.ts` (its own chunk, with the shared Legacy domain and content), and `QuestLegacyExperience.create` instantiates the two panel documents from their `priority: 'lazy'` manifest entries (`src/legacy/legacy-manifest.ts`, kept free of Legacy code so the asset manifest stays small) under the scene-authored `legacy-anchor`. While that happens Home stays in view with "Preparing My Legacy..." on its status line; a failure returns to Home with an honest status line, and choosing My Legacy again retries. The production startup chunk contains no Legacy code or copy, and `performance` marks (`crownfall:menu-ready`, `crownfall:legacy-requested`, `crownfall:legacy-ready`) make both costs measurable. `node_modules/.bin/tsx scripts/measure-launch.ts --variant lazy=dist [--variant none=<dist>]` measures Home launch-to-interactive for built variants with and without a stored banner, and lists any Legacy request made before entry.

**Staging.** The scene-authored `legacy-anchor` is placed at the viewer's eye, facing where the menu faces. Recenter repositions it, and the menu, in front of the current view; the viewer is never moved or rotated. The environment is created on first entry and parented under that anchor. `src/legacy/legacy-staging.ts` places the reading panel at the environment's published `panelAnchors.primary` (the stand-in puts its centre about 4 degrees below eye level at 1.4 m, like the Home menu), moved along its line of sight by Menu Distance and up or down by Menu Height. Larger Text Size grows the panel about its centre; it rises only as far as it must to keep its bottom edge above the holding's landmarks, so a ray to its lowest controls never crosses a landmark, and a panel too tall to fit under +24 degrees steps back instead. The touch tray sits about 0.6 m from the eye, centred below the line of sight and below the holding's front edge, within reach of either hand whether seated or standing. Posture, render quality (including foveation) and reduced motion follow the existing Quest preferences.

**Environment seam.** `src/legacy/environment-provider.ts` discovers the environment workflow's `src/legacy/environment/createLegacyEnvironment.ts` with a lazy `import.meta.glob`. Until that module exists, or if it fails, gameplay's stand-in in `src/legacy/standin/` is used. The stand-in is a small, neutral diorama with four labelled landmark markers in one shallow arc (so a hand ray from either side reaches each without crossing another's pick volume), a gold marker above the landmark whose inspector is open, and a visible "Environment stand-in" caption. It is not the authored Bannerhold.

**Panels.** `scripts/generate-quest-legacy-ui.ts` builds `public/ui/legacy.uikitml` (the reading panel) and `public/ui/legacy-dock.uikitml` (the touch tray) from shared Legacy content and copy. Do not hand-edit them; Vite regenerates them and `npm run check:sync` fails when they are stale. The generator enforces comfort gates at each document's viewing distance: every control subtends at least 3 degrees (tray controls are also at least 3.5 cm for a fingertip) and no readable copy is below 15 units or 0.9 degrees. Text is mapped to the ASCII glyphs of the spatial font, so `·` reads as `/` and dashes read as `-`. UIKitML gives an empty `<span>` no text node, so every live text starts with a placeholder (class `lg-live`) that the runtime clears, and the generator rejects empty text spans. Controls are plain containers whose hover, selection and disabled looks are set from code (`src/legacy/legacy-button-style.ts`), so the generator also rejects `<button>` and `:hover`. Shared copy is shown whole: nothing on either panel is shortened to fit. The panels cover:

- founding: the four nations; quick name suggestions with Other names, plus an optional large-key keyboard; heraldry presets and per-element cycling with a live preview rasterized by the shared heraldry code; the confirmation with an optional motto (typed on the same keyboard, in sentence case); and the raising beat ("A banner is raised"), which waits for Continue rather than moving a reader on;
- the aftermath: at most two prominent messages, each shown whole, with Back (set aside for this visit) and Acknowledge, and a way back to it from the overview;
- the overview with the house crest and a landmark list as a hand alternative to pointing at the holding;
- the four landmark inspectors, which show the same shared data as desktop: the Banner Hall's arms, motto, standing, honours and both houses with their arms (Dissolve banner lives here, with its confirmation, and is replaced by the shared lock note in development previews); the Muster Grounds' representative ledger (banner, appointment, file, condition, captor or promotion, musters, captures, times taken), a visible empty place for a captive, and the house's side of the formation from the shared Muster formation, with the nomination of a member and an open file on its own view; the War Record's Conflicts, Unresolved matters and Ledger sections; and the Herald's Station notices, where a challenge states its wager as four short terms from the shared builder, repeated on Accept ("Awaiting the board" follows);
- the touch tray: Back and the current view's primary action, mirrored for fingertip use (a destructive confirmation is never mirrored), Return to Home, Recenter, Pause and Exit VR, plus a session line that says "Saved on this device" only when the banner on show is stored here.

**House Ealdholt: walking at life size.** With the full village installed, the near-hand tray's **Walk** grows the village to life size around the viewer at a safe start (the Well view's standpoint, facing the well; then the churchyard or the green, moved aside if a villager stands there). The village moves, never the player rig: the miniature's pivot takes the walk pose, a fade hides each swap, and nothing is saved. Controls match the Quest walk: the left stick moves where you look (click it to run), the right stick snap-turns 30 degrees or turns smoothly, a held free pinch or the right stick pushed forward aims a teleport arc, and B, Y, Back or the tray's Leave walk returns to the tabletop, restored as it was. The tray also holds Turn left and Turn right (for hands), Vignette on or off and Snap or Smooth turn; Views, People, Camera, Eagle and Rebuild wait at the tabletop. Teleport lands only on walkable ground read from the village's own data: its landscape (`LandscapeComponent`) or a surface lying on it within 0.75 m, so never in a building, on a roof or a wall, in the pond (water materials) or on a villager; the arc is gold where it can land and red where it cannot. The comfort vignette shows with smooth movement and turning and, briefly, for every snap turn and teleport; reduced motion keeps it on with snap turns, and it never changes the view on its own. The walk ground is built once, from the village file's own nodes, when Walk is first chosen. The pieces are shared with the fallback holding's walk: `src/legacy/walk-comfort-view.ts` (fade, vignette, arc), `src/legacy/quest-walk.ts` (sequence, aiming, landing rule, comfort mapping); the village's own are `src/legacy/aethelgard/village-walk.ts` (pure, tested on a synthetic village) and `village-walk-view.ts`. Not verified: none of it ran in the real village or on a Quest, so its frame cost at 72 Hz, the BVH build time on the headset, and how the village's level of detail and far land look at life size are unmeasured.

**Saves and sessions.** Banners persist in this browser's `localStorage` under `crownfall.legacy.save`, through the shared `shared/legacy` persistence and the same schema as desktop. There is no sync between devices. `src/legacy/legacy-session.ts` holds the rule that only a persistent production session with working storage writes, and its tests prove with a recording storage that guest, preview and missing-preview sessions make no storage call at all. `?legacy=fresh` starts a guest banner that never reads or writes storage. `?legacyPreview=<id>` loads a development preview built from fixture records (fetched only for such URLs). Both are labelled in the headset (the panel band and the tray) and on the browser entry panel. An unreadable save, or one from a newer version, is left untouched, and you can raise a new banner or continue as a guest.

**Hands and comfort.** Either hand points and pinches at the reading panel, the tray and the holding's landmarks (the stand-in's landmark proxies are `RayInteractable` and `PokeInteractable`). The tray also takes direct fingertip presses, but only while the head looks down towards it: IWSDK lets a fingertip within 15 cm of a pokeable surface take over that hand's ray, so a hand resting near an always-pokeable tray would swallow every pinch aimed at the reading panel. The tray therefore becomes `PokeInteractable` once the head pitches below a gate set 6 degrees under the panel's bottom edge (or midway to the tray when the two are closer) and stops again once the head rises 4 degrees above it (`trayTouchActive` in `src/legacy/legacy-staging.ts`, tested for every posture, Text Size, Menu Distance and Menu Height). The reading panel, 1.4 m away, is never pokeable. Losing both hands pauses My Legacy; Resume appears once a hand returns, and restores the same Legacy view. Exit VR keeps the Legacy place for re-entry.

**Verification in browser emulation.** With the managed runtime started with `--allow-browser-automation` (on a shared host, `CROWNFALL_QUEST_PORT` moves it off 8081), `node scripts/verify-legacy.mjs` drives the destination with hand rays, pinches and fingertip presses only, both controllers disconnected, and asserts the Legacy fields of `CrownfallQuestState` after each step: Home with no Legacy request made, the lazy first entry, the panel and tray angles and distances, founding with a typed motto and the raising beat, every landmark from the holding (right hand) and the list (left hand), the War Record's sections, a nomination, the challenge's terms, Accept → "Awaiting the board", tray presses (left and right fingertips), hand loss → pause → Resume, the tray's Pause and the pause view's Return to Home, Recenter, Exit VR and re-entry, the save written to this browser and its reload. `--session guest` and `--session preview:<id>` prove that those sessions leave a stored record byte-identical. `node scripts/capture-legacy.mjs` writes mono 60° captures with `--session production`, `guest`, `preview:<id>`, `recovery:corrupt`, `recovery:future`, `comfort:125`, `comfort:150` or `standing`. Both share `scripts/legacy-driver.mjs`, whose panel pinches start from a relaxed hand in front of the chest and whose tray pinches start from a hand raised well clear of the tray (a fingertip near it would poke instead).

Software-emulation accommodations, all recorded in the evidence: a 640×480 viewport (800×560 for captures), Render Quality Low and Ambient Motion Off, the short visit marked complete, `VITE_CROWNFALL_EMULATOR_SCALE=0.25`, and, for pinches on the Home menu only, the emulated head looking almost straight down. On a loaded shared host SwiftShader takes over a second per frame for the 80k-triangle sorcerer, longer than the pointer's 800 ms click window; looking down removes it from view and the same pinch lands. The emulated fingertip press moves the hand to the control, so reach is evidenced by the control's measured distance from the eye, not by a body model. None of this is a physical Quest test.

## Shared updates

`../shared/menu/` owns common content, feature availability, modal copy, palette and design geometry. `../scripts/generate-quest-ui.ts` creates the static `public/ui/menu.uikitml` panel. The Vite integration regenerates it and copies the canonical desktop assets during direct IWSDK CLI startup and production builds. Changes to shared data/assets restart the same managed runtime; generated asset copies are ignored by Git. `npm run check:sync` verifies deterministic UI generation, desktop token use and asset hashes.

Each app has a separate dependency tree. Do not hoist or substitute Three: the Quest app uses IWSDK's exact `super-three` alias, while desktop retains its existing Three runtime.

## Verification

```sh
npm run typecheck
npm run test
npm run build
npx @iwsdk/cli dev up --headless --timeout 45000
npx @iwsdk/cli runtime wait --timeout 45000
# Select the page's Enter VR control, then use native hand input.
```

The pure state suite checks routes, unsupported/locked previews, modal isolation, comfort values, pause/resume context and guarded completion. Immersive behavior must additionally be exercised through actual emulated hand inputs and named application state; flat preview screenshots do not prove it. The runtime component `CrownfallQuestState` exposes the selected view, dialog, tracking, visit progress, comfort values and animation time for inspection.

Chronicles map-load recovery is covered by the unit suite and [fresh emulated hand evidence](artifacts/chronicles/recovery-2026-10-30/verification.json): a rejected load ends the loading bar, shows shared failure/re-entry guidance, keeps records and Back usable, and retries successfully on hand re-entry. The full hall, allocation/performance gates and physical Quest validation remain open.

For a bounded loader fault, start the managed runtime with `--allow-browser-automation`, then run `CROWNFALL_MAP_PROBE=arm ./node_modules/.bin/iwsdk browser run scripts/chronicles-loader-probe.mjs`. Let that callback return before actual CLI hand input. The seam rejects one map-loader call; it does not simulate a network failure. Use `CROWNFALL_MAP_PROBE=status` to inspect rejection/delegated-success counters and `CROWNFALL_MAP_PROBE=restore` to reinstate the original method. Query `ChroniclesArchiveState` and the native `Chronicles_Load_Failure` element rather than inferring success from captures alone.

With the managed runtime already running, `node scripts/verify-runtime.mjs` exercises the full menu with hand rays and pinches, disconnects both controllers, and verifies actual Exit postconditions. The recorded run in `artifacts/hands/verification.json` preserves its original six passing UI groups and an SDK ended-session acknowledgement error after successful Exit. `exit-postcondition.json` and the five-group `session-verification.json` establish the actual Exit, hand-loss recovery, repeat visit and re-entry outcomes; `result.json` composes those records without rewriting the original failure. `verify-session.mjs` is a closeout of that recorded run, not an independent clean-start suite.

The Home menu's emulated input checks used mono rendering. Native fingertip touch is wired on the Home menu, but its emulator contact helper exceeded the click window on this software-rendered host, so direct poke on the Home menu is not claimed as a passed runtime test (My Legacy's tray presses are verified separately, above). A later stereo capture timed out and the managed browser closed; one managed recovery produced the final mono capture. See `artifacts/final/capture-evidence.json` and the preserved earlier comparison in `artifacts/settings-functional/historical-ui-runtime-review.jpg`. These are development captures, including emulator overlays, not a production headset recording.

Browser emulation is separate from a physical Quest smoke test. Physical tracking reliability, seated comfort, on-device cold start and the headset's 72–90 Hz rendering budget require on-headset measurement before challenge acceptance is claimed. The project is not merged, deployed or submitted to a challenge by this work.

For software-only headless emulation, an untracked `.env.local` may set `VITE_CROWNFALL_EMULATOR_SCALE=0.25` before starting the managed runtime. It requests a reduced development immersive framebuffer for software testing; actual emulation framebuffer size must be measured separately. Production ignores this flag. Remove it for physical-headset development, and disclose it with emulated evidence.

## Screenshot gallery

Current desktop-design verification and fresh renders are in `artifacts/parity/`, driven by `node scripts/verify-parity.mjs`. It starts through the explicit browser Enter VR button because automatic session offering is disabled, then uses actual hand inputs. Compact inspection sizes allow a .002-unit Float32 tolerance.

The earlier complete33-screen menu/state gallery in [artifacts/screens/README.md](artifacts/screens/README.md) records the previous visual adaptation at9817e3f. Its PDF/PNGs remain available as historical evidence; they do not show the restored desktop design.

To refresh it in the managed test browser, enable `--allow-browser-automation` when starting the headless runtime, run `npx @iwsdk/cli browser run scripts/prepare-gallery.mjs`, then `node scripts/capture-all-screens.mjs`. Preparation clears only the test browser's completed-onboarding flag; the real visit completes it again. Capture uses actual hand selections and named state assertions. `python scripts/build-screen-gallery.py` packages the files and requires Pillow. The gallery runner expects a fresh browser preview with no active immersive session.

A stopped capture can continue with `node scripts/capture-all-screens.mjs --resume` in the same session. Completed screenshots are retained, and prior selection errors remain in the manifest.
