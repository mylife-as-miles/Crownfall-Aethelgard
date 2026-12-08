# Ealdholt environment asset sources (November 2026)

*Working assessment, checked live on 6 November 2026, pending creator approval. Nothing here is integrated.*

The record is `shared/legacy/aethelgard/environment/asset-candidates.ts`: the frozen
`EALDHOLT_ASSET_CANDIDATE_MANIFEST`, checked by `validateAssetCandidates` and its colocated tests. This page
explains it. No asset file was downloaded into the repository. "Recommended" means licence-clean and on theme on
paper; it is not a render, a measurement or a headset check. Roles and verdicts are working placeholders, and
placement follows the creator's private map, never this page.

## Summary

- **Poly Haven, both collections: CC0, verified at the publisher.** Of their 30 assets, 6 recommended,
  13 conditional and 11 rejected. A Verdant Trail is the closer fit. Use Namaqualand only for rocks and flower
  accents, because it is arid scrub.
- **The five Hugging Face re-uploads: rejected.** Each stated licence matches its upstream source (CC BY 4.0, or
  permissive per-model licences for Menagerie) and each needs attribution, but none fits a clan steading: industrial
  props, retail furniture, clinical anatomy, robots and retail packaging.
- **codepawl/spume is a tool, not assets.** An Apache-2.0 offline GPU liquid solver: at most an offline reference
  bake, never a runtime dependency.
- **In use and unchanged:** `leafy_grass` (canonical grass), `stony_dirt_path` (earth) and `rock_surface` (rock).
  The handoff says the grass still reads too tan and flat. The repository does not record which Verdant Trail or
  Namaqualand files were downloaded privately earlier, so this page cannot say.

## Intake rules

1. **Originals stay outside the repository.** Keep downloads in a private intake folder, as
   `scripts/prepare-ealdholt-grass-ground.mjs` does, and commit only derived files, the licence text and provenance.
   CC0 allows redistribution, but every committed file is public.
2. **No live API at runtime.** The game never calls api.polyhaven.com. Intake scripts send a unique User-Agent, as
   the API terms require. Self-hosted CC0 copies need no credit; keep the courtesy "Powered by Poly Haven" line that
   the existing `SOURCES.md` files carry.
3. **Textures:** Desktop 1024 px and Quest 512 px, made from the 1k JPG set: colour (sRGB), OpenGL normal and ARM
   (linear), with source rows kept (`flipY = false`). The earth and rock set drops Quest data maps to 256 px; decide
   per material.
4. **Models:** start from the published 1k glTF. The final step is a pinned `gltfpack` with quantisation only
   (`KHR_mesh_quantization`), never `-c` or `-cc` for anything Quest loads, because IWSDK configures only Draco and
   KTX2 decoders (`docs/CODEX_HANDOFF.md` §7). Simplified Quest levels are allowed where they hold up
   (`docs/legacy/ENVIRONMENT_BRIEF.md`). Blended alpha becomes alpha-tested for Quest, and repeated props are instanced.
   Budgets: Quest at most 120 draws and 250k triangles in view; Desktop per preset in `docs/legacy/PERFORMANCE.md`.
   `gltfpack` is not installed in this repository; `meshoptimizer` 1.1.1 and `sharp` are dev dependencies.
5. **HDRIs:** the 1k `.hdr` for Desktop (about 1.5 to 1.7 MB each); a 512 px offline derivative, or the current
   procedural panorama, on Quest. Clamp the HDRI's sun so the directional key light stays the only sun.
6. **Provenance:** one `provenance.json` per set, shaped like `textures/provenance.json` and
   `textures/grass-leafy-v1/provenance.json` under `main game/public/assets/legacy/environment/aethelgard/`. Record the
   licence (SPDX id, official and legal-code URLs, SHA-256 of both pages), asset id, source URL, authors, info and files
   API URLs with SHA-256 of each response, every download (URL, bytes, MD5 checked against the files API, SHA-256),
   processing (tool versions and flags, triangles before and after, texture sizes) and every output file (name, size,
   bytes, SHA-256). Put `CC0-1.0.txt` and `SOURCES.md` beside it.
7. **Review:** every adoption gets a comparison capture against the current scene and the critic loop, with draws and
   triangles recorded. Emulator captures are not headset evidence.

## Plan by role

Triangle counts are those of the published 1k glTF (one mesh per variant, no LOD levels). They are source costs, not
in-scene costs.

### Meadow grass cover

Keep `leafy_grass`. Neither collection lists a grass ground material.

