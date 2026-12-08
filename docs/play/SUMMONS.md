# Queen's summons

A Queen who takes any piece larger than a Pawn (the King is never taken) does not throw a spell: she calls on
what her kingdom keeps. A Queen whose kingdom has no summon built yet casts a spell from her page instead, as
her Bishop does (`docs/play/SPELL_LIBRARY.md`).

| Kingdom | Summon | Status |
| --- | --- | --- |
| Aethelgard | Her bonded wyvern: it dives, takes the piece in its talons, feeds on it in the sky, drops what is left | Built (`rites/wyvernRite.ts`, the beast in `rites/wyvern.ts`) |
| Solforiz | A phoenix, a god of fire and sun: it bursts from a seal of flame in the sky, seizes the piece in its talons, carries it up burning, lets the husk fall and becomes a small sun | Built (`rites/phoenix/`, the bird in `rites/phoenix/model.ts`) |
| Korvenia | The shadow army: a clockwork seal, her soldiers risen as shadows, a colossus whose blow breaks the stone | Built (`rites/shadow/`) |
| Kwind-09 | The undead army: the seams split with current, her dead haul themselves up and swarm the piece | Built (`rites/undead/`) |

## What a summon is

`web/src/scene/rites/rite.ts` is the contract, in the same shape as a spell's. A summon draws and moves only
what it brings, and names the frames on which the match acts:

- **The blow:** `struck` turns true on the frame the killing blow lands; `blow.from` says where it came from.
- **How the piece dies** (`death`): `held` (limp in the summon's grip, carried at `hold`, let fall when
  `released`), `held-burn` (the same, and set alight in the grip as it is taken: the burning system chars it and
  sets its flames streaming behind it as it is carried, it jerks as the fire bites, and it lies a husk where it
  comes down, crumbled by the Claiming; carried unburnt at Minimal), `burn`, `burst` or `thrown`. The match gives each the Violence setting's form
  (`riteDeathStyle` in `web/src/scene/death/deathStyle.ts`, tested) and plays it through the same systems as
  any other kill (`docs/play/DEATHS.md`).
- **Wounds:** each is drawn through the gore system as a killing blow: the spray, a wound on the body, stains,
  and a pool where the body comes to rest. None of it shows at Minimal.
- **Sounds:** asked for by name (`rite.<summon>.<what>`); the match plays a take of that cue if the sound bank has
  one (`RITE_CUE_TAKES` in `shared/play/gambit-sound.ts`, two or three takes for a cue heard many times in one summon,
  from a shuffle bag), else a stand-in. The blow itself is never the Queen's own
  weapon: the body is heard taking what came, by how it dies (`RITE_FLESH` in `sceneEngine.ts`: talons go in, fire
  sears, a tearing apart crushes).
- **Shake, and one light:** a summon may borrow one of the match's three fixed spell lights (none on Low).
- **The camera:** a summon names its beats (`shot`) and what to keep in frame through each (`frame`). The match
  frames those points from the player's side (`rites/riteShot.ts`, tested): looking down over the board,
  standing lower and looking up at something in the sky, widening the lens rather than pass the hall's wall.
  It moves on at each new beat, and hands the camera to the Claiming when the body is down.
- **Troops:** a summon may borrow up to 24 figures of the Queen's own army (`muster`). The match makes them
  from her kingdom's sculpts and clips, animates them, and frees them with the summon.

## How the match plays one

`playSummonCinematic()` in `web/src/scene/sceneEngine.ts`:

1. The summon is made and the match waits for it to be ready (a model loading, up to 6 s). If it cannot be had,
   the Queen casts a spell instead.
2. The camera takes its first beat. The Queen turns on the piece and casts; the piece braces and begs.
3. On the blow: the hit, a flash on the square, the strike sound, then the death.
4. A carried body is let fall where it is released: as a ragdoll where physics has loaded, otherwise straight
   down onto its own square.
5. The body comes to rest, its blood pools, and the sorcerer claims it (`docs/play/THE_CLAIMING.md`). The Queen
   walks to the square. What came may still be leaving: it runs until it says it is done.

A summon is not played under reduced motion, on the tactical map, on the menu's board or with capture cinematics
off: those captures are played the plain way. An Undo ends a summon at once and takes its blood with the ply.

## The wyvern

Aethelgard's Queen calls a wyvern (the rigged model "Zagmatorah - An Ancient Dragon" by Seth Santos, CC BY 4.0;
see `main game/public/models/crownfall-wyvern.CREDITS.md`). It comes out of the sky behind her, takes the piece
in its talons, climbs to a hover over the piece's square facing the player, bites, tears, and drops what is
left; then it climbs away. Its flight is planned in `rites/wyvern-path.ts` (tested in
`shared/play/wyvern-run.test.ts`). The camera watches three beats: the call and the dive, the feeding in the
sky, and the fall.

