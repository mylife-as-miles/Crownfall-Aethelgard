# Conservative riverbank groundcover

This adds clustered grass to qualified dry riverbank shoulders in the existing
Ealdholt environment. It reuses the three grass families already selected by
the renderer, their original PBR geometry/materials, and the shared wind shader.
It does not create a replacement scene or alter the river, coast, terrain,
buildings, navigation, NPC state, source model, or source instances.

## Placement and ownership

- Only a tail of the existing generated grass buffer can be redistributed:
  at most 18.75%, with the total count unchanged. Existing cell density,
  quality ranges, triangle budgets, draw-call limits and GPU instance capacity are
  preserved. Tree, shrub and rock buffers remain byte-identical.
- The source collector measures the horizontal radius and height of the same
  complete, borrowed grass families used for rendering, including culled source
  instances. Missing or unsupported source measurements hold redistribution.
- Patches follow the existing channel samples on both banks, with clustered
  centres, different dry offsets and gaps. They are restricted to the existing
  channel reach within 650 m east of the source envelope, not an invented river.
- The entire authored source envelope plus 5 m is protected, including its
  roads, doors, buildings, existing paths and critical resident routes. The
  measured settlement footprint, landmark clearings, measured wood-root disks
  and existing conservative boulder bounds are also excluded.
- A full small grass disk must fit inside one actual terrain triangle. Any
  conflicting overlapping support plane holds the patch. Crossing a triangle
  boundary is conservatively held, even where several faces could form a valid
  union. This is visual groundcover qualification, not a navigation certificate.
- The whole source footprint and its maximum shared-wind bend stay dry using
  distance to the actual coast/channel segments. Ground must sit above the
  maximum water stage across that footprint. Soil burial is limited to a
  quarter of the shortest selected grass family; unsupported, steep or narrow
  cut banks stay clear.
- `groundcoverVersion = riparian-clusters-v1` identifies changed grass data.
  The forest version stays `ealdholt-solstice-woodland-v7-root-contact`, keeping
  existing model, forest and GI occupancy identities intact. This path prepares
  the layout in the existing worker; it does not add a persistent cache or new
  time-of-day cache entries. Instance/material disposal ownership is unchanged.

## First-pass verification (`ce1f50b`)

The focused regression command covers source measurement/worker packet,
water/slope/terrain-hole/overlap/root/path/fixture exclusions, deterministic
redistribution, cell-density limits, wind composition and unchanged original
forest placement. **32 tests pass.** Desktop and Native typechecks and production
builds pass. The desktop/Quest sync check passes, including 455 shared environment
assets and 132 platform-free shared modules. Existing chunk-size and upstream
bundler annotation/dynamic-import warnings remain.

The CPU-only actual-source audit uses
`scripts/environment/audit-regional-layout.ts`. It reads the real village GLB
without image loading, preserves its original bytes and material classifications,
and inspects the same terrain owners used by Crownfall. It renders no stand-in
or screenshot.

Actual Desktop source SHA-256:
`3b02834505642a5a9e7535e92812df8e565b99005e9921d41be83be4f5da3b28`.
Measured grass radius: **0.5016435 m**. Selected heights: **0.2120665–0.2429282 m**.
The strict audit qualifies **93** redistributed clumps, of the unchanged **8,192**
total grass actors, in source coordinates X **−66.6773…48.0028**, Z
**128.4346…139.2281**. It does not fill every bare bank.

An independent generator read from base `6ecf9ea` and the new generator produce
the same **56,287 tree / 8,192 shrub** placement digest:
`5bf56a2ef2d99b50ab4aea4b231db1734735c7572a2318ea7f98b618d7ce98dd`.
The unchanged **4,096 rock** digest is:
`f3ba2c8ff2589aac942f818f7e4c148457b5a9f7ddd3033e635cce8826772863`.
The new grass digest is:
`e90090941411630d11f9cb3f3b5f0f0496e55cf85dfa94976b2c841041fb6914`.
Source hash, forest version, tree/shrub counts, rock hash, total grass count and
733 forest cells also match that independent base audit.

One concurrently loaded Node audit took 37.95 s to prepare the complete actual
layout; the separately run base audit took 31.66 s. These are recorded raw CPU
observations, not an isolated comparative benchmark or a frame-rate claim.
Actual-scene visual review, hardware timing and physical Quest validation are
still required. No post-change visual score is claimed by this change.

## Bank-shoulder follow-up from `9f4faa5`

The sampler now searches the existing **7–22 m landward shoulder** for 65% of
its clusters, retaining the original **0.9–6.9 m** corridor for the remainder.
The full terrain-footprint, overlap, water/wind, source/path, root, rock,
landmark, density and burial guards are unchanged. A final candidate-X guard
also keeps the wider normal offsets inside the same bounded fixture reach.
Only the grass generator identity changes to
`riparian-shoulder-clusters-v2`; forest/GI identities remain unchanged.

The actual-source audit now creates and attaches the original 200-tree PP3
river woodland before far-surround bounds, matching the village's preparation
order. The audit records that order, source family and complete local bounds.
It reports first-failure rejection counts so a sparse bank cannot silently be
described as finished. The guards are not relaxed to fill rejected terrain.

Using this same combined preparation on both sides, qualified grass changes
from **93 to 219**, with **8,192 total grass**, the same **733 forest cells**,
and unchanged source, tree/shrub and rock hashes listed above. The new grass
hash is `5b14eb43396996a47946880468a4403a19ea009af4ceb37f0fbe8015faa56eea`.
The live pre-change capture reported 96; that exact count is not reproduced
by this CPU-only construction. The 219 figure describes actual-source CPU
qualification, not verified in-game visibility or a rendering-performance claim.

