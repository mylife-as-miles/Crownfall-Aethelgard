# The King's Gambit: match sound

## The idea

The board remembers. Every piece in the King's Gambit is a living person held in its trance.

- **Living:** a piece knows when the unseen hand moves it ("Where am I?", "Who moved me?", "My legs won't stop!"), sees
  what comes for it, gets out of reach, cries out when a comrade beside it falls, recoils from what its own hands have
  done, and says so in its own voice: the voice it pleads and dies in. Each kingdom has its own cast of seven.
- **Waking:** as its killer comes for it, a piece may come to itself, gasp and beg: "What? No, no, I don't want to
  die!" The blow waits for its last word, then cuts it off, and the same voice dies.
- **The soul:** its soul leaves the board as the body burns away.
- **The fallen:** they stay in the hall. A bed of their whispers grows as the board empties, and between moves a
  single voice drifts past: "Who moves us?" "We were people once."
- **Score:** the music is the adaptive score (`web/sound-design/score`), and the tension is a heartbeat.
- **The people:** every piece is also a character, with a past, a mood, memories, bonds and an opinion of the unseen
  hand, and the dead keep speaking (`"role": "npc"` in `plan.json`; the rules that choose these lines are in
  `NPC.md`). A Kwind-09 trooper's boy turns six tomorrow; an Aethelgard footsoldier owes the miller; a Korvenia
  fusilier cannot spell "forever" for his wife. The dead whisper from where they fell, to whoever killed them, and
  through the hall; the living hear them, mutter under their breath as the hand carries them, talk to each other in the
  quiet, gossip about the dead, and speak to the hand itself, by how it has treated their kind.
- **Check and checkmate:** check is a bell, and sometimes the king speaks under his breath: "They're coming for me."
  Checkmate is a funeral: the great bell, the beaten king's last words (he is never taken, so he yields: "No... it's
  over. I've lost them all."), then a closing cue.

The creator's rule from the opening film stands: few effects, never loud. Every effect sits under the voices.

## What plays when

