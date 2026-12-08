# Ealdholt regional woodland, landmarks and weather

This integration extends the real Elderbloom scene; the current resident and
environment integration branch is `codex/ealdholt-resident-lives`.
It preserves the supplied village, UI, roads, pond, source GLB/HDR reflections,
resident identities and saved clock. The reference worlds are not substituted
for Crownfall's landscape.

## Sources and geography

- BakedVoxelLighting: `22f3dc468c951707ef46e07113758336e98257d5`, MIT.
  The offline converter adapts its actual growth/wood-union code and cutout
  textures: four tree species at three ages, plus hazel, bramble and elder.
  Cloud density/lighting are adapted from its WGSL and cloud kernels.
- Solstice: `32e0279901379592fff06a785fcc0d45a7cbe17d`, MIT code.
  The temple follows its stepped peristyle/cella recipe. The fort follows its
  cove kit arrangement using Poly Haven CC0 scans. Its Rust renderer, demo
  terrain, ship and water are not imported.
- Notices, source hashes, derived file hashes and texture provenance live in
  `main game/public/assets/legacy/environment/aethelgard/regional-v1/`.

The village remains inland north of its west-opening inlet. Sea stays west;
the river continues inland east; the mountain spine lies east and snowy
massif northeast. New working landmarks are a fort on dry western coastal
land and ruins farther inland. Their precise locations/scale are visual
proposals, not additions to approved Aethelgard canon or surveyed map data.

## Rendering and data ownership

`regional-world-layout.ts` generates 56,287 additional tree positions and
8,192 undergrowth positions and 4,096 boulder positions in a worker. It protects the whole village
footprint and checks actual terrain triangles, slope, coast/channel clearance,
trunk spacing and landmark clearings. Native background plants use its
analytic ground projection and the same horizon mesh profile. Placement does
not reroll when visual cells unload or the observer turns.

Trees/shrubs retain source-metre transforms. Spatial cells use a bounded
resident detail set (three/eight/12 Desktop cells for Low/Medium/High and three Native), shared geometry/atlas leases,
four-level HLOD and complementary alpha fades. Far trees use eight-view
colour/normal captures; nearer canopy captures use 16 views. Pending near
cells retain the far representation. Native stops heavy preparation during
an immersive session. This is not evidence of physical Quest performance.

Regional far trees also prepare overhead foliage captures from the same GLB
prototypes. Raised views blend these horizontal crowns against upright cards
with complementary dither ranges. The upright draw remains valid until its
matching crown is compiled. Crown preparation errors retain that fallback;
diagnostics expose readiness, errors and submitted crowns separately. Native
includes this preparation in its entry gate. This adds no collision geometry.

Near tree/shrub thresholds scale with prototype height. Far undergrowth is
culled sooner than forest canopy. Original village vegetation remains under
its existing owners. Added background scenery does not become collision,
resident destinations or navigation authority. Geometry profile/source
qualification can differ across platforms; this is not a server-authoritative
forest layout or a promise of cross-profile terrain samples being identical.

The v3 distribution reserves more candidates for the near-village woodland.
The actual-source CPU audit at the Low horizon profile increased additional
trees within 500 m from 2,166 to 6,542 while preserving the regional total of
56,287. These are generated instances of 12 converted tree prototypes, not
56,287 separate source files. Rendering diagnostics distinguish inventory,
frustum candidates and actual main-camera far-instance draw submissions;
submitted instances are not a count of unoccluded tree pixels.

Three Poly Haven Namaqualand scans (`namaqualand_boulder_02`, `_04`, `_06`)
provide the rock clusters. Their provider checksums, derived SHA-256 digests,
PBR maps and CC0 source information are in `namaqualand-rocks-v1/`. Near/far
index LODs share their positions, UVs and normal maps. Trees, shrubs and rocks
remain scenery, independent of resident navigation and authored collision.

