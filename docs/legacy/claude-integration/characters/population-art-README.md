# Ealdholt population art: what all 100 residents are drawn with

*Claude's character-art branch, 7 November 2026. Working placeholder: role labels only, no names, history or private
canon. NOT WIRED: nothing here edits `resident-actors.ts`, `household-*.ts`, `people-life*.ts`, `route-presentation.ts`,
`village-view.ts` or `preview-experience.ts`. Simulation depth, presence decisions and the crowd adapters are described in
`population-README.md`; art decisions and budgets in `docs/legacy/characters/EALDHOLT_POPULATION_ART.md` (section 13 has
the measured figures of the full build).*

## What is published

All 96 crowd residents of `shared/legacy/aethelgard/characters/village-population.ts` are built and published in
`main game/public/assets/legacy/environment/aethelgard/characters/crowd-v1/residents/` (one GLB and one JSON each), beside
the six archetype clip libraries (`clips/`, motion builder) and the seven prop kits (`props/`). The four smithy residents
keep their household sets (`village-smith-v1`, `smithy-spinner-v1`, `smithy-child-v1`, `smithy-elder-v1`). Every one of
the 100 residents is therefore drawable today.

## The registry: `village-population-art.ts`

`shared/legacy/aethelgard/characters/village-population-art.ts` (pure, ES2020, no three/DOM/timers/randomness) gives one
typed entry per resident; its data, `village-population-art-data.ts`, is GENERATED from the published files by
`scripts/characters/population_art_registry.ts` (do not edit it by hand; `--check` reports a stale file).

| Field | Meaning |
| --- | --- |
| `kind`, `set` | `crowd` (`crowd-v1`) or `existing-set` (the smithy household sets) |
| `levels[]` | published files with path (relative to the legacy environment asset root, like `householdArtFolder`), bytes, SHA-256, triangles, head triangles, materials, joints, morph targets, atlas; crowd residents have one `crowd` level for desktop and Quest |
| `placementScale`, `statureMetres` | pass `placementScale` as the actor placement scale (crowd: stature on the shared archetype skeleton; household sets: 1) |
| `clipLibrary` | the archetype's clips-only GLB (path, bytes, SHA-256); null for household sets, whose clips are in their files |
| `motions` | idle, walk and talk clip names, the playback-rate variation, the role loops; every name is a clip of the library |
| `props[]` | id, socket, kit, kit GLB path and node (`prop_<id>`), and `rest` (below) |
| `face` | tier (`joints-only` for crowd, `morph-and-joints` for the sets) and the lid and jaw calibration |
| `envelopeMarginMetres`, `jointResidualCm` | crowd only: rest-pose margin estimate, body-joint distance from the archetype skeleton |

