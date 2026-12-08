# Cinematic moments: hit-stop, the struck frame, a spell's darkness, dread and defeat

The time and grade beats round a fight's big blows: what gives a capture its punch once the duel, the spell or the
summon has done its own work. They draw no geometry and no particles (the light arcs, flakes, shards, glyphs and
ribbons are the hit effects' own); they change the scene's clock, the lens and the grade, and nothing else.

| What | Where |
| --- | --- |
| Timelines, weights, kingdom colours (no three.js) | `web/src/scene/moments/momentPlan.ts` |
| The director: plays them on the player's clock, composes the grade | `web/src/scene/moments/MomentDirector.ts` (no three.js) |
| The grade in GLSL, both pipelines | `web/src/scene/moments/momentShader.ts` |
| The look's grade pass carries it | `main game/src/play/battlefield-look.ts` (`gradeMaterial`, `setMoment`) |
| The fallback chain's moment effect and the Low overlay | `web/src/scene/postfx.ts` (`MOMENT_EFFECT_GLSL` in `momentShader.ts`) |
| The hooks | `sceneEngine.ts`: the `moments` section, `frame`, `fatalityBlow`, the spell and summon cinematics, `onState` |
| Tests | `shared/play/moments.test.ts` (in `npm run test:play`) |

## The killing blow

Every killing blow is a moment: a directed duel's killing contact, the plain melee strike, a shot, a spell's blow and
a summon's struck frame. They all land through `fatalityBlow` in `sceneEngine.ts`, which hands the moment the point
the blow went in. Under Reduced Motion a capture plays no fight; it gets the gentle form instead (below).

From the frame after the blow, in real seconds (the player's clock, which the film harness steps at fixed frames):

1. **Hit-stop.** For 70 to 120 ms the scene's time scale drops to a crawl (0.09 to 0.03 of real time), then eases
   back to full speed over 0.05 s. It is a factor of the same time scale as a fatality's slow motion: every system's
   delta has it, so the pair's clock (`CombatSession`, `pair.wait`) that times the choreography and the sound cues it
   sends, the mixers, the tweens, physics, blood, effects, spells and the rite all hold together and pick up
   together. Sound already playing (the blow itself) keeps its own clock and rings through the hold. The camera's shake
   runs on the player's clock while the hold lasts, so the held frame shudders instead of reading as a stall.
2. **Black and white.** The frame is struck to high-contrast black and white, sweeping out from the contact point
   over 0.09 s (two frames at 30 fps, five at 60: never a hard cut), held, and colour returns, eased, over 0.1 to
   0.14 s (two or more frames at 30 fps). 0.21 s in all for a Pawn's death, 0.3 s for the heaviest. The curve crushes shadows and mid-tones
   (`ink = y * smoothstep(0.02, 0.62, y)`) and leaves highlights where they were, so the struck frame is never
   brighter than the one it replaces and never white; its whites are a warm bone. The attacker's kingdom colour is
   kept, a little richer: a hue window round the kingdom's colour (`KINGDOM_ACCENT`), narrowed where the victim's
   kingdom stands near it so the victim's colour always falls outside (`blowAccent`).
3. **Ripple.** A ring runs out from the contact point in screen space, bending the frame round its front (pushed out
   ahead of it, drawn in behind: a lens, with no light of its own), fading as it goes.
4. **Chromatic fringe.** The red and blue of the frame drawn apart along the line from the contact point, more the
   further from it, for about a fifth of a second.
5. **Lens kick.** The field of view narrows by 1.2° to 3.4° (at the match's 46° rest lens; scaled to the lens in force)
   and eases back over 0.3 to 0.45 s. It is put on the camera for the frame's drawing only and taken off again, so the
   shot holding the camera (the duel's, a spell's, a fatality's close shot) never sees it.
6. **Vignette.** It closes in while the frame is black and white.

The contact point is projected through the camera as it draws each frame (after the kick and the shake), so the ring
and the sweep stay on the true point as the camera moves. Behind the camera, nothing is centred on it: no ripple or
fringe, the frame is still struck black and white.

### Weight

`blowStrength` (0.3 to 1) sets every figure above. A Pawn's death is lightest, a Queen's heaviest of the ranks; a
Queen's own kill and a spell weigh a little more than the same death by steel; a summon, a capture that mates and one
that takes a side's last piece are the most there is.

| Kill | Weight | Hit-stop | Black and white (in + held + out) | Ripple (bend, frame heights) | Fringe | Kick | All back by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Pawn's death (any killer) | 0.30 | 70 ms at 0.090 | 0.21 s (0.09 + 0.020 + 0.100) | 0.0090 over 0.38 s to 0.65 | 0.0025 for 0.16 s | 1.2° | 0.38 s |
| Knight or Bishop's death | 0.55 | 88 ms at 0.069 | 0.24 s (0.09 + 0.038 + 0.114) | 0.0129 over 0.43 s to 0.79 | 0.0034 for 0.19 s | 2.0° | 0.43 s |
| a spell on a Knight or Bishop | 0.60 | 91 ms at 0.064 | 0.25 s (0.09 + 0.041 + 0.117) | 0.0137 over 0.44 s to 0.82 | 0.0036 for 0.19 s | 2.1° | 0.44 s |
| Rook's death | 0.70 | 99 ms at 0.056 | 0.26 s (0.09 + 0.049 + 0.123) | 0.0153 over 0.46 s to 0.88 | 0.0039 for 0.21 s | 2.5° | 0.46 s |
| Queen's death | 0.90 | 113 ms at 0.039 | 0.29 s (0.09 + 0.063 + 0.134) | 0.0184 over 0.50 s to 0.99 | 0.0046 for 0.23 s | 3.1° | 0.50 s |
| a Queen's spell on a Pawn | 0.45 | 81 ms at 0.077 | 0.23 s (0.09 + 0.031 + 0.109) | 0.0114 over 0.41 s to 0.74 | 0.0030 for 0.18 s | 1.7° | 0.41 s |
| a summon; a mate; a side's last piece | 1.00 | 120 ms at 0.030 | 0.30 s (0.09 + 0.070 + 0.140) | 0.0200 over 0.52 s to 1.05 | 0.0050 for 0.24 s | 3.4° | 0.52 s |

### Kingdom colours

By army, never by side (`KINGDOM_ACCENT`, read off `spellLook.ts`):

| Kingdom | Hue | Half-width | Keeps | May move to |
| --- | --- | --- | --- | --- |
| Solforiz (`sun`) | 18° | 26° | its fire, gold through orange to red (its blood-red too) | its gold, up to 34° |
| Aethelgard (`ivory`) | 202° | 24° | the cyan witchfire and its blue | its cyan, down to 190° |
| Kwind-09 (`kwind`) | 253° | 18° | the arc's blue-violet | 247° to 259° |
| Korvenia (`empire`) | 278° | 18° | arcane violet | 272° to 286° |

Every figure also wears its side's colour, whatever its army: a band on its tile and a light along its silhouette
(`pieces.ts` `FACTION_RING`, `FACTION_RIM`), White blue (206°) and Black red-orange (12°). The kept band is held clear
of the victim's colours, its kingdom's hue and its side's (`blowAccent`): it narrows where one stands near, and where
that would leave it under 14° its centre moves the least it must within its own palette (the victim's colour always lies beyond the band's soft edge by half its half-width again). With the usual armies
(Aethelgard White, Solforiz Black) nothing moves. Solforiz playing White over Black's red rings keeps 33° ± 14.7°
(orange to gold, not red); Aethelgard playing Black over White's blue keeps 190° ± 11.2° (its cyan); Kwind-09 and
Korvenia keep 17.5° of their own against each other. The band is whole within a third of its half-width and soft
beyond, so the colour kept does not break up across a figure's own shading. Only clear, lit colour is kept
(saturation over 0.2 to 0.45, value over 0.08 to 0.25): the hall's shadows are tinted warm by its lava and eclipse,
and passed for Solforiz's fire as orange specks until the gate was raised.

## A spell's darkness

From a spell's gather (a library spell after its plea hold, the plain bolt as its fire gathers, a summon from the
Queen's call) the hall comes down over 0.6 s: shadows and mid-tones pressed to about a fifth of their light,
highlights kept (the spell's own light, above about 0.45 to 2.4 in the scene's linear light), everything far off (the
hall, the sky, the eclipse, the giant: 40 to 160 m along the view) pressed regardless, 45% of the colour taken and the
vignette closed in. It holds through the flight and the blow, lingers 0.4 s after the blow lands (`struck`), and lifts
over 0.9 s. However a spell ends (an error, a board replaced) its cinematic's `finally` lifts it.

A summon's darkness (`SUMMON_DARK`, from the Queen's call to just after what she called strikes) is lighter, as it
holds for the whole rite and the rite is what is watched: shadows and mid-tones pressed to two fifths of their light,
the far hall and the sky dimmed by a little over half rather than gone (a phoenix burns against the sky), 30% of the
colour taken and the vignette closed by 0.35. At a spell's full darkness the board under a summon stayed near black
for five to seven seconds. Over either darkness the struck frame's crush of the shadows and mid-tones eases (its upper
edge comes down by a third of the darkness), or the two together left the frame black but for the accent.

## Dread: a King in check

A faint grade while a King is in check: 22% of the colour taken and the vignette closed in by 0.34, eased in over
1.2 s and out over 0.8 s. It comes in on the move's declaration beat (with the alarm and the hall's rumble) and goes as
soon as the check is answered or the game is over (`onState`).

**The music's signal**: `engine.onMoment(event => ...)` sends `{ type: "dread", side }` when a King comes into check
(`side` is the side in check) and `{ type: "dread", side: null }` when no King is; `engine.getMomentSignals().dread`
reads `{ side, level }` (level 0 to 1, how far the grade shows). The signal follows the game on the tactical map too
(only the grade is left out there); the menu's board never sends it.

## The defeat grade (for the checkmate sequence)

`engine.setDefeatGrade(side, amount = 1, seconds = 1.6)`: the losing `side`'s kingdom colour drained (the hue window
of its kingdom, 1.35 times as wide, goes to grey), 55% of the rest of the colour taken with the winner's kingdom colour
spared, the light down by 42% (on the scene's linear light, before the exposure) and the vignette closed in by 0.35,
all scaled by `amount` (0 to 1) and eased there over `seconds` (0: at once). `setDefeatGrade(null)` eases it away.
Nothing here stages checkmate: the caller decides when. Undo, a new game, a rebuilt board and Skip ending take it
away; tactical view and the menu's board never show it.

## Signals and events for other systems

| Call | What |
| --- | --- |
| `engine.onMoment(listener)` | `blow` (`strength`, `gentle`, `point`, `accentHue`, `hold`, `seconds`), `blow-end`, `darken` (`on`), `dread` (`side`), `defeat` (`side`, `amount`), `reset`. Returns the way to stop listening. |
| `engine.getMomentSignals()` | `timeScale` (the hit-stop's factor this frame), `holding`, `blow` (`strength`, `seconds` since it landed, `mono`, `gentle`, `point`), `darkness`, `dread`, `defeat`. |
| `engine.setDefeatGrade(side, amount, seconds)` | above |
| `engine.getMomentStats()` | the signals, the blow's plan and this frame's grade, for browser checks |

The hit effects (light arcs, flakes, shards, glyph bursts) hang in the hit-stop by themselves when they are updated
with the frame's delta, which already carries `timeScale`. One that runs on a clock of its own multiplies by
`getMomentSignals().timeScale`, or listens for `blow` and holds for its `hold`.

## Pipelines and presets

| Path | Medium and High | Low |
| --- | --- | --- |
| The arena's look (`battlefield-look.ts`) | All of it, inside the grade pass the look always runs: the ripple and fringe bend where the scene is read; the spell's darkness and the defeat's light on the scene's own light, before the exposure and the AgX table (the far hall by depth); the colour work after the table. No extra pass. | The same, without the chromatic fringe (its two extra reads of the frame per pixel). The grade pass is the look's tone mapping and runs on Low too, so the rest costs a few instructions per pixel, and only while a moment shows. |
| The fallback chain (`postfx.ts`, the baked arena when the look package is missing) | A pass after the output conversion (a pmndrs/postprocessing effect pass that reads the tone-mapped frame through the same sRGB transfer and hands its light back for the screen), enabled only while a moment shows: all of it on the frame as shown. The darkness works on the shown values (no depth, so a bright sky is kept as a highlight). | No composer: one quad multiplied over the frame while a moment shows. It darkens and closes the vignette and cannot take colour: the blow is a brief dip of light and a closing vignette, a spell's darkness and the defeat are darkness and vignette, the dread is a vignette alone. Nothing is drawn when no moment shows. Safe rendering gets the same. |

Both paths put the moments on top of the arena's own film grade (the per-arena LUT, `web/src/scene/arenaGrade.ts`,
Medium and up): in the look the colour work follows the LUT in the same pass, in the fallback chain the moment pass
follows the output pass that holds the LUT. A spell's darkness dims the light shafts (`web/src/scene/godRays.ts`, High
and up) as it dims the rest of the frame; a sun pillar's shafts are drawn under its column and dim with it.

