# Play quality review — 10 November 2026

This records the review/fix loop on `codex/play-baked-arenas`. It is not an AAA
or 9/10 visual certification. Tests establish the behavior listed below; actual
arena composition, animation appeal, audio balance and device performance need
rendered evidence with the pinned Play assets.

## Integration

Merged the published `ccr-4d3989a0-txe83y` snapshot `0cbf349` in `45eaee5`.
Kingdom armies, army-owned weapons, flesh sounds, prologue, rigged wyvern and
the existing end-game audio mix are retained. The contact solver remains a
single `ContactIK`; the witness dispatcher remains `BoardReactionDirector`.

The new catalog/runner under `web/src/scene/combat/` is present and tested.
**Its all-class stage adapter is not wired into SceneEngine.** The live arena
still uses the paired-capture runtime and the authored Pawn tuples. Presence
of the new catalog does not establish that every capture plays those sequences.

## Review passes and fixes

| Pass | Reproduced issue / review finding | Result |
| --- | --- | --- |
| 1 | Opponent loses decision time during cinematic input lock; late move can beat a timer tick | Charge the last partial tick before moving, suspend charging during presentation, resume at settlement; six initial regressions pass |
| 2 | Undo leaves Play figures on old squares; old scene cleanup can detach the replacement animator; terminal takebacks mishandle clocks | Dedicated `rewind` event, owned subscriptions/animator cleanup, disposal generation, validated terminal takebacks |
| 3 | Invalid weights/targets poison IK; malformed metadata bypasses contact requirements | Reject nonfinite inputs/tracks and inconsistent markers; source-rig qualification |
| 4 | Kingdom merge changes rig ownership from board side to army; new Director uses ES2022 `.at()` | Qualified libraries follow actual army source URLs, shared downloads deduplicate, stale completion is ignored; ES2020-compatible indexing |
| 5 | Old AI replies clear the next match's thinking state; pause/resume launches a duplicate search; empty replies lack request IDs | Generation ownership, retained paused-reply ownership, identified empty/error worker messages |
| 6 | Undo of the computer's opening leaves no human turn; clock ticks rebuild all history/PGN | Refuse opening-only AI takebacks; cache position-derived data, invalidate on move/comment, takeback, reset and replay seek |
| 7 | Failed/blocked/silent computer worker leaves a match stuck | Bounded watchdog, worker recycling, validated replies, paused turn with **Retry computer** in both desktop shells; same position/difficulty, no substituted move or fabricated result |

The first clock pass reproduced five failing cases; the takeback pass four;
invalid-IK pass two. Later tests reproduced both stale-search cases, duplicate
search on resume, opening-only Undo and repeated history work before their fixes.
This is a code-review loop, not independent art-critic scoring.

The merged regression run also found the existing Atlas book set missing from
the combined Chronicles provenance file. Its four maps and source manifest are
now listed with the existing source licence, generator and pinned hashes.
`generate-archive-textures.ts --manifest-only` refreshes metadata without
repainting assets, and refuses altered room textures or book bakes.

## Verification

- Web unit/adapter suites: **148 passing tests in 27 files**.
- Chromium browser suites: **3 passing tests** (board binding/picking and calendar;
  these are not screenshots of the actual Play arena).
- Shared/Desktop Play: **68 passing tests**; Showcase/replay: **23**.
- Settings/menu: **70**; soundtrack/audio: **39**.
- Full Quest/native/shared regression rerun: **1,042 passing tests**, zero
  failures. It uses the same files as `npm run test:quest`, with test concurrency
  limited to two on the shared host.
- Original skinned Pawn/prop checker: **8 contacts pass**, including shield-facing
  checks, with the source army's actual loadout. This measures board-world units,
  not pixels or physical metres. The library and rig assets are unchanged.
- Chronicles material/provenance suite: **7 passing tests**; all 50 room-texture
  hashes remain unchanged and the five book-set entries match their own manifest.

- Web ES2020 typecheck, Desktop build/typecheck, Quest build/typecheck and
  `npm run check:sync` pass. Build chunk-size warnings remain; they are not
  hardware performance measurements. No physical headset was used.

[Merged Pawn contact measurements](evidence/quality-review-2026-11-10/pawn-contacts.json)
include the eight residuals (maximum approximately `4.22e-8` board-world units).

The existing `scripts/audit/match/snapshot-cost.mts` benchmark now reports warm
snapshot assembly below its 0.01 ms reporting precision at 20–200 plies. The
regression test also verifies zero history/PGN rebuilds on five clock ticks.
The before/after runs were on a shared CPU host with varying contention; this
is not a frame-rate claim. History generation still costs work when a move
changes the position, and React still receives clock state notifications.

## Acceptance gates still open

1. **Actual Play look assets.** `node scripts/install-look-assets.mjs` still
   requires the pinned 23-file `game-port/look` / `exports_ktx2` package. Its
   first missing file is `look/agx_mhc.bin`. Existing old Gameport assets are
   not equivalent. The creator says another agent has the package; do not
   replace it with invented assets or ask again for the same upload.
2. **Rendered and audible review.** Verify Pawn exchanges from all directions,
   army swaps, shield orientation, witnesses, check/checkmate, skip, wyvern
   captures, subtitles and the full audio mix in that actual arena.
3. **Director runtime integration.** Wire and validate the catalog's real stage
   adapter, class-specific clip availability, skip/cancel and cinematic replay.
   Do not stack another solver, witness loop or killing-strike audio path.
4. **Measured hardware budgets.** Record desktop GPU frame time/memory and a
   physical Quest session where applicable. Standalone Quest has no immersive
   Play arena here; native builds/tests do not certify one.
5. **Remaining project audit.** Unmarked findings in `docs/audit/` remain open
   for rechecking. This pass does not certify the broader world/environment,
   Legacy population, every UI flow or all of the audit's performance claims.

An overall AAA score remains **unverified** while these gates are open.

The later `8122dd9` Pawn-stage publication has now been checked in an isolated
integration: [review, results and follow-up patch](integration/PAWN_8122_REVIEW.md).
That review advances the Pawn runtime gate; it does not wire all piece classes
or apply the later stage to this branch's primary runtime.
