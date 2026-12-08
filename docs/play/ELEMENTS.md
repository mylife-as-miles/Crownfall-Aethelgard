# Elements in the match

The 39 spells of the Patch block **patch/elements** (https://patch.gg/patch/elements): **Ultra Elements by Humpalumps**,
MIT (code and art), set up for games by Patch. The creator asked for all of them in the gambit match, "given to who
it fits", and approved the split below. The library is code only (GPU particles, a fluid, a combustion solver,
raymarched volumes): no textures, models or sounds come with it. Its licence and notices travel with the vendored copy
under `web/src/scene/vfx/elements/vendor/`.

Who casts what, and when, is planned in `shared/play/elements-casting.ts` (tested in
`shared/play/elements-casting.test.ts`); the pages are in `web/src/scene/vfx/spells/spellbook.ts`; each use's controls
are set in code in `web/src/scene/vfx/elements/looks.ts`; the runtime that draws them inside the match's own renderer is
`web/src/scene/vfx/elements/`. The scene's hooks are marked `// [elements]` in `web/src/scene/sceneEngine.ts`, and the
casts that are not a capture's spell are kept and ticked by `web/src/scene/vfx/spells/elementMoments.ts`.

## Who gets what

| Kingdom | Bishop | Queen | Moments |
| --- | --- | --- | --- |
| Korvenia (the occult, violet) | Arcane Barrage, Rift, Portal | Starfall, Singularity, Black Flame | Guarded Aegis |
| Kwind-09 (the arc, the undead) | Chain Arc, Ball Lightning, Toxic Bloom, Corrosion Cloud | Thunderstrike, Thunderstorm, Plague Swarm, Cyclone | |
| Solforiz (sun and fire) | Fireball, Ember Swarm, Radiant Lance, Lava Geyser | Judgment, Inferno, Solar Flare, Fire Tornado; Phoenix when she takes a Pawn | Checkmate: Supernova |
| Aethelgard (cold witchfire, ice and water) | Glacial Spike, Tidal Lance, Geyser | Absolute Zero, Tsunami, Frozen Lightning | Checkmate: Blizzard; castling: Ice Wall |
| Every kingdom, in its own colours | | | Check: Aegis. Checkmate: the Aegis shatters. Promotion: Aurora Veil. Knights: Wind Slash, Dust Devils. Rooks: Upheaval, Fissure, Meteor |

That is 29 spells on the casters' pages (the 28 of the table and the Phoenix) and 10 at the moments. The page spells sit
beside each kingdom's eight built spells, with weights (`docs/play/SPELL_LIBRARY.md`, "Who casts what"). The Queen's
summons stay for any piece larger than a Pawn: Solforiz's phoenix rite included.

## How the pieces die

Each element spell names its death (`shared/play/elements-runtime.ts`, `SpellDeath` in `web/src/scene/vfx/spells/spell.ts`):

| Death | Spells | What the match does |
| --- | --- | --- |
| `burn` | Fireball, Inferno, Ember Swarm, Phoenix, Lava Geyser, Fire Tornado, Black Flame, Judgment, Radiant Lance, Solar Flare, Supernova, Starfall, Meteor, Thunderstrike, Chain Arc, Ball Lightning, Thunderstorm | A fire kill, as the built fire spells: burnt at Cinematic and Full, a flash and a fade at Minimal, the fire's sound and burst |
| `pierce` | Glacial Spike, Frozen Lightning, Arcane Barrage, Wind Slash | Run through: the stab's flesh and the spell's own blow. The library reports no pin and no wound, so the body is not held up: it falls at the blow, as `fall` |
| `fall` | Tidal Lance, Geyser, Tsunami, Absolute Zero, Blizzard, Cyclone, Dust Devils, Upheaval, Fissure, Rift, Portal, Singularity, Toxic Bloom, Corrosion Cloud, Plague Swarm | Struck down with no fire: the spell's own blow and nothing of fire (no fireball's burst, no fire into flesh); the body falls at the blow, a ragdoll where the physics deaths are loaded and the Violence setting throws bodies, else its own death; at Minimal and under reduced motion the authored death, with no blood |

Neither `pierce` nor `fall` is ever burnt. The stone is marked by the spell's `mark`: water leaves nothing, the ice
spells' `thaw` is laid only when a spell reports its ice melting (the library's do not, so they leave nothing), and
the rest leave their kingdom's burn. Aegis, the Aurora Veil and the Ice Wall never kill: they are cast only at the
moments, never by a capture, so no death of theirs is read. (Until 21 November every element spell burnt the piece,
water included.)

## The moments

Every moment is decided from the match seed and the moves (replay-show.ts `showSeed`), as the spellbook's draw is: a
replay seeked to any ply and the live game after an Undo show what the game showed.

- **Check** (every kingdom): an Aegis rises round the King put in check, in the King's own kingdom's colours, once the
  checking move has landed. It is held while the check lasts and let go when the check is answered (the game's state
  says the King is no longer in check): it burns away.
