# LAAS / Fable 5 evaluation: organisation, streaming, LOD and culling

*Claude environment workflow, streaming module, 6 November 2026, revised the
same day after independent art and engineering critiques. Proposal and
evidence for the creator and Codex. Nothing here changes the village callers;
the wiring is in `docs/legacy/claude-integration/environment/streaming-*.patch`.*

**Short answer.** LAAS is a WebGPU, compute-driven renderer. Its culling and
LOD run in GPU compute passes that write indirect draw lists, and neither of
Crownfall's renderers can run that: both are WebGL2 (three on Desktop, IWSDK on
Quest). What carries over is its set of selection rules. Crownfall now adopts:

- **A deterministic spatial quadtree** for instanced groundcover, understory,
  rock and debris layers, plus an evaluation-only tree kind. Level-0 cells
  serve the nearest band; each farther band doubles the cell edge, and the grid
  is aligned to each layer's own extent.
- **Continuous per-instance density**, LAAS's GroundRing rule:
  - a smooth distance curve (full density through the nearest band, power-law
    segments through band knots, a scale fade to zero at the reach);
  - a vertex-shader patch that scales each instance out over a 12% window
    around its threshold, using its global priority rank, and draws every
    instance at full size where density is 1;
  - survivors widened by 1/√density (clamped) and grown 30% of that in height.

  The CPU only picks cells, LOD geometry and a conservative count, so splits,
  merges and band changes never change which instances are visible while every
  cell can draw at its own level. The remaining discontinuities are the LOD
  geometry swap and, where the share binds, a coarsened region changing level
  (its stored density cap). §6.3 measures both.
- **Budgets that coarsen instead of drop**, in one priority queue:
  1. mandatory near-field groundcover refinement;
  2. every in-view root (the base coverage, limited by draws);
  3. optional refinement, which a split gets only while its children fit.

  Admission has hysteresis: incumbents are sticky, newcomers wait inside last
  frame's cutoff and a 12% reserve, and a cell merged by the share waits 12
  updates before returning.
- **Shares from measured headroom** (`observeFrame`: budget minus the rest of
  the scene) instead of a fixed fraction. Desktop keeps a near-field floor;
  Quest has none, so its share stays zero while the Native scene is over
  budget.
- **A budget-adaptive density gain** on the far knots. It holds while the
  cells' triangles sit inside 84–100% of the share, otherwise steers back
  toward 92% by at most 1% down or 0.5% up per update, and never rises above
  the authored curve.
- **Band distances that follow the real focal length** (P[5] × drawing-buffer
  height / 2) and a per-tier distance scale and LOD bias.
- **Far bands to 3–4 px**: groundcover about 190 m and understory about 395 m
  at the nominal 1150 px/rad. This deviates from LAAS's ~2 px; see §4.
- **A coverage raster for the ground pass**, carrying tone beyond the cells'
  reach, plus conservative bounds over every LOD and instance origin, plane
  frustum tests with stale-matrix slack, and stepwise (yielding) builds.

On the synthetic review terrain, with real Poly Haven CC0 kit prototypes, Desktop
High draws 29–62 cell draws and 0.37–0.51M triangles where one mesh per layer
costs 5 draws and 6.11M triangles. **It is not visually identical to naive.**
Where the layers carry at least 5% of a measured box's local detail, cells keep
at least 54% of that detail at High, 26% at Medium and 5% at Low; the worst box
on every tier is the elevated far bank (§6.4). With this kit the layers add
little far detail even when drawn naively, so the synthetic proof cannot settle
the far field; that needs the in-situ layers.

GPU scatter, impostors, canopy shells, occlusion, dithered crossfades, terrain
CDLOD, multi-draw batching and shadow proxies are deferred, with reasons and
reopen triggers in §8.

## 1. Sources, licence and method

- Repository: <https://github.com/Braffolk/fable5-world-demo> ("LAAS"), MIT,
  *Copyright (c) 2026 Remi Sebastian Kits*. The licence text is in the tree at
  `shared/legacy/aethelgard/environment/LICENSE.laas.txt`.
- **Evaluated commit:** `fd75fdb718996908aad3d22b59dfa297dc94298d` (12 June
  2026), the commit recorded in `provenance.ts`. On 6 November 2026,
  `git ls-remote` showed it is still the head of `main` and of `v1-oneshot`, so
  "provenance commit" and "latest commit" are the same tree.
- Newer work exists only on side branches, which I surveyed but did not adopt:
  - `nanite-raster` (`aca1489`, 10 July) replaces impostors and foliage cards
    with a compute software rasteriser and voxel far field. It is WebGPU
    compute only.
  - `estonia-asset-gen` (`53d9a25`, 25 July) is groundcover asset-generation
    research.
  - Open PR #2 (`c7c8c9a`) changes HUD statistics only.
- Method: I cloned the repository into the session scratchpad (never into this
  repository). I read the brief (`PROJECT_LAAS_v2.md`), `STATUS.md`,
  `docs/DEVIATIONS.md` and the code that organises, streams, selects LODs and
  culls:
  - `world/`: `WorldConst.ts`, `TerrainTiles.ts`, `CanopyShell.ts`,
    `WaterSurface.ts`, `ShadowProxy.ts`;
  - `gpu/passes/Scatter.ts`;
  - `vegetation/`: `Forests.ts`, `GroundRing.ts`, `VegLibrary.ts`,
    `Impostors.ts`;
  - `render/`: `VegInstance.ts`, `ImpostorRuntime.ts`, `CsmCached.ts`.
- Earlier adoption, unchanged here: the CPU port of LAAS's terrain surface
  blend (`laas-surface.ts`, `provenance.ts`), used by the offline terrain bake.

## 2. What LAAS does

### 2.1 World organisation

Everything is generated at boot from one seed on a 4 × 4 km world:

- **Heightfield and fields:** a 4096² heightfield with erosion and flow-carved
  rivers, plus biome, moisture and canopy textures.
- **Boot-time GPU scatter** (`Scatter.ts`) appends instances into four storage
  buffers with fixed caps (trees 600k, understory 700k, extras 180k, stones
  1.5M). Each instance is two `vec4`s: position and scale, then yaw, lean and
  class.
- **Clustered Poisson placement:** a jittered child grid is gated by per-class
  density fields and one shared parent clump field, so ferns gather under tree
  clumps, flowers sit in gaps and flowering shrubs sit at clump edges.
