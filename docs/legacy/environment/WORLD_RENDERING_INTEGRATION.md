# Crownfall world rendering integration

Active implementation: `codex/ealdholt-resident-lives`; integration began on `codex/play-baked-arenas` at `e753950` (8 November 2026).
Reference: SamG-Coder/BakedVoxelLighting at `22f3dc468c951707ef46e07113758336e98257d5`, MIT.

## Regional actor batches — isolated performance candidate

Renderer-owned regional source-family batches opt into camera culling and the
existing four-level handoff independently for each stable actor. Complete
original part bounds, the source atlas's eight-percent padding and the bounded
tree-wind displacement keep crown edges conservative. Actual Native eye
frusta are unioned for both cell admission and actor selection. Active batches
refresh each normal update, ahead of the coarse cell service interval.

Each level reuses its allocated matrix and fade buffers and records the packed
stable IDs. Missing derivatives retain the nearest ready source; per-actor
fade intervals stay complementary inside the owner's coverage. Original L0
matrix bytes, counts, visibility and diagnostic metadata restore on teardown.
Stationary updates leave matrix/range attribute versions unchanged. Only
changed matrix bytes or stored Float32 fade ranges request uploads; count-only
removal can reuse an uploaded prefix. Selection and ongoing fades still run on
each update, including eye, camera, readiness, quality and coverage changes.
The opt-in rejects unowned, shadow-casting and unsupported per-instance payloads.
Authored source cells and the single-actor complete-tree/scanned-shrub paths
retain their existing behavior. Placement buffers, collision, navigation, GI,
source PBR and resident/memory limits are unchanged. Material names can alias
species (elder uses `ash bark`), and an unready cell can submit full L0 batches;
neither an incomplete frame nor an aggregate near category proves settled
branch cost. No frame-time or final scene savings are claimed before a real
settled comparison. This is not physical Quest evidence.

## Generated regional foliage normal RGB — isolated restoration, 11 November 2026

The existing regional export omitted the reference's per-pixel foliage normals.
`generated-foliage-normal.ts` restores approximate RGB detail from the six
existing branch-spray maps, at their original source-texel spacing, using
alpha-weighted linear luminance and the reference strength 3 and normal scale 0.25.
One sequential preparation-worker job owns its transferred input; alpha-weighted
normal filtering renormalizes every mip. Original colour/cutout pixels, geometry,
actor matrices, wood/root clearances, collision, navigation, clock and static-GI
source identities remain unchanged. No published asset file bytes change.

Intake is restricted to the two current generated GLB profile hashes, their
15 ordered families, original spray counts/UV pattern, expected PBR/alpha
properties and the six canonical visible-pixel digests. The pixel gate allows
RGBA8 bitmap/canvas premultiplication round trips; unsupported decoding or a
changed map deliberately keeps the original source. It never selects authored
village, complete PP3/Forest01 or scanned material parts.

Only owned capture-part records receive owned material clones. All six maps
must be uploaded and all clones ready before that atomic change; fallback,
failure, changed source or cancellation cannot promote a partial set. L0/L1
and generated-family albedo/normal captures then use that same material source.
An opt-in generator/material identity and actual normal-map pixels invalidate
only affected generated captures. Untagged capture records and existing atlas
schema/payload bytes retain their old identities; world time never enters the
key. Normal maps regenerate on world preparation; compatible derived captures
still restore through the existing persistent bake cache.

Desktop owns six 256×256 chains:2,097,144 CPU bytes and the same estimated GPU
bytes, within a 4 MiB carve from the base pool. Native owns six 128×128 chains:
524,280 bytes per copy, within a 1 MiB carve. Complete-source 16/8 MiB and scanned
8/4 MiB pools are unchanged, inside the existing total 96/32 MiB derivative caps.
The actual presence of a complete source controls that carve: Native without
one and with scanned shrubs retains a 27 MiB base pool, not a fictional 19 MiB
allocation. Existing source image bytes are separately reported as borrowed
residency. Material clones remain charged to the base material pool. These are
buffer estimates, not measured physical VRAM. Transient 512×512 source/hash
work runs once per map, outside the render loop; no per-tree texture copies.

Disposal restores only owned part assignments, waits for preparation and the
world/queue GPU retirement fence, detaches owned normal bindings, and releases
owned textures/CPU mip backing. Borrowed geometry, materials and maps are never
disposed. The existing separate Desktop Three/IWSDK runtimes are preserved.

This restores omitted surface shading; it does not fix oversized planar spray
silhouettes or near whole-tree impostor coverage. The existing full-source
budget still permits only one heavy Forest01 plus two PP3 trees. No new AO or
transmission-alpha payload is introduced. Actual-scene comparison, hardware
cost and Native headset verification remain for the integration owner; CPU
tests and typechecks do not establish a higher visual score or AAA acceptance.

## Forest-floor and cloud corrections — 11 November 2026

`b9ec24d` conserves projected canopy area when small crowns require a minimum
sampling footprint in the coarse regional litter mask. The previous minimum
radius gave small trees full-strength, oversized litter patches, concealing
the meadow below them. Authored settlement exclusion, actor transforms,
source GLBs, tree counts and navigation remain unchanged. Both adapters expose
`forestFloor.coverageVersion: canopy-area-v3`. Five regressions cover scale,
overlap, clearings, settlement exclusion, fractional alignment and three mask
resolutions.

`d5e0863` fixes the shared cloud sampler adding density to empty voxels above
half coverage. Coverage now strengthens existing billows with a smooth source
edge while leaving empty air transparent. Sky, surface shadows and water use
the same sampler. The material program revision advances to v5; static cloud
density, cache identity, ray-step counts and clock ownership remain unchanged.
The opt-in `cloud-sampling.gpu.test.ts` compiled the actual exported GLSL and
passed numerical WebGL2 readback for empty air, billow cores, shadows, periodic
coordinates and trilinear edges. It creates no demonstration world or image.

Both production builds, both typechecks, generated asset sync, the focused
environment regressions and life-clock regressions pass. Independent source
review found no blocking regression. These checks establish correctness, not
an AAA visual score or physical Quest performance.

The fresh runtime recovered and checksum-verified the exact Desktop v5 GLB
(`3b028345…`) and balanced-r1 pond HDR/metadata from the existing private release.
The source-bound `ealdholt-population-desktop-life-sites-v5-commuting.json`
(`afde62c9…`) was absent from that release, other release inventories, the
source checkout, GitHub Actions artifacts and the accessible Drive searches.
Existing rebuild scripts require its original certified source-site inputs;
the GLB alone cannot recreate that approved proof. Existing population saves
and their bindings must be preserved. Any recovered-source environmental
preview is separate from populated-world acceptance until that input returns.
No new Quixel assets were downloaded; the selected Fab queue remains pending.

The recovered-source [actual Riverside preview](../evidence/ground-cloud-preview-2026-11-11/README.md)
now records the corrected floor mask in the real application. It is a 480×300
Low/software-rendered, fixed 09:00 preview with zero residents and zero wind;
it does not verify motion or advancing environmental time. Cold overhead
captures reached 13/15 and retained two rejected source fallbacks. Bare river
slopes, thin undergrowth and repeated cloud bands remain visible. The scoped
preview pass is not populated-world, full-canopy or AAA acceptance.

