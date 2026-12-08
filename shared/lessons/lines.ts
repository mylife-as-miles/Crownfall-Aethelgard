/**
 * Every word of the lessons (registry.ts) in Crownfall's six languages, in the First Lesson's form
 * (shared/play/tutorial/lines.ts): a row is a tuple of all six, en, es, fr, zh-CN, ja, pcm, so none can be left out.
 *
 * What George says is the caption; it is input-neutral ("choose", "open", "take wing"), so one take serves the mouse,
 * a gamepad, hands and controllers. The line under the caption says how, for the input in use: a step's own how-to line
 * where it has one, otherwise a template for its gesture filled with the control's name as the menu itself shows it
 * (CONTROL_NAMES, translated by the menus' own table). The observer panels of House Ealdholt are English on screen, so
 * the lines name their controls (Views, Overview, Eagle, Time, Sky, Watch) in English in every language, as the player
 * sees them. Spanish uses tú and French vous, as the menus do. The Simplified Chinese, Japanese and Nigerian Pidgin lines
 * are the author's own and need a native review (docs/lessons.md, web/src/assets/audio/lessons/PROVENANCE.md).
 */
import type { Locale } from "../menu/localization";
import type { Six } from "../play/tutorial/lines";
import { LESSON_LOCALES, LESSON_UI } from "../play/tutorial/lines";
import type { LessonDemo, LessonId, LessonInput, LessonLineKey } from "./registry";
import { plainText } from "./rich-text";

export type { Six };
export { LESSON_LOCALES as LESSONS_LOCALES };