- **Integer hashing:** randomness is an integer `pcg2d` hash of cell
  coordinates, because sin hashes band at large coordinates.
- **Per-class metadata** (height, radius, maximum distance) comes from the
  geometry bounds of every LOD part (`VegLibrary.ts`). Every LOD of a variant
  grows from the same skeleton, so "a ring transition changes triangle cost,
  never the tree".

### 2.2 What "streaming" means there

LAAS does not page content in or out: the whole world stays resident on the
GPU. Its streaming is per-frame visibility work:

1. **Per-frame compute cull** over every scattered instance (`Forests.ts`).
   Each instance gets a distance bound, a six-plane sphere test and, beyond
   140 m, a 7-step heightfield occlusion march. It is then classified into LOD
   rings with overlap bands, and its index is appended to per-(pool, ring)
   compact lists that feed `geometry.setIndirect`.
2. **Camera-following toroidal rings** for grass and debris (`GroundRing.ts`).
   Each slot maps to the nearest world cell congruent to it, and its content is
   re-derived from a hash of that cell. Grass covers ±161 m at 0.105 m cells.
3. **CDLOD terrain tiles**, rebuilt only after the camera moves 20 m
   (`TerrainTiles.ts`).
4. **A camera-following water clipmap** (`WaterSurface.ts`).

### 2.3 LOD

- **Terrain:** a CDLOD quadtree of instanced 64-segment patches with skirts.
  Tiles split when the distance is under size × 2.1, and earlier on rough
  tiles. Vertices morph across the outer band, and a far shell ring runs to
  14 km.
- **Trees:**
  - a hero ring to 26 m with real leaf meshes;
  - full cards to 150 m;
  - branch cards to 460 m;
  - octahedral impostors beyond (8 × 8 views, 256² tiles, four-view blend,
    relit);
  - from 620 m, far forests become a lit canopy-shell surface.
- **Understory:** one ring with a per-class maximum distance (ferns 140 m,
  flowers 90 m, shrubs 170 m).
- **Stones:** size-stratified, so each class "draws to the range where it still
  covers > ~2 px".
- **Grass:**
  - 4-segment blades near and 2-segment blades mid-range, then tufts;
  - continuous distance thinning `thin(d)`, conserved by widening blades
    1/√thin (clamped at 4), with blade height growing 30% of the extra width;
  - far super-tufts carry the meadow from 150 to 265 m;
  - LAAS's rule: "nothing within ~12 m may be totally bald".
- **Transitions:** ring changes are dithered crossfades, with the union of both
  rings drawn into shadow maps.

### 2.4 Culling and shadows

- **Per-cascade caster culling:** casters are culled against each cascade's
  frustum, with 30 m slack for one-frame-stale planes.
- **Crown proxies** carry far tree shadows.
- **The terrain** casts through a coarse proxy grid.
- **Cascade refresh:** cascades refresh every 1, 2, 3 and 6 frames
  respectively.
- **Alpha-tested cards** get a depth-prepass twin.

### 2.5 Budgets and LAAS's own measurements

- The brief sets *floors*, not ceilings: at least 5M triangles in forest hero
  shots, and 60 fps at 1440p on an RTX 3060-class GPU.
- The later performance pass found that **CPU submission of about 905 draws
  (12–15 ms)** was the binding constraint.
- These are WebGPU M1 Max figures and do not transfer to Quest (120 draws,
  250k triangles, 72 Hz). What carries over is the lesson: in a browser
  renderer, draw count is the cost to design around.

## 3. Crownfall constraints that decide fit

- **Renderers.** Desktop is three 0.185.1 `WebGLRenderer`, rendering on demand.
  Quest is IWSDK 1.1.0-rc.2 on super-three 0.185.0, also `WebGLRenderer`, in
  stereo XR. Neither has compute shaders, storage buffers or indirect draws,
  and three's `InstancedMesh` has no base-instance draw. So the WebGL2
  equivalent is CPU selection of whole cells, each cell one `InstancedMesh`
  per material slot, with per-instance work in the vertex shader.
- **Budgets** (`docs/legacy/PERFORMANCE.md`): Desktop 120/200/400 draws and
  300k/0.8M/1.5M triangles for Low/Medium/High; Quest 120 draws, 250k
  triangles, 72 Hz. Per-frame allocation is forbidden in both.
- **The base scene is already over its triangle budgets.**
  - The Native foliage candidate has 327,993/368,836/450,541 model triangles
    against Quest's 250k (`CODEX_UI_HANDOFF_2026-11-05.md`).
  - Desktop's 192 complete 9,883-triangle woodland trees are 1.9M potential
    triangles in three draws, against the 1.5M High budget.

  Any cell share added on top makes this worse. The share must therefore come
  from measured headroom, which today is negative on Quest (§5.4).
- **World size.** The village is a fixed private model with a finite outer
  valley. Nothing needs residency streaming; what is needed is visibility and
  LOD for dense instanced layers.
- **Reviewed cameras** (`shared/legacy/aethelgard/village-views.ts`):
  - Overview: 90 m up, about 110 m from its target, fov 45;
  - Riverside: 18 m up, 63 m, fov 58. The runtime replaces it with
    `createEaldholtCoastalInspectionView`: about 12% of the span up, 78% of
    the span across, fov 64;
  - Well, Churchyard and Pond: 7–13 m.

  Quest shows a 0.02-scale miniature 3.8 m or more away, so most of it lies
  180–370 source metres from the eye, with the front edge as near as about
  29 source metres at maximum zoom.
- **Existing patterns.**
  - Woodland and river margin submit whole layers as one `InstancedMesh` per
    part.
  - Foliage density applies authored tier prefixes through
    `userData.crownfallFoliageDensity`.
  - Desktop `cullPlants()` hides source plant cells beyond 14–25 m. Quest does
    no plant culling.
  - Later pipeline passes, notably neutral fill, clone and reassign every
    standard material.

## 4. Technique decisions

