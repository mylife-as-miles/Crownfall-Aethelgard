/**
 * Every word of the First Lesson in Crownfall's six languages (shared/menu/localization.ts): what the narrator says,
 * the captions' titles, the line under each caption that says how to do it with the player's own input, and the
 * lesson's buttons. A row is a tuple of all six, so no language can be left out (lines.test.ts checks them too).
 *
 * The spoken lines are written to be input-neutral ("take", "hold", "turn"): the same take serves hands, controllers
 * and the mouse, and the how-to line under the caption carries the input-specific wording, chosen at runtime.
 * Spanish uses tú and French vous, as the menus do. The Simplified Chinese, Japanese and Nigerian Pidgin lines are the
 * author's own and are marked for native review (scratchpad NOTES and web/src/assets/audio/tutorial/PROVENANCE.md).
 */
import type { Locale } from "../../menu/localization";
import { plainText } from "../../lessons/rich-text";

/** en, es, fr, zh-CN, ja, pcm: the order of {@link LESSON_LOCALES}. */
export type Six = readonly [en: string, es: string, fr: string, zhCN: string, ja: string, pcm: string];

export const LESSON_LOCALES: readonly Locale[] = ["en", "es", "fr", "zh-CN", "ja", "pcm"];

/** The First Lesson's lines. */
export type FirstLineId = "welcome" | "move" | "answer" | "capture" | "grab" | "scale" | "turn" | "palm" | "mate" | "finale" | "hint" | "practice";
/** The Knight's Harrow's lines: the brutal Gambit, taught (shared/play/tutorial/knights.ts). It says the hint and the
 * practice line in the First Lesson's words. */
export type KnightLineId = "knightWelcome" | "knightLeap" | "knightBite" | "knightFork" | "knightQueen" | "knightCrown" | "knightGift" | "knightStalemate" | "knightFinale";
export type LessonLineId = FirstLineId | KnightLineId;
/** The lines that are a step's own (the hint and the practice line are said within a step). */
export type LessonStepLineId = Exclude<LessonLineId, "hint" | "practice">;
export type LessonInput = "hands" | "controllers" | "mouse";

