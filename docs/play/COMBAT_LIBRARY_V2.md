# Pawn combat library v2

Current integration loads the source-qualified v2 and retained v1 libraries for all
four kingdoms. New v2 fights use the explicit version-2 sequence record. A
version-1 tuple selects genuine v1 choreography and its clip profile, including
retained duplicate clip ids; it must never be reinterpreted through the v2 catalog.
The old tokens contain no source-rig hash, so a replay on a subsequently replaced
body cannot establish bit-identical historical visuals. Unsupported source rigs
still fall back before the stage; library availability never bypasses rig identity.


`web/src/assets/chess/combat-v2/` is a second clip library for the four kingdoms' Pawn rigs,
published beside v1 for the Combat Director. v1 (`combat-v1/`) was keyframed procedurally in Blender;
every clip in v2 is a professionally made **CC0** animation retargeted onto the same pinned
rigs as v1. Pawn duels are played on v2 (see "In the game" below). The v1 files are untouched and are
still loaded beside it for the clips v2 has no counterpart of.

| | |
|---|---|
| Version string | `crownfall-pawn-combat-2` (`COMBAT_LIBRARY_V2_VERSION` in `web/src/scene/combatAnimationLibrary.ts`) |
| Files | `{wp,bp,ep,kp}.glb` clips only, `{wp,bp,ep,kp}.json` sidecars, `{wp,bp,ep,kp}-skeleton.json`, `provenance.json` |
| Rigs | wp = Aethelgard Pawn, bp = Solforiz Pawn (the Ash Legionnaire), ep = Korvenia Pawn, kp = Kwind-09 Pawn; the same source URLs and hashes as v1, so `supportsCombatSource` accepts them |
| Prop sockets | v1's `combat-v1/prop-sockets-kingdoms.json` (its hash is pinned in the sidecars), the file all four v1 libraries bake from |
| Clips | 30 per rig, 32 s in total, 30 fps, authored timing kept (no clip is sped up or stretched) |
| Size | 891 KB per rig (v1: 529 to 552 KB) |

### The four kingdoms (10 November 2026)

Solforiz's Pawn was regenerated, so `bp` was retargeted again onto the new rig (`/models/solforiz/p-rigged.glb`); the
library baked for the old Rork-hosted rig is gone. `ep` and `kp` are new: the same 30 CC0 clips retargeted onto
Korvenia's and Kwind-09's own Pawn rigs. `wp`'s rig is unchanged; it was rebaked with the others because the generator
and the sockets file changed (four clips moved by under 1.5 cm: the block line follows the new opponent).

- **Korvenia** carries the Charleville with the bayonet fixed. In the game it is a `longArm` hold: `weapons.ts` lays
  it downrange from the two fists every frame, so a stab of the right fist is a bayonet thrust. The bake seats a
  spear of the musket's length for the wrist and the markers, and does not compare the measured tip socket.
- **Kwind-09** carries the shock pike, which is spear length.
- **Neither carries a shield.** Guards, blocks and the bash are baked on the `forearm_guard` socket of
  `prop-sockets-kingdoms.json` (11.5% of the body height in front of the left fist, facing the figure's front): the
  left forearm comes up where a shield would. At run time `pawnCombatant` gives both a `null` shield, so the director
  picks the sequences' shieldless variants: a blow at them is parried weapon on weapon (`clash.parry.steel` and steel
  sparks, both only if the block gate finds the two weapons together, see `docs/play/CONTACT_VFX.md`), and `pawn.bash-thrust`, which needs a shield to
  bash with, is not chosen when they attack.
- Per-rig marker frames differ by at most one frame (`attack.bash` clashes at 17 on wp and 18 on the others), and
  travel by a few hundredths of a square; each sidecar records its own.

## In the game

