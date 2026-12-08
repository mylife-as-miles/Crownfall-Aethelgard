# Woodland spatial visibility — 8 November 2026

[Actual well courtyard](well.png) · [Recorded counters](counts.json)

Actual game capture through normal Desktop inherited entry and Views controls, Medium with reduced motion.
The final shadow-aware run passed with no page errors, then closed its browser. Earlier captures before the
shadow-coverage fix are not used as final verification.

| View | Added woodland: quality pool → selection | Distant woodland: quality pool → selection | Residents drawn |
| --- | --- | --- | --- |
| Well | 150 → 15 (camera + directional-shadow frustum) | 32 → 0 (camera; non-casters) | 3 |

Whole trees keep their original component matrices and stable source ordinals. Existing instanced draws are
compacted; borrowed geometry, materials, full framing bounds and source GLB actors remain unchanged.
The shadow camera is updated after the existing shadow-selection policy. Offscreen shadow casters remain;
missing shadow coverage falls back to the complete quality pool. Optional mirrored-pond rendering and probe
authoring retain their complete quality pools. Unchanged selection does not reupload instance matrices.

This Desktop case adds 47,616 bytes of CPU matrix snapshots (plus the small spatial index), with no new geometry
or texture buffers. The source hashes, 20 mapped/80 unmapped residents, 11 ready and 3 drawn are recorded
in the counters. Residents still held by placement/motion checks have not been made visible by bypassing them.

Native consumes the same spatial index with actual head/eye cameras and existing coarser assets. Its unit checks
and build do not establish physical Quest performance. Unexpected Native shadow casters retain their full pool.

35 focused tests pass, including stable ordinals, quality changes, whole-canopy bounds, transformed roots,
stereo union, offscreen shadow retention, fallback and borrowed-resource lifetime. Both builds and sync are
required for the checkpoint. Rendered-triangle counters on software rendering do not establish GPU frame-time
savings or a new visual score.

Four-level HLOD/impostors, terrain/vegetation streaming, voxel indirect lighting, persistent bake caching and
world-clock lighting are still outstanding. Track the full assignment in
[the integration ledger](../../environment/WORLD_RENDERING_INTEGRATION.md).
