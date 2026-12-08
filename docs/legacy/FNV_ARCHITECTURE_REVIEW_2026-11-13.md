# FNV architecture review — 13 November 2026

Architectural research for Crownfall's persistent 100 residents and 25 households.
Reference: public `momusdigital/fnv_decomp`, `main` pinned to [`91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6`][commit] (7 November 2026).
Three read-only audits examined actual `src/` bodies and supporting `include/` declarations. No game binaries,
assets or dependencies were obtained, and no reference implementation was copied.

## Evidence and reuse boundary

- The repository's [LICENSE][license] states **“No licence is granted”**, including contributor code.
  Keep this as architectural research; independently design any Crownfall implementation.
- Its [README][status] reports 70,611 matching in-scope functions and 11,537,067 matching bytes. These are project
  claims; this audit did not independently reproduce the matching build. It describes an object-file comparison reference, not a playable port.
- The [README also warns][names] that machine-generated names/comments can be wrong.
  Findings below follow inspected bodies; enums, declarations, shell types and guessed names alone prove no algorithm.
  The world audit did not inspect detailed algorithms in the oversized `tesobjectrefr.cpp` or `tesscriptfunctions.cpp`.

## Crownfall priority

1. Finish visible villager rendering and observe genuine normal-speed movement under the existing clock.
2. Resolve qualified destinations, source geometry, motion readiness and actual reservation blockers. Preserve saved residents, certified journeys, source identity and conservative clearance.
3. Add targeted readiness/ownership diagnostics where they explain a held resident.
4. Consider further AI, quest or interaction infrastructure only when a measured requirement needs it.

The reference supports the current separation of persistent lives, physical journeys and rendered bodies. A new AI framework does not supply missing qualified destinations or fix a model-readiness failure.

## Observed FNV architecture and Crownfall implications

### 1. Processing tiers budget execution work

**Observed:** [Four process levels][tiers] are declared. Actual [low-process iteration][low-budget] retains a cursor,
checks a performance-counter deadline every five entries, tests eligibility and elapsed game time, and resumes later.

**Crownfall:** `simulationLevel: deep | scheduled | far` currently validates a label without branching the life reducer.
Existing tests require identical decisions, leases, needs and histories across those labels. The population store already yields between bounded one-minute catchup tasks.
If profiling justifies more work, budget expensive sensing/animation/presentation separately and commit complete
life minutes consistently. Do not skip distant residents' needs/history or copy FNV's thresholds.

### 2. Routine definitions and actor execution state are separate

**Observed:** [ActorPackageContext][packages] records a package definition, target, start time, procedure state
and typed instance data. Loading restores those fields; reconciliation replaces incompatible instance data when
the package type changes. [Package switching][package-switch] checks must-complete and must-reach conditions.

**Crownfall:** retain the separation of authored routine, selected intent, suspended progress and physical journey. A goal change should preserve the current certified leg and its reversal/completion rules.
Versioned routine changes need explicit state reconciliation rather than recreating residents or journeys.

### 3. Patrol targets require ownership and retain progress

**Observed:** [Patrol reference admission][patrol-admit] checks whether the candidate reference can be used,
then releases the old reservation, assigns the new owner and changes the index.
[Patrol serialization][patrol-save] retains state, elapsed wait, cursor flags, package and reference IDs.
[Offscreen patrol updates][offscreen] consume elapsed time across travel and waiting; some paths relocate actors.

**Crownfall:** persist certified route identity, progress and dwell state independently of meshes, as today. Expose blocker owner/resource, wait age, requested destination and source identity in read-only diagnostics.
Alternate entries must remain already-authored and fully qualified. FNV's point reservations and offscreen
relocation do not justify weakening whole-corridor/body clearance or teleporting visible Crownfall residents.

### 4. Perception is observer-specific cached evidence

**Observed:** [Detection records][detection] store a target, detection/sight/combat values and, when detection
is positive, a position snapshot. [Visibility queries][visibility] consult that cached record. [Detection events expire][expiry] after elapsed time rather than remaining indefinitely current.

**Crownfall:** `resident-safety.ts` already persists explicit witness/report/alarm recipients, expiry,
last-known positions and bounded memory. Any future sensing producer should supply actual local evidence.
Camera visibility, global enemy transforms and rendered animation must not manufacture resident knowledge.

### 5. Animation lifecycle, channels and action markers are explicit

**Observed:** [Sequence startup/crossfade][sequences] has lifecycle checks, weight, priority, easing and optional
sequence synchronization. [Animation_Update][animation] advances authored action indices and queued groups.
[Anim-group loading][markers] parses phase markers and checks ordering/loop/blend constraints.
[Sound dispatch][sounds] handles crossed time intervals and wrapping; [note receivers][notes] route typed callbacks.

**Crownfall:** retain the existing director and clock. Make requested/loaded/playing/finished/failed readiness observable beneath selected actions. Author contact, attachment, effect and completion markers, dispatching
newly crossed markers once with loop-aware handling. A logical duty or queued resource grants no work pose.

### 6. Root motion and navigation have distinct responsibilities

