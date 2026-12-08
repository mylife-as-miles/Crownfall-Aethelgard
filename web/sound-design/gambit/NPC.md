# The minds behind the pieces' voices

The creator asked for haunting voices for every piece, then: "I want it to be as advanced as Red Dead Redemption NPCs."
So every figure on the board is a character: it has a persona and a mood, remembers what it lived through, talks with
its comrades and its enemies, notices the unseen hand and remembers across games how that hand treats its kind, turns to
whoever it speaks to, and the dead keep speaking.

The lines are the sound thread's (`plan.json`, `"role": "npc"`, published as `shared/play/gambit-npc-lines.ts`). This
document is the rules that choose them. A line is said only once it is recorded (`GAMBIT_CLIPS` has it): a line written
but not yet recorded is passed over, and an exchange with any such line is not offered, so the game never breaks.

| Module | What it holds |
| --- | --- |
| `shared/play/gambit-npc.ts` | The line library (by voice, event, context, mood, subject), the shuffle bags and rests |
| `shared/play/gambit-npc-persona.ts` | Each figure's traits |
| `shared/play/gambit-npc-mood.ts` | Each figure's mood, and its carriage |
| `shared/play/gambit-npc-reputation.ts` | The hand's reputation |
| `shared/play/gambit-npc-talk.ts` | Conversations: casting, cutting, resuming |
| `shared/play/gambit-npc-director.ts` | Tiers, budgets, what a quiet stretch holds, the drifting dead, the mate chorus |
| `shared/play/gambit-npc-presence.ts` | The looks: the hand, talk, graves, a haunted killer |
| `web/src/scene/boardNpc.ts` | The board's side: timing, the hand, the mixer, the looks |

All of it is pure but `boardNpc.ts`. Tests: `shared/play/gambit-npc.test.ts`.

## Persona

Four traits, 0.05 to 0.95, from the rank, a lean by kingdom, and up to 0.25 either way from the match seed (the two
kingdoms, the starting position, the controller's match seed when there is one, and the figure's identity: its side and
the square it started on, as the battle memory names it). The same match gives the same people; a crowned Pawn is the
same person.

| Rank | Courage | Faith | Bitterness | Loyalty |
| --- | --- | --- | --- | --- |
| Footsoldier | 0.35 | 0.45 | 0.45 | 0.6 |
| Knight | 0.7 | 0.4 | 0.4 | 0.55 |
| Bishop | 0.45 | 0.75 | 0.3 | 0.5 |
| Rook | 0.6 | 0.45 | 0.5 | 0.75 |
| Queen | 0.7 | 0.55 | 0.35 | 0.65 |
| King | 0.5 | 0.6 | 0.4 | 0.5 |

Leans: Aethelgard faith +0.1, loyalty +0.05; Solforiz faith +0.15, courage +0.05; Korvenia loyalty +0.1, bitterness
+0.05; Kwind-09 bitterness +0.15, faith -0.15.

Courage holds fear down; faith feeds resolve and makes the dead trouble a figure less (a faithless killer is likelier to
be haunted); bitterness turns grief to anger and makes an enemy talk; loyalty deepens grief and makes a figure open a
conversation with its comrade.

## Mood

Read from the battle memory (`shared/play/battle-memory.ts`) after the plies played, never stored: the same moves give
the same moods, so an Undo or a replay feels what the game felt.

| Term | From | Half-life |
| --- | --- | --- |
| grief | each comrade fallen, by its bond to it (bond / 3) x (0.6 + 0.6 loyalty); 0.3 more for the Queen's fall, to all | 10 plies |
| anger | the same falls, by bond x (0.4 + 0.8 bitterness), a Knight or Rook 1.25 times; less 0.35 for its own vengeance | 6 plies |
| fear | each death of its army seen (0.25 a great one, 0.08 another) x (1 - courage); 0.45 x (1 - 0.6 courage) while it stands in reach; (0.5 - morale) x 1.3 x (1 - 0.6 courage); a feared hand: -honour x 0.6 x (1 - 0.5 courage); all x (1 - 0.25 faith) | 4 plies (reach and morale: now) |
| resolve | its kills, 0.22 x (0.5 + courage); its vengeance 0.35; renown x 0.06 (up to 0.3); (morale - 0.6) x 1.6 x (0.5 + 0.5 faith); a trusted hand: honour x 0.2 | 8 plies |