| LAAS technique (file) | Fit for WebGL2 Desktop / IWSDK Quest | Decision |
| --- | --- | --- |
| Per-frame GPU instance cull into compact indirect draws (`Forests.ts`, `VegInstance.ts`) | Not portable (no compute or indirect draws). The equivalent is CPU selection of cells | **Adopted** as instance cells |
| CDLOD quadtree selection, unchanged-view skip (`TerrainTiles.ts`) | Fits instanced cells | **Adopted** for cells: one level per band, each farther band doubling the edge, grid aligned to the layer's extent |
| Size-stratified maximum distance, "covers > ~2 px" (`Scatter.ts`, `VegLibrary.ts`) | Fits both, one rule for Desktop and the miniature | **Adopted with a deviation**: band edges are `nominalSize × focal / pixels`, and the last bands stop at **3 px** (groundcover), **3.5 px** (understory) and **4 px** (rock). That is 1.5–2× LAAS's ~2 px. Reasons: WebGL2 and Quest submit per cell and draws bind; past those distances the coverage raster carries the tone (§5.6) |
| Continuous distance thinning conserved by 1/√thin widening; height grows with width; nothing bald within ~12 m (`GroundRing.ts`) | Fits in the vertex shader with a per-instance rank attribute; no alpha discard, so Quest keeps early depth | **Adopted**: per-instance scale-out over a 12% window, widening clamped at 2–3, height gain 0.3, nearest band full density on every tier. Rank and level cap are an owned `ealdholtCell` attribute |
| LOD rings with overlap bands and complementary dither (`VegInstance.ts`, `GroundRing.ts`) | Ring distances fit. Dither needs alpha discard (no early depth on Quest's tiled GPU) and draws both rings in the band | **Adopted** rings as bands with Schmitt hysteresis. **Deferred** dither: continuous density removes density pops, and the residual LOD-swap pops are measured in §6.3 |
| Same skeleton across rings; bounds over every LOD part (`VegLibrary.ts`) | Fits the "full geometry bounds" rule | **Adopted**: cell bounds cover every LOD of every instance and every instance origin. LODs of one material slot must share attribute layouts (enforced) |
| Integer `pcg2d` hash (`Scatter.ts`) | Fits; deterministic placement and priority are needed anyway | **Adopted** as a ported function (see §9) |
| One-frame-stale plane slack (`Forests.ts`) | three writes the XR head pose and union frustum inside `render()`, after the app's update | **Adopted**: Desktop 0.5 m (24 m while the opt-in planar pond is active). Quest first refreshes the XR camera to this frame's pose (`xr.updateCamera`) and then selects, so nothing is a frame stale; its 20 source-metre slack stays until a headset head-turn check |
| Static instance data, no per-frame CPU writes (brief §6, `STATUS.md`) | Fits | **Adopted**: buffers are written once. Per frame only `count`, `visible`, wrapper buffer references and four uniforms change |
| Draw-count-bound submission (`STATUS.md`) | More binding in WebGL2 and on Quest | **Adopted** as headroom-derived shares with coarsening admission and hysteresis (§5.3–5.4) |
| Clustered Poisson with a shared parent clump field (`Scatter.ts`) | Fits CPU placement | **Recommended to the placement modules**; not streaming |
| Camera-following toroidal grass and debris rings (`GroundRing.ts`) | Needs positions rebuilt from a height texture in the vertex shader. The village ground is an arbitrary private mesh | **Deferred** |
| Far super-tufts (`GroundRing.ts`) | The far groundcover band does the same job with the coarsest LOD widened by 1/√density | **Adopted in effect** (3 px band, 0.16 density, widening up to 3×) |
| Heightfield occlusion march (`Forests.ts`) | Buildings, not terrain, are the occluders on a small headland | **Deferred** |
| Octahedral impostors (`Impostors.ts`, `ImpostorRuntime.ts`) | 8 × 8 × 256² is two 2048² atlases per species; Fab tree derivatives must stay private | **Deferred**; candidate for Desktop High distant canopy |
| Canopy shell (`CanopyShell.ts`) | Promising for "distant canopy density"; needs the real forest outline | **Deferred** to the in-situ phase |
| Per-cascade caster culling, crown proxies, cached cascades (`Forests.ts`, `ShadowProxy.ts`, `CsmCached.ts`) | Crownfall has one bounded sun shadow map updated on demand | **Partly adopted**: rock, debris and understory cells may cast near the shadow focus, thinned by owned depth materials; a changed casting cell marks the map dirty. Crown proxies deferred |
| Depth prepass twins for alpha cards (`VegPrepass.ts`) | Doubles draws and vertex work | **Rejected** for Quest; **deferred** on Desktop |
| CDLOD terrain with morphing, water clipmap | Fixed private terrain and water meshes | **Not adopted** |
| `nanite-raster` branch | WebGPU compute only | **Rejected** |
| Trees through the same cells (Crownfall question, F11) | Fits structurally (a `tree` kind with 64 m cells). The real gain needs private Fab tree LODs, unavailable here | **Evaluated on the synthetic trees** (§6.8); adoption deferred with a measured reopen trigger |

## 5. What is adopted now

| File | Role |
| --- | --- |
| `shared/legacy/aethelgard/environment/instance-cells.ts` (+ `.test.ts`, 18 tests) | Platform-free index, selector, headroom tracker, shader patch and coverage raster |
| `main game/src/legacy/aethelgard/instance-cells-view.ts` (+ test, 13 tests) | Desktop adapter (`three`) |
| `main-game-vr/src/legacy/aethelgard/instance-cells-view.ts` (+ test, 13 tests) | Quest adapter (`@iwsdk/core`); differs only in that import, enforced by a test |
| Stand-in review harness (removed) | The synthetic test-terrain harness was removed on 7 November at the creator's request; environment work waits for the real Elderbloom village. It is recoverable from commit `49be8e8` (`scripts/legacy-environment-review/instance-cells/`) |

### 5.1 Index

- **Build:** `ealdholtInstanceCellIndexSteps` yields between layers and every
  `chunk` instances; `buildEaldholtInstanceCellIndex` drains it in one call.
  - It takes per-layer column-major matrices in priority order, prototype
    bounds over every LOD part, per-LOD costs and tiers.
  - Each layer gets a sparse quadtree aligned to its minimum translation.
    Cells are laid out roots first, then breadth first, with siblings sorted by
    x then z.
  - A level-L cell stores only the HIGH-tier prefix it can draw without
    coarsening: the density curve at its split edge less the hysteresis margin
    (`levelCaps`).
- **Settings:** `resolveEaldholtInstanceCellLayerSettings` turns pixel bands
  into effective metres.
  - The nearest band's density must be 1.
  - The **reach** (zero scale) sits at the last edge × (1 − hysteresis), so a
    cell the reach hysteresis may still hide never holds a visible instance.

### 5.2 Selection and continuous density

`createEaldholtInstanceCellSelector(index).update(eye, clipFromLocal, focalScale)`:

1. **Distance state.** The effective distance is the AABB distance × focal
   scale ÷ tier scale. Schmitt triggers decide the band and whether a cell
   wants to split.
2. **Conservative count.** The cell's count covers every stored rank below
   `ρ(d_min) × N_high`, with 2% float slack plus one and a quantum (grow ×1.1,
   shrink below 0.85). A binary search over the cell's ranks finds it.
3. **Admission** (§5.3).
4. **Outputs.** Per-cell LOD (with the tier LOD bias) and count, plus a
   uniform-ready layer state: eye, effective scale, shape, reach and eight
   knots.

The vertex patch (`patchEaldholtInstanceCellShader`, applied to owned clones
and their depth materials) computes, per instance:

- ρ = min(curve(|origin − eye| × scale), levelFraction);
- fade = smoothstep over u ∈ [ρ(1 − 0.12), ρ], where u = (rank + 0.5) / N_high;
- a lift: as ρ rises from 0.88 to 1, the fade is blended up to full size, so a
  full-density band draws every instance at its own size. Inside the lift the
  CPU count covers the whole stored cell, and a level whose cap enters the
  lift stores everything;
- widen = clamp(1/√ρ, 1, max), with height 1 + 0.3 (widen − 1);
- a reach fade.

The lift was added late in this round. Without it, the top-ranked 12% of
instances were shrunk, and about 6% nearly hidden, even at full density. The
tree evaluation exposed it as a missing near tree. Every measurement in §6
comes from the fixed module, and a test now asserts full scale for every rank
at full density.

The CPU reference `ealdholtInstanceCellScaleAt` mirrors the shader, and a test
proves the visibility invariant. Along a 60 m walk with 40+ band changes, every
instance inside the view is submitted by exactly one drawn cell, at a scale
independent of which level draws it.

### 5.3 Admission (coarsen, do not drop)

One heap keyed by class, then projected size:

- **Class 0 (mandatory):** groundcover inside its nearest band
  (`nearFieldGuarantee`). Nothing near the camera is bald or coarse; this is
  LAAS's 12 m rule. At 1080p and above the nominal near field is at least 12 m
  on every tier.
- **Class 1 (base coverage):** every in-view root, limited by **draws only**.
  Refusing a root for triangles would leave a hole, and refinement usually
  lowers a coarse root's triangles.
- **Class 2 (optional refinement):** a split is admitted while its children's
  extra draws fit the share. A split that lowers triangles needs only the draws.

Hysteresis:

- incumbents are kept while they fit the whole share;
- newcomers must rank inside last frame's cutoff × (1 − 0.12) and fit (1 −
  0.12) of the share;
