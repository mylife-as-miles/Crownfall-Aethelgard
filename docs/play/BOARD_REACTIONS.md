# Living battlefield reactions

The Play renderer coordinates spectators through `BoardReactionDirector` and
the existing `LivingPieceRig`. The Combat Director retains the active duel;
the chess controller retains legal moves, clocks and results. Observer cues
change bone rotations on the existing figures and preserve their board anchors,
joint translations, feet, equipment attachments and shared animation clips.

## Runtime behavior

`SceneEngine` dispatches movement, impact and fallen-ally events at the existing
animation beats. Captures use the actual victim location, including en passant.
Active attackers, defenders and castling actors release any observer overlay.
Captured, dying and off-board tray figures are excluded from the witness roster.

The policy considers distance, victim faction, rank, approximate board-space
visibility and event priority. Standing pieces can block a narrow sight segment;
this is a board-space proxy, not mesh/terrain ray tracing. A witness also reacts
only to what lies within 110 degrees of its army's home facing: nobody turns to a
death behind its back (check and mate, a state rather than a sight, are exempt). A
look that would go through another figure goes to the body instead. A few witnesses
react, while the rest retain their current animation. Per-actor cooldowns,
duplicate event suppression and a total active budget prevent reaction storms.

| Preset | Maximum meaningful observers | Layer |
| --- | ---: | --- |
| Low | 4 | Head and neck (a killing moves the upper body) |
| Medium | 8 | Upper body |
| High / Ultra | 12 | Upper body |

What a moment means changes who reacts and how. The battle memory, read from the
move list, tells a companion's fall from a stranger's, a veteran's, the Queen's and
the King's last guard. The witnesses answer with grief, mourning, a glance, rage,
dread, resolve, a wary watch or vindication. See [BATTLE_MEMORY.md](BATTLE_MEMORY.md).

Pawn profiles flinch strongly at nearby allied losses and tighten their grip.
Knights turn alertly into a challenge. Bishops watch with restrained motion.
Rooks raise a protective posture. Queens hold a composed gaze without a recoil.
Kings show controlled tension. Profiles and budgets are in
`web/src/scene/boardReactionDirector.ts`.

`LivingPieceRig` blends delayed, bounded observation angles over the sampled
pose and restores the exact sampled rotations before the next mixer evaluation.
A new look takes over from the old one without a snap, and a look that is let go
eases back over a third of a second (a reset or a death still cut at once). It
reuses scratch vectors/quaternions. No new models, full-body animation
downloads, physics simulation, navigation or per-frame decisions are introduced.
The existing contact IK remains the only contact solver.

## Royals and checkmate

`boardRoyalThreat` reads the authoritative FEN through the existing chess.js
engine. It finds actual attackers, including discovered and double checks.
The checked King looks toward the nearest legal threat and holds a guarded
posture. Nearby protectors react within the same observer budget. Tension grows
slightly with the count of recorded checks against that King, and with the share
of his guard that has fallen (battle memory). History drives
this count, so undo does not leave a separate emotion record behind.

Royal reactions wait until the active move has settled. Repeated clock/state
notifications do not replay them. Clearing check releases the guarded overlay.

On actual checkmate the King first takes a defiant living posture and the
battlefield quiets (head glances stop, breathing slows). From there the ending
is the downfall, below. The King is neither slain nor removed. Stalemate and
other draw results do not use it.

## The downfall: checkmate, resignation and time

Chess decides what happens. Crownfall shows how it happens. The story decides
what it means. A checkmate is the collapse of an army and a sovereign's defeat,
not another fatality: after the mating move has resolved (a capture's fight
plays first, as usual), the beaten army learns it from its King outward, and
then the King alone breaks, lets his weapon fall and goes down on one knee. He
is never slain, never claimed, and no death clip plays.

The code is `web/src/scene/downfall/`: `downfallPlan.ts` (who learns when, who
kneels or bows, when hands open, where each weapon comes to rest),
`downfallCamera.ts` (the shots), `downfallPose.ts` (each figure's part, over
its held stance), `fallenProp.ts` (a weapon falling to the stone),
`sideShade.ts` (the light leaving that half of the board) and
`downfallStage.ts` (runs it all on the scene clock). The plan and the shots are
pure functions of the final position, the result and the match's seed (its
`CFSeed`, through `showSeed(seed, moves, "downfall")`): no `Math.random`, no
wall clock. The plan's small variety (the wave's unevenness, which knee goes
down, when each hand opens, which voices speak for the armies) comes from that
seed and the squares, so another match ending on the same squares kneels a
little differently, and a record without a seed stages the position's own.