`loadCombatAnimationLibrary` loads both libraries for a baked Pawn rig (Aethelgard `wp`, Solforiz
`bp`, Korvenia `ep`, Kwind-09 `kp`; the exact-source-rig guard `supportsCombatSource` is unchanged) and installs them as one
set of clips. Where both name a clip (`attack.thrust`, `defend.parry`, `death.backward`,
`recovery.victory`) the v2 motion is installed. The v1-only clips stay: `ready.raise` is the
stance of a selected Pawn, and the underdog sequences (a Pawn felling a Rook or a Queen, which no
live capture plays yet) still name `attack.bash-thrust` and `attack.feint-step`. Korvenia's line
fixes bayonets for Pawn takes Pawn and keeps the musket for every other kill (the directed duel is
tried before the gun branch in `sceneEngine.ts`).

The three standard Pawn fights in `web/src/scene/combat/sequences/pawn.ts`:

| Sequence | Attacker | Defender | Ending |
|---|---|---|---|
| `pawn.bash-thrust` | `attack.bash`, back to `ready.guard` and still for half a second, `attack.thrust` | `defend.block-mid`, knocked back a pace on `defend.dodge-back`, `hit.recoil` (guard open when the spear comes) | `hit.front`, `death.backward` |
| `pawn.thrust-block` | `attack.jab` stopped and held on the shield for 0.4 s, a `defend.dodge-*` off the line to the defender's spear side, `attack.thrust` | `defend.block-mid`, `defend.block-impact`, then `attack.bash` at where the attacker stood | `hit.front`, `death.collapse` |
| `pawn.feint-sidestep` | `ready.feint`, turns with the defender, `ready.guard`, `attack.thrust` | bites: `defend.dodge-*` towards his shield side, turning as he jumps, so his spear side is left to the attacker | `hit.right`, `death.left` |