Failure-only atlas diagnostics now record source ranges, actual immediate
submissions, alpha coverage and context loss while preserving the shared GL
error queue and rejection/fallback behavior. A numeric-only cold check of the
exact production producer and committed regional prototype source succeeded
for the ash-1 control, ash-2 and elder. The two failures in the live world's
cold preparation were unresolved at that checkpoint; changing source geometry
or weakening the acceptance threshold was not justified by that evidence.

The subsequent [target-pixel correction](../evidence/vegetation-target-pixels-2026-11-11/README.md)
(`9f371bd`) resolves those cold failures: the logical viewport call was
reapplying main render scale/DPR to the physical atlas target. Letting the
target own its viewport produces identical source coverage at ratios 0.5/1/2
and 15/15 complete canopy captures in a fresh real-application preview. Only
derived vegetation atlas keys advance to generator v3. Source placement,
camera, materials, navigation and world clocks are unchanged. Close impostor
quality, bare banks, settled regional streaming and populated-world validation
remain open; the new image is not AAA acceptance.

## Spatial cloud coverage — isolated correction, 11 November 2026

The R8 transfer left dense clouds visible even at coverage zero. The actual
64×24×64 source audit measured 45.85% of vertical columns above 10% opacity
at zero, versus 46.58% at clear weather (0.22). This correction uses one RG8
texture: R contains potential billow density and G contains an independent,
vertically constant occurrence rank. Coverage selects spatial regions with
soft boundaries; the original source-density edge guard still keeps air empty.
Integer CPU/WGSL seeds and varied anisotropic lobes replace the fixed six-lobe
height staircase. The periodic domain remains 6 km; this is approximate cloud
rendering, with the existing 12/20/32 Desktop and 4 Native sky-step budgets.

`bvl-billows-occurrence-rg8-v3` / `density-occurrence-rg8-v3` versions both the
generator and byte layout. The static cache identity contains dimensions,
layout and generator only. Desktop uses 196,608 bytes and Native 24,576 bytes;
time, sunlight, coverage and advection never trigger source rebuilding or new
entries. Old R8 data and malformed worker/cache volumes are rejected. The
existing retained fallback, bounded upload retry, cancellation, disposal and
unavailable-IndexedDB paths remain active.

Sky eye/rays, cloud advection and actual sun direction are explicitly world
coordinates. PBR/water and the GI source pass transform source points through
the source-to-world matrix. GI occupancy, geometric sun visibility, terrain
and local lights remain in source coordinates. The GI relight pass borrows
the same field and snapshots its numerical weather/frame inputs; it never
owns or disposes that texture. Only bounced sunlight receives cloud attenuation.
The geometric visibility alpha stays separate, and PBR clouds affect the
matching directional sun rather than torches or hearths. Every draw retains global direct-sun dimming. Successfully prepared Desktop
PBR/GI shaders apply a local-to-global transmission ratio, replacing that
baseline once; pending/failed/held materials, Low and Native retain the global
fallback. The scene's existing single cloud
sampler remains single; only the low-count GI source pass gains one sampler.
The source/gather passes retain the previous complete radiance pair until both
passes finish, and let render targets own physical atlas viewports at any DPR.

Numeric verification (software browser adapters allowed, no screenshots):

- All 4,096 producer columns: coverage 0/0.22/0.5/0.91/1 gives
  0%/9.62%/26.68%/48.02%/49.07% above 10% opacity, monotonically.
- Exact exported GLSL: 1,024 actual-source columns agree with CPU opacity
  within 0.001961; dense source is empty at zero for all 256 occurrence ranks.
  The earlier empty-air/trilinear regression remains unchanged and passes.
- Actual TSL producer: occurrence bytes match CPU exactly at 16×8×16,
  32×12×32 and 64×24×64. Desktop has one density byte differing by one step;
  smaller sources agree exactly. These are numerical, not performance results.
- Translated, rotated and nonuniformly scaled source points match direct world
  cloud-shadow sampling. Real shader API checks compile cloud/GI PBR patches
  in either order, leave local fire unchanged and preserve results at DPR 1/2.

The correction has not received a new actual-world visual review. It cannot
establish an AAA score, remove the finite static field's maximum cloud footprint,
or establish physical Quest appearance or performance. The combined Crownfall
scene, advancing time and target hardware still require their own verification.

## Audit and integration boundaries

Remote heads inspected: `main` (`6bc3a58`), `feat/my-legacy` (`dd80126`),
`feat/legacy-world-environment` (`db9adb1`), and the current environment/population branch.
The current branch contains the real Elderbloom scene, coastal continuation, pond HDR binding,
and the selectively adopted 100-resident population. Continue here; do not replace these with
older branch scenes or merge the large character snapshot history.

| Concern | Current Crownfall implementation | Reference implementation and adaptation |
| --- | --- | --- |
| Renderer | Desktop `main game/src/legacy/aethelgard/village-view.ts`: Three r185 WebGLRenderer. Native `preview-experience.ts`: IWSDK/super-three r185, actual XR eye cameras. | r187 WebGPURenderer with TSL/node shaders. Adapt algorithms to GLSL/WebGL and independent Native budgets; no renderer/version replacement. |
| Other game scenes | `web/src/scene/environment.ts` is the chess CastleHall, owned by `sceneEngine.ts`, with its own `quality.ts` and `diagnostics.ts`. | Keep duel lighting/gameplay intact. Elderbloom is not hosted in CastleHall. |
| Assets/materials | Private hash-verified GLB, imported PBR maps, clone-owned shader layers, coverage mips, existing HDR environment and baked local pond probe. | Derive impostors and coarse geometry from the loaded sources; borrow original resources and dispose only owned derivatives. |
| Vegetation | Original GLB actors, deterministic river woodland and far woodland, density prefixes and groundcover cell culling. | `vegetation-lod.js`, `impostors.js`, `merged-visibility.js`, `atlas-worker.js`: stable actor transforms, resident fallback, complementary fades, albedo/normal capture, per-tree atlas orientation, coverage mips. |
| Terrain | Source Landscape meshes plus authored coastal/river/outer/far continuation. Source dimensions and map constraints already exist. | `environment.js`, `terrain-mesh-layout.js`, `terrain-generation-worker.js`: distance tiers, skirts, shared height samples. Do not import its 4 km world/32² layout. Keep source GLB terrain authoritative. |
| Preparation | GLB loading and owned environment lifecycle; Native transactional model owner. | `preparation-queue.js`, `gpu-upload-queue.js`: bounded work, current priorities/cancellation, install before retiring. WebGL uploads need a compatible queue, not direct WebGPU device calls. |
| GI | HDRI, directional light, source AO and camera-local approximate voxel GI on Desktop; Native retains ambient fallback. | `lighting.js`, `voxel-core.js`, `voxel-details.js`, `shaders/volume.wgsl`: static occupancy/sky transport keyed independently of sun, live radiance, previous valid volume retained. Port approximate low-resolution passes; preserve PBR and avoid duplicate ambient terms. |
| Cache | Versioned IndexedDB static voxel occupancy/transport and vegetation colour/normal/mip captures; GPU residency stays separate. | `cache.js`, `plant-atlas.js`, `atlas-storage.js`: IndexedDB records, manifests published last, separate channels. Add versioning, validation, budgets, cancellation and unavailable-storage fallback. |
| Time/NPCs | `village-population-runtime.ts` + store already persist an analytic clock, households, schedules and facts independently of rendering. Initial saved time 09:00, existing speed 4 real seconds/world minute. Lighting is currently authored/static. | `day-cycle.js` provides solar direction and configurable 24-minute day. Extend the existing saved clock; do not create a competing NPC/render clock or silently reinterpret old saves. |
| Water | Source pond with local baked HDR; generated river/sea shaders and source-frame ripples/shore colour. | `river.js`, `river-kernels.js`, `river-data.js`: downstream coordinates, bounded sections, derived ripple data and separate calm/flowing types. Preserve water geography and water/navigation exclusion. |
| Weather | Existing atmosphere/cloud presentation and local effects; no shared saved weather state. | `clouds.js`, `cloud-kernels.js`, `world-light.js`: cloud density and direct-light modulation. Rain, wetness and NPC interruption need their own connected implementation. |
| Collision/navigation | Measured source terrain/rigid clearance, validated population endpoints and routes, held unsupported destinations. | Visual LOD/streaming must not remove collision/nav data, invent new paths or pretend unmapped workplaces are reachable. |

