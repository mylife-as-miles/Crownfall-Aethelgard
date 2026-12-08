# Living chess pieces

The Desktop chess renderer layers secondary skeletal motion over the existing
rigged GLB figures and their authored walk, run, attack and death clips. It does
not change legal moves, board anchors, captures or character models. Decision
clocks exclude input-locked animation time; the world clock is unaffected.

## Behavior

- The moving figure uses its walk/run clip on Low as well as higher presets.
  Low still skips the army's continuous idle animation.
- A defender braces its upper body and looks toward the approaching attacker
  or caster. Nearby witnesses briefly look toward an impact.
- Contact drives a directional chest, head and arm recoil. The spring settles
  over the existing death animation; the corpse does not resume breathing.
- Heavy attackers hold their clip during the existing contact pause (at most
  140 ms). This holds the local performance. Neither player's decision clock
  runs while that presentation owns input.
- Idle breathing and small head turns supplement the authored idle clip when
  the quality preset enables idle animation.

## Paired combat

`PairedCombatDirector` reserves both fighters for one performance. Its melee
runner waits for the attacker to approach and the defender to face it, then
coordinates anticipation, the strike marker, contact, recovery/death and the
advance onto the captured square. Existing camera framing, bone-attached
weapons, sound, sparks, board impacts and particles remain owned by their
current systems and run from those cues. Ranged captures use the same session
for turning, casting, projectile flight, contact, death and advance.

The session advances after the skeletons with the very same frame delta. A
browser stall cannot let a wall timer skip ahead of the attack or finish the
death while its skeleton is still standing. The swing cue and impact use an
absolute contact marker, avoiding accumulated frame rounding between cues.
The controller resumes decision clocks when presentation finishes, including
after a failed effect. Animation time does not spend the opponent's turn.

Pair staging targets the defender's actual location. In en passant that is a
different square from the attacker's final destination. Static board inputs
are preserved. Rebuilding the board or leaving cancels the session, releases
both reservations and prevents stale contact/fall/advance callbacks. Existing
procedural attacks remain the fallback if a clip is unavailable.

Both Pawns now have 16 additional Blender-exported skeletal clips each:
three polearm attacks (thrust, shield bash/thrust, feint/step/finish), three
defenses, three staggers, three directional deaths, two ready poses and two
recoveries. Their existing spear/tepoztopilli and shield identities are kept.
The library contains animation channels and markers, not replacement models.

The legal move's circumstances and recent recorded performances select a
compatible attack/defense/hit/death tuple. The choice is stored in a versioned
PGN comment and exposed in replay frames. A block, parry or dodge adds a visual
exchange; it cannot cancel an already committed legal capture. The King is
still never captured. Old PGNs and unmigrated classes retain existing playback.
Match Replays perform every recorded move again through the same controller
and renderer, so a recorded tuple plays its complete capture cinematic, and the
show's other choices are drawn from the match's recorded seed
([PLAY_REPLAYS.md](../PLAY_REPLAYS.md)).

Blender Action pose markers supply contact times and planted/lifted foot
intervals. Embedded markers and optional `PieceAnimationSet.events` JSON
sidecars use `animationContacts.ts`, adapted from draft PR #3. Only actual
exported sidecar URLs should be listed. Missing/invalid optional sidecars keep
legacy timing. Unmarked non-Pawn clips still use the original contact fractions;
their migration is not complete.

`ContactIK` is the single optional post-mixer solver. It corrects the real
equipped weapon tip toward the defender's current torso, the shield toward a
guard/clash target, and feet during authored stance intervals. The defender is
resolved before the attacker. It validates joint ancestry and aliases, keeps
joint translations/lengths intact and caps arm corrections at 0.35 radians,
leg corrections at 0.65 and endpoint orientation corrections at 0.5 per sampled
pose. It restores the sampled pose before the next mixer frame, so corrections
never accumulate. Unsupported chains are skipped. Idle/unselected pieces do
not continuously solve contact IK; reduced motion/tactical mode disables it.
Per-weapon visual calibration across all classes remains outstanding.

`LivingPieceRig` restores each sampled bone quaternion before the next mixer
evaluation. It never modifies shared clips, joint translations, mesh geometry
or board positions. World-space impulses are converted to each bone's local
frame, so recoil works with either army facing any direction. The real rigs use
`Spine`, `Spine01`, `Spine02`, `neck`, `Head` and upper-arm joints; Mixamo-style
names are also recognized. Unrecognized/unrigged assets keep existing fallbacks.

## Upper-body layers (the Spine Proxy)

