# Regional world checkpoint — 9 November 2026

This checkpoint uses the existing Elderbloom village and private source model.
It does not replace the settlement with a reference demonstration world.

## Automated and API verification

- Native test suite: **995 passed, zero failures** after the integration.
- Desktop and Native production builds: passed. Existing bundle-size, Zod
  annotation and Athenaion dynamic-import warnings remain.
- Desktop and Native TypeScript checks: passed.
- Root content/asset sync: passed, including 415 byte-identical Native assets
  and 128 shared modules without platform imports.
- Eight converted GLB files and nine derived texture files match their
  recorded byte counts and SHA-256 digests.
- WebGL2 shader API check: passed. The clock-driven day/night test measured
  pixel sums of 111,367 by day and 2,294 by night, with no GL error. Queued
  material variants publish after compilation, preserve the original shader
  callback, and restore the original material on disposal.
- Optional WebGPU/TSL cloud worker: passed on a software adapter; 2,048 bytes,
  351 nonzero samples, approximately 1.85 seconds including initialization.
  This is an API check, not a target-device speed measurement.

The API checks use neutral test surfaces, not an alternative game world.
Passing them does not establish visual quality in the full scene.

## Actual game capture

![Current river view](current-frame-preview.jpg)

[Full 1280 × 800 capture](current-frame.png) from the real Desktop game,
9 November at approximately 07:12 UTC, using Low, 50% render scale and reduced
motion. It shows the river/inlet opening west toward the sea, woodland and
the new cloud sky. The Views drawer remains open. This is an environment
capture; it does not establish visible resident routines or a 9/10 art score.
Terrain dressing and distant forest composition still need refinement.

The normal menu and inherited entry were used, without prepared saves or
direct scene/camera calls. A direct Chromium screenshot of the same running
page produced the image while the extended UI capture was progressing slowly.
Initial preparation completed 1,512 queued jobs, with all 1,035 source
vegetation cells ready. Interaction then remained unusually slow on the
software renderer. The extended harness was stopped after the screenshot,
during its orbit input; its unmodified [report](verification.json) is
**not passed**. Current full-scene warm cache restoration and completed
east-facing-orbit verification remain unestablished. Browser cleanup
completed. Shader API checks must not be substituted for these missing
full-scene results.

## Compatibility and remaining work

The game still renders with its existing WebGL2 path. WebGPU/TSL is optional
cloud-density preparation only. No Rust simulation/pathfinding module was
added. Native uses CPU cloud preparation and its existing ambient fallback.

Added regional geometry remains scenery; it does not define new collision,
resident destinations or navigation. Qualified home/work/shelter bindings,
visible daily task animations, cape/pose fixes, rain roof occlusion and
physical Quest/T1000 measurements remain outstanding. No 9/10 score or full
world-rendering specification acceptance is claimed.

Configuration, source revisions, ownership and rebuild instructions:
[REGIONAL_WORLD.md](../../environment/REGIONAL_WORLD.md).