/** What George says in each step (its caption), by `<lesson>.<step>`. */
export const LESSONS_LINES: Readonly<Record<string, Six>> = {
  // Welcome
  "welcome.home": [
    "Welcome to the hall of Crownfall. Begin at *Home*, where your house is kept.",
    "Bienvenido a la sala de Crownfall. Empieza por *Inicio*, donde se guarda tu casa.",
    "Bienvenue dans la grande salle de Crownfall. Commencez par *Accueil*, où votre maison est gardée.",
    "欢迎来到 Crownfall 的大厅。从“*主页*”开始，那里守护着你的家族。",
    "Crownfallの広間へようこそ。まずは「*ホーム*」へ。あなたの家がそこにあります。",
    "Welcome to Crownfall hall. Start for *Home*, where dem keep your house.",
  ],
  "welcome.legacy": [
    "*My Legacy* is House Ealdholt: watch your village unseen, bend time and weather, follow its people.",
    "*Mi legado* es House Ealdholt: vela por tu aldea sin ser visto, domina su tiempo y su clima, sigue a su gente.",
    "*Mon héritage*, c’est House Ealdholt : veillez sur votre village sans être vu, réglez son temps, son ciel, suivez ses gens.",
    "“*我的传承*”就是 House Ealdholt：暗中守望你的村庄，掌控时间与天气，跟随村民的一天。",
    "「*我が遺産*」はHouse Ealdholt。姿を見せずに村を見守り、時と天気を操り、村人を見届けましょう。",
    "*My Legacy* na House Ealdholt: watch your village, nobody go see you, control im time and weather, follow im people.",
  ],
  "welcome.play": [
    "On *Play*, battles begin: against the computer, against a friend, or in the story's Chapters.",
    "En *Jugar* empiezan las batallas: contra el ordenador, contra un amigo o en los Capítulos de la historia.",
    "Dans *Jouer*, les batailles commencent : contre l’ordinateur, contre un ami, ou dans les Chapitres de l’histoire.",
    "在“*开始游戏*”里展开战斗：对战电脑、对战朋友，或进入故事的章节。",
    "「*プレイ*」で戦いが始まります。コンピューターと、友人と、あるいは物語のチャプターで。",
    "For *Play*, battle dey start: against computer, against your friend, or inside di story Chapters.",
  ],
  "welcome.settings": [
    "*Showcase* lets you watch the board come alive. *Settings* keeps your language, comfort and sound.",
    "*Exhibición* te deja ver cómo cobra vida el tablero. *Ajustes* guarda tu idioma, tu comodidad y el sonido.",
    "La *Vitrine* vous montre l’échiquier prendre vie. Les *Paramètres* gardent votre langue, votre confort et le son.",
    "“*展示*”让你看到棋盘焕发生机。“*设置*”里有语言、舒适度与声音。",
    "「*ショーケース*」では盤が動き出す様子を見られます。「*設定*」には言語、快適さ、音があります。",
    "*Showcase* go show you as di board dey come alive. *Settings* hold your language, comfort and sound.",
  ],
  "welcome.lessons": [
    "In *General*, every lesson waits, whenever you want to hear one again.",
    "En *General* esperan todas las lecciones, siempre que quieras volver a oír una.",
    "Dans *Général*, chaque leçon vous attend, dès que vous voulez la réentendre.",
    "在“*常规*”里，每一课都在等你，随时可以重听。",
    "「*一般*」には、すべてのレッスンが待っています。いつでももう一度聞けます。",
    "For *General*, every lesson dey wait, anytime you wan hear am again.",
  ],
  // House Ealdholt
  "ealdholt.time": [
    "You watch over Ealdholt, unseen. *Time* is yours: hasten the day, or let it rest.",
    "Velas por Ealdholt sin ser visto. El *tiempo* es tuyo: apresura el día o déjalo reposar.",
    "Vous veillez sur Ealdholt sans être vu. Le *temps* est à vous : pressez le jour, ou laissez-le reposer.",
    "你在暗中守望 Ealdholt。*时间*由你掌控：让白昼加快，或让它停歇。",
    "あなたは見えない守り手。*時*を早めることも、止めることもできます。",
    "You dey watch Ealdholt, nobody dey see you. *Time* na your own: make di day run, or make e rest.",
  ],
  "ealdholt.weather": [
    "The *sky* answers you as well. Call rain, a storm, or clear light.",
    "El *cielo* también te responde. Llama a la lluvia, a la tormenta o a la luz clara.",
    "Le *ciel* vous répond aussi. Appelez la pluie, l’orage, ou une lumière claire.",
    "*天空*也听从你。唤来细雨、风暴，或明朗的天光。",
    "*空*もあなたに応えます。雨を、嵐を、あるいは澄んだ光を呼んでください。",
    "Di *sky* go answer you too. Call rain, storm, or clear light.",
  ],
  "ealdholt.follow": [
    "Choose one of your people, and follow them through their day.",
    "Elige a uno de los tuyos y síguelo a lo largo de su día.",
    "Choisissez l’un des vôtres, et suivez-le au fil de sa journée.",
    "选择一位村民，跟随他度过这一天。",
    "村人を一人選び、その一日を見守ってください。",
    "Choose one of your people, follow dem as dem dey do dem day.",
  ],
  "ealdholt.overview": [
    "Open *Views* and choose *Overview*, to look down on the whole village.",
    "Abre *Views* y elige *Overview* para contemplar toda la aldea desde lo alto.",
    "Ouvrez *Views* et choisissez *Overview*, pour contempler tout le village d’en haut.",
    "打开 *Views*，选择 *Overview*，俯瞰整个村庄。",
    "*Views*を開いて*Overview*を選ぶと、村全体を見下ろせます。",
    "Open *Views*, choose *Overview*, make you look down on di whole village.",
  ],
  "ealdholt.eagle": [
    "Take wing as the *eagle* and fly where you will. Then return to your watch.",
    "Alza el vuelo como el *águila* y vuela adonde quieras. Después, vuelve a tu vigilia.",
    "Prenez votre envol en *aigle* et volez où bon vous semble. Puis revenez à votre veille.",
    "化身为*鹰*，展翅飞向任何地方。然后回到你的守望。",
    "*鷲*となって舞い上がり、思うままに飛んでください。そして見守りに戻りましょう。",
    "Fly as di *eagle*, go anywhere you like. Then come back to your watch.",
  ],
  "ealdholt.map": [
    "And the *great map* shows you all the land at once.",
    "Y el *gran mapa* te muestra toda la tierra de una vez.",
    "Et la *grande carte* vous montre toutes les terres d’un seul regard.",
    "而*大地图*让你一眼看尽整片土地。",
    "そして*大きな地図*が、この地のすべてを一度に見せてくれます。",
    "And di *big map* go show you di whole land at once.",
  ],
  "ealdholt.tray": [
    "Your *tray* rests beside your hand. Every power over the village is there.",
    "Tu *bandeja* descansa junto a tu mano. Todo tu poder sobre la aldea está ahí.",
    "Votre *plateau* repose près de votre main. Tout votre pouvoir sur le village s’y trouve.",
    "*托盘*就在你手边。你掌控村庄的一切力量都在这里。",
    "*トレイ*はあなたの手元にあります。村を治める力はすべてそこに。",
    "Your *tray* dey near your hand. All your power over di village dey there.",
  ],
  "ealdholt.eagle-seat": [
    "Choose *Eagle*, to watch from on high.",
    "Elige *Eagle* para observar desde lo alto.",
    "Choisissez *Eagle*, pour veiller depuis les hauteurs.",
    "选择 *Eagle*，从高处守望。",
    "*Eagle*を選んで、高みから見守りましょう。",
    "Choose *Eagle*, make you watch from up.",
  ],
  "ealdholt.perch": [
    "Pick a perch: the village, the western fort, the temple, the riverside, or the whole land.",
    "Elige una atalaya: la aldea, el fuerte del oeste, el templo, la ribera o toda la tierra.",
    "Choisissez un perchoir : le village, le fort de l’ouest, le temple, la rive, ou toutes les terres.",
    "选一处栖所：村庄、西边的要塞、神庙、河畔，或整片土地。",
    "止まり場所を選んでください。村、西の砦、神殿、川辺、あるいはこの地全体。",
    "Pick where you go sit: di village, di western fort, di temple, di riverside, or di whole land.",
  ],
  "ealdholt.teleport": [
    "Stand among your people at full size. Point where you would go, and let go to arrive.",
    "Camina entre tu gente a tamaño real. Señala adónde quieres ir y suelta para llegar.",
    "Tenez-vous parmi vos gens, en grandeur réelle. Visez où aller, puis relâchez pour y être.",
    "以真实大小置身村民之间。指向想去的地方，松开即可到达。",
    "等身大で村人たちの間に立ちましょう。行きたい場所を指し、離せばそこへ着きます。",
    "Stand with your people for full size. Point where you wan go, leave am, you go reach there.",
  ],
  "ealdholt.comfort": [
    "Turn, and the edges of your view darken to keep you steady. The tray holds these choices.",
    "Al girar, los bordes de tu vista se oscurecen para darte firmeza. La bandeja guarda estas opciones.",
    "Tournez : les bords de votre vue s’assombrissent pour vous garder stable. Le plateau garde ces choix.",
    "转身时，视野边缘会变暗，帮你保持平稳。这些选项都在托盘上。",
    "向きを変えると視界の端が暗くなり、体を安定させます。設定はトレイにあります。",
    "When you turn, di side of your eye go dark make you steady. Di tray get all dis choices.",
  ],
  // Play setup
  "play-setup.field": [
    "Every battle needs a *field*. Choose where yours is fought.",
    "Toda batalla necesita un *campo*. Elige dónde se librará la tuya.",
    "Toute bataille a besoin d’un *champ*. Choisissez où la vôtre aura lieu.",
    "每场战斗都需要*战场*。选择你的战场。",
    "どの戦いにも*戦場*が要ります。あなたの戦場を選んでください。",
    "Every battle need *field*. Choose where your own go happen.",
  ],
  "play-setup.clock": [
    "Set a *clock* for a quick battle, or leave it untimed.",
    "Pon un *reloj* para una batalla rápida, o déjala sin tiempo.",
    "Réglez une *pendule* pour une bataille rapide, ou jouez sans limite.",
    "设定*计时*来一场快棋，或者不限时。",
    "早く決着をつけたいなら*持ち時間*を。時間無制限でもかまいません。",
    "Set *clock* for quick battle, or leave am without time.",
  ],
  "play-setup.computer": [
    "Choose how hard the computer fights.",
    "Elige con cuánta fuerza lucha el ordenador.",
    "Choisissez avec quelle force l’ordinateur se bat.",
    "选择电脑的强度。",
    "コンピューターの強さを選んでください。",
    "Choose how hard di computer go fight.",
  ],
  "play-setup.rival": [
    "Then choose the *kingdom* you will face.",
    "Luego elige el *reino* al que te enfrentarás.",
    "Puis choisissez le *royaume* que vous affronterez.",
    "然后选择你要面对的*王国*。",
    "次に、対戦する*王国*を選んでください。",
    "Then choose di *kingdom* wey you go face.",
  ],
  "play-setup.armies": [
    "In a *Local Duel*, each player leads a kingdom of their own.",
    "En un *Duelo local*, cada jugador dirige su propio reino.",
    "Dans un *Duel local*, chaque joueur mène son propre royaume.",
    "在*本地对战*中，每位玩家各自率领一个王国。",
    "*ローカル対戦*では、それぞれのプレイヤーが自分の王国を率います。",
    "For Duel for this device, each player dey lead im own kingdom.",
  ],
  "play-setup.start": [
    "When all is set, begin. New to the board? The *First Lesson* waits on *Play*.",
    "Cuando todo esté listo, empieza. ¿Nuevo en el tablero? La *primera lección* te espera en *Jugar*.",
    "Quand tout est prêt, commencez. Nouveau sur l’échiquier ? La *première leçon* vous attend dans *Jouer*.",
    "一切就绪，便开始吧。初次接触棋盘？*第一课*就在“*开始游戏*”里等你。",
    "準備が整ったら始めましょう。盤は初めてですか？「*プレイ*」で*最初のレッスン*が待っています。",
    "When everything don set, start. You new for di board? Di *First Lesson* dey wait for *Play*.",
  ],
  // In the match
  "match.view": [
    "Turn the world, and see the field from any side.",
    "Gira el mundo y mira el campo desde cualquier lado.",
    "Tournez le monde, et voyez le champ sous tous les angles.",
    "转动世界，从任何一侧观看战场。",
    "世界を回して、どの方向からでも戦場を見てください。",
    "Turn di world, make you see di field from any side.",
  ],
  "match.move": [
    "Make your move. When two pieces meet, they duel, with steel and spells.",
    "Haz tu jugada. Cuando dos piezas se encuentran, se baten con acero y hechizos.",
    "Jouez votre coup. Quand deux pièces se rencontrent, elles s’affrontent, par l’acier et les sorts.",
    "走出你的一步。两枚棋子相遇，便以刀剑与法术决斗。",
    "あなたの一手を。二つの駒が出会えば、剣と魔法で決闘します。",
    "Make your move. When two pieces meet, dem go fight with steel and spell.",
  ],
  "match.flip": [
    "Flip the board, to stand on the other side.",
    "Gira el tablero para ponerte del otro lado.",
    "Retournez l’échiquier, pour passer de l’autre côté.",
    "翻转棋盘，站到另一边。",
    "盤を反転して、反対側に立ってみましょう。",
    "Turn di board round, make you stand for di other side.",
  ],
  "match.pause": [
    "Pause whenever you need: settings, a fresh start, or the way out.",
    "Pausa cuando lo necesites: ajustes, empezar de nuevo o la salida.",
    "Mettez en pause quand vous voulez : réglages, nouveau départ, ou la sortie.",
    "随时可以暂停：设置、重新开始，或离开。",
    "いつでも一時停止できます。設定、やり直し、あるいは退出も。",
    "Pause anytime you need: settings, fresh start, or di way out.",
  ],
  "match.replays": [
    "Every battle is kept. Watch it again in *Showcase*, under *Match Replays*.",
    "Cada batalla se guarda. Vuelve a verla en *Exhibición*, en *Repeticiones*.",
    "Chaque bataille est gardée. Revoyez-la dans la *Vitrine*, sous *Rediffusions*.",
    "每场战斗都会保存。在“*展示*”的“*对局回放*”里重看。",
    "すべての戦いは残ります。「*ショーケース*」の「*対局リプレイ*」でもう一度見られます。",
    "Dem dey keep every battle. Watch am again for *Showcase*, under *Watch matches again*.",
  ],
  // Chapters, Chronicles, Showcase, Settings
  "chapters.prologue": [
    "The story is told in chapters. It begins with the *Prologue*.",
    "La historia se cuenta en capítulos. Empieza con el *prólogo*.",
    "L’histoire se raconte en chapitres. Elle commence par le *prologue*.",
    "故事分章讲述，从*序章*开始。",
    "物語はチャプターごとに語られます。始まりは*プロローグ*です。",
    "Dem dey tell di story chapter by chapter. E start with di *Prologue*.",
  ],
  "chapters.back": [
    "Watch it, and the next chapter opens. Come back whenever you wish.",
    "Mírala y se abrirá el siguiente capítulo. Vuelve cuando quieras.",
    "Regardez-le, et le chapitre suivant s’ouvre. Revenez quand vous voulez.",
    "看完它，下一章便会开启。随时回来。",
    "見終えれば次のチャプターが開きます。いつでも戻ってきてください。",
    "Watch am, and di next chapter go open. Come back anytime you like.",
  ],
  "chronicles.eras": [
    "The *Chronicles* keep this land's history. Move along the eras.",
    "Las *Crónicas* guardan la historia de esta tierra. Recorre las eras.",
    "Les *Chroniques* gardent l’histoire de ces terres. Parcourez les époques.",
    "*编年史*记载着这片土地的历史。沿着各个时代前行。",
    "*年代記*はこの地の歴史を記しています。時代をたどってください。",
    "Di *Chronicles* hold di history of dis land. Move along di eras.",
  ],
  "chronicles.record": [
    "Open a record, to read what happened there.",
    "Abre un registro para leer lo que ocurrió allí.",
    "Ouvrez un récit, pour lire ce qui s’y est passé.",
    "打开一则记录，读一读那里发生的事。",
    "記録を開いて、そこで起きたことを読んでください。",
    "Open one record, make you read wetin happen there.",
  ],
  "chronicles.back": [
    "Leave when you wish. The history will wait for you.",
    "Sal cuando quieras. La historia te esperará.",
    "Partez quand vous voulez. L’histoire vous attendra.",
    "想离开时就离开，历史会等着你。",
    "いつでも戻れます。歴史はあなたを待っています。",
    "Comot anytime you like. Di history go wait for you.",
  ],
  "showcase.choose": [
    "*Showcase* is for watching: AI battles, the arenas, and your saved replays.",
    "*Exhibición* es para mirar: batallas de IA, las arenas y tus repeticiones guardadas.",
    "La *Vitrine*, c’est pour regarder : batailles d’IA, arènes, et vos rediffusions.",
    "“*展示*”用来观赏：电脑对战、竞技场，以及你保存的回放。",
    "「*ショーケース*」は見るための場所。AI対戦、アリーナ、保存したリプレイがあります。",
    "*Showcase* na for watching: computer battles, di arenas, and di matches wey you save.",
  ],
  "showcase.open": [
    "Open one to begin.",
    "Abre una para empezar.",
    "Ouvrez-en une pour commencer.",
    "打开一项开始吧。",
    "どれかを開いて始めましょう。",
    "Open one make you start.",
  ],
  "settings.general": [
    "Open *General*: your language and every lesson are there.",
    "Abre *General*: tu idioma y todas las lecciones están ahí.",
    "Ouvrez *Général* : votre langue et toutes les leçons s’y trouvent.",
    "打开“*常规*”：语言和所有课程都在这里。",
    "「*一般*」を開いてください。言語とすべてのレッスンがあります。",
    "Open *General*: your language and every lesson dey there.",
  ],
  "settings.language": [
    "Choose your *language*. The menus, the captions and my voice will follow.",
    "Elige tu *idioma*. Los menús, los subtítulos y mi voz te seguirán.",
    "Choisissez votre *langue*. Les menus, les sous-titres et ma voix suivront.",
    "选择你的*语言*。菜单、字幕和我的声音都会随之改变。",
    "*言語*を選んでください。メニューも字幕も、私の声もそれに従います。",
    "Choose your *language*. Di menus, di captions and my voice go follow am.",
  ],
  "settings.back": [
    "*Comfort* and *sound* wait on the other pages, whenever you need them.",
    "La *comodidad* y el *sonido* esperan en las otras páginas, cuando los necesites.",
    "Le *confort* et le *son* vous attendent dans les autres pages, quand il le faut.",
    "*舒适度*与*声音*在其他页面，随时可用。",
    "*快適さ*と*音*の設定は、ほかのページにあります。必要なときにどうぞ。",
    "*Comfort* and *sound* dey wait for di other pages, anytime you need dem.",
  ],
  // Milestone 2 (vr-mr, vr-hands, vr-online): captions; not voiced in this branch.
  "mixed-reality.enter": [
    "Bring the battle into your own room.",
    "Trae la batalla a tu propia habitación.",
    "Faites entrer la bataille dans votre pièce.",
    "把战斗带进你自己的房间。",
    "戦いをあなたの部屋に呼び込みましょう。",
    "Bring di battle enter your own room.",
  ],
  "mixed-reality.table": [
    "Look at a table, and let the board find it.",
    "Mira una mesa y deja que el tablero la encuentre.",
    "Regardez une table, et laissez l’échiquier la trouver.",
    "看向一张桌子，让棋盘找到它。",
    "テーブルを見てください。盤がそれを見つけます。",
    "Look one table, make di board find am.",
  ],
  "mixed-reality.place": [
    "Set the board down where you want it.",
    "Deja el tablero donde lo quieras.",
    "Posez l’échiquier où vous le souhaitez.",
    "把棋盘放在你想要的位置。",
    "盤を好きな場所に置いてください。",
    "Put di board down where you want am.",
  ],
  "hand-menu.palm": [
    "Turn your *palm* toward you, and your menu opens in your hand.",
    "Vuelve la *palma* hacia ti, y tu menú se abrirá en tu mano.",
    "Tournez votre *paume* vers vous, et votre menu s’ouvre dans votre main.",
    "把*掌心*转向自己，菜单就会在手中打开。",
    "*手のひら*を自分に向けると、手の中にメニューが開きます。",
    "Turn your *palm* face you, and your menu go open for your hand.",
  ],
  "hand-menu.choose": [
    "Touch a choice with a fingertip.",
    "Toca una opción con la punta del dedo.",
    "Touchez un choix du bout du doigt.",
    "用指尖点选一项。",
    "指先で項目に触れてください。",
    "Touch one choice with your finger tip.",
  ],
  "hand-menu.close": [
    "Turn your hand away, and it closes.",
    "Aparta la mano, y se cerrará.",
    "Détournez la main, et il se ferme.",
    "把手转开，菜单就会关闭。",
    "手を返すと閉じます。",
    "Turn your hand away, and e go close.",
  ],
  "online-duel.create": [
    "To play a friend far away, create a room.",
    "Para jugar con un amigo lejano, crea una sala.",
    "Pour jouer avec un ami lointain, créez un salon.",
    "想和远方的朋友对弈，就创建一个房间。",
    "遠くの友人と遊ぶには、ルームを作ってください。",
    "To play with friend wey dey far, create room.",
  ],
  "online-duel.share": [
    "Share its code with them.",
    "Comparte su código con él.",
    "Partagez-lui son code.",
    "把房间代码分享给对方。",
    "そのコードを友人に伝えてください。",
    "Share im code with dem.",
  ],
  "online-duel.join": [
    "Or enter a friend's code, to join their room.",
    "O escribe el código de un amigo para unirte a su sala.",
    "Ou saisissez le code d’un ami, pour rejoindre son salon.",
    "或者输入朋友的代码，加入他的房间。",
    "または友人のコードを入力して、そのルームに入ってください。",
    "Or put your friend code, make you join im room.",
  ],
};

