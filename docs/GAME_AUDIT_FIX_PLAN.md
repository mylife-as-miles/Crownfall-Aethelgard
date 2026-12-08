# Crownfall: game audit and fix plan

10 November 2026 · branch `ccr-4d3989a0-txe83y` at `d04073b`

This is a list of what is wrong with the game today (bugs, errors, lag, missing optimisation) and how to fix each
item. It is written for the coding agent who does the fixing. The audit changed no game code.

**Implementation update:** the later [Play quality review](play/QUALITY_REVIEW_2026-11-10.md)
records fixes on `codex/play-baked-arenas`. The original findings below retain
their audit-time evidence; they are not all current failures and not all closed.

## How to use this plan

1. Read "The problems that matter most" and "Work order" below.
2. Open the detail file for the area you are working on. Every finding there has an ID, a severity, the evidence,
   a fix and a "done when" check.
3. Measure before and after with the tools in "How to re-measure".
4. Follow "Rules for the fixes". Several items need the creator's decision first; they are listed under
   "Decisions for the creator".

| Area | Detail file | IDs |
| --- | --- | --- |
| Chess match: rules, clock, computer opponent, lifecycle | `docs/audit/match-logic.md` | M-01 to M-22 |
| Chess match: arenas, loading, rendering, GPU memory | `docs/audit/arena-rendering.md` | A-01 to A-29 |
| Desktop menu shell | `docs/audit/menu.md` | U-01 to U-18 |
| My Legacy (desktop) | `docs/audit/legacy.md` | L-01 to L-27 |
| Quest app | `docs/audit/quest.md` | Q-01 to Q-22 |
| Tests, tooling, repository, hosting | `docs/audit/tooling.md` | T-01 to T-09 |

**Severity**

- **P0**: an ordinary player hits it and the game is wrong or stuck.
- **P1**: lag, waste or a wrong result that most players will notice, or a failure with no recovery.
- **P2**: real, but it needs particular hardware or a particular path, or it costs less.
- **P3**: small.

**Evidence labels**

- **Reproduced**: a script ran and showed the failure. The script is named.
- **Measured**: a number from a script or from the browser probe.
- **Read**: the code was read and the lines are cited. It was not run.
- **Suspected**: it follows from the code, but depends on browser or hardware behaviour that was not tested.
- **Re-checked**: after the reviewer reported it, the lead auditor re-ran the script or re-read the cited lines.
  Findings without this mark come from one reviewer's reading only. Check the cited lines before you change them.

## How the audit was done

1. **Health run.** Both typechecks, every unit suite in the root `package.json`, both production builds,
   `check:sync` and `check:legacy:lazy`.
2. **Runtime probe.** The built desktop game was driven in Chrome by `main game/scripts/audit-runtime-probe.mjs`:
   menu, every tab, a Local Duel in Eclipse (three moves with a capture), a rematch, leaving, a duel in Violet
   Night, leaving. It recorded requests, bytes, draw calls, triangles, heap, WebGL contexts and errors.
3. **Five code reviews**, one per area in the table above. The reviewers read the code and measured files. None of
   them drove a browser.
4. **Re-check.** The highest-severity findings were re-run or re-read.

Limits of this audit:

- The machine has no GPU. WebGL ran in software at about one frame a second, so there are **no frame-rate
  numbers**. Draw calls, triangles, bytes, heap and context counts do not depend on the GPU.
- No Quest headset. Every Quest performance finding comes from code and file measurement.
- The private Ealdholt village model is not in the repository, so the village was not run.
- `web/` has no installed dependencies here, so its own vitest suites (including
  `web/src/core/gameController.test.ts`) were not run.

## Health today

| Check | Result |
| --- | --- |
| Typecheck, desktop and Quest | Pass |
| `npm run test:play` | 14 of 14 |
| `npm run test:settings` | 61 of 61 |
| `npm run test:audio` | 39 of 39 |
| `npm run test:showcase` | 23 of 23 |
| `npm run test:quest` | 1,031 of 1,031 |
| `npm run test:legacy` | 887 of 887 |
| `npm run test:characters` | 238 of 238 |
| `npm run test:legacy:desktop` | **268 of 269** (T-01) |
| `npm run check:legacy:lazy`, `npm run check:sync` | Pass |
| `npm run build` (desktop and Quest) | Pass, with warnings for chunks over 500 kB |
| `main game/scripts/verify-motion.mjs` | **Fails in its Play section** (T-02) |
| Runtime probe: page errors, failed requests | None |

## What a match costs today

Measured by the runtime probe on the built desktop game: Medium quality, 1600×900, served by `vite preview`.

