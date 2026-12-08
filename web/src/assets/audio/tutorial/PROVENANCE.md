# The First Lesson's narration: provenance

Every file in this folder is George, the narrator of Crownfall's opening film, reading the First Lesson's lines
(`shared/play/tutorial/lines.ts`). The game plays them from `main game/src/play/tutorial/LessonRuntime.ts`; `index.ts`
here lists them for the bundle, as `web/src/audio/opening-assets.ts` lists the opening's clips.

## How they were made

- Voice: ElevenLabs premade voice **George**, id `JBFqnCBsd6RMkjVDRZzb` (the opening film's narrator, and Korvenia's King in
  the King's Gambit cast, `web/sound-design/gambit/plan.json`).
- Model and settings, matched to the game's earlier George takes (`web/sound-design/gambit/tools/make.py`): `eleven_v4`,
  stability 0.3, similarity boost 0.8, style 0.6, speaker boost on; requested as `mp3_44100_192`. No audio tags, no
  language code (the model reads the language from the text).
- Called only through the session's network proxy, with the placeholder header `xi-api-key: dummy`; the proxy supplies the
  key. No key was read, printed or stored.
- Tool: `tools/make-voice.py` (lines from `tools/lines-json.ts`). Every take, its transcript and its measurements are in
  `takes.json`.
- Date: 20 November 2026.

## How each take was checked (automatically, before it was kept)

1. **Heard:** ElevenLabs Scribe (`scribe_v1`, same proxy) transcribed the take, and the transcript was compared with the
   line (Python `difflib` ratio over words; over characters for Chinese and Japanese). Pass at 0.85; 0.8 for zh-CN and ja.
   French `-ez`/`-er` endings, which sound alike, count as one. Nigerian Pidgin passes at 0.75, its own spellings counted
   as the English words they sound like (`di`/the, `dat`/that, `dem`/them, `im`/him, `too`/2), and word breaks forgiven.
2. **Clean:** no clipped sample in the decoded take.
3. **Level:** trimmed of leading and trailing silence (-48 dB), 0.12 s of lead-in and 0.25 s of tail added, levelled to the
   game's voice level, **-19 LUFS integrated** (EBU R128, as the gambit voices sit at -19.2 to -19.5) through a transparent
   peak limiter, true peak at most -1.5 dBTP.
4. **Length:** no line longer than 9 s.

A take that failed was taken again, up to three takes a line. Kept takes are encoded as the gambit voices are: 44.1 kHz
mono MP3, 80 kbps CBR (libmp3lame), and measured again as encoded.

Retakes, from the run's log: French `mate` failed three times at 0.84 because Scribe wrote the imperatives *Menacez,
laissez, Trouvez* as the infinitives *Menacer, laisser, Trouver* (the same sounds); with the `-ez`/`-er` rule its first take
passes at 1.00. Nigerian Pidgin `capture`, `scale`, `turn` and `hint` were retaken (`turn` and `hint` three times) before
the Pidgin spelling rule existed; Scribe wrote "No be that one. Follow the light" for "No be dat one. Follow di light",
and "TurnAM 2" for "Turn am too". With the rule every first take passes.

## Characters used

| Language | Characters (every request, retakes included) | Lines voiced | Files |
| --- | --- | --- | --- |
| English (`en`) | 839 | 12 / 12 | 632 KB |
| French (`fr`) | 1127 | 12 / 12 | 601 KB |
| Spanish (`es`) | 822 | 12 / 12 | 618 KB |
| Japanese (`ja`) | 406 | 12 / 12 | 676 KB |
| Simplified Chinese (`zh-CN`) | 285 | 12 / 12 | 624 KB |
| Nigerian Pidgin (`pcm`) | 1198 | 12 / 12 | 682 KB |

Total: 4677 characters.

## Native review

The Spanish and French lines were written with care and check cleanly. **The Simplified Chinese, Japanese and Nigerian
Pidgin lines are the author's own and need a native speaker's review**, of the words and of the reading: George is an
English voice, and his Pidgin is read with an English accent. They passed the transcript check above; that proves the words
are said, not that they sound native. If a reviewer prefers, remove that language from `index.ts` and the lesson speaks it in
English under its own subtitles (`narrationLocale`).

## Every line, as said and as heard

### English (`en/`)

| Line | Said | Heard by Scribe | Match | Length | LUFS / dBTP |
| --- | --- | --- | --- | --- | --- |
| `welcome` | Welcome to Crownfall. Look upon the board: every piece on it is a soul, and each will fight for you. | Welcome to Crownfall. Look upon the board. Every piece on it is a soul, and each will fight for you. | 1.00 | 7.65 s | -20.1 / -2.5 |
| `move` | Your pawns lead the way. Take the one beneath the light and set it on the glowing square. | Your pawns lead the way. Take the one beneath the light and set it on the glowing square | 1.00 | 5.59 s | -19.5 / -2.9 |
| `answer` | Your rival answers, as every rival will. Their pawn now stands within reach: take up yours again. | Your rival answers, as every rival will. Their pawn now stands within reach. Take up yours again | 1.00 | 7.68 s | -19.7 / -2.7 |
| `capture` | Set it down upon their pawn. When two pieces meet, they fight, and only one walks away. | Set it down upon their pawn. When two pieces meet, they fight and only one walks away | 1.00 | 6.82 s | -19.6 / -2.8 |
| `grab` | This world is yours to hold. Take hold of it and draw it toward you. | This world is yours to hold. Take hold of it and draw it toward you | 1.00 | 5.51 s | -19.6 / -3.0 |
| `scale` | Now make it larger, or smaller, as suits your eye. | Now make it larger or smaller as suits your eye | 1.00 | 3.84 s | -19.5 / -2.8 |
| `turn` | Turn it too, and see the battle from any side. | Turn it too and see the battle from any side | 1.00 | 3.58 s | -19.4 / -2.6 |
| `palm` | Turn your palm toward you, and your own menu opens in your hand. | Turn your palm toward you and your own menu opens in your hand | 1.00 | 4.44 s | -19.6 / -2.9 |
| `mate` | Threaten a king and that is check; leave him no escape and it is checkmate. Find the move that ends this. | Threaten a king and that is check. Leave him no escape, and it is checkmate. Find the move that ends this | 1.00 | 8.10 s | -19.6 / -2.7 |
| `finale` | That is the first lesson learned. Now, a real battle. | That is the first lesson learned now a real battle | 1.00 | 4.49 s | -20.1 / -2.7 |
| `hint` | Not that one. Follow the light. | Not that one. Follow the light | 1.00 | 2.64 s | -19.6 / -2.9 |
| `practice` | Once more, for practice; your hand will remember. | Once more, for practice. Your hand will remember. | 1.00 | 4.10 s | -19.7 / -2.7 |

### French (`fr/`)

| Line | Said | Heard by Scribe | Match | Length | LUFS / dBTP |
| --- | --- | --- | --- | --- | --- |
| `welcome` | Bienvenue à Crownfall. Contemplez l’échiquier : chaque pièce est une âme, et toutes se battront pour vous. | Bienvenue à Crownfall. Contemplez l'échiquier. Chaque pièce est une âme et toutes se battront pour vous | 1.00 | 7.81 s | -19.6 / -2.4 |
| `move` | Vos pions ouvrent la voie. Prenez celui qui est sous la lumière et posez-le sur la case qui brille. | Vos pions ouvrent la voie. Prenez celui qui est sous la lumière et posez-le sur la case qui brille | 1.00 | 6.11 s | -19.6 / -2.8 |
| `answer` | Votre adversaire répond, comme tout adversaire. Son pion est à votre portée : reprenez le vôtre. | Votre adversaire répond comme tout adversaire. Son pion est à votre portée. Reprenez le vôtre | 1.00 | 6.27 s | -19.7 / -2.7 |
| `capture` | Posez-le sur son pion. Quand deux pièces se rencontrent, elles se battent, et une seule repart. | Posez-le sur son pion. Quand deux pièces se rencontrent, elles se battent et une seule repart | 1.00 | 5.85 s | -19.8 / -2.6 |
| `grab` | Ce monde est à vous. Saisissez-le et attirez-le vers vous. | Ce monde est à vous. Saisissez-le et attirez-le vers vous | 1.00 | 4.26 s | -19.5 / -2.8 |
| `scale` | Agrandissez-le maintenant, ou rapetissez-le, à votre convenance. | Agrandissez-le maintenant ou rapetissez-le à votre convenance | 1.00 | 4.26 s | -19.5 / -2.7 |
| `turn` | Tournez-le aussi, et voyez la bataille sous tous les angles. | Tournez-le aussi et voyez la bataille sous tous les angles | 1.00 | 3.76 s | -19.4 / -3.2 |
| `palm` | Tournez votre paume vers vous, et votre menu s’ouvre dans votre main. | Tournez votre paume vers vous et votre menu s'ouvre dans votre main | 1.00 | 4.18 s | -19.4 / -3.4 |
| `mate` | Menacez un roi, c’est échec ; ne lui laissez aucune issue, c’est échec et mat. Trouvez le coup qui conclut. | Menacer un roi, c'est échec. Ne lui laisser aucune issue, c'est échec et mat. Trouver le coup qui conclut | 1.00 | 7.42 s | -19.6 / -2.8 |
| `finale` | Voilà la première leçon apprise. À présent, une vraie bataille. | Voilà la première leçon apprise. À présent, une vraie bataille | 1.00 | 4.57 s | -19.4 / -2.8 |
| `hint` | Pas celle-ci. Suivez la lumière. | Pas celle-ci. Suivez la lumière | 1.00 | 2.79 s | -19.6 / -2.9 |
| `practice` | Encore une fois, pour vous exercer ; votre main s’en souviendra. | Encore une fois pour vous exercer, votre main s'en souviendra | 1.00 | 4.02 s | -19.5 / -2.9 |

### Spanish (`es/`)

| Line | Said | Heard by Scribe | Match | Length | LUFS / dBTP |
| --- | --- | --- | --- | --- | --- |
| `welcome` | Bienvenido a Crownfall. Contempla el tablero: cada pieza es un alma, y todas lucharán por ti. | Bienvenido a Crownfall. Contempla el tablero. Cada pieza es un alma y todas lucharán por ti | 1.00 | 7.63 s | -19.8 / -2.7 |
| `move` | Tus peones abren el camino. Toma el que está bajo la luz y colócalo en la casilla que brilla. | Tus peones abren el camino. Toma el que está bajo la luz y colócalo en la casilla que brilla | 1.00 | 6.40 s | -19.4 / -2.9 |
| `answer` | Tu rival responde, como hará siempre. Su peón está ahora a tu alcance: vuelve a tomar el tuyo. | Tu rival responde, como hará siempre. Su peón está ahora a tu alcance. Vuelve a tomar el tuyo | 1.00 | 6.77 s | -19.4 / -2.9 |
| `capture` | Déjalo sobre su peón. Cuando dos piezas se encuentran, luchan, y solo una sigue en pie. | Déjalo sobre su peón. Cuando dos piezas se encuentran, luchan y solo una sigue en pie | 1.00 | 6.69 s | -19.5 / -2.9 |
| `grab` | Este mundo es tuyo. Agárralo y acércalo hacia ti. | Este mundo es tuyo. Agárralo y acércalo hacia ti | 1.00 | 4.18 s | -19.8 / -2.9 |
| `scale` | Ahora hazlo más grande, o más pequeño, a tu gusto. | Ahora hazlo más grande o más pequeño, a tu gusto | 1.00 | 4.18 s | -19.7 / -2.6 |
| `turn` | Gíralo también, y mira la batalla desde cualquier lado. | Gíralo también y mira la batalla desde cualquier lado | 1.00 | 4.08 s | -19.3 / -2.7 |
| `palm` | Vuelve la palma hacia ti, y tu propio menú se abrirá en tu mano. | Vuelve la palma hacia ti y tu propio menú se abrirá en tu mano | 1.00 | 4.18 s | -19.6 / -2.9 |
| `mate` | Amenaza al rey y eso es jaque; déjalo sin escapatoria y es jaque mate. Encuentra la jugada que lo termina. | Amenaza al rey y eso es jaque. Déjalo sin escapatoria y es jaque mate. Encuentra la jugada que lo termina | 1.00 | 7.78 s | -19.6 / -2.8 |
| `finale` | Has aprendido la primera lección. Ahora, una batalla de verdad. | Has aprendido la primera lección. Ahora, una batalla de verdad | 1.00 | 5.04 s | -19.5 / -2.9 |
| `hint` | Esa no. Sigue la luz. | Esa no. Sigue la luz | 1.00 | 2.19 s | -19.5 / -2.9 |
| `practice` | Otra vez, para practicar; tu mano lo recordará. | Otra vez, para practicar. Tu mano lo recordará | 1.00 | 3.89 s | -19.8 / -2.5 |

### Japanese (`ja/`)

| Line | Said | Heard by Scribe | Match | Length | LUFS / dBTP |
| --- | --- | --- | --- | --- | --- |
| `welcome` | Crownfallへようこそ。盤を見てください。駒の一つ一つが魂であり、皆あなたのために戦います。 | クラウンフォールへようこそ。盤を見てください。駒の一つ一つが魂であり、皆あなたのために戦います。 | 0.81 | 8.57 s | -19.4 / -2.8 |
| `move` | ポーンが道を切り開きます。光の下のポーンを取り、輝くマスに置いてください。 | ポーンが道を切り開きます。光の下のポーンを取り、輝くマスに置いてください。 | 1.00 | 6.48 s | -19.5 / -2.6 |
| `answer` | 相手が応じました。そのポーンはもう手の届く所にいます。もう一度あなたのポーンを取ってください。 | 相手が応じました。そのポーンはもう手の届くところにいます。もう一度あなたのポーンを取ってください。 | 0.96 | 7.63 s | -19.6 / -2.7 |
| `capture` | 相手のポーンの上に置いてください。二つの駒が出会えば戦いになり、生き残るのは一方だけです。 | 相手のポーンの上に置いてください。二つの駒が出会えば戦いになり、生き残るのは一方だけです。 | 1.00 | 8.23 s | -19.6 / -2.8 |
| `grab` | この世界はあなたのものです。つかんで、手前に引き寄せてください。 | この世界はあなたのものです。つかんで手前に引き寄せてください。 | 1.00 | 5.02 s | -19.7 / -2.8 |
| `scale` | では、好みに合わせて大きく、あるいは小さくしてください。 | では、好みに合わせて大きくあるいは小さくしてください。 | 1.00 | 4.75 s | -19.5 / -2.9 |
| `turn` | 回転させて、どの方向からでも戦いを見てください。 | 回転させて、どの方向からでも戦いを見てください。 | 1.00 | 4.23 s | -19.4 / -3.8 |
| `palm` | 手のひらを自分に向けると、手の中にメニューが開きます。 | 手のひらを自分に向けると手の中にメニューが開きます。 | 1.00 | 4.23 s | -19.5 / -2.8 |
| `mate` | キングを脅かすのがチェック。逃げ場をなくせばチェックメイトです。勝負を決める一手を見つけてください。 | キングを脅かすのがチェック。逃げ場をなくせばチェックメイトです。勝負を決める一手を見つけてください。 | 1.00 | 7.65 s | -19.4 / -2.8 |
| `finale` | 最初のレッスンはこれで終わりです。さあ、本当の戦いです。 | 最初のレッスンはこれで終わりです。さあ、本当の戦いです。 | 1.00 | 4.91 s | -19.4 / -3.0 |
| `hint` | それではありません。光をたどってください。 | それではありません。光をたどってください。 | 1.00 | 3.55 s | -19.7 / -2.9 |
| `practice` | 練習にもう一度。手が覚えてくれます。 | 練習にもう一度手が覚えてくれます。 | 1.00 | 3.71 s | -19.6 / -2.7 |

### Simplified Chinese (`zh-CN/`)

| Line | Said | Heard by Scribe | Match | Length | LUFS / dBTP |
| --- | --- | --- | --- | --- | --- |
| `welcome` | 欢迎来到 Crownfall。看看这张棋盘：每一枚棋子都是一个灵魂，都会为你而战。 | 欢迎来到 Crownfall。看看这张棋盘，每一枚棋子都是一个灵魂，都会为你而战。 | 1.00 | 7.65 s | -19.7 / -2.6 |
| `move` | 兵为你开路。拿起光芒下的那枚兵，把它放到发光的格子上。 | 兵为你开路。拿起光芒下的那枚兵，把它放到发光的格子上 | 1.00 | 5.96 s | -19.5 / -2.8 |
| `answer` | 对手回应了，每个对手都会如此。它的兵已在你的攻击范围内：再次拿起你的兵。 | 对手回应了，每个对手都会如此。他的兵已在你的攻击范围内，再次拿起你的兵。 | 0.97 | 7.45 s | -19.6 / -2.9 |
| `capture` | 把它放到对方的兵上。两枚棋子相遇便会交战，只有一方能够离开。 | 把它放到对方的兵上，两枚棋子相遇便会交战，只有一方能够离开。 | 1.00 | 6.71 s | -19.5 / -2.6 |
| `grab` | 这个世界由你掌握。抓住它，把它拉向你。 | 这个世界由你掌握，抓住它，把它拉向你。 | 1.00 | 4.47 s | -19.4 / -2.9 |
| `scale` | 现在把它放大或缩小，随你喜欢。 | 现在把它放大或缩小，随你喜欢。 | 1.00 | 3.84 s | -19.5 / -2.8 |
| `turn` | 也转动它，从任何一侧观看这场战斗。 | 也转动它，从任何一侧观看这场战斗。 | 1.00 | 4.18 s | -19.6 / -2.6 |
| `palm` | 把掌心转向自己，你的菜单就会在手中打开。 | 把掌心转向自己，你的菜单就会在手中打开。 | 1.00 | 4.65 s | -19.7 / -2.7 |
| `mate` | 威胁国王，就是将军；让他无路可逃，就是将死。找出结束这局的一步。 | 威胁国王就是将军，让他无路可逃就是将死。找出结束这局的一步 | 1.00 | 7.55 s | -19.7 / -2.7 |
| `finale` | 第一课你已学会。现在，来一场真正的战斗。 | 第一课你已学会，现在来一场真正的战斗。 | 1.00 | 4.68 s | -19.7 / -3.0 |
| `hint` | 不是那个。跟着光走。 | 不是那个，跟着光走。 | 1.00 | 2.66 s | -19.5 / -2.9 |
| `practice` | 再来一次，练习一下；你的手会记住的。 | 再来一次，练习一下，你的手会记住的。 | 1.00 | 3.89 s | -19.6 / -2.5 |

### Nigerian Pidgin (`pcm/`)

| Line | Said | Heard by Scribe | Match | Length | LUFS / dBTP |
| --- | --- | --- | --- | --- | --- |
| `welcome` | Welcome to Crownfall. Look di board well: every piece wey dey there na soul, and all of dem go fight for you. | Welcome to Crown Fall. Look the board well. Every piece wey dey there na soul, and all of them go fight for you. | 1.00 | 8.20 s | -19.7 / -2.8 |
| `move` | Your pawns dey lead di way. Carry di one wey dey under di light, put am for di square wey dey shine. | Your pawns dey lead the way. Carry the one wey dey under the light. Put am for the square wey dey shine. | 1.00 | 6.50 s | -19.6 / -2.7 |
| `answer` | Your enemy don answer, as every enemy go do. Im pawn don dey near you now: carry your own again. | Your enemy don answer, as every enemy go do. Impon don dey near you now. Carry your own again | 0.97 | 7.45 s | -19.4 / -2.7 |
| `capture` | Put am down for top im pawn. When two pieces meet, dem go fight, and na only one go waka comot. | Put 'em down for topping pong. When two pieces meet, them go fight and na only one go waka komot | 0.93 | 7.52 s | -19.5 / -2.8 |
| `grab` | Dis world na your own to hold. Hold am, draw am come your side. | This world na your own to hold. Hold am, draw am come your side | 1.00 | 5.25 s | -19.4 / -2.9 |
| `scale` | Now make am big, or make am small, as e sweet your eye. | Now make 'em big or make 'em small as ye sweet your eye | 0.99 | 4.86 s | -19.6 / -2.8 |
| `turn` | Turn am too, make you see di battle from any side. | TurnAM 2. Make you see the battle from any side | 1.00 | 4.08 s | -19.7 / -2.8 |
| `palm` | Turn your palm face you, and your own menu go open for your hand. | Turn your palm face you, and your own menu go open for your hand | 1.00 | 4.75 s | -19.7 / -2.8 |
| `mate` | If you threaten di king, na check be dat; if you no leave am road to run, na checkmate. Find di move wey go end am. | If you threaten the king, nah check me that. If you no leave him road to run, nah checkmate. Find the move weh go end him. | 0.93 | 8.65 s | -19.5 / -2.8 |
| `finale` | You don learn di first lesson. Now, real battle. | You don't learn the first lesson. Now, real battle | 0.97 | 4.23 s | -19.7 / -2.8 |
| `hint` | No be dat one. Follow di light. | No be that one. Follow the light | 1.00 | 2.74 s | -19.4 / -3.4 |
| `practice` | One more time, make you practice; your hand go remember am. | One more time. Make you practice. Your hand go remember am | 1.00 | 5.38 s | -19.6 / -2.9 |

## The Knight's Harrow

The Knight's Harrow's eight lines (`shared/play/tutorial/lines.ts`, `KNIGHT_LINES`) were made the same way on
21 November 2026: `make-voice.py --set knights` (lines from `tools/knights-json.ts`), the same voice, model, settings and
checks, into `../knights/<locale>/<line>.mp3`, with their own `../knights/takes.json` and `../knights/index.ts`. These lines
run to a sentence and a half, so a take may last up to 11 s. Every line passed in all six languages, first take, except
the Japanese welcome: three takes ran 11.2 to 11.5 s, so the line was shortened and its next take passed (9.2 s).
Characters spent: en 769, es 777, fr 847, zh-CN 261, ja 592, pcm 758 (4,004).

The lesson was then rebuilt on the creator's reference film's own game (the fork on the Queen, the Queen given away, the
stalemate), and the changed lines (bite, fork, queen, gift, stalemate, finale) were taken again the same day. Every line
passed in every language; the Japanese stalemate line took three takes (Scribe heard 十騎, "ten knights", as 漆器), so it
was reworded to 十のナイト and passed first take (Scribe wrote 中の, a near-homophone: for the native review). Characters
spent on the Knight's Harrow in all: en 1,308, es 1,306, fr 1,405, zh-CN 435, ja 1,075, pcm 1,309 (6,838).
