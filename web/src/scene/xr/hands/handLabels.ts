import { normalizeLocale, translate, type Locale } from "../../../../../shared/menu/localization";

/**
 * The palm menu's words. Labels the shared menu already translates (Undo, Reset view, Confirm) come from
 * shared/menu/localization.ts; the few that only this menu says are here, in the same six languages, until the lead
 * moves them into the shared table.
 */
const OWN: Record<string, Partial<Record<Exclude<Locale, "en">, string>>> = {
  "Leave match": { es: "Abandonar la partida", fr: "Quitter la partie", "zh-CN": "离开对局", ja: "対局をやめる", pcm: "Comot from di match" },
  "Leave the match?": { es: "¿Abandonar la partida?", fr: "Quitter la partie ?", "zh-CN": "离开对局？", ja: "対局をやめますか？", pcm: "You wan comot from di match?" },
  "Menu hand": { es: "Mano del menú", fr: "Main du menu", "zh-CN": "菜单手", ja: "メニューの手", pcm: "Menu hand" },
  "Either": { es: "Cualquiera", fr: "Au choix", "zh-CN": "任一只", ja: "どちらでも", pcm: "Any one" },
  "Left": { es: "Izquierda", fr: "Gauche", "zh-CN": "左手", ja: "左手", pcm: "Left" },
  "Right": { es: "Derecha", fr: "Droite", "zh-CN": "右手", ja: "右手", pcm: "Right" },
  "Press again": { es: "Pulsa otra vez", fr: "Appuyez encore", "zh-CN": "再按一次", ja: "もう一度押す", pcm: "Press am again" },
  "Legal moves": { es: "Movimientos legales", fr: "Coups légaux", "zh-CN": "合法走法", ja: "合法手", pcm: "Moves wey dey legal" },
  "Pawn": { es: "Peón", fr: "Pion", "zh-CN": "兵", ja: "ポーン", pcm: "Pawn" },
  "Knight": { es: "Caballo", fr: "Cavalier", "zh-CN": "马", ja: "ナイト", pcm: "Knight" },
  "Bishop": { es: "Alfil", fr: "Fou", "zh-CN": "象", ja: "ビショップ", pcm: "Bishop" },
  "Rook": { es: "Torre", fr: "Tour", "zh-CN": "车", ja: "ルーク", pcm: "Rook" },
  "Queen": { es: "Dama", fr: "Dame", "zh-CN": "后", ja: "クイーン", pcm: "Queen" },
  "King": { es: "Rey", fr: "Roi", "zh-CN": "王", ja: "キング", pcm: "King" },
};

export function currentLocale(): Locale {
  try { return normalizeLocale(typeof document === "undefined" ? "en" : document.documentElement.lang); } catch { return "en"; }
}

export function menuText(text: string, locale: Locale = currentLocale()): string {
  if (locale === "en" || !text) return text;
  const own = OWN[text]?.[locale];
  return own ?? translate(text, locale);
}

/** The HUD's own line glyphs (main game/src/play/MatchHudParts.tsx), 24x24, for the built-in rows. */
export const MENU_GLYPH = {
  again: "M20 12a8 8 0 1 1-2.5-5.8 M20.5 3.5V8H16",
  undo: "M9 14 4 9l5-5 M4 9h10a6 6 0 0 1 0 12h-3",
  leave: "M13 4h6.5v16H13 M15 12H3.5 M7.5 8l-4 4 4 4",
  hand: "M8 13V5.5a1.5 1.5 0 0 1 3 0V11 M11 10.5V4a1.5 1.5 0 0 1 3 0v6.5 M14 10.5V5.5a1.5 1.5 0 0 1 3 0V13c0 4-2.5 7-6 7-2.5 0-4-1.2-5.5-3.5L3.8 13a1.4 1.4 0 0 1 2.3-1.5L8 14",
} as const;
