# crownfall-phoenix.glb

**Credit (required by the licence):** "phoenix bird" by NORBERTO-3D ([sketchfab.com/norberto3d](https://sketchfab.com/norberto3d)),
licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), via
[Sketchfab](https://sketchfab.com/3d-models/phoenix-bird-844ba0cf144a413ea92c779f18912042).
Commercial use is allowed. The credit must appear wherever the model is used, including the game's credits once the
phoenix ships in a scene.

## Provenance

- The creator chose this model for Solforiz's phoenix and supplied the file: `phoenix_bird.glb`, 1,630,364 bytes,
  sha256 `cb68b7f4827d6f7bee47ca7b8bb882437b9945d00c974338e55a720f53b5d6f0`, a Sketchfab-12.65.0 export whose
  `asset.extras` carry the title, author, licence and source above. Downloaded on 11 November 2026 (the date the
  creator gave).
- Its mesh and material names (`AMesh_Ride_FengHuang_01`, `MatI_Ride_FengHuang_01a` and `01b`) suggest it began as a
  mount in a game. The CC BY 4.0 licence is the one its uploader gives it on Sketchfab.

## Changes from the original

All made by `tools/models/phoenix_glb.py`, a direct rewrite of the glTF (it reads the upload as data; no Blender round
trip, so the skin and the clip are kept exactly). Run again on the same upload it writes this file byte for byte.

- The Sketchfab wrapper nodes (`Sketchfab_model`, the `.fbx` node, `Object_2`, `RootNode`) and two empty helper nodes
  (`Object_6`, `AMesh_Ride_FengHuang_01`) were removed. The armature's own node (`Object_4`) hangs from a new root,
  `CFCL_Phoenix_Root`.
- It was oriented from its anatomy into the wyvern's frame: the beak +Z, the back +Y, the left wing +X. (The original
  faced +X with its left wing at -Z, and the Sketchfab root turned it 3 degrees about the vertical; that turn is gone.)
  The middle of its trunk, halfway from the base of the neck to the root of the tail, is at the origin.
- It was scaled by 0.017633, so that its wings span 17 units in the bind pose and about 20 at their widest in the clip
  (a board square is 1.02).
- In the one clip, "Take 001", the channels that never move were dropped: all 88 scales, and the translation of every
  joint except the root, which bobs. Each joint keeps the dropped value as its rest pose, which already equalled the
  first key. The 88 rotations and the root's translation are unchanged. The binary data was packed again.
- The four PNG textures were re-encoded as WebP (`EXT_texture_webp`, quality 88, alpha kept): the two 512 by 512 base
  colours with alpha (the feathers) and the two 256 by 256 emissive maps.
- Nothing else changed: the two meshes, the skin, the two materials and the clip's keys are as uploaded.

## Using it

| Property | Value |
| --- | --- |
| Scene root | `CFCL_Phoenix_Root` |
| Skin | one, 89 joints |
| Meshes | 2, 4,064 triangles (2,654 and 1,410) |
| Materials | `MatI_Ride_FengHuang_01a`, `MatI_Ride_FengHuang_01b`: alpha blend, double-sided, base colour and emissive maps, metallic 0 |
| Size | 0.76 MB, no Draco |
| Units and axes | scene units for a 1.02 board square, glTF +Y up. The bird faces +Z, its left wing +X. |
| Animation | `Take 001`: four identical wingbeats in 3.333 s (one every 0.833 s). The wings are highest at the start of each beat and lowest 44% of the way through it. Its last key equals its first, so it loops. |

It flies in place: move the root along a path in the scene. Solforiz's phoenix (`web/src/scene/rites/phoenix/model.ts`,
its numbers in `modelRig.ts`) clones it, scrubs the clip to its own wingbeats, poses its legs and wings over the clip,
and replaces its two materials with its fire, which reads the base colour and emissive maps.
