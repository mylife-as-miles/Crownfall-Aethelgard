# Actual village cold/warm cache verification — 8 November 2026

[Machine-readable scene result](verification.json) passed through normal Crownfall
entry, view controls and a real page reload. It loads the unchanged full Desktop
Elderbloom source and measured v3 public-site data. No prepared save, forced clock,
replacement world or injected cache records are used in this scene test.

| Resource | Cold scene | Reloaded scene |
| --- | --- | --- |
| Vegetation atlases | 26 misses, 26 writes; 11,199,404 logical bytes | 26 hits, zero misses/writes |
| Static voxel volumes | Two misses/writes | Two hits, zero misses/writes |
| Total persisted data observed | 28 entries, 11,232,462 logical bytes after lighting writes | Same 28 entries/bytes |

The source snapshot contains 191 terrain chunks and 53,811 coarse proxies. Cold
GI reached ready with 169 material variants and no pending material programs.
The warm checkpoint reached ready with one published camera-local volume after
two static restoration lookups; camera movement superseded intermediate work.
At that checkpoint 35 material variants existed and two more programs were
warming. This verifies restoration/publication, not completion of every possible
warm shader variant or a complete walk-through of the region.

Both checkpoints report no cache warning or WebGL error, and the browser closed.
The naturally advancing NPC clock outlasted the morning courtyard group: the
[cold GI view](cold-gi-well.png) has zero residents drawn and one ready. It must
not be presented as population evidence. The separate
[earlier courtyard](../regional-woodland-2026-11-08/well.png) actually drew two.

Settings: 960×600, Low, 50% internal render scale, reduced motion, headless
Chromium/SwiftShader. This is a correctness check, not T1000/Quest/FPS acceptance.
The capture precedes the subsequent micrometre-scale coastal-cut welding repair;
that repair has separate topology/adapter tests and does not move source actors
or change the authored shoreline definition.

The separate browser API regression runs against actual IndexedDB and the
production voxel worker. Its source fixture only tests data/storage contracts;
it creates no demo world or screenshot. It covers exact channels after a worker
restart, LRU, source/generator invalidation, corrupt records and development
clearing. See the [cache configuration](../../environment/WORLD_BAKE_CACHE.md)
for remaining cache consumers and hardware limits.

Final checks: all 989 Quest tests, the 24-test focused Desktop cache/rendering
suite, the 22-test final coastal/cache-hardening suite, both production builds
and asset sync pass. Suite counts overlap. The
[validation record](validation.json) fingerprints the final relevant source.
The final browser storage API regression also passes after storage-failure
hardening. Physical Quest and target-hardware performance remain outstanding.
