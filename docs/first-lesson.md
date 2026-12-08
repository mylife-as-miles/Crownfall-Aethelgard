# The First Lesson

A guided, hands-on, voiced tutorial played on the real match: the player makes real moves on the real board, the rival
answers from a script, and the first capture plays a real cinematic duel. George, the narrator of the opening film,
speaks every step; subtitles follow the menu language (English, Spanish, French, Simplified Chinese, Japanese, Nigerian
Pidgin). The same steps teach hands, controllers and the mouse: the spoken line is the same for all, and the line under
the caption says how to do it with the input in use, chosen at runtime.

## The steps

| # | Step | What the player does (the gate) | Shown first |
|---|------|---------------------------------|-------------|
| 1 | Welcome | Looks at the board (headset: gaze rests on it; desktop: the pointer or a cursor key on it) | a ghost hand presents the board |
| 2 | Your first move | Plays e2-e4 (only that move is offered; the pawn and e4 glow) | pinch, carry, release over e2-e4 |
| 3 | The answer | The rival answers d7-d5 (scripted); the player picks up the e4 pawn | pinch and hold |
| 4 | The duel | Takes d5: the Combat Director's pawn duel plays out | pinch, carry onto d5 |
| 5 | Hold the world | Moves the world (headset: 10 cm; desktop: drags the view) | grab and drag |
| 6 | Larger, smaller | Resizes it (headset: two hands, x1.25 or x0.8; desktop: the wheel or + and -) | two-hand spread |
| 7 | Turn the world | Turns it (headset: two-hand twist or the right stick, about 23 degrees; desktop: Shift and arrows, or a sideways drag) | two-hand twist |
| 8 | Your menu | Opens the palm menu: only when vr-hands' hand menu exists (`__crownfallXRHandMenu`), in a headset | palm turn |
| 9 | Check and checkmate | Mates in one (back rank, Rd1-d8#) | pinch, carry d1-d8 |
| 10 | A real battle | Presses Begin the battle: the lesson ends and a normal Classic game against the easy computer begins on the same battlefield, in the same VR session | |

A player who struggled with a move step (two refused presses or more in the first move or the mate) plays it once more,
for practice ("Once more, for practice; your hand will remember."), from its own position, then goes on.

Skip step, Skip lesson and Hear it again are always on the caption card. A refused press in a move step is answered with
"Not that one. Follow the light." (the first time, then every third). Undo is closed in a lesson; resigning, restarting or
Play again ends it and starts the real battle.

## Where it is

- **Quest:** Play, the First Lesson button under the cards. On a first visit the button is the offer itself ("Take the
  First Lesson") with a line beside it and Not now; taking it, finishing it, skipping it or Not now is remembered on the
  device (`crownfall.firstLesson`). It opens the packaged desktop match inside the Quest page through the usual launch link
  with `lesson=first`, and the match takes the VR session when its battlefield is staged, as every Quest match does.
- **Desktop:** the same row under the Play cards, with the same offer.
- **By link** (development, checks): `?questMatch=1&mode=classic&setting=scene-01&difficulty=easy&side=w&clock=none&lesson=first`.

## How it is built

- `shared/play/tutorial/`: the script (`script.ts`: steps, positions, scripted replies, gates, demonstrations, glowing
  squares), every word in six languages (`lines.ts`), the step machine and gate thresholds (`machine.ts`), and the small
  rules (`support.ts`: narration fallback to English, the device memory, the link flag, the hand-menu lookup). Tested:
  `tutorial.test.ts`, `lesson-controller.test.ts` (the real GameController under a lesson).
- Hooks, each marked `// [vr-tutorial]`: `GameController` (`StartOptions.lesson`: only the scripted move is offered and
  played, the rival answers from the script and never searches, no Undo), `SceneEngine` (`onMoveRefused`,
  `selectedSquare`, `setLessonMarks`: the glowing squares in the board's own marker language, `select` and `hint`),
  `MatchExperience` (no opening, begin asks the lesson how to start, no replay kept for the lesson's mate, the caption
  card, "Now, a real battle" as an in-place rematch), `PlayRoute`/`App` (desktop entry), `original-play-link`/`match`
  (the flag), the Quest generator and `crownfall-system.ts` (Quest entry), and the menus' translation table (the entry's
  words, so the Quest font atlas has them).
- `main game/src/play/tutorial/`: `LessonRuntime` (drives the match for each step and reads the player's action; the
  view gates read the camera and the VR rig from `getBattlefieldContext()`, no new engine hook), `LessonOverlay` (the
  caption card, inside `.match-xr-overlay`, so in a headset the match's own XR HUD panel draws it and passes presses to
  its buttons), `ghost-cursor.ts` (desktop demonstrations), `LessonEntry` (desktop entry).
- `web/src/scene/xr/tutorial/`: the ghost hands, built in code from the 25 WebXR joints with keyframed poses (open,
  reach, pinch, grab, relaxed) and demonstration tracks; translucent ivory with a gold fresnel rim; two instanced draws per
  hand (about 4,500 triangles), nothing allocated per frame; they ride the VR rig, so they are hand-sized at any world scale.
  Self-contained so the lead may unify them with vr-hands' renderer.
- `web/src/assets/audio/tutorial/`: 72 narration files (12 lines in each of six languages, about 3.8 MB), how they were made
  and checked in `PROVENANCE.md`, every take in `takes.json`, the tool in `tools/`.

## Verified, and not

Nothing here was tried on a physical Quest. What ran, on 20 November 2026 (software GL, SwiftShader, 1280 x 720,
Render Quality Low, render scale 50 to 60 %):

- **Unit tests** (`tsx --test`): the step machine, every gate, the view thresholds, the practice rule, the six-language
  lint (every line, caption, how-to line and the Quest entry's words in en, es, fr, zh-CN, ja, pcm; at most about 1,200
  spoken characters a language), the narration fallback, the device memory, the launch flag; the real `GameController`
  under a lesson (only the scripted move offered and played, the rival's scripted answer, no search, no Undo, the mate
  ends as checkmate); the ghost hand's joints, poses and demonstration tracks; the generated Quest Play row.
- **Typechecks:** `main game` `tsc -b` and `main-game-vr` `tsc --noEmit` pass. The `web` package's own typecheck could
  not run in this checkout (its dependencies are not installed); the `web` files the lesson touches are compiled by
  `main game`'s project.
- **Desktop dev server, the whole lesson** with real input paths (the board's press path for moves, a mouse drag, the
  wheel, a sideways drag; the Shift and arrow keys did not turn the view in that run, so the drag was used): every step,
  the voiced hint and the practice repeat after two refused presses, the rival's scripted answer, the pawn duel played
  out, the mate, Begin the battle, the real battle on the same battlefield, and `crownfall.firstLesson` written as
  `completed`.
- **IWER emulator (Quest 3, tracked hands, mono)**: the match's own Enter VR with the lesson on: the caption card on the
  match's XR HUD panel with the hands wording, the ghost hand presenting the board (welcome) and over the first move, the
  glowing e4. The run then timed out waiting for the next step in the emulator; the pick-up, duel and world steps were not
  captured in the headset.
- **The ghost hands on their own**: a 21-second clip of every demonstration from a development preview page.

Still needs a headset: the
caption card's legibility on the HUD panel at Quest resolution, the ghost hands' look and frame cost on Quest 3, hand
pinches on the real board during the move steps, the palm step (waits for vr-hands), and the narration's level against
the battle's music in the headset. The Simplified Chinese, Japanese and Nigerian Pidgin lines need a native review.

# The Knight's Harrow

A second lesson on the same machinery (script, step machine, runtime, card, ghost hands and cursor), taught from the most
brutal Gambit on record. It is the game of the creator's reference film, move for move, read off the film's own board
(`films/brutal-gambit/REFERENCE.md`): Solforiz's Knight from b1 takes all fifteen of Korvenia's pieces by move 35,
forking King and Rook (14. Ng6+) and King and Queen (26. Nb7+) on the way; the eight Pawns are crowned Knights;
Solforiz gives its Queen, both Bishops and both Rooks to the lone King; and 108. Ndc6 leaves the King with ten Knights
round him in **stalemate**, not even allowed to lose. Its name and story are a working proposal awaiting the creator.

| # | Step | What the player does (the gate) | Played from (the film's game) |
|---|------|---------------------------------|-------------|
| 1 | One Knight, one army | Looks at the board | the start |
| 2 | The Knight's leap | Plays Nb1-c3; Korvenia answers e7-e5 | move 1 |
| 3 | First blood | Takes the Pawn on b7 (a real duel); Korvenia answers c6-c5 | move 4 |
| 4 | The fork | Nd6-b7+, checking the King and attacking the Queen; the King steps to c6 | move 26 |
| 5 | The Queen falls | Nb7xd8+ | move 27 |
| 6 | Crown a Knight | Plays c7-c8 and chooses the Knight; any other piece is refused with the hint | move 54 |
| 7 | Give it all away | Qe2-e4+, the Queen given to the King, who takes her | move 75 |
| 8 | Stalemate | Nd8-c6: the King is not in check and has nowhere to go | move 108 |
| 9 | The whole Gambit | Presses Watch the whole Gambit: the lesson ends and Showcase plays all 108 moves | |

The whole game is replayed from a match record carrying its seed and its two kingdoms (`knightGambitPgn`), so the replay
is exact: every capture plays its duel, with Solforiz's and Korvenia's spells and words, and the elements where the
match has them.

- **Where:** Play, the Knight's Harrow button beside the First Lesson's (desktop and Quest). It is never offered by
  itself, and keeps its own record (`crownfall.knightLesson`). The Quest opens the packaged desktop match with
  `lesson=knights`, as it does the First Lesson, and its button stands where the First Lesson's offer stands once that
  has been answered.
- **The match:** Classic on Eclipse, no clock, Solforiz (the player) against Korvenia: a lesson may field the kingdoms
  its story needs (`matchArmies`). Skip lesson or Skip step behave as in the First Lesson; skipping the lesson begins
  a normal Classic battle.
- **The crowning:** a lesson's move check now knows the crowned piece (`LessonMoves.allows(from, to, promotion)`), so the
  step takes only the Knight.
- **The words:** `KNIGHT_LINES` and the titles and how-to lines in `shared/play/tutorial/lines.ts`, six languages, within
  the narrator's budget of about 1,200 spoken characters a language. George reads them
  (`web/src/assets/audio/knights/`, `make-voice.py --set knights`): every line in all six languages passed its check on
  21 November 2026 (see `web/src/assets/audio/tutorial/PROVENANCE.md` for the characters spent). A line without a take falls back to English, then to the caption alone.
- **In the Chronicles Library:** the article `shared-knights-harrow` tells the same game as a contest at Vane (the
  Lantern Fee claim of Year 28, a working proposal), and its **Watch the Gambit** control plays this replay
  (`docs/chronicles/ENCYCLOPEDIA.md`). A test checks the article's account against the game.

Verified: the lesson's script, gates, crowning, plan, words, memory, armies and exact replay by unit tests; both apps'
typechecks and the desktop build. Not verified: the lesson played in the browser or a headset. The match cannot start in
the cloud session that made it, because the private Eclipse arena (the `gameport` release) is not installed there.
