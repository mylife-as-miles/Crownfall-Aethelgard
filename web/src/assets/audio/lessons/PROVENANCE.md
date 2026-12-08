# The lessons' narration: provenance

Every file in this folder is George, the narrator of Crownfall's opening film, reading a step of a lesson
(`shared/lessons/lines.ts`, `<lesson>.<step>`, saved as `<locale>/<lesson>_<step>.mp3`). The game plays them from
`main game/src/lessons/narrator.ts` (desktop and the embedded desktop screens on Quest) and `main-game-vr/src/crownfall-system.ts`
(the Quest menu and village). `index.ts` lists every line that passed, by language.

## How they were made

- Voice: ElevenLabs premade voice **George**, id `JBFqnCBsd6RMkjVDRZzb`, model `eleven_v4`, the First Lesson's settings
  (stability 0.3, similarity boost 0.8, style 0.6, speaker boost on), requested as `mp3_44100_192`. No audio tags.
- Called only through the session's network proxy with the placeholder header `xi-api-key: dummy`; no key was read,
  printed or stored.
- Tool: `../tutorial/tools/make-voice.py --set lessons --budget 15000` (lines from `../tutorial/tools/lessons-json.ts`), in
  voicing order: Welcome and House Ealdholt in all six languages first, then Play setup, the match, Settings,
  Chronicles, Chapters, Showcase. The milestone-2 lessons (Mixed Reality, the hand menu, Online Duel) were left for
  later in that pass: their screens are on other branches.