| Step | Downloaded (MiB) | Requests | Draw calls per frame | Triangles per frame | JS heap (MiB) | WebGL contexts created so far |
| --- | --- | --- | --- | --- | --- | --- |
| Menu, first load | 9.05 | 42 | 1 | 40,455 | 23 | 2 |
| Eclipse match loaded | 298.13 | 203 | 725 | 2,568,091 | 702 | 3 |
| Eclipse rematch | 271.85 | 82 | 725 | 2,568,091 | 708 | 4 |
| Back on the menu | 0 | 14 | 1 | 40,455 | 79 | 5 |
| Violet Night match loaded | 392.07 | 90 | 727 | 4,259,581 | 939 | 6 |
| Back on the menu | 0 | 0 | 1 | 40,455 | 80 | 7 |

- The probe reports mebibytes: 1 MiB is 1.049 MB. The detail files give file sizes in MB, so the 277 MiB of arena
  here is the same 291 MB listed there.
- Of the 298.13 MiB for Eclipse, 277.19 is the arena, 15.31 is piece models from a third-party host and 5.36 is
  match sound.
- The rematch downloaded the whole arena again and made a new WebGL context.
- GPU objects created rose from 114 textures and 1,876 buffers after the first load to 361 textures and 5,955
  buffers after the third. Nothing in the code releases the earlier ones promptly (A-05).
- The longest single block of the main thread during a match load was 5.3 s. Software rendering inflates this
  figure; treat it as a sign of a stall, not as its length.

## The problems that matter most

1. **Undo breaks the board.** Undo takes the move back in the rules but leaves the 3D figures where they were
   (M-01). Playing as Obsidian, Undo after the computer's first move leaves a game nobody can move in (M-02).
2. **The clock runs while pieces are still animating.** A capture scene or a camera swing spends the opponent's
   time before they can touch a piece. A stalemate was scored as a loss on time (M-03).
3. **The arena lighting is loaded upside down.** About half of the lit scenery reads a black part of the light
   texture. Flipping it lights the floor and pillars correctly (A-02). See
   `docs/audit/eclipse-lightmap-as-loaded-vs-flipped.jpg`.
4. **Every rematch reloads the whole arena.** "Rematch" downloaded 285 MB again and built everything from
   nothing (A-01). The old match's GPU memory is not released (A-05).
5. **The arena files are far too large.** Eclipse is 291 MB and Violet Night 411 MB, with no compression. Most
   embedded images are never drawn (A-06). In Violet Night, three far-off props are 61% of all triangles (A-04).
   The whole set should come down to roughly 40–50 MB per arena (A-03).
6. **Leaving a match does not stop it.** A disposed match kept playing ten more moves and started a new background
   worker (M-04).
7. **Timed games do extra work ten times a second.** Each clock tick replays the whole game history and redraws
   the match panel: 10 ms per tick by move 60 (M-07).
8. **The computer opponent.** Hard thinks for 3.2 s and searches no deeper than Medium (M-08). If its worker
   fails, the match hangs with no message (M-06). Resuming a paused AI battle plays a stale move (M-05).
9. **The start of a match stalls.** The loading screen leaves before anything is on the graphics card, with the
   clock already running (A-08). The loading bar sits at 50% and 75% for most of the download (A-07). Nothing
   scales the arena down for a weak machine, and the match ignores the frame-rate limit (A-09, A-10).
10. **Quest.** A failed Enter VR shows nothing (Q-01). Films pause whenever both hands rest out of view (Q-02).
    The menu art takes about 272 MB of GPU memory (Q-03). Films are re-uploaded to the GPU on every frame (Q-04).
11. **My Legacy.** The automatic quality step-down measures the wrong thing and cannot see a slow graphics card
    (L-01).
12. **Menu.** Two ways to get a blank page with no message (U-02, U-03). The backdrop keeps rendering at full
    rate behind blurred screens (U-04).
13. **Checks.** One unit test fails (T-01), one verification script is out of date (T-02), and nothing runs the
    checks automatically (T-04).

## Work order

Do the phases in order. Inside a phase the order is a suggestion.

**Phase 1: match correctness.** Small code changes with unit tests. No art pipeline.

- M-01, M-02, M-13 (undo), M-03 (clock), M-04 (dispose), M-05 (pause), M-06 and M-21 (worker).
- Turn the scripts in `scripts/audit/match/` into unit tests as each is fixed.
- T-01 and T-02, so the checks are green before larger changes.

**Phase 2: stop reloading and leaking.**

- A-01 (rematch in place, keep the arena), A-05 (release GPU memory), M-10 (context loss), A-07 (abort a load),
  U-08 (menu contexts).

**Phase 3: arena lighting and files.**

- A-02 first. It is a one-line change plus a test, but it changes how both arenas look, so the creator approves
  the result.
- Then the asset pipeline: A-03, A-04, A-06, A-11, A-12, A-13, A-24, then A-22 and A-23.
- Then A-14 and A-15 (draw calls and shader), and T-03 (hosting).

**Phase 4: smoothness.**

- M-07, M-08, M-09, A-08, A-09, A-10, A-16, M-11, M-12.

**Phase 5: desktop menu.**

