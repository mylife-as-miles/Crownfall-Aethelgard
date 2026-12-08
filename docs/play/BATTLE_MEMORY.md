# Battle memory: reactions that differ by meaning

Chess decides what happens. Crownfall shows how it happens. The battle memory is
where the story decides what it means: losing a companion is not losing a
stranger, and the board shows the difference.

The memory is read only from the move list. Nothing is stored between moves, so
Undo, a rebuilt board and a replay of the same game produce the same memory and the
same reactions. It never changes a move, a clock or a result.

| Piece | File | Role |
| --- | --- | --- |
| Memory | `shared/play/battle-memory.ts` | Identities, bonds, renown, falls, morale, the story. Pure. |
| Emotion policy | `web/src/scene/battleEmotion.ts` | Who feels a moment, how far it reaches, how the body shows it. Pure. |
| Scene adapter | `web/src/scene/battleBonds.ts` | Meanings for the director, moods for the figures, the three hooks. Pure. |
| Director | `web/src/scene/boardReactionDirector.ts` | Budgets, cooldowns, line of sight, field of view, primary actors (unchanged roles). |
| Rig | `web/src/scene/livingPieceRig.ts` | Plays the cues within its bounds; hand-over, release and mood. |
| Scene hooks | `web/src/scene/sceneEngine.ts` | Six lines marked `[battle memory]`, and one section. |

## The memory

**Identity.** Each figure is named by its side and starting square: `w:g1` is
White's King's Knight. A crowned Pawn keeps its name. The story calls figures by
their post: "the King's Knight", "the e-file Pawn, crowned Queen".

**Bonds** are kept between figures of the same army, in five terms:

| Term | What counts | Weight |
| --- | --- | --- |
| Old comrades | Started side by side, or one directly behind the other | 1 |
| Shoulder to shoulder | Plies adjacent in the field (at least one has left its first square) | 0.1 per ply, max 2 |
| Cover | Plies one guarded the other's square while an enemy attacked it, both ways | 0.25 per ply, max 2 |
| Danger shared | Both attacked at once, within two squares, both still standing after | 0.4 each, max 1.5 |
| Avenged | One took the other's killer | 2 each |

A bond of 1 makes **old comrades**, 2.2 makes **companions**. Starting side by side
is not enough to be companions. About ten plies together in the field, or covering
each other for a few plies, is.

**Renown:** kills weighted by what was taken (Pawn 1, Knight/Bishop 1.6, Rook 2.2,
Queen 3.2); a Pawn's march (0.6 per rank past the fourth, 2.4 more for the crown);
threats outlived (0.35 each, max 2.1); royal guard service, meaning plies beside its
King while an enemy attacked him or a square around him (0.12 each, max 1.8);
1 per vengeance; 1 per veteran or Queen taken. Renown of 3 makes a **veteran**. A
figure that took a veteran or a Queen is **feared** by that army.

**Each fall** is read before the board changes, with its bonds and renown as it
stood. It is classified as what it is to its army, most telling first:

| Loss | When |
| --- | --- |
| `royal` | The Queen falls |
| `last-guard` | It stood beside its King, and nobody of its army stands there after it |
| `veteran` | Its renown was 3 or more |
| `companion` | A living ally's bond to it was 2.2 or more |
| `stranger` | None of these |

A fall also records its mourners (every living ally with a bond, strongest first),
the killer's renown, and whom it avenges (the killer's own fallen that this victim
had taken).

**Morale** of each army, from 0 to 1, starts at 0.62 ("steady"):

- **Losses:** each fall costs 0.016 per point of material, up to 0.045 more for the
  fallen's renown, and up to 0.035 more for the bond of its closest survivor.
- **Gains:** each enemy taken adds 0.014 per point and up to 0.03 for a renowned one.
  The enemy's bonds are their grief, not this army's joy.
- **The Queen's fall** costs 0.08 more.
- **Check pressure:** 0.045 per check against its King in the last 8 plies, 0.05 more
  while in check.
