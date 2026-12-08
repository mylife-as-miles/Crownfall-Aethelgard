# Source-preserving architecture draw counts

The first optimization covers only `duvar_cell_-1_0` in the verified Desktop
source `3b028345…`. Its original16 positive instances contain17,781 triangles
each. A separately repaired ordinary child stays attached and untouched.

The owner wraps the exact public `renderer.render(scene, camera)` call. It
reduces only the trailing instance count when every omitted original actor's
transformed position box is outside the current frustum, with0.02m slack. It
never reorders or uploads instance matrices, simplifies geometry, replaces a
material, hides a source object or changes source identities/LOD rules. Counts
return to the complete source in `finally`, including render failure. Missing
instance bounds are prepared from all16 actors before a shortened draw can
cause Three to cache a partial bound; existing bounds remain borrowed.

Only an unshadowed, non-XR, default-framebuffer main view can use this path.
Unknown cameras, offscreen views, active shadows and the planar pond retain
complete rendering. A nested render invalidates trimming for the remainder of
the outer draw. Synchronous raycasts during a shortened draw likewise restore
the full source before returning original instance IDs and leave the remainder
of that draw complete. Source changes, unknown attributes/deformation or lost
callback ownership fail closed. Disposal restores original callbacks and any
owner-created bounds without disposing borrowed geometry, textures or materials.

Selection and configuration callbacks cannot grant permission after re-entry:
the scope revalidates disposal, invalidation, renderer/raycast ownership and
source count after each callback before publishing a prefix. An external count
change is retained rather than replaced with the old complete count.

The exact material object, version and shader/render/cache callbacks are pinned.
Only default standard/physical PBR callbacks or the private neutral-fill factory
around a recursively proven static prior chain qualify. That factory keeps the
existing fragment-only neutral-fill behavior; arbitrary prior hooks still render
normally but confer no truncation proof. Public material owner tags are not
evidence. Unverified environment/GI wrappers therefore retain complete source,
even when their current effect appears to concern lighting only. A later world
may omit no triangles if its material chain is unproven; the71,124 figure below
remains only the old-camera CPU potential until an actual qualified draw passes.

The current compact Native GLB is a different source and uses the explicit full
rendering adaptation. Its module imports only `@iwsdk/core`; the shared lifecycle
helper imports no renderer. No physical Quest result is claimed.

The immutable original instance storage remains the CPU geometry authority.
Voxel snapshots and village protection queries read its full capacity even
during the render scope. Initial count-based woodland/source collection precedes
installation. No static cache schema/key, occupancy, authored transform, water,
navigation, resident/save or clock setting changes.

Focused tests cover throw/nested-camera/raycast/disposal restoration, complete
voxel/protection equality, nonuniform display transforms, source revisions and
both runtime adapters. An optional test reads only the pinned GLB header/JSON
and640 bytes of original TRS data; it reconstructs conservative bounds using
the accepted Riverside camera without decoding private mesh positions or pixels.
Run it with `CROWNFALL_ARCHITECTURE_SOURCE_GLB` and
`CROWNFALL_ARCHITECTURE_BASELINE_REPORT` set to the existing private inputs.

At that480×300 Low camera, the source calculation selects prefix12 of16,
potentially omitting71,124 triangles (1.48% of the previously measured3f main
pass). This is a CPU estimate, not a new rendering result or FPS claim. The
larger370,936 estimate requiring matrix compaction is not implemented. Actual
matched-scene draw attribution and visual verification remain required.
Development tracing reports `architectureSuffixVisibility`; omission counters
describe the candidate draw count, not measured GPU time or overdraw.
