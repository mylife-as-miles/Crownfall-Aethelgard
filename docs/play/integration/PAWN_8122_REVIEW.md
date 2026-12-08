# Pawn Director integration review — 10 November 2026

Reviewed `38188e150be34709394114baa887252269adbc1b` with the later published
`ccr-4d3989a0-txe83y` snapshot `8122dd903e04419d58655d6f97d03e99774c43f2`.
The combined code was built and tested in a separate local worktree. The
filming checkout and either published runtime branch were not merged by this
review. The review merge is retained locally at `2e362a8`.

## Merge resolution verified

The five conflicts match the integration report:

- `gameController.ts`: retain the position cache and its invalidation **and**
  the army/no-repeat fight memory and its trimming. Keep the owner-aware
  animator registration, paused retry and decision-clock fixes.
- `sceneEngine.ts`: retain subscription cleanup **and** combat cancellation.
  `rewind` rebuilds the board, which increments the board revision, cancels
  `CombatControl`, and closes the paired session. Dispose performs both cleanup
  operations as well.
- `MatchExperience.tsx`: retain the rewind-driven Undo handler and the computer
  Retry UI. Remove the extra one-line `resync()` so an accepted takeback rebuilds
  once.
- `combat/director.ts`: the ES2020 indexing fixes are equivalent.
- Chronicles provenance: retain the Codex combined manifest and its generator's
  pinned, metadata-only refresh.

The exact-source rig guard remains intact. Authored libraries follow the actual
Aethelgard/Solforiz army source URLs, including shared or swapped board colours.
Korvenia's musket Pawns retain their existing fallback. The combined roster and
duel tests pass. All-class choreography remains a separate integration task.

## Additional fixes from the review

[pawn-director-8122-camera.patch](pawn-director-8122-camera.patch) applies cleanly
to the published `8122dd9` tree, checked with a separate Git index. It changes
three files:

1. `SceneEngine.playDirectedCombat` captures camera ownership before asynchronous
   preparation. Later camera cues and lens restoration check both that ownership
   and the board revision. Previously the old restoration tween could change a
   freshly reset board's lens or override a newly selected camera.
2. The helper rechecks board ownership immediately after stride preparation.
   Previously a reset during loading still allowed the old fight to focus the
   camera, wake its victim and start a plea before noticing the reset.
3. Three new tests call the actual SceneEngine helper/rebuild adapters with real
   session/tween clocks and observed figure/audio hooks. All three fail before
   the fix and pass after it. The shared source-wiring test now permits the
   subscription-cleanup call between disposal and fight cancellation; that
   source-format assertion was the initial combined suite's only failure.

Apply from the repository root once the runtime merge is ready:

```sh
git apply --check docs/play/integration/pawn-director-8122-camera.patch
git apply docs/play/integration/pawn-director-8122-camera.patch
```

The patch is an integration handoff. It is not applied to the primary
`codex/play-baked-arenas` runtime, which does not yet contain the later Pawn stage.

## Actual checks

- **151 Web tests** in 28 files, including the existing clock/Undo/AI/rig suites
  and the three new lifecycle checks.
- **90 shared/Desktop Play tests**, including directed Pawn exchanges, en passant,
  no-repeat memory/Undo, 13 exchange-cue families, single strike/body-fall/witness
  paths, cancellation and skip.
- **23 Showcase/replay tests**.
- **10 distant-coast checkpoint tests**, covering the other branch's revised
  accepted-terrain fixture.
- Web ES2020 typecheck, Desktop and Quest builds/typechecks, and shared sync pass.

These are code, adapter and asset-contract checks. No new real-arena film,
independent art score or physical hardware result was produced here. Existing
critic footage can assess its filmed performance; it does not establish the
reset/camera-loading fixes above. The current Play look package is still absent
from this review workspace.
