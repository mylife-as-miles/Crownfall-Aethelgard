# The match score

## The idea

A match is scored like a film now. As the game opens, a woman sings the leitmotif in French over felt piano and harp,
a slow waltz in D minor: "Tombe, couronne" (Fall, crown). The waltz is the score's world. While the board is quiet it
turns into a calm valse lente; when threats gather it tightens; when pieces die it breaks into battle; in check a
clock ticks over a low ostinato; in the endgame the waltz comes back enormous, choir and soprano together, singing the
Theme's refrain. Then the closing cue lands on the mated King's last word.

The creator asked for epic background music that fits the situation, made with ElevenLabs Music, and named a game
soundtrack they love as the feel. That is taken as a feel, never a source: French art song (mélodie) and Belle Époque
melancholy, a solo female voice in original French, intimate piano, strings, harp and choir, rising to full orchestra,
choir, brass and driving percussion. Every style is described in our own words; no prompt, file or comment names that
work, its songs or its makers, and nothing is taken from them.

Every cue shares one pulse (72 BPM), one bar (2.5 s, the Rising loop's 4/4 bar apart) and one home key (D minor), so a
change of cue lands on a bar line, in step and in tune, and sounds composed rather than cut.

## What plays when

| Moment | The score |
| --- | --- |
| A match opens | The Theme is fetched and decoded while the board loads. Where the match's opening plays (MatchOpening: the arena, the armies, the two against each other, the camera round to the board), the score waits through it, the opening's own sounds carrying it, and the Theme comes in 1.2 s into its last beat, as the camera swings round to the board (or as the opening ends, if it is skipped). With no opening (and in a replay) it comes in 1.2 s after the opening bell, under its decay. The controller holding the game for its opening is not a pause. |
| The pause menu | The match is held (SceneEngine.setHeld): the score draws back to 0.35 and waits, as for a paused exhibition, and comes back as the menu closes. |
| The opening | The Theme plays out (2 min 28 s) unless the board heats up: after its first 30 s a fight on screen takes it into Rising or Battle, and check takes it into Peril at once. At its end it hands over to the board's cue under its last held note. |
| A quiet board | Rest (calm waltz: felt piano and harp over held strings, cello). |
| Threats, a capture a few moves back | Rising (pizzicato and harp ostinato, low piano pulse, string tremolo). |
| A fight on screen, captures piling up | Battle (choir, brass, taiko and timpani, sixteenth-note strings). A Queen's summon counts most. |
| Check, or a king hemmed in | Peril (a ticking clock over a low string ostinato), on the next bar. Peril reads check from the published game state, the same state the moments' dread grade answers (`docs/play/MOMENTS.md`), so the two begin and lift together; the dread's level is not needed. |
| The endgame, or an army breaking | Last Stand (the waltz at full orchestra, choir and soprano singing the Theme's refrain); in the middle game too once an army has been breaking since the move before (its morale, as the battle memory reads it, under 0.3). An army losing heart adds to the tension on the way. |
| Checkmate | The loops step aside across the funeral bell; the beaten King says his last words. Where a downfall is staged (a checkmate, a resignation or a time loss: scene/downfall), Victory or Defeat begins as its results are shown; otherwise Victory, Defeat or Draw lands on his last word, at full: it plays on the music bus, as the old closing cues did, where the beds' duck for his line (held to the end of his clip, then released over half a second) cannot swallow its first beat. Other ends without a downfall (a draw; anything under Reduced Motion) land the closing cue at once. Then the calm waltz returns, quietly, under the result. |
| A voice speaks (pleas, death cries, the king's lines, the pieces' barks, whispers) | The score steps aside as the beds do: it plays on the beds' bus, which every voice line ducks as far as the voices chose for that line (a bark to 0.75, a plea to 0.5, a death cry to 0.55, the king's check line to 0.6, his last words to 0.4), on the audio clock, for the whole line. The score adds no level duck of its own; listening to the voices' bus, it dips the presence band (-6 dB at 2.4 kHz, where words are understood) while anyone speaks, whispers included. The closing cue, on the music bus, ducks itself (to 0.75, with the same dip) for a voice that begins after it lands. |
| A blow lands | The score dips 6 dB from 30 ms before the blow, holds 0.45 s, and eases back, so the blow, its wound and the cry are never masked. The dip is keyed to the wound's own sound as the mixer schedules it (every killing blow has one: a strike, a spell, a shot, a summon's tearing), so it lands to the sample on the audio clock; the moments' `blow` event comes a frame after the blow is drawn, and its hit-stop (70 to 120 ms) sits inside the 0.45 s hold. |
| An exhibition is paused | The score draws back to 0.35 and waits; it comes back on resume. |
| A replay (Showcase's Match Replays) | Followed as a live match is, through the same controller and scene: its bell brings the Theme in; a seek takes the game up at that ply (the mixer's `beginGambit` puts the game's memory back), and the board's own cue comes in on the next bar, a seek into a fight landing on Battle at once (the captures of its last plies are heard as just made); its ending lands the closing cue on the beaten King's last word. Paused (held by the transport), the board's sound is gated and the score draws back to 0.35 as for a paused exhibition, the closing cue with it, and comes back on play. A replay opens silent until it is first played; leaving it stops the score. |
| Undo, rematch, resign, leaving | Undo back to the first position leaves the Theme playing (only a new game starts it again); Undo after the end brings the board's cue back; a rematch plays the Theme again; leaving the match stops the score outright (nothing is left playing) and lets its decoded audio go 15 s later. Sound off and on again within a match: the score comes back at the game's next published state, on the board's cue. |

The old dirge (`bed_dirge`) is retired from matches: the `battle` scene's score bed is 0. It is kept where it still has a
job: as the bed of the web app's other scenes (its menu, hub, briefing, formation and the campaign's consequences),
which have no score of their own. (The mixer starts in its `menu` scene, so the very first match after the page loads
still has the hall and the dirge under its loading screen, as it always had, until the board is ready.) The old closing
cues (`sting_*`) stay too: they are the fallback if the score's own cue cannot play, and the web app's campaign plays
`sting_win` for a mission won.

## The cues