/** Each lesson's name and one line on what it teaches (the offer, the Lessons list). */
export const LESSONS_TITLES: Readonly<Record<LessonId, Six>> = {
  first: LESSON_UI.lesson,
  welcome: ["Welcome", "Bienvenida", "Bienvenue", "欢迎", "ようこそ", "Welcome"],
  ealdholt: ["House Ealdholt", "House Ealdholt", "House Ealdholt", "House Ealdholt", "House Ealdholt", "House Ealdholt"],
  "play-setup": ["Setting up a battle", "Preparar una batalla", "Préparer une bataille", "布置一场战斗", "戦いの準備", "How to set battle"],
  match: ["In the battle", "En la batalla", "Dans la bataille", "战斗之中", "戦いの中で", "Inside di battle"],
  chapters: ["Chapters", "Capítulos", "Chapitres", "章节", "チャプター", "Chapters"],
  chronicles: ["Chronicles", "Crónicas", "Chroniques", "编年史", "年代記", "Chronicles"],
  showcase: ["Showcase", "Exhibición", "Vitrine", "展示", "ショーケース", "Showcase"],
  settings: ["Settings", "Ajustes", "Paramètres", "设置", "設定", "Settings"],
  "mixed-reality": ["Mixed Reality", "Realidad mixta", "Réalité mixte", "混合现实", "複合現実", "Mixed Reality"],
  "hand-menu": ["The hand menu", "El menú de la mano", "Le menu de la main", "手部菜单", "ハンドメニュー", "Di hand menu"],
  "online-duel": ["Online Duel", "Duelo en línea", "Duel en ligne", "在线对战", "オンライン対戦", "Online Duel"],
};

