# Persistent environment bakes

The real Desktop voxel worker and the Desktop/Native vegetation prototype owners
use `CrownfallWorldBakes`, IndexedDB schema 1. This follows the failure-tolerant
storage approach in BakedVoxelLighting's `cache.js`; Crownfall adds content keys,
checksums, transactional budgets, format validation and cancellation guards. See
the [source and MIT notice](../../../shared/legacy/aethelgard/environment/BAKED_VOXEL_LIGHTING_SOURCE.md).

The database stores derived CPU data, never live GPU objects, character saves,
private configuration or the original GLB downloads. Each write enforces a
64 MiB logical payload/metadata budget and 128 entries across both resource kinds.
Metadata-only LRU scans and payload eviction occur in one read/write transaction,
including writes from different workers/tabs. Browser quota/accounting overhead
can exceed these logical byte counts. GPU residency retains its own budgets.

Currently connected resources:

- Static voxel occupancy, albedo and sky transport. The source snapshot hash,
  imported source hash, region, generator/occupancy version, backend and grid
  determine the key. Sun direction, time, radiance and weather are excluded.
- Tree/grass colour and object-normal impostor atlases, including the full
  coverage-preserving mip chain. Keys cover verified source identity, exact
  geometry/indices/attributes, component frames, texture pixels and sampler
  transforms, relevant material inputs, capture version, view count, tile size,
  canopy/top-down mode and backend. Runtime UUIDs and live lighting are excluded.

Texture pixel reads that are unsupported or tainted disable persistence for that
capture, with a diagnostic warning; normal capture remains available. Native only
enables persistent captures when the configured village bytes were verified. It
retains its compact source and separate renderer identity. Native voxel GI stays
on its existing ambient fallback; no untested desktop volume path is enabled.

Restoration checks the schema, checksum, dimensions, channel sizes, source/grid
identity and complete atlas mip layout before upload. Corrupt resources are
removed and rebuilt. The GPU upload queue remains bounded on both warm and cold
loads. Restoring an atlas skips its GPU capture but still uploads the required
textures and compiles compatible programs.

Storage denial, quota errors, blocked upgrades and bounded open/transaction
timeouts return to nonpersistent preparation. The owner stops further storage I/O
after a storage failure; explicit development clearing or a new owner can retry. Clear/cancellation generations
reject obsolete pending results. The previous valid GPU volume remains available
while replacement data prepares. Closing a scene releases its owners without
deleting the persistent database or touching saved village state.

The transaction watchdog retains its three-second timer. If the timer is at
least one second late according to the real monotonic clock, it first yields
exactly two zero-delay timer tasks so queued IndexedDB callbacks can progress.
There is no additional seconds-based timeout, retry or recursive grace: after the
second task it asks IndexedDB to abort any still-unfinished work. On-time timers
and timers less than one second late still abort immediately. The optional
diagnostic clock cannot affect this policy. Ordinary completion or scene
retirement clears the one currently scheduled timer, including a grace task.

If `abort()` throws `InvalidStateError`, the transaction is already
committing or finished, so the wrapper awaits its queued native complete/abort
event instead of declaring a timeout from elapsed wall time. A successful abort
still rejects when the bounded enforcement runs; unexpected abort exceptions also
fail closed. Scene retirement immediately rejects pending operations and opens,
clears their timers, and closes a database whose open succeeds after retirement.
Native terminal events settle each operation only once. Schema, content keys,
sun-independent occupancy identities and storage budgets are unchanged.

The wrapper regressions use controlled IDB event delivery and a mock timer,
including completed-backend/delayed-event ordering, genuine unfinished timeout,
late opens, retirement and a valid cache hit with delayed usage completion.
These reproduce a defect in the previous wrapper without opening a real cache.
The late-dispatch cases separately deliver timer tasks and request/terminal
events: queued reads, their LRU touch, success during either grace turn, genuine
unfinished work, native errors, cancellation and the exact 4,000ms threshold.
The new optional `watchdog.graceEventTurns` is an immutable bounded counter
(`0`, `1`, `2`); initial watchdog phase and elapsed/lateness stay unchanged.
It adds no payload, source identity, timestamp or persistent entry. Diagnostics
remain capped at eight active details/eight recent snapshots per owner.