/** What George says. Kept short: about 1,200 characters a language at most, every take included once. */
export const LESSON_LINES: Readonly<Record<FirstLineId, Six>> = {
  welcome: [
    "Welcome to Crownfall. Look upon the board: every piece on it is a soul, and each will fight for you.",
    "Bienvenido a Crownfall. Contempla el tablero: cada pieza es un alma, y todas lucharán por ti.",
    "Bienvenue à Crownfall. Contemplez l’échiquier : chaque pièce est une âme, et toutes se battront pour vous.",
    "欢迎来到 Crownfall。看看这张棋盘：每一枚棋子都是一个灵魂，都会为你而战。",
    "Crownfallへようこそ。盤を見てください。駒の一つ一つが魂であり、皆あなたのために戦います。",
    "Welcome to Crownfall. Look di board well: every piece wey dey there na soul, and all of dem go fight for you.",
  ],
  move: [
    "Your pawns lead the way. Take the one beneath the *light* and set it on the *glowing square*.",
    "Tus peones abren el camino. Toma el que está bajo la *luz* y colócalo en la *casilla que brilla*.",
    "Vos pions ouvrent la voie. Prenez celui qui est sous la *lumière* et posez-le sur la *case qui brille*.",
    "兵为你开路。拿起*光芒*下的那枚兵，把它放到*发光的格子*上。",
    "ポーンが道を切り開きます。*光*の下のポーンを取り、*輝くマス*に置いてください。",
    "Your pawns dey lead di way. Carry di one wey dey under di *light*, put am for di *square wey dey shine*.",
  ],
  answer: [
    "Your rival answers, as every rival will. Their pawn now stands within reach: take up yours again.",
    "Tu rival responde, como hará siempre. Su peón está ahora a tu alcance: vuelve a tomar el tuyo.",
    "Votre adversaire répond, comme tout adversaire. Son pion est à votre portée : reprenez le vôtre.",
    "对手回应了，每个对手都会如此。它的兵已在你的攻击范围内：再次拿起你的兵。",
    "相手が応じました。そのポーンはもう手の届く所にいます。もう一度あなたのポーンを取ってください。",
    "Your enemy don answer, as every enemy go do. Im pawn don dey near you now: carry your own again.",
  ],
  capture: [
    "Set it down upon their pawn. When two pieces meet, they fight, and only one walks away.",
    "Déjalo sobre su peón. Cuando dos piezas se encuentran, luchan, y solo una sigue en pie.",
    "Posez-le sur son pion. Quand deux pièces se rencontrent, elles se battent, et une seule repart.",
    "把它放到对方的兵上。两枚棋子相遇便会交战，只有一方能够离开。",
    "相手のポーンの上に置いてください。二つの駒が出会えば戦いになり、生き残るのは一方だけです。",
    "Put am down for top im pawn. When two pieces meet, dem go fight, and na only one go waka comot.",
  ],
  grab: [
    "This world is yours to hold. Take hold of it and draw it toward you.",
    "Este mundo es tuyo. Agárralo y acércalo hacia ti.",
    "Ce monde est à vous. Saisissez-le et attirez-le vers vous.",
    "这个世界由你掌握。抓住它，把它拉向你。",
    "この世界はあなたのものです。つかんで、手前に引き寄せてください。",
    "Dis world na your own to hold. Hold am, draw am come your side.",
  ],
  scale: [
    "Now make it larger, or smaller, as suits your eye.",
    "Ahora hazlo más grande, o más pequeño, a tu gusto.",
    "Agrandissez-le maintenant, ou rapetissez-le, à votre convenance.",
    "现在把它放大或缩小，随你喜欢。",
    "では、好みに合わせて大きく、あるいは小さくしてください。",
    "Now make am big, or make am small, as e sweet your eye.",
  ],
  turn: [
    "Turn it too, and see the battle from any side.",
    "Gíralo también, y mira la batalla desde cualquier lado.",
    "Tournez-le aussi, et voyez la bataille sous tous les angles.",
    "也转动它，从任何一侧观看这场战斗。",
    "回転させて、どの方向からでも戦いを見てください。",
    "Turn am too, make you see di battle from any side.",
  ],
  palm: [
    "Turn your *palm* toward you, and your own menu opens in your hand.",
    "Vuelve la *palma* hacia ti, y tu propio menú se abrirá en tu mano.",
    "Tournez votre *paume* vers vous, et votre menu s’ouvre dans votre main.",
    "把*掌心*转向自己，你的菜单就会在手中打开。",
    "*手のひら*を自分に向けると、手の中にメニューが開きます。",
    "Turn your *palm* face you, and your own menu go open for your hand.",
  ],
  mate: [
    "Threaten a king and that is *check*; leave him no escape and it is *checkmate*. Find the move that ends this.",
    "Amenaza al rey y eso es *jaque*; déjalo sin escapatoria y es *jaque mate*. Encuentra la jugada que lo termina.",
    "Menacez un roi, c’est *échec* ; ne lui laissez aucune issue, c’est *échec et mat*. Trouvez le coup qui conclut.",
    "威胁国王，就是*将军*；让他无路可逃，就是*将死*。找出结束这局的一步。",
    "キングを脅かすのが*チェック*。逃げ場をなくせば*チェックメイト*です。勝負を決める一手を見つけてください。",
    "If you threaten di king, na *check* be dat; if you no leave am road to run, na *checkmate*. Find di move wey go end am.",
  ],
  finale: [
    "That is the first lesson learned. Now, a real battle.",
    "Has aprendido la primera lección. Ahora, una batalla de verdad.",
    "Voilà la première leçon apprise. À présent, une vraie bataille.",
    "第一课你已学会。现在，来一场真正的战斗。",
    "最初のレッスンはこれで終わりです。さあ、本当の戦いです。",
    "You don learn di first lesson. Now, real battle.",
  ],
  practice: [
    "Once more, for practice; your hand will remember.",
    "Otra vez, para practicar; tu mano lo recordará.",
    "Encore une fois, pour vous exercer ; votre main s’en souviendra.",
    "再来一次，练习一下；你的手会记住的。",
    "練習にもう一度。手が覚えてくれます。",
    "One more time, make you practice; your hand go remember am.",
  ],
  hint: [
    "Not that one. Follow the *light*.",
    "Esa no. Sigue la *luz*.",
    "Pas celle-ci. Suivez la *lumière*.",
    "不是那个。跟着*光*走。",
    "それではありません。*光*をたどってください。",
    "No be dat one. Follow di *light*.",
  ],
};

/**
 * The Knight's Harrow: the most brutal Gambit on record, taught on the board it was played on. One Solforiz Knight
 * took Korvenia's whole army; eight Pawns were crowned Knights; Solforiz gave its Queen, Bishops and Rooks away to the
 * lone King; and ten Knights left him in stalemate, not even allowed to lose. The Gambit's name and story are
 * a working proposal awaiting the creator (docs/chronicles/encyclopedia-drafts). The same budget as the First Lesson:
 * about 1,200 spoken characters a language.
 */
