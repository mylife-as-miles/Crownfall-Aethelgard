# Current chess arenas — 9 November 2026

Actual Desktop Local Duel captures using the original `gameport-2026-11-03`
release. All eight GLB/EXR files were restored through authenticated GitHub,
verified against the pinned manifest SHA-256, and served unchanged locally.
No source arena, chess core, camera, lighting, HUD or character asset was
modified for these images. The existing `model=none` flag disables only the
unrelated menu hero during capture. Original screenshots retain the game HUD.

The chess/Play source remains identical to `471ab1f`; the current branch also
includes the independent village changes in `2e2aed0`. Captures use Chromium
software rendering, Low quality, 75% render scale, 1280 × 800 viewport and normal
Reduce Motion preferences. They establish no hardware FPS or Quest result.

`eclipse.png` shows the actual Eclipse match after the keyboard entered a legal
e4 opening move. Its capture succeeded. The combined two-arena test later
failed waiting for the opening-move counter in Violet Night, despite all eight
assets returning HTTP 200 and the second match reporting ready. That failed
report is preserved as `opening-move-attempt.json`; its cause is not diagnosed
and it must not be represented as a passed two-arena gameplay test.

`checks.json` records the separate village source checks. The actual Desktop
fault-injection UI check confirms that unavailable-world camera tools remain
disabled while Play remains reachable, without creating a population save or
starting a match. It is not a full village rendering test. Native runtime
startup/readiness passes; physical headset and new village visual acceptance
remain outstanding.


The focused Violet Night capture then **passed**: `violet-night.png` shows its
initial Local Duel position; all four scene-02 asset requests returned HTTP
200, the ready/busy gate passed, the capture succeeded and the browser closed.
Its separate `violet-capture.json` does not claim that the prior opening-move
check passed. Both original PNGs are unedited.

The capture scripts retain their original baseline description. The village
working changes were committed as `2e2aed0` during this work; there is no change
to the chess/Play rendering or rules between that revision and `471ab1f`.