What it sounds like: it roars as it dives (`rite.wyvern.screech`, three takes), its wings beat as it flies
(`rite.wyvern.wingbeat`, three), and they rush as it seizes the piece (`rite.wyvern.strike`), over the talons going in
(the stab flesh) and the piece's death cry. It growls as it bites (`rite.wyvern.bite`, three takes), over the
crunch; its tearing rips, under the wet of each wound. The
roar, the wings and the growl are cut from public-domain (CC0) recordings (credits:
`web/src/assets/audio/gambit/IMPORTED-CREDITS.md`). Until 11 November the seizing played the Queen's own great sword
after its bell, a cleaving blade and a stone floor cracking; that was wrong, and is gone.

## The phoenix

Solforiz's Queen calls a phoenix: the rigged model "phoenix bird" by NORBERTO-3D (CC BY 4.0, the creator's choice;
see `main game/public/models/crownfall-phoenix.CREDITS.md`), on fire. She gathers light in her hand and a thread of
fire climbs from it into the sky, where two pens write a seal over and beyond her, facing down at the board and
leaning to the player: rims, flame-like rays, a band of abstract script and a heart of curling flame tongues (no
religious symbol). It flares, and the phoenix bursts through it, twenty units across the wings at their widest, cries,
banks round in one sweep and swoops across the player's view onto the piece with its legs thrown forward. Its feet
close on the piece's chest at 2.55 s (the strike is moved until the posed model's feet meet the chest), and it climbs
at once, beating hard, to a hover just past the square, reared up with its breast to the player, while the body
burns in its grip (`held-burn`: the match sets it alight and holds it where the rite's `hold` says, between the
feet). It holds it there for 2.8 s, lets go, and the charred body falls back onto its own square, where fire runs out
round it on the stone. The bird rears and folds into its own light, a small sun that gutters out by the time the body
is down. Its flight, its moments and its fire are planned in `rites/phoenix/` (tested in
`shared/play/rite-phoenix*.test.ts`). The camera watches five beats from the player's side: the call, the seizing,
the burning in the sky (the whole bird, seen from under the body, as it cries over it), the body burning in the
talons up close against the sky for the hover's last 0.9 s (`PHOENIX_CLOSE_SHOT`; not in the brief form), and the
fall.