export const KNIGHT_LINES: Readonly<Record<KnightLineId, Six>> = {
  knightWelcome: [
    "The most brutal Gambit on record. Solforiz sent out one *Knight*, and it took the whole Korvenian army. I'll show you how.",
    "El Gambito más brutal de la historia. Solforiz envió un solo *caballo*, y se llevó todo el ejército de Korvenia. Te enseñaré cómo.",
    "Le Gambit le plus brutal de l’histoire. Solforiz envoya un seul *cavalier*, et il prit toute l’armée de Korvenia. Je vais vous montrer comment.",
    "史上最残酷的一局对决。索尔佛里兹只派出一匹*马*，就吃光了科尔维尼亚的全军。我来告诉你它是怎么做到的。",
    "記録に残る最も残酷なギャンビット。ソルフォリズの一騎の*ナイト*が、コルヴェニアの全軍を討ち取りました。お見せしましょう。",
    "Di most wicked Gambit wey dem ever record. Solforiz send only one *Knight*, and e take di whole Korvenia army. Make I show you how.",
  ],
  knightLeap: [
    "The Knight moves in an *L*: two squares one way, then one to the side. It is the only piece that leaps. Bring it out.",
    "El caballo se mueve en *L*: dos casillas en una dirección y una hacia el lado. Es la única pieza que salta. Sácalo.",
    "Le cavalier se déplace en *L* : deux cases dans un sens, puis une sur le côté. C’est la seule pièce qui saute. Sortez-le.",
    "马走*日*字：一个方向走两格，再向旁边走一格。它是唯一能跳过棋子的棋子。把它跳出来。",
    "ナイトは*L字*に動きます。一方向に二マス、横に一マス。駒を跳び越えられる唯一の駒です。前に出してください。",
    "Di Knight dey move like *L*: two squares one way, then one go side. Na only am fit jump. Bring am comot.",
  ],
  knightBite: [
    "The Knight bites. Take the Pawn on b7, and watch it fight.",
    "El caballo muerde. Toma el peón de b7, y míralo luchar.",
    "Le cavalier mord. Prenez le pion en b7, et regardez-le se battre.",
    "马开始撕咬了。吃掉 b7 的兵，看它如何战斗。",
    "ナイトが牙をむきます。b7のポーンを取り、その戦いを見てください。",
    "Di Knight don start to bite. Take di Pawn for b7, and watch am fight.",
  ],
  knightFork: [
    "One leap, two threats. Jump to b7: the Knight checks the King and attacks the Queen at once. That is a *fork*.",
    "Un salto, dos amenazas. Salta a b7: el caballo da jaque al rey y ataca a la dama a la vez. Eso es una *horquilla*.",
    "Un saut, deux menaces. Sautez en b7 : le cavalier met le roi en échec et attaque la dame à la fois. C’est une *fourchette*.",
    "一跳，两个威胁。跳到 b7：马同时将军并攻击后。这就是*捉双*。",
    "一跳びで二つの脅威。b7へ跳んでください。ナイトはキングにチェックをかけ、同時にクイーンを狙います。これが*フォーク*です。",
    "One jump, two wahala. Jump go b7: di Knight check di King and attack di Queen at once. Dat one na *fork*.",
  ],
  knightQueen: [
    "The King must step aside, so the Queen is lost. Take her.",
    "El rey debe apartarse, así que la dama está perdida. Tómala.",
    "Le roi doit s’écarter, alors la dame est perdue. Prenez-la.",
    "王必须躲开，所以后保不住了。吃掉她。",
    "キングは逃げるしかなく、クイーンは助かりません。取ってください。",
    "Di King must comot for road, so di Queen don lost. Take am.",
  ],
  knightCrown: [
    "The Knight took every piece but the King. Now your Pawn reaches the last rank: crown it a *Knight*, not a Queen.",
    "El caballo tomó todas las piezas menos el rey. Tu peón llega a la última fila: corónalo *caballo*, no dama.",
    "Le cavalier a pris toutes les pièces sauf le roi. Votre pion atteint la dernière rangée : couronnez-le *cavalier*, pas dame.",
    "马吃掉了王以外的所有棋子。现在你的兵走到了底线：把它升变为*马*，而不是后。",
    "ナイトはキング以外の駒をすべて取りました。ポーンが最後の段に着きます。クイーンではなく*ナイト*に昇格させてください。",
    "Di Knight don take every piece except di King. Now your Pawn reach di last line: crown am *Knight*, no be Queen.",
  ],
  knightGift: [
    "Now the cruellest part. Solforiz kept nothing but Knights: give your *Queen* to the King.",
    "Ahora, lo más cruel. Solforiz no se quedó más que con caballos: entrégale tu *dama* al rey.",
    "Voici le plus cruel. Solforiz ne garda que des cavaliers : offrez votre *dame* au roi.",
    "现在是最残忍的一步。索尔佛里兹只留下马：把你的*后*送给王。",
    "ここからが最も残酷です。ソルフォリズはナイトしか残しませんでした。*クイーン*をキングに差し出してください。",
    "Now di most wicked part. Solforiz no keep anything except Knights: give your *Queen* to di King.",
  ],
  knightStalemate: [
    "Ten Knights round a lone King. This leap does not check him, yet leaves him nowhere to go: *stalemate*. He may not even lose.",
    "Diez caballos rodean a un rey solo. Este salto no le da jaque, pero no le deja adónde ir: *ahogado*. Ni siquiera puede perder.",
    "Dix cavaliers entourent un roi seul. Ce saut ne le met pas en échec, mais ne lui laisse aucune case : *pat*. Il ne peut même pas perdre.",
    "十匹马围住孤零零的王。这一跳没有将军，却让他无路可走：*逼和*。他连输的资格都没有。",
    "十のナイトが孤独なキングを囲みます。チェックではないのに、逃げ場がありません。*ステイルメイト*。負けることさえ許されません。",
    "Ten Knights surround one lonely King. Dis jump no check am, but e no get where to go: *stalemate*. Dem no even allow am lose.",
  ],
  knightFinale: [
    "That was the Gambit, a hundred and eight moves of it. Now watch it whole, from the first leap to the last.",
    "Ese fue el Gambito, ciento ocho jugadas. Ahora míralo entero, del primer salto al último.",
    "Voilà le Gambit, cent huit coups. Regardez-le maintenant en entier, du premier saut au dernier.",
    "这就是那局对决，整整一百零八步。现在从第一跳到最后一跳，完整地看一遍。",
    "これがそのギャンビット、百八手です。最初の一跳びから最後まで、通して見てください。",
    "Na di Gambit be dat, one hundred and eight moves. Now watch am whole, from di first jump reach di last.",
  ],
};