| Asset | Kind | Verdict | Plan |
| --- | --- | --- | --- |
| `shrub_01` | model | conditional | Sparse flowering clumps at meadow edges, Desktop first. One 156,012-triangle alpha-tested clump: Quest needs re-authored cards or a billboard. |
| `leipoldtia_schultzei` | model | conditional | Purple flower accents at mid and far distance only, after alpha-tested materials, heavy simplification and a comparison capture. |

### Shrubs and undergrowth

| Asset | Kind | Verdict | Plan |
| --- | --- | --- | --- |
| `shrub_02` | model | recommended | First intake for banks and woodland edges: four alpha-tested variants, 27,254 triangles in total, instanced. |
| `othonna_cerarioides` | model | rejected | Arid succulent silhouette. |
| `wild_rooibos_bush` | model | rejected | Desert scrub with blended materials. |
| `searsia_lucida` | model | rejected | Arid shrub, 377,192 triangles. |

### Trees and deadwood

The only tree in either collection is a desert aloe, so woodland trees stay as they are.

| Asset | Kind | Verdict | Plan |
| --- | --- | --- | --- |
| `dead_tree_trunk_02` | model | recommended | Fallen logs on the woodland floor and banks; a simplified Quest level (83,128 triangles is a third of the Quest budget). |
| `dry_branches_medium_01` | model | recommended | Woodpiles and forest-floor scatter, 16,803 triangles. |
| `root_cluster_02` | model | conditional | Desktop close-up dressing after a simplification check: 339,641 triangles in eight pieces. |
| `dead_quiver_branch_01` | model | rejected | Arid branch form. |
| `dry_quiver_leaf` | model | rejected | Desert leaf litter. |
| `quiver_tree_01` | model | rejected | Desert aloe silhouette. |
| `bark_debris_01` | model | rejected | Arid debris, 193,406 triangles. |
| `dead_quiver_trunk` | model | rejected | Arid bark. |

### Boulders and lichen rock

Keep `rock_surface` unless a comparison capture shows a better result.

| Asset | Kind | Verdict | Plan |
| --- | --- | --- | --- |
| `boulder_01` | model | recommended | Fieldstone and moraine boulders, instanced with a simplified Quest level: ten unsimplified copies would be 2.6 times the Quest budget. |
| `lichen_rock` | texture | recommended | Lichened surfaces for new crag and boulder work (2 m tile). |
| `rock_face_03` | texture | conditional | Only if a comparison capture beats `rock_surface`. |
| `rock_face` | texture | conditional | Crag variation only; its warm reddish hue reads arid. |
| `namaqualand_boulder_02` | model | conditional | Comparison capture beside lichened boulders first; warm layered sandstone. |
| `namaqualand_boulder_03` | model | conditional | As for Namaqualand Boulder 02. |
| `coastal_cliff_02` | model | conditional | Distant dressing after heavy simplification, only if the private map calls for a cliff (943,284 triangles). |
| `coastal_cliff_04` | model | conditional | As for Coastal Cliff 02 (1,537,926 triangles). |

### Ground and path materials

Keep `stony_dirt_path`. Neither collection lists a soil or path material; a new one would be a separate review of
the wider Poly Haven library.

### Riverbank sand and gravel

| Asset | Kind | Verdict | Plan |
| --- | --- | --- | --- |
| `coast_sand_01` | texture | recommended | Bank and shore strips at mid distance. A 15 m aerial tile, so add a finer detail map for close views. |
| `sand_rocks_small_01` | model | conditional | Gravel bars after heavy simplification, or an offline source for a baked bank texture (739,469 triangles). |

### Sky HDRIs

Today the sky and fill light come from an original procedural panorama with a separate directional sun
(`main game/src/legacy/aethelgard/village-view.ts`). Any HDRI is an atmosphere change for the creator to approve
after a comparison capture. The design sheet asks for a 14° sun from bearing 235° under a broken cloud ceiling, with
mist along the river. Sun estimates come from the brightest region of each 1600 × 800 preview: rough, not measured.

| Asset | Kind | Verdict | Sun estimate | Plan |
| --- | --- | --- | --- | --- |
| `kloofendal_28d_misty` | hdri | conditional | about 29° | Preferred trial: mist hides the horizon. Clamp its sun and watch for a warm bounce from its tan ground. |
| `klippad_dawn_2` | hdri | conditional | at the horizon | Closest broken cloud ceiling; its arid ground tints the light. |
| `kloofendal_overcast` | hdri | conditional | diffuse | Diffuse fill only: suburbs on its horizon must never show. |
| `kloofendal_48d_partly_cloudy` | hdri | rejected | about 48° | Midday sun, and suburban houses below the horizon. |
| `goegap_road` | hdri | rejected | about 7° | An asphalt road fills the lower hemisphere. |
| `rogland_moonlit_night` | hdri | rejected | night | The design sheet has no night state. |

