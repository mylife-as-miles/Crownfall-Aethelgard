/**
 * The Tutorials codex: every lesson, looked up at any time (main game/src/lessons/codex). The lessons are grouped in
 * tabs (Basics, The Battle, My Legacy, Chronicles and Story, Headset, Online); a tab holds one entry per lesson step,
 * with the step's title (here, in the six languages) and George's line for it (lines.ts). What the codex shows here is
 * what the lessons offer here: the same capability checks as the Lessons list (plan.ts `listedLessons`), so a build
 * without the village has no My Legacy tab, and the Headset tab is there only on Quest (or where its capabilities are).
 * My Legacy is House Ealdholt, and only House Ealdholt.
 *
 * "Seen" is remembered per entry in the lessons' own storage key, `crownfall.lessons`, under its `codex` field (the
 * lessons' records keep the rest of the key; memory.ts keeps this field when it writes). Every read and write is
 * wrapped, and the codex works without storage: what was seen is then remembered for this visit only. An entry is new
 * until it has been looked at in the codex, or its lesson has been taken to the end.
 */
import type { Locale } from "../menu/localization";
import { LESSON_LOCALES, type Six } from "../play/tutorial/lines";
import { LESSONS_MEMORY_KEY, readLessonsRecord } from "./memory";
import { lessonsHowRich, lessonsLineRich, lessonsUi, lessonSummary, lessonTitle, LESSONS_LINES } from "./lines";
import { plainText, type RichInput } from "./rich-text";
import { lessonOffered, LISTING_ASSUMED, stepPlayed, type LessonPlace } from "./plan";
import { lessonById, lineKey, type LessonId, type LessonInput } from "./registry";

export type CodexCategoryId = "basics" | "battle" | "legacy" | "story" | "headset" | "online";

/** Which of a lesson's steps a tab holds: all of them, only these, or all but these. */
interface CodexSource { readonly lesson: LessonId; readonly only?: readonly string[]; readonly except?: readonly string[] }

/** The walk at life size is taught in the headset: its two steps live under Headset, not My Legacy. */
const WALK_STEPS = ["teleport", "comfort"] as const;

export const CODEX_CATEGORIES: readonly { readonly id: CodexCategoryId; readonly sources: readonly CodexSource[] }[] = Object.freeze([
  { id: "basics", sources: [{ lesson: "welcome" }, { lesson: "settings" }] },
  { id: "battle", sources: [{ lesson: "play-setup" }, { lesson: "match" }, { lesson: "first" }] },
  { id: "legacy", sources: [{ lesson: "ealdholt", except: WALK_STEPS }] },
  { id: "story", sources: [{ lesson: "chapters" }, { lesson: "chronicles" }, { lesson: "showcase" }] },
  { id: "headset", sources: [{ lesson: "mixed-reality" }, { lesson: "hand-menu" }, { lesson: "ealdholt", only: WALK_STEPS }] },
  { id: "online", sources: [{ lesson: "online-duel" }] },
]);

/** One thing to look up: a lesson step (or, for the First Lesson, which has its own runtime, the lesson itself). */
export interface CodexEntry {
  /** `<lesson>.<step>`, or the lesson id for the First Lesson. Stable: the seen state is kept by it. */
  readonly id: string;
  readonly lesson: LessonId;
  /** The step (registry.ts), or null for the First Lesson. */
  readonly step: string | null;
  readonly category: CodexCategoryId;
}

export interface CodexCategory {
  readonly id: CodexCategoryId;
  readonly entries: readonly CodexEntry[];
}

const entryOf = (lesson: LessonId, step: string | null, category: CodexCategoryId): CodexEntry =>
  Object.freeze({ id: step ? lineKey(lesson, step) : lesson, lesson, step, category });

/**
 * The tabs the codex shows here, each with its entries, in order. A tab with no entry here is left out. The checks are
 * the Lessons list's (plan.ts): the platform, the build's and device's capabilities, and the moment's capabilities (a
 * Classic or Local Duel setup) assumed, so both setups' steps can be looked up.
 */
