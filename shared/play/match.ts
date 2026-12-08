import type { ArmySkinId } from "../../web/src/assets/generated";
import type { StartOptions } from "../../web/src/core/gameController";
import type { DailyGambit } from "./daily/gambit";

export type PlayMode = "classic" | "local-duel";
export type GamePortSetting = "scene-01" | "scene-02";
export interface MatchConfig {
  /** Supplied only by a Legacy-aware launch; never inferred for local or spectator games. */
  legacy?: import("../../web/src/legacy/musterBridge").MusterMatchSetup;
  mode: PlayMode | "ai-battle" | "online-duel"; // [vr-online] an online duel against a remote player
  setting: GamePortSetting;
  difficulty: "easy" | "medium" | "hard";
  playerColor: "w" | "b";
  clockMinutes: number | null;
  /** The army each side fields; omitted by older saved configs, see {@link matchArmies}. */
  armies?: MatchArmies;
  /** [vr-tutorial] A lesson is played in this match (shared/play/tutorial): the First Lesson, or the Knight's Harrow.
   * Scripted rival, no opening. */
  lesson?: "first" | "knights";
  daily?: DailyGambit;
  /** A saved Reddit match uses the Reddit multiplayer lobby. */
  friend?: boolean;
  /** Two commanders per army share a board and a council. */
  royalCommand?: boolean;
  /** [vr-online] An online duel's two players, by side (their replay is saved under these names). */
  players?: Record<"w" | "b", string>;
}

export type ArmyId = ArmySkinId;
export type MatchArmies = Record<"w" | "b", ArmyId>;

/** The kingdom that fields each army. A side is called by its kingdom's name (kept equal to ARMY_SKINS' labels). */
export const ARMY_KINGDOMS: Readonly<Record<ArmyId, string>> = { ivory: "Aethelgard", sun: "Solforiz", empire: "Korvenia", kwind: "Kwind-09" };
/** In Classic the player always leads Aethelgard; the computer fields one of the other kingdoms. */
export const CLASSIC_PLAYER_ARMY: ArmyId = "ivory";
export const DEFAULT_MATCH_ARMIES: Readonly<MatchArmies> = { w: "ivory", b: "sun" };

/**
 * Who fields what. Classic: the player's side is Aethelgard and the computer's is the chosen rival (Solforiz unless
 * another kingdom was picked). A duel or an AI battle uses its two picks, which must be different kingdoms.
 */
export function matchArmies(config: Pick<MatchConfig, "mode" | "playerColor" | "armies"> & { lesson?: MatchConfig["lesson"] }): MatchArmies {
  // [vr-tutorial] A lesson fields the kingdoms its story needs (the Knight's Harrow: Solforiz against Korvenia).
  if (config.lesson && config.armies && config.armies.w !== config.armies.b) return { w: config.armies.w, b: config.armies.b };
  if (config.mode === "classic") {
    const computer = config.playerColor === "w" ? "b" : "w";
    const pick = config.armies?.[computer];
    const rival: ArmyId = pick && pick !== CLASSIC_PLAYER_ARMY ? pick : "sun";
    return config.playerColor === "w" ? { w: CLASSIC_PLAYER_ARMY, b: rival } : { w: rival, b: CLASSIC_PLAYER_ARMY };
  }
  const armies = config.armies;
  return armies && armies.w !== armies.b ? { w: armies.w, b: armies.b } : { ...DEFAULT_MATCH_ARMIES };
}

/** What a side is called in this match: its kingdom. */
export function sideName(config: Pick<MatchConfig, "mode" | "playerColor" | "armies">, side: "w" | "b"): string {
  return ARMY_KINGDOMS[matchArmies(config)[side]];
}
export const BATTLEFIELDS = [
  { id: "scene-01", title: "Setting 1", subtitle: "Eclipse", description: "The ritual arena beneath a warm eclipse." },
  { id: "scene-02", title: "Setting 2", subtitle: "Violet Night", description: "The ritual arena beneath a violet night sky." },
] as const;

export function matchOptions(config: MatchConfig): StartOptions {
  return {
    // [vr-online] An online duel is played as against the computer (the player's side only, the view kept on it), with
    // the other side moved by the remote player (main game/src/play/online/online-link.ts).
    mode: config.mode === "ai-battle" ? "demo" : config.mode === "classic" || config.mode === "online-duel" ? "ai" : "hotseat",
    difficulty: config.difficulty,
    playerColor: config.playerColor,
    clockMinutes: config.clockMinutes,
    ...(config.mode === "ai-battle" ? { demo: { white: config.difficulty, black: config.difficulty, speed: 1, autoRematch: false } } : {}),
  };
}
