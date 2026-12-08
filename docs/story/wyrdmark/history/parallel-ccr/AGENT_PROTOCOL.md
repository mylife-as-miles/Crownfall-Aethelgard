# Wyrdmark: working protocol for zone agents

Read `ORCHESTRATOR_PROMPT.md` (all of it) first. This file is how the work is run on the current machine.

## Machine

- No GPU. Rendering is headless Chromium on SwiftShader, 4 CPU cores, shared by every agent. A 1080p frame takes
  10 to 60 s. Real frame rate cannot be measured here: keep to the triangle, draw and texture budgets and say
  "not measured on a GPU" in every report.
- Each zone agent has its own git worktree, its own branch and its own dev server port. Never work in another
  agent's worktree or in `/home/user/Crownfall` (the orchestrator's tree).
- Start your dev server from `<worktree>/main game`: `npx vite --port <your port> --strictPort --host 127.0.0.1`
  (background it; check it is still up before each capture). Export `WYRDMARK_BASE=http://127.0.0.1:<your port>`.
- Captures: `node scripts/wyrdmark/shot.mjs --out <dir> --t 0 [--zones ...] [--extra gy=...] <camera> ...`. It takes a
  machine-wide lock itself, so captures from different agents queue. Use `--w 960 --h 540` for working previews and
  1920x1080 only for frames that go to a judge.
- Bakes use every core. Commit before a bake, run one bake at a time, and do not start a capture loop while baking.
- Reference repos are cloned read-only at `/tmp/claude-0/-home-user-Crownfall/2f38c5dc-c320-5258-bcb2-d14ae31dbf95/scratchpad/refs/` (dream-loop, room-at-dawn,
  Threejs-Awesome-Graphics-Agent-Skills, Skills, anyscene, anykit, anyshot, three-nanite). Do not run their
  installers or servers. Video frames: use `docs/story/wyrdmark/refs/quality/` (the full-rate frame folders are not on
  this machine).
- Network (this machine, 17 Nov 2026): Poly Haven, ambientCG and GitHub release downloads are BLOCKED; the creator
  declined widening it for now. Work from the CC0 assets already under `main game/public/assets/story/wyrdmark/`
  (with their provenance) and from code-built geometry and procedural materials. `toktx` is not installed. Package
  registries (npm, PyPI) are reachable, but do not edit `package.json` or lockfiles. Do not call generative services yourself: props the creator generates arrive as files (see `PROPS_REQUEST.md`).
- Worktrees and ports on this machine: cathedral agent `/tmp/claude-0/-home-user-Crownfall/2f38c5dc-c320-5258-bcb2-d14ae31dbf95/scratchpad/wt-cathedral` (branch `wy-cathedral`, port 5174),
  graveyard agent `/tmp/claude-0/-home-user-Crownfall/2f38c5dc-c320-5258-bcb2-d14ae31dbf95/scratchpad/wt-graveyard` (branch `wy-graveyard`, port 5175). The orchestrator's tree is
  `/home/user/Crownfall` (port 5173). `node_modules` in each worktree are symlinks to the orchestrator's: never run
  `npm install` in a worktree.

## One turn of work

A turn is a batch of up to three coherent changes, each its own commit, each with its own judge pack.

1. Look first. Open the target at full size, the current frame, and the judges' lists. Name the problem precisely.
2. Make ONE coherent change. Typecheck (`cd "main game" && npx tsc -b`) and run the Wyrdmark tests. Rebake if
   geometry or baked lights changed. Commit code and bake together.
3. Capture AFTER at 1920x1080, fixed clock `--t 0`, from the hero camera plus 1 to 3 close-ups that show the change.
   BEFORE is the previous kept state from the same cameras (reuse the last kept "after").
   LOOK at your own after frame before packing it. If it is broken or plainly worse, fix it first.
4. Pack: `node scripts/wyrdmark/judge-pack.mjs pair <camera> <before.jpg> <after.jpg> --out docs/story/wyrdmark/judge/rounds/<zone>
   --id <id> --maps docs/story/wyrdmark/judge/maps --target docs/story/wyrdmark/refs/targets/<target>.png
   --refs <2-3 quality refs> [--close name=<before>:<after> ...]`. Commit the pack.
5. Next change on top (its BEFORE is this change's AFTER). After at most three, stop the turn.
6. Final message of the turn, under 250 words: for each change the pack id, its absolute folder, the commit, one
   line on what it is; then triangles / draws / texture MB at the hero camera; then anything broken or unverified.
   Do not describe the change inside the pack folder: judges must not learn what changed.

The orchestrator runs one fresh judge per pack and sends back the verdict blocks. Then:
- WIN or TIE: kept. Put "worse in winner" on your fix list.
- LOSS: `git revert` that commit (and fix what depended on it). A loss on execution is not a loss on direction.
- Log every verdict in `judge/LOG-<zone>.md` and save it as `VERDICT.md` in the pack folder.

Never judge your own work, never tell a judge anything, never read a mapping file before the verdict is in.

## Notes and hand-over

Keep `docs/story/wyrdmark/history/NOTES-<zone>.md` current: a dated entry per milestone (what you read from which
reference and what you took from it, what you measured), and ONE "HANDOFF STATE" section at the end, rewritten each
turn: exact commit, what runs, what is half done, exact commands, the next three steps, the fix list. A fresh agent
must be able to continue from that section alone.

## Rules that bite

- File ownership is strict (section 8 of the orchestrator prompt). A needed change in someone else's files is a
  written request in `history/SHARED_REQUESTS.md`, not an edit.
- Environment only. CC0 assets or creator-supplied generated props, all with provenance. Never generate assets yourself. No secrets. No `Math.random`, `Date` or wall
  clock in scene logic. No edits to `package.json` or lockfiles. Never skip or loosen a test.
- No AI model names in code, comments, docs or commit bodies.
- Do not push, do not open pull requests, do not touch `main`. Commit on your own branch only; the orchestrator
  merges and pushes.
- Report what is true: a frame you did not render is "not verified".
- Order of work: silhouette and geometry, then material masks, then lighting and shadows, then atmosphere, then
  the image pipeline last. "Make it beautiful" is never a post-processing task.
- Every camera is a shot (creator, 17 Nov 2026): a focal subject, foreground framing, layered depth separated by
  haze, light motivated by practicals and one bright opening. The two hero cameras stay on their target images.