It all runs from `playEndCinematic`, the live game's gameover and a replay's
ending (`playReplayEnding`) alike, so a replay played to its end, or seeked to
its last ply and played, stages the ending the game staged: the same plan, each
weapon and knee heard at the same instant from the same place, the same voices
(`downfallReplay.test.ts`). The mixer's own choices for those sounds (which
take, its pitch, which line) are drawn under `voiced`, from the match's seed.
A replay's seek forgets a staged ending and builds every figure the downfall
touched again (it is never kept standing kneeling, without its weapon, or with
its light gone); played on, the replay stages the ending afresh.

### Checkmate, beat by beat (14.65 s of the scene clock)

| Seconds | The King | His army | The victors | Camera |
| --- | --- | --- | --- | --- |
| 0 to 1.6 | Realizes: a sharp breath in, his head turns to the piece that gives check, then he stands defiant (chest and chin up, breathing hard). His stance stops on its first frame. | Still. | Still. | From the player's view to the King, three-quarters from the side he faces. |
| 1.6 to 4.3 | Stands defiant while his army falls around him, and says his defeat (from 1.5 s, in his kingdom's voice). | The realization spreads from him outward, 0.5 s a square (a little uneven, every one reached by 4.3 s). Each looks to its King, its hands open (0.2 to 0.32 s later) and its weapons fall to the stone, its head bows, and it goes down on one knee over 2.2 s (the Queen stays standing, head bowed). Its ring, crest, rim light and glow fade over 1.6 s and the light on it falls. | From 2.3 s: Pawns, Knights and Rooks raise their weapons, hold them up, then lower them to a third; Bishops breathe out in relief; the Queen lifts her chin and watches the beaten King. | Up and back over the beaten army, which kneels in a wave as the dark spreads across the stone from the King's square; the defeat grade (moments/, `setDefeatGrade`) drains the beaten kingdom's colour and the hall's light over the wave. |
| 5.0 | | | | Cut: the King, from his knees to the crest over his head, a little below his eyes, on a longer lens, from wherever the fewest others stand in the frame (a figure still standing counts double, one nearer than him double again) and none stands before him. Where those beside him crowd every such frame (a Queen at each shoulder in a Scholar's mate), from his chest up on a longer lens (24 degrees) so that he is alone in it, drawing back to all of him as he kneels. Only his crest stays in the close shot; in the hold, faded, it goes too. |
| 5.55 to 6.4 | His defiance breaks: the chest falls, the head goes down; his crest and ring begin a slow fade (to 8.95 s). | | | A slow push. |
| 6.4 | His hand opens: his weapon falls, slaps flat onto the stone, bounces once and lies still beside him. | | | |
| 6.75 to 8.95 | He goes down on one knee: the front foot steps forward first if the kneel would not fit his square, the rear foot is lifted and set down behind on its ball, and he sinks onto the knee; the hand on the side of his raised knee comes to rest on it; then a slow, heavy breath. His crest comes down with him. | | | The aim follows his head down until all of him is in frame, his knee on the stone. |
| 9.15 to 13.05 | Kneels. | Kneels, dimmed. | The victorious sovereign watches him and nods once (10.55 s). | Cut: the long hold, a medium shot from his side and a little behind, his bowed head, knee and fallen weapon in profile, the victorious sovereign standing in the background, creeping in; of the angles that frame both and see him side-on or nearer (never more than 115 degrees round from the way he faces: the long hold is not on his back), the one the fewest others crowd. Where the victor cannot be framed or the line is blocked, a front shot instead. |
| 13.05 to 14.65 | | | | Up and back from the hold to the board's wide view (6.8 high, 8 out, inside the hall), the kneeling King below. The crests come back (the beaten ones faded) and the defeat grade eases away. The results are shown. |

**The beaten**, rig by rig: the kneel is solved, not keyed. From the figure's
own leg lengths the pose finds where its rear knee rests on the stone (the leg
whose foot already stands behind goes back), keeps the whole kneel on the
figure's own square (no foot more than 0.46 from its middle: where the stance
would carry the rear foot over the edge, the front foot is first lifted and set
down a little ahead), steps the rear foot back (a lifted step, never a slide)
while the hips go down as far as that leg needs to reach, keeps each foot that
is down exactly where it was set, and pivots the rear foot up onto its toes
about the ball of the foot, which stays where it was set down; the toes bend
back flat. Their stance clip stops
on its first frame (always the first, so the same ending poses everyone the
same way) and the living rig's glance and breath are replaced by a slow breath,
so nothing in a beaten army still breathes battle-ready. A rig without legs
bows without kneeling. Until the realization reaches a figure it lives as it
did, the army's morale slumping its carriage (battleBonds.ts `applyMoods`);
as its own part begins the living layer, slump and all, is eased out over
0.6 s (`LIVING_HANDOVER`, `LivingPieceRig.fade`) while its stance settles into
the held frame, and the mood no longer reaches it, so the two never fight and
nothing snaps. The figure keeps its downfall pose from then on, so nothing pops
back when the staging ends.

**Their weapons** leave the hand and fall: each one's resting place is planned
beside its owner on the side of the hand that held it, along the way the owner
faced, turned off that line only as far as it must be to stay clear of every
foot on the board, the owner's kneeling leg and the weapons already down. It
rests flat side down (a shield on its rim, never balanced on its boss) at the
height read from the corners of its own convex hull (1.5 mm above the stone),
falls under gravity from the hand turning toward flat with the lower end first,
slaps down, bounces once a little and lies still; at no instant does any vertex
go below the stone (the hull is found once per kind of weapon, as the first of
them falls). A towed gun is never dropped. The fallen weapons
belong to their figures, so a rebuilt board takes them away with them.

**The light** leaves the beaten half of the board: a multiplying sheet on the
stone darkens it from the King's square outward (34% at most, nothing on the
victors' half or past the board's edge), and each beaten figure's own colour
and reflection fall with its insignia (the King's half as far, so he stays
readable in his close shots). No scene light is changed, so nothing can carry
into the next game.

