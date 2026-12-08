# Wyrdmark cluster-LOD trial (three-nanite): notes

S = /tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad

## HANDOFF STATE 2026-11-17 00:19 UTC

Work was stopped by the coordinator before the capability was built. What exists is one measured trial of the
UNMODIFIED library on the game's three, a design, and vendored source copies. Nothing is wired into the game.

- Worktree: `$S/wyrdmark-clod-wt`, branch `wyrdmark-clod`, HEAD `158be7f754f6bdabbd4fc5fa0683354604ca3bbe`
  (WIP commit on top of 6f8be1e). Working tree clean. Never pushed.
- Dev server (port 5351) stopped. No build, bake or capture is running.
- Scratch: `$S/wyrdmark-clod/` is 69 MB (33 MB of it is the downloaded coast_rocks_05 scan).

### The brief's questions

| Question | Status | Evidence |
|---|---|---|
| Does the runtime work on three 0.185.1 as is? | **MEASURED: yes** | Byte copy of `src/clod.js` (sha256 f4395a27...) on `THREE.REVISION` 185 in headless Chromium/SwiftShader, 1920x1080: 100 instances of boulder_01 (6.61 M source triangles) at 4 px drew 794,040 triangles in 2 draw calls (1 batch + 1 ground), no page errors, `gl.getError()` 0. Frame: `$S/wyrdmark-clod/evidence/trial/upstream_mode_clod_count_100_px_4.jpg`. No three upgrade is needed. |
| Smallest patch for 0.185.1 | **MEASURED: one property** | Unpatched, the renderer asks for the material's program again every frame (1.0 program fetches per frame): `WebGLRenderer.js` r185 line 2412 tests `object.colorTexture !== null` and `ClodBatch` leaves it undefined. With `batch.colorTexture = null` it fetches once (0.2 per frame over 5 frames). It can be set in a subclass, so the vendored file can stay untouched. The cost of the refetch itself was not isolated (lost in SwiftShader's render time). |
| meshoptimizer version for the preprocessor | **PARTLY MEASURED** | The repo's 1.1.1 simplifier has no `ErrorClamped` flag (grep of `meshopt_simplifier.js`), which `build.js` passes. 1.3.0 installed in `$S/wyrdmark-clod/tools/node_modules` (never in the repo); unmodified `build.js` ran against it. NOT TESTED: running on 1.1.1 with that flag removed. |
| Preprocessor result | **MEASURED, one asset only** | boulder_01 (Poly Haven CC0, 66,122 triangles in the glTF although the site lists 123,976): 1,079 clusters, 83 groups, 10 levels, DAG 0.5 s, whole run 0.8 s, `.bin` 4,005,820 bytes (includes the four discrete LODs we do not need), 67,042 DAG vertices, meshopt-codec estimate 1.14 MB vertices + 0.62 MB indices. Crack test: no extra open edges in 35 cuts, 0 monotonicity violations. coast_rocks_05 (22 MB of geometry, the one truly dense scan) was downloaded but NOT built. |
| WEBGL_multi_draw on SwiftShader | **MEASURED: present** | `renderer.extensions.get('WEBGL_multi_draw')` is truthy and the multi-draw path drew correctly. Frame costs below. |
| Without the extension (Firefox) | **PARTLY MEASURED (simulated)** | Hiding the extension from three in Chromium (`nomd=1`): same picture, 6,441 draw calls instead of 2 (budget is under 350), 544 ms against 532 ms on SwiftShader. Not run in Firefox. An earlier attempt with the Chrome flag `--disable-gl-extensions=GL_ANGLE_multi_draw` gave a meaningless 1 ms render and is discarded. The fixed-LOD fallback is designed, not built. |
| Baked per-vertex lighting | **NOT TESTED (design only)** | No prototype, no side-by-side. Read from `build.js`: every level indexes the SOURCE vertices (edge collapse and the vertex-clustering fallback pick existing vertices; the file only permutes them), so a per-vertex attribute needs no simplifier support. See "Design" below. |
| Material hooks on the BatchedMesh path | **NOT TESTED** | Only a stock `MeshStandardMaterial` was run. Reasoned from `materials.ts` and three's shader chunks: `onBeforeCompile` will run for the batching program and the chunks it patches exist there, but `vWy` is computed without `batchingMatrix` (world-position variation and floor grime would use model space), and per-instance `gi`/`gd` as `InstancedBufferAttribute` cannot work with multi-draw. |
| Shadows | **PARTLY MEASURED** | With a shadow-casting directional light in the trial page, triangles doubled (794,040 to 1,588,078, 3 calls, 1,045 ms against 521 ms). NOT TESTED in the stage, where the key's shadow map is rendered once (`shadowMap.autoUpdate = false`), so it would freeze whatever cut was current, culled to that camera. |
| Popping at 4 to 8 px | **NOT TESTED** | No motion captures were made. |
| Budgets (graveyard 1.7 M, cathedral 0.9 M) | **NOT TESTED** | Nothing was rendered in the stage. |

