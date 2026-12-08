/**
 * Whether this build offers Online Duel (shared/play/online/config.ts), read once from the build's settings. Small on
 * purpose: the menu reads it; the online code itself loads only when Online Duel is opened.
 */
import { readOnlineConfig, type OnlineAvailability, type OnlineEnv } from "../../../../shared/play/online/config";
import { onlineCardCopy } from "../../../../shared/play/online/menu-copy";

const env = (import.meta as { env?: OnlineEnv }).env ?? {};
export const ONLINE: OnlineAvailability = readOnlineConfig(env);
if (ONLINE.reason && env.DEV) console.info(`[online] ${ONLINE.reason}`);
/** The card's words where online play is offered, or null (the card keeps its own: unavailable). */
export const ONLINE_CARD = onlineCardCopy(ONLINE.config);
