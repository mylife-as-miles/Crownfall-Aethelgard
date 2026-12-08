# House Ealdholt opening: handover (13 Nov 2026)

The My Legacy opening film and its game integration, handed from the local desktop session to the creator's cloud
session to make the soundtrack.

## Where everything is

- **Game:** branch `feat/legacy-ealdholt-opening` of this repository (cut from `main` at 68c09bc8; not merged, no PR).
  The film plays once on a player's first visit to My Legacy, then My Legacy's own loading screen prepares the
  village and opens it. Later visits go straight to the loading screen. Key files: `shared/menu/opening-film.ts`
  (the record, the seen key, `ealdholtOpeningShouldPlay`), `main game/src/App.tsx`,
  `main game/src/legacy/aethelgard/EaldholtLoadingScreen.tsx`, `shared/legacy/aethelgard/loading-progress.ts`,
  Quest: `main-game-vr/src/quest-state.ts`.
- **The film's cut in the game:** `main game/public/video/crownfall-ealdholt-opening.mp4` (1280×720, 30 s, H.264 High
  3.1, AAC-LC 160 kbit/s with the soundtrack, 13,820,923 bytes), recorded in `provenance.json`, `SOURCES.md` and
  `shared/menu/opening-film.ts`. Loading backdrop: `main game/public/assets/legacy/ealdholt-loading.webp`.
- **The film's source:** https://github.com/mylife-as-miles/cines-engine, branch `crownfall-ealdholt-opening`,
  `films/crownfall-ealdholt-opening/`. Its `README.md` explains how it is made and has a section, "Making the soundtrack
  somewhere else". `LOOK.md` has the creator's direction and the rules.
- **How it is shot:** inside this game's own village renderer, through a hook that exists only in development builds
  (`main game/src/legacy/aethelgard/village-view.ts`, `?ealdholtFilm=1`, `window.__ealdholtFilm`). Reshooting needs
  the licensed village model (`private-assets/`, never committed) and a GPU, so it can only be done on the creator's
  machine.

## What is left

1. **Done (13 Nov 2026, the cloud session; film commit `e5e3297`).** The fourteen sounds made with Stable Audio 3.0
   Small SFX and all passed by earshot (the bell on its sixth take, with a deeper prompt), four music takes from
   Stable Audio 3.0 Small Music, seed 602 chosen for its shape (`audio/music/pick.json` says why), mixed by
   `tools/mix.py` to -16.2 LUFS, true peak -2.2 dBTP. Committed on the film's branch with the chosen take.
   The original brief was: follow the film's `README.md`, "Making the soundtrack somewhere
   else": the plan is `audio/sfx_plan.json` (one music cue, fourteen sounds, all times on the film's clock). Make the
   sounds and the cue with Stable Audio 3.0 Small (Soundbox and audio.cpp), check them with earshot, mix with
   `tools/mix.py` to `audio/ealdholt-opening-mix.m4a` (-16 LUFS, true peak under -1 dBTP), and commit the sounds, the
   chosen cue's `audio/music/pick.json` and the mix on the film's branch. The creator likes sound "few and quiet"
   under the music.
2. **Done (same day).** The mix is laid into the committed cut with the picture copied (`-c:v copy`, the H.264
   bitstream checked byte for byte against the silent encode) and `-shortest` added so the cut stays at 30.000 s;
   size, hash, audio wording, soundtrack credit, licence line and source commit updated in all three records, and
   the byline credits the music and sound. The original brief was: either on the creator's machine (`node tools/finish.mjs`, then
   `node tools/install_in_game.mjs`), or anywhere by replacing only the audio of the committed cut, keeping its picture
   bit for bit:
   `ffmpeg -i crownfall-ealdholt-opening.mp4 -i ealdholt-opening-mix.m4a -map 0:v -map 1:a -c:v copy -c:a aac -b:a 160k -ar 48000 -movflags +faststart out.mp4`.
   Then update the size and SHA-256 in `provenance.json`, `SOURCES.md` and `shared/menu/opening-film.ts`
   (`tools/install_in_game.mjs --cut out.mp4` does this), say that the track is no longer silent in those records,
   add the soundtrack credit (`credits.soundtrack`, the `ealdholt` byline in `opening-film.ts`), and fill in the
   film's source commit (recorded as `pending`).
3. **Run on the final cut (13 Nov 2026):** the four tests below (100 pass; run them after a build, which syncs the
   Quest's locale fonts that one of them reads), `npm run typecheck`, both builds, `npm run check:sync`,
   `npm run test:quest` (1,310 pass) and `npm run test:legacy` (1,288 pass). **Not run:** the browser pass of
   first-visit film, loading screen and village, because the village needs the licensed model, which is not in the
   cloud. The original list: from the repository root, both builds,
   `npm run check:sync`, the relevant tests (`node main-game-vr/node_modules/tsx/dist/cli.mjs --test
   shared/menu/opening-film.test.ts shared/menu/localization.test.ts main-game-vr/src/quest-state.test.ts
   shared/legacy/aethelgard/loading-progress.test.ts`), and a browser run of first-visit film, loading screen,
   village. The desktop and Quest typechecks and the film tests passed after the new text went in.
4. **Optional, on the creator's machine, on mains power:** the 1080p pass with motion blur
   (`node tools/shoot.mjs --out out/shoot --blur run:4,canopy:4,swoop:2,flyby:2`, about 90 minutes; the dev server and
   `node scripts/serve-private-village.mjs` must be running, and no game file may change during the shoot), then
   `finish.mjs` and `install_in_game.mjs`, and a new loading backdrop from frame 752.

## Open questions for the creator

- first-bloom's code has no stated licence. Two camera moves (the run from the fenced lane on, and the climb) and
  its `keys.js` are adapted from it; the author's permission should be confirmed before shipping.
- The game shows no villagers in this build's village, so the film has none.
- Translations of the film's description (es, fr, zh-CN, ja, pcm) are the agent's, not native-reviewed.
- The film plays in every build, desktop and Quest, on the first visit to My Legacy (13 November 2026): it is a
  finished cut in public/video and needs no village. A release build made with the verified village installed
  (`npm run assets:village:install`, then `npm run build`, on a machine with GitHub access) ships the village in its
  own files under `legacy/elderbloom/`, so the film is followed by the village's loading screen and the village; the
  GitHub release is not a runtime CDN, the game's own host serves the files. A build made without it says
  `release village not installed` and My Legacy's own screen follows the film. See
  `docs/legacy/environment/LOCAL_VILLAGE_SETUP.md`.