- a cell the share merged or dropped waits 12 updates before returning as a
  newcomer.

### 5.4 Shares, headroom and adaptive density

- **Caps** (`EALDHOLT_INSTANCE_CELL_PROFILES[profile].budgets`): Desktop
  36/72/128 draws and 120k/300k/560k triangles; Quest 8/10/12 draws and
  12k/18k/24k triangles. These are upper bounds, not shares.
- **Headroom** (`createEaldholtInstanceCellHeadroom`, wired by the patches
  through `observeFrame`):

  share = clamp(total × (1 − reserve) − worst base in the last 90 frames,
  floor, cap)

  It shrinks at once and grows only past 10% hysteresis.
  - Desktop: reserve 10%, floors 12/16/24 draws and 40k/60k/90k triangles. The
    floor keeps a near field even when the woodland alone exceeds the triangle
    budget, and the over-budget state is reported.
  - Quest: reserve 5% and **no floor**, so the share is zero today: 369k
    Medium triangles against 250k. A zero share draws nothing at all.
- **Paying for Quest cells.** The intended payment is removing the Native
  candidate's sub-pixel source grass and flower actors, which the cells
  replace. That is Codex's and the lead's decision, and it is not measurable
  here.
- **Adaptive density** (`adaptiveDensity`, gain range 0.35–1). Every gain
  change moves the fade threshold and the widening of every far instance at
  once, so changes must be rare and small:
  - the gain holds while the drawn triangles sit inside 84–100% of the share;
  - outside that band it steers toward 92%, at most 1% down or 0.5% up
    (relative) per update, until the triangles are back inside 88–96% or the
    gain reaches its bound;
  - each new gain applies at the next update, so counts and uniforms agree.

  Settling from full density to the floor takes about 100 updates, and back
  up about 210. The first version stepped 6% down and 3% up on every update;
  the pop probe (§6.3) showed those steps moving 0.6–1.3% of the frame at
  Medium, so it was replaced. The gain never rises above the authored curve;
  that would exceed the coarse levels' stored prefixes and make the drawn level
  visible. Below the base coverage the gain bottoms out, `overShareTriangles`
  reports the excess, and nothing drops.

### 5.5 Adapters

- **Owned, slot-constant materials (the neutral-fill fix).**
  - Parts sharing a material form a slot. Each cell has one `InstancedMesh`
    per slot its reachable LODs use, across every tier's LOD bias.
  - Each mesh carries a per-layer clone of the borrowed material, with the
    thinning patch chained after the original `onBeforeCompile`. It is
    assigned once and never reassigned.
  - Later passes keep their replacements. A regression test runs in both apps:
    neutral fill applied after creation; 40 updates through every band; the
    clones stay; disposal restores the owned clones; the Quest copy keeps its
    explicit envMap binding.
- **Wrapper geometries.**
  - Each mesh owns a wrapper that references the borrowed buffers of its
    current LOD part plus the cell's owned `ealdholtCell` attribute. A LOD
    change retargets the wrapper's buffer references; nothing is copied.
  - On disposal the borrowed buffers are stripped before
    `wrapper.dispose()`, so three releases only the owned attribute and the
    binding state.
- **Shadows.**
  - Owned `MeshDepthMaterial`s carry the same patch. three copies map,
    alphaTest and side from the mesh material.
  - `userData.crownfallInstanceCell` states `castShadow` and `alphaMips` per
    layer. The Desktop patch maps rock and debris to architecture, understory
    to tree and groundcover to non-casting.
- **Focal and tier.** `update(camera, drawingBufferHeight)` derives the focal
  length from P[5]. Low draws one LOD coarser on Desktop. Tiers scale
  densities beyond the nearest band only, and scale band distances by the
  tier scale, so the full-density groundcover field ends at 12.2 m (Low) to
  20.1 m (High) at the nominal 1150 px focal length. A smaller drawing buffer
  pulls every band in: the 720 px review renders (649.5 px) put bands 1.77×
  nearer than that, so they show more thinning than a 1080p view would.