Helpers: `getPopulationArt(id)`, `populationArtLevel(entry, platform, desktopLevel?)` (crowd: its one file; sets: `quest`
on Quest, `desktop-lod1` by default on desktop; the smithy sets' distance choice stays `selectHouseholdArtLevels`),
`populationArtByLibrary()` (residents per shared library, to load each library once) and `validatePopulationArt()`
(registry against the population: counts, groups, tiers, households, archetypes, crowd files and budgets, motions,
props). `VILLAGE_POPULATION_ART_TOTALS` carries the measured committed size.

The registry and `crowd-binding.ts` (the runtime builder's resident JSON parser) read the same published facts; the
registry needs no fetch to know a resident's files, library and props, which helps prefetching and budget checks.

### Worn props at rest (new contract field)

Props on the `hips` socket (keys, quiver, satchel, seed bag, sheathed sword, sickle, wax tablet) and the `back` socket
(round shield, osier bundle) have no clip that places them while a resident idles, talks or walks, yet they are what makes
a guard, archer or farmer read at isometric distance. `props[i].rest = { bone, matrix }` gives their rest attachment:
`bone` is `hips` or `spine_03`, `matrix` a bone-local, column-major glTF matrix, exactly like a clip's `kitMatrix`.
It is measured per resident by the generator from the resident's own bind-pose mesh (belt and back surfaces with garments,
arm vertices excluded by skin weight) against the shared skeleton; the seed bag reuses the sowing loop's hang. Attach a
clone of the kit node to the bone with that matrix whenever no playing clip lists the same prop (a clip's grip wins), and
hide it while such a clip plays. Hand, both-hands, shoulder and workplace props have `rest: null`: they appear only in the
clips that hold them (manifest `kitMatrix`) or as scene props at the work place (manifest `workplace[].positionGltf`).

```ts
const art = getPopulationArt(id)!;
for (const p of art.props) if (p.rest && !clipProps.has(p.id)) {
  const node = (await kit(p.file)).scene.getObjectByName(p.node)!.clone(true);
  node.matrixAutoUpdate = false; node.matrix.fromArray(p.rest.matrix);
  actorModel.getObjectByName(p.rest.bone)!.add(node);       // inside the scaled actor, so placementScale applies
}
```

### Parts, goods and carry goods (art fixer, 8 November)

Three more registry prop fields; the kit side is built and published, the grips and the adapters' use of them are the
motion and runtime fixer's (see the hand-over in the art fixer's evidence ledger).

| Field | Meaning | Props |
| --- | --- | --- |
| `parts` | node per part (`prop_<id>_<part>`); a clip grip that names `part` attaches that node with its `kitMatrix` | mortar-pestle (`mortar`, `pestle`), carding-combs (`left`, `right`), washing-board (`beetle`) |
| `placedWith` | workplace goods drawn at the position and yaw of the named workplace prop when a clip places it | goods-eggs, goods-flour, goods-sausages, goods-wares, goods-dairy, goods-ale on the market trestle (each seller's own trade) |
| `replaces` | carry goods drawn instead of the named clip prop, with its grip | hide-bundle (tanner, saddler), shaft-bundle (fletcher), osier-armful (basket weaver) instead of carry_bundle_walk's linen bundle |

New kit props: the mill hopper, bread oven mouth, stitching clam and tallow pot that `work_tend_mill`, `work_oven_peel`,
`work_stitch_leather` and `work_dip_candles` place; a straw bundle for `work_bundle_straw`; a rope coil and a twisting
stick for `work_twist_rope`. The saw (now a hand saw), plane, hide scraper, distaff, straw bundle, rope coil and twisting
stick are modelled in their clip contract frames, the small hammer is the household Poly Haven hammer in its household
frame, and every part is modelled in its grip's frame, so `motion_library_manifest.KIT_ALIGN` is the identity for all of
them. Workplace props: the resident stands on the prop's +Y side (Blender; glTF -Z), facing it.

Resident manifests and recipes also carry the cut (`outfit.cut`) and the headwear style (`headwearStyle`: shape, tone,
colour as built) of `village-population.ts`; the build gate `headwearCovers` (scalp covered under full covers, no headwear
shards) is part of `gates.allPass`.

## Rebuilding, publishing and checking (order matters)

```sh
main-game-vr/node_modules/.bin/tsx scripts/characters/crowd_recipes.ts RECIPES          # 96 recipes (deterministic)
PY -I scripts/characters/crowd_build.py --sources SOURCES --recipes RECIPES --out BUILD  # all 96 in about 13 minutes
# clip libraries first when motion changed (about a minute per archetype, six in parallel):
PY -I scripts/characters/build_clip_library.py --sources SOURCES --archetype A --out LIBS/out-A --clips CLIPS.json [--style100-extra DIR]
python3 scripts/characters/publish_clip_libraries.py --sources SOURCES --build LIBS [--style100-extra DIR]
python3 scripts/characters/crowd_publish.py --sources SOURCES --recipes RECIPES --build BUILD
#   ... runs scripts/characters/crowd_motion_publish.ts (motion, prop presentation and gated envelopes into every
#   resident JSON; also run it by hand after publish_clip_libraries.py) and the character tests below
main-game-vr/node_modules/.bin/tsx scripts/characters/population_art_registry.ts       # regenerate the registry data
node scripts/sync-legacy-environment-assets.mjs                                          # git-ignored Quest mirror
main-game-vr/node_modules/.bin/tsx --test shared/legacy/aethelgard/characters/*.test.ts scripts/characters/crowd-assets.test.ts
main-game-vr/node_modules/.bin/tsx scripts/characters/crowd_motion_publish.ts --check  # JSONs current with the libraries
npm run check:sync
```

`CLIPS.json` is `{archetype: clip ids}` from `EALDHOLT_VILLAGE_POPULATION.clipLibraries`. The character tests are not in
`npm run test:legacy` until Codex applies `characters-03-test-globs.patch`, so run the line above (crowd_publish.py does).

`village-population-art.test.ts` checks that every one of the 100 residents has its published files with the registered
size and hash, that crowd files hold the budget, no clips and no morphs, that every crowd resident's skeleton and every
named motion match its archetype library (every animated node is a joint of the resident), that household sets keep
their clips, that every prop node exists in its kit file, and that the folder stays within the committed size target.

## Review renders (evidence, outside the repository)

`scripts/characters/review/population-evidence-plan.ts CHARACTERS_DIR PLAN.json [--set ...]` writes a plan and
`scripts/characters/review/render-population.mjs PLAN.json OUT` renders it in headless Chromium (software rendering, plain
ground plane only, no stand-in terrain or village): the 100 residents by household from the isometric overview angle,
every household at 12 m, line-ups per group (front, back, isometric 25 m), close-ups at Quest standing distance, a
Quest-like eye-height scene of 13 residents, the long-garment walks, chosen role poses, and six frames of every role loop
of every library on a resident who uses it, with kit props by `kitMatrix`, workplace props, a stool for seated loops and
the worn props at rest (the trade goods with their trestle, carry goods in place of the bundle, part nodes for two-handed
grips). These are not headset, comfort or performance evidence. `--set silhouettes` plus
`scripts/characters/review/silhouette_overlap.py` measures the silhouette clone risk (households, kits and roles);
`crowd_publish.py --silhouettes OUT.json` gates on it and records the figures in `crowd-v1/manifest.json`.
