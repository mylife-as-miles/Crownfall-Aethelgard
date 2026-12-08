/**
 * The desktop Play match inside this page, so a headset player never leaves VR for another page.
 *
 * Start match loads the packaged desktop build (original-play/, scripts/package-original-play-for-quest.mjs) into a
 * layer behind this app's canvas, with its own React, three.js and assets untouched: the page's address carries the
 * match settings the desktop app reads when it mounts, and a <base> points its relative paths at original-play/ while
 * it is open. While it prepares, the player stays in this app's VR session; once its battlefield is staged the match
 * takes this app's VR session (shared/play/xr-session-lease.ts), so its opening and the game follow with no press of
 * their own. Its Back to Play hands the session back and closes it (EmbeddedOriginalPlay.close).
 *
 * The desktop app reports through window events (`crownfall-embedded-match`) and window hooks set by
 * main game/src/main.tsx (open, close) and main game/src/play/MatchExperience.tsx (enter, leave VR); nothing here
 * imports its code.
 */

import { releaseXRSession } from "../../../shared/play/xr-session-lease";
import { EmbeddedAppStart } from "./embedded-app-start";

export interface EmbeddedMatchStatus {
  readonly phase: "loading" | "ready" | "failed";
  /** 0 to 1 while loading. */
  readonly progress: number;
  readonly status: string;
}

/** What the embedded desktop match offers once ready (MatchExperience). */
interface EmbeddedMatchApi { enterVR(session: XRSession): Promise<void>; releaseVR(): XRSession | null }
/** Mounting and unmounting the desktop app (its main.tsx). */
interface EmbeddedHost { open(): void; close(): void }
declare global {
  interface Window {
    __crownfallEmbeddedMatch?: EmbeddedMatchApi;
    __crownfallEmbeddedHost?: EmbeddedHost;
    /** Called by the desktop app's Back to Play (its App.tsx), from the player's press. */
    __crownfallEmbeddedBack?: () => void;
  }
}

export interface EmbeddedOriginalPlay {
  readonly status: EmbeddedMatchStatus;
  /** This app lets go of `session` and the desktop match draws it (shared/play/xr-session-lease.ts). */
  enterVR(session: XRSession): Promise<void>;
  /** The match lets go of the VR session and closes; this page's own address comes back. Resolves with the session. */
  close(): Promise<XRSession | null>;
}

export interface EmbeddedOriginalPlayOptions {
  /** Hears the match's progress. */
  onStatus(status: EmbeddedMatchStatus): void;
  /** The player chose Back to Play in the match (inside that press). */
  onBack(): void;
}

export const EMBEDDED_MATCH_EVENT = "crownfall-embedded-match";

/** What fetching the desktop build's page added to this page: its entry script, and the nodes it put in. */
interface Installation { readonly script: string; readonly nodes: readonly HTMLElement[] }

/**
 * The desktop build's page, fetched once: its stylesheets and root go in once and its script runs once (later opens
 * remount it). A fetch that succeeded is not a start: if the script then fails to download or run, this is cleared
 * with its nodes and the next open fetches and starts afresh (embedded-app-start.ts).
 */
let installed: Promise<Installation> | null = null;
/** Whether the desktop app's code has run in this page; only then can an open remount it instead of starting it. */
const appStart = new EmbeddedAppStart();

async function install(entry: URL): Promise<Installation> {
  const html = await fetch(entry, { cache: "no-store" }).then(response => {
    if (!response.ok) throw new Error(`The desktop match is unavailable (${response.status}).`);
    return response.text();
  });
  const source = new DOMParser().parseFromString(html, "text/html");
  const script = source.querySelector("script[type='module'][src]");
  if (!script) throw new Error("The desktop match has no entry script.");
  const nodes: HTMLElement[] = [];
  for (const node of Array.from(source.head.querySelectorAll("style, link[rel='stylesheet']"))) {
    const copy = node.cloneNode(true) as HTMLElement;
    if (copy instanceof HTMLLinkElement) copy.href = new URL(node.getAttribute("href") ?? "", entry).href;
    document.head.appendChild(copy);
    nodes.push(copy);
  }
  // Its root, full screen behind this app's canvas: laid out (its HUD is drawn for the headset from it) but unseen.
  const root = document.createElement("div");
  root.id = "root";
  root.style.cssText = "position:fixed;inset:0;z-index:0;";
  document.body.prepend(root);
  nodes.push(root);
  return { script: new URL(script.getAttribute("src") ?? "", entry).href, nodes };
}

