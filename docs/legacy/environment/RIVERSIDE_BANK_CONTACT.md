# Riverside bank material and coverage pass

This pass preserves the authored terrain, river and sea vertices, source
settlement, roads, entrances, collision/navigation and every existing plant,
shrub, tree and rock placement. It changes the existing bank material and
which already-qualified natural grass IDs receive the same bounded detail
slots. No new downloaded source is registered or rendered by this patch.

The earlier bank material judged height against a single sea plane. Its new
source-stage profile comes from the actual channel's `[x, low, high, level]`
data. Crownfall's affine stage compresses to two endpoints with at most a
micrometre of measured Float32 error. A channel with changing slopes retains
its original knots and interpolates continuously. Shader programs include
the stage-knot count in their key; both platforms use the same builder.
Invalid/unsupported source profiles fail closed. This is surface stage, not
water depth or groundwater.

Dampness now follows the current surface height above that local channel,
including terrain already raised by existing authored bank shaping, rather
than inheriting an older wetness attribute. The narrow irregular contact
uses existing source-metre fields. Cut-bank soil remains exposed, with
broken meadow and photographic stone accents; existing RGB/normal maps and
PBR lighting remain in use, with no extra texture sampler or texture bytes.
The sea/coast wetness path remains outside the local channel influence.

The existing canopy/litter blend runs after ground photos. Only the new
source-contact marker enables a bounded guard within four source metres of
the channel: litter cannot erase wet bank contact or every small dry meadow
patch. The canopy field, litter texture and all forest ground farther away
remain unchanged. Steep soil/rock faces retain exposed material.

Natural source-detail selection reuses bounded storage. Half the existing
24 Desktop/6 Native slots favor nearby distinct six-metre source cells;
the rest retain nearest detail. Cells organize selection; original random
plant centres and yaws never become a planted grid. Qualification, maximum
water-stage/wind footprint/path/fixture exclusions and actual-eye frusta run
before selection. Each ID is admitted once. The same Desktop120K/250K/400K
and Native24K grass triangle ledgers still charge natural detail first and
fill their remaining capacity with ordinary grass. Existing resources and
fallback handoff remain under the established6/2MiB reservations.

The original land profile reaches the nominal water edge six centimetres
below the water and rises45cm over1.8m. For a simple linear face, its plane
intersects the water level roughly21cm beyond that edge. This material pass
does not raise land, extend water or close that geometric offset. Colour
must not be reported as a repaired physical contact. Shader/source tests,
actual application visual comparison and physical-device checks remain
separate acceptance gates; no art score follows from source readiness.

Current isolated verification:18 pure stage/contact/coverage/shared-surface
tests pass. Four filtered Desktop/Native source-cohort guard cases additionally
exercise the actual grass admission adapter, preserving original rows and the
joint ledger for invalid source IDs/contracts/families. Full application types,
builds, actual PBR GPU readiness and the next real scene image are deliberately
held for the root-owned capture/export schedule. This frozen source slice is
not yet a claim of successful visual integration.

## Submitted-program diagnostics and full PBR readiness

Desktop developer trace (`ealdholtWorldTrace=1` in a development build) adds
`worldBankMaterial` to the existing read-only world dataset. The existing
main-pass draw observer calls it only after an actual successful draw for the
exact main scene/camera and default framebuffer. It creates no render, edits
no GL state and replaces no mesh/material callback. Disposing the view removes
only its own dataset value.

For the next Riverside capture, require a material row whose frame matches
`worldDrawAttribution.frame`, with `linked`, `versionMatches`, `bankMarker`,
`stageCountMatches`, `stageUniformOwned`, `mapEnabled`, `floorOwned` and
`floorGuard` true, and actual/expected stage counts2 for the
current source. Its version must be `grounded-bank-earth-grass-rock-v5-local-stage`.
This confirms a submitted program and its source-uniform ownership; it does
not prove that a particular pixel or the art result improved. `weather` records
the actual hook: Low intentionally uses its wind/lighting fallback and reports
false. Do not enable another preset just to manufacture a true flag. Full
weather-hook compatibility is a separate GPU readiness check below. Views
with no bank draw may honestly retain waiting/frame−1 evidence; only the
Riverside-specific acceptance gate requires a submitted ready bank row.

Fragment markers, active uniform count and link status are cached by weak
WebGLProgram identity. Exact source-stage bytes use a tiny diagnostic signature;
actual uniform values are checked only when program, material owner/version
or source signature changes. Eight reusable row slots bound the output, with
truncation reported. Neither shader source nor stage coordinates are exposed
in the dataset. This signature is not a persistent or security cache key.
Unknown public GL contracts report unsupported evidence. Native uses the same
material metadata contract, but its SDK owns the main pass and eye cameras;
submitted-program collection is explicitly unsupported until that pass is
bracketed. Desktop shader readiness is not Native SDK/device validation.