The verified original Desktop source is 174,285,136 bytes, SHA-256
`3b02834505642a5a9e7535e92812df8e565b99005e9921d41be83be4f5da3b28`.
Native is 35,577,900 bytes, SHA-256
`71ed6b23e363e26369164aec387d68e6178850a861eadd8d9b5482f1e50f8e67`.
The scene remains inland north of the west-opening inlet, with sea west, river east,
mainland north/east/south, forest north/east and distant mountains/glacier in their mapped relationships.

The regional water contact patch uses the existing signed channel half-width or
measured coastal distance, never an inferred water depth. It transitions toward
the valley's wet-soil palette over 1.35 source metres, with a pixel-footprint filter
bounded at 6 metres, and increases bank roughness to at least 0.62. The weather
sky replacement fades out at contact so it cannot overwrite the earthy edge;
Three's dielectric IOR/Fresnel, HDRI, normal ripples, downstream clock and open
water response remain intact. The source pond/trough do not receive this patch.
No sampler, transparency, geometry, simulation state, static bake entry or render
pass is added; only the regional live material key becomes `v3-contact`.

This is an opaque shore-colour/roughness approximation. Unlike the reference
`river.js` at the pinned revision, Crownfall currently has no bed-depth field or
bounded scene-refraction input in this material. Depth absorption, bottom
visibility and object reflections are therefore not claimed. The optional
`CROWNFALL_VERIFY_WATER_GPU=1` water shader test checks actual r185 PBR program
compilation and float-buffer contact/open-water arithmetic without creating a
scene or image. Actual Riverside visual acceptance and physical hardware checks
remain required after integration.

## DEV main-pass draw attribution

Desktop `ealdholtWorldTrace=1` now adds `data-world-draw-attribution` to the
existing village host. It wraps only the public `renderBufferDirect` method
inside the existing normal render call, reading actual `renderer.info` deltas.
It never invokes a render, alters an object/material callback, changes the
scene/camera, uploads geometry, or advances world/NPC time. Production and
non-trace views do not install the hook or expose this dataset.

The report includes the renderer frame, main-pass sequence, category totals,
24 bounded heavy-object rows and up to eight unknown names. Cached labels follow
actual ownership/ancestry changes; object/material aggregates that change within
one pass are explicitly mixed. Fixed rows/slots are reused between frames.
`sum(categories) = counts`, and
`counts + excluded + baseline + unattributed = renderer` for each counter.
Offscreen/shadow, other-scene and other-camera submissions inside the bracket
are excluded from main categories but shown separately. `baseline` preserves
prior counts when `autoReset=false`. Unwrapped submissions, nested renderer
frames, counter resets or incomplete renders produce an invalid/unreconciled
report rather than invented attribution. Outside-bracket preparation/reflection
work is not observed. Disposal restores the original public method when still
owned and preserves any later wrapper.

Native's existing DEV `__crownfallLegacyDiagnostics.mainPassDrawAttribution()`
uses the same report contract only with this trace query. It explicitly reports
unsupported: the SDK owns its XR eye/main render loop, which is not instrumented
here. It does not substitute fabricated Desktop counts for XR measurements.

These are submission counters, not visible-pixel, GPU-duration or FPS evidence.
Trace bookkeeping/JSON adds CPU overhead; actual world attribution still needs
the normal scene capture after integration. No standalone scene or hardware
performance result is supplied by the focused wrapper tests.

## Acceptance ledger

A foundation does not complete its parent phase. Only record implemented, integrated and tested behavior here.

- Phase 0: source/branch/renderer audit above; actual Desktop baseline/culling captures in the linked evidence directory. No new physical Quest/GPU timing proof.
- Phase 1: generated and source-cell vegetation now have four-level preparation, worker simplification, source-derived colour/normal atlases, coverage mips, shared resources, grass ground blending and complementary fades. Full Desktop preparation now reaches all four levels on 1,035 source cells; actual regional L3 drawing is captured. Further art review, complete camera routes and physical Quest remain outstanding.
- Phase 2: authored terrain tiling, protected areas, bounded worker/upload preparation and resident LOD replacement are integrated and verified on the compact source. Full-source visual completion, teleport/collision continuity and target hardware acceptance remain outstanding.
- Phase 3: low-resolution camera-local voxel GI is integrated into Desktop with static transport, two GPU lighting passes, retained previous volumes and PBR adapters. Compact-source Well/Riverside captures pass initial graphics checks; Native uses ambient fallback. Full Desktop cold GI and warm static restoration now pass the bounded scene check below. Advancing-clock lighting, complete camera routes and hardware acceptance remain outstanding.
- Phase 4: persistent static voxel transport and relightable vegetation/mip captures are integrated. Actual village cold/warm checks pass; terrain-page, placement, merged-geometry, cloud and water cache consumers remain outstanding.
- Phase 5: shared lighting/clock/weather/NPC integration outstanding; existing saved NPC clock remains authoritative.
- Phase 6: additional water/weather integration outstanding.
- Phase 7: integrated regression/performance acceptance outstanding.

Current visual limits: 100 identities/25 households exist. The new private v3 site metadata binds 90 residents to
130 exterior resident/place destinations; this is not 90 drawn actors. Earlier accepted courtyard views had
11 ready actors and 3–5 drawn. Unsupported activities remain held rather than placed
through buildings or assigned unsupported animation. Existing cape/wardrobe faults remain. No 9/10 or
hardware performance claim has been established.

## Validation and source rights

Run focused behavioral tests, both app builds and `npm run check:sync`; verify scene changes through
normal Crownfall entry/Views controls. Software rendering counters are not GPU benchmarks.
Keep third-party MIT notices with adapted code. Private Fab-derived model/capture data stays in the
private project delivery path and is not included in public reference code or a generated demo world.

The original private asset prerelease is published at
https://github.com/mylife-as-miles/Crownfall/releases/tag/elderbloom-village-2026-11-06.
The v3 public-destination metadata upload returned HTTP 401 on `uploads.github.com` on 8 November.
An authenticated readback still showed the same 12 original assets and no new files. The v3 metadata
is prepared and locally verified; its publication remains blocked. No repo visibility or access was changed.

## Tree HLOD checkpoint — 8 November

`vegetation-hlod.ts` in both adapters binds the shared source-metre distance policy (85/190/420m),
camera projection, quality and Native scale. Stable source matrices survive draw-slot compaction.
Original geometry/materials remain available until replacements have captured, uploaded and compiled;
failed preparation retains L0. Normal captures support relighting through the existing PBR path.
Visual LOD never removes collision or navigation data. Reduced-motion selection skips timed fades.