Rock detail now combines those same near/far files with actual projected size.
The existing Desktop Low/Medium/High near caps remain 100/160/240 source metres
(Native 60 m); visible ranges remain 650/1,000/1,500 m (Native 280 m). Inside the
near cap, small screen silhouettes select the resident far mesh. Initial pixel
entry thresholds are 20/14/10 on Desktop and 24/18/14 on Native; exit thresholds
are 80% of entry to avoid oscillation. These are conservative quality defaults,
not measured geometric-error bounds or hardware-performance guarantees.

The selector reads both actual drawing-buffer dimensions and projection scales,
including zoom/FOV, off-axis extent and source-root display scale/shear. Native
uses the existing authoritative eye-camera union and each eye's real viewport;
any visible eye can retain detail. Orthographic views are depth-independent.
Unknown projection/viewport data retains the original distance decision, and
near-plane intersections stay detailed. Rocks are never hidden for being small.
The same six instance buffers and borrowed PBR/geometry resources remain resident;
a bounded bitset adds at most 512 CPU bytes for 4,096 actor hysteresis states.
`lodPolicy`, `screenSizeDemotions`, `projectionFallbacks`, `projectionViews`,
`lodStateBytes` and `instanceBufferBytes` expose the actual selection contract.
All actor positions, root-contact transforms, yaw, scale, authored terrain,
water, collision, navigation, saves and source/cache identities stay unchanged.

Actual source-file costs are **1,800 triangles per Desktop near rock**, Native
near **954/700/700**, and far **948/494/440** for boulders 02/04/06. The exporter
requested 280 far triangles, but preserved UV borders prevented reaching that
target; the runtime and audit use the actual files. The historical accepted
`60fa6da` Riverside frame submitted 276 near and 525 far rocks in six calls,
totalling 825,804 triangles. Changing every former near rock to far would give
an arithmetic lower bound of 508,374 triangles, but this selector deliberately
retains large/close rocks. That bound is not a replay, predicted saving or FPS
result. A new matching main-pass capture must establish the actual reduction.

Focused CPU checks cover source-scale/shear bounds, FOV/zoom/resolution, quality,
hysteresis, real eye viewports/union, orthographic and invalid/near-plane cases,
late cancellation, bounded metadata, unchanged arrays/contacts, and both runtime
adapters. A renderer-free actual-GLB check selects 948-triangle far versus
1,800-triangle near boulder 02 while preserving its exact placement matrix. It
does not establish visual silhouette acceptance or physical Quest performance.
The 21 focused CPU checks and both nonincremental app typechecks pass; the frozen
pre-change implementation fails the small-rock near/far regression as expected.
Production builds/sync and a matching actual Riverside review remain pending.

Added terrain blends BakedVoxelLighting's woodland-litter albedo beneath a
stable canopy footprint. The shader retains its PBR lighting and normal maps;
this is an albedo blend rather than another ambient-light contribution.
The blend runs after the existing riverbank shader reconstructs its colour.
The shader regression composes both patches and checks the resulting pixels;
the older readiness counter alone did not verify a visible material change.
Original settlement terrain/materials are excluded. Native applies this to
its added solid terrain; its analytic distant-ground projection retains the
existing fallback. Rebuild scans with
`node scripts/environment/build-regional-rocks.mjs`.

Regional far impostors use the CPU source-eye transform and a uniform-scale
TRS vertex path. The general authored-mesh shader is preserved. A GPU API
comparison produced identical pixels in the tested pose. This reduces matrix
work but does not establish target-device frame rate. The loading gate also
holds raw source geometry until assembly and initial detail preparation finish,
preventing asynchronous asset callbacks from submitting an unprepared village.

Distant ridges use triplanar rock albedo to avoid stretching the horizontal
projection over steep faces. Their original normal/roughness paths remain.
Bounded snow reflectance and a shared weather-dependent haze distance keep
ridge and forest silhouettes consistent without changing the terrain shape.
This is not volumetric mountain fog or a triplanar normal-map implementation.

Landmarks load reduced index LODs first. Desktop loads full geometry below
220 m and returns to the far copy above 300 m, retaining the previous model
until its replacement exists. Native uses the far copies. Materials and
textures remain ordinary glTF PBR; far reductions retain source vertex/UV
buffers. Imported templates are owned by their loader, not a placed clone.

