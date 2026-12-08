# Spell library

How a kingdom's magic is drawn when one of its casters takes a piece.

Status: eight spells are built and cast in a match in place of the plain bolt: Korvenia's **Lance**
(`spells/lance/`) and **Unmaking** (`spells/unmaking/`: a rune written under the piece, a held breath, and a void
column its script climbs), Kwind-09's **Storm bolt** (`spells/storm/`), the **Snare** of Korvenia and Kwind-09
(`spells/snare/`: a leash, a ring that snaps open, and a cage whose tendrils bind the limbs and crush), Solforiz's
**Sun pillar** (`spells/sun/`) and **Fire portal** (`spells/portal/`: a ring struck in the air behind the piece, a
black way through, and fire breathed down onto it), and Aethelgard's **Frost line** (`spells/frost/`) and
**Glacial crown** (`spells/glacial/`: the stone frozen in plates and a crown of glass blades closed round the
piece, then shattered). A Bishop or Queen draws from its kingdom's page; a page with nothing built falls back to
the plain bolt. Korvenia's Bishop and Queen are casters now: they carry the seal
lantern and the armillary wand (`web/src/scene/weapons.ts`) in place of the rifle and the pistol, and cast by
hand, since their only clips are firing clips. The rest of Korvenia's army keeps powder and steel.

How a cast is staged (`castDrawnSpell` in `sceneEngine.ts`): the spell is made and added to the scene by
`spells/stage.ts`; the caster's clip is retimed so its release is the spell's; the victim is struck on the
frame the spell reports its blow; the stone is marked where the spell leaves a burn (under the blow, or for the ice
spells as their ice melts); the spell borrows one of the match's fixed lights and reports its own camera shake. The
match adds no blow of its own: the tiles under the piece only jolt (no ring, flash or sparks; `spellBurst` in
`sceneEngine.ts`). A rebuilt board ends a spell in the air.

Not built yet: more spells toward the creator's ten to fifteen moves a piece. Reduced-motion captures show no
spell at all (the kill is finished the plain way, with the burn left on the stone); fast play casts each spell's
short form. Known faults of the second four (seen only on the bench so far): the Unmaking's first frames are
near white; the Snare guesses where the limbs are (the contract carries no bones) and does not follow a body that
moves; the Fire portal's spark starts where the hand was at the cast; the Queen's Glacial crown can cut into
pieces on the squares beside.

## Where it comes from

The creator pointed us at seven effect sandboxes by mohamedachrefelouafi (listed in
`main game/public/licenses/achrefelouafi-vfx-MIT.txt`). All seven carry an MIT `LICENSE` and target the three.js
release we use. Their shader and effect code may be adapted with the copyright line kept; a file adapted from
them starts with

```
// Adapted from <repository> (MIT). Copyright (c) 2026 mohamedachrefelouafi. See public/licenses/achrefelouafi-vfx-MIT.txt.
```

Their models, animations, textures and lighting probes are not ours to take: the READMEs say the character
files are Mixamo exports and the creatures and characters come from Sketchfab authors, and that these keep their
own licences. Nothing of that kind is copied. Armies and creatures are staged with our own figures.

Two things the creator may want to settle with the author: five READMEs say the code is "provided as-is for the
purposes of this project" while the `LICENSE` file says MIT (the file governs); and the simplex noise inside
their shader library is Ashima's, whose own MIT notice those files omit. We use our own value noise.

## Rules for a port

Every effect is rebuilt, not copied. What separates a sandbox effect from one in a match:

1. One clock per effect: a single envelope, in a plan module with tests, handed to every layer.
2. Nothing arrives switched on: a seal is written by a pen, a beam has a front, a column has a head.
3. Light, then matter: every effect has one lit, occluding layer (dust, smoke, a solid) to size the glow against.
4. It reads without bloom: the lowest tier has none, so glow is drawn as a soft pass under a hot one.
5. It survives any exposure: emissive goes through the gain (`vfxGlow`), and every fragment shader ends with
   three's tone-mapping and colour-space chunks, because the lowest tier draws straight to the canvas. The gain is
   taken from the exposure the frame is shown at (`displayExposure` in `sceneEngine.ts`): in the two 360 arenas that is
   the look pipeline's grade, about 1, not the renderer's exposure of 5, which that pipeline never applies.