Desktop atlas tiles are 64px on Low and 128px otherwise; Native uses 64px. The bounded preparation
queue services one operation per frame (2MiB Desktop/1MiB Native). GPU readback is asynchronous.
Compiler/capture ownership survives cancellation until submitted work retires. The Desktop renderer
also coalesces heavy event-driven redraws using nonblocking WebGL fences. No renderer upgrade.

On the exact Desktop source prototype, simplification reduced 9,883 triangles to 8,869 overall:
bark 1,393→473, canopy 8,345→8,301, decoration 145→95. Canopy card borders and source root minima
are preserved. This is about 10.3% overall reduction, not a claim that the canopy simplified heavily.

Evidence: [`tree-hlod-2026-11-08`](../evidence/tree-hlod-2026-11-08/README.md).
Both generated roots reached all four prepared levels with nonempty source captures, 4MiB atlas
channels per root, and no observed shader errors. The courtyard actually selected L0/L1; L2/L3
appearance across long-distance camera routes remains unverified. The software-rendered cold run
took 13m36s including menu/source loading, entry and preparation; it is not a performance pass.
The two roots currently duplicate their source prototype resources. Shared prototype leasing is
the next change before extending this to source cells. Persistent cache remains Phase 4 work.

The scene screenshot contains no drawn residents: time advanced during preparation and the current
motion/site mapping held their presentation. The harness now records population before baking and
waits for the completed world GPU fence. This image must not be presented as population acceptance.

At this checkpoint 32 focused tests pass, both production builds pass and generated asset sync passes.
Coverage includes pending-level publication, failed/cancelled preparation, async compiler retirement,
source ownership restoration, root preservation, mip channels, projection-aware fades, resource leases
and queue budgets. The resource-pool/grass-field helpers are tested foundations, not integrated features.

## Source-cell integration — validation in progress

The working implementation now attaches tree/grass HLOD to the existing Desktop source cells (1,035
cells observed at actual model entry). It preserves their authored transforms and static data. L1
geometry is compacted in the preparation worker and uploaded through public r185 `GLBufferAttribute`
buffers in 64KiB pages. Individual views borrow these buffers; only their fade streams are local.
Shared prototype materials preserve material sorting instead of creating one material per cell.
Source materials stay active until replacement programs have prepared. Cleanup detaches borrowed
static attributes/index before disposing a geometry view, so another cell retains its GPU data.

Grass uses full source geometry, reduced geometry/density, eight-view clump captures, and a captured
colour/normal field on existing Landscape materials. This field contains only existing source-plant
footprints; no new grass is scattered across roads, buildings or water. A grass cell keeps L2 until
the shared field has uploaded. This is an integration pending visual acceptance, not a visual pass.

Source-node export units are distinct from source metres: centimetre nodes, instanced cells and
tabletop presentation now resolve LOD distances in one source frame. Capture cameras frame the
actual local prototype bounds. Authored geometry remains separately accessible for collision/nav,
and shadow triangle budgets stay independent of a visual view's current draw range.

Two expanded Desktop captures failed with 150s page-evaluation timeouts. The second reached the
real Well view and reported 11 ready resident assets but produced no PNG. Neither is acceptance.
A reproduced zero-cost admission bug for previously hidden mesh roots has been fixed and covered
by a regression test. Material sharing/deferred binding are being validated in the next actual run.
An isolated 16px WebGL API check confirmed independent attribute fades on ordinary meshes and
surviving shared buffers after one view releases; it is not a Crownfall scene screenshot.

Native shares the worker, resource ownership and HLOD code with smaller budgets. Its compact asset
omits Desktop cell metadata but preserves two known top-level alder families and one grass family
(2, 6 and 8 actors). These are now explicitly recognized, excluding prototypes/generated children,
and use the same source-cell path. A Desktop Low-preset run using that real compact asset passed on
8 November (`compact-cells-low-r3`): all three source groups ready, generated tree ready mask 15,
eight source ground footprints, no shader/page errors or resource failures, 4,007,416 pooled GPU
bytes and 320,384 reported frame triangles. The Well showed source L0 and generated L1, not all
distant levels. Preparation/entry took 2m15s on SwiftShader; this is not hardware performance or
physical Quest evidence. Zero residents were drawn in the final environment-only capture.

Two defects were reproduced during that actual check and fixed: Desktop Low's site validator now
uses the loaded asset profile, keeping hash/nav/clearance validation intact; rectangular eight-view
atlases now reserve their exact full colour/normal mip bytes rather than the square `4/3` estimate.
The rectangular reservation has a generated-mip regression test. The full Desktop source's next
actual Well/Riverside capture is still in progress; no full-source visual pass is claimed.

No Phase 2–7 acceptance is implied by this work. Voxel GI, persistent baking, unified environmental
time/weather/NPC integration and the remaining water/weather work are still outstanding.

## Paged-buffer correction and terrain integration checkpoint

An actual Well/Riverside check reported terrain residency ready but visual inspection found missing
ground. The automated result was rejected. A separate real WebGL2 pixel test reproduced error 1282:
the shared uploader first bound index buffers as `COPY_WRITE_BUFFER`, classifying them as non-element
data. It now first binds each index buffer as `ELEMENT_ARRAY_BUFFER` in a private VAO, restores Three's
VAO, then uploads through COPY_WRITE. The same actual shader/API test now draws the expected pixels
with error zero. `main game/scripts/verify-world-buffer-upload.mjs` retains the regression. This also
corrects derived vegetation geometry; earlier source-cell readiness captures do not validate those
GPU-buffer levels. Source-bound measurement is now cached per attribute revision instead of scanning
the same source prototype for each authored cell.

Terrain adapters are connected in Desktop and Native, but **page publication is guarded off pending
a fresh actual-world visual check**. Original authored ground stays active. The rejected compact run
indexed nine land owners, 106 tiles and 50 protected tiles; no screenshot from it is accepted. Mesh
tiling retains source winding, vertex channels and exact locked borders; near/middle/far requests use
source-metre bounds, movement prediction and multiple observers. The worker performs packing and
Meshoptimizer derivation. GPU uploads are paged; previous resident levels stay selected until their
replacement completes. Cancelled CPU requests retain worker slots until acknowledgement to bound
teleport backlogs. Coarse pages and selected pages cannot be evicted; source geometry remains the
CPU collision/nav authority. Protected water, foundations and prop footprints retain full detail.
Native can select already resident pages in XR while expensive preparation remains outside XR.

Thirteen focused terrain/buffer-cache/worker checks passed before the uploader correction. Actual
CPU roundtrips separately checked the compact source (58,678 terrain triangles / 50 source tiles)
and full source (508,032 / 188), including exact retained border vertices and unmodified input buffers.
These numbers exclude derived exterior land and do not prove runtime performance or visuals.

`voxel-volume.ts` and `voxel-terrain.ts` are tested static-data foundations only: measured terrain
sampling, fractional source proxies, sky transport, a WebGL2 slice layout and source/version/backend
cache identity independent of sunlight. Six tests pass. **They are not renderer-wired voxel GI.**
The live relight pass, material integration, persistent baking, shared environmental clock/NPC bridge,
water/weather expansion and production/hardware validation remain outstanding.

### Fresh compact-source correction verified

