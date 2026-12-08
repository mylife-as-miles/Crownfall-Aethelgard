# Rules for Wyrdmark zone agents (read all of it first)

S = /tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad

The full job description is `docs/story/wyrdmark/ORCHESTRATOR_PROMPT.md` in your worktree. Read sections 1, 3, 5, 6, 7,
9, 10 and 14 before you start, and your zone's HANDOFF STATE in `docs/story/wyrdmark/history/`. Everything there
applies to you. The orchestrator (the lead) runs the judges and merges your branch; you never judge your own work.

## Where you work
- Your worktree and branch are given in your brief. It is a sparse checkout: code, `docs/story/`, the shared assets and
  YOUR zone's assets under `main game/public/assets/story/wyrdmark/`. The other zone's assets are served read-only from
  the integration tree by your dev config, so captures with both zones still work.
- Dev server (background, never under flock): `cd "<worktree>/main game" && npx vite --config $S/<your branch>/vite.config.ts
  --port <your port> --strictPort --host 127.0.0.1`. Stop it when you hand back.
- Capture: `node docs/story/wyrdmark/tools/shot.mjs --base http://127.0.0.1:<port> --out <dir> [--w 1920 --h 1080] [--q high]
  [--zones <zone>] [--extra gy=<flags>] [--t 0] [--tag name] <camera> ...` from your worktree root. It takes a machine-wide
  capture lock itself. Work at 960x540 `--q low`; judged frames are 1920x1080 `--q high`.
- Judge packs: `node docs/story/wyrdmark/tools/judge-pack.mjs pair|full ...` with `--out $S/orch/judge/queue` and
  `--maps $S/orch/judge/maps`. Never open the maps folder after writing to it, never write a verdict yourself.
- Your scratch folder: `$S/<your branch>/` (notes, shots). Keep it under 300 MB; delete raw frames you no longer need.

## Never
- Never edit files outside your ownership (your brief lists it). Shared needs go in
  `docs/story/wyrdmark/history/SHARED_REQUESTS.md` (append a dated entry) and in your hand-back.
- Never push, merge, rebase, or touch another branch. Commit on your own branch only; the lead merges and pushes.
- Never edit /home/user/Crownfall (the main tree), package.json or lockfiles.
- Never generate assets or send frames or models to any generative service. CC0 only, with provenance.
- Never skip or loosen a test. Never use Math.random/Date/wall-clock in scene logic.
- `rm "$VAR/..."` is blocked: use literal paths or `unlink`. Foreground `sleep` is blocked: run long jobs in the
  background and poll briefly.
- Machine: 4 CPU cores shared with the other zone agent, no GPU (SwiftShader), under 2 GB free disk. At most two heavy
  processes at once (a bake counts as heavy).

## Commits
- Stage paths explicitly (never `git add -A`). Commit before every bake. Small commits.
- End every commit message with exactly:
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01A8JfgudBGJa2MHqXpBHSsJ
- No model names anywhere else.

## The loop (creator's rule)
Every change: 1920x1080 before and after from the same camera and fixed clock, packed as shuffled X/Y with
`judge-pack.mjs pair`. Keep a change only on a win or tie; you will be told. Group work into coherent changes, one
variable per A/B where possible. Build each change behind a URL flag (as the graveyard's `gy=` flags do) so the lead can
keep or drop it without reverting history; when told a flag won, make it the default.

## Notes and hand-back
- Keep `$S/<your branch>/NOTES.md` with a dated entry per milestone and a HANDOFF STATE section (commit, what runs, what
  is half-done, exact commands, next steps). Write it before you run out of context.
- Hand back when a batch of 2 to 5 judge packs is queued, or when you are near your limit. Final message: HEAD commit,
  the queued pack ids and what each changes (the lead keeps this away from judges), checks run (`npx tsc -b` in
  `main game`, the Wyrdmark tests), measured triangles/draws/texture memory at your hero camera, shared requests, and
  plainly what you did not finish or did not verify.
