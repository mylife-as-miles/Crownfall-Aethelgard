# Instance-cell streaming: integration patches

Proposed by the Claude environment workflow on 6 November 2026 (round 1 critic
fixes included). **Not applied.** The two patches wire the cell-streaming view
into the two village caller files, which Codex coordinates. The modules and
their tests are already in the tree and pass on their own.

| Patch | File it changes |
| --- | --- |
| `streaming-01-desktop-village-view.patch` | `main game/src/legacy/aethelgard/village-view.ts` |
| `streaming-02-quest-preview-experience.patch` | `main-game-vr/src/legacy/aethelgard/preview-experience.ts` |

Check, apply and revert from the repository root:

```sh
git apply --check docs/legacy/claude-integration/environment/streaming-01-desktop-village-view.patch
git apply --check docs/legacy/claude-integration/environment/streaming-02-quest-preview-experience.patch
git apply docs/legacy/claude-integration/environment/streaming-0*.patch      # when approved
git apply -R docs/legacy/claude-integration/environment/streaming-0*.patch   # to revert
```

## What is already in the tree

- `shared/legacy/aethelgard/environment/instance-cells.ts`: the platform-free
  index, selector and shader patch. It has no three, IWSDK, DOM, timers,
  clock or `Math.random`.
- `main game/src/legacy/aethelgard/instance-cells-view.ts` and its Quest twin
  `main-game-vr/src/legacy/aethelgard/instance-cells-view.ts`: the adapters.
  The copies differ only in their `three`/`@iwsdk/core` import, and a test
  enforces that.
- Tests: `shared/legacy/aethelgard/environment/instance-cells.test.ts` (18) and
  `instance-cells-view.test.ts` in both apps (13 each, including the per-mesh
  `kind`, `castShadow` and `alphaMips` contract that the Desktop patch reads).
- Stand-in review harness: removed on 7 November at the creator's request
  (recoverable from commit `49be8e8`). Verification must happen on the real
  Elderbloom village.
- Rationale and measurements: `docs/legacy/environment/LAAS_FABLE5_EVALUATION.md`.

## What the patches do

Both patches add an empty `instanceCellLayers` array at the point in the
pipeline where placed layers belong: after woodland, bank landform, coastal
continuity, outer continuation, river margin and foliage density, so new
placements sample the final land, and **before neutral fill**, which then
adapts the cells' owned materials like any other mesh. **With the array empty,
nothing is loaded, created or rendered differently.** The view module is
loaded with `await import()` inside the `instanceCellLayers.length` branch, so
the empty default adds no code to either lazy chunk.

Desktop (`village-view.ts`):

- Creates the view with `createEaldholtInstanceCellsAsync`, which yields
  between layers and chunks and honours the setup's abort signal.
- `kindOf`: rock and debris cells cast shadows like architecture and
  understory like trees, so they join the existing radius and triangle shadow
  budgets. Groundcover never casts.
- `collectModel`: a cell mesh whose `userData.crownfallInstanceCell.alphaMips`
  is true counts as named vegetation for coverage-preserving alpha mips,
  whatever the layer id is.
- Every rendered frame after `cullPlants()`:
  - refreshes the camera matrices;
  - forwards the preset, which is a no-op when unchanged, so `setQuality` stays
    untouched;
  - widens the frustum slack to 24 m while the opt-in planar pond is active;
  - calls `update(camera, renderer.domElement.height)`, so band distances
    follow the real focal length;
  - sets `shadowDirty` when a casting cell changed;
  - writes `data-instance-cell-*` attributes only when the selection changed.
- After the render, `observeFrame(renderer.info.render.calls,
  renderer.info.render.triangles)` lets the share follow measured headroom. A
  changed share, or a density gain that is still settling, requests one more
  frame. While the drawn triangles sit inside 84–100% of the share the gain
  does not move. Outside that band it moves at most 1% down or 0.5% up per
  update until the triangles are back inside 88–96%, so settling from full
  density to the floor takes about 100 frames, and recovering about 210.