export type LessonUiId =
  | "lesson" | "stepOf" | "skipStep" | "skipLesson" | "begin" | "repeat" | "voiceFallback" | "practice"
  | "offerTitle" | "offerBody" | "offerTake" | "offerLater" | "button"
  | "titleWelcome" | "titleMove" | "titleAnswer" | "titleCapture" | "titleGrab" | "titleScale" | "titleTurn" | "titlePalm" | "titleMate" | "titleFinale"
  | "knightLesson" | "knightButton" | "knightBody" | "knightWatch"
  | "titleKnightWelcome" | "titleKnightLeap" | "titleKnightBite" | "titleKnightFork" | "titleKnightQueen" | "titleKnightCrown" | "titleKnightGift" | "titleKnightStalemate" | "titleKnightFinale";

/** The lesson's own captions and buttons. `{n}` and `{total}` are filled in by {@link lessonUi}. */
export const LESSON_UI: Readonly<Record<LessonUiId, Six>> = {
  lesson: ["The First Lesson", "La primera lección", "La première leçon", "第一课", "最初のレッスン", "Di First Lesson"],
  stepOf: ["Step {n} of {total}", "Paso {n} de {total}", "Étape {n} sur {total}", "第 {n} 步，共 {total} 步", "ステップ {n}/{total}", "Step {n} for {total}"],
  skipStep: ["Skip step", "Saltar paso", "Passer l’étape", "跳过此步", "このステップを飛ばす", "Skip dis step"],
  skipLesson: ["Skip lesson", "Saltar lección", "Passer la leçon", "跳过课程", "レッスンを飛ばす", "Skip di lesson"],
  begin: ["Begin the battle", "Empezar la batalla", "Commencer la bataille", "开始战斗", "戦いを始める", "Start di battle"],
  practice: ["Practice", "Práctica", "Exercice", "练习", "練習", "Practice"],
  repeat: ["Hear it again", "Escuchar otra vez", "Réécouter", "再听一遍", "もう一度聞く", "Hear am again"],
  voiceFallback: ["Narration in English", "Narración en inglés", "Narration en anglais", "英语旁白", "英語のナレーション", "Narration for English"],
  offerTitle: ["New to Crownfall?", "¿Nuevo en Crownfall?", "Nouveau dans Crownfall ?", "初次来到 Crownfall？", "Crownfallは初めてですか？", "You new for Crownfall?"],
  offerBody: [
    "Learn by playing: a voiced lesson on the real board, about three minutes.",
    "Aprende jugando: una lección narrada en el tablero real, de unos tres minutos.",
    "Apprenez en jouant : une leçon commentée sur le vrai échiquier, environ trois minutes.",
    "边玩边学：在真实棋盘上的语音课程，约三分钟。",
    "遊びながら学べます。本物の盤で行う音声付きレッスンで、約3分です。",
    "Learn as you dey play: lesson wey get voice, for di real board, about three minutes.",
  ],
  offerTake: ["Take the First Lesson", "Hacer la primera lección", "Suivre la première leçon", "开始第一课", "最初のレッスンを受ける", "Take di First Lesson"],
  offerLater: ["Not now", "Ahora no", "Pas maintenant", "以后再说", "今はしない", "No be now"],
  button: ["First Lesson", "Primera lección", "Première leçon", "第一课", "最初のレッスン", "First Lesson"],
  titleWelcome: ["Welcome", "Bienvenida", "Bienvenue", "欢迎", "ようこそ", "Welcome"],
  titleMove: ["Your first move", "Tu primera jugada", "Votre premier coup", "第一步棋", "最初の一手", "Your first move"],
  titleAnswer: ["The answer", "La respuesta", "La réponse", "对手的回应", "相手の応手", "Di answer"],
  titleCapture: ["The duel", "El duelo", "Le duel", "决斗", "決闘", "Di duel"],
  titleGrab: ["Hold the world", "Sujeta el mundo", "Tenez le monde", "握住世界", "世界をつかむ", "Hold di world"],
  titleScale: ["Larger, smaller", "Más grande, más pequeño", "Plus grand, plus petit", "放大、缩小", "大きく、小さく", "Big, small"],
  titleTurn: ["Turn the world", "Gira el mundo", "Tournez le monde", "转动世界", "世界を回す", "Turn di world"],
  titlePalm: ["Your menu", "Tu menú", "Votre menu", "你的菜单", "あなたのメニュー", "Your menu"],
  titleMate: ["Check and checkmate", "Jaque y jaque mate", "Échec et mat", "将军与将死", "チェックとチェックメイト", "Check and checkmate"],
  titleFinale: ["A real battle", "Una batalla de verdad", "Une vraie bataille", "真正的战斗", "本当の戦い", "Real battle"],
  knightLesson: ["The Knight's Harrow", "La Siega del Caballo", "La Herse du Cavalier", "骑士的横扫", "騎士の蹂躙", "Di Knight Harrow"],
  knightButton: ["The Knight's Harrow", "La Siega del Caballo", "La Herse du Cavalier", "骑士的横扫", "騎士の蹂躙", "Di Knight Harrow"],
  knightBody: [
    "The most brutal Gambit on record, played move by move: the Knight's leap, the fork, a crowning and a stalemate.",
    "El Gambito más brutal de la historia, jugada a jugada: el salto del caballo, la horquilla, una coronación y un ahogado.",
    "Le Gambit le plus brutal de l’histoire, coup par coup : le saut du cavalier, la fourchette, un couronnement et un pat.",
    "史上最残酷的一局对决，一步步亲手下：马的跳跃、捉双、升变与逼和。",
    "最も残酷なギャンビットを一手ずつ。ナイトの跳躍、フォーク、昇格、そしてステイルメイト。",
    "Di most wicked Gambit, move by move: di Knight jump, di fork, one crowning and one stalemate.",
  ],
  knightWatch: ["Watch the whole Gambit", "Ver el Gambito entero", "Voir le Gambit en entier", "观看整局对决", "ギャンビットを通して見る", "Watch di whole Gambit"],
  titleKnightWelcome: ["One Knight, one army", "Un caballo, un ejército", "Un cavalier, une armée", "一匹马，一支军队", "一騎と一軍", "One Knight, one army"],
  titleKnightLeap: ["The Knight's leap", "El salto del caballo", "Le saut du cavalier", "马的跳跃", "ナイトの跳躍", "Di Knight jump"],
  titleKnightBite: ["First blood", "Primera sangre", "Premier sang", "首杀", "最初の一撃", "First blood"],
  titleKnightFork: ["The fork", "La horquilla", "La fourchette", "捉双", "フォーク", "Di fork"],
  titleKnightQueen: ["The Queen falls", "Cae la dama", "La dame tombe", "后倒下了", "クイーン陥落", "Di Queen fall"],
  titleKnightCrown: ["Crown a Knight", "Corona un caballo", "Couronnez un cavalier", "升变为马", "ナイトに昇格", "Crown one Knight"],
  titleKnightGift: ["Give it all away", "Regálalo todo", "Tout donner", "全部送掉", "すべてを差し出す", "Dash everything away"],
  titleKnightStalemate: ["Stalemate", "Ahogado", "Pat", "逼和", "ステイルメイト", "Stalemate"],
  titleKnightFinale: ["The whole Gambit", "El Gambito entero", "Le Gambit en entier", "整局对决", "ギャンビットの全容", "Di whole Gambit"],
};

