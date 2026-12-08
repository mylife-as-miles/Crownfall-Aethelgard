/**
 * The lesson cards' own few words that the lessons' table (shared/lessons/lines.ts) does not carry: the Continue prompt
 * and Skip lesson's second ask. Six languages, in the lessons' order (en, es, fr, zh-CN, ja, pcm); the Simplified
 * Chinese, Japanese and Pidgin need the same native review as the rest of the lessons' words.
 */
import type { Locale } from "../../../../shared/menu/localization";
import { LESSON_LOCALES, type Six } from "../../../../shared/play/tutorial/lines";

export type CardWordId = "continue" | "confirmLeave" | "narrator";

export const CARD_WORDS: Readonly<Record<CardWordId, Six>> = {
  continue: ["Continue", "Continuar", "Continuer", "继续", "続ける", "Continue"],
  confirmLeave: ["Skip the lesson?", "¿Saltar la lección?", "Passer la leçon ?", "跳过本课？", "レッスンを飛ばしますか？", "Skip di lesson?"],
  // The medallion's accessible name: the narrator has no name in the film or the docs, so he is named by what he does.
  narrator: ["The narrator", "El narrador", "Le narrateur", "旁白", "語り手", "Di narrator"],
};

export const cardWord = (id: CardWordId, locale: Locale): string => CARD_WORDS[id][Math.max(0, LESSON_LOCALES.indexOf(locale))];
