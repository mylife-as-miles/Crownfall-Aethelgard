# GemRB source integration review — 14 November 2026

Reference: `gemrb/gemrb`, `master` pinned to
[`4fe9146a1b46bd80d21271f87ce48aa6093807e0`][pin]. This review inspected actual
source and licence declarations. No engine, game assets, runtime code or dependencies
were imported, and GemRB was not built or benchmarked here.

## What is available

GemRB is an open-source reimplementation of the Infinity Engine used by the original
Baldur's Gate, Icewind Dale and Planescape: Torment. Its [README][readme] requires
original game data to play those games; the repository includes a small separate demo.
It is a native C++ engine with script, actor, map, animation and pathfinding systems.
It is not a Three.js library or a source of Crownfall GLB character animation clips.

## Selected implementations

| Actual source | Verified mechanism | Concrete My Legacy integration candidate |
| --- | --- | --- |
| [Scriptable action processing][actions], [script interruption gates][interrupt] and [script dispatch contract][dispatch] | A blocking current action remains active across ticks until explicitly released. Non-interruptible/override actions guard against replacement. Pending movement includes an in-flight path search. | Extend routine execution into persistent resident action sequences: reach a workplace, acquire its station, perform qualified work, then release it. A safety interruption suspends the sequence without completing travel or granting labour. |
| [PathFinderScheduler request/synchronization API][scheduler], [implementation][scheduler-code] and [early result drain][drain] | Workers read actor/terrain snapshots, not live actors. New requests cancel older requests for the same actor. Cancelled/stale results are discarded. A current path can remain active while its replacement is calculated. Completed results are collected before actor movement. | Put expensive resident route preparation behind bounded worker requests with exact world/source/navigation revision stamps. Publish only a still-valid result at a causal simulation boundary; unloading a rendered model must not erase the resident or leave a live request. |

GemRB's [pathfinding documentation][path-doc] describes its current worker implementation,
including fallback modes and request lifetime. These are backed by source inspection,
not a claim that every policy should be transplanted. In particular, Crownfall must
not adopt an actor-ignore fallback as collision permission, treat request expiry as
arrival, or make deterministic life progression depend on whichever worker finishes first.

## Existing Crownfall owners and required behavior

`resident-building-emergency.ts` already owns persistent emergency phases, interrupted
intent and qualified contact receipts. `building-disaster-projection.ts` already commits
movement/action/fire together. Preserve those owners rather than introducing a second
emergency clock or completion ledger. `action-state.ts` is a combat permission system,
not the missing general workplace/routine action queue.

`resident-processing-budget.ts` is explicitly presentation-only. A navigation worker
would need a separate read-only request/result boundary, with source identity,
resident identity, route generation and cancellation preserved through reload/retirement.
Real navigation, station reservation and measured contact must still precede work credit.

The first implementation slice should follow one existing source-qualified resident
through travel, station use, interruption, save/reload and return, then exercise a
100-resident request batch. It does not solve missing source-qualified destinations,
refuge capacity or unavailable animation clips by itself.

## Licence boundary

The selected engine files explicitly declare **GPL-2.0-or-later**. The root
[COPYING][copying] supplies GPLv2. MIT Crownfall code can be combined with GPL code,
but that does not relicense GemRB code as MIT: distributing a combined derivative
requires the relevant GPL notices, terms and corresponding-source obligations.
A direct TypeScript translation should retain that source provenance and licence.
No root licence or distribution policy was changed during this review.

[REUSE.toml][reuse] identifies the bundled `fmt` formatting library as MIT and some
test save fixtures as CC0. Those exceptions do not cover actor actions, scheduling,
pathfinding, `LRUCache` or `BucketPriorityQueue`; inspecting their headers confirmed GPL.
Copying an unrelated permissive formatter would not fulfill the requested NPC upgrade.

[pin]: https://github.com/gemrb/gemrb/commit/4fe9146a1b46bd80d21271f87ce48aa6093807e0
[readme]: https://github.com/gemrb/gemrb/blob/4fe9146a1b46bd80d21271f87ce48aa6093807e0/README.md#L9
[actions]: https://github.com/gemrb/gemrb/blob/4fe9146a1b46bd80d21271f87ce48aa6093807e0/gemrb/core/Scriptable/Scriptable.cpp#L439
[interrupt]: https://github.com/gemrb/gemrb/blob/4fe9146a1b46bd80d21271f87ce48aa6093807e0/gemrb/core/Scriptable/Scriptable.cpp#L276
[dispatch]: https://github.com/gemrb/gemrb/blob/4fe9146a1b46bd80d21271f87ce48aa6093807e0/gemrb/core/GameScript/GameScript.cpp#L5
[scheduler]: https://github.com/gemrb/gemrb/blob/4fe9146a1b46bd80d21271f87ce48aa6093807e0/gemrb/core/PathFinderScheduler.h#L53
[scheduler-code]: https://github.com/gemrb/gemrb/blob/4fe9146a1b46bd80d21271f87ce48aa6093807e0/gemrb/core/PathFinderScheduler.cpp#L65
[drain]: https://github.com/gemrb/gemrb/blob/4fe9146a1b46bd80d21271f87ce48aa6093807e0/gemrb/core/Game.cpp#L1599
[path-doc]: https://github.com/gemrb/gemrb/blob/4fe9146a1b46bd80d21271f87ce48aa6093807e0/gemrb/docs/en/Engine/Multithreaded_pathfinding.md
[copying]: https://github.com/gemrb/gemrb/blob/4fe9146a1b46bd80d21271f87ce48aa6093807e0/COPYING
[reuse]: https://github.com/gemrb/gemrb/blob/4fe9146a1b46bd80d21271f87ce48aa6093807e0/REUSE.toml#L24
