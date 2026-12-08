# Woodland and scanned-rock integration — 9 November 2026

![Actual inland view](eastern-forest-preview.jpg)

[Full-size game capture](eastern-forest.png). This is the actual Desktop
Elderbloom scene at Low and 50% render scale, facing inland along the river.
It retains the village, coast, inlet, source assets and world coordinates.
The image still has broad bare banks and pale mountain shading. The art pass
remains unfinished; instance totals do not establish a 9/10 result.

## What the completed frame establishes

[Manual verification](manual-verification.json) and its unmodified
[inspection data](manual-east-inspection.json) record:

- 56,287 regional tree placements and 8,192 shrubs; all 15 prototype families ready.
- 39,811 far tree instances and 860 far shrub instances submitted by the main camera.
- 4,096 scanned Namaqualand boulder placements; 358 submitted in this view.
- Canopy-derived woodland-litter material ready on added terrain.
- Both landmark assets loaded. The temple submitted in this view; the western
  fort is outside this camera's view.
- Saved-clock environment ready, with the 64 × 24 × 64 cloud volume.
- GPU submission 41 completed, zero fence failures and no reported WebGL errors.

These counters describe actual instanced draw submissions, not unoccluded
tree pixels or simultaneous full-detail meshes. The trees are instances of
converted BakedVoxelLighting prototypes, not 56,287 separate GLB downloads.

The normal application entry was used. Enabled Camera UI controls were
activated through the DOM during manual inspection, and the completed frame
was captured through Chromium's compositor. No direct scene/camera API or
prepared save was installed. The extended automated UI harness was interrupted
by the manual inspection and its deferred cleanup; its separate
[report](verification.json) is **not passed**. The manual frame check does not
replace full UI performance, current warm-load, night/rain, or physical-device
validation. The capture browser was closed afterward.

## Changes and checks

The [before](layout-before.json) and [after](layout-after.json) CPU audits use
the same private source GLB SHA-256. Added trees within 500 m increased from
2,166 to 6,542, while the regional total remains fixed. The authored settlement
and landmark clearings stay protected. The new rocks are CC0 scans from the
requested Namaqualand collection, with source/derived digests and PBR maps.

Both production builds, both typechecks and content/asset sync pass (431
byte-identical Native assets). The full Native suite passes 995 tests. Four
focused tests cover placement, clearances, litter exclusion, scanned-rock LOD
continuity, culling and borrowed-resource ownership. The
[shader API check](shader-api.json) passes, including the litter shader and
pixel-identical tested output for the optimized far-impostor vertex path.

A startup gate prevents asynchronous asset callbacks from rendering the raw
village before its quality/HLOD owners finish assembly. Software-rendered
scene interaction is still very slow. No T1000 FPS or physical Quest result
is claimed. Added scenery remains separate from collision/NPC navigation;
qualified home/work/shelter bindings and remaining animation issues persist.

Configuration: [REGIONAL_WORLD.md](../../environment/REGIONAL_WORLD.md).