The dominant mood is the strongest term from 0.35 (afraid, grieving, angry, resolute), or `broken` when grief is 0.5
and fear 0.4 or more (or the army is breaking and they add to 1). A piece lifted by the hand is judged as it stood before
the move. In the lines:

- lifted: afraid or broken says its `moved_afraid` line, resolute or angry its `moved_resolute` line, 65 % of the time
  when the plain step would have been remarked (grief keeps the plain line);
- talk: an exchange written in a mood is offered only to an opener in that mood (the table has none yet).

In the body (`moodCarriage`, over the army's morale where `battleEmotion.ts` does not already pose the figure): grief and a
broken spirit bow the head and slow the breath (slump 0.6 grief, +0.35 broken); fear and anger raise the guard (tension
0.55 fear + 0.35 anger); resolve over fear lifts the chin (pride). The stronger of the army's and the figure's own is
shown, a Queen's and a King's at 0.7. Given once each move settles; nothing while motion is reduced.

## Memory

Callbacks come from what the memory holds: who fell where and by whose hand. A shade speaks to its own killer, from the
square it fell on; the killer answers, or hears the dead unprompted; a shade whispers from its grave when the living
stand beside it; gossip names the rank of the fallen (each slot talks of one thing: p1 a footsoldier, p2 a veteran, the
knight a rook, the bishop a knight, the rook a bishop, the queen a check, the king a queen) a move or two after the death;
a figure that just fought beside the fallen is grieving or angry when the hand next lifts it.

## The Hand

The unseen hand's reputation is kept across games in local storage (`crownfall.npc.hand.v1`), behind try/catch: without
storage the hand is a stranger each page (honour 0) and the game is the same. It only observes: it never changes a move,
a clock or a result.

One game, for the hand's side:

    kept      = what still stands of the side's worth (Pawn 1, Knight and Bishop 3, Rook 5, Queen 9) over what it started with
    careless  = the worth of each piece lost and not bought back (no capture of at least its worth, less half a point, by
                the hand within two plies before and three after, and no win within six plies), x 1.3 for a companion,
                a veteran or the Queen; a loss in the last three plies of a game still going is not judged yet
    traded    = the worth of each piece lost and bought back
    protected = plies its figures stood guard over one another under attack (the memory's cover), up to 20
    avenged   = captures that took the killer of one of its own

    honour(game) = clamp(0.6 (kept - 0.5) + 0.1 avenged + 0.02 protected - 0.06 careless - 0.01 traded, -1, 1)
    honour'      = clamp(0.7 honour + 0.3 honour(game), -1, 1)                      once per game (keyed by its moves)
    live         = (1 - w) stored + w honour(game so far),  w = min(0.35, plies / 120)

The hand is the player's side against the computer and in the campaign, both sides at one board (their honours
averaged); an exhibition, the menu's board and a replay have no hand and store nothing.

- Trust from honour 0.3, dread at -0.2 or under. As the hand takes up one of its own pieces, it may say so: trust
  0.12 + 0.3 (honour - 0.3) / 0.7 of the time, dread 0.12 + 0.35 (-0.2 - honour) / 0.8.
- `putback`: set back down where it stood (a second press on it, Escape or the other mouse button), half the time.
- `trance`: carried 2.2 s without being set down, the inner voice, 45 % of the time, close and dry.
- Fear wins more often in a dreaded hand's pieces (the mood's fear term above).
- Presence: after the pointer rests 0.35 s on a square (a sweep across the board stirs nothing), the figure there lifts
  its chin to the hand without turning, and up to four neighbours within a king's step turn their heads to it and look
  up (`handCue`: chin up to 0.2 rad, less by rank and distance). A dreaded hand is flinched from: a recoil, the guard up,
  the weight drawn back. A piece taken up keeps looking up while held. In a headset the target is the pinch point (the
  midpoint of thumb and index tips, polled each frame without allocation; a new string is made only when the square
  changes), and the chin lifts by the angle up to it.