| Cue | File | Length | Loop | Grid | Key (chroma r) | LUFS / dBTP / LRA | Size |
| --- | --- | --- | --- | --- | --- | --- | --- |
| theme | `score_theme.mp3` | 148.47 s | no | 3/4 at 72 (2.5 s bar) | D minor (0.79) | -21.4 / -9.2 / 16.0 | 2.97 MB |
| rest | `score_rest.mp3` | 40.00 s | yes | 3/4 at 72 (2.49987 s bar) | D minor by its third (F twice F#; the profile reads D major 0.78) | -24.4 / -9.1 / 4.5 | 0.82 MB |
| rising | `score_rising.mp3` | 40.00 s | yes | 4/4 at 72 (3.33348 s bar) | D minor (0.74) | -22.4 / -5.8 / 2.1 | 0.82 MB |
| battle | `score_battle.mp3` | 50.00 s | yes | 3/4 at 72 (2.5 s bar) | D minor (0.86) | -20.4 / -10.4 / 2.3 | 1.02 MB |
| peril | `score_peril.mp3` | 15.00 s | yes | 3/4 at 72 (2.5 s bar) | D minor (0.45) | -21.4 / -8.0 / 0.5 | 0.32 MB |
| laststand | `score_laststand.mp3` | 52.50 s | yes | 3/4 at 72 (2.5 s bar) | D minor (0.87) | -20.4 / -9.8 / 2.0 | 1.07 MB |
| victory | `score_victory.mp3` | 17.44 s | no | 3/4 at 72 (2.5 s bar) | D minor (0.89) | -19.4 / -9.8 / 8.0 | 0.35 MB |
| defeat | `score_defeat.mp3` | 17.00 s | no | out of time (4/4 at 96 reads 0.65, 3/4 at 72 0.59) | D major (0.74) | -19.4 / -9.1 / 15.2 | 0.34 MB |
| draw | `score_draw.mp3` | 12.68 s | no | 3/4 at 72 (2.5 s bar) | D major (0.8) | -21.4 / -6.5 / 6.0 | 0.25 MB |

Total 7.97 MB of MP3 (160 kbps, 48 kHz), fetched lazily beside the bundle (never inside it). A loop's file carries half
a second of its own audio before and after the loop (its end, then its start) and is looped between those inner
points: an MP3's first and last frames are not rebuilt as a continuous signal, so a loop wrapping from the file's last
sample to its first could tick. A loop's bar is its own length over its bar count (Rest's 16 bars run 39.998 s), so the
player's bar lines stay on the music's downbeats all the way round.

