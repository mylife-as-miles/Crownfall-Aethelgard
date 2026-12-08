# Woodland ground integration patches (environment module "ground", round 2)

*Proposed by the Claude environment workflow on 6 November 2026 and revised after a second pair of independent
critiques. **Not applied.** The two village caller files (`main game/src/legacy/aethelgard/village-view.ts` and
`main-game-vr/src/legacy/aethelgard/preview-experience.ts`) belong to coordinated work, so their wiring is in the
patches. The analysis, decisions, numbers and evidence are in `docs/legacy/environment/EALDHOLT_GROUND_SOURCES.md`.*

## Bases

| Base | Commit | `village-view.ts` | `preview-experience.ts` | Patch 1 files |
| --- | --- | --- | --- | --- |
| Codex integration target `origin/codex/play-baked-arenas` | `bff6ab9` (21:17 UTC, read through the GitHub API; nothing fetched) | `a3e824f06abf` | `532d20599770` | identical to this branch |
| This branch `ccr-4d3989a0-txe83y` | `49be8e8` | `e713a4fc26f0` | `f042ce8e3d48` | `river-surface.ts` `b4d1c37d68ed`, Desktop `river-valley.ts` `5620d97bf7f1`, Quest `river-valley.ts` `97a191d11b9a` |

Both patches pass `git apply --check` on both bases. Patch 2 avoids every caller line that differs between them,
including Quest's one-line model-owner generic, the staged return object and the staged assignment line, which Codex
keeps editing (resident and daylight work in `a981434`). The streaming patches in this folder still apply before or
after the ground pair on this branch.

## Already committed (no patch needed)

* `shared/legacy/aethelgard/environment/woodland-ground.ts` (+ tests, in `npm run test:legacy`): layer contract and
  strict manifest reader, LAAS mapping, the round-2 blend contract with its CPU twins (slope-only rock, steep faces,
  waterline bank band, bank sections, non-periodic fields, woodland floor, canopy shade, meadow variation), the canopy
  field, kit grades (with the flower class), pond-probe staleness, the bake palette and the GLSL generator
  `patchEaldholtWoodlandValleySurface` that patch 1 dispatches to.
* `main game/src/legacy/aethelgard/woodland-ground.ts` and `main-game-vr/src/legacy/aethelgard/woodland-ground.ts`
  (+ tests): one-layer loaders and `loadEaldholtValleyGroundSet`, which treats meadow and bank as one unit and falls
  back to `grass-leafy-v1`. Nothing imports them until patch 2 is applied.
* `scripts/prepare-ealdholt-woodland-ground.mjs` (+ tests, now in `npm run test:environment`) and the three CC0 layer
  folders `ground-meadow-v2`, `ground-woodland-floor-v2`, `ground-bank-v2` under
  `main game/public/assets/legacy/environment/aethelgard/textures/` (unchanged since round 1).

## The patches

| Order | File | Changes |
| --- | --- | --- |
| 1 | `ground-01-valley-blend.patch` | `river-surface.ts` dispatch, both `river-valley.ts` adapters (art version, owned canopy uniforms, lazy tiers, frame-shaped canopy texture, `fillEaldholtValleyCanopy` status and reason), pond-probe art version, tests. No caller change. |
| 2 | `ground-02-village-callers.patch` | Both callers (one ground-set request beside the albedo maps, unit fallback, canopy fill between yields, tier and shadow selection, probe warning, diagnostics) and the asset registry (`asset-candidates.ts` + test, `ASSET_SOURCES_2026-11.md`). |

Each patch begins with a plain-text description; `git apply` skips text before the first `diff --git` line.

## Check (no side effects)

```
git apply --check docs/legacy/claude-integration/environment/ground-01-valley-blend.patch
git apply --check docs/legacy/claude-integration/environment/ground-02-village-callers.patch
```

The two patches touch different files, so each can be checked against the working tree. To validate the pair on a
merge with the Codex branch without touching a working tree, extract this branch, overwrite the files Codex changed
since `b9e1044` with their `bff6ab9` versions, then apply both patches there (this is how the numbers below were made).

## What was verified (6 November 2026)

TBD

## Behaviour and ownership

* **One unit, one owner.** `loadEaldholtValleyGroundSet` requests meadow, bank and (optionally) the floor in parallel,
  started before the village albedo maps are awaited. With meadow and bank, the woodland blend renders (art version
  `grounded-bank-earth-grass-rock-v4`); if either fails, every woodland layer is released at once and the canonical
  `grass-leafy-v1` maps load, so the valley is the earlier leafy_grass/stony_dirt_path material (v2). An abort
  releases everything and rejects; no other failure can blank a visit.
* Desktop disposes the set after the valley in the error and dispose paths. Quest registers it with `own()` before the
  valley borrower (LIFO) and clears its `groundLayers` field in the same disposer.
* **Canopy.** The valley owns an RGBA texture (R/G/B = low/medium/high foliage tier) with the texel budget of 256² on
  Desktop and 128² on Quest, shaped to the frame of the crowns outside the source envelope. The first fill computes the
  active tier; other tiers fill when first selected. Tier, refill and shadow changes are uniform writes: no recompile.
  A failed fill keeps zero cover (meadow under the trees), logs once and reports its reason.
* Without shadow maps (Desktop Low, Quest) the ground under crowns takes 0.62x light at full cover; with shadow maps
  the real tree shadows do the work.
* Woodland is still placed first on the baseline land; margin items still sample the final land; no geometry moves.
* Village ground detail (`ground-look`, `ground-albedo-detail`) is unchanged, so buildings, walls, courtyard, well,
  church, pond and paths keep their surfaces.
* Pond probes record the valley art version they saw. A probe for other valley art (or none recorded) stays bound,
  warns and reports `pondProbeValleyArt` (Desktop dataset; Quest `pondProbeTexture.valleyArt`).

## Budget

TBD

## Requests to other owners

* **Bank landform:** the unraised support rectangles still leave near-vertical steps (shading creases). The shader now
  textures those faces as soil side-on, but the creases are geometry: ramping the rectangle edges to about 35 degrees
  or less would remove them.
* **Village bake / ground detail:** the woodland floor covers the valley copses only. In-village stands need the bake
  palette's new forest floor (`EALDHOLT_WOODLAND_GROUND_BAKE_PALETTE`) fed through `ealdholtCanopyLaasFields`, or a
  canopy term in `ground-look`, which Codex changed in `a981434`; both need the private model to verify.

## After applying

1. Run `npm run test:legacy`, `npm run test:legacy:desktop`, `npm run test:quest`, `npm run test:environment`,
   `npm run build`, `npm run check:sync` and `npm run check:legacy:lazy`.
2. Capture matched Riverside, Overview, Pond and Well views in the real village and put them through the critic loop:
   the meadow at the village edge against the baked atlas, outer and inner bends, steep faces, copse floors at every
   Desktop tier and the Native comfort tiers, and any lane that reaches the source envelope.
3. Re-author any private pond HDR probe that reports a stale or unrecorded valley art version.
4. Revert with `git apply -R`, patch 2 first, then patch 1. The `grass-leafy-v1` folder and its loader stay in the tree.