The corrected Well/Riverside run passed actual image inspection and zero-WebGL-error checks;
see `docs/legacy/evidence/terrain-streaming-compact-2026-11-08/`. Page publication is now enabled.
Nine actual land owners, 106 tiles and 50 protected tiles reached ready state, with no pending work
or residency failures at capture. The existing courtyard and river ground/materials remain visible.
This supersedes the guarded-off checkpoint above for the compact Desktop Low path only. The full
Desktop asset and physical Quest remain unaccepted. The cold software run took 9m13s and drew no
residents at final capture time; it is not an FPS or population pass.

## Voxel lighting integration — initial compact-world check captured

Desktop now hashes the loaded GLB bytes and takes a read-only, source-metre snapshot before visual
instance compaction. Terrain positions/indices are copied for the worker; opaque/foliage proxies use
existing actor bounds and sampled PBR reflectance where readable. Compressed/unreadable map fallback
counts are reported. These are coarse lighting proxies, not replacement collision or authored meshes.
Static transport includes measured ground, fractional occupancy and sky visibility. A spatial index
queries only overlapping source chunks, and a source-data digest covers generated surroundings as
well as the asset/generator/backend identity. Sunlight is excluded from static cache identity.

The initial two-pass WebGL2 transport is extended by a bounded local-fire solver. One source pass
injects reflected light on the air side of occupied faces, with occupancy rays to each local emitter;
two fresh-seed Jacobi reflection passes and one final gather complete before a new target pair is
published. An opaque wall does not emit its front-face firelight through its back. Each iteration
uses the same source seed plus a .45-gain, albedo-weighted gather from the preceding iteration;
previous frames are never reinjected. Gathering terminates at the first contributing oriented
surface on each of ten eight-cell rays. This is approximate voxel transport, not a path tracer.
Separate target pairs retain the previous complete result during relighting or preparation failure.
Source-albedo/transport textures remain static; live sun, sky/cloud transmission and bounded local-light
inputs only update GPU radiance. Square-root RGBA8 encoding preserves dim higher-order light and is
decoded before interpolation. Two static textures, four published-pair targets and two scratch targets
are capped at 8 MiB per volume and 16 MiB per radiance owner, including retiring volumes. Over-budget
preparation retains previous lighting or the existing ambient fallback.
The material adapter preserves the PBR/skinning/morph/cutout chain, replaces local ambient irradiance,
attenuates diffuse IBL with sky visibility and retains HDR specular. Materials prepare in bounded
shader jobs before assignment, and cleanup unwinds partial material arrays in reverse order.

Low Desktop retains its ambient fallback; Medium uses 32×16×32 cells over
128×64×128 source metres, High 64×32×64 over 192×64×192. These are initial configuration values, not measured
hardware recommendations. Native explicitly uses the existing ambient/HDR fallback and starts no
voxel worker/GPU pass. Physical Quest and an advanced Native GI path remain unverified.

The caller contract remains `VoxelLiveLight.local`: at most sixteen source-metre positions, positive
radii up to 1024 metres and finite linear RGB radiance in [0,32]. The night-light owner can pass its
four active lights without another controller or cache key. Direct PBR point lights remain separate;
the volume injects reflected surface energy rather than adding direct local illumination a second
time. CPU tests distinguish direct-seed gathering, one and two reflection steps at an occluded corner,
and a sealed-wall negative control; adapter tests cover failed/retired transactions, snapshots,
memory caps and unchanged static uploads. The portable GPU regression now includes that corner and
an independent numerical comparison, but its multibounce extension has not yet been run on a browser
or physical device. The Native adapter retains the explicit ambient fallback. This authored transport
extension does not copy the Solstice/Casa Ocaso renderer, scene or prebaked light-probe architecture;
the existing MIT adaptation notice remains in force.

Fourteen focused source/index/hash/ownership/fallback checks pass, with both builds and sync passing.
A real GPU numerical test changed daylight to darkness and a local light (RGB sums 1000→0→212),
retained the previous target during an update, left static occupancy unchanged and reported zero GL
or shader errors. `main game/scripts/verify-voxel-radiance.mjs` retains the portable API regression.
The separate actual-village Low capture now passes initial integration checks; see
`docs/legacy/evidence/voxel-world-compact-2026-11-08/`. Camera movement produced a second static
volume while relighting completed without GL/shader errors. Both original screenshots are retained.
No residents were drawn; the sparse wider landscape and angular courtyard surface artifacts remain
visual limitations. This is not final art, performance or all-phase acceptance.

The full Desktop cold check timed out after its 20-minute vegetation wait: 935/1,035 cells were ready,
generated trees reached L2 readiness and the queue still had seven jobs. No graphics/shader/resource
failure was reported. That is not acceptance of full Desktop L3. Terrain preparation now waits for
vegetation to settle, and initial GI waits for terrain residency, following the requested order and
avoiding concurrent heavy publication during cold preparation. Keep original LODs as fallback.

Persistent IndexedDB restore/eviction, shared environmental clock and NPC/weather integration,
water/weather expansion, hardware governor and full production acceptance remain outstanding.


## Visual regression audit — compact source and empty population

Miles rejected the Low-preset screenshots as too sparse/small and uninhabited. They must not be used as representative visual acceptance for the full Desktop world.

Verified causes:

- Desktop Low selects the compact Quest-derived GLB, whose added river woodland contains 76 actors and draws a 38-actor Low prefix. Its far woodland is explicitly withheld. The full Desktop GLB remains present and unchanged; the normal Medium default selects it.
- The current middle-distance mainland relief is capped at 10 metres. It is modest local relief, not a regional mountain range. The requested extensive forests, mountain spine and northeastern glacier remain unfinished visual work; no mountain-range completion is claimed.
- Desktop character qualification previously demanded a Desktop source-site profile even when Low loaded the validated compact source. This wrongly rejected every otherwise eligible compact-source resident. Qualification now accepts the separately verified loaded source identity, while continuing to require Desktop character LOD evidence, exact clip hashes, body/prop clearance and source-site bounds. Five-argument callers retain the original strict platform default; Native behavior is preserved.
- A read-only audit using the actual source certificates and full roster finds 20 exterior bindings for Desktop and 10 for the compact source, chiefly covering the initial morning activities. Desktop has 11 eligible residents at 09:00, one at 10:00 and zero at 11:00. After the source-identity fix, the compact source has six eligible morning residents instead of zero. These are qualification counts, not newly verified on-screen actor counts. Later destinations, routes and workstations are incomplete. Unsupported sit/toss clips remain held; no safety or animation proof was waived.

Twelve motion-clearance regression tests, both app builds and the sync check pass for the identity correction. A fresh full Desktop capture is being attempted through the normal entry controls. The capture harness also retries a transient boot-continuation timeout within its existing bounded menu wait; it does not bypass the loading UI or replace the scene.

Next visual priorities are actual populated household/workplace integration across the day, restoring a representative dense-woodland view, map-consistent mountain/forest horizons, and shaped/dressed riverbanks. The rendering foundations and their tests do not satisfy those visual requirements on their own.


## Desktop source restoration and regional scenery — current revision

Desktop quality now retains the full Desktop source URL. Changing Low/Medium/High no longer swaps the settlement for the sparse compact-source derivative or remounts the world solely because of that URL change. Geometry extensions follow the loaded source profile; quality still lowers foliage selections, render scale, shadow work and capture resolution. Native retains its separate compact source. Desktop Low therefore has a larger initial source download (174,285,136 bytes); lower-memory/target-hardware performance remains unmeasured. Authored terrain page residency uses the Desktop 64MiB bound rather than the compact-source 16MiB bound so protected source detail can remain resident.

