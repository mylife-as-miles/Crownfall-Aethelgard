# Guarded woodland, bank shoulders and water contact

Runtime source: `cefa1fca8cabcc50caec2c9a4de150c6903873ce` on
`codex/ealdholt-resident-lives`. These integrations preserve the authored GLBs,
settlement, terrain/water geometry, actor transforms, collision/navigation data
and saved population. No main merge or deployment.

## Source and rendering changes

- The complete-tree guard clips normalized wood triangles against the actual
  actor transform and terrain-relative 0–3.5 m walking volume. The exact preserved
  source replay retains 27 replacements, rejects all 96 independently witnessed
  overflows, and retains six root failures. All 64,479 tree/shrub actor records
  match the original buffer. Missing/old/future guard versions are rejected before
  a renderer claims actors or requests atlas leases. See the [replay](tree-guard-replay.json)
  and [independent review](tree-guard-review.json).
- L2 wood uses its own smaller derivative where it saves at least 10% while
  respecting the 0.008 relative Meshoptimizer error limit. Rejected ready meshes
  release their leases immediately; valid L1 remains available. On the exact
  Desktop source, Field04 wood falls from 1,093 to 441 triangles and Field02 from
  2,748 to 1,495. Full-source PP3 wood falls from 568 to 391. These are component
  costs, not frame-rate gains. [Desktop](l2-desktop-source.json) and
  [Native](l2-native-source.json) measurements include all original actor scales.
  Reference pixel estimates are not silhouette guarantees or hardware evidence.
- Bank sampling searches supported landward shoulders while preserving the same
  full-footprint, water/wind, slope, burial, fixture, source/path and density
  exclusions. The same [before](bank-before-source.json)/[after](bank-after-source.json)
  CPU preparation yields 93 to 219 clumps, with 8,192 total grass and unchanged
  tree/shrub/rock buffers. The running application reports 227; the CPU preparation
  is not its identical placement buffer. Steep unsupported bank faces remain bare.
- The existing shore-distance attributes now blend regional water toward wet
  bank colour and rougher reflections at contact. No depth map, inferred bottom,
  new texture sampler or render pass was added. The source pond remains separate.
  Weather/shore composition is order-independent, including rain roughness;
  Three's standard dielectric/Fresnel path and original flow/wind/clock remain.

## Integrated checks

[The actual integrated run](combined-checks.json) passes both typechecks, both
production builds and sync. Eighty environment test files produce 254 passes,
four optional fixture/GPU skips and zero failures. The separately enabled
[GPU water check](water-gpu-numerics.log) passes and compiles five real r185 PBR
variants, including weather-first composition. Full-rain bank roughness is 0.62
and open-water roughness 0.282 in both orders. These are scalar/compile checks,
not a substitute rendered game scene or a physical-device result.

## Actual-scene status

The strict Riverside capture passed at 18:22:16 UTC: [original PNG](riverside.png),
[raw verification](riverside-verification.json). It uses the same authored camera,
Low/50% 480×300 canvas, 09:00 visit-only environment and Reduce Motion setting as
the earlier frame. All three requested detail cells are ready, with none pending
or falling back; all 15 canopy families are ready. The current-version guard
reports 27 qualified complete-source candidates, 96 walking rejections and six
root rejections. Eight complete-source trees are detailed; LOD counters include
transition overlap and are not additional unique actors.

The actual application has 227 riparian clumps and completes 2,234 preparation
operations with zero failures. The frame submits 7,365,532 triangles in 456 calls.
The prior source46 frame submitted 7,106,440/462: selection changed with the guard,
so this is not an isolated L2 benchmark or evidence of a net performance gain.
Cloud density restores from cache, while the separate regional resource cache
records 30 hits and a transaction-timeout fallback. Complete warm restoration
is not claimed. The original bound saved village remains byte-identical.

The image contains no villagers or UI and freezes wind/cloud motion. It still
shows oversized flat foreground foliage. The new scanned shrub and heavy-source
Forest01 work are not in this frame. The new [independent two-image critique](visual-comparison.json)
scores this specific view 4.025/10 and the old source46 view 3.875/10 using the
same rubric. It finds only a modest intermediate-canopy improvement: oversized
flat foreground shapes, broad bare banks and a thin-looking river remain.
Subtle contact shading cannot be judged confidently at this resolution. These
are subjective scoped scores from one critic; the separate earlier source46
[4.775/10 critique](../source-fidelity-weather-2026-11-11/riverside-scoped-critique.json)
is another critic's historical assessment. No accepted 9/10 or full-game score
is implied by either review.

Physical Quest/T1000 measurements and real motion validation remain outstanding.
The current source-site release upload is still blocked by HTTP 401. Acquired
Poly Haven candidates have not been integrated or published by this pass; the
original Fab village models have not been copied into Git.