- **Checkmate** (every kingdom): as the mating move lands the mated King's Aegis rises and shatters a moment after it has
  closed. Then the winner's finisher over the mated King: **Supernova** where Solforiz mates, **Blizzard** where
  Aethelgard mates. Korvenia's and Kwind-09's mates keep the downfall they have. Nothing waits on either: the downfall
  begins when it always did. These two are larger than the ending's close shot on the King, so while one builds the
  ending's camera is held wide enough for it (`FINISHER_HOLD`, `finisherPose`: the ending's own shot, pulled back along its
  own line and looking where it looks, just far enough that the spell's whole width and the air over the King are in
  frame, the lens widened rather than pass the hall's wall; a shot that already frames it is left as it is), until it peaks
  (Supernova 1.2 s after its blow, Blizzard 1.8 s); then the downfall's shot takes the camera back over 1.2 s. No other
  spell changes the ending's shots.
- **Castling** (Aethelgard): the **Ice Wall** rises as the castled Rook takes its square, along the line between the
  King's rank and the rank in front of it, over the King's and the Rook's new files and the file beyond the King, facing
  the enemy.
- **Promotion** (every kingdom): the **Aurora Veil** over the square as the Pawn is crowned, in the crowned side's
  colours, as the crowning begins.
- **Knights** (every kingdom, rolled): **Wind Slash** from the Knight across to the piece as its charge begins, and
  **Dust Devils** round it where it lands. In a Knight's vault (its own finisher, whose cut is the whirl's crescent of light
  through the piece) the Wind Slash lands 0.3 s before the whirl begins, so it is fading as the crescent comes, and it
  comes across the piece from the side, a square out on the far side from the eye, never along the Knight (`vaultSlash`;
  filmed landing on the cut, its dust veiled the Knight as the crescent began). The rates are the same.
- **Rooks** (every kingdom, rolled): on the Rook's killing blow, a **Meteor** for a take over four squares or more, an
  **Upheaval** or a **Fissure** (an even roll) over two or three, an **Upheaval** for one.
- **Korvenia's guard**: a Korvenia piece is taken that its own side defends (a legal recapture exists in the position
  after the capture, by chess.js, the engine under `web/src/core/`). The Bishop or Queen that could take back raises an
  **Aegis** over the piece as the fight begins, the nearest if two can; where only a Pawn, Knight, Rook or the King can
  take back, the nearest Korvenia Bishop or Queen standing raises it; with none left, there is none. The killing blow
  breaks the dome, then the piece dies as it always did.

## Rate limits

Checks, mates, castling and promotion are rare and play every time. The rest are rolled from the match's dice
(`ELEMENT_RATES`):

| What | Chance | Spacing | Never |
| --- | --- | --- | --- |
| A Knight's or a Rook's flourish | one in two of their captures | six plies (three moves each) after the last flourish of either side | on the mating move; on a capture that has the guard |
| Korvenia's guard | the first in a match always, then one in two | six plies after the last guard | on the mating move |

Measured over 40 seeded games of random play (about 105 plies each, taking half the times it could, so far bloodier than
a real game): 37% of the Knights' and Rooks' captures got a flourish, about three a game, and 19% of the captures of a
Korvenia piece got the guard, about two a game.

## Sounds

No new recordings: each spell borrows the bank's existing spell and summon sounds (`shared/play/elements-casting-sound.ts`,
tested). A capture's element spell is sounded as a built spell is (gather, cast, strike); a gathering can only be a
spell's own, so Solforiz's fire keeps the generic charge, which is fire gathering in the hand. A moment is heard as it is
raised (cast) and as it lands or breaks (strike), under the match's own sounds of a check, a crowning or a blow.