Both passes examine 98,304 deterministic attempts. Initial/final first-failure
counts are: excess burial **52,347 / 60,271**, unsupported or overlapping full
footprints **21,975 / 14,212**, deliberately open clusters **21,636 / 21,636**,
low/wet ground **1,393 / 492**, fixtures **306 / 779**, grass spacing
**430 / 537**, range **124 / 158**. The remaining steep cut faces cannot seat
these short rigid clumps within their original quarter-height burial limit.
The change improves qualified shoulder coverage; it does not cover every bank.

The focused regression set passes **34 tests**, including a new actual-triangle
shoulder fixture with no supported inner bank, deterministic diagnostic counts,
all exclusion checks and original placement digests. Full builds/typechecks/sync
for this follow-up are pending the active scene-filming window; the first-pass
results above remain historical. No screenshot or visual score is supplied by
this isolated change.

## Source-measured height pass from `60fa6da`

The accepted Riverside frame still exposes broad, uniform brown banks. The
measured Desktop families are 0.2121–0.2429 m high, but the v2 bank scales of
0.4–0.8 reduce their actual source-vertex maxima to **7.86–17.81 cm above soil**.
This follow-up keeps every v2 patch at its existing X/Z, yaw and family. A second,
deterministic pass enlarges a row only after its larger source footprint and
maximum wind envelope pass all the existing support, water, slope, burial,
source/path, root, boulder and landmark guards again. A held larger footprint
keeps its original qualified small row byte-for-byte.

The common scale interval comes from the actual selected family heights, allowing
25–45 cm exposed foliage after up to the unchanged quarter-height/8 cm burial
limit. Source families that cannot share that interval retain the small layer.
The derived interval uses each platform's own source measurements. Both adapters
now cull cells against measured scaled geometry plus maximum wind, including
Native patches that extend beyond the former fixed one-metre culling box.
`riparianHeightQualified` reports enlarged rows without claiming they were drawn.

Only the grass identity changes, to `riparian-source-height-clusters-v3`. Total
grass remains **8,192**, with the same cell counts, per-cell density, source
geometry/PBR, instance capacity, quality distances and triangle limits (Desktop
Low 120,000; Native 24,000). No shader, recolour, sampler, collision, navigation,
authored environment, saved-life, tree, shrub, rock or forest/GI identity changes.

The actual-source CPU audits use the existing combined preparation order, with
the original local river woodland attached before far-surround bounds. The
Desktop baseline reproduces the accepted frame's **227 patches and 732 cells**.
The Native audit reads the released Native GLB and its own projected continuation;
its different terrain and source family are not a Desktop transplant.

| Actual source audit | Desktop | Native |
| --- | ---: | ---: |
| Existing bank patches retained | 227 | 1,536 |
| Safely enlarged in place | 7 | 1,120 |
| Full grass rows byte-identical | 8,185 | 7,072 |
| Enlarged source-vertex maxima above actual land | 30.86–39.31 cm | 33.19–44.91 cm |
| Conservative exposed-height bounds over the whole support disk | 26.64–34.02 cm | 33.09–44.84 cm |
| Sum of footprint disks, before → after | 62.34 → 76.21 m² | 454.76 → 3,149.67 m² |

Every grass row's X/Z, yaw and family is identical to an independently loaded v2
generator; only successful rows' scale and root Y change. The disk sums overlap
and **do not measure visible coverage**. Desktop enlargement holds 196 rows for
incomplete/conflicting full support, 22 for burial and two for fixtures. Native
holds 249 for fixtures, 161 for full support and six for water. These results
preserve all safe small patches; they do not solve every exposed cut slope.

Unchanged actual-source and tree/shrub/rock inputs:

| SHA-256 | Desktop | Native |
| --- | --- | --- |
| Source GLB | `3b02834505642a5a9e7535e92812df8e565b99005e9921d41be83be4f5da3b28` | `71ed6b23e363e26369164aec387d68e6178850a861eadd8d9b5482f1e50f8e67` |
| Authored source transforms | `c23a6b26149933769ac5037ac6795f22d9dac46ef3593828e8a7a63e15c9e9c7` | `92301cc7253e6b17055a811679141b36920ed75085b7e9c9905fb70111616d1e` |
| Tree/shrub buffer | `5fcdab79eb7e5d474d29326dee0ee7b4d8740584a5f4465a6d1fbc48f239c133` | `a3492b466e34a18a7e62ed4dc116e023d5db3964479076f32b6b08c162a5ca53` |
| Rock buffer | `802eb08758ceba5159939301b4aa8a7fa0e926bcdff00fb3577e0087856b7bc4` | `0983d51b4d5b57c5d88e0145246188cccf76316397911e00f362fd7917576aa5` |

`audit-regional-layout.ts` now records per-row vertex/terrain height and support
metrics. Optional `--baseline-layout /path/to/frozen/regional-world-layout.ts`
loads a trusted previous generator against the same prepared source and asserts
unchanged actor buffers, counts, cells, landmarks, all grass positions/yaw/family
and every unselected full row. Add `--native-world` for the Native source/bridge.
It loads no texture images, renders no demonstration scene and touches no cache.

**27 focused tests pass**, including independent v2 placement hashes, held-row
identity, larger-footprint rejection, physical height, full exclusions, measured
culling and shared wind. The old culling implementation fails the new actual
wrapper regression while its two existing controls pass. Both app typechecks and
the audit's strict typecheck pass. Central production builds/sync and actual-scene
visual review are still required. There is no screenshot, art-score increase,
device-performance or physical Quest claim from this isolated CPU verification.
