# Ealdholt building disasters — integration and verification

Implementation branch: `codex/ealdholt-building-disasters`, based on `f137a931`.
This extends the existing village, observer and published character pipeline. It does not replace the world, renderer or geography.

## Ownership and causal progression

`building-conflagration.ts` owns seeded, finite-fuel fire spread between the original source building components. Rain, wind, delivered water and reserved local reconstruction affect it. A raid that actually resolves as burned can ignite its bound source building; loading an older burned headline does not create a new fire.

`building-disaster-projection.ts` joins fire, navigation, actions, raids and the saved observation at world-minute boundaries. Fire at M determines actual duties and journeys during M..M+1. Only reached, source-qualified stations followed by uninterrupted action produce work receipts. Those receipts and the next fire state are committed together. Partial-minute physical cursors are retained. No renderer frame or visible particle creates simulation credit.

The canonical village clock, population and registry stay separate from the saved observation. The canonical original source must be attached before adopting a durable disaster checkpoint. Source changes, unknown save versions, invalid records and conflicting storage ownership hold recovery rather than silently reset it. Local commands reserve the existing finite 12 timber before publishing the order. Normal travel time does not count as repair labour.

## Physical and visual integration

`building-collapse.ts` applies a bounded, deterministic fixed-step fall to the actual modular building parts. Both adapters own their instance matrices/local transforms; source attribute buffers remain borrowed and unchanged. Raycasts, collision AABBs and navigation obstacles follow moved geometry. Earned reconstruction restores original modules from the foundation upward.

This is conservative source-module AABB contact, not fracture simulation or a new Jolt engine integration. It settles over at most eight physical seconds. The actual configured seconds per world minute determine progress. A supplied terrain sampler must support the entire footprint; missing or throwing terrain holds the episode and preserves the last valid transforms and collision.

Fire/smoke uses the existing procedural-fire runtime with bounded all-building emitters and four stable direct light slots. The inspection control targets the actual bound building. Existing original source occupancy is still used by the voxel light cache: direct shadows follow collapse, but this work does not establish dynamically rebaked voxel occlusion for ruined roofs.

`resident-building-emergency.ts` preserves interrupted routines and coordinates evacuation, well collection, water delivery and funded repair work. Exterior refuges retain exterior bodies and exclusive standing capacity. Children are not selected for dangerous repair or firefighting duties. Collapsed debris remains an obstacle independently of draw selection.

## Real source qualification

The authoring helper checks the original instances/triangles, immutable published motion evidence, measured prop positions, terrain support and source identity. It appends action aliases to existing certified navigation anchors without moving homes or spawning substitute buildings. Runtime preparation is asynchronous, cancellable and yields between bounded CPU cohorts.

The Desktop swineherd also has a separate source-qualified bucket-carry traversal between existing home and well anchors. Its 70.92 m, 20-point exterior route is checked against the loaded original terrain and rigid triangles. It uses the actual measured carry body and prop envelope, pinned asset hashes and carry animation; it does not reduce the ordinary 0.85 m / 3.5 m clearance or add this edge to other residents' routes. The carry obligation persists through a real return journey, source changes are rejected, and an all-clear reverses existing progress rather than teleporting the carrier home. Quest has no corresponding qualified traversal and retains its existing graph.

| Original source | SHA-256 | Qualified wells | Fire stands | Repair stands | Exact home associations |
| --- | --- | ---: | ---: | ---: | ---: |
| Desktop coastal woodland v5 | `3b02834505642a5a9e7535e92812df8e565b99005e9921d41be83be4f5da3b28` | 15 | 1 | 9 | 92 |
| Quest coastal pond v2 normal16 | `71ed6b23e363e26369164aec387d68e6178850a861eadd8d9b5482f1e50f8e67` | 17 | 0 | 4 | 37 |

These are CPU source-contact checks, not evidence of a completed live rescue. The Quest source currently has no existing certified anchor satisfying the short water-delivery contact contract. It must hold that action rather than fake a hit. After collapse, the old intact wall contact is removed; firefighting against transformed debris requires its own contact qualification.

The published characters have bucket-carry and chisel clips but no genuine bucket fill/pour body animations. The implementation pins the verified carry pose during source-aware rope and water effects; it must not be described as an authored fill/pour performance. Chisel effects require actual exported contact timestamps and measured tool/workpiece agreement.

## Validation status

- Shared fire, collapse, causal projection, save/reload and navigation tests cover finite fire, replay, unsupported support, interrupted work, real travel before credit, invalid data, and ordered reconstruction.
- Source-shaped coupled tests demonstrate 180 actual work receipts plus exactly 12 reserved timber restoring only the intended source binding. Those fixtures are automated simulation evidence, not a screenshot from Elderbloom.
- Both adapters have strict typechecks and focused regression tests. Native managed app/editor startup was verified under SwiftShader and stopped normally. See `ealdholt-building-disasters-native-2026-11-13.md`.
- Full actual-world burn → evacuation → ruined house → rebuilt house visual acceptance remains pending. No AAA score, hardware frame rate or physical Quest acceptance is claimed.

Earlier integration check: **404 tests, 403 passed, 0 failed, 1 skipped**, with all 778 then-tracked TypeScript inputs checked; a test-only assertion narrowing correction was followed by a stable Desktop test refresh. The skip needs the exact older private public-destinations-v3 file; a different source was not substituted. Both production builds and the sync check passed. Production builds intentionally strip the private development entry; they do not establish the expanded village is deployed through the default Bannerhold menu. Actual Ealdholt visual verification uses the existing explicit development route with HMR disabled.

