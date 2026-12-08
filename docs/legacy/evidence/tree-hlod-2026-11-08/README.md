# Source tree HLOD — actual Crownfall capture

Captured through the real Desktop Home → My Legacy → inherited confirmation → Views → Well route.
1280×800, Medium, reduced motion, Chromium/SwiftShader. Original full Desktop Elderbloom GLB,
hash recorded in `verification.json`. No replacement terrain or forced camera/LOD hooks.
The working tree contained the tree-HLOD implementation on top of `548b9c6` at capture time.

![Actual Elderbloom courtyard after tree preparation](well.png)

Both generated woodland roots prepared L0/L1/L2/L3. Their 16-view canopy and 8-view whole-tree captures
have nonzero alpha coverage in every view; no page/shader errors were observed. The courtyard selected
L0/L1; the far root was outside this view. This does not establish L2/L3 visual quality, all-source-tree
coverage, grass HLOD, voxel GI, hardware FPS or physical Quest behavior.

No residents are drawn in this final frame. Their presentation became held while the saved world clock
advanced during the long software-rendered preparation. The capture is environment evidence only.
The recorded GPU counters show the last submitted frame still pending at the metadata read; the
subsequent screenshot did complete. Follow-up code now polls/publishes final fence completion and
requires it before taking evidence. The full cold run took 13m36s; no performance target was met here.

`verification.json` is the original unmodified observation, including the zero population and pending
frame counters. Do not interpret its harness `passed` flag as full Phase 1 acceptance.