/** How to do each step with the player's own input, under the caption (shown, not spoken). */
export const LESSON_HOW: Readonly<Record<Exclude<FirstLineId, "hint" | "practice">, Readonly<Record<LessonInput, Six>>>> = {
  welcome: {
    hands: ["Look down at the board.", "Mira hacia el tablero.", "Regardez l’échiquier.", "低头看向棋盘。", "盤を見下ろしてください。", "Look down for di board."],
    controllers: ["Look down at the board.", "Mira hacia el tablero.", "Regardez l’échiquier.", "低头看向棋盘。", "盤を見下ろしてください。", "Look down for di board."],
    mouse: ["Move the pointer over the board.", "Pasa el puntero por el tablero.", "Passez le pointeur sur l’échiquier.", "把指针移到棋盘上。", "ポインターを盤の上に動かしてください。", "Move di pointer go top di board."],
  },
  move: {
    hands: [
      "{hand:pinch|Pinch} the pawn, carry it, and open your fingers over the *glowing square*.",
      "{hand:pinch|Pellizca} el peón, llévalo y abre los dedos sobre la *casilla que brilla*.",
      "{hand:pinch|Pincez} le pion, portez-le et ouvrez les doigts au-dessus de la *case qui brille*.",
      "{hand:pinch|捏住}兵，把它带过去，在*发光的格子*上方松开手指。",
      "ポーンを{hand:pinch|つまんで}運び、*輝くマス*の上で指を開いてください。",
      "{hand:pinch|Pinch} di pawn, carry am, open your fingers for top di *square wey dey shine*.",
    ],
    controllers: [
      "Point at the pawn and press the {pad:trigger|trigger}, then at the *glowing square*.",
      "Apunta al peón y pulsa el {pad:trigger|gatillo}; luego, a la *casilla que brilla*.",
      "Visez le pion et appuyez sur la {pad:trigger|gâchette}, puis visez la *case qui brille*.",
      "指向兵并按下{pad:trigger|扳机}，再指向*发光的格子*。",
      "ポーンを指して{pad:trigger|トリガー}を押し、次に*輝くマス*を指してください。",
      "Point di pawn, press di {pad:trigger|trigger}, then point di *square wey dey shine*.",
    ],
    mouse: [
      "Click the pawn, then the *glowing square*. Arrow keys and {key:Enter} work too.",
      "Haz clic en el peón y luego en la casilla que brilla. También sirven las flechas y {key:Enter|Intro}.",
      "Cliquez sur le pion, puis sur la case qui brille. Les flèches et {key:Enter|Entrée} marchent aussi.",
      "点击兵，再点击发光的格子。也可以用方向键和{key:Enter|回车键}。",
      "ポーンをクリックし、次に輝くマスをクリックします。矢印キーと{key:Enter}も使えます。",
      "Click di pawn, then di square wey dey shine. Arrow keys and {key:Enter} go work too.",
    ],
  },
  answer: {
    hands: ["Pinch your pawn to pick it up.", "Pellizca tu peón para tomarlo.", "Pincez votre pion pour le prendre.", "捏住你的兵把它拿起。", "自分のポーンをつまんで持ち上げてください。", "Pinch your pawn make you carry am."],
    controllers: ["Point at your pawn and press the trigger.", "Apunta a tu peón y pulsa el gatillo.", "Visez votre pion et appuyez sur la gâchette.", "指向你的兵并按下扳机。", "自分のポーンを指してトリガーを押してください。", "Point your pawn and press di trigger."],
    mouse: ["Click your pawn.", "Haz clic en tu peón.", "Cliquez sur votre pion.", "点击你的兵。", "自分のポーンをクリックしてください。", "Click your pawn."],
  },
  capture: {
    hands: ["Carry it onto their pawn and open your fingers.", "Llévalo hasta su peón y abre los dedos.", "Portez-le sur son pion et ouvrez les doigts.", "把它带到对方的兵上，然后松开手指。", "相手のポーンの上まで運び、指を開いてください。", "Carry am go top im pawn, open your fingers."],
    controllers: ["Point at their pawn and press the trigger.", "Apunta a su peón y pulsa el gatillo.", "Visez son pion et appuyez sur la gâchette.", "指向对方的兵并按下扳机。", "相手のポーンを指してトリガーを押してください。", "Point im pawn and press di trigger."],
    mouse: ["Click their pawn.", "Haz clic en su peón.", "Cliquez sur son pion.", "点击对方的兵。", "相手のポーンをクリックしてください。", "Click im pawn."],
  },
  grab: {
    hands: [
      "Pinch the air above the board and pull it toward you.",
      "Pellizca el aire sobre el tablero y tira hacia ti.",
      "Pincez l’air au-dessus de l’échiquier et tirez vers vous.",
      "在棋盘上方的空中捏住，把它拉向你。",
      "盤の上の空中をつまんで、手前に引いてください。",
      "Pinch di air for top di board, pull am come your side.",
    ],
    controllers: ["Hold a grip button and pull.", "Mantén pulsado un botón de agarre y tira.", "Maintenez une touche de préhension et tirez.", "按住握持键并拉动。", "グリップボタンを押したまま引いてください。", "Hold one grip button and pull."],
    mouse: [
      "Drag across the board with the left mouse button.",
      "Arrastra sobre el tablero con el botón izquierdo del ratón.",
      "Faites glisser sur l’échiquier avec le bouton gauche de la souris.",
      "按住鼠标左键在棋盘上拖动。",
      "マウスの左ボタンで盤の上をドラッグしてください。",
      "Drag across di board with di left mouse button.",
    ],
  },
  scale: {
    hands: ["Pinch with both hands and draw them apart.", "Pellizca con las dos manos y sepáralas.", "Pincez des deux mains et écartez-les.", "双手捏住，然后向两侧拉开。", "両手でつまんで、左右に広げてください。", "Pinch with your two hands, draw dem apart."],
    controllers: [
      "Hold both grips and draw your hands apart, or push the right stick.",
      "Mantén ambos agarres y separa las manos, o empuja el stick derecho.",
      "Maintenez les deux préhensions et écartez les mains, ou poussez le stick droit.",
      "按住两个握持键并张开双手，或推动右摇杆。",
      "両方のグリップを押したまま手を広げるか、右スティックを倒してください。",
      "Hold di two grips, draw your hands apart, or push di right stick.",
    ],
    mouse: ["Turn the {mouse:wheel|mouse wheel}, or press {key:+} or {key:−}.", "Gira la {mouse:wheel|rueda del ratón} o pulsa {key:+} o {key:−}.", "Tournez la {mouse:wheel|molette}, ou appuyez sur {key:+} ou {key:−}.", "滚动{mouse:wheel|鼠标滚轮}，或按 {key:+} 或 {key:−}。", "{mouse:wheel|マウスホイール}を回すか、{key:+} か {key:−} を押してください。", "Turn di {mouse:wheel|mouse wheel}, or press {key:+} or {key:−}."],
  },
  turn: {
    hands: ["Pinch with both hands and turn them like a wheel.", "Pellizca con las dos manos y gíralas como un volante.", "Pincez des deux mains et tournez-les comme un volant.", "双手捏住，像转方向盘一样转动。", "両手でつまんで、ハンドルのように回してください。", "Pinch with your two hands, turn dem like steering."],
    controllers: ["Flick the right stick left or right.", "Mueve el stick derecho a izquierda o derecha.", "Poussez le stick droit à gauche ou à droite.", "向左或向右拨动右摇杆。", "右スティックを左右に倒してください。", "Flick di right stick go left or right."],
    mouse: ["{mouse:drag|Drag} sideways, or hold {key:Shift} and press {key:←} or {key:→}.", "{mouse:drag|Arrastra} hacia un lado, o mantén {key:Shift|Mayús} y pulsa {key:←} o {key:→}.", "{mouse:drag|Glissez} sur le côté, ou maintenez {key:Shift|Maj} et appuyez sur {key:←} ou {key:→}.", "横向{mouse:drag|拖动}，或按住 {key:Shift} 再按 {key:←} 或 {key:→}。", "横に{mouse:drag|ドラッグ}するか、{key:Shift}を押しながら {key:←} か {key:→} を押してください。", "{mouse:drag|Drag} go side, or hold {key:Shift} and press {key:←} or {key:→}."],
  },
  palm: {
    hands: ["Turn your palm toward your face.", "Gira la palma hacia tu cara.", "Tournez votre paume vers votre visage.", "把掌心转向你的脸。", "手のひらを顔に向けてください。", "Turn your palm face your face."],
    controllers: ["Turn your palm toward your face.", "Gira la palma hacia tu cara.", "Tournez votre paume vers votre visage.", "把掌心转向你的脸。", "手のひらを顔に向けてください。", "Turn your palm face your face."],
    mouse: ["Turn your palm toward your face.", "Gira la palma hacia tu cara.", "Tournez votre paume vers votre visage.", "把掌心转向你的脸。", "手のひらを顔に向けてください。", "Turn your palm face your face."],
  },
  mate: {
    hands: ["Carry the rook to the far end of its file, to d8.", "Lleva la torre al fondo de su columna, a d8.", "Portez la tour au bout de sa colonne, en d8.", "把车带到这一列的尽头，d8。", "ルークを列の奥、d8まで運んでください。", "Carry di rook go di far end of im line, for d8."],
    controllers: ["Point at the rook, then at d8.", "Apunta a la torre y luego a d8.", "Visez la tour, puis d8.", "指向车，再指向 d8。", "ルークを指し、次にd8を指してください。", "Point di rook, then point d8."],
    mouse: ["Click the rook, then d8.", "Haz clic en la torre y luego en d8.", "Cliquez sur la tour, puis sur d8.", "点击车，再点击 d8。", "ルークをクリックし、次にd8をクリックしてください。", "Click di rook, then d8."],
  },
  finale: {
    hands: ["Pinch Begin the battle.", "Pellizca Empezar la batalla.", "Pincez Commencer la bataille.", "捏选“开始战斗”。", "「戦いを始める」をつまんでください。", "Pinch Start di battle."],
    controllers: ["Point at Begin the battle and press the trigger.", "Apunta a Empezar la batalla y pulsa el gatillo.", "Visez Commencer la bataille et appuyez sur la gâchette.", "指向“开始战斗”并按下扳机。", "「戦いを始める」を指してトリガーを押してください。", "Point Start di battle and press di trigger."],
    mouse: ["Click Begin the battle.", "Haz clic en Empezar la batalla.", "Cliquez sur Commencer la bataille.", "点击“开始战斗”。", "「戦いを始める」をクリックしてください。", "Click Start di battle."],
  },
};

