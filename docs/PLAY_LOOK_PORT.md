# Play battlefield look port

The desktop Play route now uses the supplied `game-port/viewer/look.ts` look pipeline for
Eclipse (v035) and Violet Night (Setting 2). It retains the game controller, animated
chess pieces, legal-move picking and existing square indexing. Static exported pieces
and board meshes in the look extras are hidden to avoid duplicates; the board shown is
the baked board below.

## Board

`look/board/board.glb` is the renders' own chessboard (ivory marble and obsidian onyx
tiles, carved stone base and border, gold inlay and bronze trim) with its procedural
Blender materials baked into one texture set: base colour with ambient occlusion, packed
occlusion/roughness/metalness and a tangent-space normal map. Both settings use the same
board. `SceneEngine.setBakedBoard` hands it to `BoardView`, which
scales it by `TILE / 2.3` so every `CFCL_Board_Tile_<square>` lands on `squareToWorld`,
and parents each baked tile to its game tile so capture jolts still move it. The game's
own tile meshes stop drawing but remain the picking targets. Highlights, shrouds, the
hover ring and impact effects draw over the baked surface unchanged. The procedural base
and trim are hidden. If the file is missing, the match keeps the procedural board.

The supplied GLB is 6,031,344 bytes (5.75 MiB), with 69 meshes, 64 named tiles,
one exported material, three 4096-pixel WebP textures and **142,884 triangles**. Three.js
creates two material variants because three frame meshes use derivative tangents.
Its SHA-256
is `7256004a90063f27d54465309a881ec5ecaa4e929b9131905e81f008b8b8aff2`.
This artist bake exceeds the earlier 20,000-triangle board target; integrating it
does not constitute a retopology pass. WebP reduces the download but not GPU texture
storage: the three RGBA textures with mipmaps use approximately 256 MiB. KTX2
conversion remains outstanding. The source GLB and Blender files are preserved.

Files increase from a to h along +X; ranks increase toward -Z. At runtime a1 is
(-3.57, 0, +3.57), h8 is (+3.57, 0, -3.57), and square pitch is 1.02 game units.
The imported board uses 2.3-metre source pitch and is scaled uniformly by 1.02/2.3.
No export rotation or mirror is introduced. These arena units are not a validation
of the earlier tabletop VR dimensions or hand reach.

The frame is softer at very close viewing distances and darker in Setting 2 than
the concept painting. Materials are retained as supplied. Quest Play continues to
state that immersive chess is unavailable; this desktop integration does not add
or claim a native headset match.

Verified locally with both app builds, `check:sync`, the web typecheck and scoped
ESLint, two Chromium board tests (tile placement, capture jolt parenting, picking,
resource release and restoring the procedural board), and five Play-flow checks.
The latter exercise loading recovery, mouse destinations in both settings, all 64
real tile centres and surface heights, current asset URLs, and a playable match
with the board request deliberately blocked. Screenshots and the detailed results
are written to `artifacts/play/` by `main game/scripts/verify-play.mjs`.

The scene is scaled by `1 / 2.3` into the same game coordinates used by the previous
baked-world loader. Fog and the world-space compositor retain the original export
distance units. The original Blender files and viewer remain unchanged.

## The sorcerer

The four-armed giant on the dais behind the board is alive. The look package ships it as a frozen
mesh, `Crownfall_Sorcerer_Deform`, in each setting's `extras.glb`. The menu's model,
`main game/public/models/crownfall-sorcerer.glb`, is the same sculpt on its rig (142 joints) with
three clips: `Idle`, `Threat_Cast` and `Attack`. `main game/src/play/arena-sorcerer.ts` stands the
rigged figure at the frozen one's exact position, turn and scale, gives it the frozen one's material
so the arena's fog and sky light are unchanged, and hides the frozen one. If the rigged model is
missing, or its bind-pose bounds differ from the statue's by more than 4% on any axis, the statue
stays as it was.

The figure plays `Idle`. That clip moves each arm by two or three degrees, which is nothing from
the board 37 units away, so the module lays slow breathing and a drift of all four arms over it,
each on its own period. Its head wanders over the arena and steadies for six seconds on the square
a move ends on. From the dais the whole board spans about six degrees to either side, so the head
following a move is subtle by geometry; the wander is what reads. On a capture it plays
`Threat_Cast`, which lifts the arms by under twenty degrees, with the arms raised further and the
chest leaning in. A move taken back does not make it cast again. Reduced motion holds it in the
first idle frame: no drift, no head turn, no cast.

`look.sorcerer` exposes `watch`, `cast` and `hand` (the scene-space position of each palm) for
effects that start from its hands; nothing uses `hand` yet.

Checked by `arena-sorcerer.test.ts` (placement, the statue fallback, reduced motion, the limits of
the head turn, the cast and disposal) and by stills under the software renderer at Low quality: in
Eclipse the statue against the living figure, its idle over twelve seconds, a watched square, the
cast and reduced motion; in Violet Night the statue against the living figure. Not checked: a real
GPU, and the shadow the skinned figure casts at Medium and High.

## Install

The look package is published as the private release `gameport-look-360-2026-11-10`, one
archive named `crownfall-360-panorama-arenas.zip`. From the repository root:

```sh
node scripts/install-look-release.mjs
```

The installer downloads the archive through the GitHub API, checks it against its pinned
SHA-256, and installs the 23 look files under `main game/public/gameport-look/`. Each file
is checked against `shared/play/look-assets.json` before it replaces anything. The archive
also carries the four EXR lightmaps the look reuses; they are added to
`main game/public/gameport/` only where missing, and one that differs is left alone. The
look pipeline therefore does not need the Gameport release's large GLBs; only the baked
arena the match falls back to without the look files does.

The repository is private, so the download needs a credential: `GH_TOKEN` or
`GITHUB_TOKEN`, or one git already holds for github.com. Without one, download the archive
from the release page in a browser and pass `--zip <file>`. `--verify-only` checks an
installation and never downloads.

`node scripts/install-look-assets.mjs --source "PATH/TO/game-port"` still installs from a
local `game-port` folder, and without `--source` verifies the installed files. Runtime
assets are ignored by git.

The 23 additional files total 267,180,918 bytes, including both optimized environments,
extras, baked board, panoramas, depth panoramas, rune atlas, effect configuration, LUT and decoders.
The existing four EXR lightmaps are reused. The approximately 65 MB `full_web.glb` is a
separate static snapshot containing pieces; it is not the multi-file playable look port.

## Graphics

Graphics comes from Settings > Video > Overall Quality. Medium remains the default;
Auto, Low and High are selected there too. Play has no separate quality selector.
Integrated/software graphics
start with Low features, dedicated graphics with Medium. Auto lowers internal resolution
below 42 fps, raises it at 57 fps or above, and stays between 50% and the user's selected
Resolution Scale upper bound. Pixel ratio is capped at 1. Low disables area lamps,
shadows, multisampling and bloom; higher settings enable the corresponding features.
Crystals use ordinary transparency rather than a scene transmission pass.

The pipeline includes depth-aware fog, the source AgX LUT/compositor, animated lava,
embers, runes, wisps, iridescent crystals and three accretion rings. GPU identity, fps
and current scale are available on the `data-battlefield-stats` element for verification.
Source-viewer performance figures do not establish Play performance. Physical Quest
visual quality and performance have not been validated with this desktop pipeline;
the Quest app retains its native renderer and existing quality controls.