| Spell | Gather | Cast | Strike |
| --- | --- | --- | --- |
| Arcane Barrage | Lance | Lance | Lance |
| Rift | Lance | Unmaking | Unmaking |
| Portal | Unmaking | shadow army: rise | shadow army: charge |
| Starfall | Lance | Lance | phoenix: sunburst |
| Singularity | Unmaking | Unmaking | Unmaking |
| Black Flame | Unmaking | Fire portal | Fire portal |
| Chain Arc | Storm bolt | Snare | Storm bolt |
| Ball Lightning | Snare | Storm bolt | Snare |
| Toxic Bloom | Unmaking | shadow army: fog | shadow army: burn |
| Corrosion Cloud | Unmaking | shadow army: rise | shadow army: burn |
| Thunderstrike | Storm bolt | Storm bolt | shadow army: thunder |
| Thunderstorm | Snare | shadow army: thunder | Storm bolt |
| Plague Swarm | Snare (its buzz) | shadow army: charge | undead army: rend |
| Cyclone | Frost line (the wind) | shadow army: charge | wyvern: strike (the rush) |
| Fireball | generic | Fire portal | Fire portal |
| Ember Swarm | generic | phoenix: dive | phoenix: ignite |
| Radiant Lance | Lance | Lance | Sun pillar |
| Lava Geyser | generic | undead army: rise | Sun pillar |
| Judgment | generic | Sun pillar | phoenix: sunburst |
| Inferno | generic | Fire portal | Sun pillar |
| Solar Flare | generic | phoenix: dive | Sun pillar |
| Fire Tornado | generic | phoenix: dive | Fire portal |
| Phoenix | generic | phoenix: cry | phoenix: ignite |
| Glacial Spike | Frost line | Frost line | Frost line |
| Tidal Lance | Glacial crown (the wind) | shadow army: charge | wyvern: strike |
| Geyser | Glacial crown | shadow army: rise | wyvern: strike |
| Absolute Zero | Glacial crown | Glacial crown | Glacial crown |
| Tsunami | Frost line | shadow army: charge | shadow army: strike |
| Frozen Lightning | Storm bolt | Storm bolt | Frost line (ice shattering) |
| Aegis (check, guard, mate) | | Snare's buzz, raised | Frost line's ice shattering, broken (none as a check ends) |
| Supernova | | Sun pillar | shadow army: strike |
| Blizzard | | Frost line's wind | Glacial crown's wind |
| Ice Wall | | Glacial crown | Frost line |
| Aurora Veil | | shadow army: rise, quiet | |
| Wind Slash | | | shadow army: charge |
| Dust Devils | | Frost line's wind, quiet | |
| Upheaval | | | undead army: rise (stone breaking) |
| Fissure | | | shadow army: colossus (the ground heaving) |
| Meteor | | phoenix: dive | shadow army: strike |

Water has no recording in the bank, so the water spells are heard as a rush of air.

## When there are none (the fallbacks)

Elements are drawn on top of the match and never change a move, a result or a timing: a capture is never blocked, a
spell never decides who dies, and nothing waits on the GPU. Where an element spell cannot be made, what plays today plays:

- **Not loaded or cold**: the runtime loads as the match loads (never on the menu's board, at Low, under reduced motion or
  in a headset) and warms, in one call, every element spell the two kingdoms in play can cast. The match's loading screen
  waits for it (`SceneEngine.effectsReady`), up to 90 s (`ELEMENTS_WARM_CAP_MS`): 30 to 70 s on a software renderer, a few
  seconds on a GPU. The warm-up runs between frames and never holds one. A spell not warm when the match starts reports not
  ready until it is: a page spell drawn then is drawn again from the eight built spells (the history keeps counting the
  element spells as on the page, so the draw stays the game's); a moment is simply not cast. Every choice asks the runtime
  (`elementReady(id, tier)`).
- **Over budget at the quality tier**: the runtime says not ready at that tier, with the same fallbacks.
- **Reduced motion**: no element spell at all (the rule for library spells), and no moment.
- **The tactical map and the menu's board**: no moments. **Capture cinematics off**: no guard and no flourish (they ride
  the capture's cinematic, as a capture's spell does); check, mate, castling and promotion still play.
- **A failed cast**: the moment is dropped and logged; the match plays on.
- An Undo, a new game or a rebuilt board takes every moment away with the board it was cast on.

## Filming one spell (development builds only)

For filming, every Bishop's and Queen's capture can be made to cast one element spell in place of its draw. Only in a
development build (`import.meta.env.DEV`); a shipped build never reads either:

- a harness sets `globalThis.__crownfallElementSpell = "rift"` (any of the 39 ids) before the capture, and `undefined` to
  stop; it can change per take;
- or the page is opened with `?elementSpell=rift`.

A Knight's capture can be given or kept from its vault the same way: `globalThis.__crownfallKnightVault = "plain"` (no
vault: the charge and its Wind Slash), `"vault"` (the vault's dice rolled in; its other rules still hold), `undefined` for
the dice. The flourish itself is still rolled at its rates; for filming, set the served module's
`ELEMENT_RATES.flourish.knight = 1` and `.gap = 0` (it is a plain object at run time:
`(await import("/@fs/<worktree>/shared/play/elements-casting.ts")).ELEMENT_RATES`).

A spell the runtime cannot make at that moment (not warm yet, over budget at the tier, Low, reduced motion) is not forced:
the console says why and the capture plays its draw. Wait for `window.__crownfallMatchEngine.elements.canMake("rift")`
(the engine is on `window` in development) before the move. A Queen taking more than a Pawn still summons. The match's
trace (`__crownfallCombatTrace`) records `spell` (`element:<id> (forced)`) and `element-spell` (`{ id, ready, tier }`).

## Platforms

- **Desktop match** (the `web/` scene engine, which `main game/` plays): yes.
- **Quest**: no. The native Quest match (`main-game-vr/`) does not import the elements and keeps what it has: WebGL2 GPU
  fluids at 72 to 90 Hz in stereo are beyond its budget.
- **The desktop match in a headset** (WebXR from the desktop game): off. Nothing renders a second full-frame pipeline in
  XR, and the moments are not cast while a headset session is open.

## Credits

Ultra Elements by Humpalumps, MIT licence (code and art), via Patch (patch.gg, the block patch/elements). The licence,
credits and notices are kept with the vendored copy (`web/src/scene/vfx/elements/vendor/`).