A task-only native IndexedDB experiment on the unmodified `52cd224` wrapper
shared one controlled 4.2s main-task stall across three tiny temporary databases.
The unchanged watchdog aborted a valid read while its metadata LRU touch was
pending; one experimental zero-delay yield also aborted; two yields allowed
the touch to finish and the existing `InvalidStateError` terminal handling
returned the correct bytes. All three stores retired with zero timers,
owners, connections and transactions. This was one fresh non-GL blank browser
session (5.688s total), with no original profile, assets or game scene. Its
experimental scheduler is evidence for the policy choice, not a native execution
of the final changed source. Private evidence:
`/workspace/scratch/cache-late-watchdog-turn-2026-11-12/native-turn-probe.json`.
Its SHA-256 is
`e624311b23b0129727852104782109c2d402307b08ba9c01bc306154832d74e0`.
The checked-in regression fails against the old store and passes against the
bounded production policy; focused owner-health tests retain the failure latch
and late-valid-data accounting.

The Riverside report with 30 hits followed by a transaction timeout does not
record native event ordering or whether get, usage or write timed out; it cannot
prove that this race caused that capture's fallback. This fix alone does not
establish successful actual-scene warm restoration. Long main-thread work can
still delay genuinely unfinished transactions, which retain the bounded fallback.
The later Riverside frame37 trace identifies a read/write `get` with two requests
and zero delivered callbacks after 10,887.8ms; its 3s timer ran 7,887.7ms late and
the abort was accepted. It proves late timer dispatch, not whether an underlying
lock, native I/O, queued event or another cause prevented request delivery. This
bounded grace does not claim to solve that cause or guarantee warm restoration.

The bounded CPU regression command (no browser/database/profile access) is:

```sh
node main-game-vr/node_modules/tsx/dist/cli.mjs --test --test-concurrency=1 \
  shared/legacy/aethelgard/environment/world-bake-idb.test.ts \
  shared/legacy/aethelgard/environment/world-bake-diagnostics.test.ts \
  shared/legacy/aethelgard/environment/world-bake-health.test.ts \
  shared/legacy/aethelgard/environment/world-bake-cache.test.ts
```

At the isolated source pin this passes58/58, no skips. The old `52cd224` store
fails `--test-name-pattern '^a materially late watchdog gives queued read'`
because it aborts on the initial late timer. The source was restored byte-for-byte
after that negative control. Scoped strict TypeScript checks cover the changed
shared source/tests; full Desktop/Native builds/types remain central integration
checks, held while the parent captures the unchanged actual world.

In development only, dispatch
`window.dispatchEvent(new Event('crownfall:clear-environment-cache'))` to clear
derived bakes. This control is not installed in production. It does not reset
the clock, residents, inherited entry, imported assets or already valid live GPU
resources. The next relevant preparation/reload rebuilds the removed resources.

Diagnostics appear under `vegetationResources.persistent` and `voxelGI.cache`,
with `voxelGI.restoredStaticVolumes` tracking actual restored volumes. Hits,
misses, writes and invalidations are owner-session counters; byte/entry gauges
reflect database metadata observed on a successful write or restoration.

`available` follows the owner's storage-failure latch. A request already in
flight may still return a valid resource, increment a hit/write counter and
refresh usage gauges after another request fails, but cannot reopen availability
or start new storage I/O. Explicit development clearing retains its existing
retry behavior and resets the failure record. `lastFailure` records the failing
operation (`get`, `usage`, `put`, `remove`, `digest`, `clear` or `close`), its
public-call context and bounded resource kind. It contains no source/world key,
hash, payload or timestamp; the existing warning text is unchanged. The owner
tests control failure/success ordering without opening or modifying a browser
database. This telemetry distinguishes failure stages; it does not establish
native request, lock or event ordering for a reported transaction timeout.

Verification uses `main game/scripts/verify-world-bake-cache.mjs` against actual
browser IndexedDB and the production voxel worker. It verifies cold/warm exact
channels across worker lifetimes, source/generator invalidation, LRU, corrupt
payload rejection and development clearing. Unit tests also cover unavailable
storage, failures, cancellation, generation clearing, format mismatches and
stable capture identities after new runtime UUIDs. This API check supplies no
demo world and is not a full-scene or performance claim.

The normal village capture harness can additionally require actual scene cold
writes and warm hits using `CROWNFALL_EALDHOLT_WAIT_GI=1`,
`CROWNFALL_EALDHOLT_VERIFY_WARM_GI=1` and
`CROWNFALL_EALDHOLT_VERIFY_WARM_VEGETATION=1`. It reloads the real game through
normal controls, retaining its own saved entry and naturally advancing clock.

Not yet connected: persistent terrain page meshes, placement snapshots, merged
far geometry, cloud density and water-derived textures. Their live owners and
deterministic placements are preserved. These remaining cache consumers,
target-hardware measurement and physical Quest validation are separate work;
this implementation does not complete every phase of the world-rendering spec.