The GI source combines the unchanged authored snapshot with the new horizon
and permanent coarse canopy/landmark proxies. It never samples a compacted
billboard draw buffer. New canopy proxies approximate transport rather than
voxelizing every branch. Live sun/weather changes do not rebuild occupancy.

## WebGPU, WebGL2 and WASM

The live scene still uses Three.js r185 WebGLRenderer; IWSDK retains its
supported renderer. There is no blind Three upgrade or replacement engine.

Desktop cloud-density preparation now attempts an isolated **WebGPU/TSL
compute worker**. It reads back one small static density buffer, caches it,
and disposes its temporary renderer/device. WebGL2 rendering consumes the
same density format. Unsupported/failed compute uses a CPU worker. Native
uses the CPU worker and imports Three only through `@iwsdk/core`.

This is a real optional compute integration, not a full WebGPU scene-renderer
migration. Existing GLSL GI/HLOD/water patches still need TSL equivalents
before that migration. WebGL2 cannot run arbitrary WebGPU compute shaders;
Three's transform-feedback subset does not remove that compatibility work.

Meshoptimizer's WASM is used for geometry preparation. No Rust generation,
simulation or pathfinding module has been added. Simulation remains separate
from presentation and can later consume worker/WASM kernels without moving
resident state into GPU memory.

## Time, weather and water

`world-environment-state.ts` projects the existing saved population clock.
The preserved default is 4,000 real milliseconds per world minute: a
96-minute day, starting at 09:00 for a new confirmed entry. It is not a second
render-frame clock and does not rewrite existing saves or their pace.

The projection controls a continuous sun, moon, sky, broad HDRI intensity,
voxel relighting, cloud lighting/shadows, wind and wetness. Deterministic
weather spans four world hours with eased transitions. Cloud density stays
static and is relit/advected through uniforms. The sky ray-marches that volume
(12/20/32 steps on Desktop Low/Medium/High; four on Native). This is a sky
volume approximation, not full depth-aware fog inside buildings/mountains.

Rain uses fixed GPU-animated streak geometry: 512 Desktop or 96 Native drops.
Medium/High progressively compile material-weather variants through the bounded GPU queue, retaining original materials until replacements are ready. Rain affects their PBR roughness and water normals. Low keeps a lighter global lighting/HDRI path; it does not cold-compile the material-weather shaders. **Roof occlusion is not
implemented.** `crownfall:world-weather` exposes audio/gameplay hooks; recorded
rain audio and measured shelter-routing are not implemented by this change.

NPC schedules already read the same saved clock and remain independent of
rendered tiles. This change does not invent home/work/shelter coordinates or
claim that weather now sends every villager indoors. Qualified indoor and
workplace bindings, visible task animations and remaining population art
issues still need work.

Existing rivers use their authored bank-centre tangent for two downstream
surface bands, slower banks and restrained foam. The western direction is
source -X. Ponds do not receive river advection. Imported reflection maps are
preserved, with changing sky/cloud reflection approximations. Shore colour
remains an approximation; there is no new depth/fluid/swimming simulation.

Native shares time, sun/sky, clouds and rain, with its existing ambient
lighting fallback. It does not have Desktop voxel GI/material-weather parity;
existing menu fill/IBL remain in use. Physical Quest validation is outstanding.

Desktop Low now also keeps the sun/HDRI ambient path instead of compiling
voxel variants for the source scene. Medium and High retain approximate voxel
GI. Switching to Low restores original materials, cancels obsolete volume
preparation and releases the live volume; returning to Medium/High can reuse
prepared material programs. This is a real graphics-preset choice, not a
capture-only shader override. `lowAmbientFallback` exposes it in diagnostics.

## Persistent bakes and rebuilding