export const LESSONS_SUMMARIES: Readonly<Record<LessonId, Six>> = {
  first: [
    "The board itself: your first moves, a duel and a checkmate.",
    "El tablero en sí: tus primeras jugadas, un duelo y un jaque mate.",
    "L’échiquier lui-même : vos premiers coups, un duel et un échec et mat.",
    "棋盘本身：你的第一步、一场决斗和一次将死。",
    "盤そのもの。最初の一手、決闘、そしてチェックメイト。",
    "Di board itself: your first moves, one duel and checkmate.",
  ],
  welcome: [
    "Find your way around: Home, Play, Showcase and Settings.",
    "Oriéntate: Inicio, Jugar, Exhibición y Ajustes.",
    "Repérez-vous : Accueil, Jouer, Vitrine et Paramètres.",
    "熟悉大厅：主页、开始游戏、展示和设置。",
    "広間の案内。ホーム、プレイ、ショーケース、設定。",
    "Know your way: Home, Play, Showcase and Settings.",
  ],
  ealdholt: [
    "Watch over your village: time, the sky, your people, the eagle and the map.",
    "Vela por tu aldea: el tiempo, el cielo, tu gente, el águila y el mapa.",
    "Veillez sur votre village : le temps, le ciel, vos gens, l’aigle et la carte.",
    "守望你的村庄：时间、天空、村民、雄鹰与地图。",
    "村を見守る。時間、空、村人、鷲、そして地図。",
    "Watch your village: time, di sky, your people, di eagle and di map.",
  ],
  "play-setup": [
    "The battlefield, the clock, the computer or a friend, and the start.",
    "El campo de batalla, el reloj, el ordenador o un amigo, y el comienzo.",
    "Le champ de bataille, la pendule, l’ordinateur ou un ami, et le départ.",
    "战场、计时、电脑或朋友，以及开局。",
    "戦場、持ち時間、コンピューターか友人、そして開始。",
    "Di battlefield, di clock, computer or friend, and di start.",
  ],
  match: [
    "The view, your moves, the pause menu and your replays.",
    "La vista, tus jugadas, el menú de pausa y tus repeticiones.",
    "La vue, vos coups, le menu pause et vos rediffusions.",
    "视角、走棋、暂停菜单与回放。",
    "視点、指し手、一時停止メニュー、リプレイ。",
    "Di view, your moves, di pause menu and your replays.",
  ],
  chapters: [
    "Where the story is told, chapter by chapter.",
    "Donde se cuenta la historia, capítulo a capítulo.",
    "Là où l’histoire se raconte, chapitre après chapitre.",
    "故事在此逐章展开。",
    "物語がチャプターごとに語られる場所。",
    "Where dem dey tell di story, chapter by chapter.",
  ],
  chronicles: [
    "The history of this land, era by era.",
    "La historia de esta tierra, era a era.",
    "L’histoire de ces terres, époque par époque.",
    "这片土地的历史，一个时代接一个时代。",
    "この地の歴史を、時代ごとに。",
    "Di history of dis land, era by era.",
  ],
  showcase: [
    "AI battles, the arenas and your saved replays.",
    "Batallas de IA, las arenas y tus repeticiones guardadas.",
    "Batailles d’IA, arènes et vos rediffusions.",
    "电脑对战、竞技场与已保存的回放。",
    "AI対戦、アリーナ、保存したリプレイ。",
    "Computer battles, di arenas and di matches wey you save.",
  ],
  settings: [
    "Language, comfort, sound, and every lesson.",
    "Idioma, comodidad, sonido y todas las lecciones.",
    "Langue, confort, son, et toutes les leçons.",
    "语言、舒适度、声音，以及所有课程。",
    "言語、快適さ、音、そしてすべてのレッスン。",
    "Language, comfort, sound, and every lesson.",
  ],
  "mixed-reality": [
    "Set the board on a table in your own room.",
    "Coloca el tablero sobre una mesa de tu habitación.",
    "Posez l’échiquier sur une table de votre pièce.",
    "把棋盘放在你房间的桌子上。",
    "部屋のテーブルに盤を置く。",
    "Put di board for table inside your room.",
  ],
  "hand-menu": [
    "Your menu, in the palm of your hand.",
    "Tu menú, en la palma de la mano.",
    "Votre menu, au creux de la main.",
    "你的菜单，就在掌心。",
    "手のひらの中のメニュー。",
    "Your menu, inside your palm.",
  ],
  "online-duel": [
    "Create a room, share its code, and play a friend far away.",
    "Crea una sala, comparte su código y juega con un amigo lejano.",
    "Créez un salon, partagez son code, et jouez avec un ami lointain.",
    "创建房间、分享代码，与远方的朋友对弈。",
    "ルームを作り、コードを伝え、遠くの友人と対戦する。",
    "Create room, share im code, play with friend wey dey far.",
  ],
};