### Trial numbers (all MEASURED)

Headless Chromium, SwiftShader (no GPU), 1920x1080, median of 5 frames of select + render + one-pixel readPixels.
Stock `MeshStandardMaterial`, hemisphere + directional light, no post, 100 instances of boulder_01 unless noted.
SwiftShader times say little about a real GPU; the triangle and draw counts are the transferable part.

| Mode | Triangles | Draw calls | Select ms | Render ms |
|---|---|---|---|---|
| Cluster LOD, 4 px | 794,040 | 2 | 1.5 | 521 |
| Cluster LOD, 8 px | 670,682 | 2 | 0.8 | 513 |
| Cluster LOD, budget 300k | 300,320 (effective error 22.3 px) | 2 | 3.7 | 345 |
| Library's discrete LODs, 4 px | 1,226,311 | 4 | 0.4 | 642 |
| Full meshes (instances in view) | 3,768,956 | 2 | 0.2 | 1,317 |
| Cluster LOD, 4 px, with shadow pass | 1,588,078 | 3 | 3.1 | 1,045 |
| Cluster LOD, 4 px, no multi-draw (simulated) | 794,040 | 6,441 | 0.7 | 544 |
| One boulder close up, cluster LOD 4 px | 44,172 | 2 | 0.7 | 149 |
| One boulder close up, full mesh | 66,124 | 2 | 0.1 | 135 |

First-frame selection was 17.9 ms (JIT warm-up); 6,440 clusters were selected at 4 px.
Going from 4 px to 8 px saved only 16% of triangles here, and one close boulder gains nothing (44k against 66k,
slower on SwiftShader): Poly Haven's ordinary scans are too light for this to pay.

### What exists

In the worktree (committed, HEAD 158be7f), all under `shared/story/wyrdmark/clod/vendor/`:
- `three-nanite-clod.js`: byte copy of the library's `src/clod.js`.
- `three-nanite-build.js`: byte copy of `src/build.js`. It still imports `node:fs`, `node:child_process` and a
  bare `meshoptimizer`, and re-exports from `./inspect.js`, which was NOT copied: it does not run from there as is.
- `LICENSE.three-nanite`: the MIT notice.
Nothing imports these. No kit API, no runtime hook, no fallback, no tool script, no test scene, no tests, no `.d.ts`.
The origin line is in the commit message, not yet in the files. `tsc -b` and the wyrdmark tests were NOT run
(no TypeScript changed).