The mood readings (earshot, forced choice among its own mood terms and three voice terms; z is how far a term stands
out for this sound among all of earshot's vocabulary, 3 or more being a strong reading):

| Cue | Forced choice: mood (p) | Voice (p) | Other readings (z) |
| --- | --- | --- | --- |
| theme | sad and melancholic music (0.63, z 3.14) | music with a female singer (0.94) | triumphant and heroic music 3.09, epic trailer music 2.61, a choir 2.58 |
| rest | sad and melancholic music (0.74, z 3.45) | instrumental music without vocals (0.77) | mysterious music 2.7, dark and tense music 2.68, uplifting and hopeful music 2.59 |
| rising | epic trailer music (0.45, z 3.05) | instrumental music without vocals (0.98) | dark and tense music 3.14, triumphant and heroic music 3.05, energetic and driving music 2.67 |
| battle | triumphant and heroic music (0.81, z 3.82) | a choir (0.52) | epic trailer music 2.97, energetic and driving music 2.85, dark and tense music 2.27 |
| peril | epic trailer music (0.53, z 3.19) | instrumental music without vocals (0.79) | triumphant and heroic music 3.46, dark and tense music 2.91, energetic and driving music 2.75 |
| laststand | triumphant and heroic music (0.76, z 3.88) | music with a female singer (0.65) | epic trailer music 3.02, energetic and driving music 2.8, a choir 2.27 |
| victory | triumphant and heroic music (0.5, z 3.73) | music with a female singer (0.96) | epic trailer music 3.19, energetic and driving music 2.56, a choir 2.01 |
| defeat | sad and melancholic music (0.54, z 2.47) | music with a female singer (0.99) | dark and tense music 2.26, calm and relaxing music 2.1, mysterious music 2.05 |
| draw | sad and melancholic music (0.73, z 3.07) | instrumental music without vocals (1.0) | mysterious music 2.58, dark and tense music 2.56, uplifting and hopeful music 1.94 |

Peril's and Rising's forced choice prefers "epic trailer music", but "dark and tense music" reads strong on its own
(z 2.91 and 3.14; for Rising it is the strongest term of all): every loud orchestral ostinato we made was called epic
first. Battle reads "triumphant and heroic" (with "epic trailer" z 2.97 and a choir): it inherits that from the Theme's
bridge, on which it is conditioned. These are the loops as cut now (below): Rising read "dark and tense" first over
its whole 60 s body, and reads it first in the first two of its 10 s windows.

## Lyrics

"Tombe, couronne" (Fall, crown), original French, written for the game. The Theme sings it all; the Last Stand sings
its refrain.

**The Theme: verse 1**

| French | English |
| --- | --- |
| Sur l'échiquier de pierre et de cendre, | On the board of stone and ash, |
| nous dormons debout, les yeux ouverts. | we sleep standing, our eyes open. |
| Une main que nul ne voit nous mène, | A hand that no one sees leads us, |
| et chaque pas nous coûte un hiver. | and every step costs us a winter. |

**Verse 2**

| French | English |
| --- | --- |
| J'avais un nom, une maison, une rue, | I had a name, a house, a street, |
| une chanson au bord des lèvres. | a song on the edge of my lips. |
| Le sortilège a tout repris, | The spell has taken it all back; |
| il ne me reste que la fièvre. | all I have left is the fever. |

**Chorus**

| French | English |
| --- | --- |
| Tombe, couronne, tombe, | Fall, crown, fall, |
| dans le silence des morts. | into the silence of the dead. |
| Qui nous rêve, qui nous joue, | Who dreams us, who plays us, |
| qui nous pleure encore ? | who still weeps for us? |
| Tombe, couronne, tombe, | Fall, crown, fall, |
| nous étions vivants alors. | we were alive back then. |

**Bridge**

| French | English |
| --- | --- |
| Réveillez-vous, vous qui marchez ! | Wake up, you who march! |
| La main se lève, la lame descend. | The hand rises, the blade comes down. |
| (Ah, ah, ah...) | (Ah, ah, ah...) |

**Final chorus**

| French | English |
| --- | --- |
| Tombe, couronne, tombe, | Fall, crown, fall, |
| dans le silence des morts. | into the silence of the dead. |
| Tombe, couronne, tombe, | Fall, crown, fall, |
| nous étions vivants alors. | we were alive back then. |

**Outro**

| French | English |
| --- | --- |
| Et quand la dernière pièce tombera, | And when the last piece falls, |
| la main s'ouvrira sur le néant. | the hand will open onto nothing. |
| Dormez, mes frères, dormez, mes sœurs, | Sleep, my brothers, sleep, my sisters, |
| le jeu recommence... recommence. | the game begins again... again. |

**The Last Stand** (the refrain, round the loop)

| French | English |
| --- | --- |
| Tombe, couronne, tombe, | Fall, crown, fall, |
| dans le silence des morts. | into the silence of the dead. |
| (Ah... ah...) | (Ah... ah...) |
| Tombe, couronne, tombe, | Fall, crown, fall, |
| nous étions vivants alors. | we were alive back then. |

Nothing in them names a real faith: the hand that moves the pieces, the trance, the fallen and the crown are the game's own.

## How it was made

`tools/score.py` (run with the earshot venv's Python) makes everything from `plan.json`, with ElevenLabs `music_v2_5`
through the session's network proxy, which supplies the key: the tool never reads or writes one.

- **Composition plans.** Each cue is a list of chunks, each with its section text (and lyrics), its duration (whole
  bars), and its styles. Styles name the tempo, meter and key ("valse lente in 3/4", "72 BPM", "D minor").
- **The leitmotif.** The Theme was generated with `store_for_inpainting`, and Rest, Battle, Last Stand and the three
  closing cues condition their first chunk on a slice of it (`conditioning_ref` on its song id, at the strength in the
  plans below). Conditioning carries the Theme's tempo, meter and sound: cues asked for 4/4 at 96 BPM came back as 3/4
  at 72, the Theme's own grid. The Last Stand, conditioned "high" on the final chorus with its refrain for lyrics,
  sings the leitmotif's own words. Rising and Peril are not conditioned: conditioned (two takes each) they took the
  Theme's moods instead of tension, sad at its intro and heroic at its bridge.
- **Loops cut from their bodies, on bar lines.** A loop is one generation (its body: 60 s; Peril 20 s, Rest and the
  Last Stand 70 s) cut to a whole number of bars before the body's ending: from a downbeat to the downbeat where the
  music's own next bar sounds like the loop's first (chroma of the first beat and of the whole bar, 0.92 to 0.99), with
  the phrase lengths kept (Rest 16 bars, Rising 12, Battle 20, Peril 6, the Last Stand 21: its refrain twice and the
  interlude after it, so the wrap falls between rounds and no word is cut; a 24-bar cut would have joined "alors" to
  "couronne"). The end is placed on the body's own beat by onset correlation with the start, or by the bar count where
  the onsets do not recur clearly. The body runs on past the end for 0.35 s, crossfaded into the loop's start in the
  file's first samples (equal power, corrected for how much the two have in common), so the loop is sample-continuous.
  Each cut and its reason is in `plan.json` (`cut`).
- **The holes the first loops had.** The first build made each loop of its body and a glue: a second generation of
  [the body's last 5 s][a new 5 s chunk][the body's first 5 s], so the model would write the way from the end back to the
  start. But the bodies end as songs end, fading out, and the glues carried the fade on: four loops fell to near-silence
  every time round (Rest to digital silence for 5 s, Battle for 8 s, the Last Stand for 5 s, Rising for 3 s; Peril
  dipped to -63 dB for a second). The coordinator found them by measuring the files' level second by second; the seam
  checks here had looked only at the wrap, and Rest's 18.8 dB step there was read as the music's own pickup. The glues
  are no longer used (their credits are in the table below), and the build now refuses a loop whose level (RMS over
  1 s windows laid end to end, tried at every 0.1 s offset, the loop measured twice round) stays under -40 dB for more
  than a second. Every loop now reads 0.0 s, and none has a single 0.1 s window under -40 dB.
- **The streamed endpoint.** The network proxy gives up on a response whose first byte takes over 30 s. A 150 s song
  takes longer than that, and the first Theme was lost that way after ElevenLabs had made and charged it. Every
  generation since goes through `/v1/music/detailed/stream` (server-sent events), whose first audio comes in seconds;
  its audio chunks are slices of one MP3 stream and are joined in order.
- **Drafts first.** Two short drafts settled the approach before the full cues: 30 s of the Theme's opening (Scribe
  heard French, close to the words; earshot "sad and melancholic" with a female singer; 71.8 BPM) and 20 s of a battle
  loop at 96 BPM (earshot "epic trailer music"; 95.7 BPM).
- **Retakes, and why.** Rising t1 and t2 (conditioned) came back with a vocalise and an uplifting climax; t3, unconditioned,
  reads "dark and tense". Peril t1 opened on a triumphant choir and fell into a quiet ticking section (a 5.6 dB step at
  its seam); t2 read "sad and melancholic"; t3 had ten seconds of near-silence in the middle (-42 dBFS); t4 and t5 are
  one steady section (LRA 1.5 and 2.0), and t5, asked to stay low and restrained, is kept. The Last Stand t1 sang its own
  lines into the Theme's (the conditioning carried the words) and ended in a nonsense phrase ("savez-moi"), so t2 sings
  the Theme's refrain, and Scribe hears exactly it. Defeat t1 read "epic trailer music"; t2 is a sung lament. Its
  generation opened with a lone tick and 0.7 s of silence before the first note, and the head trim (which cut at the
  first sample over -50 dBFS) kept them, so Defeat's first note came 0.7 s after the King's last word; the trim now
  cuts to the first sound that lasts (something over the floor in each of its first five 10 ms), which changes no
  other cue, and Defeat starts on its first note. Rest t1 (the first loop's) ends every 4-bar phrase on a decaying note
  and about two seconds under -40 dB, which the silence check counts as a hole (2.0 s); t2, asked for an accompaniment
  that never stops, opened sparse (5 s under -40 dB) and swelled to -19.6 LUFS short-term, as loud as Battle; t3, asked
  for felt piano and harp over strings that hold every chord, never drops under -40 dB and keeps a 4.5 LU range, and is
  kept.
- **Levels.** Loops are levelled as they are heard (twice round) with gain only: Rest -24 LUFS, Rising -22, Peril -21,
  Battle and the Last Stand -20; the Theme -21 (its range is 16 LU: an intimate verse, an epic bridge); Victory and
  Defeat -19 and Draw -21, as the old closing cues were. Every file is under -1.3 dBTP as encoded. The dirge was -21.4
  LUFS, so the score sits where the music sat, under the voices.

### Every plan

The full JSON is `plan.json`; here is each chunk as sent (the conditioning names a range of the Theme, resolved to its
song id).

#### theme
The leitmotif, sung: 'Tombe, couronne' (French, original). Plays as a match begins. Levelled to -21 LUFS. 

- `[Intro]` 10.0 s. Styles: French art song, Belle Époque melancholy, valse lente in 3/4, 72 BPM, D minor, solo felt piano, harp arpeggios, music box fragility, intimate and bittersweet, dark fantasy film score, great production quality. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, drums, male vocals.
- `[Verse 1]` 25.0 s. Styles: solo female soprano singing in French, intimate breathy close-mic'd voice, felt piano and harp accompaniment, soft cello line, valse lente in 3/4, 72 BPM, D minor. Not: drums, electronic, male vocals, choir, belting. Sung: "Sur l'échiquier de pierre et de cendre, / nous dormons debout, les yeux ouverts. / Une main que nul ne voit nous mène, / et chaque pas nous coûte un hiver."
- `[Verse 2]` 20.0 s. Styles: the same soprano, a little fuller, string quartet joins, cello countermelody, slow swell, bittersweet, valse lente in 3/4, 72 BPM, D minor. Not: drums, electronic, male vocals. Sung: "J'avais un nom, une maison, une rue, / une chanson au bord des lèvres. / Le sortilège a tout repris, / il ne me reste que la fièvre."
- `[Chorus]` 25.0 s. Styles: soaring female soprano in French, wordless mixed choir joins, full strings, harp glissandi, emotional and bittersweet, still in 3/4 waltz time. Not: drums, electronic, male lead vocals. Sung: "Tombe, couronne, tombe, / dans le silence des morts. / Qui nous rêve, qui nous joue, / qui nous pleure encore ? / Tombe, couronne, tombe, / nous étions vivants alors."
- `[Bridge]` 25.0 s. Styles: epic dark battle waltz, full symphony orchestra, mixed choir, brass, timpani and taiko, driving orchestral percussion, the soprano soars over the choir, 3/4, 72 BPM, D minor. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, male lead vocals. Sung: "Réveillez-vous, vous qui marchez ! / La main se lève, la lame descend. / (Ah, ah, ah...)"
- `[Final Chorus]` 20.0 s. Styles: epic and bittersweet, soprano and full choir, full orchestra, brass and timpani, 3/4 waltz time. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, male lead vocals. Sung: "Tombe, couronne, tombe, / dans le silence des morts. / Tombe, couronne, tombe, / nous étions vivants alors."
- `[Outro]` 25.0 s. Styles: the orchestra falls away, solo female soprano with felt piano and harp, intimate, fading, valse lente, a last held note fading into silence. Not: drums, choir, brass, electronic, male vocals. Sung: "Et quand la dernière pièce tombera, / la main s'ouvrira sur le néant. / Dormez, mes frères, dormez, mes sœurs, / le jeu recommence... recommence."

#### rest
Calm: the opening and quiet stretches of a game. Levelled to -24 LUFS. Take 3. Cut to bars 4 to 19 (40.00 s) of its 70 s body: its bar 20 opens as bar 4 does (chroma 0.97 on the first beat, 0.99 over the bar), well before the body fades out at bar 24. It never falls under -40 dB, even for 0.1 s. The glue made for the first loops (styles: seamless continuation, solo felt piano and harp, valse lente in 3/4, 72 BPM, D minor, soft cello, no ending) is not used.

- `[Valse]` 35.0 s. Conditioned on the Theme 0-10 s, strength medium. Styles: calm opening of a match, felt piano and harp over soft sustained strings, the strings hold every chord, no gaps between phrases, valse lente in 3/4, 72 BPM, D minor, soft cello, intimate and steady, Belle Époque melancholy, dark fantasy film score, great production quality, starts immediately, no intro. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, drums, percussion, lyrics, words, choir, loud, pauses, silence, sparse, staccato, crescendo, climax.
- `[Valse B]` 35.0 s. Styles: the same calm waltz continues, solo cello carries the melody over held strings, harp arpeggios and piano, valse lente in 3/4, 72 BPM, D minor, keeps going, no ending. Not: drums, percussion, lyrics, words, choir, loud, pauses, silence, crescendo, ending, fade out.

Take 1 (60 s; the first loops' Rest), not kept: each 4-bar phrase ends on a decaying note and about two seconds under -40 dB (-42 to -59 dB), which the loops' silence check counts as a hole; a 20-bar loop cut from it read 2.0 s.

- `[Valse]` 20.0 s. Conditioned on the Theme 0-10 s, strength medium. Styles: calm opening of a match, solo felt piano and harp, valse lente in 3/4, 72 BPM, D minor, soft cello, sparse and intimate, Belle Époque melancholy, dark fantasy film score, great production quality, starts immediately, no intro. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, drums, percussion, lyrics, words, choir, loud.
- `[Valse B]` 20.0 s. Styles: solo cello carries the melody, harp arpeggios and piano, a distant wordless soprano, very soft, valse lente in 3/4, 72 BPM, D minor. Not: drums, percussion, lyrics, words, choir, loud. Sung: "(Ah...)"
- `[Valse C]` 20.0 s. Styles: strings warm and swell gently, piano and harp, turning back toward the opening phrase, keeps going, no ending, valse lente in 3/4, 72 BPM, D minor. Not: drums, percussion, lyrics, words, choir, ending, fade out.

Take 2 (75 s), not kept: asked for an accompaniment that never stops, it opened sparse (a 5 s stretch under -40 dB in its first bars) and swelled to -19.6 LUFS short-term, as loud as Battle.

- `[Valse]` 25.0 s. Conditioned on the Theme 0-10 s, strength medium. Styles: calm opening of a match, felt piano and harp, flowing harp arpeggios in every bar, valse lente in 3/4, 72 BPM, D minor, soft cello, intimate, legato, the accompaniment never stops, Belle Époque melancholy, dark fantasy film score, great production quality, starts immediately, no intro. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, drums, percussion, lyrics, words, choir, loud, pauses, silence, sparse.
- `[Valse B]` 25.0 s. Styles: solo cello carries the melody, harp arpeggios and piano keep flowing, a distant wordless soprano, very soft, valse lente in 3/4, 72 BPM, D minor. Not: drums, percussion, lyrics, words, choir, loud, pauses, silence. Sung: "(Ah...)"
- `[Valse C]` 25.0 s. Styles: strings warm and swell gently, piano and harp keep flowing, turning back toward the opening phrase, keeps going, no ending, valse lente in 3/4, 72 BPM, D minor. Not: drums, percussion, lyrics, words, choir, ending, fade out, pauses, silence.

#### rising
Tension: threats on the board, a fight brewing. Levelled to -22 LUFS. Cut to bars 0 to 11 (40.00 s) of its 60 s body: the body dips from bar 14, and its bar 12 matches bar 0 (0.92 on the first beat, 0.94 over the bar). The glue made for the first loops (styles: seamless continuation, pizzicato string ostinato, low piano pulse, 3/4, 72 BPM, D minor, steady level, no ending) is not used.

- `[Tension]` 20.0 s. Styles: dark suspenseful tension, 3/4, 72 BPM, D minor, pizzicato strings and harp ostinato on every beat, a low piano pulse on D, distant timpani rolls, string tremolo, restrained and uneasy, steady level, dark fantasy film score, great production quality, starts immediately, no intro. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, vocals, singing, choir, humming, soprano, lyrics, triumphant, heroic, uplifting, brass fanfare, epic, crescendo to a climax, fade in, silence.
- `[Tension B]` 20.0 s. Styles: a solo cello plays a fragment of a melody, the tension grows a little, ticking orchestral percussion, uneasy, 3/4, 72 BPM, D minor. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, vocals, singing, choir, humming, soprano, lyrics, triumphant, heroic, uplifting, brass fanfare, epic, climax.
- `[Tension C]` 20.0 s. Styles: the tension holds and never resolves, back to the pizzicato ostinato, keeps going, no ending, 3/4, 72 BPM, D minor. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, vocals, singing, choir, humming, soprano, lyrics, triumphant, heroic, uplifting, brass fanfare, epic, climax, ending, fade out, silence.

#### battle
The fighting middle game: captures, duels, summons. Levelled to -20 LUFS. Cut to bars 0 to 19 (50.00 s) of its 60 s body: the body fades from bar 20's end, and its bar 20 matches bar 0 (0.96, 0.98). The glue made for the first loops (styles: seamless continuation, sixteenth-note string ostinato, taiko and timpani, low brass, 4/4, 96 BPM, D minor, no ending) is not used.

- `[Battle]` 20.0 s. Conditioned on the Theme 80-105 s, strength medium. Styles: epic orchestral battle music, relentless sixteenth-note string ostinato, pounding taiko and timpani, low brass stabs, mixed choir chanting on 'ah', 4/4, 96 BPM, D minor, dark fantasy film score, starts at full intensity, great production quality. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, slow intro, fade in, lyrics. Sung: "(Ah! Ah!)"
- `[Battle B]` 20.0 s. Styles: horns and trombones sound the melody, the choir answers, snare and taiko drive, a soprano soars above, 4/4, 96 BPM, D minor. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, lyrics. Sung: "(Ah...)"
- `[Battle C]` 20.0 s. Styles: full orchestra climax, choir and brass, timpani rolls, then the string ostinato returns, keeps going, no ending, 4/4, 96 BPM, D minor. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, lyrics, ending, fade out.

#### peril
Check, or the King in danger. Levelled to -21 LUFS. Cut to bars 0 to 5 (15.00 s) of its 20 s body: the body has 7 bars after its opening, and its bar 6 matches bar 0 (0.92, 0.95). The glue's new chunk dipped to -63 dB for over a second. The glue made for the first loops (styles: seamless continuation, relentless ostinato, a ticking clock, low strings pulsing, 3/4, 72 BPM, D minor, menacing, constant intensity, no ending) is not used.

- `[Peril]` 20.0 s. Styles: dark and tense, menacing suspense, a king in danger, 3/4, 72 BPM, D minor, restrained and low in register, a relentless ostinato that never stops, a ticking clock on every beat, low strings pulsing in eighth notes on D, dissonant high violin tremolo, a timpani heartbeat on every bar, constant intensity from start to end, dark fantasy film score, great production quality, starts immediately. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, vocals, singing, choir, humming, soprano, lyrics, triumphant, heroic, uplifting, brass fanfare, sad, melancholic, romantic, lullaby, epic, big drums, brass melody, harp, piano, silence, quiet break, breakdown, fade in, fade out, ending.

#### laststand
The endgame: few pieces left, the climax. Levelled to -20 LUFS. Cut to bars -1 to 19 (52.50 s) of its 70 s body: the refrain twice and the interlude after it; the wrap falls where the third round would begin, with no voice at either side of it (the singer enters 0.94 s after bar -1; bar 20 is the orchestra alone), so no word is ever cut. A 24-bar loop would have cut 'alors' into 'couronne'. The glue made for the first loops (styles: seamless continuation, epic dark grand waltz, full orchestra and choir, 3/4, 72 BPM, D minor, no ending) is not used.

- `[Last Stand]` 20.0 s. Conditioned on the Theme 105-125 s, strength high. Styles: epic dark grand waltz, 3/4, 72 BPM, D minor, full symphony orchestra, mixed choir, solo female soprano singing in French over the choir, brass, timpani and taiko, the climax of a dark fantasy film score, starts at full intensity, great production quality. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, male lead vocals, slow intro, fade in. Sung: "Tombe, couronne, tombe, / dans le silence des morts."
- `[Last Stand B]` 25.0 s. Styles: the choir chants, the soprano's wordless line soars, brass and strings, driving percussion, 3/4, 72 BPM. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, male lead vocals. Sung: "(Ah... ah...)"
- `[Last Stand C]` 25.0 s. Styles: full orchestra and choir at the peak, timpani rolls, soprano in French, keeps going, no ending, 3/4, 72 BPM. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, male lead vocals, ending, fade out. Sung: "Tombe, couronne, tombe, / nous étions vivants alors."

#### victory
A won game. Levelled to -19 LUFS. 

- `[Victory]` 12.0 s. Conditioned on the Theme 105-125 s, strength medium. Styles: a short closing cue, bittersweet victory, D major, brass chorale and mixed choir rise to a radiant D major chord, soprano vocalise above, harp glissando, dark fantasy film score, great production quality, starts at once. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, drums, lyrics, slow intro. Sung: "(Ah...)"
- `[Victory Fade]` 6.0 s. Styles: one long held D major chord fading out, choir and strings, ending. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, drums, lyrics.

#### defeat
A lost game. Levelled to -19 LUFS. 

- `[Defeat]` 12.0 s. Conditioned on the Theme 125-145 s, strength high. Styles: a short closing cue, defeat, a lament, D minor, a solo female voice sings a soft wordless lament, felt piano, low strings descend to a hollow D minor chord, intimate and sad, dark fantasy film score, great production quality, starts at once. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, drums, lyrics, words, epic, choir, brass, timpani, cinematic hit, triumphant, slow intro. Sung: "(Ah...)"
- `[Defeat Fade]` 6.0 s. Styles: the last low D fading to silence, felt piano alone, ending. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, drums, lyrics, choir, brass.

#### draw
A drawn game. Levelled to -21 LUFS. 

- `[Draw]` 10.0 s. Conditioned on the Theme 0-10 s, strength low. Styles: a short unresolved closing cue, harp and strings, suspended chords that never resolve, open fifths on A, cold and uneasy, dark fantasy film score, great production quality, starts at once. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, drums, vocals, lyrics, triumphant, slow intro.
- `[Draw Fade]` 5.0 s. Styles: the open fifth fading, unresolved, ending. Not: drum kit, electronic, synth, pop, rock, hip-hop, electric guitar, autotune, drums, vocals.

### Song ids

| Cue | Kept take | Song id | Earlier takes, and the first loops' glues (not used) |
| --- | --- | --- | --- |
| theme | t1 (seed 33) | `pzSXsNyoA3OcyTehhiMN` | - |
| rest | t3 (seed 1448) | `MQudE9xbA7Hbu0JsrTPr` | t1 `C2iuTLlAS0ybzuDVbzAT` (glue `lT84huYhaCZZEqYr40Rr`), t2 `YH4quWsJjKn3Ye0Nn1Se` |
| rising | t3 (seed 1654) | `1NxWAQZ0UBuhIGAwqUjq` | t1 `nzIhOks0KAyf6Rbx4mII`, t2 `tBetQTFgAzZI2xfYoygJ`; glue `9zp1bw4qlVsZhkn9oo6L` |
| battle | t1 (seed 1636) | `gEdY1XVcnP1jSSXGiwKR` | glue `5Gagm8izJvqM0aLZPR25` |
| peril | t5 (seed 1544) | `0jgfPtEXrJijQ9exw0FM` | t1 `H2dtwVAqsYnJ8pQaormZ`, t2 `chfO8sdeajl8IgTF7SA9`, t3 `VXek9ohtRqZ8Ag4R5fmQ`, t4 `27WST0jJphUK6MQ2Fq9e`; glue `lJ7cU112KNsC0Fiev3W9` |
| laststand | t2 (seed 1975) | `oYvL77lyFTaI7e8VVoDU` | t1 `IwcpF9GEuDd5hfWlWAky`; glue `yEKty1r9UjryZ4l90NCt` |
| victory | t1 (seed 1784) | `PnBrBUYtbFI7Ck3tm0St` | - |
| defeat | t2 (seed 1618) | `zZkuo8qj1hWVOdUpOUDP` | t1 `LLbkanSNnpKXXKraoD0j` |
| draw | t1 (seed 1430) | `laNKkXQFReCIqXmpHTal` | - |

## How it was checked

- **Mood**, by earshot (above), on each whole file and, end to end, in 10 s windows (`walk` in `tools/takes.json`), so a
  bad stretch would show where it is. The windows found Rising t2's climax, Peril t3's silence and Peril t1's two halves.
  CLAP's genre hint called the Theme's chorus (60 to 80 s) "synthwave" and "techno"; AudioSet (AST) hears no electronic
  music, synthesizer or drum machine there (each under 0.02; Music, Lullaby, Singing on top): a pulsing bass ostinato
  enters with the chorus. Worth a human listen.
- **Words**, by Scribe (`scribe_v2`) on every kept file:

  - **theme**: fra (p 0.972): "Sur l'échiquier de pierre et de cendre, nous dormons debout, les yeux ouverts. Une main que nulle ne voit nous mène et chaque pas nous coûte un hiver. J'avais un nom, une maison, une rue, une chanson au bord des lèvres. Le sortilège a tout repris, il ne me reste que la fièvre. Tombe, couronne, tombe. Dans le silence des morts. Qui nous rêve, qui nous joue, qui nous pleure encore ? Tombe, couronne, tombe. Nous étions vivants alors. Réveillez-vous, vous qui marchez. La main se lève, la lame descend. Oh. Oh. Tombe, couronne, tombe. Dans le silence des morts. Tombe, couronne, tombe. Nous étions vivants alors. Et quand la dernière pièce tombera, la main s'ouvrira sur le néant. Dormez, mes frères, dormez, mes sœurs. Le jeu recommence, recommence."
  - **rest**: eng (p 0.125): no words heard
  - **rising**: eng (p 0.125): no words heard
  - **battle**: eng (p 0.125): no words heard
  - **peril**: eng (p 0.125): no words heard
  - **laststand**: fra (p 0.971): "Tombe, couronne, tombe dans le silence des morts. Tombe, couronne, tombe. Nous étions vivants, alors. Tombe, couronne, tombe dans le silence des morts. Tombe, couronne, tombe. Nous étions vivants, alors."
  - **victory**: eng (p 0.125): no words heard
  - **defeat**: eng (p 0.125): no words heard
  - **draw**: eng (p 0.125): no words heard

  The Theme's transcript matches the written lyrics at 98.4 % word for word: "nul" is heard as its homophone "nulle", and
  the bridge's vocalise as "oh, oh". Every word heard in the Last Stand is one of its two refrain lines, the refrain
  sung twice round the loop, whole: its wrap falls between rounds, where only the orchestra plays (a transcript of the
  whole 70 s body, with word times, placed the cut). The wordless cues give Scribe no words.
- **Seams and holes**, on each loop's encoded file played twice round as the browser loops it:

  | Loop | Cut | High-band burst at the wrap (x the loop's 99.5th pct) | Sample step at the wrap (x the loop's 99.9th pct) | Level step at the wrap (the music's own in 1.5 s) | Beat jump | Longest under -40 dB |
  | --- | --- | --- | --- | --- | --- | --- |
  | rest | bars 4-19 of 70 s | 0.14 | 0.06 | +3.4 dB (4.8 dB) | 0 ms | 0.0 s |
  | rising | bars 0-11 of 60 s | 1.83 | 0.61 | +1.2 dB (2.5 dB) | 4 ms | 0.0 s |
  | battle | bars 0-19 of 60 s | 1.02 | 0.09 | -0.6 dB (1.3 dB) | -413 ms | 0.0 s |
  | peril | bars 0-5 of 20 s | 0.37 | 0.06 | -0.3 dB (0.6 dB) | -4 ms | 0.0 s |
  | laststand | bars -1-19 of 70 s | 0.67 | 0.24 | +0.2 dB (1.6 dB) | 0 ms | 0.0 s |

  No wrap has a click: the sample step across it is under the loop's own 99.9th percentile step. Rising's high band
  at the wrap is its bar 12's own accented downbeat, the start of a phrase (0.0149 there against 0.0177 at the loudest
  of its other downbeats); Battle's sits at its other downbeats' level. The level steps less than the music's own does
  in 1.5 s, and the beat runs on: its phase on a 72 BPM grid is the same within 4 ms either side of the wrap (Battle's
  -413 ms is half a beat: its sixteenth-note strings read the same on the off-beat, and the same 413 ms comes up at bar
  lines inside the loop, where nothing is joined). The last column is the build's silence check: no loop has even a
  single 0.1 s window under -40 dB. Second by second (RMS, the measure the holes were found with) the files now run
  Rest -30 to -22 dB, Rising -25 to -19, Battle -25 to -22, Peril -22 to -20 and the Last Stand -25 to -21.
- **Tempo, meter, key**: the bar grid each loop keeps (from the onset envelope's autocorrelation at the beat and the bar,
  3/4 at 72 against 4/4 at 96 and 4/4 at 72), its downbeat (low-register onsets and chroma novelty), and its key (mean
  chroma against the Krumhansl-Kessler profiles). Every cue is at 72 BPM and in D minor (Defeat and Draw end on D major
  and read D major first). Rising keeps 4/4 at 72 (a 3.33 s bar); Defeat, a lament sung out of time, reads 4/4 at 96
  and 3/4 at 72 almost alike (0.65 and 0.59; it is never crossfaded on its bars); everything else 3/4.
- **The director**: `shared/play/match-score.test.ts` (17 tests, in `npm run test:play`; the last two take a game up
  mid-way, as a replay's seek does, and read morale from a real game's moves).
- **The player**, rendered offline: the real `scorePlayer.ts` and director, in Chrome's OfflineAudioContext with the
  mixer's buses, levels, duck and limiter, suspended every 20 ms to run the player's clock, on a scripted 53-ply game
  (legal, checked with chess.js) with the board's own clips (in the kingdoms' voices) and the moves' squares, so morale
  is read as in the game. All 13 changes land on a bar line of the cue they leave (within 0.12 ms): check on the next
  bar (1.8 to 4.0 s after it), a change up on the next two bars (4 to 8 s), settling back on the next four-bar phrase; a
  change called off before it began leaves the playing cue alone. With White breaking from ply 36, the middle game goes
  from Battle to the Last Stand (at 3:44) and returns there after each check. The closing cue's source starts on the King's last word to the sample, and for its first half second
  nothing ducks it (its own duck 1.0, no presence dip) while the beds are still at 0.4 to 0.7 under his line (on the
  beds' bus, as first built, it began about 12 dB down there). At full volume (Master, Music and Effects 100) the whole
  game peaks at -1.12 dBFS after the limiter; with Music at 0 the score is digital silence (its largest sample is 0).
  Whenever a voice was audible, the score's level was the beds' duck itself (median 0.50; 0.75 or lower 99.0 % of that
  time) and its presence band was dipped 5 dB or more 96.1 % of it (the rest is the sidechain's first 20 to 60 ms at an
  onset). At each of the 21 blows its dip was at 0.50 (-6 dB) 20 ms after the blow.
- **A replay's transport**, rendered the same way with the calls CinematicReplay and the replay stage make, in their
  order: opened silent; played, the Theme comes in 1.2 s after the bell (the Theme the unmute had asked for is called
  off before it starts); paused, the score draws back to 0.37 of its level within 2 s and comes back on play; seeked
  while playing into the fight at ply 27, Battle comes in on the Theme's next bar line, 3.7 s later; seeked while paused
  to the check at ply 38, Peril comes in on Battle's next bar, still drawn back, and comes up on play; seeked into the
  endgame at ply 48, the Last Stand; and the ending's closing cue lands on the King's last word to the sample.
- **In the browser** (headless Chrome here draws the 3D board at 0 to 1 frames a second, in software, on four cores
  shared with other work): `main game/scripts/verify-match-score.mjs` plays a Local Duel and checks the edges: the Theme
  opens it, 1.2 s after the opening's last beat (or the bell, with no opening); a move taken back to the first position
  (Undo) leaves the cue playing and starts nothing; on resignation every loop steps aside and the closing cue is placed;
  Play again opens the new game with the Theme and the closing cue gone; leaving the match leaves nothing of the score
  playing and nothing of it starts afterwards; no page or console errors. Its last complete run (after main was merged)
  found: the Theme opens the match, but 22 s after the bell (no opening played in that run): it is scheduled the moment
  its decode finishes, and the page took that long to decode it while its software rendering held every core (ffmpeg
  decodes the same file in 0.4 s of CPU on this machine; earlier runs measured 31 and 34 s). So here the opening is late;
  with a GPU the decode should fall inside the loading screen, but this machine cannot show that. Undo passed (the move
  took longer than the Theme here, so Rest was playing, and played on). On resignation the loops stepped aside and the
  closing cue was placed, and the post-game waltz followed it; the result panel did not come up within the check's
  minute, because the downfall it waits for is frame-clocked and crawls at this frame rate, so the run stopped there.
  The script now waits for the closing cue itself and skips the downfall to reach the result. Its run with that change waited over an hour on the shared browser queue and was
  withdrawn unrun when this was written: leaving the match and the error check last passed before the merges, and no
  run has yet reached Play again.
  `main game/scripts/verify-match-audio.mjs` plays two games and checks which clips start (the Theme after the bell,
  Peril on check, the closing cue on or after the beaten King's last word, the Theme again on a rematch). Its runs here
  found two real problems, both fixed: the score's clips were invisible to its log (the player decoded a copy of each
  fetched file), and the Theme's decode queued behind the warm-up of every match clip (it is now asked for first). It
  has not been run to its end here since: its two games outlast what the shared browser queue allowed.

## The director and the player

The rules are `shared/play/match-score.ts`, with no audio: `readScoreBoard` reads a published game state (the phase from
the move number and the material, the captures of the last six plies weighed by recency and by what fell, pieces left
hanging, the share of a king's squares the enemy attacks, check, a fight on screen and what kind, the ending);
`scoreTension` makes it one number; `directScore` turns it into a cue and an intensity:

- Check is urgent (the next bar). A change up the ladder (Rest, then Rising and the Theme, then Battle and the Last
  Stand, then Peril) waits until the cue has played two bars and the wish has held 1.5 s; a change down waits out the
  cue's dwell (14 to 20 s) and a 5 s settle; the tension bands overlap (into Rising at 0.35, back to Rest under 0.22;
  into Battle at 0.62, back under 0.45). So a capture is felt within a phrase, one quiet move never undoes a fight, and
  nothing flip-flops.
- A capture's weight fades with the plies and halves every 30 s, so the music settles back after a fight even while
  nobody moves. Peril holds 4 s after the king is safe.
- The Theme gives way to a fight only after its first 30 s; the endgame is the Last Stand; the end stops the loops and
  reports its closing cue once.
- Morale: `readScoreBoard` reads both armies' morale with the battle memory (`shared/play/battle-memory.ts`), from the
  moves alone (the ledger rows carry their squares), at the settled ply, so an Undo, a seek and a replay hear the same.
  The lower army adds up to 0.1 of tension as it falls from steady (0.5) to breaking (0.3); a middle game in which an
  army has been breaking since the move before is already the Last Stand. A trade leaves the side that lost its Queen
  first breaking for one ply, which is not enough. In the reel's game Black reads breaking after Qxb6 (ply 13) and is back
  to shaken a ply later; White breaks through plies 33 and 34, and from ply 36 one army or the other stays broken.

The player is `web/src/audio/scorePlayer.ts`. Two takes are heard at a crossfade, each with its own gain node: a loop
enters pre-rolled from its own last beats so its first downbeat lands on the boundary, with an equal-power crossfade
centred there (one bar for check and for a change up, two bars to settle). Loops loop natively, sample-accurately.
Where the browser can hold a running fade (`cancelAndHoldAtTime`: Chrome, Safari) an urgent change may cut into one;
Firefox waits for it to end. At most three loops stay decoded besides Peril, which check cannot wait for; the Theme and
the closing cues are decoded as the match opens. The mixer's hooks are a handful of lines in `audioManager.ts` (its
own region, with the closing cue's timing and the replay's hold, `setReplayHeard`; the dirge's level in the `battle`
scene; one line each in `endGame`, `unlock`, `beginGambit`, `setMuted`, `dispose`, the wound, `shot` (a held replay
starts no clip) and `applyPreferences` (a held replay gates the effects bus)), one line in `sceneEngine.ts`
(`onState`), and the replay stage's sound gate (`main game/src/showcase/ReplayStage.tsx`), which calls
`setReplayHeard` where it muted the mixer.

There is no new setting: the score follows the menus' Master and Music settings as the music always has.

The Quest app (`main-game-vr`) does not play matches: Play there opens the match setup and explains that native chess is
not built yet, and its Showcase runs exhibitions on its own stage with no match audio. So there is nothing to adapt.

## Credits

Music is charged to the account's single credit count (`character_count` in `/v1/user/subscription`), a few seconds to
a minute after a generation returns (read at once, it had not moved; that is why the lead's probe looked free). The
usage report (`/v1/usage/character-stats` with `breakdown_type=product_type`) lists it as "Music" by the hour, and its
totals for the period add up exactly to `character_count`. `music_v2_5` costs 13.7 credits a second (825 a minute),
quotes of earlier songs in a plan included (a glue generation of 15 s costs 206).

| What | Seconds made | Credits |
| --- | --- | --- |
| Drafts (Theme opening, battle) | 50 | 687 |
| The first Theme, made and charged, lost to the proxy's 30 s limit | 150 | 2,062 |
| Stream probes (5 s, two 3 s chunks) and a 20 s draft of the bridge | 31 | 426 |
| The Theme | 150 | 2,062 |
| Loops: bodies and glues, every take (the glues are not used now) | 780 | 10,723 |
| Closing cues, every take | 69 | 948 |
| Rest t2 and t3, for a Rest with no holes | 145 | 1,993 |
| **Music** | **1,375** | **18,901** |
| Scribe (37 transcriptions, about 33 min of audio, at the 18 credits a minute measured on the first; the later ones read off the count: Defeat re-cut 5, the five loops re-cut and the Last Stand's body about 110) | | about 615 |
| **In all** | | **about 19,500 of the 30,000 allowed** |

## Remaking

```sh
# from the repository root; SCORE_WORK is a scratch folder for raw generations
SCORE_WORK=/tmp/score <earshot venv>/bin/python -I web/sound-design/score/tools/score.py make theme
SCORE_WORK=/tmp/score <earshot venv>/bin/python -I web/sound-design/score/tools/score.py make rest --take 3 # a loop's body (one with a cut needs no glue)
SCORE_WORK=/tmp/score <earshot venv>/bin/python -I web/sound-design/score/tools/score.py make peril --take 5
SCORE_WORK=/tmp/score <earshot venv>/bin/python -I web/sound-design/score/tools/score.py finish rest        # cut on its bars, level, encode, measure, transcribe
SCORE_WORK=/tmp/score <earshot venv>/bin/python -I web/sound-design/score/tools/score.py build              # web/src/audio/score-assets.ts; refuses a loop that falls silent
SCORE_WORK=/tmp/score <earshot venv>/bin/python -I web/sound-design/score/tools/score.py credits --since <unix time>
npm run test:play
```

Generations are cached by what was asked (the plan, the conditioning, the seed); a new take is `--take N` (a new seed).
`takes.json` records each kept file's take, seed, song ids, length, levels, grid, key, cut, seams, holes, moods (whole
and end to end) and transcript.

## Rights

The cues were generated for Crownfall with ElevenLabs Music, through the ElevenLabs account connected to this project's
working environment (a paid Creator plan), under ElevenLabs' terms for generated music. The lyrics were written for the
game. The repository's MIT licence does not cover the generated audio.
