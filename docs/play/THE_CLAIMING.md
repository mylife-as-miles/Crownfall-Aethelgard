# The Claiming

How a captured piece leaves the board. It replaces the old exit, in which a fallen figure was hurled off the
board (Pawns, Knights, Bishops) or sunk into a smoke column (Rooks, Queens) while it burned away.

A fallen piece is never lifted off the stone. It lies where it fell, and the sorcerer who stands over the
board takes it:

| Moment | Seconds (Pawn) | What happens |
| --- | --- | --- |
| still | 0 to 0.35 | Nothing moves. The body lies where it fell. |
| mark | 0.35 to 1.05 | A sigil is drawn on the stone round the body, by a pen that goes once round. The sorcerer raises its hands. |
| thread | 0.9 to 1.3 | A thread of light comes down from the sorcerer's hand and lands on the body. |
| unmake | 1.4 to 2.6 | Under a shaft of light the body is unmade where it lies and rises as embers in its army's colour. |
| soul | 2.3 to 2.9 | A knot of light in the fallen army's colour leaves the body and climbs the thread to the hand. |
| release | 2.95 to 3.5 | The thread thins and breaks. The sigil cools into the stone. The hands come down. |

A heavier piece is taken more slowly: the whole timeline is scaled by 1.1 for a Knight or Bishop, 1.2 for a
Rook and 1.35 for a Queen. The capture is over for the match when the body is gone (2.6 s for a Pawn); the
soul's last climb and the release play on while the game continues. The piece then appears in its tray beside
the board, as before.

## Who holds the thread

`SceneEngine.setClaimant()` is given whoever stands over the board. In the 360° arenas that is the four-armed
sorcerer (`main game/src/play/arena-sorcerer.ts`, `claimantOf`): it holds each thread in an upper hand, and
keeps its hands raised from the first moment until the thread lets go. Two bodies at once are held without the
hands dropping between them.

Which upper hand: the one on the body's side, unless the camera is going to watch and cannot see it. The arena
stands things between the board and the sorcerer (in Eclipse, the great skull), and from behind a body at the
board's edge one of them can hide a hand. The match casts a ray from the shot's eye to each hand and to the
face, against the arena's meshes, and the thread is held in the first hand whose shot sees both
(`pickClaimHand` in `sceneEngine.ts`).

Where nobody stands over the board (the older baked arena, the menu's background board, the Quest app until it
has a sorcerer of its own) the thread comes from high above the far side of the board, out of the frame, so it
reads as coming from on high.

The light is the sorcerer's own jade, not either army's colour. What tells the armies apart is the soul and the
embers, which take the fallen army's colour.

## The camera

From the player's seat the sorcerer is above the frame. So the camera leaves the player's view to watch a claim
for the first capture of a match and for every piece above a Pawn, in two beats:

1. It stands behind the body, above the heads of the pieces: the body lies low in the frame, the sorcerer rises
   over it, and the thread comes down between them.
2. As the soul leaves the body the camera rides up the thread with it, on a long lens, to the sorcerer and the
   hand the soul arrives in. It lingers half a second on the flare in the palm, then goes home.

Later Pawns are taken without a camera move, with the thread coming down into the frame from above.

The shot follows the duel shot's rules: none with capture cinematics off, with reduced motion, on the tactical
map, on the menu's board, or while something else is scripting the camera. In a hotseat game it hands the view
straight to the side of the player who moves next, as the duel shot does.

## What it waits for

A body still moving is let come to rest first: a ragdoll takes two or three seconds to lie still, and the pieces
of a burst as long. Where the claim will be watched, the fight keeps its own shot on the body meanwhile, and the
claim's shot takes over from it, so the view does not go home and come straight back.

A body that burned lies as a husk and is claimed like any other: the husk crumbles as its unmaking. A body that
faded (the Minimal death) is already gone and is not claimed. See `docs/play/DEATHS.md`.

## The short form

Fast play, a skipped fight, the tactical map and reduced motion take the short form (1.1 s): the sigil appears
whole, a still shaft stands over the body while it fades, and nothing travels, flashes or shakes. Under reduced
motion the sorcerer does not move.

## Undo and a new game

A rebuilt board ends every ritual at once (`Claiming.clear()`): its light is removed, its promise is kept, and
the freed bodies are not touched. `SceneEngine.getClaimStats()` reports rituals under way for browser checks; it
reads 0 active after an Undo.

An Undo that takes back a capture returns its piece by the same ritual run backwards (`returnState` in
`claimPlan.ts`, tested; `Claiming.restore()`; `SceneEngine.returnTaken()`). The sorcerer raises its hands, the sigil
relights, the thread stands again between its hand and the stone, the soul comes out of the hand and down the
thread, the embers fall back in and the piece is remade from its heart outward, then the thread goes back up into the
hand and the sigil is undrawn. The drawing's own clock runs backwards with it, so the motes fall and the light on the
thread runs down. The camera stays where the player has it. The match keeps which piece each capture took (`taken`),
so an Undo of two plies (against the computer) returns both. A piece that is moved, or taken again, before its return
is over is made whole at once. `getClaimStats()` reports returns under way as `returning`.

## Sound

The gathering swell (`spellCharge`) crests as the thread lands, and the soul's release (`soulRelease`) is heard
as it leaves the body. Neither plays on the menu's board. There is no sound of its own for the sigil or the
thread letting go yet.

## Where it lives

| File | What it holds |
| --- | --- |
| `web/src/scene/vfx/mystic/claimPlan.ts` | The timeline, the state at any moment, the moments the match acts on, the sky hold, the claim shot. No Three.js. |
| `web/src/scene/vfx/mystic/claim.ts` | One ritual's light: the thread (`beam.ts`) and what happens where it lands (`landing.ts`). |
| `web/src/scene/vfx/mystic/claiming.ts` | Every ritual under way in a match: who holds the threads, the body's unmaking, the palm's glow. |
| `web/src/scene/sceneEngine.ts` | `banish()` begins a ritual; `watchClaim()` takes the shot. |
| `main game/src/play/arena-sorcerer.ts` | The sorcerer's held cast, its face, and `claimantOf`. |
| `shared/play/mystic-claim.test.ts`, `shared/play/mystic-beam.test.ts`, `main game/src/play/arena-sorcerer.test.ts` | Tests. |

The drawing modules import Three.js from a folder Node cannot resolve it in, so only the plan and the sorcerer
are under node tests; the rest is checked in the browser.