export type LessonsUiId =
  | "lessons" | "lesson" | "stepOf" | "skipStep" | "skipLesson" | "repeat" | "voiceFallback" | "captionOnly"
  | "offerTitle" | "showMe" | "notNow" | "done" | "replay" | "statusCompleted" | "statusSkipped" | "statusNew" | "statusStarted" | "lessonsHint" | "showMeLabel";

/** The lessons' own buttons and labels. `{n}`, `{total}` and `{title}` are filled in by {@link lessonsUi}. */
export const LESSONS_UI: Readonly<Record<LessonsUiId, Six>> = {
  lessons: ["Lessons", "Lecciones", "Leçons", "课程", "レッスン", "Lessons"],
  lesson: ["Lesson", "Lección", "Leçon", "课程", "レッスン", "Lesson"],
  stepOf: LESSON_UI.stepOf,
  skipStep: LESSON_UI.skipStep,
  skipLesson: LESSON_UI.skipLesson,
  repeat: LESSON_UI.repeat,
  voiceFallback: LESSON_UI.voiceFallback,
  captionOnly: ["Captions only for this step", "Solo subtítulos en este paso", "Sous-titres seuls pour cette étape", "此步仅有字幕", "このステップは字幕のみです", "Na only captions for dis step"],
  offerTitle: ["A short lesson", "Una lección breve", "Une courte leçon", "一节短课", "短いレッスン", "Short lesson"],
  showMe: ["Show me", "Enséñame", "Montrez-moi", "教我", "教えて", "Show me"],
  notNow: LESSON_UI.offerLater,
  done: ["Lesson learned", "Lección aprendida", "Leçon apprise", "本课完成", "レッスン完了", "You don learn am"],
  replay: ["Replay", "Repetir", "Rejouer", "重温", "もう一度", "Play am again"],
  statusCompleted: ["Completed", "Completada", "Terminée", "已完成", "完了", "E don finish"],
  statusSkipped: ["Skipped", "Omitida", "Passée", "已跳过", "スキップ済み", "You skip am"],
  statusStarted: ["Started", "Empezada", "Commencée", "已开始", "開始済み", "You don start am"],
  statusNew: ["Not taken yet", "Aún sin hacer", "Pas encore suivie", "尚未学习", "未受講", "You never take am"],
  lessonsHint: [
    "Replay any lesson. Each one is short, voiced, and played on the real screen.",
    "Repite cualquier lección. Todas son breves, narradas y se juegan en la pantalla real.",
    "Rejouez n’importe quelle leçon. Chacune est courte, commentée, et jouée sur le vrai écran.",
    "重温任意一课。每一课都很简短、有语音，并在真实界面上进行。",
    "どのレッスンももう一度受けられます。どれも短く、音声付きで、本物の画面で行います。",
    "Play any lesson again. Each one short, e get voice, and you go do am for di real screen.",
  ],
  showMeLabel: ["Show me: {title}", "Enséñame: {title}", "Montrez-moi : {title}", "教我：{title}", "教えて：{title}", "Show me: {title}"],
};