- **Build and lifetime.**
  - `createEaldholtInstanceCellsAsync` yields between layers, every 8,192
    instances and every 96 cells, and honours an abort signal.
  - The view keeps no reference to the input matrices.
  - Bounds: every mesh carries its cell box and sphere, so
    `Box3.setFromObject` covers hidden cells (Native's complete placement
    bounds).
  - Disposal releases only owned buffers, wrappers and materials.

### 5.6 Coverage raster for the ground pass

`createEaldholtInstanceCellCoverage` returns per-kind footprint coverage on a
2–8 m grid, in the canopy field's frame convention, with each kind's reach. A
ground shader blends toward the kind's tone beyond the reach (contract in
`streaming-README.md`).

- **Status:** handed to the ground module explicitly; **not adopted there
  yet**.
- **Demonstrated** only in the review harness (§6.6).

### 5.7 Proposed defaults (synthetic terrain only)

Effective metres at the nominal focal length. Multiply by the tier scale:
Desktop 0.85/1/1.4, Quest 0.85/1/1.2. Density knots are HIGH-tier values at
each band's outer edge.

| Profile / kind | Level-0 cell | Bands (edge m: LOD, density) | Reach (zero scale) |
| --- | --- | --- | --- |
| Desktop groundcover | 16 m | 14.4: L0 1 · 35.9: L1 .7 · 82.1: L2 .4 · 191.7: L2 .16 | 172.5 m (3.3 px) |
| Desktop understory | 24 m | 28.8: L0 1 · 76.7: L1 .8 · 153.3: L2 .55 · 394.3: L2 .3 | 354.9 m (3.9 px) |
| Desktop rock | 64 m | 40.3: L0 1 · 201.3: L1 1 · 402.5: L1 1 | 362.3 m (4.4 px) |
| Desktop debris | 64 m | 25.9: L0 1 · 103.5: L1 .8 · 207: L1 .5 | 186.3 m |
| Quest groundcover | 32 m | 47.5: L1 1 · 95: L2 .4 · 158.3: L2 .15 | 142.5 m |
| Quest understory | 48 m | 71.3: L1 1 · 142.5: L1 .5 · 285: L2 .25 | 256.5 m |
| Quest rock | 64 m | 221.7: L1 1 · 443.3: L1 1 | 399 m |

**Village poses** (computed by `villagePoseTable()` in the shared tests, at
1080 px tall; the computed Riverside assumes a 300 m span):

| Pose (subject distance) | Desktop groundcover (High / Medium / Low) | Desktop understory | Desktop rock |
| --- | --- | --- | --- |
| Well (7.1 m) | band 0, ρ 1 / 1 / 1 | band 0, ρ 1 | band 0 |
| Churchyard (10.3 m) | band 0 / 0 / 1, ρ 1 / 1 / 0.96 | band 0, ρ 1 | band 0 |
| Pond (12.9 m) | band 0 / 0 / 1, ρ 1 / 1 / 0.83 | band 0, ρ 1 | band 0 |
| Riverside, fixed view (62.8 m) | band 2 / 2 / 3, ρ 0.54 / 0.32 / 0.19 | band 1 / 1 / 2, ρ 0.87 / 0.61 / 0.37 | band 1, ρ 1 / 0.90 / 0.72 |
| Overview (110.2 m) | band 2 / 3 / 3, ρ 0.45 / 0.25 / 0.14 | band 1 / 2 / 2, ρ 0.82 / 0.53 / 0.32 | band 1, ρ 1 / 0.85 / 0.64 |
| Riverside, computed view (236.9 m) | beyond reach on every tier: the coverage raster carries the tone | band 3, ρ 0.43 / 0.26 (reach fade 0.84) / beyond reach | band 2, ρ 1 / 0.75 / beyond reach |

ρ is the drawn density relative to HIGH. The round-1 profile culled all
groundcover and wildflowers at the Overview on every tier.

## 6. Synthetic proof

This is **not in-situ village evidence**. The private Elderbloom model is not in
this container, and the images are SwiftShader renders, which are not
performance evidence. Draw and triangle counts are submission properties (from
`renderer.info`) and hold regardless of GPU.

### 6.1 Setup

- **Terrain.** An original procedural 240 m riverside woodland (river with
  irregular banks, pond, path, forest belts). It is textured with the
  repository's CC0 meadow and woodland-floor maps, which the harness reads from
  `woodland-ground.ts`'s layer table. It is lit with the village's values:
  - neutral hemisphere fill at 0.18 and sun `#fff0da` at 2.6;
  - the procedural daylight panorama as environment and background;
  - ACES tone mapping and fog 150–420 m.
- **Five cell layers** built from **real Poly Haven CC0 prototypes**,
  downloaded straight from Poly Haven into the scratchpad. Per-asset licences
  and MD5s were checked against the API, and SHA-256 and provenance are
  recorded beside the kit. The kit is not committed. LODs come from the
  repository's meshoptimizer (`simplify` with `Prune`, then `simplifySloppy`):

  | Layer | Source | Instances | Triangles per LOD |
  | --- | --- | --- | --- |
  | meadow | `grass_medium_02` (Verdant Trail), three tufts per clump | 18,880 | 184 / 73 / 25 |
  | wildflower drifts | `flower_empodium` (Namaqualand), three flowers per clump, clustered | 2,783 | 262 / 104 / 47 |
  | forest-edge shrubs | `shrub_03` (Verdant Trail), four variants scaled 2.4–2.8× | 1,778 | 827 / 331 / 110 |
  | ferns | synthetic placeholder | 3,921 | 72 / 20 |
  | partly sunken rock groups | `namaqualand_boulders_01` (Namaqualand), three boulders per group | 226 | 682 / 170 |
- **Harness.** Both adapters are bundled unmodified; the Quest copy runs on the
  Quest app's super-three. Chrome with ANGLE/SwiftShader under Playwright.
- **Modes:**
  - *naive*: one `InstancedMesh` per layer part at LOD0 with the tier's
    instances, as woodland and margin do today: 5 draws, 6.11M triangles;
  - *cells*: the adopted module, with fixed caps as shares (no measured scene
    here).

### 6.2 Draws and triangles