### Resignation and time (7.2 s and 7.4 s)

The short version: the King chose this (or his time is gone, and he first looks
up). One shot pushes in on him while he lets his weapon fall at once (0.95 s,
1.15 s on time) and kneels (down by 3.5 s, 3.7 s); his army follows in a quick
wave (1.2 to 2.3 s) with faster hands; the victors answer; a shorter hold; the
pull back. The light falls less (24%).

Draws, stalemates and a campaign's objective keep the quieter ending as before.

### Sound

`audio.endGame` stays the single path for the bell, the King's words and the
closing cue; the downfall passes it only when the closing cue begins (as the
results are shown). The mated King no longer says "I don't want to die": on a
checkmate `endGame` has him speak his defeat in his kingdom's voice
(`<kingdom>_k_defeat_a|b|c`) 1.5 s after the bell, while he stands defiant and
his army begins to fall; his check line is not said on the mating move. A King
who resigns or runs out of time says nothing.

Everything else is played by the stage at the frame it happens, through the
same mixer, panned from where it happens (nothing in a skip, Reduced Motion,
a rebuilt tableau, the menu's background board, or a campaign's resolution,
which plays the ending without sound):

- **A weapon striking the stone** (`audio.weaponDrop`): one clang and the rattle
  of its settling, at the frame its lower end first touches the stone, panned
  from where it lies. What is heard is what fell: a sword, sabre or cleaver is a
  blade, a gun a musket, a shield a shield, and anything on a haft (spear, staff,
  sceptre, maul, censer, lantern, cane) a pole. Kwind-09's courier holds nothing,
  so nothing of his falls.
- **A knee on the stone** (`audio.kneel`): at the frame it comes down, which the
  figure's own solved kneel gives (its hips reaching the height at which the
  knee rests on the stone: within a frame of the knee's measured arrival), from
  that figure's square; the King's louder than his soldiers'. The Queen bows,
  and a figure without legs to kneel on bows too: no knee of theirs is heard.
- **The beaten army's despair** (`audio.armyLine(side, "despair")`): one line,
  in the voice of its Pawn nearest the King (which of the two Pawn voices comes
  from the board), else its Rook or Queen, from where that figure stands. It
  goes through the bark floor, which is closed while the King speaks, so the
  stage offers it each frame from 1.9 s and it is said as soon as he has
  finished (about 4.5 s); if the floor never opens before 7 s, it is not said.
