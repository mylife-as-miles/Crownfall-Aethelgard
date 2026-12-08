# Claude to Codex hand-over, 8 November 2026

Claude has stopped all work at the creator's request. This document is the single entry point for what Claude left on
its branch and what Codex needs to do with it.

- Branch: `ccr-4d3989a0-txe83y`. It is based on `b9e1044` (codex/play-baked-arenas, 6 November). Codex's branch has moved
  on since, to `be83840`.
- The branch only adds files. Since `b9e1044` it changes 421 files and deletes nothing. It touches no Codex-owned file,
  neither village caller file, no UI file, nothing in web/ or chess/Play, no save code and no package.json or lockfile.
  All wiring into Codex's code is delivered as unapplied patches.
- Verified on the final tree (8 November):
  - character tests 139/139;
  - `npm run test:legacy` 557/557, `npm run test:legacy:desktop` 142/142, `npm run test:quest` 811/811;
  - `npm run build` (both apps) passes;
  - `npm run check:sync` passes after `node scripts/sync-legacy-environment-assets.mjs`.
- All eight character patches apply in order to `be83840` with `git apply --check`.
- Everything visual was checked in software renders (three.js in headless Chromium with SwiftShader) on a plain ground
  plane. Nothing has been measured on a Quest headset, and nothing is wired into the village.

## 1. What is on the branch

### 1.1 The village population: 100 residents (main work)

The creator asked for an established banner village: 100 residents in about 25 households at AA quality, read mostly from
an isometric view. Group counts:

| Group | Residents |
| --- | --- |
| Farmers, artisans and merchants | 45 |
| Children and apprentices | 20 |
| Guards and military | 15 |
| Elders and dependents | 12 |
| Leaders, clergy and specialists | 8 |

The creator's performance model:

- 15 to 25 deeply simulated major residents;
- 75 to 85 persistent, schedule-driven residents;
- 8 to 15 residents visible at once on Quest;
- distant residents on simplified simulation.

| Piece | File(s) | State |
| --- | --- | --- |
| Casting data | `shared/legacy/aethelgard/characters/village-population.ts` (+ test) | Done. Covers 100 residents, 25 households and 20 `major` / 80 `persistent` residents. Its 340 kin ties and 440 social ties are all reciprocal, and it includes routines and appearance recipes. Codex's `validatePeopleLifeRegistry` accepts it unchanged. Names and lore are working placeholders. |
| Presence contract | `shared/legacy/aethelgard/characters/village-presence.ts` (+ test) | Done. Decides who is drawn and how: animated, low-rate, posed or not drawn. Quest default cap is 12 (8 to 15 allowed); the desktop isometric cap is 100. Hysteresis is included. `proposedSimulationLevel` maps residents to Deep/Scheduled/Far as data only. |
| Art registry | `village-population-art.ts`, `village-population-art-data.ts` (+ test) | Done. Maps each of the 100 residents to its files, clip library and props. |
| Clip planning | `crowd-binding.ts`, `crowd-clip-library.test.ts` | Done. Turns an activity into real clips (walk/carry/work with enter and exit). A missing loop is reported, never played as idle. |
| Crowd residents | `main game/public/assets/.../characters/crowd-v1/residents/` | 96 residents published. Each has about 3,500 triangles, 1 material, a 512 WebP atlas, 64 joints, no clips and 219 to 260 KiB. Together they are 22 MiB. |
| Clip libraries | `crowd-v1/clips/` | 6 clips-only GLBs, one per archetype: 375 clips in 8.6 MiB. Locomotion is retargeted from 100STYLE (CC BY 4.0, attributed per take). Role loops are original keyframes, and every standing loop has enter and exit clips. |
| Prop kits | `crowd-v1/props/` | 7 kits. Grips for every role-loop tool are in the clip manifest. |
| Adapters | `main game/src/legacy/aethelgard/characters/crowd-residents.ts` and its Quest twin under `main-game-vr/src/legacy/aethelgard/characters/` | Done. They load lazily, share each archetype's clip library, attach tools, workplace props and goods, fall back rather than hide a nearby resident, time-slice set-up and dispose fully. The Quest twin imports Three from `@iwsdk/core`. |
| Smithy household | `village-smith-v1`, `smithy-spinner-v1`, `smithy-child-v1`, `smithy-elder-v1` | The four major residents at higher fidelity: LOD0 with 44 face morphs, LOD1, Quest, props and their own clips, plus `resident-face-rig.ts` in both apps. |
| Pipeline | `scripts/characters/` | Headless Blender (bpy) pipeline: `crowd_build.py`, `crowd_publish.py` (runs the motion publish step and tests), `crowd_recipes.ts`, `build_clip_library.py`, and review tools under `review/`. Rebuilding all 96 crowd residents takes about 13 minutes on 4 CPUs. |
| Docs | `docs/legacy/characters/EALDHOLT_POPULATION_ART.md`, `EALDHOLT_HOUSEHOLD_ART.md`, `docs/legacy/claude-integration/characters/*-README.md` | Written. Some figures in the population doc are stale (see §4). |