The model's painted feathers are dark embers lit by the arena; what burns is drawn over them from one temperature:
the painter's own glow hottest, veins of fire crawling over the body, its outline, and the game's flipbook fire
(JangaFX's CC0 EmberGen loops) standing along every wing's bones and out over its primaries, along its tail, its long
plumes and its crest, with tongues of fire torn off it into a wake, great gouts where it bursts out and strikes, and
soot rolling off it and off the body. Where the match shows the frame at an exposure near 1 (the 360 arenas, read off
the gain it hands the rite) its body covers what is behind it and its fire burns from the kingdom's red to its amber,
the deep orange the arenas' AgX grade keeps as fire (gold comes out khaki there), so it holds as a dark, burning bird
against Eclipse's bright sky as against Violet Night; at the baked fallback's exposure of 5 it blazes gold. If the model
cannot be had, the bird is drawn in code instead (`phoenixForm.ts`, a raptor of fire of the same size).

## The armies

Korvenia's and Kwind-09's Queens call their own soldiers back as an army. Both borrow figures of the Queen's army
through `muster` (5, 8, 12 or 16 by quality tier, with room under the 24 for the colossus) and share the crowd
planning in `rites/armies/` (tested in `shared/play/rite-armies*.test.ts`): where each rises clear of the pieces, a
two-rank ring of places round the victim given out by bearing so no paths cross, paths round the pieces pulled
taut, and the march's timing. A cheap crowd stands behind them (silhouettes, or arms clawing up), 6 to 28 by tier.
Both end in a `burst` death: torn apart at Full, thrown down at Cinematic.

**The shadow army** (`rites/shadow/`, tested in `rite-shadow.test.ts`). A pen writes a brass seal on the stone two
squares behind the victim, where the fewest pieces stand: abstract script round a ring of gears, planet wheels and
armillary hoops, with six gas lamps that light as the pen passes (no real-world symbol). Gaslit fog pours out. Her
fusiliers and cuirassiers rise out of the stone as shadows (near black, a violet rim, gold eyes, trailing smoke),
march and charge into a ring round the piece and level bayonets and sabres. A cuirassier four times their size
climbs waist-deep out of the seal and brings its sabre down: violet lightning, a front racing across the stone with
cracks opening behind it, slabs heaving from free squares only, thrown stone and dust. Then the colossus sinks back
through the seal, the soldiers burn away upward, the slabs settle and the cracks close: the board is whole again.

**The undead army** (`rites/undead/`, tested in `rite-undead.test.ts`). Current runs out from the victim's square
along the seams, which split. At tile corners round it the plates heave, a hole opens with a burning rim, and her
own Pawns and Knights haul themselves up out of the board in three heaves, greyed and corroded with arc veins and
lit eyes (torn cloth at Cinematic, bone at the tears at Full, nothing torn at Minimal). They come on in a lurching
shamble, current jumping between them, and swarm the piece and strike again and again: at Full 5 to 11 wounds by
tier, a third of them after the kill; at Cinematic 2 to 5; none at Minimal. Then each falls and sinks back into the
stone, and the seams close.

A summon's wounds in one move all keep their blood (`follows` on the gore event); until 11 November each wound
wiped the blood of the wounds before it, the wyvern's included.

## What the other summons sound like

Every cue below is cut from a public-domain (CC0) recording on OpenGameArt by the sound tool (`imported` in
`web/sound-design/gambit/plan.json`; credits and hashes in `web/src/assets/audio/gambit/IMPORTED-CREDITS.md`), and was
judged by earshot against what it could be mistaken for before it was kept. None is the Queen's own weapon, and none
carries blood: the body's flesh is the scene's, behind the gore gate (a tearing rips, a bite crunches, and the blow's
own wound by how the piece dies, `RITE_FLESH`).

| Summon | Cue (`rite.<summon>.<what>`) | What is heard |
| --- | --- | --- |
| Solforiz's phoenix | `wingbeat` (3 takes) | great feathered wings, one beat each, short enough for its half-second beats |
| | `dive` | a fireball's roar swelling as it stoops, dying under the burning |
| | `ignite` | a flare igniting, taken down to a great burst of flame as the body takes fire |
| | `sunburst` | a distant blast rolling out across the sky as it becomes a small sun |
| | `cry` | a hawk's raspy descending screech with its canyon echo, generated: see below |
| Kwind-09's undead army | `split`, `arc` | crackling current along the seams; a stun gun's discharge for the current jumping between corpses |
| | `rise` | a boulder dropped, the stone breaking open as the dead climb out |
| | `groan` (3 takes) | the dead groaning |
| | `shamble` | slow heavy steps dragging through wet earth |
| | `rend` (2 takes) | a ghoul's frenzied snarl as they fall on the piece, easing as the death cry rises |
| | `tear` (3 takes) | a corpse's short snarl at each wound, over the flesh's rip |
| | `sink`, `close` | earth and stones crumbling in after them; stone grinding shut over the seams |
| Korvenia's shadow army | `seal` | a ratchet ticking round, taken down to the clockwork seal's size |
| | `fog`, `rise` | a slowed, ghostly breath pouring from the seal; a swell of air drawn upward as the soldiers rise |
| | `march`, `charge` | running steps slowed to a march; a deep rush of dark air |
| | `thrust` (3 takes) | a short blade swish, quiet, for each soldier's thrust |
| | `colossus`, `raise` | the ground heaving as it climbs out; a blade drawn up to its ring, taken down to the giant's size |
| | `strike`, `thunder`, `settle` | a massive blast, deepened; a long rolling thunderclap for the violet lightning; grit falling back |
| | `withdraw`, `burn`, `close` | stone grinding as it sinks; a flame catching and dying as the shadows burn away; a heavy clockwork clank |

The phoenix's cry is generated (ElevenLabs, `rite_phoenix_cry_1` in the sound plan), because no CC0 recording of a great
bird's cry could be found that is heard as one: OpenGameArt has no hawk or eagle under CC0, a peacock's scream is heard
as a balloon, a rooster or a crying baby at every pitch tried, a crow's caw as a crow, and gulls as gulls. Generating
was little easier. Of thirty takes in four wordings, earshot heard most as a person screaming (anything asked to
"scream", or a "mythical firebird"), and the wildlife wordings as balloons and gulls. One take, a red-tailed hawk's
screech recorded in a canyon, is heard as a hawk (0.54 against a person screaming at 0.30, as shipped), and only with
its echo kept: trimmed to the sound tool's usual 0.12 s tail it reads as a scream (0.42 against 0.39), so its plan entry
keeps 0.8 s (`tail`). It is the only take, heard at the seal and again before the dive. A wrong cry would be worse than
none, so a second take waits for one as clear. The wyvern's tearing stays silent on purpose
(`shared/play/summon-spell-sound.test.ts`).

## Not done yet

- A second take of the phoenix's cry, as clearly a bird of prey as the first.
- The phoenix model has one bone per foot, so its talons close as the whole foot curls, not toe by toe; its
  textures are 512 pixels at most, so up close the fire carries the detail; its clip has no folded pose, so the wings
  are held up and swept back rather than folded. A rite cannot yet leave a lasting mark on the stone, or know which
  render path it is drawn in (the phoenix reads it off the gain).
- The armies' limits: the colossus swings at human speed and its sabre's contact is approximate; the slabs are
  plain stone boxes, not the board's marble; from the high camera the fog reads as grey patches; the undead share the
  living Kwind-09 outlines; rank badges stay in shot. The contract cannot yet say which way a troop faces before it
  is turned, when an attack clip's blow lands, slow a one-shot clip, pose bones, or hide the badges.
- The body the wyvern drops comes to rest within about a square of its own square (measured: 1.1 units from
  the square's centre), and lies still for a moment before it counts as at rest and is claimed.
