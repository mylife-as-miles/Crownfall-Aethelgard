# Bounded authored woodland source

This integration reuses Elderbloom's already released, complete
`SM_BlackAlder_Forest_05_PP3_ExteriorPrototype` and, on Desktop, the complete
`SM_BlackAlder_Forest_01` for small qualified cohorts near House Ealdholt.
It changes renderer ownership and source fidelity; it does not
change the regional world, saved source bindings, navigation, settlement,
waterways, actor coordinates, yaw, scale, or the existing 56,287-tree population.

The procedural branch-spray cards are still the source for other trees and
shrubs. This is a bounded improvement to nearby medium/mature broadleaf art, not a claim
that the entire forest has new art or that the environment has reached 9/10.

## Source and qualification

`river-woodland.ts` exposes the complete hidden family it already qualified.
`realistic-tree-source.ts` snapshots borrowed geometry, frames and PBR materials
before clone-owned lighting or HLOD is installed. The source geometry, textures,
material parameters and existing instances remain immutable. Source triangles
and wood roots are measured from referenced indices, independently of visual
instance counts and draw ranges.

Only these exact released identities are considered; a complete-family check is
also required:

| Profile | SHA-256 |
| --- | --- |
| Desktop | `3b02834505642a5a9e7535e92812df8e565b99005e9921d41be83be4f5da3b28` |
| Quest | `71ed6b23e363e26369164aec387d68e6178850a861eadd8d9b5482f1e50f8e67` |

The complete source has 9,883 triangles, three PBR components, masked foliage,
normal/AO/ORM/specular maps, tangents and three UV sets. Its raw height is
11.086 m and measured wood-foot radius is 0.301 m. Uniform normalization fits
inside the existing mature oak variant's height, crown and wood-foot bounds;
the scale-one, unburied prototype is measured separately from actual placed
actors. That static measurement alone does not establish walking clearance.
Conifers, juvenile trees and other broadleaf variants retain their original art.

The Desktop binary also contains the complete 58,411-triangle `Forest_01`:
3,941 wood, 3,999 decoration and 50,471 foliage triangles. It has the same authored
PBR roles, tangents and UV sets. All original component matrices are checked for
every source actor before reusing canonical mesh-local identity frames. The
uniform medium-slot fit has height 14.706062 m, conservative crown radius
4.439223 m and measured wood-foot radius 0.366314 m, inside the unchanged
`tree-oak-1` envelope. These are Black Alder presentation sources; the reuse does
not establish a new botanical species or change the placement's gameplay data.

The worker retains at most 128 source promotions in total within 180 m of the village
footprint. It checks the replacement wood-foot ring against actual terrain at
**each original actor Y**, rejecting exposed feet, unsupported terrain, steep
slopes and excessive trunk burial. A second one-time worker check clips actual
nonfoliage triangles against terrain triangles and their `[ground, ground+3.5m]`
slabs, using each original actor scale, yaw and burial. Edge intersections are
measured, not only source vertices or a centre-height slab. A verified radial
overflow or uncertain overlapping support keeps that actor on its original
regional visual. Both presenters require the exact walking-guard version before
claiming actors or requesting source captures; missing or unknown proofs retain
the original fallback. No terrain, tree or collision geometry is edited. This
evaluation runs after the existing
placement stream, without consuming its random numbers or changing its version.
The original placements, rocks, shrubs, grass, cells and landmarks remain exact.

Native requires an already verified source identity from its resident or
population model input. The exact Quest release currently contains only the
ordinary 525-triangle family (180 bark, 200 canopy, 145 decoration), with no
qualified hidden complete prototype. Native therefore retains its existing
forest source and complete 32 MiB regional derivative pool. The separate Native
adapter, budgets and lifecycle are tested, but no Native complete-source visual
coverage is claimed. An unverified model also retains the existing source.

## Rendering and lifetime

