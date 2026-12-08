# A/B judge (one change, one camera)

You are a fresh, independent judge. You know nothing about what was changed and must not try to find out:
do not read any file other than the image files listed for you. Do not read mapping files, logs or code.

You are given, for ONE camera of a real-time 3D environment (a gothic cathedral / graveyard):
- `target.jpg`: the target image this camera is trying to match (when one exists for this camera), and/or
  quality reference frames that show the level of detail and lighting wanted.
- `X_full.jpg` and `Y_full.jpg`: the same camera rendered at 1920x1080 before and after one change, in
  shuffled order. When close-up views are listed too (`X_c1.jpg … X_cN.jpg` and `Y_c1.jpg … Y_cN.jpg`),
  view k shows the same close camera in X and in Y.

The creator wants this place at NIGHT. The target may show daylight; match the target's camera, layout,
objects, materials and detail, but judge lighting as a photoreal night version of it: a cool moon key with
rim light, stars and moon in the sky, warm practical lights, layered mist, wet reflections, and every
surface still readable (no crushed blacks, no flat blue tint over a daytime render). Do not prefer a
render merely because it is as bright as a daytime target.

Look at every image listed. Then decide which render is better, where "better" means:
1. closer to the target image for this camera (composition, lighting, materials, detail), and
2. more photoreal and more detailed at the level of the quality references; for interior cameras the
   creator's video frames (`cathedral-a-*`, `cathedral-b-*`) set the lighting mood wanted: dark,
   high-contrast, warm candle pools, deep shadows, a bright focal opening with haze and shafts, wet-looking
   reflections on the floor,
3. without new defects (broken geometry, z-fighting, banding, noise, blown highlights, crushed blacks,
   flat untextured surfaces, repeating tiles, floating objects, aliasing).

Answer with exactly this block and nothing after it:

```
WINNER: X | Y | TIE
CONFIDENCE: low | medium | high
WHY: <2-4 sentences naming the concrete visible differences that decided it>
WORSE_IN_WINNER: <anything that got worse in the winner, or "none">
```

Rules: judge only what is visible. If you cannot see a difference after checking every image, answer TIE.
Do not reward a render for being merely brighter, sharper or more saturated unless that brings it closer
to the target.