- Both disposal paths release the view after export repairs. Neutral fill is
  already released by then and has restored the owned clones.

Quest (`preview-experience.ts`):

- Creates a `'quest'` view inside the staged setup, after foliage density,
  before neutral fill and **before the complete placement bounds are
  measured**, so hidden cells still count. Its release is registered with
  `own()`, and the handle is published only after the setup commits.
- Per frame in `update()`:
  - forwards the comfort tier;
  - calls `observeFrame` with the previous frame's counts, with `views = 2`
    while presenting;
  - while presenting, first calls three's public `xr.updateCamera(world.camera)`,
    so the XR camera holds this frame's viewer pose and stereo union frustum
    (`renderer.render` repeats the call), then selects with
    `renderer.xr.getCamera()`. Outside XR it selects with `world.camera`;
  - passes the canvas height, which three sizes to the eye buffer while
    presenting, so band distances follow the eye buffer's focal length.
- Adds a diagnostics entry.
- The `modelSetup` type line, `setComfort` and the staged return object are
  untouched, so this patch never collides with the ground patches.

## How a placement module connects (groundcover and understory work)

A layer is plain data: borrowed LOD parts plus layer-local matrices in
density-priority order. For example, inside the Desktop caller:

```ts
const instanceCellLayers: EaldholtInstanceCellLayer[] = [
  { id: 'woodland-floor-grass', kind: 'groundcover',
    lods: [[{ geometry: grassLod0, material: grassMaterial }], [{ geometry: grassLod1, material: grassMaterial }], [{ geometry: grassLod2, material: grassMaterial }]],
    matrices: applyEaldholtDensityOrder(placedMatrices, createEaldholtDensityOrder(placedMatrices, 0x1001)),
    density: { schema: 1, family: 'woodland-floor-grass-v1', components: 1, counts: { low, medium, high } } },
];
```

Rules the view enforces or assumes:

- **Matrices** are in the frame of the object the view is added to. Both
  callers add it to `model` (source metres), like woodland. The view reads
  the matrices while building and keeps no reference to them.
- **Order is priority.** Authored families keep their own order. New
  placements should use `createEaldholtDensityOrder` so every tier and density
  prefix is spatially uniform.
- **Tiers** use the `userData.crownfallFoliageDensity` schema, and
  `components` must equal the nearest LOD's part count. Untagged layers get a
  50/75/100% split. Tiers scale density **beyond the nearest band only**: the
  ground near the camera is never thinned by tier. Tiers also scale band
  distances (Desktop 0.85/1/1.4, Quest 0.85/1/1.2), so at the nominal
  1150 px focal length the full-density groundcover field ends at 12.2 m on
  Low and 20.1 m on High. Low also draws one LOD coarser (`tierLodBias`).
- **Band distances follow the real focal length.** A smaller drawing buffer
  or a wider field of view pulls every band in by nominal ÷ actual focal
  length: at 720 px and 58° (649.5 px) bands sit 1.77× nearer than at the
  nominal focal length. Plants keep the same projected size at each band
  edge.
- **Materials are slot constants.** Parts that share a material form one
  slot. Each slot has its own mesh per cell, carrying the view's patched clone
  of that material, assigned once and never reassigned. A LOD change swaps
  only the borrowed buffers inside the mesh's owned wrapper geometry.
  Consequences:
  - later passes (neutral fill, coverage mips, pond shore) keep their
    replacements;
  - every LOD's material is visible to `collectModel` at creation;
  - no program is compiled lazily on a band change.
- **LODs of one slot share attribute layouts**: the same attribute names and
  item sizes, and the same index presence. The view refuses mismatches. Derive
  LODs from the same source mesh (for example with meshoptimizer `simplify`,
  `Prune` and `simplifySloppy`), so a band change alters cost, never the plant.
- **Materials must be standard mesh materials** (Standard, Physical, Lambert,
  Phong, Basic, Toon or Matcap). The thinning patch needs their `common` and
  `begin_vertex` chunks. The reserved attribute name is `ealdholtCell`.