6. No scene depth and no screen warp: our renderers have neither pass. Fade on height above the board.
7. Dice are seeded. A cast is the same on every machine and in every capture.
8. It leaves something: a burn through the scorch system, cooling, settling.
9. Budgets by tier in a table, as `BEAM_BUDGET` does.
10. It never hides its kill: what stands over the victim lets the body be seen once the blow has landed (the Sun
    pillar's and the Unmaking's columns thin round it; the Lance's star stands behind it).
11. No `pow` of a base that can be negative: GLSL leaves it undefined, and a driver that does not expand `pow(x, 2.0)`
    gives NaN, which bloom spreads. A bell is `float d = (a - b) / k; exp(-d * d)`, and a base that is never negative on
    paper but can round below zero (`1.0 - abs(dot(n, v))`, `sin(PI)`) is clamped first.

## How a spell is built

`web/src/scene/vfx/spells/spell.ts` is the contract. A spell is made for one cast (`SpellCast`: where it leaves
the caster, the victim and the stone under it, the kingdom's colours, the caster's rank, a power, the quality
tier, a seed) and returns a `SpellEffect`: an object to add to the scene, the second the blow lands, and an
`update` that returns what the match must act on (the blow has landed, it is over, shake, one light). The spell
draws light and matter and owns nothing else. The match kills the victim, marks the stone and sounds the blow.

Each spell is a folder under `web/src/scene/vfx/spells/`: a plan module with no Three.js and node tests under
`shared/play/`, and the drawing beside it. Shared pieces live in `web/src/scene/vfx/mystic/` (the thread of
light, the landing, the rune ring) and `web/src/scene/vfx/spells/shared/`.

How the piece dies is the spell's to say (`SpellEntry.death`): a fire kill by default (burnt, or torn apart by a
Queen's blast at Full), or `pierce`: the spell holds the body up on what ran it through (`SpellState.pinned`),
reports the wounds it opens (`SpellState.wounds`) and lets it fall; the match plays the stab of flesh at the blow, not
a fireball's burst. A cast is told the Violence setting (`SpellCast.violence`), so blood on a spell's own blades shows
only above Minimal.

Aethelgard's two spells are `pierce` spells: ice never burns. The Glacial crown's closing thrusts two to four
impalers up out of the frozen disc (by tier, one more for a Queen), in at the belly and out of the back or a shoulder,
and holds the body on them for 1.7 s (a Queen's 2 s) until its shatter starts; at Full they twist in the body and it
bleeds again. The Frost line's great spike comes up in front of the piece, leans back through it and holds it nearly
two seconds (at Full it cracks in the body and it bleeds again). Both holds are long enough for the match's shot to
come in close and stay on the wound. Both share `spells/shared/piercePlan.ts` (the torso stand-in, the
blade lines, the wounds: entry and exit, power 1.2 at Cinematic and 1.6 at Full) and `spells/shared/blood.ts` (blood
coating a blade and running down it, blood soaking into the ice under the body); at Minimal their blades rise beside
the body and nothing bleeds. The torso is sized from the chest the match aims at: the figure's own (`combatPoint`), so a Pawn
is run through the belly as a King is. Neither burns the stone at the blow: as each one's ice melts off the stone it
leaves Aethelgard's witchfire sear where the ice lay (`SpellEntry.mark` `thaw`: the spell reports `SpellState.thawing`
from the start of its thaw, the stage tells the match once, and the match lays the mark then, filed under the move that
cast it).

Nothing a spell stands over the victim hides the kill. A beat after the blow (`clear` in `sunPlan.ts` and
`unmakingPlan.ts`) the Sun pillar's column and the Unmaking's void column thin their lower 1.5 units: narrower, without
the foot's flare or skirt, dimmer, and the Unmaking's sheath of dark drawn off, so the body burning in them is seen while
the column above keeps its blaze. The Lance's star where it lands stands 0.34 units behind the victim's chest, moved
level along the floor away from the eye (`LanceSize.behind`), so the body, depth-tested against it, stands whole in front
of its light, with the star's heart between the head and the shoulders and its rays round the body.

In a match a library spell takes a shot of its own, as a summon does (`playSpellCinematic`). Its beats are planned in
`rites/spellShot.ts` (tested in `shared/play/spell-shot.test.ts`) and framed by `rites/riteShot.ts`:

- **The gather:** the piece and the air over its head, close (riteShot's `close`, framing no less than 1.2 round it),
  looking down 24 degrees over the figures round it, so the gathering reads where most spells draw it: the
  Unmaking's rune, the crown's frozen disc, the portal's ring, the pillar's thread. A spell names how much air it needs
  over the piece (`SpellEntry.air`): 2.2 for the sun pillar's column and the fire portal's ring (a Queen's ring tops out
  3.4 over the stone), about half a square for the rest. In the first filmings the shot also kept the caster, from the
  player's side: the hall's wall stopped the eye, the lens widened to about 57 degrees and the piece's square was about
  50 pixels of 720, so no gathering read. In the films it is now about 145 pixels for the sun pillar, with the most air,
  and 220 for the Glacial crown.
- **Over the shoulder:** a spell that gathers in the hand and whose travel is the show (`SpellEntry.travels`: the Lance,
  the Storm bolt) opens behind the caster, over its shoulder on the player's side, the hand at one side of the frame and
  the piece down the line, on a 41 degree lens; as the spell leaves the hand the shot follows it to the piece. Only
  where the line runs away from the player's view: from behind a caster casting toward the player the board would turn
  round under them, and that cast opens on the gather instead. In the film of the Lance the piece's square is about 113
  pixels behind the caster's shoulder (50 before), and the ring of script in front of the hand reads.
- **The strike:** as the blow lands, in on the body. A body run through is held up where it was struck, and one that
  burns or fades goes down where it stands, so neither needs the ground a thrown body crosses: the shot comes to the
  figure from the stone to over its head, with half a square of ice round its feet in half a second for one run
  through, and most of a square of stone in 0.8 s for one that burns (a burning Pawn's square is about 270 pixels,
  where the old strike shot, keeping room for a thrown body, gave about 165). A body that bursts (a Queen's spell at Full) is
  watched from further out, with the ground its pieces cross, and the shot stays until they have come to rest
  (`untilSettled`): it left them in the air in the first filming of the sun pillar. A burnt body is held only a
  moment once it is down (`SPELL_SHOT.husk`, 0.45 s): the Claiming begins as the husk smoulders on, where the first
  filming of the Lance held two seconds on the husk and its scar before the claim.
- **What stands in the way:** each beat takes, of a few turns off its own and two steepnesses, the one the fewest
  things stand in front of (the fatality's sight test, `blocked` in `fatality/fatalityPlan.ts`): in a first filming of
  the Scholar's mate a Solforiz Pawn and its sword stood in front of the Glacial crown. The Frost line's own row of ice
  (`SpellEntry.row`) counts as standing: seen from the caster's side it hid the body it ran through. Where the view
  would run straight along the line from the caster to the piece, so that one stands in front of the other, the shot
  starts turned off it, toward the middle of the hall (`shotTurn` in `rites/riteShot.ts`).

No rank crest floats in the spell's shot (`closeShotHolds`). Where the claim will be watched its shot takes over;
otherwise the player's view comes back as the body is taken. Not under reduced motion, on the map or with capture
cinematics off. The plain bolt keeps its old lens punch.

## Who casts what

`web/src/scene/vfx/spells/spellbook.ts`. Only Bishops and Queens cast. A draw is seeded, weighted, never repeats
a kingdom's last spell while its page offers another, and skips any spell that cannot be made now.

Beside the eight built spells each page lists the element spells the creator gave that kingdom: the Patch block
patch/elements (Ultra Elements by Humpalumps, MIT), drawn by the runtime under `web/src/scene/vfx/elements/`. An element
spell counts only while the runtime runs in the match and has it warm and within budget at the quality tier; otherwise
the draw keeps to the built eight, as before. The moments (check, mate, castling, promotion, the Knights' and Rooks'
flourishes, Korvenia's guard) are in `docs/play/ELEMENTS.md`.

| Kingdom | Magic | Bishop | Queen |
| --- | --- | --- | --- |
| Korvenia | the occult, in violet; its other ranks keep powder and steel | Lance 3, Unmaking 2, Arcane Barrage 2, Rift 2, Portal 2 | Lance 2, Unmaking 2, Snare 1, Starfall 2, Singularity 2, Black Flame 2 |
| Kwind-09 | the arc, and the undead's rot | Storm bolt 3, Snare 1, Chain Arc 2, Ball Lightning 2, Toxic Bloom 2, Corrosion Cloud 2 | Storm bolt 2, Snare 2, Thunderstrike 2, Thunderstorm 2, Plague Swarm 2, Cyclone 2 |
| Solforiz | sun and fire | Sun pillar 2, Fire portal 2, Fireball 2, Ember Swarm 2, Radiant Lance 2, Lava Geyser 2 | Sun pillar 2, Fire portal 2, Judgment 2, Inferno 2, Solar Flare 2, Fire Tornado 2; Phoenix 6, only when she takes a Pawn |
| Aethelgard | cold witchfire, ice and water | Frost line 3, Glacial crown 2, Glacial Spike 2, Tidal Lance 2, Geyser 2 | Frost line 2, Glacial crown 2, Absolute Zero 2, Tsunami 2, Frozen Lightning 2 |

The numbers are the weights. Solforiz's Phoenix is a third of her Pawn captures, more than any other spell of hers, and
never twice running. A Queen who takes anything larger than a Pawn summons instead: Aethelgard's wyvern, Solforiz's
phoenix of fire and sun (the rite stays for larger pieces), Korvenia's shadow army, Kwind-09's undead army. Those are
rites, drawn under `web/src/scene/rites/`, and are not in the spellbook.

An element spell's shot is planned as a built spell's is: the runtime's entry names its `air` or its `travels`
(`shared/play/elements-runtime.ts`), and `rites/spellShot.ts` frames it.

## How a spell sounds

Each spell has sounds of its own (`SPELL_CUE_TAKES` in `shared/play/gambit-sound.ts`, named `spell.<id>.<moment>`),
cut from public-domain (CC0) recordings by the sound tool (`imported` in `web/sound-design/gambit/plan.json`; credits
and hashes in `web/src/assets/audio/gambit/IMPORTED-CREDITS.md`) and judged by earshot against what each could be
mistaken for. `castDrawnSpell` plays three moments, and the generic fire for any moment a spell has no sound of:

- **gather**, while it is drawn together: `audio.spellGather` times the take as the generic charge is timed, so it
  crests as the spell leaves the hand (a longer take joins part-way in, faded up; a shorter one waits);
- **cast**, as it leaves the hand (`audio.cue`, in place of `spellCast`);
- **strike**, as its blow lands (`spellBurst`, in place of `spellImpact`). The flesh under it is the scene's, as before.

| Spell | Gather | Cast | Strike |
| --- | --- | --- | --- |
| Lance | a ratchet ticking round like an escapement | a blade drawn bright | a bright magical impact |
| Unmaking | a long, slowed breath: the inhale | the last of the inhale, drawn in | a deep blast and its rush: the void column |
| Storm bolt | a stun gun's crackle in the hand | a Tesla spark's snap | a thunderclap on the piece |
| Snare | an electric buzz | a burst of crackling current: the cage closing | a heavy electric hit: the crush |
| Fire portal | the generic fire | a fireball's roar, slowed: the breath of fire | a flare's ignition: the fire splashing over the piece |
| Sun pillar | the generic fire | a blast played backwards, swelling into the blow | the blast itself: the column landing |
| Frost line | an icy wind rising | ice crackling: the rime running | ice shattering: the great spike |
| Glacial crown | the same wind, later in it | ice cracking in jumps: the blades | ice cracking sharply: the air freezing |

Solforiz's two spells keep the generic charge, which is fire gathering in the caster's hand, as theirs is. Not
voiced yet: the moments after the blow (the Frost line's and the Glacial crown's shatter, the Storm bolt's re-strikes),
which the spells do not report to the match.

The element spells borrow these sounds and the summons' (no new recordings): the table is in `docs/play/ELEMENTS.md`
and the map in `shared/play/elements-casting-sound.ts`.