Run the isolated full-bank shader check only with the browser slot available:

```sh
CROWNFALL_VERIFY_BANK_GPU=1 node main-game-vr/node_modules/tsx/dist/cli.mjs --test --test-concurrency=1 'main game/src/legacy/aethelgard/bank-edge-surface.gpu.test.ts'
```

It compiles/links the actual r185 standard PBR chunks with the actual shared
bank builder, real late forest-floor shader hook and land-weather hook. Four
variants cover affine/changing stages and both floor/weather composition
orders. Active stage counts must match2/4, and active samplers must stay within
16 as well as the actual device limit. It performs no draw, image read, world
activation or source-geometry substitution. CPU diagnostics tests cover
strict markers, source-uniform owner/version changes, cache reuse, rejected
passes/draw failures, unchanged callbacks/returns and disposal.

## Exact authored bank positions

The next material correction keeps the original, nonuniform channel bank
knots instead of resampling their positions onto the64-row curvature grid.
Only the smoothed exposure values remain on that grid. Original X/low-Z/high-Z
Float32 scalars are packed consecutively into vec4 uniforms, and a bounded
binary search interpolates the original segments. No mesh, stage, placement,
navigation, source asset or texture changes. Existing exposure values remain
byte-exact, packed two pairs per vec4. The v5 art identity and persistent bake
keys stay unchanged; both adapters add `:authored-bank-knots-v1` and the original
bank count to the live material program key.

A CPU reconstruction using the recorded source envelope produces54 Desktop
knots (41vec4s) and59 Quest-profile knots (45vec4s). Across the union of original
and former resampled piecewise-linear knots, the former Desktop low/high-Z
errors are0.05010698/0.14915090m; Quest-profile errors are0.01200054/0.03777790m.
The exact lookup errors are zero in that CPU comparison. Recorded bounds have
rounded values, so these results and their signatures identify a reconstruction,
not a bit-exact current runtime channel. The original six-centimetre edge and
nominal21cm stage intersection described above remain unchanged.

The lookup costs76 Desktop/80 Quest uniform vectors, versus67 previously:
41/45 original-bank vectors,32 exposure vectors,2 stage vectors and1 frame.
No sampler is added. Profiles exceeding128 lookup vectors are rejected before
GPU land-buffer construction, leaving at least96 of WebGL2's minimum224 vectors
for the existing PBR path. This is a conservative lookup bound; successful
full-program linking and actual active-uniform measurements remain required.
The exact shader lookup also adds at most eight bank-search iterations per
fragment. Its runtime cost has not been measured by the CPU/source tests.

For a new exact-bank Riverside capture, the same submitted material row must
also have `bankAuthoredMarker`, `bankLookupVersionMatches`,
`bankPackedCountMatches` and `bankUniformOwned` true. `bankLookupVersion` must be
`:authored-bank-knots-v1`; Desktop `bankSourceKnots`/`expectedBankSourceKnots`
must both be54 and `bankPackedVectors`/`expectedBankPackedVectors` both41.
`bankUniformSignature` hashes every actual uploaded Float32 scalar including
zero padding; it must equal the row's `expectedBankUniformSignature`, read
directly from the current material owner's `channelBankSignature`. A same-length
wrong buffer, old v5 marker alone, wrong source count or wrong live version is
insufficient. The existing stage2/map/floor/actual-weather/frame gates still
apply. Uniform introspection remains weakly cached, bounded and read-only.

The recorded54-row full-PBR uniform profile is added for both installed renderer
runtimes to the existing real directional-loop-unrolling regression, preserving
its previous22 linked variants and2 genuine old-scope rejection controls:

```sh
CROWNFALL_VERIFY_DIRECTIONAL_CLOUD_GPU=1 node main-game-vr/node_modules/tsx/dist/cli.mjs --test --test-concurrency=1 'main game/src/legacy/aethelgard/environment-directional-cloud.gpu.test.ts'
```

The new GPU cases must link with two directional lights, shadows, floor and
weather, expose41 packed vectors and2 stage knots, and return all164 bank
scalars/stages exactly after upload. They record a conservative active-uniform
vector upper bound and sampler count against actual limits and the WebGL2
minimum. The Native installed-shader case uses that same recorded Desktop
54-row uniform stress profile; the separate CPU case exercises Quest's own
59-row generator. Neither establishes Native SDK/XR/device or performance
acceptance. At source freeze, GPU/full-app checks and the actual High scene
comparison remain held for the parent-owned combined run.
The isolated focused run passes33 CPU cases with one explicit coordinated-GPU
skip, and strict scoped shared/fixture typing passes. The old material CPU
lookup fails the exact-source regression when substituted unchanged, before
the new source is restored. These are source readiness results only.