**Observed:** [Root-motion sampling][root-sample] derives movement from transforms; [bip-only update][root-consume]
can return accumulated translation and zero it. [Movement handling][root-use] selects and scales the result.
[ActorMover][mover] separately maintains path progress and terminal/failure conditions. The audit did not establish the complete loaded-actor physics application chain.

**Crownfall:** certified navigation remains authoritative for villager travel; legal board movement remains
authoritative for pieces. Drive playback from actual displacement/speed and deliberately consume or suppress
clip root translation to prevent double movement. **No two-actor action director was proved.** Sequence-to-sequence synchronization is insufficient evidence.
A shared interaction record, approach anchors, readiness barrier, common start and cancellation would be a
Crownfall design recommendation if paired actions are needed, not a verified FNV subsystem.

### 7. Region loading, attachment, detachment and eviction are different operations

**Observed:** [ExteriorCellLoaderTask][loader] separates data/reference loading from cancellation-checked attachment.
[Cell detachment][detach] cancels requests, adjusts process participation and releases scene-related ownership;
[buffer eviction][evict] is a separate eligibility-checked operation. [Worldspace persistent references][persistent]
separate durable identity from grid-keyed cell realization.

**Crownfall:** regional views should reference the authoritative resident registry through stable IDs. Only the current uncancelled request may attach a view. Unloading presentation must preserve life/journey records;
cache eviction needs its own ownership and cleanup conditions. Preserve the existing GI/streaming lifecycle.

### 8. Save restoration and global quest progression do not depend on a rendered region

**Observed:** [UnloadForm][save] records change buffers; [LoadForm][restore] validates form type and suppresses
new change recording during restoration. [FormIDConverter][ids] maps durable IDs to save indices in both directions.
[TES_RunScripts][quests] advances enabled quests separately from attached-cell scripts.
This establishes separate quest execution, not a generic event bus.

**Crownfall:** retain explicit resident/world IDs, content revisions, save validation and source-bound route metadata. Rehydration must not emit fresh gameplay mutations merely because records were loaded. Add durable quest/task events only when needed; region rendering must not own quest history.

## Existing Crownfall source anchors

- [Life reducer and fidelity-label validation](../../shared/legacy/aethelgard/characters/village-life.ts#L303),
  [equal-result catchup tests](../../shared/legacy/aethelgard/characters/village-life.test.ts#L95).
- [Yielding population store](../../shared/legacy/aethelgard/characters/village-population-store.ts#L80),
  [minute-boundary life/navigation ordering](../../shared/legacy/aethelgard/characters/village-population-runtime.ts#L315).
- [Persistent physical cursor](../../shared/legacy/aethelgard/characters/village-life-navigation.ts#L23),
  [destination/corridor admission](../../shared/legacy/aethelgard/characters/village-life-navigation.ts#L502),
  [separate simulation-only work/care leases](../../shared/legacy/aethelgard/characters/village-life.ts#L353).
- [Resident-local safety knowledge](../../shared/legacy/aethelgard/characters/resident-safety.ts#L1).

[commit]: https://github.com/momusdigital/fnv_decomp/commit/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6
[license]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/LICENSE#L1-L8
[status]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/README.md#L173-L186
[names]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/README.md#L190-L195
[tiers]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/include/PROCESS_TYPE.h#L3-L12
[low-budget]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout/ai/processlists.cpp#L1170-L1252
[packages]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout/ai/actorpackage.cpp#L96-L183
[package-switch]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout/ai/lowprocess.cpp#L653-L755
[patrol-admit]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout/ai/patrolpackage.cpp#L143-L171
[patrol-save]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout/ai/patrolpackage.cpp#L211-L226
[offscreen]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout/ai/lowprocess.cpp#L1426
[detection]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout/ai/highprocess.cpp#L1035-L1057
[visibility]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout/ai/highprocess.cpp#L1525-L1541
[expiry]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout/ai/highprocess.cpp#L1470-L1481
[sequences]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/gamebryo2.2/corelibs/nianimation/nicontrollersequence.cpp#L1155
[animation]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout_shared/animation.cpp#L5650
[markers]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout_shared/tesanimgroup.cpp#L633
[sounds]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout_shared/bsanimgroupsequence.cpp#L367
[notes]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout_shared/bsanimnotereceiver.cpp#L41
[root-sample]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout_shared/animation.cpp#L2467
[root-consume]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout_shared/animation.cpp#L2861
[root-use]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout_shared/animation.cpp#L5918
[mover]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout/ai/movement/actormover.cpp#L2280
[loader]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout_shared/exteriorcellloader.cpp#L123-L174
[detach]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout_shared/tesobjectcell.cpp#L8807
[evict]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout_shared/tes.cpp#L5013
[persistent]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout_shared/tesworldspace.cpp#L92
[save]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout/misc/saveload/bgssaveloadgame.cpp#L971
[restore]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout/misc/saveload/bgssaveloadgame.cpp#L2414
[ids]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout/misc/saveload/bgssaveloadformidmap.cpp#L31
[quests]: https://github.com/momusdigital/fnv_decomp/blob/91e1b6e8d8bb0f9a33e8cf88e77268757449e0a6/src/fallout_shared/tes.cpp#L6085