`regional-horizon.ts` adds a connected eastern ridge and a taller northeastern snowy massif as an explicit regional background owner. The map establishes directions; the roughly 0.9–6.2km eastward offsets and approximately 1.5km peak rise are provisional visual-scale settings, not surveyed canon distances. This layer does not enlarge the settlement, certify travel/collision, supply NPC destinations or replace its buildings, pond, river or local terrain. Exact bank rows keep its distant mesh below water across the continued river. It is not a ring enclosing the village.

Both adapters prepare the geometry in a worker, transfer owned arrays and publish a single bounded, precompiled mesh. The reduced grid uses about 592KB and 17,152 triangles; the Desktop grid remains below 1.5MB. Existing rock albedo/normal/ORM maps are borrowed with their original texture channels; all required UV sets are supplied. The finite cloud dome sorts behind the background ridge. Haze distances use source metres even when the Native miniature scales the scene. This background is explicitly non-solid and excluded from the miniature's local solid-clearance bounds; physical Quest appearance and performance remain unverified.

Desktop far-surface coverage follows the longer 11km viewing range, preserving ocean/land coverage when the mountain scenery extends the camera clip distance. The static voxel index handles large coarse land chunks as a bounded wide-source list rather than allocating a hash entry for every 64m square across that coverage. All near source/proxy queries retain their spatial index and bounds checks.

Verification: 21 focused tests pass, both builds and sync pass. `main game/scripts/verify-regional-horizon.mjs` supplies an actual WebGL material/attribute regression, including borrowed textures on UV channels 2/3. It reproduced and then fixed a vec4 vertex-colour shader mismatch (GL 1282 before, GL 0 and nonzero rendered pixels after). Failed background shader compilation is withheld before publication and leaves the original scene available. Shader diagnostics now retain the actual compiler logs. This numerical test does not establish full-scene or hardware acceptance.

The normal game capture harness waits for completion of the selected view's submitted frame rather than requiring an idle GPU during ongoing preparation, and uses real orbit input for an east-facing scenery view. The initial full Desktop restoration audit captured one resident and intact dense courtyard trees, then timed out on the second view; its partial success is not a complete run. The corrected full-Desktop Low courtyard captured intact trees and residents: 11 ready, three drawn, with no WebGL error at that view. The wider full-source run hit its 15-minute software-rendering deadline during orbit input; no wider-view acceptance is claimed. See `docs/legacy/evidence/world-restoration-2026-11-08/`. Low practical lights now stay off across views, matching its intended budget and avoiding camera-dependent point-light count changes. The rejected material-error capture must not be used as acceptance evidence.

Remaining: extensive surrounding woodland coverage, regional surface/art refinement, a larger inhabited settlement where authorized, measured household/workplace/route bindings across the day, character cape/pose repairs, persistent bake restoration, shared environmental clock/weather reactions and target hardware verification. No 9/10 or completed 100-resident village is claimed.


## Regional woodland and public destinations — 8 November, latest WIP

The real scene now starts a separate, worker-prepared regional forest using the
existing complete tree family. Desktop uses actual continuation triangles for
root support; Native samples its existing analytic far-land projection and keeps
that scenery non-solid and outside the measured miniature envelope. Source actors,
buildings, roads, river, inlet and western sea are retained. The source envelope
and water/crown exclusion checks protect the authored settlement. Grove extent is
provisional local scenery, not a surveyed regional-map scale or territorial border.

The actual Desktop run generated 1,024 positions (256 in each of four groves),
extending roughly 0.94 by 1.2 km in the current source frame. Low/Medium/High use
stable interleaved prefixes of 512/768/1,024. Native has a separate 512-position
maximum with prefixes 256/384/512. All four tree HLOD levels must be resident before
this addition is drawn; original trees remain while it prepares or fails. This
is a bounded visual layer, not new far-forest collision or navigation authority.

Generated tree L0 colour lists now contain only trees with nonzero L0 weight;
fully faded high-detail trees no longer submit redundant vertices. Original shadow,
reflection and picking data remain independent. Tree atlas work has higher queue
priority, with the existing oldest-job fairness rule. Full Desktop sources use a
128 MiB shared preparation budget even on Low; compact/Native retain 32 MiB.
These are additional resource budgets, not measured total VRAM usage. Desktop fog
now retains middle-distance forests (1,200/1,800/2,600m by preset); sea and mountain
coverage remain separate. Target GPU performance is not established.

Native's new distant scenery excludes whole crowns within 0.75 world metres of
either eye. The exclusion uses actual world-space bounds after miniature scale and
presentation transforms. A unit test verifies scale, two-eye coverage, stable
membership and restoration. It does not establish physical headset comfort.

The first live attempt exposed a transferred borrowed terrain index buffer.
Support collection now copies index data before worker transfer. A regression
transfers the snapshot and verifies the original render/collision arrays survive.
The corrected run reported no drawing error before the remaining preparation gate.

The 32 MiB full-source run timed out after five minutes at regional ready-mask 3;
source preparation also reported residency exhaustion. The budget was corrected.
A later normal-input orbit was stopped after stalling on software rendering. The
shorter-drag retry reached the east-facing regional preparation gate, then the
workspace restarted at ready-mask 1. None is an accepted expanded-forest screenshot.
Do not represent generated positions, compiled geometry or the older courtyard PNG
as proof that the expanded forest has finished drawing.

The [public-destination generator](../characters/PUBLIC_DESTINATIONS.md) validates
measured site/motion inputs and checks 48 times across a day. New metadata provides
90 residents/130 bindings. Eligibility is 11 at 09:00, one at 11:00, ten at 16:00;
it never stages the clock or substitutes idle for unavailable work. Existing cape,
seated-pose, route/home and activity limitations remain. No AAA/9-of-10 claim.

Validation for this checkpoint: 34 focused tests, both production builds and
`npm run check:sync` pass. The offline source/motion/overlap sweeps pass on both
profiles. Full forest appearance, the configured v3 village capture, physical
Quest and hardware performance remain outstanding.


## Mature regional canopy and accepted capture — follow-up

The first fully successful wide capture drew 368 regional L3 trees but visibly
looked sparse. Desktop now borrows the denser, already-authored
`SM_BlackAlder_Field_02` family. Its three components and real source scale are
preserved; measured canopy radius is approximately 7.90m. The placement generator
allows new crowns to overlap at 65% of their summed radii, while retaining full
exclusion against existing trees, the protected source footprint and waterways.
Native keeps its existing lower-cost prototype and separate budgets.

A cutout/MASK flag no longer misclassifies solid bark as canopy. L2 keeps the
actual simplified 3D trunk/branches plus the leaf capture. Tests verify this
independently of source material identity, shadows and disposal.

The first full-Desktop scene presentation now waits for tree HLOD readiness
through the existing bounded preparation queue. Loading controls stay responsive;
no epoch, save or schedule is staged. Grass can finish in the background. Failed
derivation retains the original source fallback. Generated tree compilation is
prioritized at 30 and tree captures at 35, preserving queue fairness.

The final normal-input capture passed on both views: courtyard two residents
drawn/11 ready; riverside 376 new regional L3 trees drawn, zero residents in that
view. All 1,035 source vegetation cells were ready without reported preparation
errors. The regional layer retains 1,024 positions and 512/768/1,024 quality
prefixes. No WebGL errors were reported. Evidence, settings and limits are in
[the actual capture record](../evidence/regional-woodland-2026-11-08/README.md).
This is SwiftShader/Low/50% render scale, not measured T1000/Quest performance or
a new subjective visual acceptance score.

