/**
 * Whether online play is offered, and over what. Only two build settings configure it:
 *
 * - `VITE_CROWNFALL_ONLINE_URL`: the Supabase project URL (`https://<ref>.supabase.co`);
 * - `VITE_CROWNFALL_ONLINE_KEY`: the project's publishable key (`sb_publishable_...`, or the legacy anon JWT).
 *
 * With both set, Online Duel plays over Supabase Realtime. Without them a release build keeps Online Duel unavailable
 * (the menu card says so, as it always has), and a development build offers the local transport only: two tabs or two
 * emulators on this machine (BroadcastChannel). A secret key is refused outright: it must never be shipped to players.
 */

export interface OnlineEnv {
  DEV?: boolean;
  VITE_CROWNFALL_ONLINE_URL?: string;
  VITE_CROWNFALL_ONLINE_KEY?: string;
}

export type OnlineConfig =
  | { transport: "supabase"; url: string; key: string; local: boolean }
  | { transport: "local"; local: true };

export interface OnlineAvailability {
  config: OnlineConfig | null;
  /** Why online play is not offered, for the developer's console (null when it is). */
  reason: string | null;
}

export function readOnlineConfig(env: OnlineEnv): OnlineAvailability {
  const url = (env.VITE_CROWNFALL_ONLINE_URL ?? "").trim(), key = (env.VITE_CROWNFALL_ONLINE_KEY ?? "").trim();
  const dev = !!env.DEV;
  if (url || key) {
    const problem = !url ? "VITE_CROWNFALL_ONLINE_URL is not set" : !key ? "VITE_CROWNFALL_ONLINE_KEY is not set" : urlProblem(url) ?? keyProblem(key);
    if (!problem) return { config: { transport: "supabase", url: url.replace(/\/+$/, ""), key, local: dev }, reason: null };
    return dev ? { config: { transport: "local", local: true }, reason: problem } : { config: null, reason: problem };
  }
  return dev ? { config: { transport: "local", local: true }, reason: null } : { config: null, reason: "online play is not configured in this build" };
}

function urlProblem(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && /^(localhost|127\.0\.0\.1)$/.test(parsed.hostname))) return "VITE_CROWNFALL_ONLINE_URL must be an https address";
    return null;
  } catch { return "VITE_CROWNFALL_ONLINE_URL is not a URL"; }
}

/** A key that would give a player more than the publishable key's rights is refused. */
export function keyProblem(key: string): string | null {
  if (/^sb_secret_/i.test(key)) return "VITE_CROWNFALL_ONLINE_KEY is a secret key; use the publishable key";
  const parts = key.split(".");
  if (parts.length === 3) {
    try {
      const claims = JSON.parse(decodeBase64Url(parts[1]!)) as { role?: unknown };
      if (claims.role === "service_role") return "VITE_CROWNFALL_ONLINE_KEY is the service-role key; use the publishable (anon) key";
    } catch { return "VITE_CROWNFALL_ONLINE_KEY is not a readable key"; }
  }
  return null;
}

function decodeBase64Url(text: string): string {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "=");
  return new TextDecoder().decode(Uint8Array.from(atob(base64), char => char.charCodeAt(0)));
}