/** Takes out what an installation put in, so a failed start leaves nothing half-installed behind. */
function uninstall(installation: Installation): void {
  for (const node of installation.nodes) node.remove();
}

/** Opens the desktop match at `entry` (originalPlayEntry) in this page. */
export async function openEmbeddedOriginalPlay(entry: URL, options: EmbeddedOriginalPlayOptions): Promise<EmbeddedOriginalPlay> {
  let status: EmbeddedMatchStatus = { phase: "loading", progress: 0, status: "Preparing the battlefield..." };
  const report = (next: EmbeddedMatchStatus) => { status = next; options.onStatus(next); };
  const listen = (event: Event) => {
    const detail = (event as CustomEvent<Partial<EmbeddedMatchStatus>>).detail ?? {};
    report({ phase: detail.phase ?? status.phase, progress: detail.progress ?? status.progress, status: detail.status ?? status.status });
  };
  const firstOpen = appStart.needed;
  installed ??= install(entry);
  let installation: Installation;
  try { installation = await installed; }
  catch (error) { installed = null; throw error; }
  // The settings the desktop app reads when it mounts, on this page's address; `embedded` makes it report and wait.
  const ownAddress = location.href;
  const query = new URLSearchParams(entry.search); query.set("embedded", "1");
  history.replaceState(history.state, "", `${location.pathname}?${query.toString()}`);
  // Its relative paths (base "./") resolve under original-play/ while it is open.
  const base = document.createElement("base");
  base.href = new URL("./", entry).href;
  document.head.prepend(base);
  window.addEventListener(EMBEDDED_MATCH_EVENT, listen);
  window.__crownfallEmbeddedBack = () => options.onBack();
  try {
    if (firstOpen) {
      // The app registers its host as its code runs (main game/src/main.tsx); without it nothing started.
      await import(/* @vite-ignore */ appStart.scriptUrl(installation.script));
      if (!window.__crownfallEmbeddedHost) throw new Error("The desktop app did not start.");
      appStart.succeeded();
    } else {
      const host = window.__crownfallEmbeddedHost;
      if (!host) throw new Error("The desktop app is not running.");
      host.open();
    }
  } catch (error) {
    base.remove(); window.removeEventListener(EMBEDDED_MATCH_EVENT, listen); delete window.__crownfallEmbeddedBack;
    history.replaceState(history.state, "", ownAddress);
    // Nothing started: forget this installation, so the next open fetches the page and starts the app afresh rather
    // than reopening an app that never ran (an empty panel).
    if (firstOpen) { appStart.failed(); uninstall(installation); installed = null; }
    throw error;
  }
  let closed = false;
  return {
    get status() { return status; },
    async enterVR(session: XRSession): Promise<void> {
      const api = window.__crownfallEmbeddedMatch;
      if (!api) throw new Error("The battlefield is not ready yet.");
      // One session, two renderers taking turns: this app lets go, then the match sets its own layer on it.
      releaseXRSession(session);
      await api.enterVR(session);
    },
    async close(): Promise<XRSession | null> {
      if (closed) return null;
      closed = true;
      delete window.__crownfallEmbeddedBack;
      window.removeEventListener(EMBEDDED_MATCH_EVENT, listen);
      const session = window.__crownfallEmbeddedMatch?.releaseVR() ?? null;
      // Unmounting stops its renderer and frees the battlefield; its stylesheets and code stay for the next match.
      window.__crownfallEmbeddedHost?.close();
      base.remove();
      history.replaceState(history.state, "", ownAddress);
      return session;
    },
  };
}
