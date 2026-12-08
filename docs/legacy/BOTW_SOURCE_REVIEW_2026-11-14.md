# Breath of the Wild source review — 14 November 2026

Reference: `zeldaret/botw`, `master` pinned to
[`a0fae63049c578629fdcc8173d8ef888dd4d9e5a`][pin]. Read-only source inspection;
no game files, builds, assets, runtime code or dependencies were imported.

## What this repository supplies

The [README][readme] calls it an experimental, work-in-progress decompilation of
the Switch version 1.5.0. It excludes game assets/RomFS content and explicitly
says it cannot be used to play the game. It is not a browser port or a reusable
world/NPC package. The [setup script][setup] requires an original game NSO;
the [toolchain][toolchain] targets Switch/AArch64, while the root CMake project
uses Nintendo SDK, sead, agl and Havok stubs. No completeness percentage or
working game build was independently established by this review.

## Reuse boundary

The complete, non-truncated 8,155-entry tracked tree at this pin has no
project-wide LICENSE, COPYING or NOTICE file. No blanket permission to reuse
the game-derived `src/` implementation was found. Keep it as research and
independently implement appropriate Crownfall behavior.

The separate `tools/common` submodule is `open-ead/nx-decomp-tools`, pinned to
`e0eae2f7f403befec6b60cb615f6680a6937d0c9`. Its own [MIT licence][tools-license]
covers that tooling, with its notice requirement; it does not license the BOTW
game implementation or other submodules. No tooling was copied here either.

## Inspected mechanisms and Crownfall implications

| Actual implementation | Verified behavior | Appropriate independent Crownfall use |
| --- | --- | --- |
| [Actor job queue][jobs] and [priority dispatch][priorities] | Fixed-pool jobs are batched when individual jobs exceed free slots; dispatch processes eight priorities with worker run/sync boundaries. | Budget CPU preparation and simulation work explicitly. Preserve pending work; console worker synchronization is not a browser main-thread scheduling strategy. |
| [Deferred actor deletion][deletion] and [state updates][states] | Pre-delete/parameter unload use asynchronous task lanes; state processing and post-update cleanup occur in separate passes. | Keep actor/resource retirement coordinated with readers and queued work. Streaming out a rendered villager must not delete their persistent life. |
| [AI child transitions][ai] | The current child is updated; pending changes are handled; changing children calls leave and enter with parameters. | Give interrupted emergency activities explicit exit/entry and retained state. This alone supplies neither navigation nor refuge capacity. |
| [Persistent time inputs][time] and [new-day signal][newday] | Time, day and division are read from game data; stage/story modes gate updates, and day rollover emits a signal. | Keep one saved Crownfall clock and explicit calendar events. Retain Crownfall's deterministic progression rather than importing game-specific story flags or time modes. |

The inspected [NPCScheduleMove][schedule] delegates to base methods and has an
empty parameter loader. [AISchedule][schedule-resource] only retains the resource
buffer. [LifeCondition][conditions] parses weather/time/display conditions; this
does not establish a complete working daily-routine, family or pathfinding
system in those files. Names and declarations are not implementation evidence.

## Current village decision

This review supports explicit activity transitions, bounded work and safe actor
lifecycle ownership. It provides no source-qualified Crownfall refuge positions,
animation clips or collision proofs, so it cannot resolve the present evacuation
capacity/blocked-firefighter problem by itself. Continue the original-geometry
refuge and actual journey work; no renderer, authored world or geography changes
follow from this reference. No integration or AAA-quality claim is made.

[pin]: https://github.com/zeldaret/botw/commit/a0fae63049c578629fdcc8173d8ef888dd4d9e5a
[readme]: https://github.com/zeldaret/botw/blob/a0fae63049c578629fdcc8173d8ef888dd4d9e5a/README.md#L19
[setup]: https://github.com/zeldaret/botw/blob/a0fae63049c578629fdcc8173d8ef888dd4d9e5a/tools/setup.py#L27
[toolchain]: https://github.com/zeldaret/botw/blob/a0fae63049c578629fdcc8173d8ef888dd4d9e5a/toolchain/ToolchainNX64.cmake#L9
[tools-license]: https://github.com/open-ead/nx-decomp-tools/blob/e0eae2f7f403befec6b60cb615f6680a6937d0c9/LICENSE
[jobs]: https://github.com/zeldaret/botw/blob/a0fae63049c578629fdcc8173d8ef888dd4d9e5a/src/KingSystem/ActorSystem/actBaseProcJobQue.cpp#L32
[priorities]: https://github.com/zeldaret/botw/blob/a0fae63049c578629fdcc8173d8ef888dd4d9e5a/src/KingSystem/ActorSystem/actBaseProcMgr.cpp#L175
[deletion]: https://github.com/zeldaret/botw/blob/a0fae63049c578629fdcc8173d8ef888dd4d9e5a/src/KingSystem/ActorSystem/actBaseProcDeleter.cpp#L38
[states]: https://github.com/zeldaret/botw/blob/a0fae63049c578629fdcc8173d8ef888dd4d9e5a/src/KingSystem/ActorSystem/actBaseProcMgr.cpp#L299
[ai]: https://github.com/zeldaret/botw/blob/a0fae63049c578629fdcc8173d8ef888dd4d9e5a/src/KingSystem/ActorSystem/actAiAi.cpp#L94
[time]: https://github.com/zeldaret/botw/blob/a0fae63049c578629fdcc8173d8ef888dd4d9e5a/src/KingSystem/World/worldTimeMgr.cpp#L237
[newday]: https://github.com/zeldaret/botw/blob/a0fae63049c578629fdcc8173d8ef888dd4d9e5a/src/KingSystem/World/worldTimeMgr.cpp#L203
[schedule]: https://github.com/zeldaret/botw/blob/a0fae63049c578629fdcc8173d8ef888dd4d9e5a/src/Game/Actor/AI/aiNPCScheduleMove.cpp#L9
[schedule-resource]: https://github.com/zeldaret/botw/blob/a0fae63049c578629fdcc8173d8ef888dd4d9e5a/src/KingSystem/Resource/Actor/resResourceAISchedule.cpp#L5
[conditions]: https://github.com/zeldaret/botw/blob/a0fae63049c578629fdcc8173d8ef888dd4d9e5a/src/KingSystem/Resource/Actor/resResourceLifeCondition.cpp#L6