Validation: 47 focused regression tests, both production builds and the sync
check pass. Existing dependency chunk-size/comment warnings remain. Expanded
settlement buildings, continuous far collision/navigation, persistent bake
restoration, unified environmental clock/weather/NPC reactions and target-hardware
acceptance remain outstanding; this checkpoint does not complete the whole spec.


## Persistent occupancy and vegetation captures — integrated checkpoint

Both vegetation adapters now persist relightable colour/normal atlases and their
coverage mips, using actual geometry/material/texture-pixel identities. Desktop's
production voxel worker persists occupancy, albedo and static sky transport.
Schema/checksum validation, a transactional metadata-only LRU, 64 MiB/128-entry
budgets, cancellation generations, bounded storage waits and nonpersistent
fallback are described in [WORLD_BAKE_CACHE.md](WORLD_BAKE_CACHE.md). Storage
failure disables further owner-session I/O until an explicit clear/reload, so a
denied store does not delay every atlas. No sun/time cursor enters static keys.

GI preparation no longer waits for all display terrain pages. It uses its own
immutable original-source snapshot and shares the existing bounded GPU queue
after critical foliage preparation. Page indexing or a retained-source terrain
fallback cannot suppress lighting indefinitely. No renderer, source geometry,
collision authority, clock or NPC save is replaced.

The actual full Desktop scene saved 26 atlases plus two static volumes, then
reloaded through ordinary UI controls: 26 atlas hits and two voxel hits, zero warm
writes/misses, 28 entries/11,232,462 logical bytes. Cold GI warmed 169 material
variants; the warm checkpoint published a restored volume while two further
material programs were still warming. Both observed checkpoints reported no
cache/WebGL error. See [the scene evidence and exact limits](../evidence/persistent-bakes-2026-11-08/README.md).
The saved NPC clock advanced naturally; its later GI photograph has no residents
in view and is not population evidence. The separate forest/courtyard capture
remains the bounded visual/population record.

A broad Native test run exposed an older near-coincident coastal cut: slab
intersections about six micrometres apart received separate vertex IDs, causing
overlapping stitched faces. Shore-cut X coordinates now use their existing
analytic coast value before welding, matching the already-canonicalized height.
This outside-source correction preserves the shoreline definition, source
vertices and water. A translated/scaled-grid topology regression and both
adapters' original river tests reproduce and verify the repair.

Final checkpoint validation: 989/989 Quest tests; focused Desktop cache/voxel/
HLOD and coastal/cache-hardening tests; both production builds; asset sync; and
the actual browser storage regression pass. No physical-headset or T1000
performance acceptance is implied. The source fingerprints and exact counts are
in the persistent-bake evidence validation record.

## Regional world and shared-clock integration — 9 November 2026

See [REGIONAL_WORLD.md](REGIONAL_WORLD.md) for the source revisions, converted
fort/temple/species assets, 56,287 additional trees, 8,192 shrubs, bounded near
HLOD, coarse regional GI sources, clock/weather/water integration and optional
WebGPU/TSL cloud compute. Crownfall's live scene remains on r185 WebGL2; Rust
simulation is not implemented. Existing village/UI/clock state is preserved.
The document distinguishes implemented Desktop features, Native fallbacks and
remaining navigation, rain-roof, NPC binding and hardware-validation gaps.

## Optional complete-source Forest01 leaf-cluster L1

Desktop can admit one additional source-bound Forest01 actor after its nearest
full-detail Forest01 and two PP3 trees have settled. The primary keeps L0.
The optional actor renders physical L1/L2/L3 only (`allowedReadyMask = 14`,
`requiredReadyMask = 14`), with no L0 preparation, compiler lease or fallback.
Its existing canonical Forest01 atlas retains the actor until every required
resource and the current terrain-walking proof is ready. Native has no new
Forest01 source, role, draw cost or GPU pool; its existing32 MiB world limit
and reduced source behavior remain.

The offline selection preserves5,304 complete original leaf clusters, retaining
31,845 of50,471 foliage triangles with unchanged positions, normals, tangents,
UV0/UV1/UV2, triangle order, winding and PBR materials. A hash-bound TypeScript
manifest replays the original face subset in the existing preparation worker;
it does not run the density search or another Meshoptimizer foliage pass.
The original GLB, normal/colour maps and full/canopy capture identities remain.
Only the new density geometry and compile keys carry its generator/source/index
identity. The derived GPU geometry is shared while leased; no new persistent
cache kind, schema or time-dependent entry is created.

The optional role reuses exactly the existing1,346+1,398 L1 wood triangles.
Both of its branch levels use that same wood, so one exact current-terrain proof
covers their triangle edges, scale, burial and contact. Full-role L2 continues
using its existing independent branch reduction. The additional proof is a
side field on the existing Forest01 cohort; it cannot remove primary IDs.
Missing/stale proof, source fingerprints, output channels, index counts or
bounds hold only the optional actor on its matching atlas. Optional failures
are role-local and cannot prevent that actor's later full-detail admission.

The mixed ledger permits at most1 full Forest01,2 PP3 and1 optional L1 actor,
charging58,411+2×9,883+34,589 =112,766 triangles. Counts and credits include
pending, live and retiring owners; PP3-only mode separately keeps its8-tree
limit. Weighted credit alone cannot admit full+5 PP3. Primary preparation and
reservations take priority, and role changes wait for producer completion and
a fresh GPU retirement fence before credit or canonical actor ownership moves.

All four HLOD weights can remain nonzero after a fast turn. Counting every
allowed level, both global cards for all128 cohort actors and conservative
source-count wood fallbacks gives205,231 submitted triangles below the explicit
225,532 ceiling. No two-active-level assumption or fade change is used.
The complete-source pool remains16 MiB within the existing96 MiB Desktop total.
The new shared leaf geometry is3,516,476 bytes; admission reserves its full
5,523,604-byte source input estimate and counts live/pending/retiring resources.
Original asset/texture residency remains separately owned by the model loader.

The numerical selection retains at least99.04% horizontal and98.37% overhead
base-alpha union in the bounded CPU test, exact crown bounds and92.30% original
leaf area. These are source-fidelity checks, not shaded visual, hardware or AAA
acceptance. Recorded Riverside projections predict actor869 as the extra 3D
candidate while actor406 keeps L0; actual role IDs, final draw cost and appearance
must be verified in Crownfall after integration. Other nearby actors still use
source-matched atlases, so this is one bounded silhouette improvement.

Source verification on the isolated branch uses the unchanged3b028345… model
and preserved5fcdab79… placement buffer: all101 primary Forest01 IDs remain,
and all101 also pass the extra reduced-wood proof, with0 rejected or uncertain.
That proof contains79 normalized source triangles (digest0835bf8c…) and actor869
qualifies. The actual packed output is34,589 triangles and3,725,980 bytes including
reused wood; all six retained channel fingerprints match and the leaf path calls
Meshoptimizer0 times. No new world, texture decode, GPU run or visual acceptance
is established by this CPU replay.

Isolated verification: both strict application typechecks (`--noEmit
--incremental false`) and42/42 targeted CPU tests pass with0 skips. Tests cover
real worker descriptor transport, exact source/index intake, real-pool cache
isolation, fixed-mask pending fallback, cancellation, role-local failure,
canonical actor promotion, unresolved retirement fences and all drawable LOD
masks after rapid turns/teleports. Combined production builds, sync and a new
actual-scene image remain root integration checks; this branch does not claim
they passed or that the prior4.975 art score improved.

