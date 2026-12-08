# Audit detail: tests, tooling, repository and hosting

Part of `docs/GAME_AUDIT_FIX_PLAN.md`. Severity and evidence labels are defined there. Line numbers are for commit
`d04073b`.

## P1

### T-01 · One unit test fails: a stale count in the distant-coast preview test

- **Evidence (reproduced).** `npm run test:legacy:desktop` gives 268 of 269.
  `main game/src/legacy/aethelgard/distant-coast-preview.test.ts:286`: `assert.equal(outside.length, 1615)` gets
  3109.
- **Cause.** The pinned count and digest predate `refineEaldholtCoastalTransitions`. The code under test is the
  development-only village.
- **Fix.** Confirm the new geometry is intended, then regenerate the pinned count and digest. Do not skip the
  test.
- **Done when.** 269 of 269.

### T-03 · The arena files have no hosting plan

- **Evidence (measured and read).**
  - `main game/public/gameport/` is ignored by Git (`.gitignore:7`) and installed from release
    `gameport-2026-11-03`. A desktop build copies it into `dist`, which is 961 MB (670 MB of it the arenas).
  - Single files are 193 MB and 308 MB (`environment.glb`). Many static hosts refuse files this large.
  - `vite preview` serves them with `Cache-Control: no-cache` and no compression, so the probe's rematch
    downloaded the arena again.
  - No hosting configuration is in the repository (no workflow, no headers file, no host config), so production
    cache headers are unknown.
- **What it costs.** Until A-03 shrinks the files, a deployment may fail outright or serve hundreds of megabytes on
  every match with no caching.
- **Fix.** Decide the host with the creator. Serve arena files under content-hashed names with
  `Cache-Control: public, max-age=31536000, immutable`. If the game host cannot take large files, serve them from
  object storage or a CDN and point `main game/src/play/environment.ts` at that base URL.
- **Done when.** On the production host, a second match in the same arena transfers no arena bytes.

## P2

### T-02 · `verify-motion.mjs` fails in its Play section

- **Evidence (reproduced earlier in this branch's work).** `main game/scripts/verify-motion.mjs:164-191` expects
  Classic, Online Duel and Local Duel to open mode dialogs. Since commit `a0ff6e7`, Classic and Local Duel open
  match setup instead.
- **Side effect.** A failed run overwrites `main game/artifacts/motion/verification.json`. Restore it from Git
  after a failed run.
- **Fix.** Update the Play section to the current flow: setup screen for Classic and Local Duel, dialog for modes
  that are still unavailable.
- **Done when.** The script passes end to end.

### T-04 · Nothing runs the checks automatically, and the match controller is barely tested

- **Evidence (read).** The repository has no `.github` folder. `main game`'s `npm test` is a browser script
  (`scripts/verify.mjs`). `web/src/core/gameController.test.ts` has two tests, runs under `web/`'s own vitest
  setup, and is not part of any root script. `web/` dependencies were not installed in the audit environment, so
  those tests were not run.
- **What it costs.** M-01 to M-05 are plain logic bugs in a file with two tests. T-01 has been red without anyone
  being told.
- **Fix.** Add a root script for match tests that runs with the tools already installed (for example
  `tsx --test` over new `*.test.ts` files beside the controller, using a stub Worker as the scripts in
  `scripts/audit/match/` do). Add a workflow that runs the typechecks, every root unit script and `check:sync` on
  each push. Leave browser and headset checks manual.
- **Done when.** A push with a failing unit test shows a red check.

### T-05 · 354 MB of evidence files are tracked in Git

- **Evidence (measured).** `git ls-files "main game/artifacts"` lists 521 files, 354 MB. `main game` has 633 MB
  tracked in all; `.git` is 1.6 GB.
- **What it costs.** Slow clones and a slow CI checkout, growing with each evidence run.
- **Decision needed.** Removing them from history needs the creator's authorisation; history must not be
  rewritten without it.
- **Fix (proposed).** Keep small JSON reports in Git. Move screenshots and videos to release assets or leave them
  untracked, and add an ignore rule so new runs do not add more.
- **Done when.** `main game/artifacts` adds no new binary files in a normal evidence run.

### T-06 · Build output carries files the build never uses

- **Evidence (measured).** Desktop `dist` is 961 MB: the arenas (670 MB) and all of `public/assets`, including
  175 MB of development-only village files (L-07). Quest `dist` is 284 MB, most of it unused (Q-10).
- **Fix.** L-07 and Q-10, then T-03 for the arenas.
- **Done when.** Desktop `dist` without arenas is under 120 MB and Quest `dist` is about 100 MB.

## P3

### T-07 · Large JavaScript chunks

- **Evidence (measured).** Desktop: 8.8 MB of JavaScript in 164 chunks. Largest: `AethelgardPreview` 1,062 kB,
  `cloud-density.worker` 869 kB, `draco_decoder` 719 kB, `build-*` 702 kB, `index` 404 kB, `build.worker` 399 kB,
  `three.core` 373 kB, `three.module` 356 kB, `sceneEngine` 211 kB. Quest: 8.8 MB in 71 chunks; largest
  `world-initializer` 1,719 kB, `preview-experience` 1,095 kB, `environment` 917 kB, `physicsShape` 803 kB. Vite
  warns about every chunk over 500 kB.
- **Note.** The first load is modest (0.34 MiB of compressed JavaScript in the probe) because these chunks are
  lazy. The waste is in what is built and deployed.
- **Fix.** Keep the development-only chunks out of production (L-07, Q-10, Q-20). Then look at `index` (U-11).

### T-08 · The arena installer needs GitHub access and does not say so

- **Evidence (reproduced).** `node scripts/install-gameport-release.mjs --verify-only` fails with HTTP 404 when
  run without credentials, because it fetches `https://github.com/mylife-as-miles/Crownfall/releases/download/…`
  from a repository that is not public.
- **Workaround used in the audit.** Download each asset through the GitHub API with a token:
  `curl -sSL -H "Accept: application/octet-stream" https://api.github.com/repos/mylife-as-miles/Crownfall/releases/assets/<id>`.
- **Fix.** Read a token from the environment (`GITHUB_TOKEN`) when present and use the API asset URLs. Print a
  clear message on 404.
- **Done when.** The script installs and verifies the eight files in a fresh clone with a token set.

### T-09 · "GPU stall due to ReadPixels" warnings at menu start

- **Evidence (measured).** The probe logged this driver warning four times during boot. No menu source calls
  `readPixels`, `getImageData` or `toDataURL`, so the source was not found. It was seen under software rendering
  only.
- **Fix.** Check on a real GPU. If it appears there, find the caller with a breakpoint on
  `WebGL2RenderingContext.prototype.readPixels`.

## Checked and found sound

- Both typechecks pass.
- `npm run check:sync` and `npm run check:legacy:lazy` pass.
- Seven of the eight root unit suites pass in full; the eighth has one failure (T-01).
- Both production builds complete.