- **Records.** A move still carries `[%cfcombat 1 crownfall-pawn-combat-1 <attack> <defense> <hit>
  <death>]`. The tuple names the fight (the sequence's `performance`), not the clips, so games
  recorded before the switch replay as the same sequence on the v2 clips, and new games write
  the same tokens. `shared/play/combat-v2-duel.test.ts` pins this.
- **Floor travel.** `rootTravelOf` reads a clip's travel from its pelvis channel when the library
  loads. `PieceView` moves the figure along it while the clip plays and takes the same amount
  back out of the pelvis, so a step ends where the figure stands. A `move` cue with gait `step` or
  `dodge` picks the clip by direction (`combat/travelClips.ts`) and scales the travel to the
  cue's target; feet are held by the clip's own plant and lift markers. A figure driven back a pace
  (gait `step`, backwards) is carried on `defend.dodge-back`, the low MotionBricks shuffle (a boot
  at most 2.5 cm off the board, the pelvis not raised), not on `ready.step-back` (a boot 13 to
  14 cm up and the pelvis 5 to 6 cm, which in a 0.3 s recoil read as a hop backwards). A `run`
  on a rig with no run clip is taken on its walk, quickened, and a figure carried with no stride
  under it keeps its feet grounded, not planted: planted, they were left behind and re-stepped
  after the body, a leg flung up behind it (the Pawn's charge into `pawn.bash-thrust`).
- **Placing.** The attacker's standoff is the spear tip's distance ahead of the figure at
  `attack.thrust`'s `contact` frame, read from the rig. `contactTuning.ts` then sweeps each
  weapon contact against the pose the defender will be in and moves a step by the remainder.
- **Open flank.** `pawn.thrust-block` and `pawn.feint-sidestep` are staged round the shield arm,
  so they fix which flank is the open one (`openSide`) instead of mirroring towards the middle
  of the board.
- **Between clips** a duellist returns to `ready.guard` (a loop), not to the parade stance.

## Sources

All three packs were downloaded from the authors' own itch.io pages without an account or a
payment, and their licence was checked on the page and in the archive. Exact endpoints,
versions, SHA-256 hashes and the full licence texts are in `combat-v2/provenance.json`.

| Pack | Author | Licence | Used for |
|---|---|---|---|
| Universal Animation Library, Standard | Quaternius | CC0 1.0 | jab, feint, light hits, knee-buckle death, walk, relaxed idle |
| Universal Animation Library 2, Standard | Quaternius | CC0 1.0 | shield guard idle, shield bash, guard break, weapon block |
| KayKit Character Animations 1.1 | Kay Lousberg | CC0 1.0 | stab, shield block, dodges, staggers, falls, backward walk, cheer |

KinemIQ was checked and not used: `kinemiq.com` is an empty site template, the pack lives on
itch.io, it has no sword-and-shield set, and its CC0 part is a re-export of the Quaternius
library above (the rest is CC BY). Mixamo was not used.

## Director beats to clip ids

| Beat | Clips |
|---|---|
| approach | `ready.step-forward` (two guarded steps, +0.47 squares) |
| ready | `ready.guard` (loop, breathing), `ready.windup` (anticipation into `attack.thrust`) |
| bash | `attack.bash` (`clash` and `contact` on the shield face) |
| recoil | `hit.recoil` (guard knocked open), `ready.step-back` (-0.26 squares), `defend.dodge-back` (-0.41) |
| thrust | `attack.thrust` (committed, wind-up then lunge), `attack.jab` (quick, from guard) |
| block | `defend.block-mid`, `defend.block-high` (raise and hold), `defend.block-impact` (already raised, absorbs) |
| parry | `defend.parry` (crouched, spear across the body, returns to stance) |
| feint | `ready.feint` (a real fast out-and-back; `feint` marker, no contact) |
| dodge | `defend.dodge-left`, `defend.dodge-right` (±0.34 squares), `defend.dodge-back` |
| hit | `hit.front`, `hit.head`, `hit.back`\*, `hit.left`\*, `hit.right`\*, `hit.stagger-light`, `hit.stagger-heavy` |
| death | `death.forward`, `death.backward`, `death.left`\*, `death.right`\*, `death.collapse` (knee-buckle) |
| settle | `recovery.victory`, `recovery.settle` (loop) |

\* derived: the direction is not the authored one (see Known limits).

## Clips

Frames at 30 fps, as baked on wp. Travel is the pelvis's net displacement in squares as *side
(+left), along (+forward)* for wp / the old bp rig; the current bp, ep and kp values are in their
sidecars and differ by a few hundredths. The rigs get the same frames to within one, because
the markers are read from the same motion.

| Clip | s | Markers (`start`, `end`, `impact` and foot events omitted) | Travel wp / bp | Source |
|---|---|---|---|---|
| `attack.thrust` | 1.60 | ready@9 contact@13 recovery@37 | | KayKit `Melee_1H_Attack_Stab` |
| `attack.jab` | 1.00 | ready@4 contact@8 recovery@28 | | UAL1 `Punch_Cross` |
| `attack.bash` | 0.83 | ready@0 clash@17 contact@17 recovery@24 | | UAL2 `Shield_OneShot` |
| `ready.windup` | 0.17 | ready@5 | | KayKit `Melee_1H_Attack_Stab`, 0 to 0.17 s |
| `ready.feint` | 0.87 | ready@3 feint@6 recovery@20 | | UAL1 `Punch_Jab`, mirrored |
| `ready.guard` | 2.50 | ready@0 (loop) | | UAL2 `Idle_Shield_Loop` |
| `defend.block-mid` | 1.07 | guard@9 | 0, +0.05 | KayKit `Melee_Block` |
| `defend.block-high` | 1.07 | guard@9 | 0, +0.05 | KayKit `Melee_Block` |
| `defend.block-impact` | 1.07 | hit@0 recovery@27 | | KayKit `Melee_Block_Hit` |
| `defend.parry` | 1.23 | guard@7 recovery@26 | | UAL2 `Sword_Block` |
| `defend.dodge-left` | 0.57 | evade@7 | +0.28, 0 / +0.26, 0 | NVIDIA MotionBricks, guard to guard (see below; was KayKit `Dodge_Left`) |
| `defend.dodge-right` | 0.57 | evade@6-7 | -0.31, 0 / -0.26, 0 | NVIDIA MotionBricks, guard to guard (was KayKit `Dodge_Right`) |
| `defend.dodge-back` | 0.57 | evade@6-7 | 0, -0.29 / 0, -0.28 | NVIDIA MotionBricks, guard to guard (was KayKit `Dodge_Backward`) |
| `hit.recoil` | 1.07 | hit@0 recovery@19 | | UAL2 `Idle_Shield_Break` |
| `hit.stagger-light` | 0.67 | hit@0 recovery@16 | | KayKit `Hit_A` |
| `hit.stagger-heavy` | 0.80-1.07 | hit@0 recovery@20-26 | a stumble back, see sidecars | KayKit `Hit_B` to its furthest frame, then a NVIDIA MotionBricks stumble back into the guard |
| `hit.front` | 0.33 | hit@0 recovery@8 | | UAL1 `Hit_Chest` |
| `hit.head` | 0.43 | hit@0 recovery@11 | | UAL1 `Hit_Head` |
| `hit.back`\* | 0.87-1.00 | hit@0 recovery@9-15 | a stumble forward, see sidecars | KayKit `Hit_A` turned 180° to its furthest frame, then a NVIDIA MotionBricks stumble forward back into the guard, feet kept on the board by hand |
| `hit.left`\* | 0.87-1.00 | hit@0 recovery@8-26 | a stumble right, see sidecars | KayKit `Hit_A` turned 90° to its furthest frame, then a NVIDIA MotionBricks stumble to the right back into the guard, feet kept on the board by hand |
| `hit.right`\* | 0.87-1.00 | hit@0 recovery@9-11 | a stumble left, see sidecars | KayKit `Hit_A` turned -90° to its furthest frame, then a NVIDIA MotionBricks stumble to the left back into the guard |
| `ready.step-forward` | 1.33 | ready@40 | 0, +0.47 / 0, +0.45 | UAL1 `Walk_Loop` legs, `Idle_Shield_Loop` upper body |
| `ready.step-back` | 1.07 | ready@32 | 0, -0.26 / 0, -0.25 | KayKit `Walking_Backwards` legs, `Idle_Shield_Loop` upper body |
| `death.forward` | 2.63 | hit@0 land@51 | 0, +0.14 / 0, +0.13 | KayKit `Death_B` |
| `death.backward` | 1.13 | hit@9-10 land@25 | see sidecars | NVIDIA MotionBricks stagger, then KayKit `Death_A` from its half-way frame (was `Death_A` alone) |
| `death.collapse` | 2.40 | hit@19 land@27 | 0, -0.40 / 0, -0.38 | UAL1 `Death01` |
| `death.left`\* | 1.13 | hit@4-10 land@25 | see sidecars | the staggered `death.backward`, whole-body quarter turn |
| `death.right`\* | 1.13 | hit@9-10 land@25 | see sidecars | the staggered `death.backward`, whole-body quarter turn |
| `recovery.victory` | 1.67 | victory@6 recovery@46 | | KayKit `Cheering` |
| `recovery.settle` | 2.50 | recovery@0 (loop) | | UAL1 `Idle_Loop` |

## MotionBricks clips (22 November 2026)

`defend.dodge-left` on all four rigs is now generated with NVIDIA MotionBricks (offline, on the CPU), between the rig's
own `ready.guard` poses and the same pose moved 0.8 to 0.9 of the old clip's travel to the left, and baked through this
library's own retarget, props and markers (`scripts/motionbricks/`, [intake](../MOTIONBRICKS_INTAKE.md)). It was adopted
because it measured better on every rig: the planted feet no longer drift (slide 0.79 to 1.07 cm down to 0 cm), the
feet no longer sink under the guard stance (3.5 to 6.4 cm down to 0 to 5.3 cm), the largest joint speed jump falls from
644 to 163-203 deg/s, no frame is airborne, and the clip starts and ends in the guard (30 to 41 degrees from
`ready.guard` frame 0 at its worst joint, against 82 to 114 for KayKit's neutral-stance dodge). It is 0.57 s long
instead of 0.40 s; `playTravelClip` plays travel clips over the cue's duration, so the choreography's timing is
unchanged, and the travel (0.26 to 0.28 squares) still clears the quarter square the tests ask of a dodge.

`defend.dodge-right` and `defend.dodge-back` followed on 22 November 2026 (the pieces pass), on all four rigs, from the
same generation. They were held back at first because each was a hair worse on one soft measure on one rig (the right
dodge's hover on ep, 0.35 cm; the back dodge's two airborne frames and 0.96 cm of slide on wp and two airborne frames on
ep). They were adopted on the pieces pass's rule that a clip which plainly looks better and is not worse on a hard fault
may go in: the KayKit dodges start from a neutral stand and end leaning out, and sink the feet 5.9 to 8.3 cm into the
board on every rig; the MotionBricks dodges go guard to guard and sink them 0 to 5.2 cm. The back dodge stays a short hop
back (a pace of 0.26 to 0.30 squares, above the quarter square the tests ask). Both are 0.57 s instead of 0.40 s;
`playTravelClip` plays them over the cue's duration (at up to 1.35 times their speed), so the choreography's timing is
unchanged.

The backward fall (and the left and right falls derived from it) gained a stagger on the same pass. KayKit's `Death_A`
falls like a plank: the body tips straight back from the heels and is down in half a second. MotionBricks cannot make a
fall (it lowers the pelvis straight through the board when asked for a lying pose), but asked to go from the hit pose to
the authored fall's half-way pose, moved a quarter metre back along the fall, it makes a believable stumble: a step or
two back with the knees giving. That stumble (17 frames) and the authored fall from its half-way frame on were baked
together through this library's retarget, props and markers (`scripts/motionbricks/pieces/stagger_death.py`,
`death_batch.py`). The fall now lands at frame 25 instead of 15 (0.83 s; the duel gives a fall 1 s, so `deathTiming`
plays all of it at its own speed). Feet below the board at rest are unchanged (4.7 to 6.4 cm, the lying pose's own); the
planted-foot slide is 0.4 to 1.9 cm against 0 to 2.4; the backward fall's first `hit` marker moves to the stagger's end
(frame 9 or 10). Adopted on all four rigs on the rule that a clip which plainly looks better and is not worse on a hard
fault may go in. In a Cinematic or Full match the ragdoll takes the body over part-way down (DEATHS.md).

Hit reactions, same pass. The heavy stagger and the blow from the right now stumble and recover: the authored reaction
plays to the frame the chest is thrown furthest, and MotionBricks takes the body from there to the rig's own guard a
short step (0.1 to 0.22 squares) along the way it was thrown, so it steps to catch its balance and comes back up into
the guard (`scripts/motionbricks/pieces/hit_batch.py`). The heavy stagger drags its feet less (63 to 35 cm of foot skid
along the board, measured on the clip) and never leaves the floor; the blow from the right moves its feet 1.6 to 2.1 cm
along the board against none (the old one barely moved at all). The blow from the left and the blow from behind were
made the same way, but as generated they sank a foot up to 4.1 cm into the board on one rig and dragged a foot 20 to 44
cm along it. They were finished by hand (`pieces/hit_fix.py`): two-bone IK lifts any ankle whose ankle or toe goes under
its standing height, and each foot is re-planted (it either stands still or steps through the air), which leaves no foot
in the board and 2 to 7 cm of skid (the toe rolling). Adopted on all four rigs. (A mirror of the right-hand stumble was
tried first: 15 to 19 cm of skid and 2.2 cm into the board on kp.) A blow stopped on the guard now rocks the one who
stopped it back along it with the guard held up (`PieceView.rockOnGuard`, the living rig's impact).
In the duel the hit is now chosen by where and how hard the blow lands as well as its side (`hitReaction`,
`combat/deathWeight.ts`): from the front, a blow a quarter of the figure's height above the chest plays `hit.head`, one of
power 1.3 or more `hit.stagger-heavy`, one under 0.9 `hit.stagger-light`. Every duel ends in a death, so there is no
knockdown and get-up to play: a blow that would knock a Pawn down is its killing blow, and it falls.

Kept, and why: the jab, the thrust and the
staggers were worse or too slow (the model's shortest generation is 18 frames, so a guard-to-contact-to-guard attack
lands its contact two to three times later than the authored one). Numbers per rig: the intake document.

Each MotionBricks clip's `source` names pack `motionbricks`, its seed and recipe and NVIDIA's notice; `provenance.json`
has a `generated.motionbricks` block (tool, NVIDIA Open Model Agreement, notice line, date); each sidecar's `overlay`
records the overlay generator's hash, while `generatorSha256` still covers every CC0 clip of the bake.

## Metadata

Each clip's `extras.crownfall` (and the identical sidecar entry) keeps v1's fields (`id`,
`version`, `archetype`, `tags`, `fps`, `duration`, `markers`) and passes
`validateCombatMetadata(value, archetype, clip, COMBAT_LIBRARY_V2_VERSION)`. Added fields:

- `source`: pack, file, clip, the seconds used, and whether it was mirrored, turned or layered.
- `derived`: present only on the five clips whose direction was changed.
- `loop`: true for `ready.guard` and `recovery.settle`.
- `rootTravel`: pelvis displacement in squares, `net`, `peak` and a per-frame `track`.
- `contact` (attacks): `weaponTip` or `shieldFace`, its frame, and where it is at that frame in
  rig metres and in squares from the fighter's origin.
- `blockLine` (blocks): the height the shield centre is held at, and how close IK got it.
- `land` (deaths): frame, pelvis height and torso height at first ground contact.
- `footLockResidualMetres`: the worst distance a locked foot was left from its lock.

### Where the markers come from

No marker is a fraction of the clip. Each is read from the baked Pawn motion:

- `contact` / `clash` / `feint`: the frame the driving hand reaches its furthest forward point,
  where its velocity reverses. The spear hand drives thrusts, the shield hand drives the bash.
- `ready`: the last near-still frame before that drive. `recovery`: the hand is 90% of the way back.
- `guard`: the shield (or, for the parry, the crouch) reaches 95% of its travel.
- `evade`: the pelvis is 0.2 m off the line it started on.
- `hit`: the frame before the chest reaches 15% of its peak speed.
- `land`: the first frame the pelvis or the chest comes within 3 cm of its resting height.
- `foot_*_plant` / `foot_*_lift`: the foot-lock intervals. A foot in the air at frame 0 gets a lift at 0.

### Root motion

v1's convention is kept: travel lives in the `Hips` translation and there is no separate root
channel. `PieceView` (`pieces.ts`, `lockRootMotion`) pins its root bone's x/z to the bind
pose for everything except deaths, so the figure treads in place unless the Director moves
its group. Drive the group along
`rootTravel.track` (squares, per frame) for the steps, the dodges and the blocks.

## How it was retargeted

`scripts/chess/build_combat_library_v2.py` extends v1's bake (same empty-node scene, GLB
merge, marker extras and manifest) and calls `scripts/chess/combat_retarget.py`:

1. **Bone map and rest-pose alignment.** Quaternius (65 joints) and KayKit (23 joints) are
   mapped onto the Pawn's 24 joints. Each Pawn bone is turned by the shortest arc from its bind
   direction (A-pose) to the source's reference pose (T-pose); source rotations are then
   applied as world-space deltas from that reference.
2. **Pelvis.** Horizontal travel is scaled by the smaller of the head-height and leg-length
   ratios. Height maps standing to standing and lying to lying.
3. **Planted feet.** A source ankle that is low and slow is a plant; the Pawn's foot is locked
   there with two-bone IK and released over five frames. Falls instead stand the pelvis on the
   locked feet, then rest the body on the board. In-place gaits take their travel from the
   planted foot.
4. **Spear and shield.** The sources swing swords or empty hands. The right wrist is turned so
   the spear is carried upright, levels onto the attack line as the arm cocks, and comes back up
   in recovery; in the parry it lies across the body; in a fall it ends flat on the board. The
   left wrist turns the shield face to the opponent in guards, bashes and blocks, and block
   clips pull the shield centre onto the thrust line (chest height for mid, head height for
   high) with two-bone IK. Only wrists and the blocking arm are changed, never the timing.
5. **Markers** as above.

Rebuild steps are in `scripts/chess/README.md`.

## Previews

`scripts/chess/render_combat_previews.py` merges the real skinned Pawn with the library,
imports it through Blender's glTF importer and renders it with Cycles on CPU. Spear and
shield are plain stand-ins placed with the hand frames `weapons.ts` gives the real props. The
yellow post marks v1's standoff; the board squares are to scale.

- `docs/play/evidence/combat-v2-2026-11-10/{wp,bp}/<clip>.jpg`: one contact sheet per clip.
- `docs/play/evidence/combat-v2-2026-11-10/{wp,bp}-montage.mp4`: every clip in order, 10 fps.

## Known limits

- **Five clips are derived, not authored.** The free Standard tiers have no hit from the back
  or the sides and no sideways fall. `hit.back/left/right` are `Hit_A` with its reaction turned
  about the vertical axis; `death.left/right` are the backward fall with a quarter turn eased
  in over the first eight frames. They are tagged `derived` and say so in the metadata. The
  hits are subtle. Authored versions exist in the paid Pro tiers (also CC0).
- **`ready.feint` and `ready.windup` are not `attack.*`.** The validator requires exactly one
  `contact` on every attack, and a feint has none.
- **The wind-up is 0.17 s.** That is all the anticipation the stab has. `attack.thrust`
  already contains it (frames 0 to 9).
- **Mixed house styles.** KayKit is snappy and exaggerated; Quaternius is closer to natural.
  Clips also start from different stances: KayKit from a neutral stand, UAL2 from the shield
  guard, the jab and feint from a boxing guard. Crossfade between them; `ready.guard` is the
  safest hub.
- **Reach differs from v1.** At `contact` the spear tip is 0.69 squares ahead (v1's standoff
  is 0.55), the shield face 0.21. Clips are not bent onto v1's body target; use each clip's
  `contact` to place the attacker, and let `ContactIK` do the last centimetres.
- **Runtime contact was measured in the browser, not with `verify_pawn_contacts.mts`.** The
  duel harness (virtual clock, software WebGL) reads the tip-to-torso distance on the strike
  frame and the tip-to-shield distance at a block; the numbers are in the pull request that
  switched the duels to v2.
- **The run in is a slide where the stride clips cannot be fetched.** `walk` and `run` come from
  the model host; without them the approach is a glide (as before), and only the steps and
  dodges inside the fight are taken on v2 clips.
- **`defend.dodge-back` is a short hop.** On the MotionBricks clip both feet are off the floor for two frames on wp and
  ep (the KayKit clip it replaced hopped as well, with its feet sunk into the board).
- **Props are wrist-only.** No finger poses or joint limits; in the parry and the guard the
  shield can cross the forearm, and the previews use stand-in props, not the game's meshes.
- **Left out on purpose:** `Hit_Knockback` (throws the body 1.3 squares) and `Sword_Dash`
  (1.6 squares) exceed the Director's drift limits; the UAL sword combos are slashes.
- **Blender output is not bit-identical across versions.** Baked with bpy 5.2.3 LTS.

## Tests

`shared/play/combat-library-v2.test.ts` runs under `npm run test:play`. It reads all four GLBs
from disk and runs the runtime's own `validateCombatTracks`, `validateCombatMetadata`,
`installCombatMetadataEvents` and `supportsCombatSource` on every clip, then checks the
manifest, generator and provenance hashes, that only the pelvis translates, the required clip
list, dodge travel of at least 0.25 squares, fall direction and landing, and that every clip
names a CC0 source in the provenance manifest.