export function codexCategories(place: LessonPlace): CodexCategory[] {
  const listing: LessonPlace = { platform: place.platform, has: new Set([...place.has, ...LISTING_ASSUMED]) };
  const out: CodexCategory[] = [];
  for (const category of CODEX_CATEGORIES) {
    const entries: CodexEntry[] = [];
    for (const source of category.sources) {
      const lesson = lessonById(source.lesson);
      if (!lessonOffered(lesson, listing)) continue;
      if (lesson.runtime === "first-lesson") { entries.push(entryOf(lesson.id, null, category.id)); continue; }
      for (const step of lesson.steps) {
        if (source.only && !source.only.includes(step.id)) continue;
        if (source.except?.includes(step.id)) continue;
        if (stepPlayed(step, lesson, listing)) entries.push(entryOf(lesson.id, step.id, category.id));
      }
    }
    if (entries.length) out.push(Object.freeze({ id: category.id, entries: Object.freeze(entries) }));
  }
  return out;
}

/** Every entry here, across the tabs. */
export const codexEntries = (place: LessonPlace): CodexEntry[] => codexCategories(place).flatMap(category => [...category.entries]);

/** The tab and entry for a lesson (and step), e.g. from an area's "?" help; the lesson's first entry without a step. */
export function findCodexEntry(place: LessonPlace, lesson: LessonId, step?: string | null): CodexEntry | null {
  const all = codexEntries(place).filter(entry => entry.lesson === lesson);
  return (step ? all.find(entry => entry.step === step) : undefined) ?? all[0] ?? null;
}

// ---------------------------------------------------------------------------------------------------------------------
// Words. A row is a tuple of the six languages (en, es, fr, zh-CN, ja, pcm), as in lines.ts. House Ealdholt's observer
// panels are English on screen, so their controls are named in English in every language (lines.ts does the same).

const indexOf = (locale: Locale): number => Math.max(0, LESSON_LOCALES.indexOf(locale));

export const CODEX_CATEGORY_NAMES: Readonly<Record<CodexCategoryId, Six>> = {
  basics: ["Basics", "Lo básico", "Les bases", "基础", "基本", "Di basics"],
  battle: ["The Battle", "La batalla", "La bataille", "战斗", "戦い", "Di battle"],
  legacy: ["My Legacy", "Mi legado", "Mon héritage", "我的传承", "我が遺産", "My Legacy"],
  story: ["Chronicles and Story", "Crónicas e historia", "Chroniques et histoire", "编年史与故事", "年代記と物語", "Chronicles and Story"],
  headset: ["Headset", "Visor", "Casque", "头显", "ヘッドセット", "Headset"],
  online: ["Online", "En línea", "En ligne", "在线", "オンライン", "Online"],
};

export type CodexUiId = "tutorials" | "hearIt" | "showMe" | "back" | "newEntry" | "unseen" | "tutorialsHint" | "noVoice" | "showMeElsewhere" | "previousTab" | "nextTab";

export const CODEX_UI: Readonly<Record<CodexUiId, Six>> = {
  tutorials: ["Tutorials", "Tutoriales", "Tutoriels", "教程", "チュートリアル", "Tutorials"],
  hearIt: ["Hear it", "Escúchalo", "Écouter", "听一听", "聞く", "Hear am"],
  showMe: ["Show me", "Enséñame", "Montrez-moi", "教我", "教えて", "Show me"],
  back: ["Back", "Volver", "Retour", "返回", "戻る", "Go back"],
  newEntry: ["New", "Nuevo", "Nouveau", "新", "新着", "New"],
  unseen: ["not yet seen", "aún sin ver", "pas encore vu", "尚未查看", "未読", "you never see am"],
  tutorialsHint: [
    "Look up any lesson at any time: what it teaches, George's words, and Show me to play it again on the real screen.",
    "Consulta cualquier lección cuando quieras: qué enseña, las palabras de George, y Enséñame para volver a jugarla en la pantalla real.",
    "Consultez n’importe quelle leçon à tout moment : ce qu’elle enseigne, les mots de George, et Montrez-moi pour la rejouer sur le vrai écran.",
    "随时查阅任意一课：它教什么、George 的话，以及用“教我”在真实界面上重温。",
    "いつでもどのレッスンでも調べられます。内容、Georgeの言葉、そして「教えて」で本物の画面でもう一度。",
    "Check any lesson anytime: wetin e dey teach, George words, and Show me to play am again for di real screen.",
  ],
  noVoice: ["No recording of this line", "Esta frase no tiene grabación", "Pas d’enregistrement pour cette phrase", "此句没有录音", "この台詞の録音はありません", "Dis line no get recording"],
  showMeElsewhere: [
    "Show me plays this lesson where it is taught; leave the match to take it.",
    "Enséñame juega esta lección donde se enseña; sal de la partida para hacerla.",
    "Montrez-moi joue cette leçon là où elle s’enseigne ; quittez la partie pour la suivre.",
    "“教我”会在本课所在之处进行；请先离开对局。",
    "「教えて」はこのレッスンの場所で行います。対局を終えてからどうぞ。",
    "Show me dey play dis lesson for where dem dey teach am; comot from di match first.",
  ],
  previousTab: ["Previous tab", "Pestaña anterior", "Onglet précédent", "上一个标签", "前のタブ", "Tab wey dey before"],
  nextTab: ["Next tab", "Pestaña siguiente", "Onglet suivant", "下一个标签", "次のタブ", "Next tab"],
};