- **Geometry and materials are borrowed.** The view disposes only:
  - its instance and rank buffers;
  - its wrapper geometries, after stripping the borrowed buffers so only the
    owned rank attribute is released;
  - its owned material clones and depth materials.
- **Kinds and defaults** come from `EALDHOLT_INSTANCE_CELL_PROFILES`:
  `groundcover` (0.5 m nominal size), `understory` (1.2 m), `rock` (1.4 m,
  64 m cells), `debris` (0.9 m, 64 m cells) and `tree` (8 m, evaluation only).
  A layer may pass its own `rule`, `castShadow` or `alphaMips`.

## Coverage raster contract (for the ground module)

`createEaldholtInstanceCellCoverage(layerInputs, { profile, tier, cellMetres })`
returns, per kind, the ground fraction covered by footprints (instance
density times projected area, π/4 of each prototype's x/z box) on a 2–8 m
grid. The output follows the canopy field's conventions in `woodland-ground.ts`:

- data is row-major (row = z, column = x), 0–255;
- `frame` maps `position.xz` to texture coordinates;
- `reach[kind]` is the layer-local distance where that kind stops drawing, at
  the nominal focal length and tier scale 1.

Suggested use in a ground shader (demonstrated only in the review harness):

```glsl
float d = distance(localPosition, cellEye.xyz) * cellEye.w;   // cells' own effective distance (layer state)
vec3 w = cover.rgb * smoothstep(reach * 0.75, reach, vec3(d)) * strength;
albedo = mix(albedo, kindTone, w);                            // per kind
```

The ground module has not adopted this yet. Its owners should decide the
tones (for example the kit's mean linear albedo) and the strengths.

## Known limitations, stated plainly

- No layer exists yet: the Verdant Trail and Namaqualand kits are not
  integrated, so the in-village effect is unmeasured. All numbers come from
  the synthetic review terrain described in the evaluation, rendered with
  SwiftShader.
- Quest shares follow measured headroom with no floor. With today's Native
  candidate at 328k–451k triangles against a 250k budget, the share is
  **zero**, so cells build but draw nothing. They draw only once the
  candidate's sub-pixel source grass and flower actors are removed (the
  intended payment, which Codex or the lead must approve) or the scene
  otherwise comes under budget.
- Desktop shares follow headroom with a near-field floor. Base coverage (the
  mandatory near field plus every in-view root) may exceed the triangle share;
  the selector then reports `overShareTriangles` and never leaves a hole.
- The DEV-only pond-probe authoring capture uses the main camera's selection.
- Shadow casting cells are thinned in the depth pass too, by owned depth
  materials. The cached sun shadow map refreshes when a casting cell changes,
  but not for every small change in continuous thinning, so a fading shrub's
  shadow can lag by a few frames.
- `observeFrame` assumes non-multiview stereo while presenting (`views = 2`).
  With multiview the share is slightly underestimated, which errs safe.
- Quest selection now uses this frame's head pose, but the stale-plane margin
  stays at 20 source metres. Shrinking it waits for an IWER or headset
  head-turn check, which has not been run.

## Verification done (6 November 2026)

- `git apply --check` passes for each patch and for both together against the
  current tree.
- All four environment patches apply cleanly in three orders (ground first,
  streaming first, interleaved) to extracts of HEAD, giving byte-identical
  callers. ground-02 always follows ground-01, as the ground README requires.
- In a fresh scratch mirror of the tree with both streaming patches applied:
  - both app projects typecheck with zero errors (`tsc --noEmit -p`);
  - the Desktop legacy suite passes 137/137 and the Quest legacy suite
    176/176.
- With all four patches applied in the same mirror, both apps still typecheck
  with zero errors, and the suites pass 142/142 (Desktop) and 181/181 (Quest).
- `git apply -R` (ground 2, ground 1, then streaming 2, streaming 1) restores
  both callers byte for byte.
- Not done: no in-situ village render, because the private village is not in
  this container.