- **Momentum:** captures made minus suffered in the last 6 plies, 0.04 each, within
  ±0.12.
- **Guard:** each guard fallen at the King's side costs 0.05, up to 0.15.

The moods are named `proud` (0.72 and up), `steady` (0.5), `shaken` (0.3) and
`breaking`. `guardLost` (0 to 1) is a third per guard fallen, and 1 once the last one
fell and the King stands alone. An even exchange barely moves morale. A thrown-away
Queen makes an army shaken.

## Reactions by meaning

The director asks `feel()` how far a moment reaches each witness and how it reads;
`emotionalCue()` shapes the cue. Without a meaning the plain reaction is unchanged.

| Witness | Pose | Looks at | Reach (squares) |
| --- | --- | --- | --- |
| A companion of the fallen (Pawn, Bishop, Queen, King) | grief | the body | 3.1 + 3.5 × bond |
| A companion who is a Knight or Rook | rage (grief if the killer is hidden) | the killer | same |
| An old comrade | mourn | the body | same |
| The King, when his guard falls | dread | the body | the whole field |
| Anyone of the army, for a veteran or the Queen | dread | killer (veteran) or body (Queen) | the whole field |
| A stranger | glance | as the plain reaction | 3.1 |
| The killer's army, for a veteran or the Queen | resolve | the body | 4.2 |
| Enemies of a feared figure, as it moves | wary | where it goes | 3.6 |
| The avenger of a companion, once it lands | vindicated | where they fell | itself |
| The avenger of a stranger | resolve | where they fell | itself |
| Allies who knew the avenged | resolve | the avenger | 3.1 + 3 × bond |

Bonds reach the policy scaled to 0–1 (memory bond ÷ 3). Profiles, before each rank's
temperament (radians and seconds):

| Pose | Gaze | Flinch | Grip | Chest | Head | Sigh | In / out | Duration |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| grief | 1 | .05 | −.09 | +.065 | bowed .17 | .022 | .55 / 1.1 | 4.2 |
| mourn | .85 | .04 | −.05 | +.035 | bowed .09 | .012 | .4 / .8 | 2.8 |
| rage | 1 | 0 | +.16 | +.045 | chin up .04 | 0 | .22 / .6 | 2.4 |
| dread | .9 | .13 | +.08 | −.035 | bowed .05 | .01 | .2 / .7 | 2.6 |
| resolve | .8 | 0 | +.07 | −.04 | chin up .06 | 0 | .3 / .7 | 2.2 |
| wary | .9 | 0 | +.1 | −.02 | 0 | 0 | .25 / .5 | 2.0 |
| vindicated | .8 | 0 | +.04 | −.05 | chin up .08 | .02 | .4 / .9 | 2.8 |

Temperament scales the body. A Pawn shows all of it. A Bishop shows 0.8 and a Rook
0.9. A Queen is composed: 0.6, no flinch, held 15% longer. A King is controlled at
0.75. Grief begins after a beat of realization (0.3 s plus distance), so the
companion's head turns slightly after the fall.

**Who can react:**

- Line of sight: standing figures block a narrow corridor, as before. The look itself
  must be had too: a plain look that would go to the killer goes to the body if
  someone stands between, and rage turns to grief.
