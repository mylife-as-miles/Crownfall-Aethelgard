# VFX library: flipbook smoke, fire, bursts and dust

Seven flipbook atlases baked from volumetric simulations (three from JangaFX's CC0 sets, four simulated
for Crownfall), and a small pooled renderer that plays them as
camera-facing sprites. The captures use them: see [Wired into the captures](#wired-into-the-captures) for
what plays where and under which settings. The Quest app does not use them yet.

The time and grade beats round the big blows (a killing blow's hit-stop, its black and white with the attacker's
kingdom colour kept, the ripple, the fringe and the lens kick; a spell's darkness; the dread of a check; the defeat
grade) are in [MOMENTS.md](MOMENTS.md).

| What | Where |
| --- | --- |
| Atlases, manifest | `main game/public/assets/play/vfx/` |
| Licence text (the JangaFX packs) | `main game/public/licenses/JangaFX-EmberGen-VDB-CC0.txt` |
| Own simulations | `scripts/vfx/sim_gas.py` (presets), `manta_bases.py`, `pack_sims.py` |
| Renderer | `web/src/scene/vfx/flipbook.ts` (`FlipbookSystem`, `FlipbookLayer`) |
| Frame and pool logic | `web/src/scene/vfx/flipbookCore.ts` (no Three.js) |
| Atlas table and recipes | `web/src/scene/vfx/library.ts` |
| Which effect a moment gets | `web/src/scene/vfx/wiring.ts` (no Three.js) |
| The calls | `playVfx` in `web/src/scene/sceneEngine.ts` |
| Tests | `shared/play/vfx-flipbook.test.ts`, `shared/play/vfx-wiring.test.ts`, `main game/src/play/vfx-library.test.ts` (in `npm run test:play`); `web/src/scene/vfx/flipbook.test.ts` and the foot-down test in `web/src/scene/contactIK.test.ts` (web vitest) |

## Source and licence

Fire, flare and explosion come from JangaFX's free EmberGen VDB sets; dust, the scuff, powder smoke and the
ground mist are [our own simulations](#own-simulations). The JangaFX sets are from
<https://jangafx.com/software/embergen/download/free-vdb-animations>. On 10 November 2026 that page read:

> We have generated numerous volumetric simulations with EmberGen and exported them as VDBs for you to use
> in your own projects (Blender, Houdini, Octane, Arnold, etc). These free VDB simulations are licensed as
> CC0 (Public Domain) so you are free to use them however you want!

Each archive also carries a `LICENSE.txt` with the CC0 1.0 legal code and a README saying the same. CC0
asks for no credit; JangaFX ask that people who use the sets spread the word, so a line in the game's
credits would be a courtesy.

Three packs were used. Hashes, sizes and the MediaFire links are in `manifest.json`.

| Pack | Size | Grids | Became |
| --- | --- | --- | --- |
| `SmallCampfireVDB.zip` | 59.5 MB | density, flames | `fire` (its smoke is no longer used) |
| `Fire_01.rar` | 64.7 MB | flames, temperature | `flare` |
| `GroundExplosionVDB.zip` | 662 MB | density, flames | `explosion` (dust and smoke are no longer cut from it) |

The VDB files are not in the repository (the three packs unpack to about 1.8 GB). To re-bake, download the
packs, check the hashes against the manifest and use the scripts in `scripts/vfx/` with the settings
recorded there for each atlas (`render_vdb.py` renders a sequence with Blender's Python module,
`pack.py` builds the atlases, `manifest.py` writes the manifest).

### Own simulations

The first dust and smoke were cut from the ground explosion's density grid. An explosion is a dense, fast,
buoyant cloud, and whatever part of it is used keeps that outline: the fall dust read as a small grey
cauliflower, the musket smoke as a compact white puff. The four effects below are now simulated for what
they are, with Blender's Mantaflow gas solver on the CPU (`scripts/vfx/sim_gas.py`, one preset each), and
rendered and packed exactly like the others (Cycles, the same white sky and sun, `pack.py`).

| Atlas | Preset | What is simulated |
| --- | --- | --- |
| `dust` | `fallDust` | A band of dust at the floor under the body, driven outward for a third of a second by a force along the vertical line of the impact (the slap), with a steady settling draught so it stays a sheet. Its rim rolls up and breaks. 4.4 m domain, 128 cells, noise at twice that. |
| `scuff` | (none) | The same, smaller and shorter, with a push to one side for the foot. Baked for step dust, which could not be seen with it (below); step dust is a small puff of `smokePuff` now, and nothing draws the scuff. |
| `smokePuff` | `musket` | A small hot source blown hard towards the camera for a quarter of a second, in strong turbulence that decays: a jet that blooms, rolls and then hangs. Rendered looking down the line of the shot, so one sprite serves a shot in any direction (see the recipe). 3 m domain, 80 cells. |
| `smoke` | `mist` | Cold, heavy vapour emitted continuously from a ring at the floor, pushed gently outward, rolled by turbulence and dissolving as it goes. Its sides are eased out in the packer, because the flow runs on past the frame. The atlas is a 40-frame loop cut from the settled flow. 5 m domain, 96 cells. |

To re-bake (about an hour on four CPU cores):

```sh
PY=<a Python with bpy 5.2 and numpy>
for e in fallDust stepDust musket mist; do $PY scripts/vfx/sim_gas.py $e frames/$e; done
python3 scripts/vfx/pack_sims.py frames packed          # needs numpy and Pillow
cp packed/*.webp "main game/public/assets/play/vfx/"
python3 scripts/vfx/manifest.py packed "main game/public/assets/play/vfx/manifest.json"
```

- `sim_gas.py <effect> <dir> preview=1 quick=1` skips the render and writes the solver's density summed
  along the view: a few seconds a frame, which is how the presets were tuned.
- **`manta_bases.py` is a repair, not a preference.** In Blender as a Python module (bpy 5.2.3 from PyPI,
  CPython 3.13) Mantaflow's classes are built without their parents' methods, so Blender's own solver
  script fails on its first lines. The module writes the missing parent links into the type objects before
  the first solve. The stand-alone Blender program does not have the fault, and the repair does nothing
  there.
- Mantaflow is multithreaded and not bit-reproducible: a re-run gives the same motion, not the same file.
- These are our own work, with no third-party data: the manifest marks them `own-simulation` with the
  preset that made each.

## The atlases

Every atlas comes in two sizes: 256 px cells for desktop and 128 px cells for Quest and the `low` preset.
Cells run left to right, top to bottom. All are WebP with straight alpha.

| Atlas | From | Frames | Grid | Plays | Rate | One pass | Desktop (256 px cells) | Quest (128 px cells) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `fire` | campfire flames | 64 | 8 x 8 | loop | 24 fps | 2.7 s | 2048 x 2048, 728 KB | 1024 x 1024, 275 KB |
| `smoke` | own sim, ground mist | 40 | 8 x 5 | loop | 12 fps | 3.3 s | 2048 x 1280, 161 KB | 1024 x 640, 43 KB |
| `flare` | Fire_01 | 48 | 8 x 6 | one-shot | 30 fps | 1.6 s | 2048 x 1536, 464 KB | 1024 x 768, 158 KB |
| `explosion` | ground explosion, fire and soot | 48 | 8 x 6 | one-shot | 24 fps | 2.0 s | 2048 x 1536, 286 KB | 1024 x 768, 98 KB |
| `dust` | own sim, fall dust | 32 | 8 x 4 | one-shot | 24 fps | 1.3 s | 2048 x 1024, 147 KB | 1024 x 512, 41 KB |
| `scuff` | own sim, step dust | 16 | 8 x 2 | one-shot | 30 fps | 0.5 s | 2048 x 512, 129 KB | 1024 x 256, 33 KB |
| `smokePuff` | own sim, musket discharge | 48 | 8 x 6 | one-shot | 13 fps | 3.7 s | 2048 x 1536, 234 KB | 1024 x 768, 76 KB |

All fourteen files together are 2.8 MB (2.1 MB desktop, 0.7 MB Quest). The four own atlases are 0.9 MB; the old
`dust`, `smokePuff` and campfire `smoke` they replace were 1.4 MB.

What each is for:

- `fire`: a standing flame. Solforiz fire, braziers, anything burning in place.
- `smoke`: a low ground mist that creeps outward, densest at the floor. Tinted near-black it is the Solforiz mist.
- `flare`: a gout of flame that erupts upward and tears apart. Spell hits; recoloured, arcane fire.
- `explosion`: flash, fireball, then a soot column. Blasts, and the body of the spell bursts.
- `dust`: a thin sheet of fine dust thrown out along the floor, a tenth as high as it is wide. Bodies hitting the stone, a blow that goes into the floor.
- `scuff`: one small low smear. A foot set down hard.
- `smokePuff`: powder smoke seen down the shot: a ragged bloom that rolls, then hangs and thins over three seconds. Its pivot is the muzzle, in the middle of the cell.

- **Loops** (`fire`, `smoke`) had their last frames cross-faded into the frames before the first, so the
  final frame flows into frame 0. They run until released.
- **One-shots** fade out over their last frames, so they end on nothing.
- **Smoke and dust are neutral.** They were lit by a white sky and a white sun from the upper left and
  stored as grey, so the tint you pass is the colour you get. Multiply the tint by the scene's key light
  to seat them in a battlefield.
- **Fire is emissive.** No lights, no smoke: alpha is the flame's own brightness, and the frames are meant
  to be added (`additive: 1`). Tints above 1 push it into bloom.
- **`explosion` holds both**, so it defaults to `additive: 0.35`: the soot covers what is behind it and
  the fireball still glows.
- **Pivot** is where the spawn point sits in the cell. Ground effects have it at the bottom centre, a
  little above the edge, so a sprite spawned on the board stands on the board.

No KTX2 version was made: the repository has a KTX2 loader (`battlefield-look.ts`) but no encoder. The
atlases are small enough as WebP; if GPU memory on Quest becomes the limit, encode the 128 px set to
UASTC/ETC1S with `toktx` and point `VFX_ATLASES[...].files.quest` at the result. Uncompressed in memory
with mipmaps, a 2048 x 2048 atlas is about 22 MB and its Quest version about 5.6 MB.

## The renderer

```ts
import { FlipbookSystem } from "web/src/scene/vfx/flipbook";

const vfx = new FlipbookSystem({ baseUrl: "assets/play/vfx/", quality, groundY: BOARD_TOP });
scene.add(vfx.group);
await vfx.preload();                       // optional: otherwise each atlas loads on first use

vfx.play("fallDust", squareToWorld("e4")); // a recipe from library.ts
const fire = vfx.play("solforizFire", brazier);
// each frame
vfx.update(delta);
// later
vfx.release(fire, 0.6);                    // loops stop when released
vfx.dispose();                             // with the scene
```

- One `InstancedMesh`, one quad and one `ShaderMaterial` per atlas, created the first time that atlas is
  used. Seven atlases is at most seven draw calls, and a layer with nothing alive is not drawn at all.
- The pool is fixed. A spawn writes 24 floats into a preallocated buffer and uploads only that range; the
  shader works out frame, drift, growth, spin and fades from one clock uniform. There is no per-sprite
  work each frame and nothing is allocated after construction.
- When a pool is full the oldest one-shot is replaced (a loop only if there is nothing else).
  `FlipbookPool.stolen` counts how often that happened: if it climbs, the budget is too small.
- Per sprite: start time and delay, frame rate, frame offset, life, size, growth, velocity, rotation,
  spin, mirror, tint, alpha, additive, fade in and out, soft distance, and `mono` (reduce the frame to
  brightness before tinting, which is how orange fire becomes violet). Past 1, up to 2, a recoloured fire also keeps
  its heat (`hotTint` in `flipbook.ts`): the campfire's red is near full all over, so its brightness alone is one
  flat level and the recoloured flame reads as a haze; its green rises from the red fringe to the yellow-white heart,
  and is burnt through three stops of the tint by the amount past 1: a deeper, more saturated fringe, the tint, and
  a white heart brighter than either. A spell's burning body uses it; the arcane burst keeps `mono: 1`.
- Output is premultiplied (`ONE, ONE_MINUS_SRC_ALPHA`), so smoke and additive fire share one material and
  one sort.
- **Soft edges.** `soft` is a distance in world units. Sprites always fade into the board plane
  (`groundY`), which costs nothing and needs no depth buffer. On `high` and `ultra` they can also fade
  against scene depth: call `vfx.setDepth({ texture, width, height, near, far })` with a depth texture
  from a pass the scene already renders. The scene has no such pass today, so until one exists only the
  board fade is active. Pieces therefore cut sprites with a hard edge; keep sprites in front of or beside
  figures rather than through them.
- Budgets (`FLIPBOOK_BUDGET` in `flipbookCore.ts`), per atlas:

  | Preset | Atlas size | Sprites per atlas | Frame blending | Depth fade |
  | --- | --- | --- | --- | --- |
  | low | 128 px cells | 12 | no | no |
  | medium | 256 px cells | 16 | yes | no |
  | high | 256 px cells | 32 | yes | if supplied |
  | ultra | 256 px cells | 48 | yes | if supplied |
  | Quest (`FLIPBOOK_QUEST_BUDGET`) | 128 px cells | 12 | no | no |

  These are starting numbers, not measurements. `setQuality` rebuilds the pools, drops live sprites and
  reloads atlases if the size changes, so restart any fires or mist afterwards.
- `dispose()` frees every geometry, material and texture and removes the group. Calls after it do nothing.

## Wired into the captures

`SceneEngine` owns one `FlipbookSystem`, created with the first quality preset beside the gore system. It is
updated on the same frame delta as the fight and the blood (so a skipped fight hurries its smoke too),
follows `setQuality`, and is disposed with the scene. It is cleared whenever the board is rebuilt, which is
what Undo, a new game and a change of army all do, and when the tactical map or reduced motion is switched
on. All seven atlases, `fire` among them (a burning body is lit with it, see "Burning bodies"), are
fetched behind the game once it is ready (`preloadVfx` in `sceneEngine.ts`).
`getVfxStats()` reports the live sprite count and the preset's slots per atlas for browser checks.

Every spawn goes through `playVfx(moment, point, ...)`, which asks `vfxCue` in `wiring.ts` what that moment
gets under the present settings and plays it. Nothing is allocated per spawn: the cue, the options and the
points are reused records.

| Moment | Where it is called | Recipe | Notes |
| --- | --- | --- | --- |
| `fall` | `slay` (`fallDust`), on the frame the body reaches the stone. A ragdoll's is the frame its trunk (the pelvis or the chest) first meets the stone, at the point under it (`DeathPhysics.onTrunkDown`, `RagdollSim.watchTrunk`); a fall the clip plays keeps `deathPlan().land` in a directed duel, the death clip's landing otherwise; the rigid topple after its fixed 0.45 s | `fallDust` | Seated 0.3 behind the body. The clip's planned landing came about half a second after a ragdoll had hit the stone, wherever its torso was in the air then (the VFX audit's duel: down at 3.4 s, dust at 3.9 s). The older grit and lobes come with it, under the same point. |
| `step` | A directed duel: every foot set down (`ContactIK.onFootDown`: the end of a staged step's half, a re-step landing, the clip's `foot_*_plant` marker), and the sequences' own `dust` cues | `stepDust` | At most one puff per fighter every 0.16 s. None from the killing blow on. Withheld if it would stand between the duel camera and the defender's torso. Shaded by the stone (below). |
| `bash` | The `bash.shield` cue of a directed duel | `stepDust`, larger | On the stone between the two fighters, behind their feet. |
| `musket` | `playGunCinematic`, with the muzzle flash | `musketSmoke` | Drifts along the shot, in the barrel's powder colour (its hue only), sized by the bore. The sprite powder bank thins to 40% and 0.7 of its density under it; flash, ball and embers are untouched. |
| `spell` | `spellBurst`, the killing bolt only | `spellBurst` or `arcaneBurst` by the caster's army | On the target square, seated 0.28 towards the camera. Sized by the spell's blast (the Queen's is larger). Only the plain bolt plays it, and since every caster's page has built spells (`docs/play/SPELL_LIBRARY.md`) no match casts the plain bolt today: a library spell draws its own blow. |
| `mist` | `playSpellCinematic`, as the gather starts | `solforizMist` at 0.42 size and 0.6 alpha (about two squares across) | Solforiz casters only. Given a life (the gather plus 0.6 s, at most 3 s), so nothing has to be released. |
| `slam` | The ground wave in `meleeContact` (`profile.wave`: Rook, King) and in the gun hit (`gun.wave`: the field gun) | `fallDust` scaled 1 to 1.7 by the blow's power; `blast` at 0.55 to 0.95 for the gun | The blast's soot column is cut to 1.3 s. |

Where a flipbook plays, the older sprite smoke at that moment (`effects.spawnSmoke`, the powder bank) is
thinned to `PROCEDURAL_SHARE` (40%). Flashes, sparks and embers are never thinned.

### Which spell for which army

A spell is coloured by the caster's army from end to end, never by its side of the board: the same army
looks the same as White and as Black.

| Army | Orb, light, motes, ring (`SPELL_LOOK`, `spellLook.ts`) | Burst (`SPELL_BURST`, `SPELL_BURST_COLOUR`, `wiring.ts`) |
| --- | --- | --- |
| Solforiz (`sun`) | A small sun: gold core, red-orange envelope, orange motes and light. | `spellBurst`: fire, in the flame frames' own colours. Its casters also stand in the dark mist. |
| Aethelgard (`ivory`) | Witchfire off a crystal staff: pale cyan-white. | `arcaneBurst` in pale cyan. |
| Kwind-09 (`kwind`) | An arc discharge: electric blue-violet. | `arcaneBurst` in blue-violet. |
| Korvenia (`empire`) | Arcane violet. | `arcaneBurst` in violet. Korvenia's Queen and Bishop cast since the spell library (they carry the armillary wand and the seal lantern; `attackStyle` in `sceneEngine.ts`), and draw the Lance from it, so this plain burst is only their fallback. |

The arcane recipe has no colour of its own (`mono: 1`), so an army's colour replaces each layer's tint at
that layer's brightness (`VfxPlayOptions.colour`); the recipe in `library.ts` is not changed. The square the
plain bolt strikes flares in the spell's light too; a library spell's square only jolts (see "Blows on the stone"
below). `shared/play/spell-look.test.ts` holds orb and burst to the same hue for every army.

### Settings

| Setting | Effect |
| --- | --- |
| Tactical map | Nothing is spawned, and what is in the air is cleared when the map goes up. |
| Reduced motion | Nothing that moves. A body landing and a floor slam keep one still puff of dust: a single held frame with no drift, growth or spin that fades in and out over 0.5 s. (Capture cinematics do not run under reduced motion, so muskets and spells are not fired at all.) |
| Menu's background board | Fall dust, musket smoke, a spell burst and slam dust only, at 0.8 size and 0.6 alpha with fewer sprites. No step dust, no mist, no powder blast. |
| `low` preset | One sprite per effect (a burst keeps its body and loses its last flare), 0.85 size, the 128 px atlases. No step dust or mist. |
| Violence Intensity | Not consulted: none of this is blood. |

### Seating and light

- **Behind the figure.** A sprite is a flat card facing the camera, and there is no scene depth pass to fade
  it against, so a card that passes through a body is cut by it. Dust is therefore spawned a little further
  from the camera than the figure it belongs to (`VFX_SEAT` in `sceneEngine.ts`: 0.3 for a fallen body, 0.1
  for a foot): the body stands whole in front of its dust, and the dust cannot cover the wound. A spell
  burst is seated the other way, in front of its target, so the fire is whole.
- **Into the board.** Every recipe has a `soft` distance, so every sprite fades into the board plane
  instead of being cut by it.
- **The arena's light.** The smoke and dust atlases are lit white. The baked battlefields are dark scenes
  drawn at an exposure of about 5, where a white sprite is several times brighter than the stone and reads
  as a cut-out. `vfxLight(exposure)` scales lit sprites by `2.5 / exposure` (never above 1, never below
  0.22), powder smoke by that to the power 0.75. Sprites that are light themselves (the fire of a burst)
  are multiplied by the exposure like everything else and clip to white, so `vfxGlow` scales them by
  `1.75 / exposure`; the explosion, which is soot and fireball, takes a blend of the two by its `additive`.

## Burn marks on the stone

An explosion leaves a mark where it met the board: one per spell that kills, one per field-gun round. The
mark is not a flipbook. It is drawn in code, like the blood stains (`gore/BloodDecals.ts`), and lives and
dies the way they do.

- `web/src/scene/vfx/scorchPlan.ts`: plain data and arithmetic, no Three.js. Which look an explosion
  leaves (`scorchKind`, `SCORCH_LOOK`), how big and which way round (`planScorch`), the budgets
  (`SCORCH_BUDGET`) and the pool with its lifecycle (`ScorchBuffer`). Tested in
  `shared/play/scorch.test.ts`.
- `web/src/scene/vfx/scorch.ts`: `ScorchMarks`, one `InstancedMesh` of 32 quads built once (the largest
  preset's 28 marks plus 4 that are fading). Laying a mark writes into typed arrays; nothing is allocated
  per explosion.

### The five looks

| Explosion | Look (`SCORCH_LOOK`) | While it is fresh |
| --- | --- | --- |
| Solforiz spell (`fire`) | A ragged black heart of char inside a soot gradient, pale ash flecks round the char, soot fingers thrown downrange. | Cracks in the char glow orange, hottest at the centre, and cool to dark over 4.2 s. |
| Aethelgard spell (`frost`) | A pale sear with a crystalline, spiked edge and a grey burn at the centre. No soot. A little glassy (roughness 0.38), so it takes a glint. | The cyan rim is bright for about 3.4 s, then stays as a faint cold line (7% of the fresh glow). |
| Kwind-09 spell (`arc`) | Lichtenberg scars: five or six trunks leave the strike, each forks once, some forks fork again, all jagged and tapering, in a thin soot halo. | A blue-violet afterglow runs out along the scars in the first half second and fades over 4.5 s. |
| Korvenia's field gun (`crater`) | A hard-edged black pit with a raised lip, crushed pale stone round the lip, radial cracks, and soot sprayed the way the round was going. The darkest mark and the most directional. | The pit glows dull orange for about 2 s. |
| Korvenian spell (`hex`) | The empire's brand burnt into the stone, a clockwork glyph of its own (no faith's or script's): a cog's rim with one tooth in five lost and the rim broken where they were, round a lozenge set downrange with a charred heart, in a mottled scorched disc. Its strokes wander and run thick and thin. | Violet embers in the strokes, hottest at the heart, cool to dark over 4.5 s. |

A Korvenian spell is the Lance, the Unmaking, and the Snare when Korvenia's Queen casts it. A library spell
leaves the mark its entry names (`SpellEntry.mark`): under the blow (`burn`), or for Aethelgard's two spells,
which run the piece through on ice, as their ice melts off the stone (`thaw`), so the witchfire sear is what the
ice leaves behind it. Only the field gun (the Rook, the one gun with `wave`) marks the stone: pistols, rifles and
muskets do not.

The size comes from the blast (`scorchScale`): a Bishop's bolt has a radius of about 0.64 of a square, the
Queen's a third more (a fifth for her blast, a tenth for her ground ring). The soot is solid out past the
edge of the struck square, because the piece that made the capture then stands in the middle of the burn on
its own disc; fingers of soot are thrown up to twice the radius downrange, onto the squares beyond. The mark's `+x` is turned to the line from the caster (or the gun) to the target, with a
few degrees of seeded turn, and it sits a twentieth of a square off the centre of its tile.

### How it is drawn

The material is a `MeshStandardMaterial` with the mask patched in through `onBeforeCompile`, so a mark takes
the board's lights, shadows, fog, exposure and tone mapping; it is a darkening (or, for frost, a paling) of
the stone, with feathered and noise-broken edges and no outline. Char and soot also lose the stone's shine
(`shine`), or the sky's reflection greys them in an arena drawn at a high exposure. Only embers, residue and afterglow are
light of their own, scaled by `vfxGlow(exposure)` like the bursts. On the `medium` preset and up the pit,
the lip and the cracks also bend the surface normal a little, so a low light catches them.

The board's dark squares are near black, and black char does not show on black stone. The shader knows
which squares are dark (from the world position and the tile size) and there draws soot as the pale ash it
would be, the arc's scars and the hex's strokes as the pale line where the polish was taken off, and frost as
white; on pale squares frost is a cold grey-blue stain.

Every mark is burnt into the board's own stone and ends at its edge (eight squares round the middle, found the way
the dark squares are): none is drawn over the rail, however near the edge its square.

Marks lie at `BOARD_TOP + 0.0018` with `renderOrder` 1; blood lies at 0.004 and above with `renderOrder` 2,
so a pool runs over the burn it crosses.

### Where it is spawned

`SceneEngine.burnStone(source, army, at, from, power, ring, still)`, beside the effect it belongs to:

| Explosion | Call site | Power |
| --- | --- | --- |
| The killing bolt of a spell | `spellBurst`: for a library spell whose entry's `mark` is `burn`, else the line after `playVfx("spell", ...)` | The spell's `blast` (1 for a Bishop, 1.75 for the Queen) and its `ring`. Leader bolts of a volley leave nothing. |
| The field gun's round | `playGunCinematic`, the line after `playVfx("slam", ..., "gun")` | The gun's `blast` (2.1). |
| The same captures with no fight shown (reduced motion, the tactical map, cinematics off) | `runMove`, beside the still blood | As above, laid cold. |

The seed is `scorchSeed(combatSeed(sanList))`: the move record hashed as the fights hash it, then mixed with
"burn" as the blood mixes its contact id. The same game leaves the same mark. `getScorchStats()` reports
what is on the board for browser checks.

### Lifecycle

As the blood's, and hooked in the same places:

- a mark stays for the match;
- Undo removes the marks of the plies taken back at once (`scorch.undoTo`, beside `gore.undoTo` on the
  controller's `rewind`), and laying a mark for ply N first removes anything from ply N or later;
- a new game clears them (`scorch.reset`, beside `gore.reset`);
- past the preset's cap the oldest mark fades out over 2.5 s;
- `setQuality` keeps the marks (the pool is one size) and fades the oldest down to the new cap;
- `dispose` frees the geometry and material with the scene.

### Settings

| Setting | Effect |
| --- | --- |
| `low` / `medium` / `high` / `ultra` | 6 / 12 / 20 / 28 marks per match. `low` draws one noise octave and two branch levels, with no ash flecks and no relief. |
| Reduced motion | The mark is there, cold: no embers, no afterglow, no flicker, no fade-in. Same size and place. |
| Tactical map | Shown, cold. A mark is information, not motion. |
| Menu's background board | At most 3 marks, at 0.45 opacity and 0.9 size. |
| Violence Intensity | Not consulted: none of this is blood. |

### Limits

- **The board's tiles are raised blocks with gaps between them** and the mark is a flat quad at the top
  plane, so where soot crosses a gap it hangs over the gap instead of going down into it. The blood has
  the same limit.
- **Dark squares are found by arithmetic**, not from the board's materials: a board drawn with its colours
  the other way round would get ash on the wrong squares.
- **The piece that made the capture then stands on the mark**, and its disc is drawn over the middle of
  it. What shows while it stands there is the scorched square round the disc and the soot thrown
  downrange; the charred heart, the pit and the strike point show once it has moved on.
- **The witchfire sear is the faintest of the four on pale squares**: pale on pale. It reads by its
  grey-blue stain and its rim, not by contrast.
- **Checked** in Chromium on SwiftShader at the `medium` preset (the older arena fallback, post-processing
  off). **Not checked**: bloom on the embers and the look under the newest Play look package on a real
  GPU, frame cost on real GPUs, and Quest (the Quest build has no scorch renderer, as it has no flipbooks).

## Burning bodies

A fire kill no longer plays the authored fall. What a captured piece does is one decision, made once per
kill in `web/src/scene/death/deathStyle.ts` from what killed it, the Violence setting, reduced motion and
whether the physics deaths are loaded:

| Violence | Fire kill (any spell, the field gun) | Any other kill (steel, a musket, pistol or rifle ball) |
| --- | --- | --- |
| Minimal | `fade`: a short flash and the body fades. No char, no flames, no gore. | `clip`: the authored death, as before. |
| Cinematic | `burn`: the burning body. | `ragdoll` when the physics deaths are there, else `clip`. |
| Full | `explode` for the field gun and the Queen's spell when the physics deaths are there; otherwise `burn`. | `ragdoll` when the physics deaths are there, else `clip`. |

A fire kill is a kill that leaves a burn mark, so the two are keyed off the same places: `playSpellCinematic`,
`playGunCinematic` (only a gun with a `wave`, the field gun) and the no-fight path of `runMove`. Each tells the
scene what it killed with (`killedBy`) before the death; a victim nobody spoke for died by steel. Reduced
motion never asks for `ragdoll` or `explode`. The flat tactical map and the menu's background board keep
`clip`. `ragdoll` and `explode` are only returned here: they belong to `death/physics`, and until that sets
`physicsDeaths` they are never returned at all.

### The burn

`slay()` hands a `burn` to `death/burn/burningBodies.ts`, which draws what `burnPlan.ts` plans:

1. **Ignition** on the side of the chest the blast came in on: a small flash, a puff of embers, the first
   flame, and for a spell the bolt's own cast sound, quieter (the audio layer has no fire sound of its own;
   the field gun's ignition is heard in its blast).
2. **The char spreads** from that point for 1.8 s (`charFront`), slowly at first and then at a run, as a
   sphere growing round a world point that rides on the torso, its edge broken by noise fixed to the sculpt.
   Behind the front the paint goes black and matt, the side's glow, rim light and hit flash go out, and a
   web of cracks glows in the ember colour. The edge of the front itself burns bright.
3. **Flames** are sprites of the `fire` atlas, each living about half a second and respawned at a bone a
   few times a second, so they follow the figure. The bones are chosen once (`flameSeats`): the one nearest
   the wound, then each time the bone furthest from those already chosen, so a handful covers the body from
   head to foot; each lights when the front reaches it.
4. **The stagger**, 1.6 s on its feet. A rig with the Pawn clip library (every kingdom's Pawn) reels through
   `hit.stagger-heavy`, `hit.head` and `hit.stagger-light`, each cutting in before the last has recovered.
   Every figure, with or without those clips, also gets the procedural layer (`lurchAt`, `flinchTimes`): it
   reels up to 0.16 of a square off its mark and back, twists, doubles over, and is jolted every third of a
   second. That layer alone is the simpler stagger of a Bishop, Knight, Rook or Queen.
5. **The collapse**: `death.collapse` (the knees give) joined just before the knees go, else
   `death.forward`, else the rig's own death clip, else the rigid topple. The lurch ends on the middle of
   the square and the clip's travel is held to a quarter of a square, so the husk lies on its burn mark.
   `knockDown()` is not called: nothing throws a burning body.
6. **The husk** smoulders (1.4 s on `high`, 0.8 s on `low`): the flames sink to a lick and go out, the embers
   cool towards a third of their heat, black smoke rises, and then the square may be taken.
7. **It leaves** through `clearHusk()` in `sceneEngine.ts`: the husk crumbles to ash and embers where it
   lies, through the burn-away's ember edge, with soot and embers coming off it. It is never hurled or
   swallowed (`banish()` branches to `clearHusk()` first). That one function is the place to change when
   bodies come to be unmade where they lie by other means.

The colours follow the mark on the stone: natural fire for the field gun and for Solforiz, the army's burst
colour for the others (pale cyan, arc violet), embers in the colour of that army's mark (`SCORCH_LOOK[...].glow`).
A spell's flames keep the baked fire's heat (`BurnPlan.flameHeat`, the flipbook's `mono` past 1): a white heart
with saturated edges in the army's colour, so they read as fire and not as a coloured haze. The char itself is
black whoever lit it.

### The char is the figure's own materials

A figure's materials are cloned and patched once, in `installDissolve` (`pieces.ts`), and share one uniform
block per figure. The char is six more uniforms in that block and a few more lines in that one patch
(`death/burn/charShader.ts`), so there is still one program per material and nothing is drawn over the
paint from outside. While `uCharFront` is 0, which is every figure that is not burning, every char line is
skipped or is the identity. `PieceView.setChar(state)` writes the block and `setChar(null)` puts it back
exactly as it was built; no material's own parameters (colour, emissive, roughness, maps) are ever written.

### Undo, a new game, the tray

- Undo, a new game and a change of army all rebuild the board, which disposes every figure and builds new
  ones from the sculpts, with new materials. `rebuildPieces()` also calls `burning.reset()`, which drops
  every burn where it is, gives back the light and lets go of anything waiting on a husk. Nothing of a
  burn is kept anywhere else, so nothing leaks between matches. `getBurnStats()` reports bodies burning,
  husks, crumbling and fading for browser checks: all 0 after an Undo.
- A captured figure stands in the tray unburnt: `resetPose()` clears the char with the burn-away.

### Settings

| Setting | Effect |
| --- | --- |
| `low` | 3 flames at a time (6 on `high`, 8 on `ultra`): its `fire` atlas has 12 slots and a burn never asks for more than 9. No light on the stone, no embers shed during the stagger (only at ignition, the landing and the crumble), half the smoke, a 0.8 s smoulder. The char, its spread, the stagger and the collapse are the same. |
| Reduced motion, or cinematics off | The calm burn: no stagger, no flames, no flash, no flicker, no travelling front, no cast sound. The char comes over the whole body in 0.4 s, the figure falls on its own clip, one slow wisp of smoke rises twice, and the husk goes through the ember edge in half a second without throwing anything. No fight is shown in either case, so the killer already stands on the square while this plays, as it does for every death in that path. |
| Violence Minimal | `fade`: one flash in the spell's colour (none under reduced motion or with cinematics off) and a half-second fade. |
| Tactical map, menu's board | The authored death, as before. |

### Limits

- **Flames are respawned sprites, not attached ones.** Each stays where it was lit and rises, so a fast
  limb leaves its flame a little behind. From the match camera this reads as fire streaming off the body.
- **The front is a sphere in world space.** A limb that swings across it mid-spread chars and un-chars at
  its edge for a frame or two. Once the spread is up the whole figure is charred and nothing can change.
- **A spell's fire is the campfire recoloured**: reduced to brightness, tinted, and given back its heat from the
  frame's green (a white heart, a deeper fringe). It is the campfire's shape in another colour, not a fire of its own.
- **The husk and the capturing piece never share the square**: the husk is gone before the square is
  walked to, as bodies always were. The burn mark is what stays.
- **Sound**: a spell's ignition borrows `spell_cast`, the fall is the recorded body fall, the crumble is the
  soul release every cleared body gives. There is no burning loop, no crackle, no sound of natural fire
  catching and no ash sound in the game, so the burn itself is silent between those.

## Blows on the stone, the conquest ring, the gun and the trail

The board's own hit feedback, outside the flipbooks. Each was graded from films by the VFX audit (11 November)
and changed where it read badly or not at all at the match camera.

- **The strike on the stone** (`strikeImpact` in `sceneEngine.ts`, `Board.impact`): a flash on the struck tile,
  a shock ring, the tiles jolting, sparks and a camera kick, for the plain bolt, the guns and the plain melee
  strike. A library spell draws its own blow, ring and sparks and shakes the camera itself, so it is given only the
  jolt (`board.impact` with no ring and no flare): the plain bolt's strike on top of it was the big blue ring round
  the Glacial crown and a warm flash on the ice spells' wound. A summon draws its own blow too (talons, fire, the
  shadow's blast, the dead's hands), so it gets the jolt in its kingdom's light and the camera's kick, without the
  white flash on the wound or a blade's forge-orange sparks.
- **What a round breaks off a body** (`impactBody` in `sceneEngine.ts`, `spawnImpactShatter` in `shatter.ts`): read
  off what the victim wears on its body (its armour table, `gore/ImpactResolver.ts`). Plate or mail throws steel
  spall and sparks; anything else tears as cloth in its own kingdom's colours (`CLOTH_DEBRIS`). The figures were
  once carved idols, and the debris still chipped marble off Aethelgard's mail and Kwind-09's coats and flaked
  obsidian glass off the Solforiz robes. A directed duel draws no ring
  (`DIRECTED_RING` 0: even at 0.22 it was an orange smear on the stone by the body, and a blade going into a body
  does not light the floor); where its blow draws no blood the small flash stays. The stone's flash, and the
  gun's at the body, are held to `IMPACT_GLOW` (about a square and a half while bright): the field gun's was a
  flat orange-white glow four squares across.
- **The conquest ring** (`spawnConquestClaim` in `strikes.ts`, played by `claimRing`): the victor's colour
  closing in on a taken square, with chips and a warm flash as it seals. Its loop and the army's mark are added
  at half the brightness they were (0.475 and 0.35 at their peak). It is drawn for the player's seat and waits
  for the view to be home: from the duel's shot it spanned three squares over the body beside the tile; at 4/7 of
  its size it still swept across the body in a look at it; and a square is mostly taken while the Claiming's shot
  looks up at the sorcerer, where it was not seen at all. The claim is still heard as the square is taken. If the
  view is not home within 6 s it is drawn at 4/7 (`scale`) under a shot that holds the board, and not at all
  under a close shot (`closeShotHolds`), nor once the square has changed hands.
- **The muzzle jet** (`spawnMuzzleFlash` in `gunfire.ts`, `jetMaterial`): the cone of flame down the line of a
  shot is as opaque as it faces the eye, so its silhouette fades to nothing, white where it faces the eye and
  orange at its edges, and about as long as the flash is wide. Drawn flat, it was a hard white wedge about 2.5
  units long from the side.
- **The weapon trail** is gone: the killing swing now leaves a crescent of light along the real blade (see
  [Flourishes](#flourishes-light-arcs-flakes-and-chips-sigils-gathers)). The pale ribbon it replaced was 0.04 wide
  and 0.35 opaque, revealed as the blow landed with the last 0.25 s of the swing; at 0.006 and 0.16 it had been under
  two pixels at the duel camera.

## Flourishes: light arcs, flakes and chips, sigils, gathers

What a modern stylised game draws over a blow, raised toward the polish of the creator's references (the creator's
Clair Obscur: Expedition 33 videos) in technique and quality bar, with designs of our own: every flourish is in the
colours of the kingdom that kills, never of its side of the board, and no mark is taken from that game.

| What | Where |
| --- | --- |
| The one object the scene owns, its budgets and its hook | `web/src/scene/vfx/flourish/flourish.ts` (`CombatFlourish`) |
| Each kingdom's colours, the budgets, when none is drawn | `flourishPlan.ts` (`FLOURISH_LOOK`, `FLOURISH_BUDGET`, `flourishAllowed`) |
| The killing swing's arc | `arcPlan.ts` (history, envelope, the strip, every vertex), `arcs.ts` (`LightArcs`, `weaponEdge`) |
| Flakes, chips, crystalline fire, smears | `shardPlan.ts` (the plans and the curl-noise wind), `sparks.ts` (`SparkPool`), `chips.ts` (`ChipPool`) |
| The sigils | `sigils.ts` (the four marks as strokes), `glyphPlan.ts` (clock, placement, starburst), `glyphs.ts` (`GlyphBursts`) |
| Gathering ribbons | `gatherPlan.ts`, `gather.ts` (`GatherRibbons`, on the spells' own `Ribbon`) |
| The calls | the "flourishes" region of `sceneEngine.ts` (`flourishing`, `flourishSeed`, `traceKillingSwing`, `flourishKill`, `stampBlow`, `traceRiteBlade`, `summonFlourish`, `castHand`) |
| Tests | `shared/play/flourish-arc.test.ts`, `flourish-shards.test.ts`, `flourish-glyph.test.ts`, `flourish-gather.test.ts` (in `npm run test:play`) |

### The killing swing's light arc

The killer's weapon is sampled every frame, after both fighters' animation and contact IK (and after a rite has moved
its troops), at two points: its tip (the
weapon socket `weapons.ts` puts at the top of the prop) and a point half way back along it toward the hand that holds it
(the prop's own frame, the socket's grandparent: `weaponEdge`, `ARC.share` 0.5). It is sampled unseen from the first
beat of a directed duel, or from the strike of the plain melee capture, and drawn only as the killing blow lands
(`revealArc`, at the decisive marker; in `meleeContact` for the plain capture) with the last 0.3 s of the swing that
brought it home (`ARC.span`), and it goes on tracing the follow-through for 0.1 s. It is whole for 0.1 s and gone 0.24 s
later, thinning as it fades (`arcEnvelope`). Every other motion stays clean: steps, parries and the defender's weapon
leave nothing.

- **Shape.** The surface the outer half of the blade swept: its outer edge is the tip's own path, its body reaches back
  toward the root, as thick as the blade's share (at most 0.42, at least 0.14). Between samples it is a Catmull-Rom
  spline, cut 3 to 6 times by preset, so a fast swing is a curve, not a polyline. Along its length it is a crescent
  (`arcWidthAlong`): full at the weapon, fullest a little behind it, drawn to a point at its tail.
- **A thrust** sweeps no surface: where the blade runs along its own line (the sine of its angle to its path under
  about 0.4) its body turns to face the eye, a stroke of light down the line of the thrust. **A swing seen edge on** leans
  its body the same way, so it is never a hairline. It never flips side between sections.
- **Light.** A crisp leading edge on the tip's path (anti-aliased with the derivative of its own coordinate), a
  white-hot line just inside it, the kingdom's colour through the body falling to its deep colour at the soft inner
  side, streaks of noise along the motion as a brush leaves, hottest at the weapon. A soft halo beyond both edges, drawn,
  because the lowest preset and the recorder have no bloom. Premultiplied: light added, and a little of what is behind
  covered (up to 0.8 under its body, fading with it), so its colour carries on pale marble as on dark stone. Every fragment ends with three's tone-mapping and colour-space
  chunks, and the light is scaled by `vfxGlow`.
- **It never hides the kill.** It parts round the wound: within 0.2 of where the blade went in (the gore system's wound
  point, else the chest) it drops to a fifth of its light (`clearArcAround`). It never shows through the stone.
- **Sparks** leave its leading edge as it is revealed (most at once, the rest through the follow-through), along the way
  the tip was going and off the edge, drawn out over their last 14 ms of flight.
- **A summon's strike.** The shadow colossus is a figure of Korvenia's army the rite borrows and scales to 4.2 times a
  man's height, carrying its cavalry sabre: its weapon socket is traced like a duelist's from the moment the rite is in
  the scene (`traceRiteBlade`: the troop scaled past twice a man's size that has a weapon), and drawn as its blow lands,
  thickened with the giant (`scale`, at most 2.2 times a duelist's arc) and parting round the wound within 0.3. The
  other summons have no blade of ours, so their strike is a virtual blade swept through the victim's chest
  (`LightArcs.slash`), drawn as it sweeps: the wyvern's and the phoenix's talons rake three parallel claws down across
  the chest, Kwind-09's dead two (and the colossus, should its figure be missing, a sabre stroke down from above and
  behind over its seal: radius 0.95, 0.38 deep, through 129 degrees in 0.15 s).
- **It replaces** the pale steel ribbon (`weaponTrails.ts`, removed) on the killing swing, and in the plain capture the
  sprite crescent (`spawnSlash`) wherever the attacker has a weapon; a Kwind-09 courier, who kicks, keeps the crescent.

### Flakes and chips

At a kill (the directed duel's wound, the plain capture's chest) and at a spell's or a summon's blow, `planShatter`
throws:

- **Flakes** in the killer's colours (a quarter of them in its second colour: Solforiz's ember, Aethelgard's pale ice,
  Kwind-09's brass, Korvenia's antique gold) out of the wound and on along the blow, held almost at once by the air (drag
  2.6 to 4.2), drifting down slowly (a pull of 0.3 to 0.75) for 1.1 to 1.9 s. Each is a flat diamond turning in three
  dimensions about an axis of its own: dull as it turns edge on, flashing near white as its face catches the key light
  (the half-vector between a fixed key light and the eye), which is what catching the light is. A little covering, so a
  gold flake is still gold over pale marble.
- **Chips** of dark stone torn up from the floor round the victim's feet, thrown up (0.9 to 1.9 units a second) and on
  along the blow, hanging at the top of their flight and falling back, coming to rest on the stone. Small solids (an
  irregular double pyramid with flat faces, stretched per chip), tumbling, lit by a key light from above with a sheen on
  any face turned to it, and the blow's light glowing on their edges while they are hot. Opaque and depth-writing, so
  they need no sorting; a chip grows in and shrinks away instead of fading, so none pops.
- **The wind.** Both drift on the curl of a slowly turning vector field (`curl`, the same expression in GLSL): it swirls
  but is divergence-free, so the cloud eddies without bunching up or thinning out. The drift is summed along each
  particle's flight in the vertex shader at four points.

Everything is written once into a ring of instanced slots (`SparkPool`, `ChipPool`) and costs nothing on the CPU
afterwards: the flight (exact under drag and a pull), the wind, the tumble and the fade are worked out in the vertex
shader from one clock; only the slots written since the last frame are uploaded. Everything is gone 2.1 s after the blow
(`SHATTER.longest`), well before the Claiming's beat.

### The sigils

A spell's blow (`stampBlow`: every library spell and the plain bolt) and a summon's strike stamp the caster's kingdom's
sigil in the air behind the victim, its heart level with the chest, 0.34 behind it along the floor away from the eye
(`glyphCentre`), upright and turning to face the eye every frame. The body, depth-tested against it, stands whole in
front of its light and its strokes are seen round it (as the Lance's star stands behind its victim). It is lifted so its
lowest stroke clears the stone, and fades into the stone by height besides. The pen strikes the whole mark in 0.12 s, it
flashes white-hot and cools to the kingdom's colour, holds, and burns away from 0.3 s, its strokes breaking into dashes
that go out one by one while it widens a little; it is gone 0.62 s after the blow. As it strikes it throws a starburst:
long streaks fanned out round the whole compass in its plane, fast and held hard by the air, each drawn out over its
last 50 ms of flight, so they shoot out long and shrink to points as they stop; and loose sparks that fall.

The four marks are original, drawn from each kingdom's character (its models' README and its nation sheet in
`docs/legacy/environment/`):

| Kingdom | Sigil | What it is |
| --- | --- | --- |
| Aethelgard | the Six Stones | The clan steading's ring of standing stones and the frost that grows between them: a small hexagon (the hearth), six level arms of frost leaving its corners, each forking once, running out through the six gaps of a broken ring of six stones. Cold cyan-white. |
| Solforiz | the Terraced Sun | The sun rising between two windcatcher towers over three stepped terraces, the Caliphate's terraced fortress cities: a disc with a furnace heart and a fan of eight long and short rays over its upper half. Deep orange. |
| Korvenia | the Eclipse Orrery | The duchy under its eclipse, and its occult academies' armillary: a ring of corona round the eclipsed disc, the bead of light where the sun breaks out at its rim, nine uneven streamers of corona, and two orbits tilted across it, each with its planet. Arcane violet. |
| Kwind-09 | the Spark Gap | A corporation's charter mark: a flat-topped hexagon (a bolt head, the foundry's), the bore inside it, two terminals and the spark that jumps between them (its strokes flicker), and a trace out to a pad on either side, as on a circuit board. Electric blue-violet. |

None is any faith's symbol: no two straight strokes cross anywhere in a sigil (the tests check every pair), there is no
crescent, no star of points, no pentagram or hexagram, and no stroke rises straight up out of the heart (it stands behind
the victim's head, where a spike reads as a horn and a radiant disc as a halo; Aethelgard's arms lie level and
Solforiz's rays fan either side of the vertical). None is the burn marks' own: Korvenia's hex brand is a broken cog round
a lozenge, and no sigil has a cog's teeth or any four-sided figure (tested). The Unmaking's rune and the summons' seals
are rings of abstract script; the sigils have none.

Each kingdom's sigil is one instanced draw: an instance per stroke, a quad over the stroke's own reach in the sigil's
plane, shaded by its distance to the stroke (a straight stroke, or an arc of a circle or an ellipse; a dot is a circle of
no radius), so it stays sharp at any size. Joined strokes overlap at their round caps, drawn dimmer, so a corner is a
joint and not a bead. Four glyphs can be alive at once.

### Crystalline fire

Solforiz's spells (and its phoenix) also break as **blades of fire** round the body (`planFlare`): hard-edged kites of
flame, cut like crystals (two facets and a ridge), thrown round and up from behind the victim and away from the eye, so
they frame the kill and never cross it. Each shoots out to its length (3 to 7.5 times its width) and is drawn back in
within half a second, white at its root, the kingdom's orange through it and deep red at its point. It is added beside
the spells' own fire and the burning body's, which are unchanged.

### Gathering ribbons

As a caster gathers a spell (a library spell from the cast until it leaves the hand, the plain bolt's gather, a Queen's
call to her summon), three to five tapered ribbons of the kingdom's light spiral in to the focus of its staff or wand
(the prop's own casting point, found once and sampled every frame without allocating). Each is a window sliding along
its own spiral, a little over a turn round the hand, tightening and levelling in as it nears it: its head runs in, its
tail follows, and it is gone into the hand before its next pass. All the ribbons of a cast turn the same way, so together
they read as one vortex. A gather is a whole number of passes ending as the spell leaves the hand; it comes up over 0.16
s and goes out over the last 0.12 s. Kwind-09's casts (the arc is all its magic: the Storm bolt and the Snare) also
crackle with small arcs from points round the hand into it, found again 18 times a second, some of them dark on each
tick. Both are the spells' own ribbon (a strip cut once, its place in the world worked out in the vertex shader, drawn as
a soft halo under a hot core): a gather is a few uniforms a frame.

Most spell shots frame the piece and the air over it while the spell gathers (`rites/spellShot.ts`), so the ribbons are
seen where the shot opens over the caster's shoulder (the Lance, the Storm bolt), under the plain bolt's wider framing,
and while a Queen calls.

### Smears on a lunge

While a killer closes for its blow (the directed duel's fight, the plain capture's charge), its chest is watched: only
when it moves faster than a walk (1.7 units a second) does it shed long, faint brush strokes round its body, drawn out
behind it over their last 0.11 to 0.17 s, in a pale wash of its kingdom's colour; how many is set by how far over the
threshold it is, frame rate or not (`smearsDue`). They trail away from where it is going, so they never cross what it is
going for, and they stop as the blow lands.

### Settings and budgets

| Setting | Effect |
| --- | --- |
| Reduced motion | None (they all move); what is in the air is cleared when it is switched on. |
| Tactical map | None; cleared when the map goes up. |
| Menu's background board | None: it stays plain. |
| Undo, a new game, a new army | Everything cleared at once with the board (`rebuildPieces`); `getFlourishStats()` reports all zero. |
| Violence Intensity | Not consulted: none of it is blood. |
| A killing blow's moment ([MOMENTS.md](MOMENTS.md)) | They hang through its hit-stop and the combat feel's (combat/feel.ts): the frame's delta carries the stronger of the two, so an arc revealed on the blow is held whole while the fight's clock crawls and the flakes and sparks thrown on it hang where they were thrown; the flourishes add no hit-stop of their own. Their kept colour is the one hue its black and white keeps (the engine's `blowHue`, on the moments' own `blowAccent`, from the very armies and side the moment is): every colour of the kingdom's own family (within 40 degrees of it) is turned to that hue, its saturation and value kept (`keptLook`), so the arc, the flakes, the chips' hot edges, the sigil, its starburst and Solforiz's fire burn through the black and white in the attacker's colour, where a shade off the kept band (Solforiz's red depth, when the red is the victim's ring) would go grey. The white-hot heart stays white, the stone stays stone, and a second metal (Kwind-09's brass, Korvenia's gold) goes silver with the rest of the frame. The accent is the kingdom's own hue or a few degrees off it, so outside the moment the colours are still the kingdom's. Gathering ribbons and smears come before the blow and keep the kingdom's look. |
| Replays | The same show: every flourish's dice (its shards' scatter, its arc's sparks, its starburst's fan, its ribbons' spirals) are the match's show dice for its ply (`flourishSeed`, on `showDice`), so a replay draws exactly what the game drew, and another match draws others; an older record with no seed draws fresh ones. What a flourish is (which sigil, an arc's path and side, how many shards) is never dice: it follows from the kingdom, the blade's own swing, the blow and the preset. A replay's pause and speed reach the flourishes through the frame's delta. |

| Preset | Arc cuts | Arc sparks | Spark slots | Flakes | Chips (slots) | Starburst | Fire blades | Ribbons (cuts) | Kwind arcs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| low | 3 | 4 | 176 | 6 | 4 (12) | 10 + 6 | 8 | 3 (28) | 1 |
| medium | 4 | 8 | 352 | 14 | 8 (24) | 18 + 12 | 14 | 4 (40) | 2 |
| high | 5 | 12 | 512 | 22 | 12 (36) | 26 + 18 | 20 | 5 (52) | 3 |
| ultra | 6 | 16 | 704 | 30 | 16 (48) | 32 + 24 | 26 | 5 (64) | 3 |

Every preset draws every halo: a lower preset has fewer things, never less glow. `setQuality` makes the pools again at the
new size and drops what was in the air.

### Frame cost

- **Draw calls.** At most: one per arc on screen (four slots), one for every spark, streak, flake, smear and fire blade
  together, one for the chips, one per sigil on screen (four slots), two for a gather's ribbons and two for its arcs.
  A kill with an arc, its shards and nothing else is three draws; a spell's blow with its sigil is three or four.
  Nothing on screen is not drawn (each layer hides itself when it has nothing alive).
- **CPU.** Allocated for the preset when the scene is made and again only when the preset changes. A frame: an arc being
  traced takes two world positions from the skeleton and, while drawn, rebuilds its strip (at most 235 sections, 940
  vertices of 6 floats, written in place and uploaded as one range); the pools advance one clock and upload only slots
  written since the last frame; a sigil and a gather set uniforms. A spawn writes into a slot. Nothing is allocated per
  frame by the flourishes; a summon's virtual blade allocates one small closure when it is struck. A gather that falls
  back to a figure's cast origin (no prop focus) calls `castOrigin()`, which allocates a vector a frame, as the spells'
  own origin does.
- **GPU.** Vertex shaders do the work: a spark's flight with four curl samples, a flake's tumble, a chip's tumble. Pools
  of 176 to 704 quads and 12 to 48 chips (8 triangles each); dead slots are folded out of the picture before rasterising.
  Fragment cost is the strips', the sigils' quads and the halos'. Not measured on real GPUs: checked for correctness only.
- **The hook for a hit-stop.** `CombatFlourish.timeScale` multiplies every second the flourishes are given (1 normal,
  0 held still); the scene's time scale (the hit-stops of a contact and of a killing blow, a fatality's slow motion, a
  replay's transport) already reaches them through the frame's delta, so the hook stays at 1.

### Limits

- **The arc is sampled, not simulated**: a blade whose tip jumps further than it could swing breaks it (`arcStepLimit`:
  0.9, or two and a half times the traced half of the blade if that is longer, for each sixtieth of a second between
  samples, so a giant's chop and a swing filmed at thirty frames a second stay one stroke), and a swing at a very low
  frame rate is a coarser curve. The arc's thickness is the blade's outer half, so a long spear's thrust is a
  stroke at least 0.12 thick facing the eye rather than a swept surface.
- **A summon's slash is drawn through its strike**, not along the summoned thing's own limb or blade (the rite contract
  carries no bones): it is placed by the blow's direction and the victim's chest.
- **Sigils face the eye**: from a camera looking straight down on the board a sigil behind the victim is seen edge on to
  the floor's normal but stays upright to the camera, as any billboard does.
- **Flakes and chips are self-lit** (a fixed key light and the blow's glow), not lit by the arena's own lights or shadowed.
- **Gathering ribbons are seldom seen** under the spells' gather shots, which frame the victim; they are seen over the
  shoulder, under the plain bolt and while a Queen calls.

## Integration notes

World units: a board square is 1.02, the board top is `y = 0`. Recipe sizes are the width of the whole
cell, not of the visible smoke, which fills between a third and two thirds of it.

### Musket smoke (Korvenia's riflemen)

`vfx.play("musketSmoke", muzzle, { direction })` where `muzzle` is the barrel tip and `direction` the
normalised shot direction. A sprite always faces the camera and cannot be turned to the barrel, so the
discharge was rendered looking down the shot: a ragged bloom that is right from any side. The direction
comes from the recipe: three sprites of it leave the muzzle at different speeds (1.5, 0.8 and 0.3 units a
second), the fast one small and gone in a second, so together they draw a jet out along the barrel that
blooms and rolls. The slow one is the body: it plays the whole clip, 3.7 s, and its last two seconds are the
haze that hangs and drifts where the shot was fired. `gunfire.ts` already fires a flash, a ball and a plume
of sprite lobes from `effects.ts`, and keeps a powder-smoke colour per side in its livery table: play the
recipe on the frame of the flash, pass that colour as `tint`, and thin or drop the sprite lobes so the two do
not stack. For a volley, stagger the shots with `delay`.

### Solforiz fire and dark mist

`solforizFire` is two `fire` loops, the second redder, mirrored and out of phase. Spawn at the base of the
flame. It adds light but casts none: pair it with the point light the scene already uses for pyres.
`solforizMist` is three layers of the ground mist at different rates, the widest growing slowly outward.
It is alpha-blended (`additive: 0`) and its tints are near-black violet, between 0.005 and 0.034: it darkens
the stone and the caster's feet instead of lighting them. The first version was tinted about 0.1, which in
an arena drawn at exposure 5 is paler than the floor, so it showed as a violet wisp; if the mist ever looks
pale again, lower the tint, not the alpha. Over the board's dark squares it is a shadow more than a shape,
by design. It runs until `release(handle, fade)`, or for the `life` it is given. `play` returns the handle
of the last sprite only: to stop all of a recipe's sprites, spawn its parts yourself with `vfx.spawn` and
keep each handle, or call `vfx.clear()` when the whole scene resets.

### Spell bursts

`spellBurst` is the first second of `explosion` played fast and small with a `flare` through it.
`arcaneBurst` is the same frames with `mono: 1`, `additive: 1` and a violet-blue tint, so the soot reads as
glowing vapour. Spawn on the target square at board height when the spell lands. `blast` is the whole
`explosion` at full size for cannon and siege captures; its smoke column lasts about two seconds, so
leave the camera on it or cut `life` short. These are bright: with bloom on, tints near 1 are enough.

### Fall dust and heavy steps

`fallDust` at the point where the body meets the stone, on the contact frame: for a ragdoll the frame its
trunk first touches the stone (`DeathPhysics.onTrunkDown`), for a fall the clip plays its planned landing. It
is a sheet, not a cloud: about 1.3 units wide at its widest and a fifth of a unit high, so it lies round the
body and never rises to a wound. `stepDust` at a foot on each heavy footfall, which `plantedAt` in the same
file reports; it is one small sprite, so a Rook's walk costs a handful of slots.

Both take a shade from the square under them (`DUST_SHADE` in `library.ts`, `stoneUnder` and `dustShade` in
`wiring.ts`, applied in `playVfx`), multiplying the recipe's pale stone cream: a darker warm grey over a pale
square, a little paler over a dark one. Off the board they keep the cream. In the cream everywhere, dust had
nothing to show against on pale marble: none of the ten step puffs in the VFX audit's filmed duel could be
seen. Their alphas are higher too (the scuff 0.9, was 0.34; the fall sheets 0.55 and 0.36, were 0.34 and
0.22): the atlases' own alpha averages only about a sixth (the scuff) and a quarter (the dust) where there is
dust, so at the old alphas neither showed on screen at more than about a tenth. Filmed (vfx-blows' duel take,
11-12 November), fall dust now shows as a pale haze round the body as it lands; step dust still did not show
at the duel camera: the scuff is a band a quarter of its cell's height whose lower part the board fade takes.
Filmed close (13 November, `exd5` at medium) with the scuff drawn in bright magenta to find it, every footfall
spawned a puff where it should, behind the heel and above the stone: a strip about ten pixels high, a sixth
opaque, which at its real tint could not be seen. Step dust is now one sprite of the powder puff (`smokePuff`,
0.5 across, 0.75 s, rising a little and growing as it thins): its pivot is the ball's middle, so on the floor
the stone hides its lower half and a dome of dust stands round the foot, under the shin, seated behind the foot
so the foot stays whole in front of it. The ball's own alpha averages about a quarter and thins to nothing at its
rim: at alpha 1 a puff filmed in the duel changed the stone under it by about 2 %, so its alpha is 2.2 and the
renderer holds each pixel at 1 (`flipbook.ts`), which thickens its body and rim and leaves its core opaque. One
sprite: a second layer would not fit the medium budget. Over pale stone it takes a darker shade than the fall dust
(`STEP_DUST_SHADE`): unlit, in the fall dust's grey it came out as bright as the lit marble, and in a close still
of puffs on pale squares not one could be told from the stone. Still none on the low preset, the menu's board or
under reduced motion.

Because these effects are low, their `soft` distance (the fade into the board) is small, 0.03 to 0.05:
a larger one would fade the sheet itself away. Do not raise it without looking. The mist is the exception
(0.07 to 0.1): it is taller, and the longer fade feathers the line where its card meets the stone.

### Quest

The Quest app does not import `web/src` today. The 128 px atlases and `FLIPBOOK_QUEST_BUDGET` are ready
for it, and `flipbookCore.ts` and `library.ts` have no Three.js dependency, but the Quest copy of the
assets and a renderer on IWSDK's Three are still to do. Nothing here has been run in a headset.

## What has and has not been checked

- Checked: frame selection, loop and one-shot behaviour, pooling, replacement, clear and dispose (node
  tests); that the atlas table matches the manifest and the committed files; that the shaders compile
  and draw in Chromium on SwiftShader over the real `BoardView`, including the depth fade, on every
  preset.
- Checked after wiring: each effect in a real capture in Chromium on SwiftShader at the `medium` preset
  (the older arena fallback, since the newest Play look package was not present), filmed on a fixed-step
  clock; that no sprite is alive after an Undo, including one made while dust is in the air.
- Checked for the burning body: the decision table, the spread, seats, lurch, budgets, colours and the
  cleared uniform block (node tests, `shared/play/death-style.test.ts` and `burn-plan.test.ts`); in
  Chromium on SwiftShader at `medium`, filmed on the fixed-step clock: a field-gun kill and three spell
  kills burning Pawns of Aethelgard and Solforiz and a Kwind-09 Knight, the Minimal fade, the calm burn
  under reduced motion, and an Undo after a burn (32 figures, none charred, burn-away or faded, no mark,
  no sprite alive).
- Not checked for the burning body: a rematch or a change of army in the middle of a burn in a browser
  (covered only by `burning.reset()` being called from `rebuildPieces()`), the Minimal fade after its last
  change (the burn-away now takes the weapons the opacity fade left on the stone), the ember cracks under
  bloom on a real GPU, frame cost, and Quest (which has no flipbooks and does not import `web/src`).
- Not checked: frame cost on real GPUs, the look with bloom and grading on a real GPU (SwiftShader turns
  post-processing off), the look in the classic arenas at exposure 1, and anything on Quest.
- Checked for the flourishes: the arc's history, envelope and every vertex of its strip (a swing's leading edge on the
  tip's own path, a thrust and an edge-on swing facing the eye, no fold, no flip), the shards' plans and the wind's zero
  divergence, the sigils' rules (no crossing strokes, no four-sided figure, nothing straight up out of the heart, every
  stroke in its disc, joined ends marked), the glyph's clock and placement, the gather's spiral, the smears' rate, the
  budgets, the colours against each kingdom's spell, the engine wiring, and that every flourish's dice are the match's
  show dice while nothing a viewer would notice (the sigil, an arc's path and side, how many shards) is dice at all (node
  tests, `shared/play/flourish-*.test.ts`).
  In a bench (Chromium on SwiftShader, the arenas' AgX LUT and plain AgX, exposure 1 and 5, pale and dark ground, low to
  ultra): every effect drawn, shaders compiled; `clear()` leaves nothing alive, `timeScale` 0 holds everything still, a
  change of preset rebuilds the pools, disposal is idempotent; a frame's update costs about 0.14 ms of CPU with an arc
  rebuilt every frame. In real captures at `medium`, 1280x720, on the fixed-step clock (Chromium on SwiftShader, the
  merged build with the moments), each beside a take of the build before the flourishes: the Pawn duel (the arc held
  whole through the two held frames of the hit-stop and burning through the black and white in Aethelgard's kept blue,
  the chips and sparks after it), Kwind-09's Snare on a Pawn (the Spark Gap stamped behind the victim with its
  starburst, flashing in the kept blue-violet through the black and white, the shards; the Storm bolt in an earlier take) and Korvenia's shadow army (the colossus's own sabre leaving its arc in the kept violet, the
  Eclipse Orrery, the shards). The colossus's arc was traced and revealed but drawn nowhere in an earlier take: a 30 fps
  frame of its chop jumped further than the fixed limit, breaking its stroke every frame (the limit is now
  `arcStepLimit`); the arcs' own state, logged every frame of the later take, shows one unbroken run of 26 to 29
  samples drawn from the blow to its end. In each take `getFlourishStats()` is zero at the end and again after an Undo,
  and the page reports no shader error.
- Not checked for the flourishes: bloom on the arcs' and sigils' white-hot lines on a real GPU (the recorder has none at
  `medium`), frame cost on real GPUs, the phoenix's and the wyvern's talon rakes and the undead's claws in a filmed
  capture (seen in the bench only), the gathering ribbons in a filmed capture (the spells' gather shots frame the victim:
  logged alive, not seen), Solforiz's kept colour on its gold accent (when it plays White) in a film, a replay of a
  capture in a browser (it draws the same dice by construction, not seen), and anything on Quest (which does not import
  `web/src`).

## Known limits

- **No scene depth fade.** Sprites still meet figures with a hard edge wherever a card does pass through
  one (a musket's smoke rolling through the next rank, a burst wider than its square's occupant). Seating
  avoids the common cases; a depth pass and `setDepth` would remove the rest.
- **Musket smoke has no baked direction.** It is the discharge seen end on, drawn out along the barrel by
  three sprites. From the side a real jet is a cone; this is a row of blooms. A side-on atlas would need
  the renderer to turn a sprite to a direction, which it cannot do today.
- **The dust sheet is a flat card.** It was rendered level with the floor. From the high match camera the
  card leans back and the sheet is foreshortened to a thin band; it does not lie on the floor as a ring.
- **The scuff is small in every sense.** At 128 px it is a soft smear with little inner detail.
- **The arcane burst** is the fire frames reduced to brightness and tinted. Its three additive layers are
  kept under a summed blue of about 1.1 so the core stays violet, but it has the shape of a fireball, not
  of anything arcane.
- **Light is a single scalar** taken from the exposure. Sprites do not pick up the arena's light colour,
  shadows or the spell lights.