A figure used to play one clip at a time, so a killer walked into its fight with the walk's idle arms and only
wound up once it had stopped. `web/src/scene/animation/` lets a figure play an upper-body clip over whatever its
legs are doing: `PieceView.playUpper(id, { fade, rate, from, hold, loop, delay, until, release, weight, owner })` and
`stopUpper(fade, { owner, after })`, where `id` is an authored combat variant (`ready.guard`, `defend.block`,
`attack.strike`) or one of the figure's own clips (`aim`, `reload`, `attack`).

- **Masks.** `layeredPose.ts` `bodyMask` splits the skeleton every army shares at the lowest spine bone: the Hips,
  the legs and the armature root stay the lower clip's; `Spine02` and everything under it (spine, neck, head,
  shoulders, arms, hands) take the upper clip.
- **Why a mask alone is not enough.** The lower clip owns the Hips and the whole upper body hangs off them, so a
  masked torso still swings with the walk's hips and faces wherever the pelvis faces. The fix is the idea of Kevin
  Iglesias's [Spine Proxy](https://www.keviniglesias.com/spine-proxy.html): give the spine the rotation it has in the
  figure's frame in the upper clip. No proxy bone or asset is added (and no code is taken from his scripts): each
  frame the upper clip's own Hips and `Spine02` tracks are evaluated at the layer's time and the spine's local
  rotation is solved under the hips the lower clip left, `spine = hipsNow⁻¹ · hipsUpper · spineUpper`, blended from
  the lower clip's own spine by the layer's weight. It works for every clip and rig the game has.
- **Order.** `UpperBodyLayer.apply` runs after the mixer, the root travel and the root hold, and before the arms are
  aligned and before `LivingPieceRig`, the downfall pose and `ContactIK`; each of those layers over it and restores
  to it, and it restores the exact sampled pose before the next mixer evaluation. It writes rotations of the upper
  bones only: the hips, legs, every translation, the feet and the board anchors are never touched.
- **Weights.** A layer's weight moves at a steady pace (a fade arrives in exactly the seconds asked, from wherever
  it stands) and is read through a smoothstep; a new clip crossfades with the one it replaces. Its clock is the
  figure's animation delta (contact holds, hit-stops and a fight's skip included): no wall time, no randomness.
  Any full-body clip played afterwards (a strike, an aim, a hit, a death) lets the layer go; a walk or the stance
  does not. Death, the downfall's held stance and a reset drop it.

Where it is used:

- **A charging killer arrives in guard** (`playCaptureCinematic`, every hand-to-hand capture the Combat Director
  hands back). Over its last two footfalls (its whole charge when that is shorter, at most 0.8 s) the upper body
  comes up into its guard while the legs still run: the library's `ready.guard` loop (combat-v2 Pawns), combat-v1's
  `ready.stance` held at its `ready` marker, else the blow it is about to throw held at its wind-up
  (`layeredPose.ts` `chargeGuard`). It stands over the begging victim in that guard. When the blow starts, nothing
  about its timing moves: the strike clip starts on the same frame as before, and the guard gives way over the
  blow's own wind-up (`guardHandover`): a different guard blends into the wind-up, a held wind-up holds until the
  clip has caught up with it, so the arms never drop back. Impact frames, sounds, wounds, the light arc and the
  combat feel's glint and trail are as they were. On Low, where the stance stands still, the guard is held still.
- **A wary or resolved witness raises its guard** over its planted feet (`PieceView.applyBoardReaction`): the duel
  guard loop, else a block held at its `guard` frame (`witnessGuard`), weighted by how far the feeling reaches it
  (the cue's grip against the pose's), coming and going on the cue's own delay, onset, duration and release. Any
  other look, a cleared look or the figure setting off lets it go. Only an idle figure with its living motion on
  does it (never under Reduced Motion, on the map or in the menu tableau), never over a layer a fight asked for.
  Figures whose library has no guard keep the plain reaction.
- **Gunners are left as they are.** Korvenia's King, Rook and Pawn never walk while their gun is up or loading: the
  shot is fired from where the gunner stands, it reloads standing while the body is cleared (the drill needs under a
  second of a beat of about five), and it walks onto the square only after both, as the gun beat's own rules ask.
  On that walk the long arm is already laid downrange by `weapons.ts` (`alignHeld`), so it reads as carried at the
  hip, not swung. There was nothing for a layer to fix; layering the aim over that walk would turn a calm advance
  onto a cleared square into a levelled one.
- Left alone on purpose: the Combat Director's duels (their choreography already stages the approach and the guard
  clip by clip), the downfall, the rites, the Claiming and the fatalities, which own the bodies they pose.

