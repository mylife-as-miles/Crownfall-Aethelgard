/**
 * The Online Duel card's words where online play is offered (shared/menu/content.ts keeps the card's own words, which
 * say it is unavailable: that is what a build without online play shows, on both platforms).
 */
export interface OnlineCardCopy { subtitle: string; description: string; preview: string }

/** Over Supabase Realtime, between two devices anywhere. */
export const ONLINE_CARD_AVAILABLE: OnlineCardCopy = {
  subtitle: "Play a friend online.",
  description: "Two players. Two devices.",
  preview: "Create a room and read its code to your opponent, or join theirs.",
};

/** Development without the online service: two tabs or windows on this machine (BroadcastChannel). */
export const ONLINE_CARD_LOCAL: OnlineCardCopy = {
  subtitle: "Test on this device.",
  description: "Two tabs or windows. One machine.",
  preview: "Development build: online play runs between two tabs or windows of this browser.",
};

export function onlineCardCopy(config: { transport: "local" | "supabase" } | null): OnlineCardCopy | null {
  return !config ? null : config.transport === "local" ? ONLINE_CARD_LOCAL : ONLINE_CARD_AVAILABLE;
}