- **The victors' answer** (`audio.armyLine(side, "victory")`): in the long hold,
  which frames their sovereign behind the kneeling King, from 0.4 s into the
  hold, once the despair has ended (0.35 s later) or its window has closed, and
  until the final shot begins. Half the time it is the sovereign himself ("It's
  over. Let my people go home."), otherwise their Queen or their Pawn nearest
  the beaten King (the board decides which), each from where it stands.

On a checkmate that is: the bell at 0; the King's words from 1.5 s; the beaten
army's weapons and then their knees in the wave from 2 s; the despair as he
finishes; the King's own weapon on the stone at about 6.8 s and his knee at
8.8 s, in the quiet of the close shot; the victors' answer in the hold, from
9.55 s; the closing cue at 14.25 s. A resignation or a time loss has
the same sounds without the King's words: the despair from 1.5 s (1.6 s on
time), the victors' answer from 4 s (4.2 s), the closing cue at 6.8 s (7 s).

### The chronicle

The ending (`playEndCinematic`) writes a short chronicle of the battle
(`shared/play/chronicle.ts`) from the record (the PGN) and nothing else, and
hands it over (`SceneCallbacks.onChronicle`): the match shows it in its results
panel once the ending is over, and a replay over its stage once it has played
its ending (`ReplayStage`, until the viewer seeks or plays on). It says:

- the headline: which kingdom fell (or yielded, or ran out of time) and in how
  many moves, counted as the move list numbers them; a draw says neither crown
  fell and why;
- how its King yielded, on which square, and to which piece: named by army
  and its post in the starting array, as the battle memory names it ("the
  Aethelgard King's Rook", "the Solforiz Queen", "the Aethelgard e-file Pawn,
  crowned Queen"), never by its starting square alone ("the Rook from h1" read
  as if it had moved from there); the King is never said to die;