Layer submissions at 1280 × 720, from `renderer.info` minus the same frame
without layers. The base (terrain, water and the synthetic cone trees) is 5
draws and 170,894 triangles in every row. Cells use fixed caps as shares here:
High 128 draws and 560k triangles, Medium 72 and 300k, Low 36 and 120k. Each
cell is "draws / triangles".

| Pose | Naive High | Cells High | Cells Medium | Cells Low |
| --- | --- | --- | --- | --- |
| riverside-low | 5 / 6.11M | 49 / 463k | 19 / 262k (gain 0.49) | 21 / 150k (gain 0.35, over share 41k) |
| glade | 5 / 6.11M | 29 / 441k | 20 / 265k (gain 0.49) | 19 / 105k (gain 0.35) |
| elevated | 5 / 6.11M | 38 / 510k | 31 / 266k (gain 0.67) | 35 / 106k (gain 0.42) |
| overview | 5 / 6.11M | 30 / 408k | 24 / 246k | 24 / 106k (gain 0.72) |
| village-riverside-like | 5 / 6.11M | 36 / 487k | 26 / 288k (gain 0.68) | 32 / 145k (gain 0.35, over share 25k) |
| seam-6m | 5 / 6.11M | 44 / 447k | 27 / 288k (gain 0.49) | 34 / 142k (gain 0.35, over share 22k) |
| seam-top | 5 / 6.11M | 62 / 493k | 22 / 260k (gain 0.49) | 29 / 120k (gain 0.35, over share 306) |
| pond-like | 5 / 6.11M | 36 / 367k | 36 / 239k | 31 / 106k (gain 0.76) |

- **No cell was budget-culled** in any row (`budgetCulled` 0).
- **High** never needed the density gain (1.00 at every pose). It coarsened
  0–11 cells per pose and refused 0–4 splits.
- **Medium** lowered the far gain to 0.49–1.00 to fit 300k triangles. The gain
  holds inside its band, so a pose's density depends on the path to it: the
  glade kept the 0.49 reached at the river bank, because 0.49 already drew 88%
  of the share there.
- **Low.** At four of eight poses the base coverage alone (every in-view root
  plus the mandatory near field) exceeds the 120k triangle share even at the
  lowest far gain. The gain bottoms out at 0.35, and `overShareTriangles`
  reports the excess, up to 41k by the selector's conservative count, instead
  of leaving holes. Low's cap is 40% of the 300k Low budget, so the in-situ
  share decides whether this matters.
- **Selection** after a jump to a new pose took 0.1–2.9 ms on the host CPU.
  That is a whole reselection, not the per-frame cost (§6.7).
- **Sun shadows** (`shadows` job, High, three poses). Here every permitted
  caster casts; the village caller would limit them by distance and its shadow
  budgets. Cells submit 48–87 layer draws (12–27 of them depth draws) and
  0.48–0.75M triangles, against naive's 8 draws and 8.02M. Understory and rock
  cells cast through their thinned depth materials
  (`desktop-high-*-shadows-*.png`).

### 6.3 Motion: pops and admission stability

**Pop probe.** The critic's method renders each camera step with the previous
selection, then reselects and renders again at the same camera. The changed
fraction is the share of pixels whose RGB sum moved by more than 24.

With continuous thinning, that difference also contains changes that are not
pops: the shader's eye moves with the selection, and the adaptive gain may
move the density knots. So the probe renders two more frames at the same
camera and splits the difference three ways:

- *Selection*: stale frame against the new cells, LODs and counts, with the
  old eye and knots. This is the pop.
- *Gain*: one rate-limited step of the far density gain, measured only where
  it moved. It changes every far survivor slightly, a fade over many frames.
- *Continuous*: the rest, one step of eye motion. It scales with the step
  length: a walking frame at 60 fps is about 14× shorter than these steps.
- *Raw* (stale against fully updated) is the critic's number and contains all
  three.

The critic's round-1 values used the old selector on placeholder geometry:
on a 40 m walk at High, 63 selection changes, 13 above 0.2% of the frame and
worst 2.0%; Medium walk 17 events above 0.2%. The target is under 0.3% of the
frame per selection change.

| Path (tier, steps, step) | Selection changes | Raw, the critic's measure: events > 0.2% / > 0.3%, worst | Pops (selection only): steps > 0.2% / > 0.3%, worst | Gain steps: count, > 0.3%, worst | Continuous, one step: median, worst |
| --- | --- | --- | --- | --- | --- |
| walk-glade (high, 160, 0.32 m) | 112 | 90 / 12, 0.60% | 4 / 3, 0.45% | 0, 0, 0.00% | 0.24%, 0.30% |
| walk-glade (medium, 160, 0.32 m) | 113 | 100 / 90, 1.04% | 9 / 6, 0.76% | 89, 7, 0.37% | 0.52%, 0.75% |
| walk-riverside (high, 160, 0.31 m) | 102 | 1 / 1, 0.38% | 1 / 1, 0.34% | 0, 0, 0.00% | 0.04%, 0.08% |
| zoom-riverside (high, 120, 0.39 m) | 91 | 0 / 0, 0.16% | 0 / 0, 0.13% | 0, 0, 0.00% | 0.03%, 0.08% |
| orbit-riverside (high, 120, 0.79 m, 0.75°) | 113 | 0 / 0, 0.15% | 0 / 0, 0.13% | 0, 0, 0.00% | 0.01%, 0.03% |

Steps are 960 × 540 frames; the walk paths are 50 m long, the zoom covers 47 m
and the orbit a quarter circle of 60 m radius.

**Reading.**

- **Pops.** Cell and LOD changes alone exceed 0.3% of the frame at 3 of 160
  steps on the High glade walk (worst 0.45%), 6 of 160 on the Medium glade walk
  (worst 0.76%) and 1 of 160 on the High riverside walk (0.34%). Zoom and orbit
  stay under 0.2%. The largest are LOD swaps of near and middle-distance
  wildflower and meadow cells: every clump in the cell changes shape at once
  (`pops/*-a-before.png` and `-b-after.png`). At Medium, where the share binds,
  coarsened regions changing level add to them. Round 1 had 13 of 63 changes
  above 0.2% and a worst of 2.0% on its High walk; this round has 4 of 112.
- **Gain steps** (Medium only): 89 of 160 steps moved the far gain, by at most
  1% each. Each moved a median 0.17% (worst 0.37%) of the frame by the
  critic's metric, spread thinly over the whole far field. The first
  controller (6% and 3% steps on every update) moved 0.6–1.3% per step; it was
  replaced (§5.4).