| Moment | Sound |
| --- | --- |
| A game begins | A great church bell; two seconds later the board whispers "It begins again." The hall loops underneath, and the score's Theme comes in under the bell (`web/sound-design/score`). |
| A move | The unseen hand takes hold of the figure (a soft pull, `trance_pull_*`), what it wears moves as it sets off (`gear_*`: plate, mail, robes, a coat and its fittings, or an industrial rig, each figure's own), and it walks on recorded footfalls, four takes per boot, the boot the figure wears (`STEP_TIMBRE`: Aethelgard's plate, Solforiz's wrapped feet, Korvenia's boots, Kwind-09's work boots), never the same twice running. As it is set down the hand lets go (`trance_release_*`) and it plants its weight. None of these for a figure the camera cannot see; the menu's board keeps its wooden taps. |
| A piece reacts | What the move did to the pieces is read off the board (`shared/play/gambit-barks.ts`), and at most one piece remarks on it, in its own voice, at the moment it belongs to: as the hand lifts it (a step it did not choose, said three ways by footsoldiers, two by the rest; a knight's leap has its own lines, a king's step forward or back its own), or as it lands: it stands where it can be taken (`danger`), got out of reach (`escape`), stands beside the enemy king (`king`) or where a comrade just died (`grave`); an enemy piece it has just put in reach answers it (`threat`); after a kill the killer recoils (`killer`), or avenges a comrade (`avenged`), or a comrade who stood beside the fallen cries out, by who the fallen was to it (`companion`, `stranger`, `veteran`, `royal`). A castling: the king, and his rook answers. A promotion: the footsoldier on its last step, then the same piece in the voice of what it became. Never over a plea, a death cry, a whisper or a king's line, never within 6 s of another (1.5 s for a castling, a promotion or a game's second murmur; an answer, the rook to its king or the remade piece to its own last step, 0.3 s), a voice rests eight plies after it speaks (an escape excepted: it follows its threat), a line sixty, never the same line twice running. A check is the king's: nothing else is said then. The chances come from the match seed (the move list), so the same game says the same things. |
| A game begins, a long silence | After the bell and the whisper, a piece from each side murmurs ("Is it starting again?"). After 25 s with no move, someone on the side to move speaks into it ("How long do we stand here?"), at most three times a silence. |
| Choosing a piece | The hand takes hold, and sometimes the figure draws a frightened breath (40 % of the time, never twice in four seconds, never while another piece speaks). |
| A capture | The victim may wake and plead. The first death of a game always does; then a sorceress always, a tower guardian 85 %, a rider or mage 80 %, a footsoldier 55 %; half as often in a fast exhibition. The killer stands over it until its last word, at most 1.1 s longer than the strike would take. Then each rank's own weapon: dagger, sword through mail, war hammer on plate with the floor cracking, the crown's great sword after its bell. The casters gather fire while the victim begs. The plea is cut off, and the same voice dies. The body falls (light or heavy). |
| A duel's exchange | Before the killing strike, two soldiers meet: a blade through the air, a shield taking it (wood or iron), a parry, a shield bash, an exhale or a grunt, feet bracing, boots scraping back, a stumble, and at the end the body on the stone. Thirteen cues (`cue_*`), three to five takes each, each cue with a shuffle bag of its own. They sit under the strike and stop at the kill; only the fall and the victor's spent grunt come after it. |
| The blow lands | Under the weapon, the flesh: one of three takes for each kind of blow, at the instant it lands, each heard before any repeats. The dagger is a wet puncture and a drag out (`flesh_stab`), the sword a tearing slice through meat and sinew (`flesh_slash`), the great sword a wet chop with a bone crack (`flesh_cleave`), the war hammer bone crunching and meat squelching (`flesh_crush`), the casters' fire a wet burst and the sizzle of burning meat (`flesh_blast`). A killing fireball has the burst in place of the old sword clang. No voices in these: the pleas and the death cries are the voices. |
| The wound rings | The flesh, the blast and the gore have a hall of their own, longer and darker than the voices' (3.8 s, 45 ms pre-delay), fed by nothing else, so the cut rings on after the steel has gone quiet. |
| The death cry | It waits 0.15 to 0.22 s after the blow. The wound holds its full level for 0.15 s, then eases to 0.4 of it by 0.40 s, so it yields to the cry. |
| The body lands | Blood and torn flesh spatter on the stone (`gore_splat`), with the body and not on the blow. |
| Capture cinematics off | The blow and the flesh still play, then the fall. |
| The body burns away | A soul leaves it, and the bed of the fallen rises: silent before the first death, full at fourteen. |
| Between moves, after deaths | A far-off whisper from the fallen every 14 to 40 seconds, sooner as more die, never over a plea. |
| Check | A low church bell over the heartbeat, which rises with the tension. Half the time the king says one of his four lines under his breath, never on two checks running. |
| Checkmate | The funeral bell, the beaten king's words (he yields; he is never taken, so he never speaks of dying), then the score's closing cue, on his last word. The fallen fall silent. For the downfall's staging: each army's `despair` and the victors' `victory` (`downfallClips`, `audio.armyLine`), weapons falling on stone (`drop_blade_*`, `drop_pole_*`, `drop_musket_*`, `drop_shield_*`, `audio.weaponDrop`) and an armoured knee on stone (`kneel_armour_*`, `audio.kneel`). |
| Other endings | Victory, defeat or draw cue. Against the computer the player hears victory or defeat; in a duel or an exhibition a decisive result plays the victory cue. |
| A Queen's summon | Its own sounds, asked for by name (`rite.<summon>.<what>`, `RITE_CUE_TAKES`), cut from public-domain (CC0) recordings: `imported` in plan.json, credited in `web/src/assets/audio/gambit/IMPORTED-CREDITS.md`. Aethelgard's wyvern roars as it dives (three takes cut from a public-domain T-rex call made from an alligator, a lion and an elk), its wings beat (three takes of a CC0 dragon's wing flap) and rush as it seizes the piece. Solforiz's phoenix beats great feathered wings, stoops in a fireball's roar, sets the piece alight in a burst of flame and becomes a small sun in a distant blast; it does not cry (no recording of a great bird found is heard as one). Kwind-09's dead come up with crackling current and breaking stone, groan, shamble through wet earth, snarl as they tear (over the flesh's rip) and sink back as the stone grinds shut. Korvenia's shadows come with a clockwork ratchet, a ghostly breath of fog, a rising swell, a march and a dark rush, blade swishes, and a colossus: the ground heaving, a giant blade drawn, a massive blast under rolling thunder, grit falling, stone grinding as it sinks, the shadows burning away and the seal's clank. A cue heard many times in one summon (wings, a corpse's snarl, a blade) has three takes from a shuffle bag. The body takes the blow by how it dies (talons, fire, a tearing apart), never the Queen's own weapon. The full table is in `docs/play/SUMMONS.md`. |
| A library spell | Its own sounds (`spell.<id>.<moment>`, `SPELL_CUE_TAKES`), cut from CC0 recordings: a gathering timed, as the generic charge is, to crest as the spell leaves the hand; a cast; a strike over the same flesh as before. The Lance ticks and lands bright, the Unmaking inhales and erupts deep, the Storm bolt crackles, snaps and thunders, the Snare buzzes and crushes, the Fire portal breathes fire and splashes, the Sun pillar falls in a reversed blast and lands in the blast, the Frost line and the Glacial crown gather an icy wind and crack, run and shatter in ice. Solforiz's two spells gather as the generic fire; a moment the bank has no take of plays the generic fire too. The full table is in `docs/play/SPELL_LIBRARY.md`. |
| The dead speak | In the voice it pleaded and died in, whispered, from the far end of a dark hall of its own: from the square it fell on, to the living beside it (`shade`, `grave`); to the piece that killed it (`killer`); drifting through the hall between moves, from where it fell, in place of a nameless whisper (`drift`). Each part has one of each. When, how often and to whom: `NPC.md`. |
| The living hear the dead | A frightened whisper near a grave or in a hall full of dead ("Who said my name?"); a king hears his fallen army ("They're calling me. Every one I sent."). Two lines a part, three a king (`haunted`). |
| Carried | The piece's inner voice, under its breath, as the hand carries it ("Let go. Please, let go of me."). Two a part (`trance`). |
| Lifted, in a mood | The hand lifts a piece that is afraid ("Not me. Not yet, I'm not ready!") or resolute ("All right. For Anna. I'll go."): one of each a part, beside the old neutral `moved` lines (`moved` with `mood`). |
| The hand | Said to the player, never naming a control: to a hand that has spent their lives carefully, across games (`trust`), to one that throws them away (`dread`), and by a piece picked up and set back down (`putback`). One of each a part (`hand`). |
| Conversations | In the quiet, two (rarely three) comrades talk: eight exchanges a kingdom of two or three lines, each written for early, mid or late in a game, or any time (`talk`, `comrades`). Adjacent enemies trade an opener and a reply: seven exchanges with the same beat in every kingdom, so any kingdom can answer any other ("You've got my brother's eyes." "Everyone's somebody's brother, kid."; `talk`, `enemies`). A conversation a move cut off can be picked back up (`resume`, one a part). |
| Gossip | A move or two after a notable death a piece talks of it: a footsoldier, a knight, a bishop, a rook, a queen, a veteran, or the king in check (`gossip`, `about`; one a part, the seven spread over a kingdom's seven voices). |
| Promotion | A rising magical shimmer; the footsoldier's cry on its last step, then the new figure in its new voice ("This voice... this isn't my voice!"). From then on it speaks as what it became. |
| An illegal move | A dull stone knock. |

The menu's background game (the web app's attract mode) keeps its board silent apart from steel and stone: no flesh,
no gore, and a killing fireball keeps its clang.

## The cast

The voices are ElevenLabs premade voices on `eleven_v4` (stability 0.3, style 0.6), performed with audio tags
([gasps], [terrified], [sobbing], [whispers]). A side speaks in the voices of the kingdom it fields (the army id, as
`ARMY_KINGDOMS` names it): seven voices a kingdom, two for its footsoldiers (by the file a pawn started on: a, c, e
and g in the first, b, d, f and h in the second, so neighbours never sound alike), then one for each rank. A piece keeps
its voice all game: what it says when it is moved, its plea and its cry are one person.

| Kingdom | Footsoldiers | Knight | Bishop | Rook | Queen | King | Colour |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Aethelgard | Will, Liam | Charlie | Eric | Adam | Alice | Daniel | none |
| Solforiz | Bella, River | Callum | Brian | Harry | Sarah | Roger | every figure through its respirator |
| Korvenia | Chris, Callum | Harry | River | Brian | Lily | George | none |
| Kwind-09 | Laura, Harry | Jessica | Chris | Callum | Matilda | Bill | the troopers' and the signal officer's comm radio; the bulwark's sealed helmet |

The voices follow the figures: Solforiz's Ash Matriarch, Korvenia's Archmagistra and Kwind-09's Charter Holder are
women, Korvenia's elven marksman has the one neutral voice, and the masked and helmeted figures (Solforiz's
legionnaires, Kwind-09's troopers and courier) are a mix of men and women. Aethelgard keeps the ivory army's old cast
and takes, and shares no voice with any other kingdom, so a Classic match (always Aethelgard against one of the others)
never hears one voice on both sides. There are 21 premade voices for 28 parts, so the other three share some, always
in different parts and under a different colour: Korvenia and Solforiz share River, Callum, Brian and Harry (clean
against the respirator), Korvenia and Kwind-09 Chris, Harry and Callum (clean against the radio or the helmet),
Solforiz and Kwind-09 Harry and Callum (respirator against radio or helmet). No Voice Design voice was made.

The colours are light, and Scribe still hears every word through them (`VOICE_FX` in `tools/make.py`):

- **respirator:** the mid cupped (+3 dB at 1.1 kHz), the presence dipped (-4 dB at 3.3 kHz), the top rolled off from
  5.2 kHz and a 1.6 ms reflection: energy over 4 kHz falls by about two thirds;
- **radio:** the band of a field radio (320 Hz to 3.5 kHz), a little compression and drive, and a 50 ms breath of
  squelch at each end, 32 dB under the voice;
- **helmet:** two semitones down (a larger frame), a resonant shell at 650 Hz, the top rolled off from 4.8 kHz.

Each voice has three pleas but the king, and one death cry. Each king has four lines for check and three for his
defeat. A kingdom has 121 reactions (`BARK_TAKES`): a footsoldier 23, a knight 13, a bishop 14, a rook 17, a queen 20 and
a king 11. They are three moved lines for a footsoldier (two for the others), threat (two for a footsoldier), danger,
escape, killer (two for a footsoldier), avenged, grave, king, the four kinds of witness (companion and stranger two
for a footsoldier), promote and promoted, castle (two for the king and the rook), retreat and advance, murmur, idle,
despair and victory. The fallen and the opening whisper are Lily, Matilda, Bella, River and Will, far off in the hall.
Every line is in `plan.json`, and every line is original.

### The board's people

Each part also has 19 lines as a character (a king 13), 535 in all (`"role": "npc"`), in the same voice, with the same
voice id, model and settings as its pleas and barks, so a ghost is recognisably the person who died:

| Per part | shade (grave, killer, drift) | haunted | trance | hand (trust, dread, putback) | moved (afraid, resolute) | gossip | resume | enemy (opener, reply) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Footsoldiers, knight, bishop, rook, queen | 3 | 2 | 2 | 3 | 2 | 1 | 1 | 1 + 1 |
| King | none (never taken) | 3 | 2 | 3 | 2 | 1 | 1 | 1 + 1 |

and each kingdom has eight comrade conversations of two or three lines (95 lines). Each part is somebody: in
Aethelgard the footsoldier is a smith's boy with a sister, Anna, the other a farmer with a girl at home who owes the
miller, the knight swore his dead brother's oath, the rook has stood twenty years on the wall; Solforiz's legionnaire
misses water and her grandmother's bread, the other blew glass birds and counts the days in his mask, the Dune Reaver
owes a dice house; Korvenia's fusilier writes to his wife, the drummer turned fusilier owes the sergeant, the cuirassier
started all eleven of his duels, the elven marksman has watched the stars three hundred years; Kwind-09's trooper has a
boy turning six and a family debt to the company, the old levy man wants hazard pay, the courier lost her partner on
the expressway, the bulwark hums the foundry's hammers. The kings fear their own dead. Who speaks, when and to whom is
the rules' (`NPC.md`); every line is listed for them in `shared/play/gambit-npc-lines.ts` (`make.py build`), which says
for each its `event` and, where it has one, its `ctx`, `mood`, `about` or `talk` (exchange, step, who it is said to,
comrades or enemies, early, mid, late or any). The enemy exchanges are written with the same beat in every kingdom, so
any kingdom's opener can be answered by any other's reply.

## How it was made, and checked

`tools/make.py` makes everything from `plan.json`. Raw takes go to a scratch folder; only finished files are bundled
in `web/src/assets/audio/gambit/`. `tools/takes.json` records, for every file, what made it, which take, what the
check heard, and its duration, loudness, true peak and size.

- **Voices:** Scribe (`scribe_v1`) must hear the line's words (at least 80 % word match), judged on the coloured take as
  it ships; up to four takes. Then every take's transcript is held word for word against its subtitle: a take that said
  something else was remade or its subtitle made to say what it says ("We... we won?"), and lines Scribe misheard
  through a mask were rewritten ("terrace" heard as "terrorist", "maul" as "mole", "furnace", "guns"). `[roaring]` made
  a growl Scribe wrote as "Rawr!", so those lines were remade `[shouting]`. What still differs is spelling (saber,
  armor, digits), a cry before the words, or a swallowed article. Inner
  pauses in pleas and check lines are shortened to 80 ms, so a frightened line runs together. A plea still longer
  than 3.3 s is quickened by at most 15 %, pitch kept. `hold`, where the last spoken word ends, comes from Scribe's
  word timings. The kingdoms' pleas keep 120 ms joins with 15 ms fades (the old 80 ms could clip a breath).
- **Reactions (barks):** said as reactions, short: 1.2 to 3.6 s (a murmur or a line into a long silence 3.8), their
  pauses and breaths kept (no tightening); one longer than its limit is quickened by at most 12 %. Every take starts
  with a 5 ms fade and its colour ends with a 3 ms one, so nothing clicks. Levelled to -19 LUFS (-21 the murmurs and
  the long silence, -17 a promotion's cry), and again until on target where a sob or a gasp left the limiter holding
  it: every kingdom's reactions measure -19.1 to -19.8 LUFS (median -19.4 in each). The mixer plays them 4 dB under a
  plea, panned to the piece and in the same hall (send 0.14). Of the 484 kept, 472 are first takes, ten second and two
  third. A first pass limited reactions to 2.5 s and threw away good takes for it (most of Kwind-09's radio lines, with
  their squelch); 3.6 s keeps every reaction a reaction. Reactions run 1.2 to 3.6 s.
- **The board's people (npc):** every take is finished before it is judged, and the encoded MP3 is what is judged: trimmed,
  quickened by at most 12 % where it runs long, coloured (`VOICE_FX`), given the shade treatment if it is a shade,
  levelled, encoded. Scribe must hear its words (at least 80 % word match) and then its transcript is held word for word
  against its subtitle. The words must run at most 3.6 s (the file too, but for a shade, whose swell and tail come on
  top). The whispered lines (shade, haunted, trance) must also be heard by earshot as "a person whispering" over "a
  person talking calmly", "wind", "music" and "a cow mooing" (p at least 0.6, z at least 2). They are levelled to
  -22 LUFS, as the fallen's whispers are, the spoken ones to -19, as the barks.
  - **The shade treatment** (`SHADE_FX`, `shade_fx`), on top of the kingdom's colour (a dead trooper still crackles
    through his radio): a reversed-reverb swell of the first word rising into it (0.38 s, 9 dB under the voice), a faint
    double five semitones down (16 dB under, low-passed at 2.2 kHz, 18 ms late), the lows thinned (a 240 Hz high-pass)
    and a long dark tail (a 4.5 s hall low-passed at 1.9 kHz, 13 dB under the voice while it speaks, ringing 1.3 s on
    after the last word). The dry voice keeps its whole top, so its consonants carry. A darker tail was heard by earshot
    as "music"; a tail high-passed at 400 Hz was worse (eight of 72 failed against two), so it went.
  - **What was heard:** all 535 pass. Scribe: 520 transcripts are word for word, the other 15 differ by digits ("20
    years"), a compound or a spelling ("foot soldier", "everyone"), a homophone ("nights", "roots") or one swallowed
    article; the lowest match is 0.80. earshot on the whispers: shades p 0.63 to 0.99 (median 0.94), z 2.05 to 4.0
    (median 2.7); haunted and trance p 0.63 to 1.00 (median 0.99), z 2.04 to 4.5 (median 3.4). Levels: the whispers
    -22.0 to -22.8 LUFS, the spoken lines -18.3 to -20.7 (a hushed gossip line the lowest), every file at or below
    -1.0 dBTP. Shades run 3.55 to 5.49 s (their words 1.6 to 3.6 s), the rest 1.0 to 3.6 s (median 3.0).
  - **Retakes and rewrites:** ten whispered lines needed a second or third take (four) or a plainer tag (six):
    "[whispers, angry]" and "through gritted teeth" came out half spoken and earshot heard them as music, so they became
    "[whispers, strained]" and the like, two with new words too. 22 lines were rewritten in all (18 with new words):
    those six; Scribe heard "roll" as "Raul", "shot" as "shots", "Set" as "Sit", "routes" as "roots"; a radio's squelch
    swallowed a first "Command", so the word moved inside the line; the model dropped an opening "After...", "Mage...",
    "Hesitation" or "Put", and "All eleven" came out "All even"; seven ran past 3.6 s and were made shorter.
  - **In the mix:** six shades were rendered offline through the mixer's own shade chain (the dry part at 0.42,
    low-passed at 1.8 kHz, sent at 1.1 into the dead's 5.6 s hall, normalised as a ConvolverNode normalises its buffer):
    Scribe still heard every word (1.00 on all six) and earshot still heard a person whispering (0.88 to 1.00), the hall
    2 to 5.5 dB over the dry voice.
- **Death cries:** earshot (github.com/Leonxlnx/earshot) must hear "a person screaming in pain" over "talking
  calmly", "a cow mooing" and "music". Every death cry wins with z between +4.2 and +5.4. The old cries were heard as
  "a cow mooing" eleven times out of twelve. A cry longer than 1.9 s is faded out there.
- **Effects:** `eleven_text_to_sound_v2`; the beds use its seamless loop mode. earshot must hear each effect's
  `check` over every `not` in a forced choice and single it out (z ≥ 2), or win by a clear margin. The four bells
  also pass when "a church bell" is rated strong (z ≥ 3) even though a gong edges it in the forced choice: a large
  bronze toll sits between the two. The first bell takes were heard as gongs, and the first check bell as "an error
  buzz", so they were re-prompted. Footsteps are cut from walks, four single steps per boot. A one-shot keeps
  0.12 s after it falls under -50 dB unless its plan entry asks for more (`tail`): the phoenix's cry keeps 0.8 s, since
  without its canyon echo earshot hears the hawk's screech as a person screaming (`rite_phoenix_cry_1`, the one take
  of thirty that is heard as a bird of prey; docs/play/SUMMONS.md).
- **Flesh and gore:** eighteen clips, three takes of six sounds, each from its own prompt (a different weight,
  wetness, a bone or none) so no two takes are alike. They are marked `strike` in `plan.json`: the game plays one at
  the instant of the blow. Each take is finished before it is judged: cut to start at its main transient (what
  comes before the level first reaches 0.3 of its peak is dropped, and a slow swell is cut to 12 ms before half
  peak), rolled off under 150 Hz (`highpass`: the weapon, the slam and the spell own the low end), its silent tail
  cut 80 ms after the last sound, levelled, encoded. The rule is then applied to the encoded MP3:
  - earshot hears the `check` over every `not`, as for any effect. The checks are plain: "a knife stabbing into raw
    meat", "a blade slicing through raw meat", "a cleaver chopping through meat and bone", "bones crunching and
    flesh squelching", "flesh bursting and sizzling", "blood splattering on the floor". Every `not` list has "a cow
    mooing", "a door slam", "a kick drum", "a cartoon sound effect", "a punchy impact hit", "an explosion", "cloth
    ripping", "music" and "a person talking", plus the family's own (rain, paper tearing, wood being chopped,
    footsteps on gravel, fireworks, frying food, applause);
  - earshot rates it "a squishy wet squelch" at z ≥ 3 (the eighteen: +3.1 to +5.3);
  - it runs 0.5 to 1.6 s, reaches half its peak within 30 ms, and its opening 150 ms come within 6 dB of its
    loudest moment (the blow is the start, not a click before it);
  - at least 0.45 s is audible (its level last within 30 dB of its highest) and 0.3 s of it is that loud, so a
    single late drip does not count as a tail;
  - no more than 30 % of its energy is under 150 Hz;
  - it sits within 1 LU of its target;
  - no 100 ms stretch from 0.4 s on comes within 6 dB of its opening 150 ms: the death cry starts 0.15 to 0.22 s
    after the blow, and late energy would land on it. A take that fails is eased down between 0.2 and 0.4 s to a
    share of its level and held there, deeper until the encoded file passes (`eased_to` in `takes.json`: six
    clips, to between 0.5 and 0.08). `fade`, `end` and `from` in `plan.json` cut what easing cannot: a fade over a
    late burst (`flesh_crush_3`, `flesh_cleave_1`), a stop before a second burst (`flesh_slash_3`), a start where
    the body does (`flesh_slash_1`);
  - `opens` asks earshot for a term in the first 0.4 s: "a bone cracking" at z ≥ 2 for `flesh_crush_2` and
    `flesh_cleave_2`, so the war hammer and the great sword open on bone and weigh more than the dagger.

  All eighteen pass, but for one rule on two: `flesh_slash_2` (−4.5 dB) and `flesh_crush_1` (−2.1 dB) break the
  late-energy rule and are kept as they are (`keep_late`), because they are takes the creator has heard; the mix
  eases them with the rest.

  The first set, judged only as cut WAVs on the forced choice, was sent back: seven clips read as "a punchy impact
  hit", three failed their own check once encoded, four had under a quarter of a second of sound, and the three
  blasts shared one envelope. Nine clips were remade from new prompts (Foley close-ups: wet, mid and high, no
  thump), two from new takes of their old prompt, and the other seven re-finished. A second pass took the late
  energy off the death cry and remade `flesh_stab_2`, `flesh_crush_2` and `flesh_cleave_2`, the last two to open on
  a bone crack. On the way, takes were heard as "a person talking", "wood being chopped", "paper tearing", "cloth
  ripping" and "frying food", some began with a swing up to a second long, one was two chops 0.6 s apart, and one
  had its squelch 0.6 s after a click.