- who fell defending the crown, counted by rank ("the Queen, both Rooks, a
  Knight and four Pawns"), and what the victors lost;
- the battle memory's own story ([Battle memory](BATTLE_MEMORY.md),
  `readBattle(snapshot.moves, startingFen(snapshot.pgn)).story()`, read at the
  ply the game ended on, a replay's included), in its own names: the strongest
  companionship a death broke and why ("Companions parted: the Solforiz Queen
  fell, and the d-file Pawn lost a companion (old comrades from the first line,
  covered one another 5 times under attack)"), an avenging ("Avenged: ..., by
  ..."), and the renowned with their deeds, at most three, through
  `RenownSource` (`storyRenown`). Where the memory names no one renowned, no one
  is (`recordRenown`, read off the record alone, is only the fallback when no
  story is given).

Every piece is followed from its starting square through the record (captures,
en passant, castling, promotion), so nothing is guessed. The Quest app has no
match arena; its showcase replays show the chronicle's headline as their result
line where the record says how the battle ended and the line fits
(`replayHeadline`), and keep their own wording otherwise.

### Edges

- **Skip ending** (Escape or the header button) goes straight to the final
  tableau and view: every hand open, every weapon at rest, every figure down,
  the light fallen, the results shown; no effect plays in the jump, and the
  defeat grade settles away. A checkmate grades the beaten side at 0.6, a
  resignation or a time loss at 0.45: the grade works on the frame by hue, so
  at full it drained a victor's red cloak with the beaten kingdom's red and the
  whole hold read as black and white; the shade over the beaten half is what
  says which side fell. Reduced Motion, tactical view and the menu's board grade
  nothing.
- **Reduced Motion** puts the final tableau down at once (a static pose, no
  travel), cuts to the final view and shows the results immediately.
- **Tactical mode** stages nothing; the counters stay as they are.
- **A camera move** during the ending (Flip board, a preset) releases the
  camera and shows the results; the figures finish their part on their own
  clock.
- **Undo, a new game and leaving the match** free the figures (with their fallen
  weapons) and take the shade off the stone. A rebuild that is still the same
  ending (another army, a new graphics preset, deferred until the sequence ends)
  stands the new figures straight back in the final tableau.
- The menu's background board and the attract loop keep the old short framing.

## Coordination with the kingdom merge

The published `ccr-4d3989a0-txe83y` snapshot `0cbf349` is merged in
`45eaee5`. Its kingdoms, musket sounds, rigged wyvern and end-game audio are
retained. Both `wip/` safety branches remain intact. The new all-class catalog
and runner are present but still need their SceneEngine stage adapter; live
captures continue through the existing paired runtime and Pawn tuples.

The reaction modules use the existing `kind`, side, square and actor identity
contracts. They do not select faction skins or alter weapon/wyvern assets.
Keep those branch implementations when combining changes. The new files are:

- `boardReactionDirector.ts`: witness selection, profiles and budgets.
- `boardRoyalState.ts`: legal royal-threat queries.
- `checkmatePresentation.ts`: cancellable camera timing.
- `battleEmotion.ts`, `battleBonds.ts` and `shared/play/battle-memory.ts`: what
  each moment means ([BATTLE_MEMORY.md](BATTLE_MEMORY.md)).
- Their tests and the SceneEngine adapter tests.

Integration touches `LivingPieceRig`, three small PieceView methods, SceneEngine
event/lifecycle hooks, and the existing MatchExperience conclusion callback.
There is no second IK solver.

Connect each real combat beat to the observer dispatcher once. This branch
replaces the old radius-only witness loop; retain one witness dispatch path
when attaching the new Combat Director's event signals.

**Audio uses the merged kingdom mix.** `playEndCinematic` retains
`audio.endGame(result, listener, { sting })` and `silentBoard()` gating. That mix
owns the funeral toll, the King's defeat line (he yields; he is never taken, so
he never speaks of dying), music ducking and closing cue; the downfall passes
only when the closing cue begins, and gives each figure's dropped weapon, knee
and the armies' lines to the same mixer (`weaponDrop`, `kneel`, `armyLine`). No
second bell/voice system is layered on top. The pieces' own reactions to moves
and threats (`boardVoices.ts`, see [Living pieces](LIVING_PIECES.md#voices)) go
through the same mixer and never speak over the king's lines.

## Verification and remaining limits

Tests exercise deterministic selection, faction/rank differences, visibility,
cooldowns, total budgets, primary actor ownership, Low head-only poses, exact
bone restoration, flinching away from the fight, unchanged feet and anchors,
check/escape, double check, Fool's Mate, draw discrimination, the conclusion's
render clock (the plain tableau and the downfall's beats), skip, failed
callbacks and stale-board cancellation.

The downfall's tests (`shared/play/downfall-plan.test.ts`, `chronicle.test.ts`,
and `web/src/scene/downfall/downfall.test.ts` on the shipped Korvenia, Kwind-09
and Solforiz rigs) check: the wave from the King outward and its determinism;
every weapon placed beside its owner on its hand's side and clear of feet,
knees and other weapons; the shots framing the King (whole in the close shot,
with the victor in the hold where it can be framed), continuous but for the two
planned cuts, and never through the arena's stone; the kneel on six rigs (the
front foot planted within 0.4% of the figure's height, or lifted and set down
ahead; the rear foot lifted, never dragged; the ball of the rear foot fixed
within 0.2% while the heel rises; the knee on the stone; no bone below the
stone; both feet on the figure's own square; the pose restored exactly); a
weapon's fall (never below the stone, at rest 1.5 mm above it, flat, where
planned, the same every time, striking at the first instant it touches); the
stage's order, skip (silent), cancel and re-staging; each weapon heard in the
frame it lands and each knee in the frame it meets the stone, panned from
there; the armies' lines waiting for the King's words and for each other; a replay
seeked to its last ply and played staging the live game's ending exactly, and
another match's seed another (`downfallReplay.test.ts`, through the actual
`playEndCinematic` and `playReplayEnding`); and the chronicle's wording from
records, PGNs, en passant, castling and promotion (and a 400-game fuzz: every
capture accounted for once, no King ever fallen).

`boardReactionIntegration.test.ts` calls the actual SceneEngine adapters with
observed actors and real controller positions. It verifies results-panel/input
release and actual close/wide camera calculations. These are adapter checks,
not a rendered arena capture or an art score.

The existing original-skinned-Pawn/prop checker remains the contact regression.
The latest Play look package is still missing locally; the exact blocker is in
[Pawn verification](evidence/pawn-combat-2026-11-10/verification.md).
No old Web/fallback/studio scene is accepted as Play visual evidence. Validate
all three kingdoms, the new wyvern captures, audio timing and actual camera
composition when that asset package is reachable. The current review results and remaining
gates are in [QUALITY_REVIEW_2026-11-10.md](QUALITY_REVIEW_2026-11-10.md).

Standalone Quest has no immersive chess arena in this branch. Its build and
shared sync are regression checks. Physical Quest reactions, headset performance
and a 9/10 visual score are unverified. Match Replays stage check, the royal
reactions and the checkmate framing again through the same engine
([PLAY_REPLAYS.md](../PLAY_REPLAYS.md)).
