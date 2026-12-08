# Pawn combat verification — 10 November 2026

This checkpoint extends the shared living-piece renderer used by **Play**.
It preserves the existing Play arena loader, board, assets and UI. No main-branch
merge, deployment or physical Quest verification is part of this checkpoint.

## Implemented and checked

- Thirty-two clips exported by Blender 4.3.2: sixteen for each existing Pawn rig.
  They include distinct thrust, shield-bash/thrust and feint/step/finish attacks,
  defenses, staggers, directional deaths, ready poses and recoveries.
- Actual Action markers embedded in GLB animation extras, including repeated
  foot plant/lift events. The JSON sidecar exporter also successfully exported
  eleven real events from `attack.bash-thrust:LeftToeBase` in the saved Blender
  authoring file.
- One bounded analytic contact solver. It restores sampled poses, checks joint
  ancestry, respects authored stance intervals, corrects the real weapon/socket
  targets and keeps the blocking shield facing the incoming actor.
- Deterministic compatible Pawn pairings, three real legal capture sequences,
  en passant's distinct victim square, undo and PGN import/export preservation.
  Fixed chess.js 1.4's wrapped-comment export joining `d5` and `2.` into `d52.`.
- Six spear contacts and two shield clashes measured using the original skinned
  source figures and actual equipped prop geometry. All eight residuals are
  below 0.005 board-world units; the maximum measured residual is approximately
  `4.22e-8`. Both blocking shields face the incoming actor at the clash marker
  (dot products greater than 0.75). See [contact-metrics.json](contact-metrics.json).
  These are numerical rig checks, not claims of rendered pixel precision.
- All eight pinned Pawn source GLBs restored through the committed fetcher into
  a fresh external cache and verified by size/SHA-256. Both final libraries'
  generator and socket-input hashes match their committed authoring inputs.

## Commands and results

| Check | Result |
| --- | --- |
| `cd web && npx vitest run` | 73 tests in 13 files pass |
| `cd web && npm run typecheck` | Pass |
| `npm run test:play` | 9 tests pass |
| `npm run test:showcase` | 23 tests pass |
| `npm run build:desktop` | Pass |
| `npm run build:quest` | Pass |
| `npm run check:sync` | Pass |
| Original-skin/prop contact checker | 8 contact checks pass |
| Blender Action sidecar export | Pass; 11 authored notifies |
| Python AST and downloader syntax | Pass |

Production builds retain existing large-chunk/import warnings. No hardware
frame-time, GPU-memory, physical Quest or art-quality score is claimed.

## Visual verification remains blocked

The final Play look installer still fails locally with:

```text
Missing or changed look asset: look/agx_mhc.bin. Supply --source <game-port folder>.
```

The pinned package is `shared/play/look-assets.json`: 23 files totalling
267,180,918 bytes. The old Gameport release is installed, but its original arena
GLBs/lightmaps do not supply the latest look package. The available GitHub
release inventory and the current `ccr-4d3989a0-txe83y`, `main`, PR #3 and partial
audit refs inspected in this session did not restore that package locally.
The creator reports another agent has fixed it elsewhere; do not overwrite that
agent's work, invent replacement assets or ask again for the same package.

No screenshot from an older Web route, fallback board, static render or studio
scene is accepted as proof of the current Play arena. Earlier failed capture
attempts are not visual acceptance. Once the package is reachable, install and
hash-verify it with the existing installer, then run the Play Local Duel route:
`e4 d5 exd5`, Undo, and captures selecting the other two pairings. Inspect actual
foot contact, shield orientation, crossfades, death floor clearance, effects and
camera before changing the draft status.

## Remaining scope

Pawn work is the first class integration. Other ranks still use their original
clips and, absent exported sidecars, legacy timing. Full cinematic playback in
the replay viewer is not wired: chosen pairings survive storage and are exposed
in replay frames, while the viewer still displays static positions (since 12 November Match
Replays perform recorded captures again: [PLAY_REPLAYS.md](../../../PLAY_REPLAYS.md)).
Per-class visual tuning and target-device measurements remain open. This is not the full
22-clip-per-archetype library or completion of every animation request.

Marker contracts/exporter and rig aliases/hierarchy checks were adapted from
draft PR #3 at `eec3d7d7405a5fca99914351ab82dd84b731a428`. Its separate CCD
solver is not stacked on the analytic solver. Unrelated audio changes from its
base branch were not imported. Authoring and provenance are documented in
[`scripts/chess/README.md`](../../../../scripts/chess/README.md).
