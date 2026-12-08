# Ground, crown and ridge checkpoint — 9 November 2026

![Actual inland river view](eastern-landscape-preview.jpg)

[Full inland capture](eastern-landscape.png) · [wider village capture](wide-world.png).
These are the actual Desktop Elderbloom scene, Low at 50% render scale on
software rendering. They are progress evidence. Broad bare banks, rounded
mountain silhouettes and sparse-looking forest edges still need art work;
this does not establish a 9/10 environment.

## Actual frame verification

The [inland verification](eastern-landscape-verification.json) records requested
GPU submission 56 completing before capture, with zero fence failures and no
reported WebGL errors. It submitted 36,985 regional trees, 832 shrubs and 419
scanned rocks. Both landmarks loaded; the temple submitted in this camera,
while the western fort was outside its view. These are draw submissions,
not counts of unoccluded pixels or full-detail meshes.

The [wider-view inspection](wide-world-inspection.json) records 3,104 regional
trees, 295 shrubs, 107 rocks and 200 overhead crown instances. One crown
family was ready there; two of 15 were ready in the subsequent river check.
This exposes slow progressive preparation rather than proving complete
overhead-forest acceptance. The overall inventory remains 56,287 additional
trees, 8,192 shrubs and 4,096 rocks, with the authored settlement retained.

Entry used the actual menu and its saved test village. Enabled View/Camera
buttons were activated through the DOM/CDP and images came from Chromium's
compositor. No direct scene/camera API, replacement world or prepared save
was installed. Manual control interrupted the extended automated workflow;
its separate report is not passed. The browser was closed after capture.

## Changes and checks

- Litter blends after the existing bank shader reconstructs its albedo. The
  composed GPU pixel test now verifies that this visibly changes the material;
  the earlier ready counter alone did not establish that.
- Regional trees prepare source-derived overhead captures and complementary
  elevation fades. Upright representations remain while captures prepare.
- Ridge rock albedo uses triplanar projection, a single vertex tint, bounded
  snow reflectance and weather-dependent haze shared with distant trees.
- Desktop Low restores original PBR materials and keeps the sun/HDRI ambient
  path. Medium/High retain voxel GI. A regression verifies Low schedules no
  voxel work and returning to Medium reuses prepared material variants.

Both builds/typechecks, sync, 995 Native tests and six focused placement,
rock/material tests pass. [Check summary](checks.json).
The [shader API results](shader-api.json) verify the composed floor, elevated
crown visibility, single ridge tint and unchanged general impostor output.

This capture does not prove full warm restoration or faster target-device
performance. The cloud density restored and regional atlas reads hit the
cache, but that atlas owner later reported a transaction timeout and retained
its nonpersistent fallback. Software interaction and preparation remain slow.
Low's actual frame correctly reports `low-ambient-fallback`, not voxel GI.
Physical Quest/T1000, night/rain acceptance and complete resident routines
remain unverified. Added scenery still does not own collision/navigation.

Captured source revision: `0fee8b57f4526d5ac70da56e24930bb342b5fe38`.
Configuration: [REGIONAL_WORLD.md](../../environment/REGIONAL_WORLD.md).

## Subsequent startup check

An uncommitted experiment required every overhead family before the first
Desktop world frame. The [actual-scene check](startup-gate-experiment.json)
timed out after its 600-second model-readiness wait; the original tree HLOD
masks were ready but the preparation queue still had pending work. That
blocking gate and its experimental test mode were reverted. The pushed
Desktop build retains progressive overhead preparation and its upright
fallback. Cold preparation acceleration and all-family overhead acceptance
remain unresolved; this experiment is not a passed acceptance test.