A neutral grade (`gradeIsNeutral`) skips every moment instruction behind one uniform test (`uMoOn`), so the frame is
drawn exactly as before and the hall's light is exactly its own once a moment is over.

## Accessibility and where none of it plays

- **No rapid flashing.** Nothing brightens the frame quickly except a blow's return to colour, once per killing blow
  (captures are seconds apart). The black and white only darkens; the darkness, the dread and the defeat lift over half
  a second or more. No frame is ever white.
- **Reduced Motion**: no hit-stop, ripple, fringe, lens kick or shake. A capture (which plays no fight then) gets the
  gentle form: 40% of the way to the black and white, eased in over 0.3 s, held 0.15 s, out over 0.6 s, and a slight
  vignette. The dread and the defeat are grades and stay. Switching it on mid-blow cuts the blow to its grade at once.
- **Tactical view and the menu's background board** (`menuPresentation`, `attract`, an attract-mode game): nothing.
  Entering the map mid-moment drops it at once.
- **Subtitles and the interface** are page elements over the canvas: no grade reaches them.

## Lifecycle

- Undo, a new game, a rebuilt board (quality, armies): `rebuildPieces` resets every moment at once (time, grade,
  darkness, dread, defeat). The state puts the dread back if the position is in check.
- A skipped fight (`skipCombat`): the hit-stop, ripple, fringe and kick stop at once; colour comes back over 0.12 s.
- Skip ending: the blow, a spell's darkness and the defeat grade ease out over 0.3 s.
- Leaving the match (`dispose`): everything at rest, a last `dread` with no side to whoever listened, then nobody
  listening.