- The job's cap was 15,000 characters, retakes included; the tool refuses any request that would pass it.
- Date: 20 November 2026.
- A second pass, the same day, under its own cap of 6,000 characters (retakes included; `--budget 20974`, the first
  pass's 14,974 plus 6,000): House Ealdholt's two new Quest steps, walking at life size in the village (`ealdholt.teleport`,
  `ealdholt.comfort`), in all six languages first. In the battle, Settings, Chapters, Chronicles and Showcase were
  already voiced in the first pass and cost nothing. Then the milestone-2 lessons, Mixed Reality, the hand menu and
  Online Duel, in all six languages, ready for when their screens arrive. Every line of this pass passed its first take:
  2,642 characters requested (858 for House Ealdholt's two steps, 1,784 for milestone 2). The account's own character
  counter rose by 1,124 over the pass (it counts this model's characters at its own rate).

## How each take was checked (automatically, before it was kept)

The First Lesson's check (`../tutorial/PROVENANCE.md`): Scribe (`scribe_v1`) transcribes the take and the words must match
(0.85; 0.8 for zh-CN and ja; 0.75 for Nigerian Pidgin with its spelling rule); no clipped samples; trimmed and levelled to
**-19 LUFS** integrated, true peak at most **-1.5 dBTP**; no line longer than 10 s (the First Lesson's lines keep 9 s; the
lessons' lines run to about 100 characters); encoded as 44.1 kHz mono MP3 at 80 kbps.
Rules added for the lessons, applied to takes already made (no new characters): names said in Japanese come back in
katakana (クラウンフォール for Crownfall), and French plural endings are silent (Bataille / Batailles). One Japanese line
(House Ealdholt, Time) was rewritten shorter after its takes ran past 9 s.

A lesson for My Legacy's fallback screen was voiced and then withdrawn at the creator's request (My Legacy is House
Ealdholt): its files were removed, and the characters it used stay counted in `takes.json`'s ledger and in the totals
below. Welcome's My Legacy line was rewritten to describe House Ealdholt and voiced again.

## Characters used

| Language | Characters (every request, retakes included) | Lines voiced | Files |
| --- | --- | --- | --- |
| English (`en`) | 3348 | 46 | 2063 KB |
| Spanish (`es`) | 3501 | 46 | 2138 KB |
| French (`fr`) | 4154 | 46 | 2038 KB |
| Simplified Chinese (`zh-CN`) | 1146 | 46 | 2049 KB |
| Japanese (`ja`) | 1979 | 46 | 2306 KB |
| Nigerian Pidgin (`pcm`) | 3488 | 46 | 2176 KB |

Total: 17616 characters.

## Native review

The Simplified Chinese, Japanese and Nigerian Pidgin lines are the author's own and need a native speaker's review, of the
words and of the reading (George is an English voice; his Pidgin is read with an English accent). Passing the transcript
check proves the words are said, not that they sound native. Where Scribe wrote other Japanese words (a homophone, or
perhaps a misreading), the take deserves a listen: 等身大 heard as 同心台 and 離せば as 話せば (`ealdholt.teleport`), 盤 as バン or パン
(`mixed-reality.table`, `mixed-reality.place`), and 指先 as 実践 (`hand-menu.choose`). A language or a line can be dropped from `index.ts`: the
lesson then speaks it in English under the player's own captions, or shows the caption alone.

## Every line, as said and as heard

### English (`en/`)

| Line | Said | Heard by Scribe | Match | Length | LUFS / dBTP |
| --- | --- | --- | --- | --- | --- |
| `welcome.home` | Welcome to the hall of Crownfall. Begin at Home, where your house is kept. | Welcome to the Hall of Crownfall. Begin at home where your house is kept | 1.00 | 5.43 s | -19.6 / -2.8 |
| `welcome.legacy` | My Legacy is House Ealdholt: watch your village unseen, bend time and weather, follow its people. | My legacy is House Eldholt. Watch your village unseen. Bend time and weather. Follow its people | 0.94 | 8.52 s | -19.9 / -2.8 |
| `welcome.play` | On Play, battles begin: against the computer, against a friend, or in the story's Chapters. | On play, battles begin against the computer, against a friend, or in the story's chapters. | 1.00 | 6.92 s | -19.9 / -2.6 |
| `welcome.settings` | Showcase lets you watch the board come alive. Settings keeps your language, comfort and sound. | Showcase lets you watch the board come alive. Settings keeps your language, comfort, and sound | 1.00 | 6.74 s | -19.7 / -2.6 |
| `welcome.lessons` | In General, every lesson waits, whenever you want to hear one again. | In general, every lesson waits whenever you want to hear one again. | 1.00 | 4.65 s | -19.8 / -2.8 |
| `ealdholt.time` | You watch over Ealdholt, unseen. Time is yours: hasten the day, or let it rest. | You watch over Eldholt, unseen. Time is yours. Hasten the day or let it rest. | 0.93 | 7.34 s | -19.9 / -2.6 |
| `ealdholt.weather` | The sky answers you as well. Call rain, a storm, or clear light. | The sky answers you as well. Call rain, a storm, or clear light. | 1.00 | 5.62 s | -19.5 / -2.9 |
| `ealdholt.follow` | Choose one of your people, and follow them through their day. | Choose one of your people and follow them through their day | 1.00 | 3.66 s | -19.5 / -2.7 |
| `ealdholt.overview` | Open Views and choose Overview, to look down on the whole village. | Open Views and choose Overview to look down on the whole village. | 1.00 | 5.12 s | -19.6 / -2.7 |
| `ealdholt.eagle` | Take wing as the eagle and fly where you will. Then return to your watch. | Take wing as the eagle and fly where you will. Then return to your watch. | 1.00 | 5.93 s | -19.8 / -2.7 |
| `ealdholt.map` | And the great map shows you all the land at once. | And the great map shows you all the land at once | 1.00 | 3.42 s | -19.6 / -3.5 |
| `ealdholt.tray` | Your tray rests beside your hand. Every power over the village is there. | Your tray rests beside your hand. Every power over the village is there | 1.00 | 5.36 s | -19.6 / -2.8 |
| `ealdholt.eagle-seat` | Choose Eagle, to watch from on high. | Choose Eagle to watch from on high | 1.00 | 3.34 s | -19.7 / -3.0 |
| `ealdholt.perch` | Pick a perch: the village, the western fort, the temple, the riverside, or the whole land. | Pick a perch: the village, the western fort, the temple, the riverside, or the whole land | 1.00 | 7.05 s | -19.4 / -2.8 |
| `play-setup.field` | Every battle needs a field. Choose where yours is fought. | Every battle needs a field. Choose where yours is fought | 1.00 | 4.31 s | -19.5 / -2.9 |
| `play-setup.clock` | Set a clock for a quick battle, or leave it untimed. | Set a clock for a quick battle or leave it untimed. | 1.00 | 3.92 s | -19.8 / -2.9 |
| `play-setup.computer` | Choose how hard the computer fights. | Choose how hard the computer fights. | 1.00 | 2.85 s | -19.5 / -2.9 |
| `play-setup.rival` | Then choose the kingdom you will face. | Then choose the kingdom you will face | 1.00 | 2.77 s | -19.8 / -3.0 |
| `play-setup.armies` | In a Local Duel, each player leads a kingdom of their own. | In a local duel, each player leads a kingdom of their own. | 1.00 | 4.08 s | -19.4 / -3.1 |
| `play-setup.start` | When all is set, begin. New to the board? The First Lesson waits on Play. | When all is set, begin. New to the board? The first lesson waits on play | 1.00 | 6.01 s | -19.5 / -3.4 |
| `match.view` | Turn the world, and see the field from any side. | Turn the world, and see the field from any side | 1.00 | 3.79 s | -19.5 / -2.8 |
| `match.move` | Make your move. When two pieces meet, they duel, with steel and spells. | Make your move. When two pieces meet, they duel with steel and spells. | 1.00 | 6.43 s | -19.6 / -2.7 |
| `match.flip` | Flip the board, to stand on the other side. | Flip the board to stand on the other side. | 1.00 | 3.13 s | -19.4 / -2.6 |
| `match.pause` | Pause whenever you need: settings, a fresh start, or the way out. | Pause whenever you need. Settings, a fresh start or the way out | 1.00 | 5.98 s | -19.6 / -2.9 |
| `match.replays` | Every battle is kept. Watch it again in Showcase, under Match Replays. | Every battle is kept. Watch it again in Showcase under Match Replays. | 1.00 | 5.72 s | -19.6 / -2.8 |
| `settings.general` | Open General: your language and every lesson are there. | Open General. Your language and every lesson are there | 1.00 | 4.34 s | -19.5 / -2.9 |
| `settings.language` | Choose your language. The menus, the captions and my voice will follow. | Choose your language. The menus, the captions, and my voice will follow | 1.00 | 5.15 s | -19.6 / -2.5 |
| `settings.back` | Comfort and sound wait on the other pages, whenever you need them. | Comfort and sound wait on the other pages whenever you need them. | 1.00 | 4.57 s | -19.8 / -2.7 |
| `chronicles.eras` | The Chronicles keep this land's history. Move along the eras. | The chronicles keep this land's history. Move along the eras | 1.00 | 4.60 s | -19.6 / -2.9 |
| `chronicles.record` | Open a record, to read what happened there. | Open a record to read what happened there | 1.00 | 3.19 s | -19.5 / -2.8 |
| `chronicles.back` | Leave when you wish. The history will wait for you. | Leave when you wish. The history will wait for you. | 1.00 | 3.45 s | -19.5 / -2.7 |
| `chapters.prologue` | The story is told in chapters. It begins with the Prologue. | The story is told in chapters. It begins with the prologue. | 1.00 | 4.54 s | -19.7 / -2.5 |
| `chapters.back` | Watch it, and the next chapter opens. Come back whenever you wish. | Watch it and the next chapter opens. Come back whenever you wish | 1.00 | 4.75 s | -20.1 / -2.5 |
| `showcase.choose` | Showcase is for watching: AI battles, the arenas, and your saved replays. | Showcase is for watching AI battles, the arenas, and your saved replays. | 1.00 | 5.64 s | -19.8 / -2.7 |
| `showcase.open` | Open one to begin. | Open one to begin. | 1.00 | 2.09 s | -19.6 / -2.9 |
| `ealdholt.teleport` | Stand among your people at full size. Point where you would go, and let go to arrive. | Stand among your people at full size. Point where you would go and let go to arrive | 1.00 | 6.53 s | -19.4 / -2.7 |
| `ealdholt.comfort` | Turn, and the edges of your view darken to keep you steady. The tray holds these choices. | Turn, and the edges of your view darken to keep you steady. The tray holds these choices. | 1.00 | 6.69 s | -19.7 / -2.6 |
| `mixed-reality.enter` | Bring the battle into your own room. | Bring the battle into your own room. | 1.00 | 2.90 s | -19.4 / -3.2 |
| `mixed-reality.table` | Look at a table, and let the board find it. | Look at a table and let the board find it. | 1.00 | 3.37 s | -19.6 / -2.7 |
| `mixed-reality.place` | Set the board down where you want it. | Set the board down where you want it | 1.00 | 2.43 s | -19.8 / -2.8 |
| `hand-menu.palm` | Turn your palm toward you, and your menu opens in your hand. | Turn your palm toward you and your menu opens in your hand. | 1.00 | 4.08 s | -19.6 / -2.8 |
| `hand-menu.choose` | Touch a choice with a fingertip. | Touch a choice with a fingertip. | 1.00 | 2.33 s | -19.6 / -2.9 |
| `hand-menu.close` | Turn your hand away, and it closes. | Turn your hand away and it closes | 1.00 | 2.82 s | -19.6 / -2.8 |
| `online-duel.create` | To play a friend far away, create a room. | To play a friend far away, create a room. | 1.00 | 3.50 s | -19.4 / -3.0 |
| `online-duel.share` | Share its code with them. | Share its code with them | 1.00 | 1.85 s | -19.4 / -3.3 |
| `online-duel.join` | Or enter a friend's code, to join their room. | Or enter a friend's code to join their room | 1.00 | 3.19 s | -19.6 / -2.9 |

### Spanish (`es/`)

| Line | Said | Heard by Scribe | Match | Length | LUFS / dBTP |
| --- | --- | --- | --- | --- | --- |
| `welcome.home` | Bienvenido a la sala de Crownfall. Empieza por Inicio, donde se guarda tu casa. | Bienvenido a la sala de Crownfall. Empieza por Inicio, donde se guarda tu casa. | 1.00 | 5.83 s | -19.6 / -2.8 |
| `welcome.legacy` | Mi legado es House Ealdholt: vela por tu aldea sin ser visto, domina su tiempo y su clima, sigue a su gente. | Mi legado es House Eldhold. Vela por tu aldea sin ser visto. Domina su tiempo y su clima. Sigue a su gente | 0.95 | 8.70 s | -19.6 / -2.9 |
| `welcome.play` | En Jugar empiezan las batallas: contra el ordenador, contra un amigo o en los Capítulos de la historia. | En jugar empiezan las batallas contra el ordenador, contra un amigo o en los capítulos de la historia | 1.00 | 6.84 s | -19.6 / -2.9 |
| `welcome.settings` | Exhibición te deja ver cómo cobra vida el tablero. Ajustes guarda tu idioma, tu comodidad y el sonido. | Exhibición te deja ver cómo cobra vida el tablero. Ajustes guarda tu idioma, tu comodidad y el sonido | 1.00 | 7.52 s | -19.5 / -2.9 |
| `welcome.lessons` | En General esperan todas las lecciones, siempre que quieras volver a oír una. | En general, esperan todas las lecciones, siempre que quieras volver a oír una | 1.00 | 5.25 s | -19.5 / -2.3 |
| `ealdholt.time` | Velas por Ealdholt sin ser visto. El tiempo es tuyo: apresura el día o déjalo reposar. | Velas por Eldhold sin ser visto. El tiempo es tuyo. Apresura el día o déjalo reposar | 0.94 | 6.74 s | -19.6 / -2.5 |
| `ealdholt.weather` | El cielo también te responde. Llama a la lluvia, a la tormenta o a la luz clara. | El cielo también te responde. Llama a la lluvia, a la tormenta o a la luz clara | 1.00 | 6.17 s | -19.6 / -2.4 |
| `ealdholt.follow` | Elige a uno de los tuyos y síguelo a lo largo de su día. | Elige a uno de los tuyos y síguelo a lo largo de su día | 1.00 | 3.92 s | -19.6 / -2.8 |
| `ealdholt.overview` | Abre Views y elige Overview para contemplar toda la aldea desde lo alto. | Abre Views y elige Overview para contemplar toda la aldea desde lo alto. | 1.00 | 5.75 s | -19.6 / -2.7 |
| `ealdholt.eagle` | Alza el vuelo como el águila y vuela adonde quieras. Después, vuelve a tu vigilia. | Alza el vuelo como el águila y vuela a donde quieras. Después, vuelve a tu vigilia | 0.90 | 6.01 s | -19.8 / -2.7 |
| `ealdholt.map` | Y el gran mapa te muestra toda la tierra de una vez. | Y el gran mapa te muestra toda la Tierra de una vez | 1.00 | 3.74 s | -19.6 / -2.7 |
| `ealdholt.tray` | Tu bandeja descansa junto a tu mano. Todo tu poder sobre la aldea está ahí. | Tu bandeja descansa junto a tu mano. Todo tu poder sobre la aldea está ahí | 1.00 | 5.90 s | -19.5 / -2.7 |
| `ealdholt.eagle-seat` | Elige Eagle para observar desde lo alto. | Elige Eagle para observar desde lo alto | 1.00 | 3.29 s | -19.7 / -2.8 |
| `ealdholt.perch` | Elige una atalaya: la aldea, el fuerte del oeste, el templo, la ribera o toda la tierra. | Elige una atalaya: la aldea, el fuerte del oeste, el templo, la ribera o toda la tierra | 1.00 | 7.99 s | -19.6 / -2.7 |
| `play-setup.field` | Toda batalla necesita un campo. Elige dónde se librará la tuya. | Toda batalla necesita un campo. Elige dónde se librará la tuya | 1.00 | 4.81 s | -19.5 / -2.8 |
| `play-setup.clock` | Pon un reloj para una batalla rápida, o déjala sin tiempo. | Pon un reloj para una batalla rápida o déjala sin tiempo | 1.00 | 4.23 s | -19.4 / -2.9 |
| `play-setup.computer` | Elige con cuánta fuerza lucha el ordenador. | Elige con cuánta fuerza lucha el ordenador | 1.00 | 3.47 s | -19.6 / -2.8 |
| `play-setup.rival` | Luego elige el reino al que te enfrentarás. | Luego elige el reino al que te enfrentarás | 1.00 | 3.21 s | -19.4 / -3.0 |
| `play-setup.armies` | En un Duelo local, cada jugador dirige su propio reino. | En un duelo local, cada jugador dirige su propio reino. | 1.00 | 4.18 s | -19.4 / -2.9 |
| `play-setup.start` | Cuando todo esté listo, empieza. ¿Nuevo en el tablero? La primera lección te espera en Jugar. | Cuando todo esté listo, empieza. ¿Nuevo en el tablero? La primera lección te espera en jugar | 1.00 | 6.63 s | -19.6 / -2.8 |
| `match.view` | Gira el mundo y mira el campo desde cualquier lado. | Gira el mundo y mira el campo desde cualquier lado | 1.00 | 3.92 s | -19.5 / -3.0 |
| `match.move` | Haz tu jugada. Cuando dos piezas se encuentran, se baten con acero y hechizos. | Haz tu jugada. Cuando dos piezas se encuentran, se baten con acero y hechizos | 1.00 | 5.80 s | -19.7 / -2.8 |
| `match.flip` | Gira el tablero para ponerte del otro lado. | Gira el tablero para ponerte del otro lado | 1.00 | 3.00 s | -19.4 / -4.1 |
| `match.pause` | Pausa cuando lo necesites: ajustes, empezar de nuevo o la salida. | Pausa cuando lo necesites. Ajustes, empezar de nuevo o la salida | 1.00 | 5.36 s | -19.7 / -2.8 |
| `match.replays` | Cada batalla se guarda. Vuelve a verla en Exhibición, en Repeticiones. | Cada batalla se guarda. Vuelve a verla en exhibición, en repeticiones | 1.00 | 5.22 s | -19.5 / -3.0 |
| `settings.general` | Abre General: tu idioma y todas las lecciones están ahí. | Abre General. Tu idioma y todas las lecciones están ahí | 1.00 | 4.31 s | -19.5 / -2.8 |
| `settings.language` | Elige tu idioma. Los menús, los subtítulos y mi voz te seguirán. | Elige tu idioma. Los menús, los subtítulos y mi voz te seguirán | 1.00 | 5.36 s | -19.6 / -2.8 |
| `settings.back` | La comodidad y el sonido esperan en las otras páginas, cuando los necesites. | La comodidad y el sonido esperan en las otras páginas cuando los necesites | 1.00 | 5.17 s | -19.5 / -2.9 |
| `chronicles.eras` | Las Crónicas guardan la historia de esta tierra. Recorre las eras. | Las crónicas guardan la historia de esta tierra. Recorre las eras | 1.00 | 5.15 s | -19.6 / -2.8 |
| `chronicles.record` | Abre un registro para leer lo que ocurrió allí. | Abre un registro para leer lo que ocurrió allí | 1.00 | 3.16 s | -19.6 / -2.9 |
| `chronicles.back` | Sal cuando quieras. La historia te esperará. | Sal cuando quieras. La historia te esperará | 1.00 | 3.40 s | -19.9 / -2.9 |
| `chapters.prologue` | La historia se cuenta en capítulos. Empieza con el prólogo. | La historia se cuenta en capítulos. Empieza con el prólogo | 1.00 | 4.36 s | -19.7 / -2.8 |
| `chapters.back` | Mírala y se abrirá el siguiente capítulo. Vuelve cuando quieras. | Mírala y se abrirá el siguiente capítulo. Vuelve cuando quieras | 1.00 | 4.54 s | -19.7 / -2.9 |
| `showcase.choose` | Exhibición es para mirar: batallas de IA, las arenas y tus repeticiones guardadas. | Exhibición es para mirar batallas de IA, las arenas y tus repeticiones guardadas | 1.00 | 6.32 s | -19.6 / -2.4 |
| `showcase.open` | Abre una para empezar. | Abre una para empezar | 1.00 | 2.14 s | -19.7 / -2.9 |
| `ealdholt.teleport` | Camina entre tu gente a tamaño real. Señala adónde quieres ir y suelta para llegar. | Camina entre tu gente a tamaño real. Señala a dónde quieres ir y suelta para llegar | 0.90 | 6.09 s | -19.5 / -2.8 |
| `ealdholt.comfort` | Al girar, los bordes de tu vista se oscurecen para darte firmeza. La bandeja guarda estas opciones. | Al girar, los bordes de tu vista se oscurecen para darte firmeza. La bandeja guarda estas opciones | 1.00 | 7.21 s | -19.9 / -2.7 |
| `mixed-reality.enter` | Trae la batalla a tu propia habitación. | Trae la batalla a tu propia habitación | 1.00 | 2.82 s | -19.8 / -2.9 |
| `mixed-reality.table` | Mira una mesa y deja que el tablero la encuentre. | Mira una mesa y deja que el tablero la encuentre | 1.00 | 3.29 s | -19.4 / -3.1 |
| `mixed-reality.place` | Deja el tablero donde lo quieras. | Deja el tablero donde lo quieras | 1.00 | 2.48 s | -19.7 / -3.2 |
| `hand-menu.palm` | Vuelve la palma hacia ti, y tu menú se abrirá en tu mano. | Vuelve la palma hacia ti y tu menú se abrirá en tu mano | 1.00 | 3.97 s | -19.5 / -2.8 |
| `hand-menu.choose` | Toca una opción con la punta del dedo. | Toca una opción con la punta del dedo | 1.00 | 2.74 s | -19.4 / -4.0 |
| `hand-menu.close` | Aparta la mano, y se cerrará. | Aparta la mano y se cerrará | 1.00 | 2.46 s | -19.6 / -2.8 |
| `online-duel.create` | Para jugar con un amigo lejano, crea una sala. | Para jugar con un amigo lejano, crea una sala | 1.00 | 3.55 s | -19.5 / -2.9 |
| `online-duel.share` | Comparte su código con él. | Comparte su código con él | 1.00 | 2.01 s | -19.5 / -2.7 |
| `online-duel.join` | O escribe el código de un amigo para unirte a su sala. | O escribe el código de un amigo para unirte a su sala | 1.00 | 3.71 s | -19.4 / -3.2 |

### French (`fr/`)

| Line | Said | Heard by Scribe | Match | Length | LUFS / dBTP |
| --- | --- | --- | --- | --- | --- |
| `welcome.home` | Bienvenue dans la grande salle de Crownfall. Commencez par Accueil, où votre maison est gardée. | Bienvenue dans la grande salle de Crownfall. Commencez par Accueil où votre maison est gardée. | 1.00 | 6.01 s | -19.6 / -2.6 |
| `welcome.legacy` | Mon héritage, c’est House Ealdholt : veillez sur votre village sans être vu, réglez son temps, son ciel, suivez ses gens. | Mon héritage, c'est House Eldhold. Veillez sur votre village sans être vu. Réglez son temps, son ciel, suivez ses gens | 0.95 | 8.78 s | -19.6 / -2.6 |
| `welcome.play` | Dans Jouer, les batailles commencent : contre l’ordinateur, contre un ami, ou dans les Chapitres de l’histoire. | Dans Jouer, les batailles commencent contre l'ordinateur, contre un ami ou dans les chapitres de l'histoire | 1.00 | 6.87 s | -19.6 / -2.6 |
| `welcome.settings` | La Vitrine vous montre l’échiquier prendre vie. Les Paramètres gardent votre langue, votre confort et le son. | La vitrine vous montre l'échiquier prendre vie. Les paramètres gardent votre langue, votre confort et le son | 1.00 | 7.11 s | -19.7 / -2.8 |
| `welcome.lessons` | Dans Général, chaque leçon vous attend, dès que vous voulez la réentendre. | Dans Général, chaque leçon vous attend dès que vous voulez la réentendre | 1.00 | 4.65 s | -19.5 / -2.9 |
| `ealdholt.time` | Vous veillez sur Ealdholt sans être vu. Le temps est à vous : pressez le jour, ou laissez-le reposer. | Vous veillez sur Eldhold sans être vu. Le temps est à vous. Pressez le jour ou laissez-le reposer | 0.95 | 6.95 s | -19.5 / -2.8 |
| `ealdholt.weather` | Le ciel vous répond aussi. Appelez la pluie, l’orage, ou une lumière claire. | Le ciel vous répond aussi. Appelez la pluie, l'orage ou une lumière claire | 1.00 | 5.56 s | -19.5 / -2.6 |
| `ealdholt.follow` | Choisissez l’un des vôtres, et suivez-le au fil de sa journée. | Choisissez l'un des vôtres et suivez-le au fil de sa journée | 1.00 | 3.92 s | -19.3 / -2.7 |
| `ealdholt.overview` | Ouvrez Views et choisissez Overview, pour contempler tout le village d’en haut. | Ouvrez Views et choisissez Overview pour contempler tout le village d'en haut. | 1.00 | 5.38 s | -19.3 / -2.9 |
| `ealdholt.eagle` | Prenez votre envol en aigle et volez où bon vous semble. Puis revenez à votre veille. | Prenez votre envol en aigle et volez où bon vous semble. Puis revenez à votre veille | 1.00 | 5.54 s | -19.6 / -2.9 |
| `ealdholt.map` | Et la grande carte vous montre toutes les terres d’un seul regard. | Et la grande carte vous montre toutes les terres d'un seul regard | 1.00 | 3.97 s | -19.6 / -2.8 |
| `ealdholt.tray` | Votre plateau repose près de votre main. Tout votre pouvoir sur le village s’y trouve. | Votre plateau repose près de votre main. Tout votre pouvoir sur le village s'y trouve | 1.00 | 5.41 s | -19.5 / -2.6 |
| `ealdholt.eagle-seat` | Choisissez Eagle, pour veiller depuis les hauteurs. | Choisissez Eagle pour veiller depuis les hauteurs | 1.00 | 3.42 s | -19.5 / -2.7 |
| `ealdholt.perch` | Choisissez un perchoir : le village, le fort de l’ouest, le temple, la rive, ou toutes les terres. | Choisissez un perchoir : le village, le fort de l'ouest, le temple, la rive ou toutes les terres. | 1.00 | 7.42 s | -19.6 / -2.8 |
| `play-setup.field` | Toute bataille a besoin d’un champ. Choisissez où la vôtre aura lieu. | Toute bataille a besoin d'un champ. Choisissez où la vôtre aura lieu | 1.00 | 4.47 s | -19.4 / -3.5 |
| `play-setup.clock` | Réglez une pendule pour une bataille rapide, ou jouez sans limite. | Régler une pendule pour une bataille rapide ou jouer sans limite | 1.00 | 4.52 s | -19.7 / -2.6 |
| `play-setup.computer` | Choisissez avec quelle force l’ordinateur se bat. | Choisissez avec quelle force l'ordinateur se bat | 1.00 | 3.24 s | -19.5 / -2.9 |
| `play-setup.rival` | Puis choisissez le royaume que vous affronterez. | Puis choisissez le royaume que vous affronterez | 1.00 | 2.79 s | -19.4 / -2.8 |
| `play-setup.armies` | Dans un Duel local, chaque joueur mène son propre royaume. | Dans un duel local, chaque joueur mène son propre royaume | 1.00 | 4.34 s | -19.5 / -2.9 |
| `play-setup.start` | Quand tout est prêt, commencez. Nouveau sur l’échiquier ? La première leçon vous attend dans Jouer. | Quand tout est prêt, commencez. Nouveau sur l'échiquier ? La première leçon vous attend dans Jouer | 1.00 | 6.03 s | -19.5 / -2.8 |
| `match.view` | Tournez le monde, et voyez le champ sous tous les angles. | Tournez le monde et voyez le champ sous tous les angles | 1.00 | 3.79 s | -19.6 / -3.4 |
| `match.move` | Jouez votre coup. Quand deux pièces se rencontrent, elles s’affrontent, par l’acier et les sorts. | Jouez votre coup. Quand deux pièces se rencontrent, elles s'affrontent par l'acier et les sorts | 1.00 | 6.45 s | -19.6 / -2.7 |
| `match.flip` | Retournez l’échiquier, pour passer de l’autre côté. | Retournez l'échiquier pour passer de l'autre côté | 1.00 | 3.03 s | -19.6 / -2.8 |
| `match.pause` | Mettez en pause quand vous voulez : réglages, nouveau départ, ou la sortie. | Mettez en pause quand vous voulez. Réglage, nouveau départ ou la sortie | 0.92 | 5.36 s | -19.6 / -2.9 |
| `match.replays` | Chaque bataille est gardée. Revoyez-la dans la Vitrine, sous Rediffusions. | Chaque bataille est gardée. Revoyez-la dans la vitrine sous rediffusion | 0.91 | 4.65 s | -19.6 / -2.9 |
| `settings.general` | Ouvrez Général : votre langue et toutes les leçons s’y trouvent. | Ouvrez Général. Votre langue et toutes les leçons s'y trouvent | 1.00 | 4.13 s | -19.5 / -2.8 |
| `settings.language` | Choisissez votre langue. Les menus, les sous-titres et ma voix suivront. | Choisisez votre langue. Les menus, les sous-titres et ma voix suivront | 0.92 | 4.65 s | -19.4 / -2.7 |
| `settings.back` | Le confort et le son vous attendent dans les autres pages, quand il le faut. | Le confort et le son vous attendent dans les autres pages quand il le faut | 1.00 | 4.28 s | -19.7 / -2.8 |
| `chronicles.eras` | Les Chroniques gardent l’histoire de ces terres. Parcourez les époques. | Les chroniques gardent l'histoire de ces terres. Parcourez les époques | 1.00 | 4.54 s | -19.7 / -2.6 |
| `chronicles.record` | Ouvrez un récit, pour lire ce qui s’y est passé. | Ouvrez un récit pour lire ce qui s'y est passé | 1.00 | 3.06 s | -19.4 / -3.8 |
| `chronicles.back` | Partez quand vous voulez. L’histoire vous attendra. | Partez quand vous voulez, l'histoire vous attendra | 1.00 | 3.00 s | -19.4 / -2.9 |
| `chapters.prologue` | L’histoire se raconte en chapitres. Elle commence par le prologue. | L'histoire se raconte en chapitres. Elle commence par le prologue | 1.00 | 4.05 s | -19.6 / -2.9 |
| `chapters.back` | Regardez-le, et le chapitre suivant s’ouvre. Revenez quand vous voulez. | Regardez-le et le chapitre suivant s'ouvre. Revenez quand vous voulez | 1.00 | 4.34 s | -19.7 / -2.7 |
| `showcase.choose` | La Vitrine, c’est pour regarder : batailles d’IA, arènes, et vos rediffusions. | La vitrine, c'est pour regarder Bataille d'IA, Arène et vos rediffusions | 1.00 | 5.54 s | -19.7 / -2.8 |
| `showcase.open` | Ouvrez-en une pour commencer. | Ouvrez-en une pour commencer | 1.00 | 2.33 s | -19.4 / -4.8 |
| `ealdholt.teleport` | Tenez-vous parmi vos gens, en grandeur réelle. Visez où aller, puis relâchez pour y être. | Tenez-vous parmi vos gens en grandeur réelle. Visez où aller, puis relâchez pour y être | 1.00 | 6.40 s | -19.4 / -2.9 |
| `ealdholt.comfort` | Tournez : les bords de votre vue s’assombrissent pour vous garder stable. Le plateau garde ces choix. | Tournez. Les bords de votre vue s'assombrissent pour vous garder stable. Le plateau garde ses choix | 0.94 | 6.37 s | -19.6 / -2.4 |
| `mixed-reality.enter` | Faites entrer la bataille dans votre pièce. | Faites entrer la bataille dans votre pièce | 1.00 | 2.38 s | -19.5 / -3.1 |
| `mixed-reality.table` | Regardez une table, et laissez l’échiquier la trouver. | Regardez une table et laissez l'échiquier la trouver | 1.00 | 3.27 s | -19.5 / -2.9 |
| `mixed-reality.place` | Posez l’échiquier où vous le souhaitez. | Posez l'échiquier où vous le souhaitez | 1.00 | 2.27 s | -19.4 / -2.8 |
| `hand-menu.palm` | Tournez votre paume vers vous, et votre menu s’ouvre dans votre main. | Tournez votre paume vers vous et votre menu s'ouvre dans votre main | 1.00 | 4.15 s | -19.6 / -2.7 |
| `hand-menu.choose` | Touchez un choix du bout du doigt. | Touchez un choix du bout du doigt | 1.00 | 2.27 s | -19.4 / -4.0 |
| `hand-menu.close` | Détournez la main, et il se ferme. | Détournez la main et il se ferme | 1.00 | 2.51 s | -19.5 / -2.9 |
| `online-duel.create` | Pour jouer avec un ami lointain, créez un salon. | Pour jouer avec un ami lointain, créez un salon | 1.00 | 3.27 s | -19.6 / -5.8 |
| `online-duel.share` | Partagez-lui son code. | Partagez-lui son code | 1.00 | 1.65 s | -19.6 / -2.9 |
| `online-duel.join` | Ou saisissez le code d’un ami, pour rejoindre son salon. | Ou saisissez le code d'un ami pour rejoindre son salon | 1.00 | 3.42 s | -19.4 / -3.8 |

### Simplified Chinese (`zh-CN/`)

| Line | Said | Heard by Scribe | Match | Length | LUFS / dBTP |
| --- | --- | --- | --- | --- | --- |
| `welcome.home` | 欢迎来到 Crownfall 的大厅。从“主页”开始，那里守护着你的家族。 | 欢迎来到 Crownfall 的大厅，从主页开始，那里守护着你的家族。 | 1.00 | 6.03 s | -19.7 / -2.8 |
| `welcome.legacy` | “我的传承”就是 House Ealdholt：暗中守望你的村庄，掌控时间与天气，跟随村民的一天。 | 我的传承就是 House Aeldholt，暗中守望你的村庄，掌控时间与天气，跟随村民的一天。 | 0.98 | 8.78 s | -19.6 / -2.7 |
| `welcome.play` | 在“开始游戏”里展开战斗：对战电脑、对战朋友，或进入故事的章节。 | 在开始游戏里展开战斗，对战电脑，对战朋友或进入故事的章节。 | 1.00 | 6.79 s | -19.5 / -2.9 |
| `welcome.settings` | “展示”让你看到棋盘焕发生机。“设置”里有语言、舒适度与声音。 | 展示让你看到棋盘焕发生机。设置里有语言、舒适度与声音。 | 1.00 | 7.13 s | -19.6 / -2.9 |
| `welcome.lessons` | 在“常规”里，每一课都在等你，随时可以重听。 | 在常规里每一课都在等你，随时可以重听。 | 1.00 | 4.39 s | -19.5 / -2.9 |
| `ealdholt.time` | 你在暗中守望 Ealdholt。时间由你掌控：让白昼加快，或让它停歇。 | 你在暗中守望Eldholt，时间由你掌控，让白昼加快或让它停歇。 | 0.98 | 7.03 s | -19.8 / -2.6 |
| `ealdholt.weather` | 天空也听从你。唤来细雨、风暴，或明朗的天光。 | 天空也听从你，换来细雨、风暴或明朗的天光。 | 0.94 | 5.77 s | -19.6 / -2.8 |
| `ealdholt.follow` | 选择一位村民，跟随他度过这一天。 | 选择一位村民跟随他度过这一天。 | 1.00 | 3.55 s | -19.7 / -2.7 |
| `ealdholt.overview` | 打开 Views，选择 Overview，俯瞰整个村庄。 | 打开Views，选择Overview，俯瞰整个村庄。 | 1.00 | 4.83 s | -19.5 / -2.7 |
| `ealdholt.eagle` | 化身为鹰，展翅飞向任何地方。然后回到你的守望。 | 化身为鹰，展翅飞向任何地方，然后回到你的守望 | 1.00 | 5.51 s | -19.6 / -2.8 |
| `ealdholt.map` | 而大地图让你一眼看尽整片土地。 | 而大地图让你一眼看尽整片土地。 | 1.00 | 3.74 s | -19.9 / -2.8 |
| `ealdholt.tray` | 托盘就在你手边。你掌控村庄的一切力量都在这里。 | 托盘就在你手边，你掌控村庄的一切力量都在这里。 | 1.00 | 5.25 s | -19.7 / -2.8 |
| `ealdholt.eagle-seat` | 选择 Eagle，从高处守望。 | 选择Eagle，从高处守望。 | 1.00 | 3.32 s | -19.6 / -2.8 |
| `ealdholt.perch` | 选一处栖所：村庄、西边的要塞、神庙、河畔，或整片土地。 | 选一处栖所，村庄，溪边的要塞，神庙，河畔或整片土地。 | 0.95 | 6.92 s | -19.6 / -2.7 |
| `play-setup.field` | 每场战斗都需要战场。选择你的战场。 | 每场战斗都需要战场，选择你的战场。 | 1.00 | 4.10 s | -19.6 / -2.8 |
| `play-setup.clock` | 设定计时来一场快棋，或者不限时。 | 设定计时来一场快棋，或者不限时 | 1.00 | 4.18 s | -19.5 / -2.8 |
| `play-setup.computer` | 选择电脑的强度。 | 选择电脑的强度。 | 1.00 | 2.04 s | -19.5 / -3.0 |
| `play-setup.rival` | 然后选择你要面对的王国。 | 然后选择你要面对的王国。 | 1.00 | 2.77 s | -19.5 / -2.9 |
| `play-setup.armies` | 在本地对战中，每位玩家各自率领一个王国。 | 在本地对战中，每位玩家各自率领一个王国 | 1.00 | 4.47 s | -19.5 / -3.0 |
| `play-setup.start` | 一切就绪，便开始吧。初次接触棋盘？第一课就在“开始游戏”里等你。 | 一切就绪，便开始吧！初次接触棋盘，第一课就在开始游戏里等你。 | 1.00 | 6.61 s | -19.4 / -2.7 |
| `match.view` | 转动世界，从任何一侧观看战场。 | 转动世界，从任何一侧观看战场。 | 1.00 | 3.97 s | -19.5 / -2.9 |
| `match.move` | 走出你的一步。两枚棋子相遇，便以刀剑与法术决斗。 | 走出你的一步。两枚棋子相遇，便以刀剑与法术决斗。 | 1.00 | 5.93 s | -19.5 / -2.8 |
| `match.flip` | 翻转棋盘，站到另一边。 | 翻转棋盘，站到另一边。 | 1.00 | 2.61 s | -19.6 / -2.5 |
| `match.pause` | 随时可以暂停：设置、重新开始，或离开。 | 随时可以暂停、设置、重新开始或离开。 | 1.00 | 4.73 s | -19.6 / -2.8 |
| `match.replays` | 每场战斗都会保存。在“展示”的“对局回放”里重看。 | 每场战斗都会保存，在展示的对局回放里重看。 | 1.00 | 5.75 s | -19.8 / -2.8 |
| `settings.general` | 打开“常规”：语言和所有课程都在这里。 | 打开常规，语言和所有课程都在这里。 | 1.00 | 4.31 s | -19.4 / -2.8 |
| `settings.language` | 选择你的语言。菜单、字幕和我的声音都会随之改变。 | 选择你的语言，菜单、字幕和我的声音都会随之改变。 | 1.00 | 5.51 s | -19.5 / -2.9 |
| `settings.back` | 舒适度与声音在其他页面，随时可用。 | 舒适度与声音在其他页面随时可用 | 1.00 | 3.92 s | -19.4 / -3.4 |
| `chronicles.eras` | 编年史记载着这片土地的历史。沿着各个时代前行。 | 编年史记载着这片土地的历史，沿着各个时代前行 | 1.00 | 5.36 s | -19.5 / -2.7 |
| `chronicles.record` | 打开一则记录，读一读那里发生的事。 | 打开一则记录，读一读那里发生的事。 | 1.00 | 3.53 s | -19.5 / -2.8 |
| `chronicles.back` | 想离开时就离开，历史会等着你。 | 想离开时就离开，历史会等着你。 | 1.00 | 3.84 s | -19.5 / -2.6 |
| `chapters.prologue` | 故事分章讲述，从序章开始。 | 故事分章讲述，从序章开始 | 1.00 | 3.37 s | -19.5 / -2.8 |
| `chapters.back` | 看完它，下一章便会开启。随时回来。 | 看完它下一章便会开启，随时回来。 | 1.00 | 3.81 s | -19.6 / -2.8 |
| `showcase.choose` | “展示”用来观赏：电脑对战、竞技场，以及你保存的回放。 | 展示用来观赏，电脑对战、竞技场以及你保存的回放。 | 1.00 | 6.09 s | -19.6 / -2.7 |
| `showcase.open` | 打开一项开始吧。 | 打开一项，开始吧。 | 1.00 | 2.09 s | -19.4 / -2.9 |
| `ealdholt.teleport` | 以真实大小置身村民之间。指向想去的地方，松开即可到达。 | 以真实大小置身村民之间，指向想去的地方，松开即可到达。 | 1.00 | 6.27 s | -19.6 / -2.8 |
| `ealdholt.comfort` | 转身时，视野边缘会变暗，帮你保持平稳。这些选项都在托盘上。 | 转身时，视野边缘会变暗，帮你保持平稳。这些选项都在托盘上 | 1.00 | 6.56 s | -19.5 / -3.0 |
| `mixed-reality.enter` | 把战斗带进你自己的房间。 | 把战斗带进你自己的房间。 | 1.00 | 2.87 s | -19.4 / -3.1 |
| `mixed-reality.table` | 看向一张桌子，让棋盘找到它。 | 看向一张桌子，让棋盘找到它。 | 1.00 | 3.19 s | -19.7 / -2.8 |
| `mixed-reality.place` | 把棋盘放在你想要的位置。 | 把棋盘放在你想要的位置 | 1.00 | 2.66 s | -19.5 / -2.8 |
| `hand-menu.palm` | 把掌心转向自己，菜单就会在手中打开。 | 把掌心转向自己，菜单就会在手中打开。 | 1.00 | 4.18 s | -19.7 / -2.8 |
| `hand-menu.choose` | 用指尖点选一项。 | 用指尖点选一项 | 1.00 | 2.19 s | -19.4 / -5.0 |
| `hand-menu.close` | 把手转开，菜单就会关闭。 | 把手转开，菜单就会关闭。 | 1.00 | 2.95 s | -19.5 / -2.8 |
| `online-duel.create` | 想和远方的朋友对弈，就创建一个房间。 | 想和远方的朋友对弈，就创建一个房间。 | 1.00 | 3.81 s | -19.5 / -2.9 |
| `online-duel.share` | 把房间代码分享给对方。 | 把房间代码分享给对方 | 1.00 | 2.53 s | -19.7 / -2.9 |
| `online-duel.join` | 或者输入朋友的代码，加入他的房间。 | 或者输入朋友的代码加入他的房间 | 1.00 | 3.45 s | -19.4 / -2.9 |

### Japanese (`ja/`)

| Line | Said | Heard by Scribe | Match | Length | LUFS / dBTP |
| --- | --- | --- | --- | --- | --- |
| `welcome.home` | Crownfallの広間へようこそ。まずは「ホーム」へ。あなたの家がそこにあります。 | クラウンフォールの広間へようこそ。まずはホームへ。あなたの家がそこにあります。 | 1.00 | 6.45 s | -19.6 / -2.8 |
| `welcome.legacy` | 「我が遺産」はHouse Ealdholt。姿を見せずに村を見守り、時と天気を操り、村人を見届けましょう。 | 我が遺産はハウスオールドホルト。姿を見せずに村を見守り、時と天気を操り、村人を見届けましょう。 | 0.83 | 9.48 s | -19.6 / -2.6 |
| `welcome.play` | 「プレイ」で戦いが始まります。コンピューターと、友人と、あるいは物語のチャプターで。 | 「Play」で戦いが始まります。コンピューターと友人と、あるいは物語のチャプターで | 0.90 | 7.05 s | -19.6 / -2.8 |
| `welcome.settings` | 「ショーケース」では盤が動き出す様子を見られます。「設定」には言語、快適さ、音があります。 | 「ショーケース」ではバンが動き出す様子を見られます。「設定」には言語、快適さ、音があります。 | 0.96 | 8.49 s | -19.6 / -2.8 |
| `welcome.lessons` | 「一般」には、すべてのレッスンが待っています。いつでももう一度聞けます。 | 一般には全てのレッスンが待っています。いつでももう一度聞けます。 | 0.95 | 5.22 s | -19.5 / -2.8 |
| `ealdholt.time` | あなたは見えない守り手。時を早めることも、止めることもできます。 | あなたは見えない守り手。時を早めることも止めることもできます。 | 1.00 | 5.93 s | -19.5 / -2.8 |
| `ealdholt.weather` | 空もあなたに応えます。雨を、嵐を、あるいは澄んだ光を呼んでください。 | 空もあなたに答えます。雨を、嵐を、あるいは澄んだ光を呼んでください。 | 0.97 | 6.61 s | -19.6 / -2.8 |
| `ealdholt.follow` | 村人を一人選び、その一日を見守ってください。 | ツンジンを一人選び、その一日を見守ってください。 | 0.86 | 4.21 s | -19.6 / -2.9 |
| `ealdholt.overview` | Viewsを開いてOverviewを選ぶと、村全体を見下ろせます。 | Viewsを開いてOverviewを選ぶと、村全体を見下ろせます。 | 1.00 | 4.96 s | -19.4 / -2.9 |
| `ealdholt.eagle` | 鷲となって舞い上がり、思うままに飛んでください。そして見守りに戻りましょう。 | 鷲となって舞い上がり、思うままに飛んでください。そして見守りに戻りましょう。 | 1.00 | 6.09 s | -19.5 / -2.8 |
| `ealdholt.map` | そして大きな地図が、この地のすべてを一度に見せてくれます。 | そして大きな地図がこの地のすべてを一度に見せてくれます。 | 1.00 | 4.73 s | -19.5 / -2.9 |
| `ealdholt.tray` | トレイはあなたの手元にあります。村を治める力はすべてそこに。 | トレーはあなたの手元にあります。村を治める力はすべてそこに | 0.96 | 5.90 s | -19.6 / -2.8 |
| `ealdholt.eagle-seat` | Eagleを選んで、高みから見守りましょう。 | Eagleを選んで高みから見守りましょう。 | 1.00 | 3.32 s | -19.5 / -2.9 |
| `ealdholt.perch` | 止まり場所を選んでください。村、西の砦、神殿、川辺、あるいはこの地全体。 | 泊まり場所を選んでください。村、西の砦、神殿、川辺、あるいはこの地全体。 | 0.97 | 8.12 s | -19.8 / -2.8 |
| `play-setup.field` | どの戦いにも戦場が要ります。あなたの戦場を選んでください。 | どの戦いにも戦場がいります。あなたの戦場を選んでください。 | 0.96 | 5.36 s | -19.7 / -2.9 |
| `play-setup.clock` | 早く決着をつけたいなら持ち時間を。時間無制限でもかまいません。 | 早く決着をつけたいなら持ち時間を。時間無制限でも構いません。 | 0.95 | 5.28 s | -19.6 / -2.8 |
| `play-setup.computer` | コンピューターの強さを選んでください。 | コンピューターの強さを選んでください。 | 1.00 | 2.66 s | -19.5 / -2.8 |
| `play-setup.rival` | 次に、対戦する王国を選んでください。 | 次に対戦する王国を選んでください。 | 1.00 | 3.42 s | -19.6 / -2.9 |
| `play-setup.armies` | ローカル対戦では、それぞれのプレイヤーが自分の王国を率います。 | ローカル対戦では、それぞれのプレイヤーが自分の王国を率います。 | 1.00 | 5.12 s | -19.5 / -3.5 |
| `play-setup.start` | 準備が整ったら始めましょう。盤は初めてですか？「プレイ」で最初のレッスンが待っています。 | 準備が整ったら始めましょう。バンは初めてですか？「プレイ」で最初のレッスンが待っています。 | 0.96 | 7.60 s | -19.6 / -2.9 |
| `match.view` | 世界を回して、どの方向からでも戦場を見てください。 | 視界を回して、どの方向からでも戦場を見てください。 | 0.96 | 4.65 s | -19.4 / -2.9 |
| `match.move` | あなたの一手を。二つの駒が出会えば、剣と魔法で決闘します。 | あなたの一手を。二つの駒が出会えば、剣と魔法で決闘します。 | 1.00 | 5.85 s | -19.5 / -2.9 |
| `match.flip` | 盤を反転して、反対側に立ってみましょう。 | 帆を反転して反対側に立ってみましょう。 | 0.94 | 3.50 s | -19.5 / -2.8 |
| `match.pause` | いつでも一時停止できます。設定、やり直し、あるいは退出も。 | いつでも一時停止できます。設定、やり直し、あるいは退出も。 | 1.00 | 5.90 s | -19.6 / -2.9 |
| `match.replays` | すべての戦いは残ります。「ショーケース」の「対局リプレイ」でもう一度見られます。 | 全ての戦いは残ります。ショーケースの対局リプレイでもう一度見られます。 | 0.95 | 6.32 s | -19.5 / -2.8 |
| `settings.general` | 「一般」を開いてください。言語とすべてのレッスンがあります。 | 一般を開いてください。言語とすべてのレッスンがあります。 | 1.00 | 4.57 s | -19.6 / -2.9 |
| `settings.language` | 言語を選んでください。メニューも字幕も、私の声もそれに従います。 | 言語を選んでください。メニューも字幕も私の声もそれに従います。 | 1.00 | 6.01 s | -19.6 / -2.7 |
| `settings.back` | 快適さと音の設定は、ほかのページにあります。必要なときにどうぞ。 | 快適さと音の設定は他のページにあります。必要な時にどうぞ。 | 0.89 | 5.28 s | -19.7 / -2.9 |
| `chronicles.eras` | 年代記はこの地の歴史を記しています。時代をたどってください。 | 忍大記はこの地の歴史を記しています。時代をたどってください。 | 0.93 | 5.22 s | -19.8 / -2.8 |
| `chronicles.record` | 記録を開いて、そこで起きたことを読んでください。 | 記録を開いてそこで起きたことを読んでください。 | 1.00 | 3.76 s | -19.6 / -2.9 |
| `chronicles.back` | いつでも戻れます。歴史はあなたを待っています。 | いつでも戻れます。歴史はあなたを待っています。 | 1.00 | 4.28 s | -19.5 / -2.7 |
| `chapters.prologue` | 物語はチャプターごとに語られます。始まりはプロローグです。 | 物語はチャプターごとに語られます。始まりはプロローグです。 | 1.00 | 5.17 s | -19.6 / -2.9 |
| `chapters.back` | 見終えれば次のチャプターが開きます。いつでも戻ってきてください。 | 見終えれば次のチャプターが開きます。いつでも戻ってきてください。 | 1.00 | 4.96 s | -19.5 / -2.6 |
| `showcase.choose` | 「ショーケース」は見るための場所。AI対戦、アリーナ、保存したリプレイがあります。 | ショーケースは見るための場所。AI対戦、アリーナ、保存したリプレイがあります。 | 1.00 | 7.16 s | -19.6 / -2.8 |
| `showcase.open` | どれかを開いて始めましょう。 | どれかを開いて始めましょう。 | 1.00 | 2.40 s | -19.4 / -3.0 |
| `ealdholt.teleport` | 等身大で村人たちの間に立ちましょう。行きたい場所を指し、離せばそこへ着きます。 | 同心台で村人たちの間に立ちましょう。行きたい場所を指し、話せばそこへ着きます。 | 0.89 | 7.03 s | -19.6 / -2.7 |
| `ealdholt.comfort` | 向きを変えると視界の端が暗くなり、体を安定させます。設定はトレイにあります。 | 向きを変えると視界の端が暗くなり、体を安定させます。設定はトレイにあります。 | 1.00 | 6.92 s | -19.7 / -2.7 |
| `mixed-reality.enter` | 戦いをあなたの部屋に呼び込みましょう。 | 戦いをあなたの部屋に呼び込みましょう。 | 1.00 | 3.03 s | -19.4 / -3.1 |
| `mixed-reality.table` | テーブルを見てください。盤がそれを見つけます。 | テーブルを見てください。バンがそれを見つけます。 | 0.93 | 3.87 s | -19.8 / -3.0 |
| `mixed-reality.place` | 盤を好きな場所に置いてください。 | パンを好きな場所に置いてください。 | 0.90 | 2.66 s | -19.5 / -3.0 |
| `hand-menu.palm` | 手のひらを自分に向けると、手の中にメニューが開きます。 | 手のひらを自分に向けると手の中にメニューが開きます。 | 1.00 | 4.28 s | -19.5 / -3.0 |
| `hand-menu.choose` | 指先で項目に触れてください。 | 実践で項目に触れてください。 | 0.85 | 2.72 s | -19.4 / -5.1 |
| `hand-menu.close` | 手を返すと閉じます。 | 手を返すと閉じます。 | 1.00 | 2.14 s | -19.4 / -3.6 |
| `online-duel.create` | 遠くの友人と遊ぶには、ルームを作ってください。 | 遠くの友人と遊ぶにはルームを作ってください。 | 1.00 | 3.71 s | -19.4 / -2.9 |
| `online-duel.share` | そのコードを友人に伝えてください。 | そのコードを友人に伝えてください。 | 1.00 | 2.87 s | -19.4 / -3.0 |
| `online-duel.join` | または友人のコードを入力して、そのルームに入ってください。 | または友人のコードを入力してそのルームに入ってください。 | 1.00 | 4.65 s | -19.4 / -2.9 |

### Nigerian Pidgin (`pcm/`)

| Line | Said | Heard by Scribe | Match | Length | LUFS / dBTP |
| --- | --- | --- | --- | --- | --- |
| `welcome.home` | Welcome to Crownfall hall. Start for Home, where dem keep your house. | Welcome to Crownfall Hall. Start for home where dem keep your house. | 1.00 | 5.49 s | -19.9 / -2.6 |
| `welcome.legacy` | My Legacy na House Ealdholt: watch your village, nobody go see you, control im time and weather, follow im people. | My legacy na house Eldholt. Watch your village. Nobody go see you. Control in time and weather. Follow im people | 0.98 | 9.38 s | -19.8 / -2.8 |
| `welcome.play` | For Play, battle dey start: against computer, against your friend, or inside di story Chapters. | For play, battle de start. Against computer, against your friend, or inside de story chapters. | 0.96 | 7.34 s | -19.6 / -2.6 |
| `welcome.settings` | Showcase go show you as di board dey come alive. Settings hold your language, comfort and sound. | Showcase go show you as thy board dey come alive. Settings hold your language, comfort, and sound. | 0.99 | 7.65 s | -19.7 / -2.8 |
| `welcome.lessons` | For General, every lesson dey wait, anytime you wan hear am again. | For general, every lesson dey wait anytime you wan hear am again | 1.00 | 4.88 s | -19.6 / -2.9 |
| `ealdholt.time` | You dey watch Ealdholt, nobody dey see you. Time na your own: make di day run, or make e rest. | You dey watch Eldhold, nobody dey see you. Time na your own. Make the day run or make e rest | 0.98 | 7.24 s | -19.4 / -2.8 |
| `ealdholt.weather` | Di sky go answer you too. Call rain, storm, or clear light. | The sky go answer you too. Call rain, storm or clear light | 1.00 | 5.41 s | -19.6 / -2.5 |
| `ealdholt.follow` | Choose one of your people, follow dem as dem dey do dem day. | Choose one of your people. Follow them as them they do them they. | 0.90 | 4.28 s | -19.5 / -2.7 |
| `ealdholt.overview` | Open Views, choose Overview, make you look down on di whole village. | Open Views. Choose Overview. Make you look down on the whole village | 1.00 | 5.43 s | -19.8 / -2.9 |
| `ealdholt.eagle` | Fly as di eagle, go anywhere you like. Then come back to your watch. | Fly as Dyeagle. Go anywhere you like. Then come back to your watch | 0.95 | 5.41 s | -19.6 / -2.7 |
| `ealdholt.map` | And di big map go show you di whole land at once. | And the big map go show you the whole land at once. | 1.00 | 3.58 s | -19.4 / -3.0 |
| `ealdholt.tray` | Your tray dey near your hand. All your power over di village dey there. | Your trade is near your hand. All your power over the village is there. | 0.90 | 4.75 s | -19.6 / -2.9 |
| `ealdholt.eagle-seat` | Choose Eagle, make you watch from up. | Choose Eagle, make you watch from up | 1.00 | 3.13 s | -19.7 / -2.7 |
| `ealdholt.perch` | Pick where you go sit: di village, di western fort, di temple, di riverside, or di whole land. | Pick where you go sit. The village, the western fort, the temple, the riverside, or the whole land | 1.00 | 7.84 s | -19.5 / -2.8 |
| `play-setup.field` | Every battle need field. Choose where your own go happen. | Every battle need field. Choose where your own go happen. | 1.00 | 4.65 s | -19.5 / -2.8 |
| `play-setup.clock` | Set clock for quick battle, or leave am without time. | Set clock for quick battle or leave AM without time. | 1.00 | 4.21 s | -19.6 / -2.7 |
| `play-setup.computer` | Choose how hard di computer go fight. | Choose how hard the computer go fight. | 1.00 | 2.98 s | -19.5 / -2.8 |
| `play-setup.rival` | Then choose di kingdom wey you go face. | Then choose the kingdom where you go face | 0.91 | 2.90 s | -19.5 / -2.8 |
| `play-setup.armies` | For Duel for this device, each player dey lead im own kingdom. | For duel for this device, each player they lead him own kingdom. | 0.95 | 4.52 s | -19.5 / -2.8 |
| `play-setup.start` | When everything don set, start. You new for di board? Di First Lesson dey wait for Play. | When everything done set, start. You new for the board? The first lesson they wait for play | 0.96 | 6.58 s | -19.5 / -2.8 |
| `match.view` | Turn di world, make you see di field from any side. | Turn the world. Make you see the field from any side | 1.00 | 3.87 s | -19.6 / -2.8 |
| `match.move` | Make your move. When two pieces meet, dem go fight with steel and spell. | Make your move. When two pieces meet, dem go fight with steel and spell. | 1.00 | 6.30 s | -19.7 / -2.7 |
| `match.flip` | Turn di board round, make you stand for di other side. | Turn the board round. Make your stand for the other side | 0.99 | 3.71 s | -19.5 / -2.8 |
| `match.pause` | Pause anytime you need: settings, fresh start, or di way out. | Pause anytime you need. Settings, fresh start, or de-way out | 0.97 | 5.70 s | -19.7 / -2.9 |
| `match.replays` | Dem dey keep every battle. Watch am again for Showcase, under Watch matches again. | Dem dey keep every battle. Watch am again for showcase under watch matches again | 1.00 | 6.14 s | -19.6 / -2.6 |
| `settings.general` | Open General: your language and every lesson dey there. | Open General. Your language and every lesson there. | 0.97 | 4.34 s | -19.4 / -2.9 |
| `settings.language` | Choose your language. Di menus, di captions and my voice go follow am. | Choose your language. The menus, the captions, and my voice go follow 'em | 1.00 | 5.70 s | -19.6 / -2.7 |
| `settings.back` | Comfort and sound dey wait for di other pages, anytime you need dem. | Comfort and sound, they wait for the other pages anytime you need them. | 0.96 | 4.57 s | -19.4 / -3.0 |
| `chronicles.eras` | Di Chronicles hold di history of dis land. Move along di eras. | The chronicles hold the history of this land. Move along the eras | 1.00 | 5.09 s | -19.5 / -2.8 |
| `chronicles.record` | Open one record, make you read wetin happen there. | Open one record make you read wetin happen there. | 1.00 | 3.84 s | -19.5 / -2.8 |
| `chronicles.back` | Comot anytime you like. Di history go wait for you. | Come what anytime you like. The history go wait for you | 0.93 | 3.97 s | -19.6 / -2.8 |
| `chapters.prologue` | Dem dey tell di story chapter by chapter. E start with di Prologue. | Dem dat tell di story chapter by chapter, eh start wid di prologue. | 0.92 | 4.70 s | -20.1 / -2.7 |
| `chapters.back` | Watch am, and di next chapter go open. Come back anytime you like. | Watch Am and The Next Chapter go open. Come back anytime you like | 1.00 | 5.41 s | -19.7 / -2.6 |
| `showcase.choose` | Showcase na for watching: computer battles, di arenas, and di matches wey you save. | Showcase now for watching computer battles, the arenas and the matches where you save | 0.94 | 6.22 s | -19.5 / -2.9 |
| `showcase.open` | Open one make you start. | Open one make you start | 1.00 | 2.53 s | -19.6 / -2.9 |
| `ealdholt.teleport` | Stand with your people for full size. Point where you wan go, leave am, you go reach there. | Stand with your people for full size. Point where you want go, leave am, you go reach there. | 1.00 | 6.74 s | -19.6 / -2.8 |
| `ealdholt.comfort` | When you turn, di side of your eye go dark make you steady. Di tray get all dis choices. | When you turn, die side of your eye go dark make you steady. Die tray get all dis choices | 0.94 | 7.00 s | -19.7 / -2.7 |
| `mixed-reality.enter` | Bring di battle enter your own room. | Bring the battle into your own room | 0.92 | 2.82 s | -19.4 / -2.9 |
| `mixed-reality.table` | Look one table, make di board find am. | Look one table. Mek dai bord fijn dam. | 0.81 | 3.42 s | -19.6 / -2.9 |
| `mixed-reality.place` | Put di board down where you want am. | Put the board down where you want them. | 0.93 | 2.30 s | -19.5 / -2.9 |
| `hand-menu.palm` | Turn your palm face you, and your menu go open for your hand. | Turn your palm face you and your menu go open for your hand | 1.00 | 4.49 s | -19.5 / -3.0 |
| `hand-menu.choose` | Touch one choice with your finger tip. | Touch one choice with your fingertip. | 1.00 | 2.61 s | -19.7 / -2.9 |
| `hand-menu.close` | Turn your hand away, and e go close. | Turn your hand away and E go close | 1.00 | 3.42 s | -19.7 / -2.9 |
| `online-duel.create` | To play with friend wey dey far, create room. | To play with friend, we defer create room | 0.88 | 3.53 s | -19.6 / -2.9 |
| `online-duel.share` | Share im code with dem. | Share IM code with them | 1.00 | 1.91 s | -19.6 / -2.9 |
| `online-duel.join` | Or put your friend code, make you join im room. | Or put your friend code make you join IM room | 1.00 | 3.74 s | -19.7 / -2.8 |