## Licence risk by source

| Source | Stated licence | Upstream licence, and how it was checked | Non-commercial | Attribution | Other risks | Fit | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A Verdant Trail (Poly Haven) | CC0-1.0 | CC0-1.0: Poly Haven licence page and API terms | No | Not required | Live-API credit rule; preview renders are not CC0 | partial | recommended |
| Namaqualand (Poly Haven) | CC0-1.0 | CC0-1.0: as above | No | Not required | As above | partial (arid) | conditional |
| codepawl/simready-glb | CC-BY-4.0 | CC-BY-4.0: NVIDIA dataset card and tag; 2 of 2,595 per-asset licence files | No | NVIDIA SimReady | meshopt geometry and WebP textures need a Quest re-export | off-theme | rejected |
| codepawl/abo-glb | CC-BY-4.0 | CC-BY-4.0: official Amazon Berkeley Objects page | No | Amazon.com | Real branded products | off-theme | rejected |
| codepawl/ct-anatomy-glb | CC-BY-4.0 | CC-BY-4.0: TotalSegmentator v2.0.1 Zenodo record | No | Wasserthal et al., University Hospital Basel | Anatomy of real, de-identified patients | off-theme | rejected |
| codepawl/menagerie-glb | other (per model) | Per model: all 79 match the upstream licence texts at Menagerie commit b0655057 (Apache-2.0 35, BSD-3-Clause 25, MIT 14, BSD-2-Clause 4, BSD-3-Clause-Clear 1) | No | Each model's notice | Trademarks; four upstream folders mix two licences | off-theme | rejected |
| codepawl/scanned-objects-glb | CC-BY-4.0 | CC-BY-4.0: Gazebo Fuel lists all 1,033 Google Research models as CC BY 4.0 | No | Google Research | Brands and logos on packaging | off-theme | rejected |
| codepawl/spume | Apache-2.0 | Apache-2.0: LICENSE at commit fe0d277f; the README states the code is original | No | Notice if its code is redistributed | Needs an NVIDIA GPU; one mesh per frame | not an asset | conditional |

No source showed a licence mismatch or non-commercial terms. The real risks are attribution, trademarks, sensitive
data, file formats and fit. Every codepawl GLB uses `EXT_meshopt_compression`, which Quest's loader is not set up for.

## Verified live on 6 November 2026

- Poly Haven `/collections` lists both ids with 15 assets each; the manifest records both lists in API order.
- Poly Haven `/info` and `/files` for all 30 assets, and the 1k glTF JSON (not its binary) of all 20 models, for
  triangle counts and alpha modes. The manifest's names, authors and facts were machine-checked against these responses.
- The Poly Haven licence page ("Our assets are all licensed as CC0") and its API terms.
- The previews of the five daytime HDRIs (1600 × 800), viewed in a scratch folder and not kept.
- Hugging Face API metadata, revision ids and dataset cards for all five datasets.
- Upstream terms: the nvidia/simready-assets card and two per-asset licence files; the official Amazon Berkeley
  Objects page; the TotalSegmentator v2.0.1 Zenodo record; the Gazebo Fuel licence field of all 1,033 Google Research
  models; the MuJoCo Menagerie root LICENSE at the converted commit, compared with all 79 rows.
- spume's README, LICENSE and `pyproject.toml` at commit fe0d277f, and NVIDIA Warp's licence metadata on PyPI.

## Not verified

- No texture, mesh or HDR bytes were downloaded, so no MD5 was checked and no image or geometry was inspected beyond
  the glTF JSON.
- Nothing was rendered, measured, loaded in either app or tried on a headset.
- Which Verdant Trail and Namaqualand files were downloaded privately before; the collections' downloadable scene files.
- SimReady's other 2,593 per-asset licence files; Amazon Berkeley Objects' per-model terms; the codepawl GLB files
  themselves (format claims come from their cards).
- spume was not run, because no NVIDIA GPU is available here; its timings are the README's.
- The night HDRI's preview. No legal review of trademarks or design rights.

## Open questions for the creator

1. Approve the working licence policy: CC0, and CC BY 4.0 with its credit recorded, may be recommended; nothing
   non-commercial, per-model or unverified.
2. Should the sky move from the original procedural panorama to an HDRI? `kloofendal_28d_misty` is the preferred trial.
3. Is selective Namaqualand use (rocks and flower accents) acceptable, given its arid character?
4. Do the coastal cliffs or shore assets belong anywhere on the private map's coastal inlet?
5. Which Verdant Trail and Namaqualand files were downloaded privately, and should they follow this assessment?
6. Is baked splash water worth an offline spume trial, given its NVIDIA-only workflow?