type HowKind = "press" | "hover" | "key" | "poke";
/** The line under the caption, for a gesture, filled with the control's name (`{control}`) and key (`{key}`). */
export const LESSONS_HOW_TEMPLATES: Readonly<Record<HowKind, Readonly<Record<LessonInput, Six>>>> = {
  press: {
    mouse: ["Click *{control}*.", "Haz clic en *{control}*.", "Cliquez sur *{control}*.", "点击“*{control}*”。", "「*{control}*」をクリックしてください。", "Click *{control}*."],
    gamepad: ["Move to *{control}* and press {select}.", "Ve a *{control}* y pulsa {select}.", "Allez sur *{control}* et appuyez sur {select}.", "移到“*{control}*”并按 {select}。", "「*{control}*」に移動して {select} を押してください。", "Go *{control}* and press {select}."],
    hands: ["Pinch *{control}*.", "Pellizca *{control}*.", "Pincez *{control}*.", "捏选“*{control}*”。", "「*{control}*」をつまんでください。", "Pinch *{control}*."],
    controllers: ["Point at *{control}* and pull the trigger.", "Apunta a *{control}* y pulsa el gatillo.", "Visez *{control}* et appuyez sur la gâchette.", "指向“*{control}*”并扣下扳机。", "「*{control}*」を指してトリガーを引いてください。", "Point *{control}* and press di trigger."],
  },
  hover: {
    mouse: ["Point at *{control}*.", "Señala *{control}* con el puntero.", "Pointez sur *{control}*.", "把指针移到“*{control}*”上。", "「*{control}*」にポインターを合わせてください。", "Put di pointer for *{control}*."],
    gamepad: ["Move to *{control}*.", "Ve a *{control}*.", "Allez sur *{control}*.", "移到“*{control}*”。", "「*{control}*」に移動してください。", "Go *{control}*."],
    hands: ["Point at *{control}*.", "Apunta a *{control}*.", "Visez *{control}*.", "指向“*{control}*”。", "「*{control}*」を指してください。", "Point *{control}*."],
    controllers: ["Point at *{control}*.", "Apunta a *{control}*.", "Visez *{control}*.", "指向“*{control}*”。", "「*{control}*」を指してください。", "Point *{control}*."],
  },
  key: {
    mouse: ["Press {key:{key}}, or click *{control}*.", "Pulsa {key:{key}} o haz clic en *{control}*.", "Appuyez sur {key:{key}}, ou cliquez sur *{control}*.", "按 {key:{key}}，或点击“*{control}*”。", "{key:{key}} を押すか、「*{control}*」をクリックしてください。", "Press {key:{key}}, or click *{control}*."],
    gamepad: ["Move to *{control}* and press {select}.", "Ve a *{control}* y pulsa {select}.", "Allez sur *{control}* et appuyez sur {select}.", "移到“*{control}*”并按 {select}。", "「*{control}*」に移動して {select} を押してください。", "Go *{control}* and press {select}."],
    hands: ["Pinch *{control}*.", "Pellizca *{control}*.", "Pincez *{control}*.", "捏选“*{control}*”。", "「*{control}*」をつまんでください。", "Pinch *{control}*."],
    controllers: ["Point at *{control}* and pull the trigger.", "Apunta a *{control}* y pulsa el gatillo.", "Visez *{control}* et appuyez sur la gâchette.", "指向“*{control}*”并扣下扳机。", "「*{control}*」を指してトリガーを引いてください。", "Point *{control}* and press di trigger."],
  },
  poke: {
    mouse: ["Click *{control}*.", "Haz clic en *{control}*.", "Cliquez sur *{control}*.", "点击“*{control}*”。", "「*{control}*」をクリックしてください。", "Click *{control}*."],
    gamepad: ["Move to *{control}* and press {select}.", "Ve a *{control}* y pulsa {select}.", "Allez sur *{control}* et appuyez sur {select}.", "移到“*{control}*”并按 {select}。", "「*{control}*」に移動して {select} を押してください。", "Go *{control}* and press {select}."],
    hands: ["Touch *{control}* with a fingertip.", "Toca *{control}* con la punta del dedo.", "Touchez *{control}* du bout du doigt.", "用指尖触碰“*{control}*”。", "「*{control}*」に指先で触れてください。", "Touch *{control}* with your finger tip."],
    controllers: ["Point at *{control}* and pull the trigger.", "Apunta a *{control}* y pulsa el gatillo.", "Visez *{control}* et appuyez sur la gâchette.", "指向“*{control}*”并扣下扳机。", "「*{control}*」を指してトリガーを引いてください。", "Point *{control}* and press di trigger."],
  },
};

/** A target's name as the screen shows it (English source; the menus' table translates it where it has a row). */
export const CONTROL_NAMES: Readonly<Record<string, string>> = {
  "menu.tab.home": "Home", "menu.home.legacy": "My Legacy", "menu.tab.play": "Play", "menu.tab.settings": "Settings", "menu.settings.general": "General",
  "ealdholt.eagle": "Eagle", "ealdholt.map": "Map", "ealdholt.views": "Views", "ealdholt.quest.tray": "Views", "ealdholt.quest.eagle": "Eagle",
  "ealdholt.quest.walk": "Walk",
  "setup.start": "Start match", "match.flip": "Flip board", "match.pause": "Pause", "match.resume": "Resume",
  "chapters.back": "Back", "chronicles.back": "Back", "settings.general": "General", "settings.language": "Language", "settings.back": "Back",
  "mr.enter": "Mixed Reality", "online.create": "Create room", "online.join": "Join room",
};

