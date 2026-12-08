# Clouds and clearing-edge ground detail — 9 November 2026

Runtime source: `e58d1d8` on `codex/play-baked-arenas` (includes cloud commit
`d1dae81`, ground-detail commit `5ab906a`, and corrected capture preferences in
`da303ed`). No source models, UI layout or established waterways were replaced.

`layout-audit.json` is generated from the actual private Desktop Elderbloom
GLB. Within 20 m of the measured fixture bounds it records 103 added trees,
220 shrubs, 178 scanned rocks and 684 source-grass clumps. Within 40 m it
records 410 trees, 1,067 shrubs, 923 rocks and 2,878 clumps. Regional grass
placement totals 8,192; runtime draw budgets remain independent of inventory.

The new grass layer borrows three complete original Grass_Clumps families,
with their original geometry and PBR maps rather than faded HLOD views.
Spatial culling and triangle budgets admit only a bounded subset. Near tree
residency now prioritizes actual roots around the viewed ground. Overhead
near cells retain simplified 3D crowns after their derived levels finish,
preventing another collapse to thin upright cards.

Clouds use a saved-clock phase shared by sky density, material shadows and
water reflections. Normal animation updates the phase between weather samples;
pausing the clock or requesting reduced motion stops it. Static density is
reused, not rebaked for each motion update. `gpu-api.json` independently proves
that advection changes 252 of 256 probe pixels and a paused phase changes none.
That is a shader API test, separate from the actual-world captures.

`checks.json` records 15 focused tests, both builds/typechecks and sync.
Tests cover pending/failed HLOD fallback, fully prepared overhead near detail,
source ownership, grass budget/contact/culling, dry placement and cloud timing.

The first ground inspection used a capture script that forced app animation
off despite browser reduced-motion emulation being disabled. Its manual frame
recorded 937 grass clumps, 313 scanned rocks and 754 far shrubs, but its scripted
workflow was interrupted. It is not a passing end-to-end motion check. The
capture preference was corrected before the final live run.

All browser evidence uses software rendering at Desktop Low and 50% render
scale. Menu controls are DOM-activated in a dedicated local test profile;
this is not physical input, physical Quest/T1000 testing, a 9/10 art score,
or complete 100-resident behavior verification. Source grass budgets are
120k/250k/400k Desktop triangles and 24k Native; full-scene performance and
progressive far-overhead preparation still need measurement and optimization.


Final actual-world evidence:

- `overview.png` is the actual normal-animation Desktop village frame from
  `e58d1d8`; `overview-summary.json` records its source and runtime counters.
- `live-motion-check.json` passes independently: the cloud phase advances from
  3470.083 to 4050.175 across 18 additional completed game frames. The same
  cached density is reused (zero new builds, one restoration).
- `verification.json` is **not a passed full workflow**. The overview completed,
  but the river-view action timed out at the visible drawer-close button
  (`locator.evaluate`, 150 seconds). Its browser closed. No river-angle image
  or motion recording is supplied, and the successful phase observation must
  not be relabelled as a successful camera-navigation test.
- The overview submits 937 source-grass clumps, 313 scanned rocks and 754 far
  shrubs, with no reported WebGL errors. Two near cells are still using source
  fallback in this frame; the fully prepared solid-overhead handoff is covered
  by the regression test rather than this screenshot. Population remains an
  independent unfinished system; this capture draws no residents.

The composition remains a work in progress. A passing shader check or a large
placement inventory does not establish a finished village or an art score.
