# Scanned undergrowth in the regional forest

The regional forest now loads the CC0 Poly Haven `shrub_02_b` derivative in both
game adapters. It replaces a bounded, terrain-qualified subset of existing
bramble actor IDs. All placements, counts, yaw, scale, other plants, terrain,
water, village layout and simulation data stay unchanged. It grants no collision
or navigation authority: the entire one-material scan is soft foliage.

The canonical asset directory is
`main game/public/assets/legacy/environment/aethelgard/polyhaven-shrub02-b-v1/`.
Its small Desktop1024/Native512 pair, source notice and manifest are mirrored by
the existing `sync-legacy-environment-assets.mjs` pipeline. The Native asset is
lazy; Home does not preload it. Source geometry, original node TRS and PBR maps
are borrowed. Only an owned prototype parent translates Y by 0.182435441m to
align the measured minimum with the old bramble base. Natural height remains
1.506312655m. The exact scene-origin crown radius is 0.921170484m and bottom-band
radius 0.236652131m; catalogue/pivot-relative radii are not placement evidence.

Qualification runs after ordinary deterministic layout generation. A complete
contact disk must fit an actual terrain triangle, with coplanar overlapping
support, acceptable slope and bounded burial at the unchanged actor Y. Source
Landscape margins remain eligible outside the measured village envelope. The
complete crown plus maximum common-shader wind must fit the old bramble crown;
exact channel/coast and existing landmark exclusions also apply. Uncertain
support retains the original actor. The worker result binds both source SHA
and the complete source-measurement contract.

Import and capture run independently of ordinary forest readiness. Missing
files, provenance/geometry/PBR mismatch, missing Draco support, held roots or
failed captures retain original bramble and expose a diagnostic. Promotion waits
for compiled full and overhead captures. Both near and distant views then use
the same source, with complementary fades. The one-actor `captureInCellFrame`
option keeps the rotated imported node frame in the captures and reconstructs
near cards in the same source-up basis as the outer fallback. Existing HLOD
users retain their previous default. Capture work respects the existing active
preparation gate; the module creates no clock or render loop.

Near leases are capped at four Desktop/two Native, including pending/retiring
owners. The 8/4 MiB derived-resource pools are carved from the existing 96/32 MiB
regional total, alongside the existing 16/8 MiB authored-tree reserve. Estimated
source texture residency is reported separately: 16,777,212 B Desktop or 4,194,300 B
Native, plus 178,104 B conservative source geometry each. These estimates exclude
driver overhead. Source buffers/textures remain loader-owned; owned wrappers,
derivatives and captures retire through the existing preparation/GPU fences.

CPU verification on the unchanged actual Desktop 3b source and Low regional
profile found 250 eligible brambles, including 103 within 40 m of the measured
village edge. 96 qualified bounds intersect the existing Riverside frustum and 29
are within 100 m of that observer. The Native 71ed source/projection composition
found 256 eligible actors. Both runs deep-compared all non-cohort layout fields
and buffers with the feature absent. Reproduce using the existing audit tool's
`--scanned-undergrowth --compare-baseline` flags; add `--native-world` for the
Native source/projection composition. Numeric frustum candidates do not prove
draw submission, occlusion or image quality.

The source-intake and ownership suites exercise both Three runtimes, exact
prepared geometry, rotated capture frames, root rejection, missing/late imports,
active gating, lease caps and deferred disposal. New-asset visual acceptance,
far source-image mip coverage and physical Quest/T1000 performance remain open.
Lossless Draco saved only 20–24 bytes here; no transfer-size improvement is claimed.
