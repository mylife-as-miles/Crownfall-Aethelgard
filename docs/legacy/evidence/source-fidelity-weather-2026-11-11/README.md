# Detailed woodland, weather and resident waiting

This is historical runtime integration `46dbfb7` on `codex/ealdholt-resident-lives`.
The [corrected guard, bank and water pass](../guard-bank-water-2026-11-11/README.md)
records the subsequent implementation and accepted source-`cefa1fc` frame.
The village source models, settlement, waterways and saved population remain
separate from generated visual resources. This pass adds complete-source nearby
trees, conservative riverbank grass, spatial cloud coverage and qualified
resident waiting. See the corresponding implementation documents for ownership,
configuration and source restrictions.

## Combined verification

[The combined checks](combined-checks.json) passed both typechecks, both
production builds and the desktop/Native sync check. The four regression suites
report:

| Suite | Passed | Unavailable fixtures skipped | Failed |
| --- | ---: | ---: | ---: |
| Shared Legacy | 1,074 | 1 | 0 |
| Desktop Legacy | 321 | 2 | 0 |
| Characters | 340 | 6 | 0 |
| Complete Native suite | 1,133 | 0 | 0 |

These suites overlap; their sum is test executions, not distinct requirements.
Both private final-v4 resident tests ran: the fresh source/motion case and exact
existing-save restoration. The original saved village stays byte-identical on
reload; its next ordinary decision corrects indoor rests without resetting
identities, source cursors, epoch or history. Source-owned waiting conveys no
work, equipment use or new arrival evidence. Physical Quest testing remains open.

[GPU compute results](cloud-compute.json) compare all three production cloud
resolutions. Occurrence bytes match exactly; one density byte differs by one at
64×24×64. [The real relighting API checks](cloud-voxel-api.json) cover cloud
fallback, atomic volume replacement, world/source frames and DPR consistency.
Local-fire totals remain unchanged. These are numerical shader/API checks, not
renders of a substitute game world or hardware frame-rate measurements.

## Source audits and actual scene

[The isolated tree audit](tree-source-isolated.json) found 123 qualified trees
and six root mismatches held on the unchanged Desktop source. Its complete PP3
family has 9,883 triangles. Native's released model has only the ordinary
525-triangle family and retains that existing fallback. At most eight Desktop
or three Native detailed/preparing/retiring leases fit inside the existing
96/32 MiB derivative budgets; the whole forest has not received new source art.

[The isolated riverbank audit](riverbank-source-isolated.json) qualifies 93 of
the unchanged 8,192 grass actors. It and the tree verifier construct different
source preparations; their placement digests are not cross-run parity evidence.
The actual combined application subsequently reported **96** riparian clumps,
123 initially qualified complete-source trees and all 15 ready canopy captures. Trees,
shrubs and rocks retain the existing placement algorithm; new grass data has
its own version. Bare banks remain outside the strict support/exclusion rules.

Two preparation attempts failed before the subsequent accepted frame:

- [The first attempt](first-capture-timeout.json) timed out dispatching a state
  read during preparation. Both local HLOD masks reached 15; 997 operations had
  completed and one was running. No shader/WebGL error was reported.
- [The second attempt](second-capture-timeout.json) reached the authored
  Riverside view, then timed out at the strict detail/material gate. Six new
  trees were submitted as L0 and matching source captures remained visible, but
  all three requested detail cells were still pending. A regional cache
  transaction timed out and ordinary nonpersistent capture continued. This is
  an explicit cache fallback, not successful complete warm restoration.

The third attempt passed the strict Riverside gate on `46dbfb7`:
[original PNG](riverside.png), [raw verification](riverside-verification.json).
The actual application reported three requested detail cells, all three ready,
none pending or falling back, eight complete-source trees at L0, 48 matching
far trees/canopies and 96 riverbank grass clumps. The preparation queue completed
2,002 operations with zero failures; one obsolete operation was cancelled.
The frame submitted 7,106,440 triangles in 462 draw calls. The bound task village
remained byte-identical before and after this visit-only inspection.

