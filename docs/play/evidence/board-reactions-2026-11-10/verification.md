# Living battlefield verification — 10 November 2026

Branch: `codex/play-baked-arenas`, extending `8f28c42`.

Implemented in the existing Play renderer: bounded witness reactions, rank and
faction profiles, approximate board visibility, event/cooldown limits, guarded
checked Kings and a nonlethal checkmate tableau. Six seconds of camera framing
can be skipped with Escape or the header button. The result remains authoritative
while its panel waits for the camera. Reset, camera changes and disposal cancel
old framing and release input/results visibility.

## Verified checks

| Command / check | Result |
| --- | --- |
| `cd web && npx vitest run` | 98 tests in 17 files pass |
| `cd web && npm run typecheck` | Pass |
| `npm run test:play` | 9 tests pass |
| `npm run test:showcase` | 23 tests pass |
| `npm run build:desktop` | Pass |
| `npm run build:quest` | Pass |
| `npm run check:sync` | Pass |
| Original skinned Pawn / equipped-prop checker | 8 contact regressions pass |
| `git diff --check` | Pass |

The new policy tests exercise distance, occlusion, faction/rank differences,
primary combat ownership, duplicate events, cooldowns, total active budgets,
Low head-only reactions and deterministic selection after reset. Royal-state
tests use actual legal FENs, double check, Fool's Mate and stalemate.

Skeletal tests measure rotations, an actual foot bone's world position and board
anchors; they verify that witnesses flinch away from a fight, overlays expire,
reduced motion clears them and dying figures do not become witnesses.

Adapter tests invoke the actual SceneEngine methods with observed actors and
real GameController positions. They verify settled-only check reactions,
clearing check, both Kings surviving checkmate, the close/final-wide camera
calculation, skip, input/results release and cancellation. They do not create a
WebGL renderer and are not visual evidence. The original GLB/prop checker
separately verifies that the primary Pawn contact work remains compatible.

## Outstanding acceptance

The latest Play look package remains absent locally. Its installer previously
identified `look/agx_mhc.bin` as the first missing file; exact package identity
and source references remain in [Pawn verification](../pawn-combat-2026-11-10/verification.md).
There is no new actual-arena screenshot, recording, art score or hardware timing
for this change. Do not substitute old Web, fallback or studio screenshots.

The ongoing kingdom/wyvern integration was inspected through `c9ae7da` without
merging it into this worktree. Tests above belong to the Codex branch. They do
not establish that the other branch's final merge, all three kingdoms' rigs,
musket contacts, wyvern captures or combined audio pass. That validation is
still needed after the integration lands. Preserve the kingdom branch's
`audio.endGame` and silent-board behavior; this change does not add new funeral
audio or royal dialogue assets.

No physical Quest session was run. The Native build/sync remain regression
checks because immersive chess is not implemented on that platform here.
Static replay viewing still needs cinematic playback integration (since 12
November Match Replays stage check and checkmate again: docs/PLAY_REPLAYS.md). No 9/10
visual acceptance is claimed.

## Actual Play acceptance route

Once the existing look assets and the completed merge are available:

1. Run Local Duel in the real Play arena and play `e4 d5 exd5`. Inspect a few
   nearby witnesses, a composed Queen, and distant pieces keeping their idles.
2. Repeat with all three kingdom selections, ranged/musket and wyvern captures.
   Connect each new attack's actual impact to the witness dispatcher once,
   supplying attacker/victim context. Verify there is no extra witness or audio
   loop on top of the existing Combat Director.
3. Give and escape check. Verify the King and protectors look at the actual
   threat, repeated state notifications stay quiet, and undo restores the board.
4. Play `f3 e5 g4 Qh4#`. Inspect the living King, nearby army, funeral audio,
   close/hold/pullback and the results panel. Test Skip ending, Escape, Rematch,
   camera changes and Reduced Motion.
5. Change quality during the sequence. Confirm the observer cap changes, a
   pending figure rebuild completes safely, and no old shot touches the new
   board. Record real GPU/frame-time data separately from visual review.

Architecture, event ownership and merge notes are in
[BOARD_REACTIONS.md](../../BOARD_REACTIONS.md).