/** A move's how-to lines for each input: carry or point from one square to another. */
function moveHow(from: string, to: string): Readonly<Record<LessonInput, Six>> {
  return {
    hands: [
      `{hand:pinch|Pinch} the piece on ${from} and open your fingers over ${to}.`,
      `{hand:pinch|Pellizca} la pieza de ${from} y abre los dedos sobre ${to}.`,
      `{hand:pinch|Pincez} la pièce en ${from} et ouvrez les doigts au-dessus de ${to}.`,
      `{hand:pinch|捏住} ${from} 上的棋子，在 ${to} 上方松开手指。`,
      `${from}の駒を{hand:pinch|つまみ}、${to}の上で指を開いてください。`,
      `{hand:pinch|Pinch} di piece for ${from}, open your fingers for top ${to}.`,
    ],
    controllers: [
      `Point at ${from} and press the {pad:trigger|trigger}, then at ${to}.`,
      `Apunta a ${from} y pulsa el {pad:trigger|gatillo}; luego, a ${to}.`,
      `Visez ${from} et appuyez sur la {pad:trigger|gâchette}, puis visez ${to}.`,
      `指向 ${from} 并按下{pad:trigger|扳机}，再指向 ${to}。`,
      `${from}を指して{pad:trigger|トリガー}を押し、次に${to}を指してください。`,
      `Point ${from}, press di {pad:trigger|trigger}, then point ${to}.`,
    ],
    mouse: [
      `Click ${from}, then ${to}.`, `Haz clic en ${from} y luego en ${to}.`, `Cliquez sur ${from}, puis sur ${to}.`,
      `点击 ${from}，再点击 ${to}。`, `${from}をクリックし、次に${to}をクリックしてください。`, `Click ${from}, then ${to}.`,
    ],
  };
}