Existing IndexedDB storage retains its 64 MiB/128-record LRU budget and
nonpersistent failure path. Source/capture versions, asset content, settings
and compatible backend identity drive keys; sunlight does not. Cloud density
is now a consumer too. Metadata eviction uses bulk reads instead of one
cursor event per row, avoiding false transaction timeouts under rendering
load. Persistent CPU records and live GPU residency have separate lifetimes.

From the repository root, after checking out the pinned reference sources:

```sh
node scripts/environment/build-regional-vegetation.mjs /path/to/BakedVoxelLighting
blender --background --factory-startup --python scripts/environment/build-solstice-landmarks.py -- /path/to/solstice 'main game/public/assets/legacy/environment/aethelgard/regional-v1'
node scripts/environment/build-landmark-lods.mjs
npm run build --prefix 'main game'
npm run build --prefix main-game-vr
npm run check:sync
```

The fort's inputs must first be fetched using Solstice's `fetch-scans.py`
against `scenes/cove.txt` (the verified 1k source set). The vegetation converter
pins its source revision and emits the shared prototype metadata for its
canonical output. Native asset copies are generated, never edited by hand.

Validation evidence is recorded separately. No 9/10 art score, Quadro T1000
frame rate, physical Quest result or complete world-rendering-spec acceptance
is established by passing builds or shader API checks.

## Village-edge placement — 9 November

The current v5 policy protects the measured authored settlement instead of the
whole Landscape tile. The real Desktop source's architecture and fixtures
occupy about 104 × 97 m, including 2 m of padding; its Landscape covers about
152 × 152 m. A source-space collector reads every original architecture
instance, even when its visual count is zero, and copies original Landscape
triangles for worker sampling. Added tree roots can use the unused Landscape
margins without changing source geometry, materials, buildings, paths or pond.
The complete added canopy stays at least 3 m outside the measured rectangle.

Placement follows BakedVoxelLighting's `src/world-data.js`/`habitat.js` patterns
(coherent stands, local gaps, species groups and age-dependent competition)
and Solstice's `apps/bake/src/forest.rs` (deterministic dart throwing and bushes
at the wood's edge). An independent edge sampler avoids the old centre-based
180 m minimum. These techniques use Crownfall's existing coast/river and
landmark exclusions. Tree rotations/scales vary; shrubs favour the fringe.
Cell budgets stay at 768 total actors, reserving capacity for undergrowth.

The v5 actual-source Low-profile CPU audit places 103 added trees and 99 shrubs
within 20 m of the **measured settlement boundary**, and 410 trees within 40 m.
The regional inventory remains 56,287 trees and 8,192 shrubs. The earlier v4
`layout-audit.json` counted 359 trees within 20 m of the much larger **terrain
boundary**: those counts use different boundaries and are not comparable as
an increase/decrease. The initial v4 screenshot still showed a wide clearing.
Current diagnostics expose `villageFootprint`, `placementVersion` and
`treesWithin20mOfVillage` in both adapters.

A second runtime defect hid nearby groups until all four derived levels were
ready. Bounded near cells now draw their already-resident source geometry
while simplification/atlases prepare; the existing HLOD handoff selects only
available levels and retains source geometry after a preparation failure.
Far cards remain until the near cell is drawable. `sourceFallbackCells`
distinguishes these admitted cells from fully prepared HLOD. This avoids a
blocking startup gate; it does not solve all overhead impostor preparation or
establish a hardware performance result. Collision/navigation stay independent.


## Moving clouds and clearing-edge ground detail

The v6 woodland-floor checkpoint keeps the tree population and measured
settlement exclusion, but concentrates shrubs and scanned rocks near that
edge. Its actual-source audit records 684 grass clumps, 220 shrubs and 178
rocks within 20 m; within 40 m it records 2,878 grass clumps, 1,067 shrubs and
923 rocks. Regional grass placement contains 8,192 deterministic source clumps.
These are placement counts; draw counters are recorded separately.