## Voices

The figures also speak about what happens to them. `web/src/scene/boardVoices.ts` reads each move as the game
controller announces it (its `move` event, before the performance) and asks the rules in
`shared/play/gambit-barks.ts` who remarks on it and when. The line is said at the moment it belongs to: as the unseen
hand lifts the piece ("Where am I?", "Who moved me?"; a knight's leap and a king's step forward or back have their own
lines), as the piece lands (it stands where it can be taken, it got out of reach, it stands beside the enemy king or
where a comrade just died; a piece it now threatens answers), after a kill (the killer, an avenger, or a comrade who
saw the fall), as a castling's rook lands, and as a promoted piece is remade, which from then on speaks in the voice of
what it became. Nobody speaks once slain or while being claimed: a line is said only by a figure still standing on its
square. The same pieces murmur as a game begins and speak into a long silence.

A footsoldier keeps one of its kingdom's two voices all game, by the file it started on, so its plea and its death cry
are in the voice it spoke in. The mixer (`audioManager.ts`) keeps the floor: a reaction never starts over a plea, a death
cry, a whisper of the fallen or a king's line, and one that is sounding when such a line begins is faded out (80 ms) as
it begins; Undo and a new game fade it too. Its subtitle names the speaker and the side it speaks for, goes up as
the voice starts (a reaction is said a moment after its piece lands) and comes down a little after the last word.

On a board with voices, the hand's soft pull (choosing a piece, or a computer's move) and its release (a figure set
down) replace the old wooden tick and knock, and each figure's gear (plate, mail, robes, a coat, an industrial rig)
sounds once as it sets off. Footfalls follow what each figure has on its feet (`STEP_TIMBRE`). None of these, and no
footfall, for a figure the camera cannot see. The menu's background board keeps its wooden taps and hears no voices.
The cast, the lines and how they were checked are in [the match sound's README](../../web/sound-design/gambit/README.md).

## Controls and compatibility

The arena opts into `PieceVisualOptions.dynamicMotion`; other PieceFactory
consumers retain their existing presentation. Reduced Motion and tactical
counters clear and disable the added reactions. Promotion-created figures use
the same setting. Reset/undo and captured-tray reuse discard all pending recoil,
attention and contact holds.

No dependency or renderer upgrade is required. The implementation uses the
existing Three.js AnimationMixer and skinned models. The two Pawn libraries add about 1.1 MB before transport
compression. Standalone Quest currently has no immersive chess
arena; its menu/world build remains a regression check, not visual or headset
validation of these Desktop animations.

## Verification

`web/src/scene/livingPieceRig.test.ts` tests actual bone rotations, directional
recoil under rotated parents, exact restoration across 360 mixer samples,
stationary anchors/joint positions, defensive/witness reactions, disabled motion,
local contact timing, death recovery and unrigged fallbacks.

`web/src/scene/animation/*.test.ts` test the upper-body layers on the real rigs and clips: the mask on every baked
skeleton, the spine's rotation in the figure's frame matching the upper clip's to 1e-6 radians under six lower clips
that swing and turn the hips (and a plain mask failing it), hips, legs and translations left exactly as the lower clip
put them, exact restoration, weight blending and fades, held wind-ups, delays, releases and hand-overs, and
PieceView's guard choices for a charge and for a witness.

`web/src/scene/pairedCombat.test.ts` tests simultaneous approach, clip/contact/
death timing, stalled frames, missing clips, exclusive actor reservations,
stale-board cancellation, effect failures and en passant staging.

The additional library, event, IK, controller and shared Play tests check the
original bind hierarchy, real marker times, bounded joint changes, pose
restoration, distinct attacks/falls, legal capture outcomes and PGN reimports.
`scripts/chess/verify_pawn_contacts.mts` measures six weapon impacts and two
shield clashes against the actual source skins and equipped props. Source
downloads, hashes, authoring and rebuild steps are in
[`scripts/chess/README.md`](../../scripts/chess/README.md).

PR #3's marker/exporter and hierarchy checks are integrated here without merging
its unrelated audio branch. This is development-branch integration, not a merge
or deployment of that draft PR.

Run `cd web && npx vitest run`, both production builds and the root
`npm run check:sync`. In a real Local Duel, test `e4 d5 exd5`, then Undo. Keep
motion enabled to inspect the movement; software-GPU recordings establish visual
integration, not target-device performance. Melee pawn evidence does not establish
every rank's weapon contact or caster timing; those still need visual review.