`realistic-regional-woodland.ts` coordinates the source-specific presentations
with one weighted detail allocator and one complete-source resource pool.
Without a nearby Forest01 candidate, Desktop retains up to eight PP3 detail
leases. With one, it allows at most one Forest01 plus two PP3 models:
`58,411 + 2 × 9,883 = 78,177`, below the existing 79,064 full-source triangle cap.
Pending, displayed and retiring models remain charged until their GPU fence
finishes; a new heavy model cannot overlap six retiring PP3 models above that
cap. Native keeps its separate three-PP3 limit and does not acquire Forest01.
Other selected actors use batched eight-view full-tree and overhead crown
captures from their **same complete source**. Nearby trees use the existing four-level HLOD:
original 3D, simplified 3D, sixteen-view canopy with branches, eight-view full
capture. Original tree matrices compose with an owned normalization frame; no
source vertices or actor records move.

The new source is admitted only after full and overhead captures compile.
Failure preserves original regional ownership. The fixed cohort does not change
source when moving the camera. Prepared detailed leases fade inside `[0,s]`;
their matching outer captures occupy `[s,1]`. The elevation transition subdivides
that outer range rather than overwriting it. Pending HLOD keeps its complete
same-source outer capture until all four levels are available.

When a complete source qualifies, resource limits stay inside the existing
regional forest derivative budgets:

| Renderer | Existing source pool | Complete-source pool | Combined maximum |
| --- | ---: | ---: | ---: |
| Desktop | 80 MiB | 16 MiB | 96 MiB |
| Native | 24 MiB | 8 MiB | 32 MiB |

Separately enabled scanned undergrowth reserves its 8 MiB Desktop / 4 MiB Native
from the existing-source column; it is not added to the combined maximum.
Both tree families share the one 16 MiB Desktop pool. Each capture retains its
actual released model SHA-256, source family, generator version and backend
identity. Existing PP3 namespaces and static-GI identities remain unchanged;
Forest01 has its own namespace. Captures include source material and
geometry content identities; procedural and authored atlases cannot share a stale
entry. Time of day does not create a new static capture identity.

The owner removes retired draws immediately and disposes its instance wrappers,
owned planes/materials and derivative pool after the preparation queue is idle and an asynchronous WebGL fence
confirms previous world draws have completed. Unsignalled fences retain
resources while polling without blocking input. Detailed, preparing and
retiring leases all count against the same resident limit. Shared-pool lease
releases also await preparation completion and the world GPU fence, so another
family's trim cannot retire a resource still used by an old compiler or draw.
A ready L2 geometry candidate rejected before any draw or compile uses the
explicit unsubmitted-release path immediately, so streaming cannot pin unused
geometry behind an unrelated retirement fence. Borrowed GLB geometry, textures and materials are never disposed by it.

## Diagnostics and verification

`regionalForest.stats.realisticTrees` exposes qualification, root rejection,
source SHA, cohort, walking rejection/uncertainty counts and guard version, detail/preparation counts, source triangle cap, memory budget,
LOD counts and fallback errors. The existing forest statistics keep the complete
regional actor count. Nested `pp3`, `forest01` and `budget` records distinguish
family readiness, exact costs and the combined pending/live/retiring allowance;
`resourcePool` reports the shared derived-resource residency and cache counters.
Maximum full-source 3D cost is 79,064 triangles Desktop or
29,649 Native. Adjacent 3D levels overlap during dither transitions; the
conservative transition diagnostic allows twice that source cost plus the
small billboard quads. These are triangle limits, not measured frame times.

Focused tests cover source completeness, unreferenced vertices, visual-count
independence, PBR ownership, root/support/envelope rejection, stable regional
buffers, source-specific cache identities, bounded detailed residency, matching
source captures, complementary fades and fenced disposal/fallback.

Private source checks use the original released GLBs without decoding images or
rendering another world:

```sh
node main-game-vr/node_modules/tsx/dist/cli.mjs \
  scripts/environment/verify-realistic-tree-source.mts desktop PRIVATE_DESKTOP_GLB
node main-game-vr/node_modules/tsx/dist/cli.mjs \
  scripts/environment/verify-realistic-tree-source.mts quest PRIVATE_QUEST_GLB
```

