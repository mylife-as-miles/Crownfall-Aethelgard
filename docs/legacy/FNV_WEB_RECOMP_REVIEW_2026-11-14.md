# FNV browser recompilation review — 14 November 2026

Reference: public `SgtMetz/fnv-web-recomp`, `main` pinned to
[`9fbc9dd58de66b2975f5709b2c846f0d07c87adb`][commit].
Read-only inspection covered its README, licence/NOTICE, repository tree, design notes,
active browser renderer/pump, file layer and quality tuner. Nothing was imported into
Crownfall, and this review did not build, run or benchmark Fallout.

## Actual purpose and required data

The [README][readme] describes lifting the player's original `FalloutNV.exe` into
portable C++ and compiling it for Win32 or WebAssembly. The platform layer replaces
Windows, Direct3D 9, audio and input services; JavaScript consumes the game's D3D9
command stream through WebGPU. It requires the player's own executable and Data files,
plus the documented LLVM/Emscripten/shader translation toolchain.

This is not a standalone NPC, household, navigation or animation library. Game routines
are generated from the executable and are absent from the repository. Skinned rendering
does not provide Crownfall GLB animation clips, schedules or a combat director.
The older OPFS/import/save shell is [explicitly unwired][old-shell] to the active build.

## Verified mechanisms and practical relevance

| Mechanism | Inspected source | Crownfall implication |
| --- | --- | --- |
| GPU backpressure | [Two outstanding GPU frames][gpu-queue] | Useful future WebGPU reference; it waits for submitted work rather than allowing an unbounded queue. |
| Bounded command work | [14 ms command-pump deadline][pump] | Budget presentation work independently of simulation; its threshold is specific to that port. |
| Shared file reads | [In-flight block deduplication, invalidation and LRU][files] | Relevant to future asset streaming; original game file formats and synchronous guest-memory interfaces are unnecessary here. |
| Async pipeline compilation | [Deferred world pipelines][pipelines] | Compilation is asynchronous, but pending world draws are skipped. Do not transplant that visual policy into Crownfall. |
| Adaptive quality | [Visibility/loading gates, hysteresis and retry backoff][tuner] | Measure sustained workload and avoid oscillation; Fallout memory addresses are not portable tuning interfaces. |

Crownfall already bounds preparation work in `world-preparation-queue.ts` and retains
valid material bindings while variants compile in paired `world-environment.ts` adapters.
Replacing these with skipped pending draws could recreate disappearing scenery or residents.
Any future automatic tuning must respect Miles's explicit manual High setting. Rendering
distance or resolution changes must not remove residents from persistent life simulation.

## Licence and integration boundary

The [MIT licence][license] covers contributors' original recompiler, platform, browser,
tools, server and documentation code, with its notice retained for substantial reuse.
[NOTICE][notice] expressly grants no rights in Fallout's program/data or generated lifted
sources. Decomp-derived names, types and layouts are not relicensed; third-party components
retain their own terms. Audit a selected implementation's contents before adaptation,
especially files containing game-specific addresses/layouts such as the tuner.

No code adoption is needed to resolve the current emergency-response failure: this
repository supplies no reusable refuge-capacity or evacuation-path implementation.
Crownfall still needs its own source-qualified safe destinations, actual movement,
collision/reservation handling and visible fire-to-rebuild verification.

[commit]: https://github.com/SgtMetz/fnv-web-recomp/commit/9fbc9dd58de66b2975f5709b2c846f0d07c87adb
[readme]: https://github.com/SgtMetz/fnv-web-recomp/blob/9fbc9dd58de66b2975f5709b2c846f0d07c87adb/README.md#L3
[old-shell]: https://github.com/SgtMetz/fnv-web-recomp/blob/9fbc9dd58de66b2975f5709b2c846f0d07c87adb/README.md#L130
[gpu-queue]: https://github.com/SgtMetz/fnv-web-recomp/blob/9fbc9dd58de66b2975f5709b2c846f0d07c87adb/web/recomp/index.html#L585
[pump]: https://github.com/SgtMetz/fnv-web-recomp/blob/9fbc9dd58de66b2975f5709b2c846f0d07c87adb/web/recomp/index.html#L608
[files]: https://github.com/SgtMetz/fnv-web-recomp/blob/9fbc9dd58de66b2975f5709b2c846f0d07c87adb/port/recomp/pal_fs_web.cpp#L211
[pipelines]: https://github.com/SgtMetz/fnv-web-recomp/blob/9fbc9dd58de66b2975f5709b2c846f0d07c87adb/web/recomp/renderer.js#L853
[tuner]: https://github.com/SgtMetz/fnv-web-recomp/blob/9fbc9dd58de66b2975f5709b2c846f0d07c87adb/web/recomp/tuner.js#L146
[license]: https://github.com/SgtMetz/fnv-web-recomp/blob/9fbc9dd58de66b2975f5709b2c846f0d07c87adb/LICENSE
[notice]: https://github.com/SgtMetz/fnv-web-recomp/blob/9fbc9dd58de66b2975f5709b2c846f0d07c87adb/NOTICE