Licences: MakeHuman CC0 bodies and assets, 100STYLE CC BY 4.0 motion, and Poly Haven CC0 props and fabrics. Provenance
(source, licence, SHA-256) sits beside every committed asset. There is no Fab, Megascans, Mixamo, MetaHuman or SMPL
content. Engineering critics independently re-hashed and verified the provenance.

### 1.2 Independent critic scores (AA bar, isometric first)

| Round | Visual | Engineering | Blockers |
| --- | --- | --- | --- |
| 1 | 6.2 | 6.5 | 0 |
| 2 | 6.5 | 7.0 | 0 |

The target was 8 for both. Work stopped while the round-2 fixers were running. The round-2 art fixer had changed only one
file: `scripts/characters/crowd_motion_publish.ts`. That change places workplace props on the ground instead of below
it, and it has not been run against the published resident files yet (§4).

The smithy household's earlier 9/10 loop was stopped by the creator after round 3:

| Round | Character | Motion | Engineering |
| --- | --- | --- | --- |
| 1 | 5 | 4 | 6.7 |
| 2 | 6 | 6 | 6 |
| 3 | 6.5 | — | — |

The motion and engineering critics had not reported for round 3 when it was stopped.

### 1.3 Other work on the branch

- **Environment preparation (paused).**
  - CC0 ground texture sets `ground-meadow-v2`, `ground-woodland-floor-v2` and `ground-bank-v2`.
  - `woodland-ground` and `instance-cells` modules with desktop and Quest views.
  - Patches in `docs/legacy/claude-integration/environment/`.
  - Asset research: `docs/legacy/environment/ASSET_SOURCES_2026-11.md` (the codepawl Hugging Face datasets were checked
    and rejected as off-theme), and `LAAS_FABLE5_EVALUATION.md`.
  - The creator paused environment work until the real Elderbloom files are reachable. No stand-in environments exist.
- **Elderbloom mirror (parked).** `docs/legacy/claude-integration/environment/elderbloom-mirror-README.md`. GitHub Actions
  ended every run on this repository in `startup_failure`, so the workflow file was moved out of `.github/workflows/`.
- **My Legacy UI.** A redesign was started, then stopped and fully reverted at the creator's request (`c5d32c0`). The
  approved UI is unchanged on this branch.

## 2. What Codex needs to do to put the village in the game

1. Apply the character patches in order from `docs/legacy/claude-integration/characters/`. All eight pass
   `git apply --check` on `be83840`.

   | Patch | What it does |
   | --- | --- |
   | `characters-01-actor-morph-support` | Morph targets in the actor owner (LOD0 faces, both apps). |
   | `characters-02-actor-work-motion` | Work clips beyond idle, talk, walk and sit. |
   | `characters-03-test-globs` | Adds the character test folders to the test scripts. It does not yet include `scripts/characters/crowd-assets.test.ts` (see §4). |
   | `characters-04-actor-transitions` | Play-once transitions and crossfades. |
   | `characters-05-actor-work-transitions-envelopes` | Work enter and exit clips, and precomputed envelopes. |
   | `characters-06` and `characters-07` | Tests only, for the crowd presenter and role loops. |
   | `characters-08-actor-trusted-envelopes` | Trusts the precomputed per-clip boxes. Set-up drops from about 1 s to 6 to 10 ms per resident in the Chromium harness. |

   Without patches 2, 4 and 5 every working resident is reported as unpresentable.
2. Wire `createCrowdPresenter` into the two village callers (`village-view.ts` and `preview-experience.ts`). The snippet
   is in `population-README.md`.
3. Implement the simulation tiers in Codex's simulation, starting from `proposedSimulationLevel` and the proposal in
   `population-README.md`:
   - Deep for the 20 `major` residents;
   - Scheduled for `persistent` residents while they are presented;
   - Far otherwise.
4. Map the proposed home and work places (`proposed-*` ids) to real Ealdholt places, including the lanes, green and
   hedgerows used when a place is crowded.
5. Measure on a Quest: set-up hitch, draws and frame time with 8 to 15 residents drawn. Adjust the presence caps from the
   measurements.

## 3. Ground rules that still apply

- Ownership: Codex owns simulation, saves, navigation, route presentation and animation integration. Claude's art
  contracts and adapters are free for Codex to adopt, change or replace.
- Crownfall rules:
  - chess drives house standing;
  - the player is unseen;
  - no currencies, loot, XP or health bars;
  - leaders, guards, the steward, smith and messenger are ordinary villagers with families;
  - names and lore are placeholders; there is no private canon in any file.
- Keep both apps' dependencies separate (IWSDK's Three alias). Shared modules stay pure and ES2020-safe.
- Do not merge, deploy or force-push without the creator's say-so.