`regional-groundcover.ts` borrows up to three complete original Grass_Clumps
families using the immutable geometry and PBR-material readers. It does not
borrow a currently faded HLOD view or assume a culled source count means no
source exists. Spatial cells cull the grass, nearest cells get priority and
three instance batches keep draw calls bounded. Triangle ceilings are 120k,
250k and 400k for Desktop Low/Medium/High and 24k for Native. Unused instances
are not drawn; source assets and collision/navigation remain untouched.
The authored grass footprint now blends into its ground appearance sooner
from above, retaining the former distance thresholds at shallow view angles.
This avoids relying on thin side-view grass images in the overhead camera.

Cloud motion uses a periodic, saved-clock phase updated every rendered frame,
independently of the coarser sun/weather sample. Sky density, cloud shadows
and water reflections share `cfCloudOffset`. Weather contributes a bounded
smooth wind offset, avoiding large jumps from multiplying changing wind by
an accumulated clock. Pausing the clock freezes the phase; reduced motion
keeps it still. Density/cache identities do not change as clouds move.
`cloudMotionSeconds` and `cloudOffset` expose the live phase for verification.

Fifteen focused tests, both builds/typechecks and sync pass. The WebGL2 shader
API probe changes 252/256 pixels with advection and remains pixel-identical
when paused, without regenerating its density texture. That probe is separate
from actual-world evidence and is not a target-device performance claim.
Current captures and their exact limits are in
`docs/legacy/evidence/cloud-ground-2026-11-09/`.


Bounded regional tree-detail residency now prioritizes actual tree roots near
the viewed ground rather than the empty centre of a large cell. From above,
these near cells retain their simplified 3D crowns even after every HLOD level
is ready; upright azimuth-only captures cannot replace a crown seen from above.
Ground-level views retain their four-level distances, and distant overhead
crowns still prepare progressively. This remains within existing cell limits,
not a gate that waits for all atlases. Tests cover both prioritization and the
fully prepared overhead handoff, in addition to preparation-time fallback.


## Canopy framing and preparation progress

The following checkpoint widens the Desktop overview from 45° to 58°, retaining
its source-space position and target. A representative mature northern crown
has four of eight bounding corners clipped by the old lens and all eight
inside the new one. Native keeps its stationary focus on the same target.

The Desktop world-frame fence previously returned before servicing queued
vegetation preparation. It now permits one bounded preparation step while
waiting, without submitting another world frame. Atlas work restores renderer
state before asynchronous readback; the existing upload/job limits still
apply. `worldGpuFrame.preparationPolls` counts waiting-service callbacks,
not completed jobs or a measured frame-rate improvement. Native already
services its preparation queue on its normal update path.

The fast capture path now activates and checks village controls in the main
page realm through CDP, preserving visible/enabled guards. Menu boot remains
on the normal Playwright path. Camera changes still use actual game controls.
Thirteen focused checks, both builds/typechecks and sync pass. Hardware
performance and the actual visual/camera result must be read from the new
capture report, not inferred from those checks.


Desktop Low now loads the existing `vegetation-quest.glb` branch profile rather
than always loading `vegetation-desktop.glb`. Medium/High retain the detailed
profile. The two production assets have byte-identical foliage attributes and
indices, materials, images and node frames. Across the 15 prototypes, branch
triangles fall from 286,366 to 78,074 (about 73%); foliage stays at 13,338.
These are prototype totals, not a measured whole-scene speedup. No source
asset bytes or placements changed.

Baking now uses the actual selected profile's GLB hash, including Native's
existing lower-detail asset, preventing cross-profile cache restoration.
`prototypeProfile` and `prototypeSourceSha256` expose the selection. The branch
profile is selected at world load: changing presets still updates residency,
lighting and effects, but changing branch source requires reloading the world.


Village UI now shows a compact time/weather readout from the same persisted
population clock as sunlight and schedules. Desktop uses an accessible timer;
Native reuses the existing HouseContext line. Updates publish only when the
visible minute, day or weather changes, never for each cloud-animation frame.
No clock/save is created by opening a preview. Choosing a viewpoint dismisses
the selection group on both platforms. Desktop camera tools now wait for the
source scene, matching Native; Play/Home remain available during load failure.