/** A step's own how-to line, where the template would not say it well: by input, or `any` for every input. */
export const LESSONS_HOW: Readonly<Record<string, Readonly<Partial<Record<LessonInput | "any", Six>>>>> = {
  "ealdholt.time": { any: ["Under Time, on the right, choose a speed.", "En Time, a la derecha, elige una velocidad.", "Sous Time, à droite, choisissez une vitesse.", "在右侧的 Time 下选择一个速度。", "右側のTimeで速さを選んでください。", "For Time, for right side, choose speed."] },
  "ealdholt.weather": { any: ["Under Sky, choose rain, a storm or clear.", "En Sky, elige lluvia, tormenta o despejado.", "Sous Sky, choisissez pluie, orage ou clair.", "在 Sky 下选择雨、风暴或晴朗。", "Skyで雨、嵐、晴れのどれかを選んでください。", "For Sky, choose rain, storm or clear."] },
  "ealdholt.follow": { any: ["Open Watch on the bar below, then choose someone to follow.", "Abre Watch en la barra inferior y elige a alguien a quien seguir.", "Ouvrez Watch dans la barre du bas, puis choisissez quelqu’un à suivre.", "打开下方栏中的 Watch，选择一位跟随。", "下のバーのWatchを開き、見守る人を選んでください。", "Open Watch for di bar below, then choose person to follow."] },
  "ealdholt.overview": { any: ["Views is on the bar below; then choose Overview.", "Views está en la barra inferior; luego elige Overview.", "Views est dans la barre du bas ; choisissez ensuite Overview.", "Views 在下方栏中；然后选择 Overview。", "Viewsは下のバーにあります。次にOverviewを選んでください。", "Views dey for di bar below; then choose Overview."] },
  "ealdholt.eagle": {
    mouse: ["Press {key:G}, or *Eagle* on the bar below, to fly. {key:G} again returns you.", "Pulsa {key:G}, o *Eagle* en la barra inferior, para volar. {key:G} otra vez te devuelve.", "Appuyez sur {key:G}, ou sur *Eagle* dans la barre du bas, pour voler. {key:G} à nouveau vous ramène.", "按 {key:G} 或下方栏中的 *Eagle* 起飞，再按 {key:G} 返回。", "{key:G}キーか下のバーの*Eagle*で飛び立ち、もう一度{key:G}で戻ります。", "Press {key:G}, or *Eagle* for di bar below, to fly. Press {key:G} again to come back."],
    gamepad: ["Choose Eagle on the bar below to fly, and again to return.", "Elige Eagle en la barra inferior para volar, y otra vez para volver.", "Choisissez Eagle dans la barre du bas pour voler, puis à nouveau pour revenir.", "选择下方栏中的 Eagle 起飞，再选一次返回。", "下のバーのEagleで飛び立ち、もう一度選ぶと戻ります。", "Choose Eagle for di bar below to fly, choose am again to come back."],
  },
  "ealdholt.map": {
    mouse: ["Press {key:M}, or the corner of the small map.", "Pulsa {key:M}, o la esquina del mapa pequeño.", "Appuyez sur {key:M}, ou sur le coin de la petite carte.", "按 {key:M}，或点击小地图的角。", "{key:M}キーか、小さな地図の角を押してください。", "Press {key:M}, or di corner of di small map."],
    gamepad: ["Choose the corner of the small map.", "Elige la esquina del mapa pequeño.", "Choisissez le coin de la petite carte.", "选择小地图的角。", "小さな地図の角を選んでください。", "Choose di corner of di small map."],
  },
  "ealdholt.perch": {
    hands: ["Touch a perch on the tray with a fingertip.", "Toca una atalaya en la bandeja con la punta del dedo.", "Touchez un perchoir sur le plateau du bout du doigt.", "用指尖触碰托盘上的一处栖所。", "トレイの止まり場所に指先で触れてください。", "Touch one perch for di tray with your finger tip."],
    controllers: ["Point at a perch on the tray and pull the trigger.", "Apunta a una atalaya en la bandeja y pulsa el gatillo.", "Visez un perchoir sur le plateau et appuyez sur la gâchette.", "指向托盘上的一处栖所并扣下扳机。", "トレイの止まり場所を指してトリガーを引いてください。", "Point one perch for di tray and press di trigger."],
  },
  "ealdholt.teleport": {
    hands: ["Touch Walk, then hold a pinch and let go where the arc turns gold.", "Toca Walk; luego mantén el pellizco y suelta donde el arco se vuelva dorado.", "Touchez Walk, puis maintenez un pincement et relâchez là où l’arc devient doré.", "触碰 Walk，然后保持捏合，在弧线变成金色处松开。", "Walkに触れ、つまんだまま、弧が金色になった所で離してください。", "Touch Walk, then hold pinch, leave am where di arc turn gold."],
    controllers: ["Choose Walk, then push the right stick forward and let go where the arc turns gold.", "Elige Walk; luego empuja el stick derecho hacia delante y suelta donde el arco se vuelva dorado.", "Choisissez Walk, puis poussez le stick droit vers l’avant et relâchez là où l’arc devient doré.", "选择 Walk，然后向前推右摇杆，在弧线变成金色处松开。", "Walkを選び、右スティックを前に倒し、弧が金色になった所で離してください。", "Choose Walk, then push di right stick go front, leave am where di arc turn gold."],
  },
  "ealdholt.comfort": {
    hands: ["Touch Turn left or Turn right; Vignette and Snap turn change the comfort.", "Toca Turn left o Turn right; Vignette y Snap turn cambian la comodidad.", "Touchez Turn left ou Turn right ; Vignette et Snap turn règlent le confort.", "触碰 Turn left 或 Turn right；Vignette 和 Snap turn 可调整舒适度。", "Turn leftかTurn rightに触れてください。VignetteとSnap turnで快適さを変えられます。", "Touch Turn left or Turn right; Vignette and Snap turn go change how e take feel."],
    controllers: ["Flick the right stick to turn; Vignette and Snap turn on the tray change the comfort.", "Mueve el stick derecho para girar; Vignette y Snap turn en la bandeja cambian la comodidad.", "Poussez le stick droit pour tourner ; Vignette et Snap turn sur le plateau règlent le confort.", "拨动右摇杆转身；托盘上的 Vignette 和 Snap turn 可调整舒适度。", "右スティックを倒して向きを変えます。トレイのVignetteとSnap turnで快適さを変えられます。", "Flick di right stick to turn; Vignette and Snap turn for di tray go change how e take feel."],
  },
  "play-setup.field": { any: ["Choose a battlefield.", "Elige un campo de batalla.", "Choisissez un champ de bataille.", "选择一个战场。", "戦場を選んでください。", "Choose battlefield."] },
  "play-setup.clock": { any: ["Under Clock, choose a time, or no clock.", "En Reloj, elige un tiempo o sin reloj.", "Sous Pendule, choisissez une durée, ou sans pendule.", "在“计时”下选择时长，或不计时。", "「持ち時間」で時間か無制限を選んでください。", "For Clock, choose time, or no clock."] },
  "play-setup.computer": { any: ["Under Computer, choose its strength.", "En Ordenador, elige su fuerza.", "Sous Ordinateur, choisissez sa force.", "在“电脑”下选择强度。", "「コンピューター」で強さを選んでください。", "For Computer, choose how strong e go be."] },
  "play-setup.rival": { any: ["Under Opponent, choose a kingdom.", "En Rival, elige un reino.", "Sous Adversaire, choisissez un royaume.", "在“对手”下选择一个王国。", "「対戦相手」で王国を選んでください。", "For Opponent, choose kingdom."] },
  "play-setup.armies": { any: ["Each player chooses a kingdom.", "Cada jugador elige un reino.", "Chaque joueur choisit un royaume.", "每位玩家各选一个王国。", "それぞれのプレイヤーが王国を選んでください。", "Each player choose kingdom."] },
  "match.view": {
    mouse: ["{mouse:drag|Drag} the field, or hold {key:Shift} and press the arrows. The {mouse:wheel|wheel} zooms.", "{mouse:drag|Arrastra} el campo, o mantén {key:Shift|Mayús} y pulsa las flechas. La {mouse:wheel|rueda} acerca.", "{mouse:drag|Faites glisser} le champ, ou maintenez {key:Shift|Maj} et les flèches. La {mouse:wheel|molette} zoome.", "{mouse:drag|拖动}战场，或按住 {key:Shift} 再按方向键。{mouse:wheel|滚轮}缩放。", "戦場を{mouse:drag|ドラッグ}するか、{key:Shift}を押しながら矢印キー。{mouse:wheel|ホイール}でズームします。", "{mouse:drag|Drag} di field, or hold {key:Shift} and press di arrows. Di {mouse:wheel|wheel} go zoom."],
    gamepad: ["Push the {pad:RS|right stick}. The {pad:LT|triggers} zoom.", "Mueve el {pad:RS|stick derecho}. Los {pad:LT|gatillos} acercan.", "Poussez le {pad:RS|stick droit}. Les {pad:LT|gâchettes} zooment.", "推动{pad:RS|右摇杆}。{pad:LT|扳机键}缩放。", "{pad:RS|右スティック}を倒してください。{pad:LT|トリガー}でズームします。", "Push di {pad:RS|right stick}. Di {pad:LT|triggers} go zoom."],
    hands: ["Pinch with both hands and turn them like a wheel.", "Pellizca con las dos manos y gíralas como un volante.", "Pincez des deux mains et tournez-les comme un volant.", "双手捏住，像转方向盘一样转动。", "両手でつまんで、ハンドルのように回してください。", "Pinch with your two hands, turn dem like steering."],
    controllers: ["Flick the right stick left or right.", "Mueve el stick derecho a izquierda o derecha.", "Poussez le stick droit à gauche ou à droite.", "向左或向右拨动右摇杆。", "右スティックを左右に倒してください。", "Flick di right stick go left or right."],
  },
  "match.move": { any: ["Play any move on the board.", "Haz cualquier jugada en el tablero.", "Jouez n’importe quel coup sur l’échiquier.", "在棋盘上走任意一步。", "盤上で好きな一手を指してください。", "Play any move for di board."] },
  "match.replays": { any: ["Choose Resume to finish the lesson.", "Elige Reanudar para terminar la lección.", "Choisissez Reprendre pour terminer la leçon.", "选择“继续”以结束本课。", "「再開」を選ぶとレッスンが終わります。", "Choose Continue from here to finish di lesson."] },
  "chapters.prologue": { any: ["Move along the chapters.", "Recorre los capítulos.", "Parcourez les chapitres.", "浏览各个章节。", "チャプターを見てまわってください。", "Move along di chapters."] },
  "chronicles.eras": { any: ["Choose another era on the timeline.", "Elige otra era en la línea del tiempo.", "Choisissez une autre époque sur la frise.", "在时间轴上选择另一个时代。", "年表で別の時代を選んでください。", "Choose another era for di timeline."] },
  "chronicles.record": { any: ["Choose a record.", "Elige un registro.", "Choisissez un récit.", "选择一则记录。", "記録を選んでください。", "Choose one record."] },
  "showcase.choose": { any: ["Move along the choices.", "Recorre las opciones.", "Parcourez les choix.", "浏览各个选项。", "項目を見てまわってください。", "Move along di choices."] },
  "showcase.open": { any: ["Open AI Battles, Arenas or Match Replays.", "Abre Batallas de IA, Arenas o Repeticiones.", "Ouvrez Batailles d’IA, Arènes ou Rediffusions.", "打开电脑对战、竞技场或对局回放。", "AI対戦、アリーナ、対局リプレイのどれかを開いてください。", "Open Computer battles, Arenas or Watch matches again."] },
  "mixed-reality.table": { any: ["Look at a clear table.", "Mira una mesa despejada.", "Regardez une table dégagée.", "看向一张空着的桌子。", "何も置いていないテーブルを見てください。", "Look one table wey dey clear."] },
  "mixed-reality.place": { hands: ["Pinch where the board should stand.", "Pellizca donde deba quedar el tablero.", "Pincez là où l’échiquier doit se poser.", "在棋盘该放的位置捏合。", "盤を置きたい場所でつまんでください。", "Pinch where di board go stand."], controllers: ["Point where the board should stand and pull the trigger.", "Apunta donde deba quedar el tablero y pulsa el gatillo.", "Visez l’endroit voulu et appuyez sur la gâchette.", "指向棋盘该放的位置并扣下扳机。", "盤を置きたい場所を指してトリガーを引いてください。", "Point where di board go stand, press di trigger."] },
  "hand-menu.palm": { any: ["Turn your palm toward your face.", "Gira la palma hacia tu cara.", "Tournez votre paume vers votre visage.", "把掌心转向你的脸。", "手のひらを顔に向けてください。", "Turn your palm face your face."] },
  "hand-menu.choose": { any: ["Touch a choice in your palm.", "Toca una opción en tu palma.", "Touchez un choix dans votre paume.", "点选掌心里的一项。", "手のひらの項目に触れてください。", "Touch one choice for your palm."] },
  "hand-menu.close": { any: ["Turn your palm away.", "Aparta la palma.", "Détournez la paume.", "把掌心转开。", "手のひらを返してください。", "Turn your palm away."] },
  "online-duel.share": { any: ["Read the code to your friend.", "Lee el código a tu amigo.", "Lisez le code à votre ami.", "把代码念给朋友。", "コードを友人に伝えてください。", "Read di code give your friend."] },
};