const KNIGHT_HOW: Readonly<Record<KnightLineId, Readonly<Record<LessonInput, Six>>>> = {
  knightWelcome: LESSON_HOW.welcome,
  knightLeap: moveHow("b1", "c3"),
  knightBite: moveHow("c5", "b7"),
  knightFork: moveHow("d6", "b7"),
  knightQueen: moveHow("b7", "d8"),
  knightCrown: {
    hands: [
      "{hand:pinch|Pinch} the Pawn on c7, open your fingers over c8, then choose the *Knight*.",
      "{hand:pinch|Pellizca} el peón de c7, abre los dedos sobre c8 y elige el *caballo*.",
      "{hand:pinch|Pincez} le pion en c7, ouvrez les doigts au-dessus de c8, puis choisissez le *cavalier*.",
      "{hand:pinch|捏住} c7 的兵，在 c8 上方松开手指，然后选择*马*。",
      "c7のポーンを{hand:pinch|つまみ}、c8の上で指を開き、*ナイト*を選んでください。",
      "{hand:pinch|Pinch} di Pawn for c7, open your fingers for top c8, then choose di *Knight*.",
    ],
    controllers: [
      "Point at c7, then at c8, then choose the *Knight*.", "Apunta a c7, luego a c8, y elige el *caballo*.", "Visez c7, puis c8, puis choisissez le *cavalier*.",
      "指向 c7，再指向 c8，然后选择*马*。", "c7を指し、次にc8を指して、*ナイト*を選んでください。", "Point c7, then c8, then choose di *Knight*.",
    ],
    mouse: [
      "Click c7, then c8, then choose the *Knight* (or press {key:N}).", "Haz clic en c7, luego en c8, y elige el *caballo* (o pulsa {key:N}).",
      "Cliquez sur c7, puis sur c8, puis choisissez le *cavalier* (ou appuyez sur {key:N}).", "点击 c7，再点击 c8，然后选择*马*（或按 {key:N}）。",
      "c7、c8の順にクリックし、*ナイト*を選んでください（{key:N}でも可）。", "Click c7, then c8, then choose di *Knight* (or press {key:N}).",
    ],
  },
  knightGift: moveHow("e2", "e4"),
  knightStalemate: moveHow("d8", "c6"),
  knightFinale: {
    hands: ["Pinch Watch the whole Gambit.", "Pellizca Ver el Gambito entero.", "Pincez Voir le Gambit en entier.", "捏选“观看整局对决”。", "「ギャンビットを通して見る」をつまんでください。", "Pinch Watch di whole Gambit."],
    controllers: ["Point at Watch the whole Gambit and press the trigger.", "Apunta a Ver el Gambito entero y pulsa el gatillo.", "Visez Voir le Gambit en entier et appuyez sur la gâchette.", "指向“观看整局对决”并按下扳机。", "「ギャンビットを通して見る」を指してトリガーを押してください。", "Point Watch di whole Gambit and press di trigger."],
    mouse: ["Click Watch the whole Gambit.", "Haz clic en Ver el Gambito entero.", "Cliquez sur Voir le Gambit en entier.", "点击“观看整局对决”。", "「ギャンビットを通して見る」をクリックしてください。", "Click Watch di whole Gambit."],
  },
};