/** Each step's title in the codex, by `<lesson>.<step>`. */
export const CODEX_STEP_TITLES: Readonly<Record<string, Six>> = {
  "welcome.home": ["Home", "Inicio", "Accueil", "主页", "ホーム", "Home"],
  "welcome.legacy": ["My Legacy", "Mi legado", "Mon héritage", "我的传承", "我が遺産", "My Legacy"],
  "welcome.play": ["Play", "Jugar", "Jouer", "开始游戏", "プレイ", "Play"],
  "welcome.settings": ["Showcase and Settings", "Exhibición y Ajustes", "Vitrine et Paramètres", "展示与设置", "ショーケースと設定", "Showcase and Settings"],
  "welcome.lessons": ["Every lesson, kept", "Todas las lecciones, guardadas", "Toutes les leçons, gardées", "每一课都在", "すべてのレッスン", "Every lesson dey kept"],
  "ealdholt.time": ["Time", "El tiempo", "Le temps", "时间", "時間", "Time"],
  "ealdholt.weather": ["The sky", "El cielo", "Le ciel", "天空", "空", "Di sky"],
  "ealdholt.follow": ["Following your people", "Seguir a tu gente", "Suivre vos gens", "跟随村民", "村人を見守る", "Follow your people"],
  "ealdholt.overview": ["Overview", "Overview", "Overview", "Overview", "Overview", "Overview"],
  "ealdholt.eagle": ["The eagle", "El águila", "L’aigle", "雄鹰", "鷲", "Di eagle"],
  "ealdholt.map": ["The great map", "El gran mapa", "La grande carte", "大地图", "大きな地図", "Di big map"],
  "ealdholt.tray": ["The tray", "La bandeja", "Le plateau", "托盘", "トレイ", "Di tray"],
  "ealdholt.eagle-seat": ["Eagle", "Eagle", "Eagle", "Eagle", "Eagle", "Eagle"],
  "ealdholt.perch": ["Perches", "Atalayas", "Les perchoirs", "栖所", "止まり場所", "Where to sit"],
  "ealdholt.teleport": ["Walk and teleport", "Caminar y teletransportarse", "Marcher et se téléporter", "行走与传送", "歩く・テレポート", "Walk and teleport"],
  "ealdholt.comfort": ["Turning and comfort", "Girar y comodidad", "Tourner et confort", "转向与舒适度", "向きと快適さ", "Turning and comfort"],
  "play-setup.field": ["The battlefield", "El campo de batalla", "Le champ de bataille", "战场", "戦場", "Di battlefield"],
  "play-setup.clock": ["The clock", "El reloj", "La pendule", "计时", "持ち時間", "Di clock"],
  "play-setup.computer": ["The computer's strength", "La fuerza del ordenador", "La force de l’ordinateur", "电脑强度", "コンピューターの強さ", "How strong computer go be"],
  "play-setup.rival": ["Your opponent's kingdom", "El reino de tu rival", "Le royaume adverse", "对手的王国", "対戦相手の王国", "Your opponent kingdom"],
  "play-setup.armies": ["Two kingdoms", "Dos reinos", "Deux royaumes", "两个王国", "二つの王国", "Two kingdoms"],
  "play-setup.start": ["Start the match", "Empezar la partida", "Lancer la partie", "开始对局", "対局開始", "Start di match"],
  "match.view": ["Turning the view", "Girar la vista", "Tourner la vue", "转动视角", "視点を回す", "Turn di view"],
  "match.move": ["Your move, and the duel", "Tu jugada y el duelo", "Votre coup, et le duel", "走棋与决斗", "指し手と決闘", "Your move, and di duel"],
  "match.flip": ["Flip the board", "Girar el tablero", "Retourner l’échiquier", "翻转棋盘", "盤を反転", "Flip di board"],
  "match.pause": ["The pause menu", "El menú de pausa", "Le menu pause", "暂停菜单", "一時停止メニュー", "Di pause menu"],
  "match.replays": ["Resume, and your replays", "Reanudar y tus repeticiones", "Reprendre, et vos rediffusions", "继续与回放", "再開とリプレイ", "Continue, and your replays"],
  "chapters.prologue": ["The chapters", "Los capítulos", "Les chapitres", "章节", "チャプター", "Di chapters"],
  "chapters.back": ["Leaving Chapters", "Salir de Capítulos", "Quitter les Chapitres", "离开章节", "チャプターを出る", "Comot from Chapters"],
  "chronicles.eras": ["The eras", "Las eras", "Les époques", "时代", "時代", "Di eras"],
  "chronicles.record": ["A record", "Un registro", "Un récit", "一则记录", "記録", "One record"],
  "chronicles.back": ["Leaving Chronicles", "Salir de Crónicas", "Quitter les Chroniques", "离开编年史", "年代記を出る", "Comot from Chronicles"],
  "showcase.choose": ["The choices", "Las opciones", "Les choix", "选项", "項目", "Di choices"],
  "showcase.open": ["Opening one", "Abrir una", "En ouvrir un", "打开一项", "開く", "Open one"],
  "settings.general": ["General", "General", "Général", "常规", "一般", "General"],
  "settings.language": ["Language", "Idioma", "Langue", "语言", "言語", "Language"],
  "settings.back": ["Leaving Settings", "Salir de Ajustes", "Quitter les Paramètres", "离开设置", "設定を出る", "Comot from Settings"],
  "mixed-reality.enter": ["Entering Mixed Reality", "Entrar en realidad mixta", "Entrer en réalité mixte", "进入混合现实", "複合現実に入る", "Enter Mixed Reality"],
  "mixed-reality.table": ["Finding a table", "Encontrar una mesa", "Trouver une table", "找一张桌子", "テーブルを探す", "Find table"],
  "mixed-reality.place": ["Placing the board", "Colocar el tablero", "Poser l’échiquier", "放置棋盘", "盤を置く", "Put di board"],
  "hand-menu.palm": ["Opening the hand menu", "Abrir el menú de la mano", "Ouvrir le menu de la main", "打开手部菜单", "ハンドメニューを開く", "Open di hand menu"],
  "hand-menu.choose": ["Choosing", "Elegir", "Choisir", "选择", "選ぶ", "Choose"],
  "hand-menu.close": ["Closing it", "Cerrarlo", "Le fermer", "关闭", "閉じる", "Close am"],
  "online-duel.create": ["Creating a room", "Crear una sala", "Créer un salon", "创建房间", "ルームを作る", "Create room"],
  "online-duel.share": ["Sharing the code", "Compartir el código", "Partager le code", "分享代码", "コードを伝える", "Share di code"],
  "online-duel.join": ["Joining a room", "Unirse a una sala", "Rejoindre un salon", "加入房间", "ルームに入る", "Join room"],
};

