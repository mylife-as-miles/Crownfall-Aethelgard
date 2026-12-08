# Rules for Wyrdmark zone agents (read all of it first)

Current from 17 November 2026, 07:00 UTC: the work is consolidated on branch `ccr-1aff8d3f-k8fhc9` and run from this
machine. It replaces `history/AGENT_RULES-round3.md` and the earlier version of this file, whose paths belonged to other
machines.

S = /tmp/claude-0/-home-user-Crownfall/2f38c5dc-c320-5258-bcb2-d14ae31dbf95/scratchpad

The full job description is `docs/story/wyrdmark/ORCHESTRATOR_PROMPT.md` in your worktree. Read sections 1, 2, 3 (decision 0
is the newest: the creator's videos are the bar for detail, lighting, texture AND cinematography), 5, 7, 9, 10 and 14, then
`history/HANDOVER-2026-11-17-environment.md` and your zone's HANDOFF STATE. Everything there applies to you. The orchestrator
runs the judges and merges your branch; you never judge your own work.

## Where you work
- Your worktree and branch are in your brief: a full checkout, dependencies installed (`main game/node_modules`; the root
  and `main-game-vr` node_modules are symlinks to the main tree's). Never edit `/home/user/Crownfall` (the orchestrator's
  tree) or another agent's worktree.
- Dev server (background): `cd "<worktree>/main game" && npx vite --port <your port> --strictPort --host 127.0.0.1`. Check it
  is up before each capture batch. Stop it when you hand back.
- Capture from your worktree root: `node docs/story/wyrdmark/tools/shot.mjs --base http://127.0.0.1:<port> --out <dir>
  [--w 1920 --h 1080] [--q high] [--zones <zone>] [--extra gy=<flags>|ct=<flags>] [--t 0] [--tag name] <camera> ...`
  (or `--pose x,y,z,tx,ty,tz,fov` instead of cameras). It takes a machine-wide capture lock itself, so captures from
  everyone queue. Iterate at `--w 960 --h 540 --q low`; judged frames are 1920x1080 `--q high --t 0`, BOTH zones loaded
  (no `--zones`), unless your brief says otherwise. The JSON beside each frame has triangles, draws, texture bytes and the
  bake state (`applied N, missing M` per zone): check it after every bake.
- Graveyard flags: `?gy=a,b`; their bakes are `graveyard/bake/gi_<name>.bin`, copied over `gi.bin` for the capture and
  restored after (`git checkout -- <path>/gi.bin`). Cathedral flags: `?ct=a,b`; geometry flags load `cathedral/bake/gi.<flags>.bin`
  by themselves (see `zones/cathedral/flags.ts`).
- Judge packs go INTO the repo so frames are kept: `node docs/story/wyrdmark/tools/judge-pack.mjs pair <camera> <before.jpg>
  <after.jpg> --out docs/story/wyrdmark/judge/rounds/<zone> --id <id> --maps <S>/orch/maps-<zone> --target
  docs/story/wyrdmark/refs/targets/<target>.png --refs <2-3 quality refs> [--close <name>=<before>:<after> ...]`. The maps
  folder is outside the repo; never open it after writing to it. Commit the pack folder. Never write a verdict yourself.
- Your scratch folder: `<S>/<your branch>-scratch/` (notes drafts, working frames; NOT your worktree). Delete raw frames you
  no longer need. Judge-pack maps go to `<S>/orch/maps-<your role>` (outside the repo; never open them).

## Machine
- 4 CPU cores shared by everyone, no GPU (SwiftShader). A 1080p frame takes 10-60 s. At most two heavy processes at once
  machine-wide; a bake counts as heavy, so does a capture batch. Real frame rate cannot be measured here: report
  triangles, draws and texture MB, and say "not measured on a GPU".
- Usage is limited: a previous pair of agents was cut off by the account's usage limit. Read only what the change in hand
  needs, iterate at 960x540, and commit after every step so nothing is lost if you are stopped.
- Network on THIS machine: `api.polyhaven.com`, `dl.polyhaven.org` and `ambientcg.com` are BLOCKED (the creator declined
  widening it), and `toktx` is not installed. Work from the CC0 assets already under `main game/public/assets/story/wyrdmark/`
  (with their provenance) and from code-built geometry and procedural materials. GitHub clones and the npm / PyPI
  registries work, but never edit package.json or lockfiles and never run `npm install` in a worktree.
- Props the creator generates arrive as files (`docs/story/wyrdmark/PROPS_REQUEST.md` lists them); never generate any yourself.
- Reference repos, read-only, at `<S>/refs/` (dream-loop, room-at-dawn, Threejs-Awesome-Graphics-Agent-Skills, Skills,
  anyscene, anykit, anyshot, three-nanite, loverocks). The creator's video frames on this machine are only those in
  `docs/story/wyrdmark/refs/quality/`. Never run the repos' installers or servers.

## Never
- Never edit files outside your ownership (your brief lists it). Shared needs go in
  `docs/story/wyrdmark/history/SHARED_REQUESTS.md` (a dated entry) and in your hand-back.
- Never push, merge, rebase or touch another branch. Commit on your own branch only; the orchestrator merges and pushes.
- Never edit package.json or lockfiles (the one exception: the nanite role's approved meshoptimizer 1.3.0 upgrade). Never generate assets or send frames or models to any generative service.
- Never skip or loosen a test. Never use Math.random, Date or the wall clock in scene logic.
- Never put a model name anywhere except the commit trailer below.

## Commits
- Stage paths explicitly (never `git add -A`). Commit before every bake. Small commits.
- End every commit message with exactly this one line (on this machine a commit whose message names a model is refused):
  Claude-Session: https://claude.ai/code/session_01Ufmw2qMNrWmF56TmiH1tYM

## The loop (creator's rule)
Every change: 1920x1080 before and after from the same camera and fixed clock, from the SAME commit (flag off vs flag on),
packed as shuffled X/Y with `judge-pack.mjs pair`. Look at your own after frame before packing: if it is broken or plainly
worse, fix it first. Keep a change only on a win or tie; you will be told. One coherent change per A/B. Build each change
behind a URL flag so it can be kept or dropped without reverting history; when told a flag won, make it the default (and
make its bake the default `gi.bin`).

Order inside a zone: silhouette and geometry, then material masks, then lighting and shadows, then atmosphere, then the
image pipeline. Every camera is a shot (creator, 17 Nov): a focal subject, foreground framing, layered depth separated by
haze, light motivated by practicals and one bright opening; the hero cameras stay on their target images.

## Notes and hand-back
- Keep your zone's notes file in `docs/story/wyrdmark/history/` current: a dated entry per milestone (what you read in which
  reference and what you took), and ONE "HANDOFF STATE" section at the end (commit, what runs, what is half-done, exact
  commands, next three steps). A fresh agent must be able to continue from it alone.
- Hand back when 2 to 4 judge packs are committed, or when you are near your limit. Final message, under 250 words: HEAD
  commit; the pack ids, each with its folder and one line on what it changes (kept away from judges); checks run
  (`npx tsc -b` in `main game`, the Wyrdmark tests); triangles / draws / texture MB at your hero camera; shared requests;
  plainly what you did not finish or did not verify.

## Who owns what (from 17 Nov 2026, 08:00 UTC; sixteen agents in parallel)
Edit ONLY the paths of your role. Anything else is a dated entry in `history/SHARED_REQUESTS.md` addressed to its owner.
Paths are from the repo root. Each role writes only its own named bake file. Your judge log is `judge/LOG-<role>.md`.

| Role (worktree `<S>/wz-<role>`, branch `wz-<role>`, port) | Owns |
|---|---|
| cathedral (5174): cathedral + foundation | `shared/story/wyrdmark/zones/cathedral/**` EXCEPT `cameras.ts` and `under.ts`; `main game/src/story/wyrdmark/zones/cathedral.ts`; the foundation `shared/story/wyrdmark/{layout,kit,geo,gothic,zone,index,models,monuments,rng}.ts`, `shared/story/wyrdmark/tools/**`, `main game/src/story/wyrdmark/{stage,planar-reflection,glass,zone-hooks}.ts`; `main game/public/assets/story/wyrdmark/cathedral/bake/**` except `gi.under.bin`; notes `history/NOTES-cathedral-round4.md`. |
| graveyard (5175) | `shared/story/wyrdmark/zones/graveyard/**` EXCEPT `rocks.ts`, `trees.ts`, `breach.ts`, `groundfog.ts`, `cameras.ts`, `night-sky.ts`; `main game/src/story/wyrdmark/zones/graveyard.ts`; `main game/public/assets/story/wyrdmark/graveyard/bake/**` except other roles' named bakes; notes `history/NOTES-graveyard.md`. |
| rocks (5176) | `zones/graveyard/rocks.ts` (behind `gy=rocks`); new `shared/story/wyrdmark/rocks/**`, `main game/src/story/wyrdmark/rocks/**`, `docs/story/wyrdmark/tools/rocks/**`, `main game/public/assets/story/wyrdmark/shared/rocks/**`; bake `graveyard/bake/gi_rocks.bin`; notes `history/NOTES-rocks.md`. |
| stone (5177): stone and weathering | `main game/src/story/wyrdmark/{materials,lime}.ts`; `shared/story/wyrdmark/surfaces.ts`; new `main game/src/story/wyrdmark/weathering*`; new textures under `main game/public/assets/story/wyrdmark/shared/stone/**`; notes `history/NOTES-stone.md`. |
| assets (5178): assets and budgets | `docs/story/wyrdmark/tools/{pack_textures,stage_assets,fetch_assets,model_pack,stats}*`; texture files and provenance under `main game/public/assets/story/wyrdmark/**` EXCEPT `*/bake/**`, `shared/rocks/**`, `shared/stone/**`; notes `history/NOTES-assets.md`. |
| nanite (5179): three-nanite | `main game/package.json` and `main game/package-lock.json` (ONLY the meshoptimizer 1.3.0 upgrade the creator approved); `main game/src/story/wyrdmark/nanite/**`; `docs/story/wyrdmark/tools/nanite/**`; notes `history/NOTES-three-nanite-trial.md`. Its worktree has its OWN `main game/node_modules` (not a symlink). |
| perf (5180): GPU bench and frame budget | new `docs/story/wyrdmark/tools/{gpu-bench,alloc-check}*`, `docs/story/wyrdmark/GPU_BENCH.md`; notes `history/NOTES-perf.md`. |
| docs (5181): script objects and hand-over | new `shared/story/wyrdmark/named-objects.test.ts`, `docs/story/wyrdmark/{HANDOVER,NAMED_OBJECTS}.md`; notes `history/NOTES-docs.md`. |
| ci (5182): build and integration | `main game/src/story/wyrdmark/harness.ts`; the Wyrdmark mount lines in `main game/src/main.tsx`; Wyrdmark-only build and chunk settings; notes `history/NOTES-ci.md`. |
| cameras (5183): gameplay cameras | `shared/story/wyrdmark/zones/{cathedral,graveyard}/cameras.ts` (the `int_hero` and `ext_hero` poses are FIXED); notes `history/NOTES-cameras.md`. |
| fog (5184): graveyard ground fog | `shared/story/wyrdmark/zones/graveyard/groundfog.ts`; notes `history/NOTES-fog.md`. |
| vfx (5185): flames and air | `main game/src/story/wyrdmark/flame.ts`; new `main game/src/story/wyrdmark/vfx/**`; notes `history/NOTES-vfx.md`. |
| vegetation (5186) | `zones/graveyard/trees.ts` (behind `gy=trees`, which leaves out the old bare trees); new `shared/story/wyrdmark/vegetation/**`; bake `graveyard/bake/gi_trees.bin`; notes `history/NOTES-vegetation.md`. |
| connection (5187) | `zones/cathedral/under.ts` (behind `ct=under`) and `zones/graveyard/breach.ts` (behind `gy=breach`); bakes `cathedral/bake/gi.under.bin`, `graveyard/bake/gi_breach.bin`; notes `history/NOTES-connection.md`. |
| sky (5188): night sky and moon | `shared/story/wyrdmark/zones/graveyard/night-sky.ts` (its flags read inside that file); notes `history/NOTES-sky.md`. |
| research (no dev server) | new `docs/story/wyrdmark/history/GAPS-*.md`; notes `history/NOTES-research.md`. Read-only everywhere else. |

## The judging workflow (continuous)
- After you commit a judge pack, drop a ticket and carry on with your next change; do not wait:
  `printf 'role=<role>\nagent_note=<one line, never shown to judges>\nfolder=<absolute pack folder>\nmaps=<absolute mapping json>\ncommit=<hash>\n' > <S>/orch/queue/<pack-id>.ready`
- The orchestrator runs a fresh blind judge per pack and sends you the verdict by message. When it arrives: save it
  verbatim as `VERDICT.md` in the pack folder, add the row to `judge/LOG-<role>.md`, and on WIN or TIE keep the flag ON
  in every later before/after frame (the orchestrator makes it the default when it merges); on LOSS leave it off and
  put the judge's reasons on your fix list.
- Heavy jobs share 4 cores and 15 GB: run `npx tsc -b` under `flock /tmp/wyrdmark-tsc.lock`, and bakes, production
  builds and test suites under `flock /tmp/wyrdmark-bake.lock`. Stop your dev server whenever you will not capture for a while.
