/**
 * Whether this build offers Online Duel (shared/play/online/config.ts), read once from the build's settings. Small on
 * purpose: the menu reads it; the online code itself loads only when Online Duel is opened.
 */
import { readOnlineConfig, type OnlineAvailability, type OnlineEnv } from "../../../../shared/play/online/config";
import { onlineCardCopy } from "../../../../shared/play/online/menu-copy";

const env = (import.meta as { env?: OnlineEnv }).env ?? {};
/**
 * Embedded in a development Quest menu (main-game-vr/src/play/online-availability.ts), this production build may offer
 * the local transport: the Quest's setup link says so. Nothing else turns it on in a release build.
 */
const questLocal = (() => {
  try { const query = new URLSearchParams(window.location.search); return query.get("questSetup") === "1" && query.get("mode") === "online-duel" && query.get("onlineLocal") === "1"; } catch { return false; }
})();
const read = readOnlineConfig(env);
export const ONLINE: OnlineAvailability = read.config || !questLocal ? read : { config: { transport: "local", local: true }, reason: null };
if (ONLINE.reason && env.DEV) console.info(`[online] ${ONLINE.reason}`);
/** The card's words where online play is offered, or null (the card keeps its own: unavailable). */
export const ONLINE_CARD = onlineCardCopy(ONLINE.config);
