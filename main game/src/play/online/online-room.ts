/**
 * Opening an online room from the menus: the transport this build has (Supabase Realtime where the two build settings
 * are given, else BroadcastChannel in development), the session, its timer, and the match link, as one object the
 * lobby and the match share until the player leaves.
 */
import type { OnlineConfig } from "../../../../shared/play/online/config";
import { ONLINE } from "./availability";
import { createBroadcastChannelTransport } from "../../../../shared/play/online/broadcast-channel-transport";
import { createSupabaseRealtimeTransport } from "../../../../shared/play/online/supabase-realtime-transport";
import { createPeerId, type MatchTerms, type Role } from "../../../../shared/play/online/protocol";
import { createRoomCode } from "../../../../shared/play/online/room-code";
import { OnlineSession } from "../../../../shared/play/online/session";
import { wireSession, type OnlineTransport } from "../../../../shared/play/online/transport";
import type { MatchConfig } from "../../../../shared/play/match";
import { OnlineMatchLink } from "./online-link";

/** What this build offers (availability.ts; null: Online Duel stays unavailable, as the menu card has always said). */
export { ONLINE };

export type TransportChoice = "local" | "supabase";
/** The transports this build can open, the default first. */
export function transportChoices(config: OnlineConfig | null = ONLINE.config): TransportChoice[] {
  if (!config) return [];
  return config.transport === "supabase" ? (config.local ? ["supabase", "local"] : ["supabase"]) : ["local"];
}

export interface OnlineRoom {
  code: string;
  role: Role;
  session: OnlineSession;
  transport: OnlineTransport;
  link: OnlineMatchLink;
  /** Leaves the room and lets go of the connection. */
  close(): void;
}

export interface OpenRoomOptions {
  role: Role;
  name: string;
  /** The code to join (a guest); a host gets a fresh one. */
  code?: string;
  terms?: MatchTerms;
  transport: TransportChoice;
}

export function openOnlineRoom(options: OpenRoomOptions, config: OnlineConfig | null = ONLINE.config): OnlineRoom {
  if (!config) throw new Error("Online play is not available in this build.");
  const code = options.code ?? createRoomCode();
  const transport: OnlineTransport = options.transport === "supabase" && config.transport === "supabase"
    ? createSupabaseRealtimeTransport({ url: config.url, apiKey: config.key })
    : createBroadcastChannelTransport();
  const self = { id: createPeerId(), name: options.name };
  const session = new OnlineSession({
    room: code, role: options.role, self, ...(options.terms ? { terms: options.terms } : {}),
    authority: transport.authority, lossy: transport.lossy, now: () => Date.now(), send: (envelope) => transport.send(envelope),
  });
  const stopWire = wireSession(session, transport);
  const link = new OnlineMatchLink({ code, session, transport, selfName: options.name });
  transport.connect(code, { id: self.id, name: options.name, role: options.role });
  return { code, role: options.role, session, transport, link, close: () => { stopWire(); link.dispose(); } };
}

/** The match's settings for the game the room has begun, as this player sees it. */
export function onlineMatchConfig(room: OnlineRoom): MatchConfig | null {
  const state = room.session.getState();
  if (!state.game || !state.side) return null;
  const terms = state.game.terms;
  const hostName = state.host?.name ?? "", guestName = state.guest?.name ?? "";
  const players = terms.hostSide === "w" ? { w: hostName, b: guestName } : { w: guestName, b: hostName };
  return { mode: "online-duel", setting: terms.setting, difficulty: "medium", playerColor: state.side, clockMinutes: terms.clockMinutes, armies: { ...terms.armies }, players };
}

const NAME_KEY = "crownfall.online.name";
/** Names a player can take without typing (a headset has no keyboard to hand). */
export const ONLINE_NAMES = ["Aldric", "Brenna", "Cedric", "Dara", "Edwyn", "Freya", "Garrick", "Hilde", "Isolde", "Jorund", "Kestrel", "Lioren"] as const;

export function storedOnlineName(): string {
  try { const name = localStorage.getItem(NAME_KEY)?.trim(); if (name) return name.slice(0, 16); } catch { /* storage blocked */ }
  return ONLINE_NAMES[Math.floor(Math.random() * ONLINE_NAMES.length)]!;
}
export function storeOnlineName(name: string): void { try { localStorage.setItem(NAME_KEY, name.slice(0, 16)); } catch { /* this visit only */ } }
export function nextOnlineName(name: string): string {
  const index = ONLINE_NAMES.indexOf(name as typeof ONLINE_NAMES[number]);
  return ONLINE_NAMES[(index + 1) % ONLINE_NAMES.length]!;
}
