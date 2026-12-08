# Woodland framing and preparation — 9 November 2026

Runtime source: `aadbba0` (includes `8c0a5fe`), on `codex/play-baked-arenas`.

The overview uses 58° instead of 45° while retaining its position and target.
A representative northern crown now projects entirely inside the viewport
(8/8 bounding corners instead of 4/8). This is a camera-framing regression
check, not an art score or proof of every tree's visibility. Native keeps its
stationary focus; no tracked-head pose is changed.

The Desktop GPU-frame gate now services one bounded preparation tick while
waiting for the previous world frame. It still prohibits duplicate world
submissions. Atlas capture restores renderer state before asynchronous readback,
and existing upload/job limits and cancellation remain in force. The new
`preparationPolls` counter counts service callbacks, not completed GPU jobs.
Native already services preparation on its normal update path.

Fast capture now activates and checks visible/enabled village controls in the
main page realm, avoiding the utility-world locator evaluation that timed out
previously. It uses actual menu/camera controls; there is no direct scene or
camera mutation. Capture profiles are dedicated test saves, with no user saves
or credentials copied. Controls are DOM-activated, not physical input.

`checks.json` records 13 focused regressions, both builds/typechecks and sync.
Tests include pending-frame preparation, duplicate-submission protection,
renderer-state restoration across asynchronous readback, source ownership,
overhead HLOD fallback and the wider overview projection. This does not
establish physical Quest/T1000 performance or finished world composition.


Desktop Low additionally selects the existing lower-branch prototype asset.
The production-file regression verifies exact foliage buffers, PBR materials
and node frames across both versions. Branch totals are 78,074 versus 286,366;
leaf totals remain 13,338. Actual profile hashes separate persistent bake keys.
This is an asset-workload comparison, not a measured frame-rate improvement.
Branch source is chosen when the world loads; hot preset changes update other
budgets/effects, and source-branch changes take effect at the next world load.

The first capture in this checkpoint was interrupted before a screenshot
while diagnosing the full-detail asset still loaded by Low. Its failed report
is preserved separately; it is not a successful camera or performance test.


The final Low attempt reached the river view through visible DOM controls and
confirmed the `quest` regional source and its correct SHA. Two read-only
observations show completed world frames advancing from 23 to 25 and queued
preparation completions from 1,119 to 1,123. Two near detail cells, 1,269 far-tree
submissions and 913 grass-clump submissions were reported. Overhead regional
captures were still unfinished (`readyCanopies: 0`). These counters are not
visual evidence of correct forest composition.

**This capture failed.** It exceeded its 20-minute deadline inside
`Page.captureScreenshot`, after the selected river-view GPU completion gate.
A separate bounded compositor request with `fromSurface: false` also timed out.
The browser closed and no PNG was produced. The failed report and small
read-only observations are retained here; no new screenshot or motion-pair
verification is claimed. The prior overview remains at the older `e58d1d8`
checkpoint, in `../cloud-ground-2026-11-09/`, and does not show this revision.

The capture harness now bounds the fast compositor call to 150 seconds and
preserves its original error if browser shutdown also makes session detachment
fail. Syntax checking passes. This harness-only adjustment was made after the
failed attempt; it has not been verified by another full capture.