## 4. Known gaps, stated plainly

- **Art.**
  - Capes and hoods still break into shards in some stooping loops (hoe, chop).
  - Same-kit outlines miss the target slightly: median overlap 0.802 against 0.80, with 25 pairs above 0.9. The
    manifest records the silhouette gate as failing.
  - The new outfit cuts were not run through the per-loop clipping check.
  - Long mantles look boxy.
  - Several residents carry the same white bundle.
  - Archers patrol with the patrol clip's spear, not a bow.
  - Faces are AA quality.
- **Runtime.**
  - The first set-up of each archetype still takes 23 to 39 ms (one dropped frame).
  - On Quest, the near ring can exceed the 15 cap when 20 residents are within 6 m.
  - The Quest adapter is tested only with synthetic residents.
- **Round-2 leftover.** `scripts/characters/crowd_motion_publish.ts` grounds workplace props, but it was not re-run. Run
  `crowd_publish.py` (or the motion publish step) to apply it.
- **Tests.** Patch 3 omits `scripts/characters/crowd-assets.test.ts`. The character tests run only by hand until patch 3
  lands. The command is:

  ```
  main-game-vr/node_modules/.bin/tsx --test shared/legacy/aethelgard/characters/*.test.ts "main game/src/legacy/aethelgard/characters/"*.test.ts main-game-vr/src/legacy/aethelgard/characters/*.test.ts scripts/characters/crowd-assets.test.ts
  ```

- **Docs.** Some figures are stale. For example, `EALDHOLT_POPULATION_ART.md` §1 says 353 clips in 8.1 MiB (now 375 clips
  in 8.6 MiB) and a desktop cap of 40 (now 100).
- **Repository size.** The branch history holds many snapshot republishes: `.git` is about 1.4 GB, while the crowd folder
  is 35 MiB. Squash or re-cut the branch before merging; the creator agreed to clear the snapshot space at the end.
- **Not started when work stopped.**
  - A proposal on the behaviour libraries the creator suggested (Mistreevous or behavior3js for decisions, Yuka for
    perception and memory, XState for states, recast-navigation-js for paths). It was meant as a proposal for Codex,
    since this is Codex's area.
  - A shortlist of CC0 props from `codepawl/asset-index`, `google-poly-glb` and `objaverse-clean-glb`.

  Both were stopped before they wrote anything.

## 5. Optional tooling: Context Mode for long sessions