- **Continuous** thinning between two eyes one step apart moves a median 0.24%
  (High) to 0.52% (Medium) of the frame on the glade walk, and under 0.1% on
  the riverside paths. A walking frame at 60 fps is about 0.023 m, roughly 14×
  shorter than these steps.
- **Raw**, the critic's number: 90 of 112 changes above 0.2% on the High glade
  walk (worst 0.60%) and 100 of 113 on the Medium walk (worst 1.04%). These
  counts are higher than round 1's because they include the continuous and
  gain parts, which the round-1 selector did not have; the pops inside them are
  fewer and smaller.
- **Against the 0.3% target:** the selection change meets it at 157 of 160 High
  glade steps, 154 of 160 Medium steps and every zoom and orbit step. The raw
  measure does not meet it on the glade walks. LOD crossfades are the first
  follow-up (§8).

**Admission reversals.** The shared test runs smooth pans and dollies (900
frames) on a dense five-layer set. A coverage reversal is a region going
covered → bare → covered within 8 frames, or the reverse. A level reversal is a
covered region's drawn level toggling back. "Stateless" is the same build with
`admissionHysteresis: 0`.

| Path (900 frames) | Share at/above base coverage + margin: coverage / level reversals | Share at 75% of median full cost: with hysteresis | Same share, stateless |
| --- | --- | --- | --- |
| Medium pan (0.4°/frame) | 0 / 1 (46 draws, split refused in 660 frames) | 0 / 0 (38 draws, binding in 831 frames) | 0 / 69 |
| Medium dolly | 0 / 0 (64 draws, 716 frames binding) | 0 / 0 (49 draws, 897 frames) | 0 / 156 |
| Low pan | 0 / 2 (43 draws, 452 frames) | 0 / 0 (30 draws, 895 frames; roots dropped in 70) | 0 / 150 |
| Low dolly | 0 / 0 (60 draws, 649 frames) | 0 / 0 (44 draws, 893 frames) | 10 / 228 |

The test asserts zero coverage reversals and at most two level reversals above
the base coverage. Below it, hysteresis must remove at least 65% of the
stateless reversals; the measured removal is all of them. Along the same
paths at the tight share, the far gain changed in 189–457 of 900 frames, never
by more than 1% per update (asserted). For comparison, round 1 had 44–62
visibility reversals per 1,800 frames at Medium and Low (critic
`budget-flicker.json`).

### 6.4 Detail compared with naive

The metric is the critic's: mean |Laplacian| of luminance in far, mid and near
boxes per pose. There are two comparisons.

- **Raw**, cells against naive High: the boxes change by at most −4.4% at High
  (elevated far), −15.1% at Medium and −21.0% at Low (both at the 6 m seam's
  mid box). For comparison, the critic measured the round-1 selector on
  placeholder geometry at High: elevated far meadow −73%, Riverside-like far
  bank −77% (Medium −84%), overview −60%, and 22 m eye −45 to −52%.
- **Retained layer detail.** The raw numbers flatter the module, because
  terrain, water and trees carry most of each box's detail. The `baseline` job
  renders every pose with a zero share, so the cells draw nothing. Then
  (cells − none) ÷ (naive − none) is the share of the layers' own detail that
  the cells keep. Boxes where the layers add less than 5% are left out (12 of
  24, including every Riverside-like box), because the ratio is noise there.

| Pose, box | Layers' share of naive detail | High | Medium | Low |
| --- | --- | --- | --- | --- |
| seam-6m, mid | 46% | 94% | 67% | 54% |
| glade, mid | 31% | 91% | 70% | 41% |
| seam-6m, far | 19% | 83% | 56% | 26% |
| glade, far | 17% | 84% | 65% | 31% |
| pond-like, near | 14% | 100% | 100% | 135% |
| riverside-low, far | 11% | 80% | 50% | 37% |
| pond-like, far | 11% | 102% | 95% | 67% |
| elevated, far | 9% | 54% | 26% | 5% |
| seam-top, near | 8% | 108% | 91% | 65% |
| seam-6m, near | 8% | 96% | 83% | 56% |
| seam-top, far | 7% | 73% | 50% | 15% |
| overview, mid | 7% | 86% | 70% | 37% |

**Honest reading.**

- **Near boxes** keep 96–108% at High and 83–100% at Medium: the nearest band
  is full density on every tier. Low keeps 56–135%. It draws one LOD coarser
  everywhere, and in these 720 px renders its full-density field ends at about
  7 m (High 11.4 m, Medium 8.1 m; §5.5).
- **The far field loses the most.** The elevated far bank keeps 54% at High,
  26% at Medium and 5% at Low; the 6 m seam's far box keeps 83%, 56% and 26%.
  The causes are the deliberately sparse, widened far bands (groundcover
  density 0.16 at 82–190 m), the tier factor and, at Medium and Low, the
  adaptive gain once triangles bind.
- **This kit says little about the far field.** The layers add only 3–19% of
  the far boxes' detail even when drawn naively, because the thin Poly Haven
  blades are sub-pixel there. The synthetic scene cannot show whether the far
  bands read as meadow; that needs the in-situ layers.
- Values above 100% come from widened survivors or noise.
- The coverage raster (§6.6) restores tone beyond the reach, not blade-scale
  detail.

### 6.5 Quest miniature

Not filled in: the revision that would have tabulated the Quest miniature was
interrupted by a container restart on 7 November, and environment work is now
paused until the real Elderbloom village is available. No Quest measurement is
claimed here.

### 6.6 Coverage raster demonstration

`setup({ coverage: true })` builds the raster at 2 m cells for the tier. The
terrain shader then tints toward each kind's mean linear albedo (from the kit
manifest) beyond that kind's reach, using the cells' own eye and effective
scale. Compared with the same pose without the raster (High and Medium, four
poses each; `desktop-*-cells-coverage-*.png`):

- the tint moves 0–3.6% of far-box pixels by more than the probe threshold;
- it darkens the far box by 0.1–2.8 of 255 levels (High overview −1.9 / −2.1 /
  −1.5 RGB; Medium overview −2.9 / −3.2 / −2.2);
- near and mid boxes change by at most 0.9% of pixels, mostly selection
  differences between the two runs (the selection keeps some history).