This is the authored Riverside camera at Low, 50% render scale: a 480×300 canvas
inside a 960×600 window. Reduced motion freezes wind and cloud phase; the image
does not prove animation, hardware speed or successful complete cache restoration.
The regional cache encountered a transaction timeout and used its supported
nonpersistent fallback. Root pixel review still finds large angular foreground
foliage cards and bare banks. The previous scoped baseline score was 5.5/10;
the subsequent [independent critique](riverside-scoped-critique.json) scores this
specific image 4.775/10. Its critic did not view the old baseline, so these scores
are not a measured before/after regression. There is no accepted 9/10 result.

**Subsequent clearance finding:** the initial complete-source tree guard is not
sufficient. [The preserved source-graph follow-up](tree-clearance-followup.json)
finds bark/branch witnesses outside the old walking-radius reservation for 96 of
the 123 candidates once actual scale, burial and terrain variation are included.
An independent raw-GLB accessor calculation confirms all 96 witnesses. Maximum
overflow is 0.438895 m within 3.5 m of the actual ground. This is a real guard
regression; the earlier test/render pass does not certify walking clearance.
The original screenshot and reports remain unchanged historical evidence.
A corrected worker guard is integrated and independently cleared in the
subsequent pass. It retains only 27 in this exact replay, with the remaining
actors using their original visuals. No authored
tree positions, source GLBs, collision, navigation or saved-world data are moved.

The separate [wide Well image](well-wide.png) and
[raw resident verification](well-wide-verification.json) are a normal My Legacy
entry into a new task-owned test world on the same source commit. The visible
Clear skies control was used; no actor, clock, camera pose or saved world was
installed. At exact canvas frame 19, two crowd residents were drawn and evaluated
at 09:43 in the 720×450 Low/75% view. The 100-person roster remains registered,
with most bodies held for explicit destination, reservation, interior or motion
constraints. The two figures are too small or obscured in this wide shot for
clear character review; a passed draw count is not proof of unobstructed visibility
or of complete work routines. The original bound task world was not reused or
reset for this new test world. Forest detail was still preparing in this image,
so it is resident-frame evidence, not the fully settled forest acceptance above.
The later ordinary Hold → Well → Watch attempt accepted no new picture: its
completed frame had zero drawn residents and no source-presentable match among
the 20 Watch entries. Its helper did not retain that frame's observation mode or
clock, so no cause is inferred from the later stored clock. Reusing a bound world
does not justify resetting it, selecting an unplaced body or installing a pose.

[File hashes](accepted-scene-files.json) identify the unchanged original images
and raw reports. Neither screenshot contains the UI; both read the application's
own completed canvas. Software preparation time is not a Quadro T1000 or physical
Quest benchmark.

The subsequent zero-wind shader fast path is integrated at `46dbfb7`.
[Delta verification](wind-delta-checks.json) records its exact Git-tree match to
the independently reviewed and built `2b84b81`. Both builds/typechecks, sync and
44 focused checks pass on that identical tree. [Actual WebGL2 transform
feedback](wind-gpu-parity.log) covers ten colour, grass, instanced, captured,
depth, distance and weather variants: disabled positions/normals/tangents are
byte-identical to bypass, enabled wind matches the frozen prior equations over
3,132 scalar checks, and disabled helpers receive zero calls. It does not measure
scene performance. The subsequent accepted Riverside and Well frames are recorded
above; strict forest readiness was not weakened. The retained Riverside progress
frame is separately labelled and does not replace the final image.

[The read-only save check](saved-village-unchanged.json) confirms the original
1,134,766-byte task village retains SHA-256 `1ab992ca…388f` after both failed
visit-only previews. It was not loaded into a running simulation or rewritten
during that check.

The fresh Desktop/Quest source-site bundle remains private and versioned. Its
release upload failed with HTTP 401 at `uploads.github.com`; source-code pushes
succeed. No new release, new Quixel download, automatic source migration,
main-branch merge or deployment is claimed here.