- **The duel's cues:** 46 clips for the Combat Director's thirteen exchange cues (`"cue"` in `plan.json`; names and
  take counts follow `CUE_SPECS` in `web/src/scene/combat/audio.ts`). 189 candidates were auditioned and judged as
  the encoded file. A take was dropped if earshot did not pick its `check` over its `not` list (always including "a
  person talking", "music" and "a cartoon sound effect"), if it was a pure sub thump, had a second event or room
  tone, or, for the efforts and the stumble, if Scribe heard a word, a scream or a cough. The kept efforts
  transcribe as "[exhales]" and "[grunts]". The impacts are cut to their transient, so every clash, parry, bash and
  fall lands on its frame. `"relevel": true` levels them as the flesh is levelled, until the encoded file is on
  target: shield, parry and bash -19 LUFS (with the flesh), whooshes and efforts -22, bracing, recoil and stumble
  -24, falls -21. make.py keeps the first passing take, so the chosen raw takes were placed in `$GAMBIT_WORK/sfx/`
  under their cache names and built with `--tries 1`; `take` in `takes.json` is therefore 1 for all of them.
  Prompts that named what was not wanted ("no bass boom") produced exactly that; the kept prompts name what is.
  The menu's background game plays the steel and the bodies but not the efforts (`combatCueAllowed`).
- **Imported recordings (the summons and the spells):** 68 cuts of 48 CC0 recordings from 32 OpenGameArt pages (34
  files fetched), each page's licence line read before use. A cut is judged as the encoded MP3: earshot must pick the
  cue's description over the things it could be mistaken for (a march over "a snare roll" and "a horse trotting", a
  thunderclap over "an explosion" and "rain", a zombie's groan over "a cow mooing" and "a person singing", ice over
  "frying food"), and its spectrogram and envelope are looked at. On the way, a clockwork ratchet was heard as "a
  typewriter", a stone heave as "wood breaking" and "ice cubes in a glass", poured lentils as "frying food", a hissing
  freeze spell as "frying food", a synthesised buzz as "a buzzer", a fire whoosh as "a record scratch", and every
  pitch of a peacock's scream as "a balloon squeak", "a rooster" or "a crying baby"; each was replaced, and the
  phoenix's cry left silent. Borderline cuts can flip once encoded: the march was heard as "a snare roll" at 96 kbps,
  so it is encoded at 160. Levels: the summons' blows −19.4 to −22.5 LUFS (the colossus's blast −20.4, its thunder
  −22.5, so the death cry stays over them), spell strikes −18.5 to −21.4, casts −18.6 to −20.4, gatherings −21.8 to
  −23.0, the cues heard many times in one summon (wings, blade swishes) −23.4 to −24.5, footfalls −22.9 to −27.1. A
  cut that is all spike (a spark's snap, single footfalls, a stun gun) is levelled again until the encoded file is on
  target (`relevel`), unless that changes what earshot hears in it. `make.py imported` resamples a source to 44.1 kHz
  before moving its pitch, so `rate` means the same for a recording made at 24, 48 or 96 kHz.
- **The hand, the gear and the downfall:** `eleven_text_to_sound_v2`, judged as the other effects (earshot's forced
  choice, z >= 2 or a clear margin). The hand's six (`trance_*`) must be heard as "a soft magical whoosh" over "a person
  breathing", "footsteps", "a bell" and the usual list, so the pull is never a breath; the gear (`gear_*`, -28 LUFS) as
  "metal armor clanking", "chainmail rattling", "clothes rustling", "leather creaking" or "metal gear rattling" over keys,
  coins, paper and footsteps; the drops (-24 LUFS, cut to their impact) as a sword, a stick, a rifle or a shield
  "dropped on a stone floor" over a gunshot, a bell and a door slam; the knee as "armor clanking". A first mail take was
  heard as "coins jingling" and a robe as "paper rustling", and a first kneel as "a door slam": each was re-prompted.
  earshot's realness judge then heard every gasp-led line as a real recording (0.97 to 0.99) and two of the hand's
  takes as near-synthetic (0.31, 0.34); they were remade as air moving like a cloak (0.91, 0.62). Prompts for "a gust
  of air through a stone hall" sounded real but were heard as a bell, a door and "a person breathing", so they went.
- **The fallen:** ElevenLabs made wind instead of whispers on three takes, so the souls bed (`bed_souls`) is built
  from the recorded whispers themselves (`make.py built`). They are scattered round a 32 s loop, 60 % reversed so no
  words can be caught, pitched up to three semitones either way, band-passed and put far back in a wrapped stone-hall
  reverb. earshot hears "people whispering" (p 0.80).
- **Music:** `music_v1`, instrumental: the dirge (a 96 s render made seamless into 90 s with a 6 s equal-power
  crossfade) and the three closing cues. Matches now play the adaptive score instead (`web/sound-design/score`); the
  dirge stays the bed of the web app's other scenes, and these closing cues the fallback. earshot hears the dirge as "dark and tense" (0.64) and "sad and melancholic"
  (0.36), and "uplifting" at 0.00.
- **Levels:** files are levelled to EBU R128 targets: pleas −16 LUFS, deaths −17, whispers −22, impacts −17,
  flesh −19, gore −22, footsteps −24 to −26, beds −21 to −28. Clips under a second are measured as a seamless repeat
  of themselves. Every file is at or below −1.3 dBTP as encoded; one that comes back hotter is turned down and
  re-encoded. A `strike` clip is all spike, so the limiter can leave it under its target; it is levelled again
  until the encoded file is on target. Flesh measures −18.7 to −19.6 LUFS, gore −21.9 to −22.4.
- **The mix:** `web/src/audio/audioManager.ts` balances the families for the menus' default settings (Master 65,
  Music 35, Effects 70). It has a voice bus with a synthetic stone-hall reverb, and the beds duck under voices. A
  limiter at the end of the mix keeps anything from clipping at full volume. The wounds:

  | Layer | Level | Send to the wounds' hall (return 0.8) |
  | --- | --- | --- |
  | Flesh | 0.7 × the strike's volume | 1.0 |
  | Blast | 0.7 × min(1.0, the spell's scale) | 0.9 |
  | Gore | 0.45 | 0.6 |

Totals: 1,373 files, 39.4 MB. That is 1,159 voice lines (3,279 s): 535 npc lines (16.8 MB, 1,666 s: 188 whispered, 347
spoken), 484 reactions (12.8 MB, 1.2 to 3.6 s, median 2.7), 72 pleas, 28 death cries, 16 check lines, 12 defeat lines,
10 whispers and 2 opening whispers; 141 effect files (36 of them the hand, the gear and the downfall, 0.42 MB; 18 flesh
and gore; 46 the duel's cues), 68 imported cuts, the dirge, three cues and the souls bed. A match fetches only the two
kingdoms on the board (8.2 to 8.3 MB of voices each, 4.1 to 4.3 MB of it the npc lines). Pleas run 2.2 to 3.4 s, with
their last word by 3.18 s.

## Remaking

```sh
# from the repository root; GAMBIT_WORK is a scratch folder for raw takes
GAMBIT_WORK=/tmp/gambit <earshot venv>/bin/python -I web/sound-design/gambit/tools/make.py voices --only w_p1_a
GAMBIT_WORK=/tmp/gambit <earshot venv>/bin/python -I web/sound-design/gambit/tools/make.py sfx --only hit_r
GAMBIT_WORK=/tmp/gambit <earshot venv>/bin/python -I web/sound-design/gambit/tools/make.py sfx --only flesh_stab_1,flesh_stab_2,flesh_stab_3 --tries 8
GAMBIT_WORK=/tmp/gambit <earshot venv>/bin/python -I web/sound-design/gambit/tools/make.py built
GAMBIT_WORK=/tmp/gambit <earshot venv>/bin/python -I web/sound-design/gambit/tools/make.py voices --prefix kwind_ --roles bark --tries 4
GAMBIT_WORK=/tmp/gambit <earshot venv>/bin/python -I web/sound-design/gambit/tools/make.py voices --roles npc --events shade --tries 3
GAMBIT_WORK=/tmp/gambit <earshot venv>/bin/python -I web/sound-design/gambit/tools/make.py voices --roles npc --events talk --talk enemies --budget 3000
GAMBIT_WORK=/tmp/gambit <earshot venv>/bin/python -I web/sound-design/gambit/tools/make.py build   # the manifest and gambit-npc-lines.ts
GAMBIT_WORK=/tmp/gambit <earshot venv>/bin/python -I web/sound-design/gambit/tools/make.py credits # what the calls cost
npm run test:play
```

- **The key:** the session's network proxy supplies the ElevenLabs key; the tool never reads or writes one.
- **Caching:** raw takes are cached by a hash of their text or prompt, so an edited line is always made afresh.
- **Credits:** every call's cost (its `character-cost` header) goes to `$GAMBIT_WORK/credits.jsonl`; audio tags are not
  charged. The kingdom cast, its reactions, the hand, the gear and the downfall cost 15,001 credits with every retake (text to speech 14,071, sound generation 930).
  The 535 npc lines cost 12,717 credits by the ledger with every retake and rewrite (589 calls); the account's own count
  rose by 13,579 over the work. `--budget` stops a run once its calls have cost that much.
- **Listening reels:** `tools/reel.py <old sounds> <out.mp4>` renders one at the mixer's own gains. It has three
  parts: before, a scripted game after, and the voices of the board. `tools/reel-game.ts` plays a scripted game in three
  acts through the real rules (every chance forced to pass, the voices' floor and each move's moments as the scene has
  them) and `tools/reel.py game <timeline.json> <out.mp4>` renders it with its subtitles; `tools/reel.py voices
  <kingdom> <out.mp4>` plays every line of one kingdom's cast in the hall, captioned; `tools/reel.py npc <kingdom>
  <out.mp4>` plays every recorded npc line of one kingdom as the mixer places it (the dead low-passed in their own
  hall), each conversation as a conversation, the enemy exchanges answered by the next kingdom's voices.

## Rights

The clips were generated for Crownfall with ElevenLabs, through the ElevenLabs account connected to this project's
working environment (a paid Creator plan), under ElevenLabs' terms for generated output. The repository's MIT licence
does not cover them. The imported cuts (the summons' `rite_*` clips and the library spells' `spell_<id>_*` clips) are not
generated: they are cut from recordings their makers gave to the public domain (CC0 1.0), credited with their sources'
hashes in `web/src/assets/audio/gambit/IMPORTED-CREDITS.md`.