The creator asked for this note. [Context Mode](https://github.com/mksglu/context-mode) is a plugin for coding agents,
Codex included. It changes nothing in Crownfall itself.

- **What it does:** it runs commands and file reads in a local sandbox and keeps the full output in a SQLite index on the
  machine (`~/.context-mode`). The agent receives only the part it asks for.
- **Why it may help here:** this work produces very large tool output: builds, test suites, Blender batch logs and render
  harness output. That output repeatedly filled Claude's context in this branch's sessions.
- **Licence and requirements:** the plugin is free and source-available under the Elastic License 2.0, which is not an
  open-source licence. It needs Node 24.15.0 or later, and it is installed on the agent's machine, not in this
  repository.
- **Install for Codex** (from the plugin's README, read 8 November 2026; check the current README first):

  ```sh
  codex plugin marketplace add mksglu/context-mode
  codex plugin add context-mode@context-mode
  # one-time step: trust the plugin hooks
  npm i -g context-mode
  context-mode setup --agents codex
  ```

  It is checked with `codex mcp list` and removed with `codex plugin remove context-mode@context-mode`.
- **What not to do:** do not add it to either app's dependencies or to `package.json`. It is agent tooling only, and
  installing it is the creator's choice.

## 6. Working habits that keep agent sessions affordable

The creator asked for this note. Most of this branch's token cost came from re-reading context. The sessions ran for days
on one thread, with many connectors attached, and compacted repeatedly. The same pattern is described in Sebastian
Wieser's [claude-workflow-kit](https://github.com/seb-astian-wieser/claude-design-kit) (no licence stated; the plugin
itself is aimed at web design prototypes and is not recommended for Crownfall). The habits carry over to any agent:

- **One piece of work per session.** Start each piece from a short written hand-over, like this document, instead of
  continuing a long thread. At each milestone, write the next hand-over and start fresh.
- **Keep the always-read instructions short.** `AGENTS.md`, `CLAUDE.md` and the hand-over pointers are re-sent every
  turn. Put detail in linked docs that are read only when needed.
- **Switch off connectors the task does not use.** Each connected tool's list is re-sent every turn. Crownfall work
  normally needs GitHub and nothing else.
- **Keep large output out of the conversation.** Write build, test, Blender and render logs to files and read back only
  the summary lines. Context Mode (section 5) automates this.
- **Look at evidence sparingly.** Render contact sheets on disk and open only the frames that matter. Do not attach every
  screenshot to the conversation.

## 7. Later on 8 November: the end-credits film in Credits

Sections 1 to 6 describe the state when Claude stopped on 8 November. The creator then asked for two more pieces of work:
a cinematic end-credits film, and playing that film from Credits in the menu. Both are done and pushed.

### 7.1 Branch state

- `ccr-4d3989a0-txe83y` now includes Codex's latest work: `4ed99be` merges `codex/play-baked-arenas` at `b6d151a`. Where
  Codex had already adopted Claude's files, the merge kept Codex's versions: `crowd-residents.ts` and its test in both
  apps, `village-presence.ts` and its test, and `docs/CODEX_HANDOFF.md`. This document kept sections 5 and 6.
- On top of that merge come the menu work (`be97130` work in progress, `24e472b` final) and the files Codex had not adopted
  (environment preparation, scripts, docs). Compared with `codex/play-baked-arenas`, the branch only adds files, except
  for the menu files listed in 7.3.

### 7.2 The film

- It is a TLOU-style end-credits film:
  - a Project EON studio mark (an original design);
  - "Created, written and directed by Osita Miles";
  - the **Crownfall: Aethelgard** title, as the creator asked (the repository otherwise calls the game "Crownfall —
    King's Gambit");
  - 17 credit cards;
  - a closing card.
- It is scored to "Sanguis et Terra", with music by Osita Miles. It runs 3:02 at 1920×1080 and 24 fps, is drawn entirely
  in Canvas 2D, and is creator-owned.
- Source: `github.com/mylife-as-miles/cines-engine`, branch `crownfall-credits`, folder `films/crownfall-credits`, commit
  `60b737a`. That folder's README explains it.
- Credits data: `credits/credits-data.json` (with a readable `.md`) was gathered from all 13 Crownfall branches. Every
  entry records its branch and file. `tools/build_data.js` turns it into the cards. The references section (works that
  only inspired the game) is left out.
- Confirmed by the creator: Codex is credited as a development partner, and the music is credited to Osita Miles
  ("myles4miles" is the creator's alias).
- Still unconfirmed, so not on screen:
  - the authors of the supplied menu and Home artwork;
  - the sorcerer's modeller;
  - the Elderbloom seller on Fab (the card reads "Licensed via Fab");
  - the KitBash3D licence;
  - the Poly Haven authors of the arena texture library.

  Suno is credited as a music tool, because track 3's file tag says "made with suno".
- To change the credits:
  1. Edit `credits/credits-data.json` in cines-engine.
  2. Run `node tools/build_data.js`, then `node tools/export.js out/crownfall-credits.mp4 --workers 3`.
  3. Re-encode for the game:

     ```
     ffmpeg -i out/crownfall-credits.mp4 -c:v libx264 -preset slow -crf 28 -tune film -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart crownfall-end-credits.mp4
     ```

  4. Replace `main game/public/video/crownfall-end-credits.mp4`, and update its `provenance.json`, `SOURCES.md`, and the
     `bytes` and `sha256` in `shared/menu/credits-film.ts`.
  5. Run `node scripts/sync-menu-assets.mjs`, then `npm run check:sync`.

### 7.3 The film in the menu (`24e472b`)

- **Desktop.**
  - Choosing Credits opens a fullscreen player (`main game/src/CreditsFilm.tsx`, `.css`) that starts on the press, with
    sound. The menu beneath is inert, and its renderers and the Now Playing toast are suspended.
  - Back, Esc and gamepad B skip the film. Space, Enter and gamepad A pause it.
  - The soundtrack pauses in place and resumes afterwards. The film follows Master × Music volume and the Music switch.
  - When it ends or is skipped, the Credits page opens on a new first row, "Play end credits". Every existing notice row
    remains.
  - With reduced motion (the system setting, or Ambient Motion off), Credits opens the page and waits for that row.
  - If the browser refuses sound, the film plays muted with a notice.
  - Wiring: `App.tsx`, `SettingsDetail.tsx`, `useMenuAudio.ts`.
- **Quest.**
  - The film plays on a 16:9 screen, 896×504 panel units (about 1.34 m at the default 1.5 m), parented to the menu panel,
    so distance, height, posture, text size and Recenter apply.
  - It uses a video texture through `@iwsdk/core`. The pinch unmutes the video and calls `play()` in the same call stack.
  - Back returns to the Credits panel. Pause hides the screen so Resume stays reachable, and Recenter and Exit VR keep
    working.
  - Closing disposes the texture, material, geometry, entity and element.
  - Code: `quest-state.ts` (and its test), `ui-contract.ts`, `crownfall-system.ts`, `quest-components.ts`, the generator
    `scripts/generate-quest-ui.ts` (new `View_Film`) and the regenerated `public/ui/menu.uikitml`.
- **Shared.**
  - `shared/menu/credits-film.ts`: copy, state machine, the film-or-notices choice and the play row.
  - `shared/menu/credits-film-player.ts`: playback, mute handling and disposal.
  - `shared/menu/audio.ts`: a film channel.
  - Each has a test file.
- **Asset.** `main game/public/video/` holds the 7.6 MB web encode with its provenance. `scripts/sync-menu-assets.mjs`
  mirrors it to Quest, and the Quest copy is git-ignored like the other generated assets. `scripts/check-menu-sync.ts`
  checks both copies against the provenance and the shared record.
- **Verified.**
  - `npm run build` (both apps) and `npm run check:sync` pass.
  - `npm run test:settings` 48/48 and `npm run test:audio` 38/38.
  - The new desktop interaction test, `main game/scripts/verify-credits-film.mjs`, passes 13/13. Run it from `main game`
    against the dev server: `CHROMIUM_PATH=/usr/bin/google-chrome node scripts/verify-credits-film.mjs`.
  - An IWER Quest 3 emulator drive passes 9/9. That is emulation only.
- **Failing tests not caused by this work.** `npm run test:quest` fails one test (river-valley "Nonmanifold coastal
  transition input") and `npm run test:legacy:desktop` fails two (`distant-coast-preview` and river-valley). They are in
  Legacy environment code this work did not touch, and they reproduce on the merge commit `4ed99be` alone.
- **Open.**
  - No headset evidence yet. Check on a Quest:
    - whether Quest Browser allows the unmuted start on a pinch (if not, the film plays silently with a notice);
    - comfort and frame time with a 1080p video beside the animated sorcerer;
    - that the video texture keeps updating during XR.
  - Desktop gamepad-only users may get a muted start, because Chrome may not count a gamepad press as a gesture; pressing
    A retries sound.
  - `main game/scripts/verify-settings.mjs` fails before Credits on outdated render-scale defaults (it expects 100/high;
    the defaults are now 90/medium) and on an ambiguous status locator.
  - `main-game-vr/scripts/verify-runtime.mjs` stops in the short visit before Settings.
  - The tracked `main game/artifacts/settings/credits-*.png` captures predate the new row.

## 8. 9 November: the opening film when Crownfall starts

The creator chose a cut of the opening film and asked for it to play when Crownfall starts: the whole film the first
time, and afterwards only the Project EON studio mark, Year 33 and the Crownfall title.

### 8.1 The films

- `main game/public/video/crownfall-opening.mp4`: the whole opening. It runs 4:01 and is 27.6 MB. It is narrated
  (ElevenLabs voice George, the creator's text) with subtitles in the picture, and scored to Cyning Slieht and
  La Felure Demure by Osita Miles.
- `main game/public/video/crownfall-opening-titles.mp4`: the title sequence alone. It runs 0:28 and is 1.3 MB.
- Both are 1280×720, 24 fps, H.264 High 3.1 / AAC 48 kHz, MP4 with faststart. The source is
  `github.com/mylife-as-miles/cines-engine`, branch `crownfall-intro`, `films/crownfall-intro`, commit `e0b131f`.
  That is the cut the creator chose: later commits there (a painted world map, Stable Audio effects) are not in these
  files. `tools/game_cut.sh` in that folder makes both files.
- 720p keeps the film grain at a size a web game can stream. It is also lighter for Quest, which decodes the film
  beside the animated sorcerer. The same cut at 1080p would be about 57 MB.
- Bytes and hashes are recorded in `provenance.json`, `SOURCES.md` and `shared/menu/opening-film.ts`. `check:sync`
  verifies both copies of both cuts. To re-ship: replace the files, update those three records, mirror with
  `syncMenuAssets()` (the Quest build calls it), then run `npm run check:sync`.

### 8.2 Behaviour (`8089448`, `cc170ac` and the Quest commit after them)

- **Shared** (`shared/menu/opening-film.ts`, with tests):
  - which cut plays: `openingAtStartup` gives the whole film on a first start, the title sequence afterwards, and
    nothing with reduced motion;
  - the `crownfall.opening.seen` record in localStorage. It is written when a startup opening closes by any route
    (ended, skipped or failed). Storage that refuses counts as a first start;
  - a lifecycle with a `waiting` phase for the press its sound needs;
  - the "Play the opening" Credits row, in both menus.

  The shared player (`credits-film-player.ts`) gained `start(true, { holdIfRefused })` and `hold()`. The audio graph
  gained a `'cinematic'` film kind: the opening follows Master volume only, so its narration is not lost with the
  Music setting (default 35 %) or the Music switch. The end credits stay `'music'`.
- **Desktop** (`OpeningFilm.tsx` and `.css`, `App.tsx`, `SettingsDetail.tsx`):
  - The opening covers the loading screen as it leaves, and the menu waits, inert, beneath it.
  - If the page has had no press yet (`navigator.userActivation.hasBeenActive`), it holds on black behind "Press any
    key to begin" with Begin and Skip. Any key or click starts it with sound in that gesture. Where that API is
    missing, it tries to start with sound and waits only if refused.
  - Back, Esc or gamepad B skip it; Space, Enter or A pause it. A gamepad press refused for sound plays muted with a
    notice.
  - The soundtrack waits under it.
  - A Credits replay returns to Credits; a startup opening returns to the menu.
  - `scripts/boot-helpers.mjs` `waitForBootReady` now skips the opening with Escape (not a user activation) unless
    called with `{ opening: "keep" }`, so the other menu tests are unaffected.
- **Quest** (`quest-state.ts`, `crownfall-system.ts`, `ui-contract.ts`, `quest-components.ts`, the generator and the
  regenerated `menu.uikitml`):
  - At the first immersive entry of a page visit the opening opens on the film screen, waiting behind "Pinch Begin
    to start" with Begin and Skip, because Quest Browser allows sound only from a pinch.
  - Begin starts it in that pinch. Back skips it. Pause hides the screen and keeps Resume reachable. Recenter and
    Exit VR work.
  - Leaving VR closes it and counts as started.
  - There is one film at a time on the single film screen.
  - Entering VR in My Legacy, Chronicles or a Showcase stage keeps that place and defers the opening to a later
    start. A dialog open at entry is dismissed, the same as Cancel.

### 8.3 Verified

- `npm run test:settings` 59/59 and `npm run test:audio` 39/39 (including the new opening and cinematic tests).
- `quest-state.test.ts` 63/63. `npm run test:quest` 1010/1011; the one failure is the river-valley test listed in 7.3,
  which predates this work.
- Both typechecks pass. `npm run build:desktop` and `npm run build:quest` pass. `npm run check:sync` passes, including
  both opening cuts.
- `main game/scripts/verify-opening-film.mjs` passes 10/10 against the dev server in Chrome:
  - first start waits, then a key begins it with sound;
  - the soundtrack waits;
  - Master-only gain;
  - pause and resume;
  - Back to the menu, with the seen record written;
  - the next start plays the title sequence to its end;
  - a press during loading starts it at once;
  - gamepad B skips;
  - reduced motion plus the Credits replay;
  - no console errors.

  Automation grants Chrome activation and unmuted autoplay, so the test emulates a visitor's autoplay policy.
  `verify-credits-film.mjs` passes 13/13 after its row list gained "Play the opening".
- `main-game-vr/scripts/verify-opening.mjs` passes 9/9 in the IWER emulator (Quest 3, hand rays and pinches). That is
  emulation, not headset evidence.

### 8.4 Open

- On a headset: whether Quest Browser allows the unmuted start from the Begin pinch, frame time with the 720p film
  beside the sorcerer, and comfort.
- The creator's later request to show the four kingdoms on their painted world map is in the newer cines-engine
  commits, not in this cut. If the creator wants it in the game, re-cut from that commit with `tools/game_cut.sh` and
  re-ship as in 8.1.

## 9. 9 November: the Story-mode prologue from Chapters

The creator asked for the Story-mode prologue film, "The Name They Buried", to be the Prologue entry in Chapters, on
desktop and Quest.

### 9.1 The film

- `main game/public/video/crownfall-prologue.mp4`: 5:56 (356.0 s), 31.6 MB (31,593,586 bytes), 1280×720, 24 fps,
  H.264 High 3.1 / AAC-LC 48 kHz, MP4 with faststart. The soundtrack is the film's own mix, copied unchanged.
- What it tells: the coup of the twelfth year and the curse the Seven never knew they made, Sive's escape with the
  infant heir, Cael raised as a ward of Ealdholt, the ford and the Muster, his death on the gridiron, and the Wyrdmark.
  It ends on Chapter One, The Pawn Who Would Not Die. It does not retell the opening.
- Narration is by George; Cael, the Voice and six other speakers are ElevenLabs voices. The score is by Osita Miles.
  English subtitles are in the picture. The in-world lines are in Old Aethel and High Drakonic, from the creator's Ash &
  Aether Linguistic Atlas.
- Source: `github.com/mylife-as-miles/cines-engine`, branch `crownfall-prologue`, `films/crownfall-prologue`, commit
  `27c75f7`. `narration/LANGUAGES.md` there gives the grammar behind each in-world line.
- `main game/public/assets/chapters/prologue.webp` is the entry's art: a 1280×720 still from the film (the gridiron
  fire, 282.2 s).
- Bytes and hashes are recorded in `provenance.json`, `SOURCES.md` and `OPENING_FILMS.prologue` in
  `shared/menu/opening-film.ts`. `syncMenuAssets()` now mirrors `assets/chapters` as well as the video, and
  `check:sync` verifies both copies. Re-ship the same way as in 8.1.

### 9.2 Behaviour

- **Shared:**
  - `CHAPTERS` now starts with `PROLOGUE_CHAPTER` (`id: "prologue"`, `film: "prologue"`), so the grid has 15 entries
    and Chapter 01 is the second.
  - `opening-film.ts` gains a third cut, `'prologue'`, and a third origin, `'chapters'`, with
    `prologueFromChapters()`. `OPENING_FILM_COPY` gains per-film `titles` and `bylines`. Its status lines are now
    film-neutral ("Starting the film…", "The film could not play.").
  - The prologue never writes `crownfall.opening.seen`.
- **Desktop** (`App.tsx`, `OpeningFilm.tsx`):
  - Choosing the Prologue entry (click, Enter or gamepad A) opens the prologue at once with sound; that press is its
    gesture, so there is no Begin prompt and no preview dialog.
  - It uses the opening's player and controls: Back, Esc or B skip it; Space, Enter or A pause it.
  - It follows Master volume only, and the soundtrack waits.
  - Back returns to Chapters with the Prologue focused. Leaving Chapters by any route closes it.
- **Quest** (`quest-state.ts`, `crownfall-system.ts`, `ui-contract.ts`, the generator and the regenerated
  `menu.uikitml`, 429 elements):
  - Pinching the Prologue entry plays the film on the film screen from that pinch, titled
    "CROWNFALL: AETHELGARD - PROLOGUE".
  - Back returns to Chapters with the entry kept; leaving Chapters or VR closes it.
  - Pause and Recenter use the opening's code path; the emulator drives them on the opening, not separately on the
    prologue. Chapters selects `Chapter_prologue` by default.
- **Tests that walk the grid** now count the Prologue: `chapters-helpers.mjs` `tileName(position)`,
  `verify-chapters.mjs`, `verify-motion.mjs` and `capture-menu-motion.mjs` (one more ArrowRight to Chapter 02), and
  the Quest drivers (`verify-runtime`, `verify-parity`, `capture-all-screens`, `capture-parity-final`).
- **Rerunning the emulator check:** `main-game-vr/scripts/reset-opening-profile.mjs` puts the managed profile back
  where `verify-opening.mjs` starts: opening never seen, Ambient Motion off. Start the runtime with
  `--allow-browser-automation`, then run `npx @iwsdk/cli browser run scripts/reset-opening-profile.mjs`.

### 9.3 Verified

- `npm run test:settings` 61/61, including the two new prologue tests in `opening-film.test.ts` (10/10).
  `npm run test:audio` 39/39.
- `quest-state.test.ts` 66/66. `npm run test:quest` 1013/1014; the one failure is the river-valley test from 7.3
  ("Nonmanifold coastal transition input"), which this work does not touch.
- Both typechecks pass. `npm run build:desktop` and `npm run build:quest` pass. `npm run check:sync` passes,
  including "opening film prologue: desktop and Quest copies match provenance".
- Desktop, against the dev server in Chrome:
  - `verify-opening-film.mjs` passes 12/12, including: "the Prologue entry in Chapters plays the prologue film at once
    with sound; the soundtrack waits" and "Back returns to Chapters with the Prologue focused; the opening's
    first-start record is untouched".
  - `verify-chapters.mjs` passes 8/8 on the 15-entry grid.
  - `verify-credits-film.mjs` still passes.
- `main-game-vr/scripts/verify-opening.mjs` passes 10/10 in the IWER emulator (Quest 3, hand rays and pinches only).
  Step 2b: the prologue plays unmuted on the film screen from the entry's pinch, advances, and Back returns to
  Chapters with index 0, recording nothing. That is emulation, not headset evidence.

### 9.4 Open

- On a headset: whether Quest Browser allows the unmuted start from the entry pinch, and frame time and comfort over
  the prologue's six minutes.
- `main game/scripts/verify-motion.mjs` fails before it reaches Chapters, and this predates this work. Its Play section
  expects Classic, Online Duel and Local Duel to open a mode dialog, but since `a0ff6e7` ("Port baked battlefields into
  Classic and Local Duel", 3 November) Classic opens the match-setup route instead. The Play section needs updating by
  whoever owns that route. Its Chapters step already accounts for the Prologue.

## 10. 9 November: the King's Gambit match sound

The creator asked for the match itself to sound like the King's Gambit: haunting, the pieces really dying, some of
them coming to themselves and saying "No, what, I don't want to die", and better effects throughout. This covers
desktop Classic, Local Duel and the AI Battles in Showcase, which share the match engine. Quest has no playable match,
and its Showcase boards had no sound before this work either.

### 10.1 What changed

- **The design** is in `web/sound-design/gambit/README.md`, with a table of what plays when. In short:
  - a piece may wake as its killer comes and plead. The first death of a game always does, then higher ranks more
    often;
  - the blow waits up to 1.1 s for its last word, cuts it off, and the same voice dies;
  - its soul leaves as the body burns away, and a bed of the fallen grows. Their whispers drift by between moves;
  - check is a bell over a rising heartbeat, and the king sometimes speaks;
  - checkmate is the funeral bell, the mated king's last words, then a closing cue.
- **115 bundled clips (5.6 MB)** in `web/src/assets/audio/gambit/`, listed in the generated
  `web/src/audio/gambit-assets.ts`:
  - 70 voice clips: 36 pleas, 14 death cries, king lines, whispers;
  - 46 effects, including 16 single footsteps;
  - the dirge, three closing cues and the souls bed.

  All were made by `web/sound-design/gambit/tools/make.py` from `plan.json`; `tools/takes.json` records what made each
  one and what its check heard. The old Rork-hosted match audio (`AUDIO_URLS`, `DEATH_CRY_URLS` in
  `web/src/assets/generated.ts`) is removed.
- **`shared/play/gambit-sound.ts`** holds the rules, with tests:
  - the voice per piece, the plea chances and the line picked without repeats;
  - the plea wait;
  - the souls level and whisper timing;
  - the check-line chance and the ending.
- **`web/src/audio/audioManager.ts`** is rewritten.
  - Buses: master, music (beds, ducked under voices), effects, and a voice bus with a synthetic stone-hall reverb.
  - Loop points skip decoder padding.
  - New calls: `pleaFor`, `soulRelease`, `check`, `endGame`, `beginGambit`, `strike`, `breath`, `promote`,
    `settle`, `configure`.
  - The web app's existing calls (`play`, `blip`, `campaignCue` and the rest) are kept; the old synthesis remains
    only as a fallback until the clips arrive.
- **`web/src/scene/sceneEngine.ts`** calls these at the right beats.
  - A plea starts as the capture begins, in all three capture paths.
  - The melee strike and the spell's gathering wait for the last word.
  - The death uses the plea's voice. The soul is released in `banish`.
  - Check finds the king's square. The end of a game uses `endGame`, and promotion and selection have their cues.
  - The menu's background (attract) game keeps its board silent.
- **Settings:** `main game/src/play/match-audio-settings.ts` lets `App` publish the menu's Master, Music and Effects
  settings, and a match subscribes to them. The audio module stays out of the menu's startup graph. Matches also unlock
  the mixer on mount (the page has had a press), so the opening bell can ring.
- **`main game/scripts/verify-match-audio.mjs`** is new. It plays a Local Duel with cinematics on and logs every clip
  start.
- **`README.md`**'s Audio section is rewritten.

### 10.2 Verified

- `npm run test:play` 14/14, including 9 new tests. Every clip the rules can request is bundled and in the manifest;
  pleas end their words by 3.2 s; no file is above −0.9 dBTP; plus the rules themselves.
  `npm run test:settings` 61/61 and `npm run test:audio` 39/39.
- Desktop typecheck passes, also with `--noUnusedLocals`. `npm run build:desktop` and `npm run build:quest` pass;
  the match audio is in its own lazy chunk. `npm run check:sync` passes.
- `verify-match-audio.mjs` passes 9/9 against the dev server in Chrome, with the Setting 1 arena installed from the
  release and checked against its digests:
  - the opening bell and whisper;
  - recorded footsteps;
  - in exd5, the pawn pleads before the dagger and dies in the same voice, then the fall and the soul;
  - Qxd5's spell;
  - the check bell;
  - the rider and the sorceress dying in their own voices;
  - the rematch bell;
  - Fool's mate: the funeral bell, then the Ivory king's last words, then the closing cue, in order;
  - no page or console errors.
- The page's real sound output from that run was recorded, and Scribe transcribed the voices from it: "It begins
  again", "Wait, wait. I don't wanna die", "What, who's moving me? Let me go!", the fallen's whispers and "All of
  them, for this? I don't want to die."
- Every voice take passed Scribe (words) and every death cry passed earshot ("a person screaming in pain", z +4.2 to
  +5.4); the old cries were heard as "a cow mooing" in 11 of 12. Every effect passed its earshot check; the bell rule
  is in the design README. A listening reel was rendered with `tools/reel.py`: before, a scripted game, and the voices
  of the board. Scribe hears every plea through its mix.

### 10.3 Open

- **A person listening:** automation cannot judge the performances or the mix by ear. The creator's notes on the reel
  decide what is re-made. A line changes in `plan.json`, then `make.py voices --only <id>` and `make.py build`.
- **Tunable:** the plea chances, the 1.1 s grace and the whisper cadence (every 14 to 40 s) are constants in
  `shared/play/gambit-sound.ts`.
- **Memory:** decoded audio is about 120 MB, against about 55 MB for the old beds and cries. Most of it is the four
  beds; streaming the 90 s dirge through a media element would halve that if low-memory devices need it.
- **Not run here:** the standalone `web/` app's own typecheck and vitest (its dependencies are not installed). The
  shared files compile under the desktop typecheck.
- **Quest:** there is still no playable match there, and its Showcase boards are silent, as before.