const indexOf = (locale: Locale): number => Math.max(0, LESSON_LOCALES.indexOf(locale));
const fill = (text: string, values: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole));

/** A step's spoken line in `locale`, with its rich-text marks (rich-text.ts): for the cards that draw glyphs and keywords. */
export function lessonsLineRich(key: LessonLineKey | string, locale: Locale): string {
  const row = LESSONS_LINES[key];
  if (!row) throw new Error(`No lesson line ${key}`);
  return row[indexOf(locale)];
}

/** A step's spoken line in `locale` as plain words (its caption, and exactly what George says). */
export function lessonsLine(key: LessonLineKey | string, locale: Locale): string {
  return plainText(lessonsLineRich(key, locale));
}

export function lessonsUi(id: LessonsUiId, locale: Locale, values: Readonly<Record<string, string | number>> = {}): string {
  return fill(LESSONS_UI[id][indexOf(locale)], values);
}

export const lessonTitle = (id: LessonId, locale: Locale): string => LESSONS_TITLES[id][indexOf(locale)];
export const lessonSummary = (id: LessonId, locale: Locale): string => LESSONS_SUMMARIES[id][indexOf(locale)];

/** The control's name in `locale`, as the menus show it: `translateName` is the menus' own translate() (passed in, so
 * this module and the menus' table, which takes its rows from here, never import each other). */
export function controlName(target: string | null, translateName: (source: string) => string): string {
  const source = target ? CONTROL_NAMES[target] : undefined;
  return source ? translateName(source) : "";
}

const HOW_KIND = (demo: LessonDemo): HowKind => demo.hand === "poke" ? "poke" : demo.pointer === "key" ? "key" : demo.pointer === "hover" ? "hover" : "press";

/**
 * The line under the caption: the step's own line for `input` (or for any input), else the template for its gesture
 * with the control's name; empty when neither says anything (the caption alone then).
 */
export function lessonsHowRich(key: string, input: LessonInput, locale: Locale, demo: LessonDemo, target: string | null, translateName: (source: string) => string, values: Readonly<Record<string, string>> = {}): string {
  const own = LESSONS_HOW[key];
  const row = own?.[input] ?? own?.any;
  const control = controlName(target, translateName);
  const fills = { control, key: demo.key ?? "", select: "A", ...values };
  if (row) return fill(row[indexOf(locale)], fills);
  if (!control) return "";
  return fill(LESSONS_HOW_TEMPLATES[HOW_KIND(demo)][input][indexOf(locale)], fills);
}

/** The line under the caption as plain words ({@link lessonsHowRich} without its glyph tokens and keyword marks). */
export function lessonsHow(key: string, input: LessonInput, locale: Locale, demo: LessonDemo, target: string | null, translateName: (source: string) => string, values: Readonly<Record<string, string>> = {}): string {
  return plainText(lessonsHowRich(key, input, locale, demo, target, translateName, values), input);
}

/** Characters George is asked to say in `locale` for `keys` (what one full set of takes costs). */
export function lessonsCharacters(keys: readonly string[], locale: Locale): number {
  return keys.reduce((sum, key) => sum + plainText(LESSONS_LINES[key]?.[indexOf(locale)] ?? "").length, 0);
}

/** The lessons' words the menus show (the Lessons list in Settings, the offer), as rows for the menus' own table
 * (shared/menu/localization.ts and pidgin.ts), so the Quest panel's translate() and font atlas know them. */
const MENU_WORDS: readonly Six[] = [
  ...Object.values(LESSONS_TITLES), ...Object.values(LESSONS_SUMMARIES),
  LESSONS_UI.lessons, LESSONS_UI.showMe, LESSONS_UI.replay, LESSONS_UI.statusCompleted, LESSONS_UI.statusSkipped, LESSONS_UI.statusStarted,
  LESSONS_UI.statusNew, LESSONS_UI.lessonsHint, LESSONS_UI.offerTitle, LESSONS_UI.done,
];
const uniqueWords = (): Six[] => { const seen = new Set<string>(); return MENU_WORDS.filter(row => !seen.has(row[0].toLowerCase()) && !!seen.add(row[0].toLowerCase())); };
export const LESSONS_MENU_TRANSLATIONS: Readonly<Record<string, readonly [string, string, string, string]>> = Object.freeze(Object.fromEntries(
  uniqueWords().map(row => [row[0], [row[1], row[2], row[3], row[4]] as const]),
));
export const LESSONS_PIDGIN_TRANSLATIONS: Readonly<Record<string, string>> = Object.freeze(Object.fromEntries(uniqueWords().map(row => [row[0], row[5]])));