- A blow on a hurried fight (`combatHurry`) plays no moment, as it plays no fatality.

## Replays

Nothing is random. A blow's moment is a function of the capture (attacker, victim, how, the two armies, whether it
mates or takes a side's last piece) and of the seconds since the blow; a spell's darkness and the dread of the seconds
since their beats. Those seconds are the frame's played time (`advance(played, real)`): in a match the player's clock,
in a cinematic replay the replay's transport over it, as a fatality's slow motion is. So:

- a replay at its own speed (1x) plays every moment frame for frame as the match did;
- at another speed the moments scale with the scene (at 2x a blow's hit-stop and black and white take half as long);
- held still (pause: played time 0 while the player's clock runs), a blow is never left struck: one on screen eases out
  (black and white, ripple, fringe and kick) over 0.3 s on the player's clock and its hit-stop is let go; one paused on
  the frame it lands, before it has shown anything, waits and plays whole when the replay goes on. A spell's darkness
  and the dread hold with the frozen scene they belong to and go on when the replay does;
- a seek rebuilds the board (`rebuildPieces`), which resets every moment; a replay's Skip (`skipMove`) cuts a blow
  short as a skipped fight does.

## What has been checked

Films are made with the shared film harness (a virtual clock stepped at 30 fps, seeded chance, software WebGL),
logging the moment's state on every frame beside the frame itself (`getMomentStats`).

- **The arena's look, medium, 1280x720** (Aethelgard White, Solforiz Black; every frame drawn round each moment, one
  in three elsewhere), each move filmed twice: with the moments, then taken back and played again with them silenced.
  - *The duel* (Pawn takes Pawn): the pair's clock reads 2.2, 2.203, 2.206, 2.229, 2.262 s across the blow: two held
    frames, then full speed. On the struck frames 84 to 89% of what strong colour remains sits at Aethelgard's blue
    (211 to 213°; Solforiz orange, about 24°, before). The contact point the ripple and the sweep centre on, marked on
    every frame, sits on the victim's chest where the spear goes in. Matched on the fight's clock, the frames before
    the blow are the plain pass's, and once the grade is off (0.4 s after the blow) the frame's light is the plain
    pass's to within 1 to 3%.
  - *The spell* (Solforiz's Queen, the sun pillar, on a Pawn): the darkness takes the frame's light from 0.10 to 0.014
    (near black: the hall, the sky and the giant by depth) over 0.6 s from the gather; the pillar and the stone it
    lights hold. At the blow every strong colour left is Solforiz's gold; the light is back by 2.8 s, to within the
    shift the 81 ms hit-stop puts on the fading pillar.
  - *The check* (Bb5+): the dread comes in with the declaration and is whole 1.2 s later.
  - *The defeat grade* (asked for on Black after the check): Solforiz's figures, crests and rings drain to grey and
    the hall dims while Aethelgard's blue is spared; it eases away when asked.
  - *Flashes*: the duel's struck frame and its return stay under a WCAG flash step (its quickest rise is 0.03 of
    relative luminance); the one WCAG-sized rise of a spell is its darkness lifting (0.04 to 0.22), spread over about a
    second.
- **The merged build** (after the cinematic replays landed; the look, medium, 1280x720): the duel with the replay's
  transport held still (`setReplayTimeScale(0)`) for 20 frames from the frame after the blow landed: the fight's clock
  stood at 2.2 s through the hold, no grade showed and nothing was left struck. (That blow had not shown its first
  frame, and was dropped; such a blow now waits through the pause and plays whole after it, as the tests check.) The
  check filmed twice, with the dread and with it silenced, through the same camera swing; and the defeat grade asked
  for, held and taken away again, its drain and light back to exactly 0 and 1. No shader or page errors.
- **The fallback chain, medium** (baked arena, 960x540, every frame; Aethelgard Pawn takes Solforiz Pawn): the pair's
  own clock, as the combat trace reads it, advances 0.003 s on each of the two held frames and picks up on the third;
  the first struck frame shows the sweep's front with colour left only at the frame's far edge; on the struck frames
  81 to 99% of what strong colour remains sits at Aethelgard's blue (mean hue 205 to 209°, against Solforiz orange,
  20 to 24°, before and after); colour returns over three frames (0.78, 0.36, 0.03). The subtitle's speaker label and
  the interface keep their colour throughout (they are page elements). One quick rise of the frame's light in the
  whole film is the grade's (12%, the return to colour); every other is the scene's own (cuts, impact flashes).
- **The fallback chain, Low** (no composer: the overlay): a spell's darkness comes and lifts smoothly round the sun
  pillar, which keeps its light; the blow is a slight dip; the dread a vignette. No shader errors on either path.
- **Reduced Motion** (the look, 960x540): no hit-stop (the time scale stays 1), no ripple, fringe or kick; the gentle
  drain (0.4) eased in over 0.3 s and out over 0.6 s, the frame's light dipping about 15% and coming back slowly.
- **Offline previews**: the display stage ported to numpy and run on filmed frames, which is how the colour gate
  and the band's soft edge were tuned (Solforiz's band broke up in stripes and the hall's warm shadows passed for its
  fire).
