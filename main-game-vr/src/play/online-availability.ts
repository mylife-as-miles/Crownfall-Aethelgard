/**
 * [vr-online] Online Duel on the Quest menu. The online lobby and the match are the desktop app's own, shown on the
 * menu's panel like Classic and Local Duel (desktop-screen-panel.ts): picking the card opens the desktop's Play route
 * in its online mode, where the room is created or joined with a large letter keypad.
 *
 * The card opens only where this build offers online play: the two build settings (Supabase Realtime), or, in a
 * development build, the local transport. The embedded desktop app is always a production build, so a development
 * Quest tells it, through the setup link, that the local transport may be offered (`onlineLocal=1`); a release build
 * never does.
 */
import { readOnlineConfig, type OnlineEnv } from '../../../shared/play/online/config';
import { onlineCardCopy } from '../../../shared/play/online/menu-copy';

export const QUEST_ONLINE = readOnlineConfig((import.meta as { env?: OnlineEnv }).env ?? {});
/** The card's words where online play is offered (null: the card keeps its own, unavailable). */
export const QUEST_ONLINE_CARD = onlineCardCopy(QUEST_ONLINE.config);

/** The setup link for Online Duel, told whether the local transport may be offered. */
export function questOnlineEntry(entry: URL, config = QUEST_ONLINE.config): URL {
  if (config?.transport === 'local' || config?.local) entry.searchParams.set('onlineLocal', '1');
  return entry;
}