## The director

Priorities (a higher tier cuts a lower one that is sounding; a lower one waits for the floor):

| Tier | What |
| --- | --- |
| 0 | a plea, a death cry, a king's line, a whisper of the fallen: always win (the mixer's floor) |
| 1 | the barks; a lifted piece's mood; trust, dread, put-back; the inner voice |
| 2 | comrade and enemy talk, a resume, a shade's words to its killer and the answer, gossip, a killer hearing the dead |
| 3 | a shade at its grave, a shade drifting through the hall, the beaten side's dead after mate |

The floor is the barks' (`barkMaySound`): nothing over another voice, six seconds between unrelated lines (`BARK_GAP`, as
the README sets, after a bark or another npc line), 0.45 s between the lines of one exchange (`TALK_GAP`), and the next line
of an exchange at least 3 s after a bark. A bark cuts
any talk sounding; a plea, a cry, a king's line or a whisper cuts both. The mixer's npc tier is `audio.npcLine`;
tier-one lines go through `audio.bark` itself.

Budgets:

| Budget | Value |
| --- | --- |
| per minute | 3 moments of talk and the dead together (an exchange is one moment; a resume continues one and is not counted), 2 of the dead, 2 of talk, 1 of the hand's own lines |
| per game | 6 comrade exchanges, 3 enemy exchanges, 2 resumes, 3 hauntings, 4 graves, 6 drifts, 3 killers hearing the dead, 3 gossip, 4 inner voices, 3 trust or dread, 3 put-backs, 10 moods, 1 chorus |
| per voice | a voice that spoke this ply or the last does not open or join talk, a shade or gossip (the barks keep their eight); a shade rests under its own key, not the living voice it shares |
| per line | never the last line heard; not again within 60 plies (the barks' rule); one shuffle bag per voice, event and context, kept across games |

What a quiet stretch holds: once a move settles and someone thinks (the player or the computer), after 5 to 9 s and then
every 12 to 20 s, at most four tries a stretch, the director tries in order, each with its chance from the match seed
and the move list:

| Moment | Window after the death | Chance |
| --- | --- | --- |
| a shade's words to its killer (still standing), and the killer's `haunted` answer | 2 to 18 plies | 0.4 + 0.2 (1 - faith) |
| gossip about a notable death, or a check | 1 to 3 plies | 0.6 |
| a shade at its grave, with the living within a king's step | 1 to 14 plies | 0.4 (0.6 if one stands on it) |
| a comrade exchange | | 0.5 + 0.2 (loyalty - 0.5) |
| an enemy exchange | | 0.35 + 0.15 (bitterness - 0.5) |
| a killer hearing the dead, unprompted | 1 to 12 plies | 0.15 + 0.2 (1 - faith) |

The whispers of the fallen keep their clock (every 14 to 40 s after a death); 60 % of them are one of the board's own dead
in its own voice, the latest dead half the time (`pickDrift`). After the beaten king's last words at checkmate, up to three
of his army's dead (the most renowned first) whisper together, 0.9 s apart (`mateChorus`, `audio.chorus`).

Never: on the menu's board; over a plea, a death cry, a king's line or a whisper; while a move is played (a duel's close
shot and a capture's cinematic happen then); under the opening, the promotion picker, the pause or the downfall. Replays
say what their record kept (each npc line is recorded with the move as said into its silence, and a replay says it after
the move settles, shades in the dead's hall); an exhibition talks as the barks do (its quiet stretches are the computer's
thinking). Everything is deterministic but the quiet clock.

The mix (`web/src/audio/audioManager.ts`): talk at 0.9 with a 0.14 send, as a bark; the inner voice at 0.75, send 0.04,
nearly centred; a shade at 0.42, low-passed at 1.8 kHz, sent at 1.1 into the dead's own hall (5.6 s, 80 ms pre-delay,
return 0.9), panned to where it fell, subtitled "Fallen Aethelgard Pawn" in the fallen's colour. The shade files carry
their own treatment (`make.py` SHADE_FX); rendered offline through this chain, Scribe still hears every word (1.00 on six
shades) and earshot still hears whispering (0.88 to 1.00).

## Conversations

Red Dead's ambient dialogue, between figures standing near each other in a quiet stretch:

- Comrades: an exchange of two or three lines of one kingdom (8 a kingdom). Each slot it names is cast to a standing
  figure of that voice, all within two squares of each other, the opener bonded to whoever it opens to (the battle
  memory's bond, from old comrades up); the strongest bonds are cast first, the phase's own exchange (`when`: early under
  ply 16, late from ply 60 or with 12 figures left, mid between) before an `any`, and the last four heard wait.
- Enemies: an opener and the reply of the same exchange (7, shared by every kingdom: brother p1 to p2, before p2 to p1,
  steel n to r, omen b to q, again r to n, crown q to k, ending k to b), between enemies a king's step apart.
- The speaker turns to whoever it addresses and the listener turns to it, a beat later, held for the line.
- A move cuts it (the line fades as the hand lifts the piece, `audio.silenceNpc`); so does any louder line. When the
  board next settles, it is picked back up once if the moment holds (within two plies, every one of them standing and
  still within reach): the cut line's speaker says its `resume` ("As I was saying, before that."), and the cut line is
  said again. Otherwise it lets go.

## Performance

Per frame, `BoardNpc.frame` does two comparisons (the hand's dwell, a carried piece's trance) and, in a headset, reads
two joints' world positions into reused vectors; nothing is allocated. Everything else is event-driven: a pointer
crossing into a new square, a move, a settle, a quiet try every 12 to 20 s. Moods are read once a position (a cached
`Chess` for the reach test); a quiet try builds its world from the 32 figures. The looks go through
`BoardReactionDirector.attend`, inside its budget (4, 8 or 12 looks by preset), never over a stronger reaction (the
hand at priority 0.5, talk 0.8, the dead 0.9, a move's start 1), and any reaction a move plans takes them over.

## What was verified, and what was not

Verified here:

- `shared/play/gambit-npc.test.ts`: the table, the library, subtitles and fetch order, bags and rests, personas, moods
  and their fading, the reputation formula and storage without storage, casting, cutting and resuming, budgets, the
  quiet planner (deterministic by the move list), the drifting dead and the mate chorus, the looks, and the looks going
  through BoardReactionDirector's budget.
- The listening reel's fourth act (`tools/reel-game.ts ... npc`), through these rules with every chance forced to pass.
- The real match on the desktop dev server (software GL), every npc chance forced to pass:
  - the hand over a black footsoldier: the director gave four looks on Low (the piece itself, chin up 0.2 rad, and three
    neighbours turning up to it, 0.08 to 0.13); a dreaded hand added the flinch (0.12 on the piece under it);
  - the budgets held: two gossip lines and two drifting dead filled a minute, and no grave or exchange was allowed in it;
  - a grave's shade with the white footsoldiers beside it looking down (mourn, chin down 0.14); a shade to its killer;
    comrade exchanges; the Rook and Knight's exchange cut at its third line by a move (h7-h6), and picked back up when
    the board settled ("Like I was saying.", then the cut line again);
  - `BoardNpc.frame` measured in the page: 0.034 microseconds a call.
  Frames and clips are in the hand-back's proof folder. Software GL renders a frame every second or more, and the rig
  clamps each frame's step, so a look plays in slow motion there; it is not what a headset or a desktop GPU shows.
- `npx tsc -b` in `main game/`: no errors.

Not verified here:

- On a Quest 3: nothing here runs on the headset. The pinch-point look and its cost were not measured on hardware.
- The vitest suites of `web/src/scene` (`boardReactionDirector`, `boardReactionIntegration`, `livingPieceRig`): vitest is
  not installed in this environment; the new director path has a node test instead.
- With a human ear: whether the dead sit far enough back, whether talk comes too often in a long think, whether the
  inner voice reads as inside the piece.