**Reading.** With this kit the meadow and woodland-floor maps already match the
plants' tone, so the raster's visible effect is small here. It matters where a
layer's tone differs from the ground, such as flower drifts or dark fern beds.
It stays a demonstration until the ground module adopts it.

### 6.7 Cost: selection, memory and build

Not filled in for the same reason as §6.5. Selection, memory and build costs
must be measured on the real village before they are relied on.

### 6.8 Trees through the cells (F11 evaluation)

### 6.9 Where the evidence is

All evidence (renders, pop frames, maps, metrics JSON and notes) was produced
outside the repository on synthetic stand-in terrain, not on the Elderbloom
village. The stand-in harness that generated it was removed on 7 November at
the creator's request and is recoverable from commit `49be8e8`. These
measurements must be repeated on the real village before any of them is relied
on.

## 7. Integration

The two patches (`streaming-01` Desktop, `streaming-02` Quest) wire the view
behind an empty `instanceCellLayers` array. The view loads with `await
import()` only when layers exist. `streaming-README.md` covers the contract and
the verification:

- each patch passes `git apply --check`, alone and together;
- all orders against the ground patches apply cleanly with identical results;
- both patched apps typecheck, and the patched Desktop (137) and Quest (176)
  legacy suites pass;
- with all four environment patches, both apps still typecheck and the suites
  pass 142/142 and 181/181;
- reverting the patches restores both callers byte for byte.

Codex or the lead needs to:

- apply the patches when the callers are coordinated;
- have the placement modules append layers;
- decide the Quest payment (§5.4), since cells draw nothing on Quest until the
  Native scene has headroom;
- measure the Desktop base in situ through `observeFrame`'s diagnostics
  (`data-instance-cell-over-budget`);
- run an IWER or headset head-turn check of the Quest selection before
  shrinking its 20 source-metre slack;
- ask the ground module to adopt the coverage raster (§5.6).

## 8. Deferred work and reopen triggers

- **Canopy shell or impostors for distant forest** (the Overview "distant
  canopy density" gap): reopen in the in-situ phase. Impostor atlases of Fab
  trees must remain private.
- **Trees through cells** (§6.8): reopen when the private Elderbloom model is
  available. Generate private meshopt LODs of the Fab tree with the existing
  private tool path (`scripts/prepare-ealdholt-tree-lod.mjs` writes outside the
  repository), never committed. Adopt if Desktop High woodland triangles fall
  below 40% of today's 1.9M potential at the five poses with no visible
  degradation in matched captures.
- **Dithered or two-mesh LOD crossfades: due.** On the synthetic walks, cell
  and LOD changes alone exceed 0.3% of the frame at 1–6 of 160 steps (worst
  0.45% at High, 0.76% at Medium), mostly LOD swaps of near and
  middle-distance flower and grass cells, so the round-1 trigger is already
  met. The review kit's LODs are coarse (LOD2 is 25 triangles for three tufts),
  which makes swaps more visible than gentler in-situ LODs may. Measure again
  with the in-situ layer LODs; if still above 0.3%, add a Desktop crossfade
  over each band edge (two meshes inside the band, or alpha-to-coverage
  dither), measure its fragment cost, and do Quest last.
- **Camera-following grass ring:** reopen only if near-field density is still
  the top defect after layers land. It needs a baked height and mask texture
  of the private terrain.
- **BatchedMesh / `WEBGL_multi_draw`** to pack species into one draw per cell:
  reopen once multi-draw is confirmed on the Quest browser. Until then, pack
  species that share a material into one clump prototype, as the meadow clump
  does.
- **Allocation-free `cullPlants()`**, sharing this selector's ordering: a small,
  separate change to Codex-coordinated caller code, not made here.
- **Occlusion and depth prepass:** reopen if measured overdraw or hidden-draw
  waste justifies them.
- **Storing each instance once** (critic suggestion: one shared buffer with
  per-level prefix offsets). A coarse cell draws the top-ranked instances of
  all its children, which is never a contiguous run of the children's
  storage. Neither attribute offsets nor a base-instance draw can share it, so
  today every level keeps its own prefix: 3.2× one copy here (§6.7). The
  workable path is one matrix data texture per layer, plus an instance index
  and level cap (8 bytes) per cell entry, fetched in the vertex shader: about
  2.5 MB instead of 6.1 MB on this kit. Reopen if Quest memory becomes a
  constraint, and measure the extra texture fetch per vertex first.

## 9. Provenance

- **Adapted code** (MIT, *Copyright (c) 2026 Remi Sebastian Kits*, licence in
  `shared/legacy/aethelgard/environment/LICENSE.laas.txt`):
  - `ealdholtPcg2d` in `instance-cells.ts` is a CPU `Math.imul` port of `pcg2d`
    from `src/gpu/passes/Scatter.ts` at commit
    `fd75fdb718996908aad3d22b59dfa297dc94298d`. It keeps the same constants,
    coordinate bias and salt split, and a test checks it against an exact
    `BigInt` uint32 reference.
  - Exported as `EALDHOLT_INSTANCE_CELLS_SOURCE`.
- **Adopted design rules**, re-implemented and not copied, from:
  - `TerrainTiles.ts`, `Scatter.ts`, `Forests.ts` and `VegLibrary.ts`;
  - `GroundRing.ts`: continuous thinning by priority; 1/√thin widening,
    clamped; height growing 0.3 of the extra width (LAAS's constant, used as
    our default); the 12 m near-field rule.

  These are listed in the same export. Crownfall's density curve (pixel-band
  knots with power-law segments) is its own and does not reuse LAAS's
  `grassThin` formula.
- No other LAAS code, asset or shader was copied. LAAS ships no runtime
  textures, models or audio. Its screenshots and third-party reference frames
  (for example `reference/02_Silver_Demo_Wallpaper_3840x2160_EN.png`) are not
  covered by its MIT grant and were not copied.
- **Review kit (not committed):** Poly Haven CC0 1.0
  (<https://polyhaven.com/license>), retrieved 6 November 2026:
  - `grass_medium_02` and `shrub_03`: Rico Cilliers;
  - `flower_empodium`: Jenelle van Heerden (photography) and Rico Cilliers
    (modelling);
  - `namaqualand_boulders_01`: Greg Zaal (photography) and Jenelle van Heerden
    (modelling).

  Per-asset provenance with source URLs, MD5-verified downloads, SHA-256 and
  modifications sits beside the kit in the evidence directory.