export const codexCategoryName = (id: CodexCategoryId, locale: Locale): string => CODEX_CATEGORY_NAMES[id][indexOf(locale)];
export const codexUi = (id: CodexUiId, locale: Locale): string => CODEX_UI[id][indexOf(locale)];

/** The entry's title: the step's, or the First Lesson's own name. */
export function codexEntryTitle(entry: CodexEntry, locale: Locale): string {
  const row = entry.step ? CODEX_STEP_TITLES[lineKey(entry.lesson, entry.step)] : undefined;
  return row ? row[indexOf(locale)] : lessonTitle(entry.lesson, locale);
}

/** The lesson the entry belongs to, by name (the small heading over the entry). */
export const codexEntryLesson = (entry: CodexEntry, locale: Locale): string => lessonTitle(entry.lesson, locale);

/** The line under the title, with its rich-text marks (rich-text.ts): George's words for the step, or, for the First
 * Lesson, what it teaches. {@link codexEntryPlain} gives the same as plain words. */
export function codexEntryLine(entry: CodexEntry, locale: Locale): string {
  return entry.step ? lessonsLineRich(lineKey(entry.lesson, entry.step), locale) : lessonSummary(entry.lesson, locale);
}

/** {@link codexEntryLine} as plain words: what George says (screen readers). */
export const codexEntryPlain = (entry: CodexEntry, locale: Locale): string => plainText(codexEntryLine(entry, locale));