The independent code review tightened two gates before integration. The extra
owner now reserves32 KiB inside the same16 MiB pool before creating its private
instance/fade/card buffers. This conservative charge also covers their CPU
copies/templates and bounded bookkeeping. It remains charged through the
CellHLOD's explicit `whenRetired` cleanup, hidden-wrapper disposal and final
owner release. An unresolved final cleanup fence cannot free byte or actor
credit. Pool refusal before allocation stays retryable on the matching atlas;
it does not quarantine a valid source.

Walking-proof intake now requires exactly79 canonical normalized derived-wood
triangles, byte-for-byte (SHA2560835bf8c3eba8f7bf70fbe8c2ef86befa64d04ad6b470c850bfe02bc6cd2f08d),
the source-bound producer/profile and the canonical normalization. Empty,
truncated, mutated, stale or wrong-frame payloads omit only optional proof;
primary cohort IDs remain unchanged. The consumer also requires the proof
identity, normalization and canonical source-part frames. Original GI/capture
identities stay unchanged, and cached/transported layouts without the new proof
retain their atlas fallback. Actual integration evidence must still verify
101 eligible density candidates and one additional density actor.

After these corrections, both strict application typechecks and46/46 focused
CPU tests pass with0 skips. The source replay still retains all101 original
Forest01 IDs and the unchanged placement hash; all101 pass the exact optional
proof. The real-pool regression holds private bytes through the final cleanup
fence, then admits a later valid request after pressure releases. No updated
visual score, combined build or hardware result is claimed here.

## Ordered local retirement for complete-source trees

Each near tree now obtains its geometry, material, compile, atlas and private-byte
leases directly from the shared raw pool through one ordered owner facade.
Retirement synchronously detaches the draw and aborts the cell, waits for the
complete CellHLOD producer and every dynamically tracked lease readiness,
seals production, and requests a fresh GPU fence. Only then do the cell's
`whenRetired` views/cards/instances and hidden wrappers finish cleanup, followed
by raw lease release and finally triangle/byte credit. A ready derivative that
was explicitly rejected before compile/draw still releases immediately through
its idempotent unsubmitted path.

This local fence does not wait for unrelated queued terrain, weather or other
preparation. Related shared resources retain their other paid references.
Canonical family full/top captures, the complete pool and borrowed source/view
teardown retain the existing global queue/GPU barrier. Native retains its own
renderer and existing resource/role limits. No geometry, capture identity,
placement, collision, navigation, save, clock or visual score changes here.

Private cell geometry also has external readers: weather/wind and voxel-lighting
material warm-ups clone its draw views into queued compile previews. These are
related production, even though the jobs use the world adapter's signal. A
type-free weak registry binds each private L0/L1/L2 view and card before it is
published. Both adapters acquire a reader through that binding before cloning
or enqueueing; the complete job, callbacks and preview cleanup join the local
owner's readiness drain. Stopping an owner closes external admission immediately,
and the binding remains after cleanup so a retained stale view cannot re-enter
the ordinary global path. Original/shared source geometry is never rebound.

The actual-adapter CPU regression reproduces the previously premature release:
two queued weather previews used to run after the private position, normal and
index bindings had been cleared. The corrected boundary holds triangle credit
and all bindings until those previews settle. Equivalent voxel, cancellation,
shader-failure, context-loss and late-request cases pass, while unrelated queued
or running work still does not delay local retirement. The52 focused tests pass
without skips; these are lifetime tests, not a GPU, frame-rate or visual claim.

## One-shot optional admission after an idle primary settlement

The demand-driven Reduced Motion regression reproduced a final-frame ordering
gap: the optional wanted set was selected before primary coverage became fully
ready. After four requested fixture frames both primary families were settled,
but no optional actor, preparation or next frame remained. The update now
returns one future transition only on that newly settled edge, with a visible,
eligible, unadmitted candidate and the existing primary/resource gates open.
The next frame uses the ordinary role and byte admission checks.

The automatic fixture now finishes in six frames including optional preparation,
with one settlement follow-up and one admitted actor. A private-byte refusal
finishes after five frames with one attempt and its atlas intact; a busy pool or
missing visible extra finishes after four with no attempt. No timer or pressure
poll is introduced, and a later real resource-change frame can retry a valid
fallback. Both adapters share the ordering correction; Native's existing lack
of the Desktop-only optional cohort remains unchanged. These are CPU lifecycle
measurements, not a new scene image or visual/performance score.

### Bounded persistent-cache phase evidence

The IndexedDB store now exposes in-memory I/O phase diagnostics through the
existing cache statistics (`io`, plus immutable `lastFailureTiming`). A lookup
still uses the same metadata/payload readwrite transaction and LRU touch; its
validated cache hit still runs the separate readonly metadata usage scan.
Neither the schema/key identities, data, request count, budgets, retries nor
the existing3-second open/transaction watchdogs change.

Each store retains at most8 detailed active operations and8 recent snapshots.
Additional concurrent operations increment aggregate/drop counters without
allocating another detailed row. Request observers share at most11 callback
pairs per transaction, including large LRU evictions. An absent store allocates
no diagnostic ledger or timer. All timings are bounded, relative monotonic
durations. No cache/source keys, hashes, metadata, payloads, error text or wall
timestamps enter the new diagnostic fields. An ephemeral opaque token binds a
failure to its own exact operation even when another read finishes concurrently;
it never enters an IndexedDB record. Late valid results cannot clear the existing
failed-health latch or replace the pinned failure timing.

`openMilliseconds`, `transactionMilliseconds` and `dispatchMilliseconds`
separate connection waiting from initial request setup. Request counters and
`firstRequestMilliseconds`/`lastRequestMilliseconds` show observed metadata,
payload and LRU acknowledgements. The watchdog records its observed phase,
actual elapsed time, scheduling lateness and whether abort was accepted, threw
InvalidStateError (wait for the real terminal event), or failed unexpectedly.
This separates an unobserved read from a pending LRU write or acknowledged
requests awaiting a terminal event. The absence of a request callback does not
distinguish database locking, I/O or a delayed JavaScript task; timer lateness measures delay
without claiming its cause. A complete native transaction with delayed event
delivery still returns its valid cached value.

Same-realm owner, open-connection and unsettled-transaction-wrapper counters
help correlate concurrent cache owners. They do not reveal native lock owners
or activity in another tab/worker realm. Close, open failure, request-setup
failure and abort failure retire each wrapper counter once. The40 pure CPU
tests cover those paths, bounded privacy, missing storage, unchanged write
records/request counts, late terminal delivery and the preserved failure latch.
Actual scene timeout attribution and full application checks remain separate;
these diagnostics intentionally do not increase the timeout or prescribe a
storage policy change without runtime evidence.

Diagnostic reads reuse revision-cached immutable snapshots. Settled contexts,
recent arrays and unchanged same-realm counters keep stable references; counter
changes from another owner still invalidate the relevant realm snapshot. Active
rows/arrays refresh immediately after an observed event and sample elapsed time
at most once per second between events (`activeSampleMilliseconds:1000`), using
reads rather than a new timer. Terminal durations remain exact at their event.
Unchanged watchdog metadata is shared across time-only samples. Snapshot caches
belong to each owner and an empty/settled owner needs no diagnostic clock reads.
Four additional repeated-read, event-invalidation, clock-refresh and owner-isolation
regressions bring the pure suite to44 passing tests without changing storage.