Desktop static sun-shadow invalidation uses a 0.05-degree angular tolerance
(0.025 on High), retaining the cached projection with the cached map. Direct
illumination, sky, water and GI still receive the continuously sampled sun.
Camera/quality invalidation and the existing animated-preview shadow path
remain independent. Native retains its existing ambient/shadow fallback.
This reduces redundant static-map requests; no target-device FPS claim is made.
The focused regression set passes 14 tests, both production builds/typechecks
and sync pass. Actual Desktop fault-injection input also verifies disabled
unavailable camera tools, return to Play, no automatic match and no new
population save. Full village visual/immersive acceptance remains outstanding.

## Root contact and shared wind — 11 November

Generated regional trees and shrubs now use measured **wood** contact points
from the unchanged Desktop and Quest GLBs. The metadata builder records source
SHA-256 digests and the convex footprint of the bottom 3 cm of wood, excluding
leaves. Placement transforms those points by the candidate's scale and yaw,
samples their support, and buries the supported root ring by 8 cm. Missing or
excessively uneven support rejects that generated candidate. One placement is
shared by all visual LODs. Source geometry, authored village transforms,
collision and navigation remain unchanged. The placement version is
`ealdholt-solstice-woodland-v7-root-contact`; this also invalidates affected
regional occupancy through its existing generator identity.

This fixes two verified source problems: centre-only height placement could
expose downhill roots, and bramble wood started approximately 17.5 cm above
the prototype origin. It does not certify every original authored tree's
contact. The original birch texture is intentionally pale; no blanket bark
recolouring or replacement textures were applied. Rebuild the measured data
with `node scripts/environment/build-regional-root-contact.mjs` (also invoked
by the vegetation converter), and check it with
`node --test scripts/regional-root-contact.test.mjs`.

Foliage and grass now share source-space wind phase with their captured LODs.
Plant owners supply root/tip metadata; the root weight is zero. Shader normal
correction covers both detailed foliage and captured normals. Wind-only
variants run on Desktop Low and Native, while Desktop Medium/High retain the
existing surface-weather variants. Bark, soil, terrain, water and rocks do
not receive plant deformation. Regional grass explicitly binds its measured
base and height. Animation never edits geometry or collision buffers.

Material preparation is bounded to 384 colour and 128 shadow-owned materials.
Shadows are admitted only after a plant's colour variant is ready, when actual
shadow rendering is enabled and that node casts a shadow. Dormant borrowed
depth materials cannot consume the colour budget. Quality changes keep a
valid variant until replacement preparation completes and reuse cached Low
variants when returning. Disposal restores borrowed materials. Diagnostics
include `windProgramsReady`, `windShadowProgramsReady`, `ownedColourMaterials`,
`ownedShadowMaterials` and the current `colourBudgetHeld` flag. Prepared
program counts are not a count of visible animated plants.

Pond, river and western-sea ripple normals now follow the same authoritative
wind bearing and strength. River current still follows its authored path;
ponds remain calm rather than acquiring downstream river motion. Bounded
active deltas and eased bearing changes preserve continuity through pauses,
reduced motion and clock discontinuities. Existing HDR/PBR maps and meshes
remain intact; this is surface animation, not fluid physics.

The final regression set passes **211/211**, including measured GLB root
metadata, sloping support, source-frame transforms, wind shader composition,
260-node material-budget starvation, quality changes, rigid grass-labelled
ground, water, HLOD and capture-gate checks. All three typechecks, both
production builds and sync pass. Read-only engineering review found no
blocking regression. Actual-scene image results are recorded separately;
these checks do not establish AAA art quality or physical Quest/T1000 speed.

The next actual Riverside run saved a genuine canvas image but reached night;
it was too dark for root/contact art acceptance. Its strict wind gate also
failed: only four wind variants were ready, with two pending (six owned
colour materials, no shadow allocation, no shader errors or budget hold).
This was preparation latency rather than the earlier shadow-budget defect.