- U-01 to U-07, then the P3 items.

**Phase 6: Quest.**

- Q-01 to Q-04, then the P2 items. Performance claims need evidence from a headset.

**Phase 7: My Legacy.**

- L-01 to L-07 (what players reach today). L-10 onward before the Ealdholt village ships; it is a development-only
  route today.

**Phase 8: look of the match.** These need the creator's eye.

- A-17, A-18, A-19, A-27, A-28.

**Phase 9: housekeeping.**

- T-04 to T-09.

## Decisions for the creator

| Decision | Finding |
| --- | --- |
| Approve the look of both arenas once the lighting is the right way up | A-02 |
| Who shrinks the arena files: a script in this repository run on the artist's export, or the artist | A-03, A-04 |
| Where the game is hosted, and how files of 190–310 MB are served until they are smaller | T-03 |
| Whether films should pause when no hand is in view, and whether controllers may resume | Q-02 |
| Whether to host the piece models with the game instead of on the third-party host | A-21 |
| Whether to remove 354 MB of tracked evidence files from the repository | T-05 |
| Whether pieces should cast real shadows and metals reflect in the baked arenas | A-18, A-19 |

## Rules for the fixes

These come from `AGENTS.md` and the handover documents.

- Keep the desktop menu and the Quest menu in step. Shared content lives in `shared/menu/`.
- Do not hand-edit generated files. Quest asset copies are generated from the desktop assets.
- After changes run both builds and `npm run check:sync` from the repository root, plus the relevant tests.
- Quest comfort, tracking and performance claims need an active XR session on a headset. Emulation does not count.
- Do not merge or deploy without authorisation. Do not rewrite history.
- A new dependency (for example a glTF optimiser for A-03) is a decision to raise first.
- One finding per commit where practical, with its "done when" check in the commit message.

## How to re-measure

**Runtime probe** (bytes, draw calls, triangles, heap, contexts, errors):

```sh
npm run build:desktop                                        # repository root; arenas must be in "main game/public/gameport"
cd "main game" && npx vite preview --port 5198 --host 127.0.0.1 --strictPort
CHROMIUM_PATH=/usr/bin/google-chrome node scripts/audit-runtime-probe.mjs http://127.0.0.1:5198 ../artifacts/audit/probe.json
```

**Match rules** (each prints what it found; run from the repository root):

```sh
main-game-vr/node_modules/.bin/tsx scripts/audit/match/undo.mts                    # M-02, M-13
main-game-vr/node_modules/.bin/tsx scripts/audit/match/clock-during-animation.mts  # M-03
main-game-vr/node_modules/.bin/tsx scripts/audit/match/disposed-and-paused.mts     # M-04, M-05
main-game-vr/node_modules/.bin/tsx scripts/audit/match/snapshot-cost.mts           # M-07
main-game-vr/node_modules/.bin/tsx scripts/audit/match/search-cost.mts             # M-08, M-21
main-game-vr/node_modules/.bin/tsx scripts/audit/match/replay-capture-cost.mts     # M-19
```

**Arena files** (`G="main game/public/gameport"`):

```sh
node scripts/audit/arena/glb-stats.mjs "$G/scene-01/arena.glb"                         # sizes, triangles, attributes
node scripts/audit/arena/largest-meshes.mjs "$G/scene-02/environment.glb"              # A-04
node scripts/audit/arena/unused-images.mjs "$G/scene-01/arena.glb"                     # A-06
node scripts/audit/arena/lightmap-sampling.mjs "$G/scene-01/arena.glb" "$G/scene-01/arena.exr"   # A-02, A-23
node scripts/audit/arena/duplicate-bytes.mjs "$G/scene-01/arena.glb"                   # A-13
node scripts/audit/arena/shared-bytes.mjs "$G/scene-01/environment.glb" "$G/scene-02/environment.glb"   # A-13
```

**Arena lighting, by eye** (A-02): `main game/scripts/audit-lightmap-ab.mjs`; usage is in its header.

The arena files are not in Git. Install them from release `gameport-2026-11-03` with
`scripts/install-gameport-release.mjs`; it needs GitHub access to the repository (T-08).

## What was not checked

- Frame rate, GPU time and GPU memory on real hardware.
- Anything on a Quest headset.
- The Ealdholt village at run time.
- `web/`'s own test suites.
- The capture and spell choreography in `web/src/scene/sceneEngine.ts` (lines 1384 to 2434) beyond a skim.
- The vendored source worlds in `shared/legacy/worlds/` (about 106,000 lines).
- Character runtime internals (`crowd-residents.ts`, `household-residents.ts`).
- The old `web/` shell (`GameShell.tsx`, campaign) except where it was compared with the main game.
- Cache headers and file-size limits of the production host. No hosting configuration is in the repository.
- Whether menu sound can stay locked in a real browser (U-01). Automated key presses count as a user gesture, so
  the test could not show it.
