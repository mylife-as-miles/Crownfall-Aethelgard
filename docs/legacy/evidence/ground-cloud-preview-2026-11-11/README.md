# Actual Riverside environmental preview — 11 November 2026

Source checkout: `8b07a915ecf76663f1fc32a6b62585d58d7b37b1`, including the
canopy-area correction `b9ec24d` and empty-air cloud correction `d5e0863`.

The original [Riverside PNG](riverside.png) is an actual application canvas
readback after Crownfall's own renderer submitted frame 10. It was reached
through Home, My Legacy, the ordinary preview visit and the authored Riverside
view. No substitute scene, installed world save, clock, weather or population
state was used. [The complete scoped record](verification.json) preserves the
readback, counters, fallback and settings limitations. The PNG SHA-256 is
`afb294088a171c8fc9abb86aea33c80a44a18caaa0aec3baab40c3be7798d659`.

This is Desktop WebGL2 software rendering, Low, a 960×600 viewport at 50%
render scale: **480×300 output**. The exact private released Desktop v5 GLB
(`3b028345…`) and its balanced-r1 pond HDR/metadata were checksum-verified and
served only over task-local loopback. The original source geometry, water
paths and settlement placement were retained.

The scene reports 56,287 regional trees, 8,192 shrubs, `woodland` ground mode,
and the ready `canopy-area-v3` floor mask. All 1,037 currently assigned wind
material slots are prepared (81 unique wind programs). This is material
compilation evidence: **wind strength and cloud-motion time are zero** in this
09:00, clear-sky preview. It does not prove moving wind/clouds, progressing
day/night, rain, warm-cache restoration or the overcast appearance. The
separate exact-GLSL numeric GPU test verifies the overcast empty-air repair.

Cold preparation produced **13/15 overhead canopy atlases**. Ash-2 and elder
rejected empty view-0 captures and retained their source fallbacks. Rejection
was not weakened. Earlier 15/15 evidence reused warm cached resources and
does not settle these two cold-path failures. No page/WebGL errors were
reported by this bounded preview.

**Zero villagers are drawn.** The source-bound v5-commuting navigation JSON
was not recovered after the runtime reset. The run deliberately reports
`populationStatus: entry-required`; its passed flag applies only to the
environmental preview with the explicitly recorded canopy degradation.
It is not populated-world or 100-resident acceptance.

Visual review still finds broad bare river slopes, thin undergrowth and
repeated cloud bands. This is diagnostic evidence, not a 9/10 AAA rating or
target-device performance acceptance. Full populated-world verification,
the two cold canopy failures, further ground/forest art work and physical
Quest/T1000 validation remain open.

The subsequent [numeric-only source capture check](canopy-producer-numeric.json)
called the production atlas producer and mip worker with the exact committed
Quest regional prototype GLB, SHA-256
`118106d70aff3d4e8f77753342f93c821ad673eb2ec23df2d9e25cf50acfddfe`.
All three cold, uncached 64px/8-view overhead captures succeeded: ash-1 control
15.45% coverage, ash-2 5.62%, elder 7.79%, with nine mip levels each and no
preparation failures. No world, demonstration scene or image was substituted.
This rules out inherently empty source crowns; it does not resolve the failure
when the same producer shares Crownfall's live renderer.

Failed production captures now carry source draw ranges/counts, immediately
sampled draw submissions, maximum/nonzero alpha and context-loss status.
Diagnostics do not consume the shared GL error queue, change the camera or
materials, weaken the alpha gate, publish a rejected atlas or retire its valid
resident fallback. Three focused failure/ownership tests and both typechecks
pass. At this checkpoint, further cold live-renderer diagnosis remained open.

Subsequently resolved: [target-pixel capture evidence and repair](../vegetation-target-pixels-2026-11-11/README.md)
reproduce the failure at renderer pixel ratio 0.5, repair the producer's
viewport ownership, invalidate affected derived caches and verify 15/15 in
the actual application. This directory retains the original before image and
its original, explicitly degraded record.