An audit of the actual 1,035 source plant cells found 877 numerically distinct
wind bindings for 12 identities at the existing HLOD 1e-7 tolerance. Cache
identity now uses that tolerance; measured root/tip uniforms remain unrounded.
Active current-LOD plants prepare before dormant draws. Material-only
`prepare()` can refill the bounded queue while the preceding world frame
waits on its GPU fence; it does not read the clock, relight or render a scene.
Current `activeWindMaterialSlots` and `activeWindReadyMaterialSlots` count
eligible and actually assigned wind colours, excluding skinned/static/
hidden/zero-count draws. Pending hidden LOD work remains separately visible.
Forty-six focused regressions and both adapter typechecks pass. The expanded
environment/capture regression set passes 216 cases; the integrated upstream
also passes 1,022 shared Legacy, 256 Play and 248 Web cases. Decoder ownership
adds three focused tests. Both current production builds pass. Daylight art,
motion and actual decoder GPU evidence remain separate acceptance steps.

Regional imports now use a lazy Desktop Draco/KTX2 decoder pool with bounded
workers and deferred retirement for pending imports. Successful template
ownership remains unchanged; late cancelled imports release their own data.
Production Basis/Draco resources match the installed Three.js sources and
resolve under root and nested application bases. Native retains its existing
AssetManager decoder path. No source-bound Elderbloom GLB is recompressed.
See [Megascans selection](MEGASCANS_SELECTION_2026-11-11.md) for the actual
Fab acquisition status; decoder support is not evidence of an imported pack.

The subsequent actual Riverside check proved the compressed-asset GPU path,
but correctly failed wind acceptance: 70 of 91 active material slots were
assigned wind variants, despite 100 prepared variants and no budget/shader
error. Preparation was still progressing after the image. This is not a
visual or wind acceptance pass.

The first-world-frame loading gate now waits for bounded material preparation
after the existing HLOD owners publish their settled material graph. Its final
scan can bypass the background scan interval without inventing clock time.
Low's actual practical-light mask is applied before compilation. Queue wakeups
and early render returns share one pending animation-frame callback rather
than scheduling duplicate loops. Existing source-material fallbacks, colour/
shadow limits, cancellation and disposal remain intact.

Fifty focused adapter/HLOD tests and both typechecks pass, including a material
published at unchanged time, no clock reads or world renders during preparation,
and cloud retry/cancellation under virtual time. Cloud scheduling tests use
equivalent SHA-256 bytes to remove an unrelated real WebCrypto completion race;
runtime hashing and retry delays are unchanged. Both current production builds,
sync and 13 capture/decoder-tool checks pass. Read-only engineering review found
no additional blocker. Actual daylight/wind/art acceptance is recorded
separately and is not inferred from these automated checks.

The recovered actual Riverside run at `ac69a30` passes the strict wind and
completed-frame checks: **91/91 active material slots**, 98 prepared variants,
zero pending material programs, no budget hold, and no page/shader/WebGL errors.
The unchanged camera has two real completed-frame images with advancing clock
animation. All 15 source canopies are ready; cloud density restores from the
persistent cache. Exact source hashes, frame metadata and unchanged raw PNGs
are in [wind/root evidence](../evidence/wind-roots-2026-11-11/README.md).

This is a Low/software 480×300 canvas check, not physical-device performance or
AAA art acceptance. The reviewed daylight image still has overly bare banks
and flattened cloud layers. Terrain streaming remained at its indexing stage
with the original visible geometry retained, so full terrain traversal is not
certified by this wind check. A separate source audit found the prepared
woodland ground set was not connected to the generated valley; the old RGB
palette classification kept dry soil-coloured areas bare. The evidence is the
pre-correction baseline, not an image of the subsequent ground integration.

## Generated woodland ground

The actual Desktop and Native village callers now load the existing committed
CC0 meadow/bank pair through `loadEaldholtValleyGroundSet`. A measured pair
selects `grounded-bank-earth-grass-rock-v4`: 64 exposure sections come from the
generated channel's actual source-metre samples. Dry gentle ground becomes
meadow; the waterline, steep banks and elevated rock retain distinct material
weights. The original vertex palette still provides reflectance variation.
The current regional forest-floor owner supplies canopy litter; no second
canopy/shading owner is added.

