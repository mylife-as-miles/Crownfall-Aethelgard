# Ealdholt village-edge checkpoint, 9 November 2026

Code revision: `7f2618494fcd6a8e96c977e286842b3b6529f927`.

The placement reads the actual Elderbloom architecture/fixtures, with 2 m of
padding, instead of protecting the entire Landscape tile. This reduces the
protected rectangle from about 152 × 152 m to 104 × 97 m. Original terrain
triangles support new roots in the unused margins; a full crown keeps 3 m
outside the measured fixture rectangle. BVL/Solstice-inspired irregular
stands and clearing-edge shrubs preserve authored water/landmark exclusions.

`measured-layout-audit.json` records 103 added trees / 99 shrubs within 20 m
of the measured village and 410 trees within 40 m. Regional inventory stays
56,287 trees / 8,192 shrubs. The older `layout-audit.json` is the v4 audit of
the **larger terrain boundary**; its 359 edge trees are not directly comparable.

The initial v4 and v5 placement-only frames still showed a sparse clearing:
near groups were hidden while derived LODs prepared and far upright images
were ineffective from above. The final code retains drawable source geometry
in bounded near cells during preparation and after a derived-resource failure.
It does not wait for every overhead atlas before entering the village.

Checks: `checks.json` records eight focused tests, both builds/typechecks and
sync. The new tests cover hidden original instances, immutable source buffers,
actual source-ground contact, measured-footprint planting, and visible L0
fallback while preparation is pending or fails.

The actual-game `overview.png` and `verification.json` are captured through
normal menu/village entry at Low quality and 50% render scale. This dedicated
capture profile contains a local test village; UI controls are DOM-activated
and Chromium uses software rendering. The capture requires the v5 placement,
at least 100 edge trees and two active near detail cells before requesting a
completed GPU frame. It is not physical input, target-hardware performance,
visible 100-resident behavior evidence, or a 9/10 art score. Runtime counters establish active geometry rather than visual acceptance.
Overhead atlas preparation and broader world art/performance limitations remain open.

The completed final run passed and closed its browser. It records 2 near cells, 2 using source fallback, alongside 1036 submitted far trees and 1311 far shrubs. No WebGL errors were reported. See `capture-summary.json` for frame counters and the image hash. The scene rendered 15287528 triangles; this is a workload counter, not a frame-rate measurement.