The carry/terrain follow-up passes **227 focused tests, 0 failed, 3 skipped** in the combined run; two skips are optional actual-source probes run separately with private inputs, while the older private v3 artifact remains unavailable. Both production builds and the sync check pass again. The source-specific checks and limitations below remain separate from rendered acceptance.

The verified Desktop well-to-fire journey is the original one-metre, ten-segment route with the unchanged round radius .85 m / height 3.5 m cylinder. It clears all 128 triangle-preserving hazard boxes for that building; the complete village has 393 fire boxes. Square footprint expansion had incorrectly blocked an empty corner. Fire now uses the same round shape as the source certificate. Navigation also reserves every falling part's full swept volume through the next causal minute. Smooth presentation clocks and source-route interpolation do not grant arrivals, water or repair work.

An earlier analytic observation cannot create real fire/work history. Before any disaster adoption, Desktop offers an explicit return to the saved village's present; this only changes the observation offset and cursor. Native follows the canonical clock directly and has no historical offset input. Original private source GLBs are not embedded in this change.

## Live bootstrap fixes

The first fresh client run exposed two integration failures beyond the geometry fixtures. A temporary observer captured before source attachment retained an unbound allocation baseline. Source attachment now clears that temporary observation before adopting the committed original site; it neither rewinds canonical time nor resets a saved disaster branch.

Emergency action aliases were also absent from the permanent population registry. Derived sites now carry exact, deeply frozen source-qualified target declarations, separate from homes and permanent registry places. The runtime and checkpoint restore validate those declarations against the current source; an alias prefix alone grants no access. Both actual source files now pass a complete 100-resident original-site bind, derived-target adoption, checkpoint JSON restore, minute advance and fresh-observer reopening. Permanent registries remain unchanged.

The subsequent High client run reached scene readiness without either error. Its noon sample had 99 indoor activities (meals, work, sleep and rain shelter) and one unmapped destination, with zero drawn residents. That is not visible walking/evacuation acceptance. Most authored workplace/interior destinations remain unsupported; this change does not establish 100 visually complete lives. The complete live fire/rebuild sequence remains pending.

## Longer source replay

Both actual source worlds retain all 100 source/profile navigation bindings across a full hour, with checkpoint JSON restore after 20 minutes. Morning source-supported movement occurs for up to five Desktop residents and six Quest residents. After 149 minutes of canonical warmup and disaster adoption, the ordinary and composite life/navigation states agree at all 70 sampled minutes. Initial zero-time bookkeeping differences do not change any physical cursor, position, source, progress or arrival field. See `evidence/building-disasters-2026-11-13/source-clock-replays.json`.

The exact owned live-save replay also retains its bindings: during rain at lunch most people remain indoors. Even a separately labelled clear-weather replay remains limited by unmapped workplaces, exclusive reservations and unsupported motion clips. These tests do not establish 100 visually finished residents, and no actor positions or permanent registries were fabricated to increase the count.

## Twilight lighting correction

A High development-client capture at 18:00 exposed an excessively dark village. The hemisphere previously attenuated sky radiance by daylight twice. Both adapters now apply the already time-sampled sky radiance once, retaining the authored noon and ground-side energy. The visible moon is also independent of the darkness gate for stars and the Milky Way, so an above-horizon moon can appear during daylight and twilight.

The focused lighting checks passed: 57 CPU/adapter tests and four installed-runtime WebGL2 checks, including 24 current material programs and numeric celestial/cloud probes. These are shader and lighting-contract checks, not a new world screenshot or hardware performance result. Actual-world visual acceptance of this correction remains pending.

## Finite fire and exact terrain acceleration

A fresh 181-minute actual-source CPU fixture uses the public raid resolver and normal household alarms. It reaches finite ignition, collapse, spread to three neighbouring source buildings and fuel exhaustion. Two residents complete certified evacuation journeys, but their refuge positions obstruct the firefighter. The responder never departs and earns no water. These results and the retained failed isolated return test are recorded in [the source-fire evidence](evidence/building-fire-source-route-2026-11-14/README.md).

Collapse exposed repeated full-terrain raycasts as the CPU bottleneck. Both adapters now index original triangle candidates in bounded spatial cells and retain Three's exact ray-intersection math, source frames and unrounded query coordinates. Unsupported terrain remains `NaN`; oversized inputs use the original full-raycast fallback. Private subset meshes have bounded residency and explicit disposal, and source buffers remain unchanged.

All 2,048 recorded original terrain samples match bit-for-bit after acceleration. All 181 causal rows and six complete checkpoint/save/frame/canonical payloads remain identical. This Node workload improved from 334.8 to 47.7 seconds; it is not an FPS or hardware result. The unchanged blocked response remains unfinished. A subsequent High software-rendered client attempt produced no completed usable capture, so the full live burn-to-rebuild and corrected twilight visuals remain unverified.

## ThreeRT assessment

ThreeRT (`meshy-dev/ThreeRT`, inspected at `8964dc407c4412a6f717c3ac7805ed791becdd9d`) is a useful MIT Rust/wgpu reference for path-traced lighting, voxel destruction and physics. It is a separate engine, not a drop-in Three.js renderer addon. No ThreeRT code or renderer migration is included in this integration. Its demonstrated hardware results do not establish performance on Crownfall's T1000 or Quest targets.