const ALL_LINES: Readonly<Record<LessonLineId, Six>> = { ...LESSON_LINES, ...KNIGHT_LINES };
const ALL_HOW: Readonly<Record<LessonStepLineId, Readonly<Record<LessonInput, Six>>>> = { ...LESSON_HOW, ...KNIGHT_HOW };

const indexOf = (locale: Locale): number => Math.max(0, LESSON_LOCALES.indexOf(locale));

/** A spoken line in `locale` with its rich-text marks (shared/lessons/rich-text.ts), for the cards that draw them. */
export function lessonLineRich(id: LessonLineId, locale: Locale): string { return ALL_LINES[id][indexOf(locale)]; }
/** A spoken line's words in `locale` (its subtitle, and exactly what George says). */
export function lessonLine(id: LessonLineId, locale: Locale): string { return plainText(lessonLineRich(id, locale)); }

/** A caption or button in `locale`, with `{name}` filled from `values`. */
export function lessonUi(id: LessonUiId, locale: Locale, values: Readonly<Record<string, string | number>> = {}): string {
  return LESSON_UI[id][indexOf(locale)].replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole));
}

/** How to do a step with `input`, in `locale`, with its rich-text marks. */
export function lessonHowRich(step: LessonStepLineId, input: LessonInput, locale: Locale): string {
  return ALL_HOW[step][input][indexOf(locale)];
}
/** How to do a step with `input`, in `locale`, as plain words. */
export function lessonHow(step: LessonStepLineId, input: LessonInput, locale: Locale): string {
  return plainText(lessonHowRich(step, input, locale), input);
}

/** Characters George is asked to say in `locale`: every line of a lesson once (what one full set of takes costs). */
export function spokenCharacters(locale: Locale, lesson: "first" | "knights" = "first"): number {
  return Object.values(lesson === "first" ? LESSON_LINES : KNIGHT_LINES).reduce((sum, row) => sum + plainText(row[indexOf(locale)]).length, 0);
}

/** The lesson's entry on the menus (both Play screens), as rows for the menus' own table (shared/menu/localization.ts):
 * English source to Spanish, French, Simplified Chinese and Japanese, and to Nigerian Pidgin, so the Quest panel's
 * translate() and its font atlas (localeCharset) know them. */
const MENU_ENTRY: readonly LessonUiId[] = ["button", "offerTitle", "offerBody", "offerTake", "offerLater", "knightButton", "knightBody"];
export const LESSON_MENU_TRANSLATIONS: Readonly<Record<string, readonly [string, string, string, string]>> = Object.freeze(Object.fromEntries(
  MENU_ENTRY.map(id => { const row = LESSON_UI[id]; return [row[0], [row[1], row[2], row[3], row[4]] as const]; }),
));
export const LESSON_PIDGIN_TRANSLATIONS: Readonly<Record<string, string>> = Object.freeze(Object.fromEntries(MENU_ENTRY.map(id => [LESSON_UI[id][0], LESSON_UI[id][5]])));