The tool verifies raw JSON PBR roles, loads an in-memory CPU-only parsing copy,
then invokes the actual valley/coast/outer/woodland/far and regional generators.
Empty CPU texture handles verify presence after raw references have been checked;
no images are decoded, no screenshots are made and no assets or saves are written.
The initial root-only check found 123 candidates and six root mismatches. A
subsequent exact terrain-relative audit found 96 of those 123 had actual wood
outside the old reserved radius within the walking interval. This supersedes the
initial clearance claim; the original captures remain historical evidence.
The actor guard now retains exactly 27 complete-source promotions and leaves
all 96 rejected actors on their original mature-oak source, with zero uncertain
holds on this dataset. All 56,287 tree and 8,192 shrub records remain identical:
placement SHA-256 `5fcdab79eb7e5d474d29326dee0ee7b4d8740584a5f4465a6d1fbc48f239c133`.

The preserved actual inputs can be replayed without rebuilding a world:

```sh
node main-game-vr/node_modules/tsx/dist/cli.mjs \
  scripts/environment/verify-realistic-tree-walking.mts \
  PRIVATE_DESKTOP_GLB PRIVATE_ACTUAL123_AUDIT_JSON
```

The replay verifies every preserved input hash, the exact 27 retained IDs, all
96 rejected witnesses, unchanged placement bytes and availability of every
original fallback family. The guard uses 445 full-source nonfoliage triangles
capable of exceeding the reservation; all other wood is already enclosed by
that radius. It is worker qualification, not per-frame world reconstruction.
The unburied prototype radius (1.402624 m) remains a source measurement, not a
terrain-relative clearance certificate. Capture geometry, materials and cache
identities are unchanged. This is not a new navigation or device certificate.
Quest verification records `held-missing-complete-prototype` with the exact
525-triangle source limitation; it does not relabel that family as the Desktop
9,883-triangle source or transplant the Desktop binary.

The second source has its own read-only exact-source replay:

```sh
node main-game-vr/node_modules/tsx/dist/cli.mjs \
  scripts/environment/verify-forest01-tree-source.mts \
  PRIVATE_DESKTOP_GLB PRIVATE_ACTUAL123_AUDIT_JSON
```

On that preserved input graph, Forest01 has 185 existing medium-tree candidates:
178 pass, seven fail root contact, and none fail or become uncertain in the exact
terrain-relative walking guard. Its guard payload contains 346 relevant wood
triangles. The fixed cohort retains the original 27 PP3 IDs and the first 101
safe Forest01 IDs; 77 further safe actors retain original source visuals under
the shared 128 limit. All retained, rejected and cap-held IDs are reported, and
the actor-buffer hash above remains exact. The production replay loads the real
original geometry, verifies raw PBR references and original fallback availability,
then reads preserved terrain arrays without rebuilding another world.

Numerical projection from the recorded Riverside camera finds 33 safe Forest01
frustum candidates, 25 within the 100 m detail reach; all 25 occur within the
retained 101. The nearest source-AABB distances are 4.09, 8.32 and 16.90 m.
This uses the verified identity Desktop model root, 64-degree vertical FOV and
1.6 aspect. It measures no rendered occlusion, motion or visual improvement and
does not claim that a separate live input graph has identical candidate counts.

Actual Crownfall visual review, GPU frame-time measurements, shader/sampler
validation in the running world and physical Quest validation remain separate
acceptance checks. CPU fixtures and a successful build do not establish them.


## Development capture provenance

Before a costly development capture, verify the code actually served by Vite:

```sh
node main-game-vr/node_modules/tsx/dist/cli.mjs \
  scripts/environment/verify-served-world-worker.mts \
  --url http://127.0.0.1:4191 --repo PATH_TO_SERVED_CHECKOUT
```

The preflight follows the caller's actual worker URL and that worker's shared
layout import, including its query string. It compares all three inline source
maps' `sourcesContent` bytes with the current files, recording response and source
SHA-256 values. Feature-name strings alone do not establish a fresh transform.
Missing maps or differing source bytes fail the check. `--app native` selects the
Native adapter's expected files for a separately running Native dev server.

An actual capture exposed a stale outside-root shared-layout transform while
its newly served caller already contained both source descriptors. The worker
handler already spread the entire input correctly; no runtime forwarding change
was needed. Restarting the owned dev server restored matching served source
bytes without clearing profiles, saves, environment settings or derived caches.
Perform this check before loading the capture page. It verifies server-source
provenance, not which code a browser has evaluated, visual readiness or device
performance. The actual-handler regression also exercises structured-clone field
transport and unchanged placement, profile, transfer and terrain output in both
adapters.
