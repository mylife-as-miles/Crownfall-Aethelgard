# Showcase verification

Desktop and Quest share legal local computer exhibitions, four original 3D arena
stages and a device-local replay archive. Playback, stepping, seeking, speed,
saving, opening and confirmed deletion work in both adapters. Desktop additionally
imports and exports PGN/JSON files. These exhibitions do not launch the protected
player game or change My Legacy.

## Current evidence

- [Desktop final art](../../main%20game/artifacts/showcase-functional/round3/round3-contact.jpg),
  [interaction checks](../../main%20game/artifacts/showcase-functional/verification.json)
  and [measured targets](../../main%20game/artifacts/showcase-functional/target-summary.json):
  nine groups, nine desktop/landscape layouts, targets at least 24×24 px and primary
  text at least 11 px.
- [Final desktop motion](../../main%20game/artifacts/showcase-functional/final-motion/showcase-final-motion.webm):
  11.8 seconds at actual speed, including moves, pause/resume and menu transitions.
  [Capture metadata](../../main%20game/artifacts/showcase-functional/final-motion/capture.json)
  preserves the raw recording and the earlier incomplete extract.
- [Quest functional checks](native-corrected-final/verification.json): eight groups,
  78 logged hand interactions, zero retries, controllers disconnected, real archive
  persistence and delayed pause/exit observations.
- [Quest corrected fit checks](native-fit-verified/verification.json): three groups,
  52 further hand interactions, live transforms and text measurements at 100%,
  125% and 150%. The model remains at least 45 mm behind the UI plane.
- [Final Quest presentation](native-presentation-runtime-review.jpg) and
  [acceptance evidence](native-presentation-acceptance.json): a dark framed stage
  behind the fitted model, a passive transparent border, and unchanged controls.
  Default captures and the successful 125%/150% continuation remain separate from
  the preserved disabled-Start harness failure.
- [Worker stress checks](worker-browser-check.json): twelve 512-ply records,
  seven workers terminated, no observed main-thread task of 50 ms or longer in the
  isolated Chromium CPU fixture. This is not a graphics or headset benchmark.

`npm run test:showcase` passes 23 tests, including independent projection checks
for 54 Quest comfort combinations and both-eye backing clipping. The settings suite passes nine tests and the
Quest state/Legacy suite passes 146. Both production builds, `check:sync` and the
production lazy-module graph check pass. Full chess.js notices ship with both apps.

## Independent reviews and limits

[Desktop review](ux-critic-round-3.json): 9.0/10 overall, with art at 8.8.
[System review](system-critic-review.json): shared domain 9.2 and integration 9.1.
[Final Quest review](ux-critic-native-presentation-final.json): 9.0/10 overall.
Both adapters meet the software review rubric with no blocking correction.
Earlier occluded captures, the 8.7 review and failed probes remain preserved
rather than relabeled.

All XR evidence uses software emulation, mono rendering and disclosed capture
settings. The final visual evidence corrects the driver's file-based framebuffer
hint: the observed runtime value was 0.35. Compact screenshots and font metrics do
not certify physical Quest tracking, comfort, stereo, fine detail or frame rate.
These are subjective software-design scores, not an industry AAA certification.

The first native run documents a Vite first-entry dependency reload. Both dev
configs now prewarm chess.js without making the production Showcase eager. A
later fit probe documents a harness-only empty-text measurement failure. Original
test storage was restored. See [runtime scope](../../shared/showcase/README.md)
and [original stage provenance](../../shared/showcase/STAGE.md).
