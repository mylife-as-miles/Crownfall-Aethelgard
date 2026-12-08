# How a captured piece dies

One rule decides it: `deathStyle(cause, settings)` in `web/src/scene/death/deathStyle.ts`, asked by the engine
through `deathStyleOf(victim)`. The cause is what killed the piece, recorded by its cinematic before the death
(`killedBy` in `sceneEngine.ts`); a piece nobody spoke for died by steel.

| Violence setting | A spell or the field gun | Steel or a ball |
| --- | --- | --- |
| Minimal | `fade`: a short flash, and the body fades | `clip`: the authored fall |
| Cinematic | `burn`: the body burns to a husk | `ragdoll` where physics has loaded, else `clip` |
| Full | `explode` for the field gun and a Queen's spell where physics has loaded, else `burn` | `ragdoll` where physics has loaded, else `clip` |

Reduced motion never gives a ragdoll or a burst. The tactical map and the menu's board always give the
authored fall.

## When the ragdoll takes over (22 November 2026)

A ragdoll used to take the body on the frame the killing blow landed, so every steel death at Cinematic and Full
folded straight down like a coat let fall, whatever the death clip had been meant to show. Now, where the death clip
falls the way the blow goes (the free heading `fallHeading` found was not turned more than 45 degrees and not
blocked), the clip plays the buckle first and physics takes the body on its way down: at 62% of the clip's way to the
floor (`ragdollHandover`, `web/src/scene/death/ragdoll/handover.ts`), with the speed the clip had and only 35% of the
blow's push left (the clip has already moved the body). The knees give and the trunk starts down as authored, then the
body lands, slides and settles on real contacts. A clip with no known landing (a figure's own one-shot death) plays its
first 0.28 s at most. A death too short to show a buckle (landing in under 0.2 s), a turned or blocked heading, or a
handover that physics declines falls as before (at once, or the clip). The trace records `ragdoll` with the handover
time, or `ragdoll-declined`.

The ragdoll's bodies are capsules and boxes inside the skin, so where a limb lay on the stone its skin went a few
centimetres into it (in the match a Pawn lay 2.8 to 5.3 cm into the board). While it falls and as it settles the body is
now lifted, as drawn only, by as much as its lowest skin point (a few hundred sampled skinned vertices) is under the
stone, at no more than half a metre a second (`RagdollSystem.keepAbove`); the bodies in the physics world are not moved.
In the match the same bodies came to rest 0.1 to 0.8 cm into it.

For the first 0.18 s after a handover the drawn body is blended from the death clip (which keeps playing under the
ragdoll) into the bodies, bone by bone (`RAGDOLL_BLEND_SECONDS`): the bodies start with the speed the clip had, and the
blend hides the difference between where the clip would have put each limb and where the joints let it go.

A figure's own death clip (the one-shot a non-duel capture plays, and the clip under a delayed ragdoll) runs at no more
than 1.9 times its authored speed, over 1.25 s for the soldiery and 1.5 s for the crown (it was 0.85 s and 1.15 s, up to
2.6 times faster, which read as a twitch to the floor).

The Pawns' backward fall and the left and right falls derived from it begin with a stagger made with NVIDIA MotionBricks
(COMBAT_LIBRARY_V2.md): a step or two back with the knees giving before the authored fall.

## The three systems

| Style | Where | What it does |
| --- | --- | --- |
| `burn`, `fade` | `web/src/scene/death/burn/` | The fire catches where the body was hit and spreads, the skin chars and cracks with embers, the figure staggers, collapses over its burn mark and lies smouldering as a husk. The fire takes the colour of the spell that lit it. `fade` is the Minimal form. |
| `ragdoll` | `web/src/scene/death/ragdoll/`, `physics/` | Jolt bodies and joints made from the victim's own bones, started from the animated pose and its speed part-way through the death clip's fall (above), nudged along the blow, then held exactly as it settled. Eleven bodies (nine on Low). |
| `explode` | `web/src/scene/death/gibs/` | The posed skin is cut along the bones into rigid pieces thrown from the blast, with blood at the burst and where they land. Falls back to a ragdoll when a figure cannot be cut. |

A spell that runs the piece through (`death: "pierce"` in its library entry, `vfx/spells/spell.ts`) is no fire kill
and never burns: the body dies on the spell's blades and is held up where it was struck (`PieceView.holdPose`)
while the spell reports its wounds, drawn by the gore system as piercing wounds (none at Minimal): each is painted
into the body's own wound mask, where the blade went in and where it came out, and at Full again as the blades twist
(`docs/play/GORE_SYSTEM.md`, Milestone 03); when the spell lets go it falls, a ragdoll where physics has loaded, else
its own death runs on, its wounds on it; its blood pools where it lies (`letPiercedFall` in `sceneEngine.ts`).

Every wound a blow, a spell, a summon or a ball opens is painted into the victim's wound mask, so it is on the body
through the fall, the ragdoll, a summon's carry and the Claiming, and goes when the figure stands again in the tray.
A ball (Korvenia's guns) now bleeds like a blade: an entry wound, its spray, stains, and a pool where the body lands.
The field gun's solid shot tears a wider wound, and the body burns over it at Cinematic; where it bursts the body (Full)
the pieces bleed instead. A pistol ball that does not get through plate draws none. A body that burns chars over its
wounds.

A summon that takes the body in its grip and sets it alight (rites/rite.ts `held-burn`, the phoenix) burns it as it is
carried (`BurningBodies.igniteHeld`): the fire catches where it was taken and the char spreads as in any burn, but
the body neither staggers nor falls on its own. It hangs limp in the grip, jerks a few times as the fire bites, and
its flames, drawn larger, are left streaming behind it. When the summon lets go it comes down like any held body,
a ragdoll where physics has loaded, and `landHeld` makes it a husk that smoulders and is crumbled by the Claiming.
At Minimal it is carried unburnt.

## A limb taken off

At Full, some killing blows also take a limb off before the body dies its death (`web/src/scene/death/sever/`; the
rule, the look and the costs are in `docs/play/GORE_SYSTEM.md`, "Dismemberment"). Only where the gore tiers allow it
(an execution or a fatality: a major piece's fall, a heavy weapon, a Queen's summon), with the physics deaths loaded,
and from a blow that cuts: a Knight's or a King's blade, Solforiz's cleaver, a summon's tearing (the undead army's,
the wyvern's tears, the shadow colossus's sabre). Never a thrust, a hammer, a shot, a spell that runs the piece
through or a burning; never at Cinematic or Minimal, under reduced motion, on the map or the menu's board.

The head, upper arm, forearm, leg or lower leg whose bone runs nearest the wound comes off: its bones are folded into
the joint on the figure, its skin is cut from the posed body and thrown along the blow, tumbling, colliding with
nothing at first (its avoidance phase), then landing and settling on the board with blood where it lands. A weapon in
a severed hand leaves with the arm and drops beside it. The stump is closed with raw flesh and bone, the skin round it
torn and bloodied in the figure's own wound mask (GORE_SYSTEM.md, "The stump's wound"), and spurts in beats along the
bone; a pool spreads under it where the body comes to rest. Then the death goes on as the table above
says, with what is left: the clip; the ragdoll, with no body for the hidden bones; the summon's carry; or a burst,
which leaves the limb's folded skin out. A body without its head makes no death cry.

Jolt (`jolt-physics`, MIT) is fetched only once a real match wants it: never on a menu board, at Minimal or
under reduced motion. If it cannot be had, deaths fall as they did before. Its chunk is about 3.8 MB raw
(about 950 KB gzipped).

## A fatal kill

Where the kill's gore tier is 3 (a capture that mates, a Queen taking a Queen, a side's last piece beside its King; at
Full, with capture cinematics on and no reduced motion), the fatality director holds its killing blow
(`docs/play/GORE_SYSTEM.md`, "Tier 3: cinematic fatalities"): the scene's time eases down to a quarter for about a
second, the camera comes in on the wound, the body is X-rayed (its bones bright through a ghost of its skin, the bone
at the wound cracking and shattering, the wound channel opening), and, above Low, fluid blood pours from the wound and
runs on the stone. The death itself is the one this page describes, decided as before (`deathStyleOf`): it plays on
in the slow motion, so a ragdoll's fall, a burn's first flames or a pierced body's hanging begin under the X-ray.
If the body bursts (`explode`), the X-ray ends at once and the burst plays as it would.

## What happens to the body afterwards

Every body is then taken by the Claiming (`docs/play/THE_CLAIMING.md`), where it lies:

- A ragdoll, the pieces of a burst or a severed limb are let come to rest first (`untilSettled`), and the fight's
  camera stays on the body until the claim's shot takes over.
- A severed limb is unmade with its body, where it lies: it wears the figure's own materials.
- A husk is claimed like any other body, and crumbles as its unmaking.
- A body that faded has already gone; nothing is claimed.

An Undo puts every figure back whole, with no physics world, no pieces, no severed limb, no char, no wound mask and no blood from
the plies taken back.

## Checks

`shared/play/death-style.test.ts`, `shared/play/burn-plan.test.ts`, `shared/play/death-plan.test.ts`, `shared/play/board-moves.test.ts` (the handover's timing),
`shared/play/sever-plan.test.ts`, `main game/src/play/death-physics.test.ts`. In a browser: `getDeathStats()` (with
`severs`), `getBurnStats()` and `getClaimStats()` on the engine.

## Known gaps

- The burst has been seen once in a real match (11 November, scratch film): at Full, Solforiz's Queen's Sun pillar
  on a Pawn tore it into six pieces with their blood. From the player's seat it read small; spells now take a shot
  of their own (`docs/play/SPELL_LIBRARY.md`), and it is to be filmed again with it.
- Two burn fixes are committed but unfilmed: the victim's spear and shield left behind after the Minimal fade,
  and the field gun no longer borrowing the spell's cast sound.
- There is no burning loop, crackle or ash sound, and no sound for a burst or for a ragdoll's limbs landing.
- Thin held things (spears) have no physics body and can lie through the board. A burnt piece stands in the
  capture tray unburnt, and a wounded one unwounded.
- The pieces of a burst body wear the figure's materials but not its wounds: the mask is shown only round its strokes
  in the sculpt's rest pose, and a cut piece's vertices are no longer in it. Their cut faces are flesh-coloured caps.
- Aethelgard's five non-Pawn rigs were checked by bone names only, not simulated.