/** The narration key for "Hear it" (`<lesson>.<step>`), or null for an entry without a spoken line. */
export const codexVoiceKey = (entry: CodexEntry): string | null => entry.step && LESSONS_LINES[lineKey(entry.lesson, entry.step)] ? lineKey(entry.lesson, entry.step) : null;

/** How it is done with the input in use (the card's how-to line, with its rich-text marks), or "" when it has none. */
export function codexEntryHow(entry: CodexEntry, input: LessonInput, locale: Locale, translateName: (source: string) => string, select = "A"): string {
  if (!entry.step) return "";
  const step = lessonById(entry.lesson).steps.find(item => item.id === entry.step);
  if (!step) return "";
  return lessonsHowRich(lineKey(entry.lesson, entry.step), input, locale, step.demo, step.target, translateName, { select });
}

/** The lessons' "Show me" label for an entry (the lessons' own button word). */
/** {@link codexEntryHow} as plain words. */
export const codexHowPlain = (text: string, input: LessonInput): string => plainText(text, input as RichInput);

export const codexShowMeLabel = (entry: CodexEntry, locale: Locale): string => lessonsUi("showMeLabel", locale, { title: lessonTitle(entry.lesson, locale) });

// ---------------------------------------------------------------------------------------------------------------------
// Seen, per entry, in `crownfall.lessons` (its `codex` field: `{ seen: string[] }`).

type CodexStorage = Pick<Storage, "getItem" | "setItem">;
/** The field of `crownfall.lessons` the codex keeps; memory.ts keeps it when it writes the lessons' records. */
export const CODEX_MEMORY_FIELD = "codex";

/** Seen this visit, whatever storage did: so a refused write still clears the dot until the page closes. */
const visitSeen = new Set<string>();

const defaultStorage = (): CodexStorage | null => {
  try { return (globalThis as { localStorage?: CodexStorage }).localStorage ?? null; } catch { return null; }
};

function readRaw(storage: CodexStorage | null): Record<string, unknown> {
  try {
    const value = JSON.parse(storage?.getItem(LESSONS_MEMORY_KEY) ?? "null") as unknown;
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  } catch { return {}; }
}

/** The entries seen on this device (and this visit). */
export function readCodexSeen(storage: CodexStorage | null = defaultStorage()): Set<string> {
  const field = readRaw(storage)[CODEX_MEMORY_FIELD] as { seen?: unknown } | undefined;
  const stored = Array.isArray(field?.seen) ? field!.seen.filter((id): id is string => typeof id === "string") : [];
  return new Set([...stored, ...visitSeen]);
}

/** Remembers that `entry` was looked at. False when storage refused it (it is still remembered for this visit). */
export function markCodexSeen(entry: CodexEntry | string, storage: CodexStorage | null = defaultStorage()): boolean {
  const id = typeof entry === "string" ? entry : entry.id;
  visitSeen.add(id);
  if (!storage) return false;
  try {
    const raw = readRaw(storage);
    const field = raw[CODEX_MEMORY_FIELD] as { seen?: unknown } | undefined;
    const seen = new Set(Array.isArray(field?.seen) ? field!.seen.filter((item): item is string => typeof item === "string") : []);
    if (seen.has(id)) return true;
    seen.add(id);
    storage.setItem(LESSONS_MEMORY_KEY, JSON.stringify({ ...raw, [CODEX_MEMORY_FIELD]: { seen: [...seen].sort() } }));
    return true;
  } catch { return false; }
}

/** Whether `entry` shows the gold dot: not yet looked at in the codex, and its lesson not taken to the end. */
export function isNew(entry: CodexEntry, storage: CodexStorage | null = defaultStorage(), seen: ReadonlySet<string> = readCodexSeen(storage)): boolean {
  if (seen.has(entry.id)) return false;
  try { return readLessonsRecord(storage, entry.lesson)?.status !== "completed"; } catch { return true; }
}

/** How many entries of a tab are new (a dot on the tab itself). */
export function newCount(category: CodexCategory, storage: CodexStorage | null = defaultStorage()): number {
  const seen = readCodexSeen(storage);
  return category.entries.filter(entry => isNew(entry, storage, seen)).length;
}

/** For tests: forgets what this visit saw. */
export function forgetCodexVisit(): void { visitSeen.clear(); }
