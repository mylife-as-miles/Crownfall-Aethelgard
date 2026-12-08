# crownfall-wyvern.glb

**Credit (required by the licence):** "Zagmatorah - An Ancient Dragon" by Seth Santos (@Seth7Santos), licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), via
[Sketchfab](https://sketchfab.com/3d-models/zagmatorah-an-ancient-dragon-19ad6f2e9d384159a6f686115aebf7a0).
Commercial use is allowed. The credit must appear wherever the model is used, including the game's credits once the
wyvern ships in a scene.

## Changes from the original

The original is the Sketchfab GLB with 1K textures, downloaded on 25 October 2026.

- A stray helper sphere shipped in the GLB was removed.
- The dragon was oriented from its own anatomy: the original had no up-axis conversion.
- The wings, which rest folded, were opened bone by bone from shoulder to fingertips, and the legs were tucked back.
- It was scaled to a 30 m wingspan.
- A procedural flight cycle, **`Fly_Cycle`**, was built on its own 113-bone rig:
  - the shoulders flap ±34° about the body's forward axis;
  - the forearms and wing fingers trail the shoulder, folding a little on the upstroke;
  - the body bobs and pitches, a wave runs down the tail, and the neck counter-sways.
- The original static `LandingPose` clip (0 frames) was left out.
- Textures were re-encoded as WebP (quality 88).

## Using it

| Property | Value |
| --- | --- |
| Scene root | `CFCL_Wyvern_Root` |
| Skin | one, 113 joints |
| Meshes | 3, 38,378 triangles |
| Materials | `DragonSkin`, `DragonEye`, `DragonWing` |
| Size | 2.85 MB, no Draco |
| Units and axes | metres, glTF +Y up. The dragon faces −Z (Blender +Y) with its head raised. |
| Animation | `Fly_Cycle`, one wingbeat in 1.54 s (36 frames at 24 fps). Its last key equals its first, so loop it with `THREE.LoopRepeat`. |

It flies in place: move the root along a path in the scene. The Blender source and the tools that made it are in the
Claude workspace: `assets/CFCL_Wyvern/CFCL_Wyvern_v001.blend`, `scripts/wyvern_flight.py` (the rig work and the cycle),
`scripts/wyvern_place.py` / `scripts/wyvern_flock.py` (paths in a scene) and `scripts/wyvern_glb.py` (this export).