All authored/generated positions, normals, indices, water geometry, shoreline,
navigation and shared wind/river motion stay unchanged. Existing near grass
and its triangle limits continue independently; the material supplies the
ground surface beneath it. It does not complete the remaining regional grass
HLOD/streaming or cloud-art acceptance work.

Meadow and bank are atomic. Both callers explicitly choose today's
`grass-meadow-v1` fallback and borrowed earth if the pair fails; the general
loader's default remains `grass-leafy-v1`. Abort and partial image failures
release owned maps while Native's cached source textures remain borrowed.
Material borrowers release before the ground-set owner on normal teardown and
setup failure. Diagnostics record actual mode/layers/source, art version and
resource estimates. Program keys include the compiled tile/target contract.

All ten committed meadow/bank image files were checked against manifest bytes
and SHA-256. Desktop's five maps total 11,045,708 file bytes with a
27,962,020-byte mip residency estimate; the Low/Quest five-map profile totals
1,468,014 file bytes with a 3,844,772-byte estimate. These are estimates,
not physical-device memory measurements or new Fab acquisitions. Existing CC0
provenance remains with the prepared folders.

Static world-bake identity includes the selected valley art version, without
sun/time inputs. Optional pond-probe art metadata is reported as current,
stale or unrecorded; existing reflection identity/binding remains valid. New
probe authoring records the actual valley art. Existing private HDR files are
unchanged and have not been rebaked here.

The integrated ground/water/ownership regressions pass 83/83, prepared-map and
palette checks pass 6/6, and the 14 capture/decoder checks pass. Both production
builds/typechecks and sync pass. Independent engineering review found no
blocker. The actual-scene capture has a strict woodland gate: fallback mode
cannot count as proof of v4 integration. Post-change visual acceptance is
recorded separately from the earlier wind baseline and these code checks.

The post-change actual scene confirms v4, both layers ready and all five maps,
and later passes its 91/91 wind and vegetation submission gates. Its complete
capture run remains failed: the old tool excluded fully lit late afternoon
after 16:00, then timed out trying to advance a read-only resident projection
already 940 world minutes behind its requested future. The visible 1× control
was restored and the browser closed. Its real 16:16 daylight/rain frame is
preserved as a [ground component diagnostic](../evidence/woodland-ground-2026-11-11/README.md),
with its earlier partial wind coverage labelled explicitly.

The capture tool now accepts the authoritative daylight level, prefers the
reported saved clock pace, and refuses further acceleration of a projection
over one world hour behind. Dispatch and polling share an absolute work cutoff
that preserves a 200-second cleanup reserve, with 60-second bounded speed
actions. Twenty-one focused tool tests pass, including the cleanup-budget
regression found and resolved by independent review. A complete rerun of that
corrected time-inspection path is not claimed. Ground/cloud art, complete
terrain-streaming traversal and physical-device performance remain open.

## Final upstream synchronization

Integration `569da67` includes the updated working base `c62a8fd`. Its environment,
resident-life and environment-asset directories are byte-identical to `fc57bf2`;
Three.js remains r185. The sync retains rig-qualified v1/v2 combat, fair clocks,
Undo and single-owner effects alongside the upstream death/summon systems.
Web's missing pinned Jolt 1.1.1 dependency and MIT distribution notice were
added; two prototype-only camera fixtures now supply the real Claiming-owner
contract rather than bypassing its field initializer.

After synchronization, both production builds, all three typechecks and sync
pass. Full Play passes 400/400; full Web passes 248/248; the ground suite passes
83/83; capture tools pass 21/21; regional decoder ownership passes 4/4. These
suites overlap and are not summed. No further scene capture or physical-device
test is inferred from this source sync; the dated images above retain their
original provenance and limitations. The PR stays draft without a base merge
or deployment. The Quixel catalogue still contains 43 3D/50 total candidates
and zero acquired files.
