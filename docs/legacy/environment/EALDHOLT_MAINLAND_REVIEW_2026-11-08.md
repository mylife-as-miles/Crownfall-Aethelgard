# Ealdholt mainland and distant woodland — 8 November 2026

The Desktop village now opts into two additional conforming mainland contour
rows and four distant groves. These extend the existing Elderbloom scene;
the village model, UI, inspection limits and inherited session remain intact.

## Geography and scope

Keep the marked village inland, north of the inlet, with sea west and river
continuing east. Mainland continues north, east and south. These relationships
follow the supplied working map. Local generated distances do not establish
regional scale, exact boundaries, glacier placement or full-map fidelity.

The land remains finite geometry beyond the Desktop inspection and rendering
reach. An uninterrupted sea view is not an infinite simulated ocean.

## Selected implementation

- Desktop-only `layeredMainland` adds positive relief over the previous triangle
  surface while retaining source seams and water buffers. The opt-in terrain
  uses 1,672 triangles, 59,852 bytes and three draws, within its explicit
  2,048-triangle / 128-KiB budget.
- The distant woodland borrows all three components of the existing detailed
  `SM_BlackAlder_Forest_05_PP3_ExteriorPrototype` family and its live adapted
  materials. It creates 48 trees, 12 in each grove, with 16/32/48 quality prefixes.
  Every tree retains 9,883 triangles. Additional cost is three draws, 474,384
  triangles and 9,216 bytes of instance matrices; no new geometry or textures.
- Combined generated exterior woodland is 248 trees / 2,450,984 triangles /
  six draws at High, within the explicit 328-tree / 2.5-million-triangle /
  six-draw budget. This excludes original model actors and is not a whole-scene
  GPU performance measurement.
- Ground placement uses the rendered terrain triangles. Continuous crown-disk
  checks exclude water and existing generated tree crowns. Source tree buffers,
  instance matrices, materials and transforms remain owned by the original
  model; removing the far layer disposes its instance buffers only.
- An earlier 525-triangle prototype was visually rejected for losing too much
  canopy. Its optional loader is unselected; no extra private tree download is
  needed by the selected implementation.

## Quest adaptation

The Native miniature retains its bounded physical bridge and existing sky.
Its geographic projection is still withheld after the earlier visual mismatch.
Default Desktop buffers, Quest buffers and Native bridge buffers are unchanged.
The projection data builder and tracer explicitly reject the new unqualified
relief descriptor. The new distant groves are Desktop-only. Neither headset
frame rate nor physical Quest comfort has been established.

## Verification and evidence

The frozen detailed implementation passes 32 focused terrain, woodland and
projection tests, both application builds, and the repository sync check.
Independent CPU checks compare actual factory placements against water
triangles, existing generated crowns and conservative original-model crowns.
All 48 placements pass. Minimum full-crown water clearance, including the
0.35-metre margin, is 31.4 metres; minimum existing generated crown gap is
3.16 metres.

Seven actual Desktop captures passed through the normal menu, inherited-house
confirmation, Views drawer and camera controls: overview, well, churchyard,
pond, riverside, coast/inlet and inland river. The run recorded no browser
errors and closed its browser. The 1,124-byte confirmed inherited session
remained exact throughout. No prepared Legacy save, direct camera hook, hidden
UI or stand-in scene was used. The source fingerprint was unchanged between
the reflection bake and these captures. This is browser evidence, not a
physical GPU or Quest benchmark.

The independent final visual review accepted this as a modest incremental
Desktop improvement: approximately **7.8/10 for art** and **8.1/10 for visible
geography**. These are subjective review scores, not benchmarks or a 9/10
completion claim. Fuller crowns and a gently raised horizon improve the wider
views, with no obvious regression in the compared village overview. Broad open
lawn, detached groves, weakly overlapping landforms and uniform shore strips
remain the main art issues. The next art pass should connect the existing
forest edge into staggered canopy masses with terrain occlusion while keeping
the sea and river routes open.

Private evidence is retained outside the repository under
`/workspace/private-assets/crownfall/environment-mainland-depth-r15/`:

- `assembly-detailed-source-fingerprint.json` records the selected source.
- `actual-placement-water-detailed-audit.json` records the placement audit.
- `far-detailed-runtime-receipt.json` records transforms, resource ownership
  and focused implementation tests.
- `desktop-detailed/` holds actual game captures and their verification.
- `final-checks/` holds build, test and sync logs.

The Desktop pond was freshly authored through the actual detailed factory into
the private `mainland-depth-r15-desktop-detailed-001` probe directory, with
lighting version `ealdholt-daylight-mainland-depth-r15-detailed`. Its unchanged
enclosed-pond HDR payload has SHA-256
`59965468282a92c7a936b304d99d8bb815049f7e7d923a41e32d5bc94583d20c`.
Fresh metadata and the factory record distinguish this capture from prior
variants. The Quest probe remains unchanged. These local probe artifacts have
not been published in a new release.

## Character handover remains separate

The handover at `../claude-integration/CLAUDE_HANDOFF_2026-11-08.md` describes
the separate character branch at `8325718`. Its models, runtime patches and
100-resident casting data have not been merged or wired by this environment
change. The behaviour-library proposal was stopped before it produced files.
Branch squashing and merging require Miles's explicit approval.