- Field of view: a witness reacts only to what is within 110° of where it faces (its
  army's home facing). Check and mate are a state, not a sight, and are exempt.
- The duel's fighters, the dying and figures on the move are never witnesses.
- A stranger already looking at the blow keeps that look for the fall instead of
  turning again.
- Budgets per preset are unchanged (Low 4, Medium 8, High/Ultra 12). A companion's
  score wins the budget over strangers standing nearer.

**The King's royal threat.** While he is in check, his grip, guard posture and a
slight hunch grow with `guardLost`. His idle tension grows too (see moods).

## Body language in the rig

Every channel lives in the existing overlay: upper body only. The sampled pose is
restored exactly before the next mixer evaluation. Joint translations, feet, board
anchors and shared clips are never touched.

- **Head pitch (`bow`)** is a new channel on head and neck. It is kept on Low, as
  the head is.
- **Sigh** is a slow breath through grief and vindication. It starts from rest.
- **Onset and release** are per cue. Grief arrives over 0.55 s and leaves over 1.1 s.
- **Hand-over:** a new cue never snaps the old one off. The old look holds where it
  stood until the new one's delay has passed, then fades as the new one rises.
- **Release:** `clearObservation()` eases back over 0.32 s. `clearObservation(true)`
  is for reset and death, where the blow hides the cut. This also removes the old
  snap when a checked King's guard released.
- **Marching:** a held look gives way to the walk through a smoothstepped weight,
  instead of being cut on the first step.
- **Mood:** `setMood(slump, tension, pride)` carries the army's morale while the
  figure stands idle:
  - **slump** bows the head (up to 0.07), sags the chest and drops the arms. The
    breath slows and deepens.
  - **tension** lifts the guard and quickens the breath and the glances.
  - **pride** lifts the chin.

  The mood eases over seconds. It fades out when a clip plays and on death. Low has
  no idle layer, so it shows no mood. Only what the mood adds to the breath fades
  with it; the plain breath is as before.

The scene gives each standing figure its army's mood once a move has settled. One
more move is felt over seconds. Any other change of history is shown at once: an
Undo, a replay's seek or a new game. A figure kept standing through a seek never
carries the mood of a moment that is no longer the board's. Below 0.5 morale an army sags;
above 0.72 it stands proud. An army under checks is tense (up to 0.5). Its King is
tenser, and more so as his guard falls. The King carries half the slump: he keeps
his composure.

**Restraint is unchanged:**

- Reduced Motion and tactical mode skip dispatch, the avenger's moment and moods,
  and the rig is disabled.
- The menu's background board does none of it and tells no events.

## Hooks

All three come from `SceneEngine` (implemented in `battleBonds.ts`). The two
streams fire regardless of motion settings, but never on the menu board or a silent
(attract) board. The getters answer whenever they are asked.

**`onBattleEmotion(listener): unsubscribe`** fires when the body comes down, once per
capture and board. It sends the loss event, then an `avenged` event if the capture
was a vengeance. No clip is chosen here. A piece's spoken line must go through
`BoardVoices`, so a replay records it and says it again; the witness lines already do,
through the hook below. Use this stream for what is not a piece's line, such as the
story, the score or subtitles.

```ts
interface BattleEmotionEvent {
  kind: "companion" | "veteran" | "stranger" | "royal" | "last-guard" | "avenged";
  side: "w" | "b";            // the army that feels it: the fallen's; the avenger's for "avenged"
  ply: number;                // the capture's half-move
  fallen: EmotionFigure;      // this capture's victim
  killer: EmotionFigure;      // and its taker
  bond: { survivor: EmotionFigure; strength: number; companion: boolean } | null;  // the closest survivor
  avenged: { fallen: EmotionFigure; companion: boolean; bond: number } | null;     // "avenged" only
  morale: { w: number; b: number };
}
interface EmotionFigure { id: string; side: "w" | "b"; kind: PieceKind; name: string; square: string; renown: number }
```

**`onBattleMorale(listener)` / `getBattleMorale()`** is for the score. It is told once
each move has settled (and after an Undo or a new game) when the value changed. While
a capture is still being played, `getBattleMorale()` returns the morale before it.

```ts
interface BattleMorale {
  ply: number;
  w: ArmyMorale;
  b: ArmyMorale;
  edge: number;                      // w - b
  trend: { w: number; b: number };   // change over the last ply
}
interface ArmyMorale {
  value: number;
  mood: "proud" | "steady" | "shaken" | "breaking";
  losses: number;
  gains: number;
  queen: number;
  pressure: number;
  momentum: number;
  guard: number;
  guardLost: number;
}
```

**`getBattleStory()`** is for the end-of-battle story.

```ts
interface BattleStory {
  plies: number;
  bondsBroken: {
    fallen: Brief;
    survivor: Brief;
    bond: number;
    reasons: string[];   // "old comrades from the first line", "side by side for 15 plies", ...
    ply: number;
  }[];                   // the strongest first, up to 6
  renowned: { soldier: Brief; renown: number; deeds: string[] }[];   // veterans, up to 6
  avengers: { avenger: Brief; avenged: Brief; ply: number; companion: boolean }[];
  morale: BattleMorale;
}
interface Brief { id; side; kind; born; name; square /* where it stands or fell */; fell: number | null }
```

**The voices' witness hook.** `BoardVoices.witnessKind` (web/src/scene/boardVoices.ts)
is set in SceneEngine's constructor to `BattleBonds.witnessKind`. When a comrade
standing beside the fallen may cry out, the voices ask who the fallen was to it, and
the memory answers in this order:

1. `royal` for the Queen or the King's last guard.
2. `companion` when that witness's bond to the fallen is 2.2 or more.
3. `veteran` for a fallen of renown 3 or more.
4. `null` otherwise, so the board-history rule in shared/play/gambit-barks.ts stands.

The witness's own bond comes before the fallen's fame. The board rule only knows a
pair that stood still on the same squares for six plies, so a pair that marched or
fought together read as strangers. Through the memory, the e-Pawn that stood
beside the d-Pawn for fifteen plies, then stepped to e5, now says a companion's line.
`shared/play/battle-reactions.test.ts` shows this through `planBarks` itself.

Each reader can also call the pure memory directly: `readBattle(snapshot.moves,
startingFen(snapshot.pgn))` returns the same memory, at any ply (`morale(ply)`,
`fallAt(ply)`, `occupant(square, ply)`). A replay can read it without a scene.

## Replays

A cinematic replay commits each recorded move through the live path, with the history
up to it (`GameController.beginReplay`, `seekReplay`, `stepReplay`). The memory, every
reaction and every mood read from it are therefore the live game's at each ply. A
seek resets the director, and the moods of the new ply are applied at once. The voices
say a replay's recorded lines instead of choosing, so `witnessKind` is asked only in a
live game, and it answers from the move history. Nothing in the memory, the policy or
the rig is random.

## Determinism and cost

The memory is a pure function of the move list and its starting position.
`BattleChronicle` reads one new ply per move, in a fraction of a millisecond. After
an Undo, a new game or a different start it reads again from scratch. A 100-ply
game takes about 1.5 ms once warm (measured in node). Attacks are read by hand and
held square by square to chess.js. A move that does not fit the board stops the
reading without throwing.

The reactions are deterministic for the same memory, board and timing. Undo
rebuilds the figures, resets the director and gives the moods of the shorter game at
once: no stale emotion survives. Nothing runs per frame except the rig's existing
loop, with the same number of bone rotations per joint and no allocation.

## Verification

- `shared/play/battle-memory.test.ts` covers:
  - identity through castling, en passant and promotion;
  - attacks against chess.js over ten random games;
  - each bond term, renown term and loss kind;
  - vengeance and morale;
  - incremental reading equal to a full read, and Undo equal to the shorter game;
  - broken input, and the story.
- `shared/play/battle-reactions.test.ts` covers:
  - the director's plain behaviour (ported from the vitest suite);
  - every row of the reaction table, field of view and line of sight, budgets;
  - the King's tension;
  - cue bounds, and no jumps at 120 Hz across hand-over and release;
  - the scene adapter: the same capture on d4 as a companion's fall in one game and
    a stranger's in another;
  - the feared mover, the King's lost guard, the avenger's moment, both event
    streams, moods, and no stale emotion after Undo.
- `web/src/scene/livingPieceRig.test.ts` and `boardReactionIntegration.test.ts`
  (vitest) add:
  - the hand-over, grief and mood at bone level;
  - a companion's fall and an avenger's moment through the real SceneEngine
    adapters.

  They were run here under a minimal vitest stand-in, because vitest is not
  installed in this checkout.

Film evidence is listed in the report that accompanies the branch.