In scratch (`$S/wyrdmark-clod/`):
- `vite.clod.config.ts`: dev config for this worktree; also serves `probe/` at `/clod-probe/`.
- `probe/index.html`, `probe/probe.js`, `probe/clod.upstream.js` (byte copy of the runtime), `probe/data/boulder_01.{bin,json}`.
- `tools/`: `package.json` + `node_modules/meshoptimizer` 1.3.0, `upstream/src/{build,inspect}.js` (byte copies),
  `upstream-build.mjs`, `gltf2glb.mjs`, `probe-run.mjs`, `fetch_models.py` (copy of the graveyard agent's, with a generic user agent).
- `raw/coast_rocks_05/` + `raw_manifest.json`: Poly Haven CC0, author Rob Tuytel (from the Poly Haven API, in the
  manifest), 2k textures, URLs and SHA-256 recorded. Not built, not yet in any SOURCES.md.
- `work/boulder_01.glb`, `work/thumbs/` (candidate thumbnails), `evidence/trial/` (one frame).
Nothing was written under `$S/wyrdmark-env/assets-public/`.

Scans already on disk that the zones want: `$S/wyrdmark-graveyard/intake/raw/` has boulder_01, gothic_statue (27,739
triangles; the cathedral ships it at 7,000), rock_07, rock_09, stone_01, rock_moss_set_01/02, namaqualand_stones_01.
Poly Haven has no dense statue scan; its dense models are rock formations (coast_rocks_*, sand_rocks_small_01).

### Commands

```bash
S=/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad
# dev server (background, outside any flock)
cd "$S/wyrdmark-clod-wt/main game" && npx vite --config $S/wyrdmark-clod/vite.clod.config.ts --port 5351 --strictPort --host 127.0.0.1
# glTF -> GLB, then the unmodified preprocessor (build + crack test + triangles by distance)
cd $S/wyrdmark-clod && node tools/gltf2glb.mjs $S/wyrdmark-graveyard/intake/raw/boulder_01/boulder_01.gltf work/boulder_01.glb
cd $S/wyrdmark-clod/tools && node upstream-build.mjs ../work/boulder_01.glb ../probe/data boulder_01
# trial page under SwiftShader (takes the capture lock itself); one JSON line per query
cd $S/wyrdmark-clod && node tools/probe-run.mjs --out evidence/trial/upstream_%.jpg "mode=clod&count=100&px=4"
#   query: mode=clod|lod|full  count  px  budget  shadow=1  patch=1 (colorTexture=null)  nomd=1 (hide multi-draw)
#          debug=1|2 (cluster / level colours)  cx,cy,cz (camera)  asset=<name in probe/data>
# another scan with provenance
python3 -I tools/fetch_models.py <polyhaven_id>:2k
```

### Design worked out but not built (so the next agent need not rederive it)

- **Keep the vendored runtime untouched; do everything in a subclass.** `colorTexture = null`; an un-culled batch
  (needed where a planar mirror reflects things outside the main frustum) by writing always-pass planes in an
  overridden `prepare()`; a fixed "rest" cut swapped in from `onBeforeShadow`/`onAfterShadow` so the once-rendered
  key shadow does not depend on the camera. `finishHierarchy` is not exported, so asset construction from our own
  file needs those 12 lines reimplemented.
- **One file per asset, a superset of the existing model pack (`.wygm`).** Base arrays = all DAG vertices plus the
  index of one fixed uniform-error cut, so `decodeModelPack` reads it as an ordinary model; cluster indices and
  hierarchy follow. Zones list it in `models`; the stage loader and `bake.ts` need no change. The one extra line
  outside kit.ts would be `kit.packs = models;` in `index.ts` `buildWyrdmark` (raw bytes for the clod sections).
- **`kit.clod(path, surface, matrices, opts)` emits ordinary objects from `assemble`**, tagged `userData.clod`,
  so the bake and any renderer without the hook see plain meshes:
  - light "vertex" (default, hero placements): one `Mesh` per placement over the full vertex buffer with the FINEST
    index. The bake then stores gi/gd for every DAG vertex against the finest triangles (baking fine vertices
    against a coarse occluder would put samples under the surface). Cost: bake samples and BVH grow with the full
    vertex count per placement, and 24 bytes per vertex per placement at run time.
  - light "probe" (scatter): one `InstancedMesh` of a compacted fixed cut with `giInstanced`, exactly like
    `kit.instances`; the hook packs the per-instance gi/gd into a small float texture read through
    `getIndirectIndex(gl_DrawID)`.
- **Desktop hook (`main game/src/story/wyrdmark/clod.ts`)**: after the bake is applied, replace tagged objects by
  batches where `WEBGL_multi_draw` exists, else swap the "vertex" meshes' index to the fixed cut. Materials: a
  derived clone per base material whose `onBeforeCompile` calls the base hook and then, under `USE_BATCHING`,
  recomputes `vWy` with `batchingMatrix` (insert before `#include <worldpos_vertex>`), reads probes, and adds the
  cluster debug colours at the `// wyrdmark:albedo` marker. Expected stage.ts wiring: import, a `clod` field,
  `adopt` after the bakes are awaited in `load()`, `select` at the top of `render()` before the zones' `frame`
  hooks, `dispose`. Nothing needed in zone-hooks.ts.
- **Test scene**: needs a zone that is built only when named (so it never enters the real bake). That takes a few
  lines in `index.ts` beyond the brief's list; keep it as a separate commit the lead can drop.

### Next three steps

1. Build the pack format, `kit.clod` and the `assemble` output in `shared/story/wyrdmark/clod/` with node tests
   (round trip, uniform cut, crack test, selector near/far/budget, and "no clod used = no change").
   Adapt `three-nanite-build.js` into a tool that reads `.gltf`, flips v like `model_pack.mjs`, and writes the pack.
2. Write the desktop hook and render boulder_01 through the real stage materials: this settles the material-hook
   question and the 0.185.1 question in our pipeline, not just with a stock material.
3. Bake a test zone and make the evidence: plain decimated mesh against cluster LOD at 8 px and at a budget, close
   and far, cluster colours, the lighting side-by-side (vertex bake, probe, ordinary baked mesh), a slow dolly for
   popping, and build coast_rocks_05 for size and build-time numbers.

### Recommendation so far (PROVISIONAL: rests on one asset, a stock material and no GPU)

- The library runs on our three without an upgrade, so adoption is technically open.
- It is unlikely to help the budgets with the scans available. Poly Haven's ordinary scans are 20k to 70k
  triangles; the cathedral ships its statue at 7,000 of 27,739, and a single boulder close up drew 44,172
  triangles through cluster LOD at 4 px (66,122 at full density). It can only pay for a few genuinely dense hero
  scans seen from near and far (coast_rocks_05 class). ESTIMATE, not measured: such a scan would be tens of MB
  uncompressed (the library reports 67 MB for 1.9 M triangles) against a 100 MB total budget.
- More likely useful: the preprocessor as an offline decimator and LOD maker for the existing model-pack route.
- Unknown until measured: whether the baked-light answer looks right, popping, and the cost inside the stage.
- Do not use it for anything in the shadow-casting key's range without the fixed shadow cut, nor on Firefox
  without the fallback.
