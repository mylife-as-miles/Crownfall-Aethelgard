# Vegetation capture at target pixels — 11 November 2026

Rendering fix: `9f371bd`. [Actual Riverside PNG](riverside.png), SHA-256
`f30c71d9aa92226708c7ea0193f2e8dc15695ab59b6dc98c91e2e471c0eae961`.
The [scoped application record](verification.json) reports **15/15 overhead
canopy captures ready, no degraded fallback and zero failed preparation jobs**.
This replaces the previous cold result of 13/15 and two rejected captures.

The old producer selected a 64px render target, then called the renderer's
logical-pixel `setViewport(64,64)`. Three r185 reapplied the main render scale:
at pixel ratio 0.5 the atlas actually used 32px; at ratio 2 it was cropped.
The fix lets the render target own its physical viewport. Existing render
state restoration, source matrices, camera, materials and alpha rejection
remain unchanged. `VEGETATION_CAPTURE_VERSION` is now
`unlit-object-normal-coverage-mips-target-pixels-v3`, invalidating affected
derived atlas keys without changing source assets or world/save identities.

[The cold live failure facts](cold-failure-before.json) show full source
submissions but zero alpha for ash-2 and elder. The exact production producer
[reproduced both failures at ratio 0.5](numeric-before.json). After the repair,
[all nine source/ratio combinations succeed](numeric-after.json), with
identical coverage at ratios 0.5, 1 and 2: ash-1 15.45%, ash-2 5.62%, elder
7.79%, nine mip levels each. These are actual atlas API checks, not another
world or a substitute scene. The committed prototype source hash is
`118106d70aff3d4e8f77753342f93c821ad673eb2ec23df2d9e25cf50acfddfe`.

The before and after Riverside images use byte-identical camera position and
target, the same 960×600 viewport/50% scale (480×300 output), Low/software
rendering, and the exact released Desktop v5 village GLB and pond probe.
The 56,287 regional tree placements and 8,192 shrubs are unchanged.

**Limits:** this is still an environmental preview with zero residents. The
private v5-commuting navigation backup is missing. The preview is fixed at
09:00, with zero wind/cloud-motion phase; it does not prove animated weather,
day/night or living population behavior. Two newly resident regional detail
cells are still preparing and using retained source fallbacks, so this image
does not certify settled regional streaming. Close canopy cards remain visibly
flat, river slopes are bare, and cloud bands repeat. It is not 9/10 AAA visual
acceptance or a T1000/physical-Quest performance result.

Both production builds and asset sync pass. Desktop and Native capture tests
pass 8/8, the capture/atlas/cache checks pass 17/17, and the full Native suite
passes 1116/1116 after stale pond-probe test fixtures were aligned with the
existing bounded water clock. No production water behavior changed.
