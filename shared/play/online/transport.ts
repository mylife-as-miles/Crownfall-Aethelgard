/**
 * What carries an online duel's messages. The session (session.ts) never touches a socket: a transport delivers
 * envelopes and says who is in the room and whether it is connected.
 *
 * Three shapes fit behind it:
 * - peers over a broadcast medium that may lose messages: BroadcastChannel (two tabs on one machine, tests) and
 *   Supabase Realtime broadcast + presence. `authority: "peers"`, `lossy: true`.
 * - a server that owns the room (a Colyseus room, docs/online-play.md): it checks each move (referee.ts) and answers
 *   `confirmed` or `rejected`. `authority: "server"`, `lossy: false` (its socket delivers in order).
 */
import type { Envelope } from "./protocol";
import type { Authority, OnlineSession, PeerSummary } from "./session";

export type TransportStatus = "connecting" | "open" | "reconnecting" | "closed" | "failed";

export type TransportEvent =
  | { type: "message"; data: unknown }
  | { type: "peers"; peers: PeerSummary[] }
  | { type: "status"; status: TransportStatus; detail?: string };

export interface OnlineTransport {
  readonly kind: "local" | "supabase" | "server";
  readonly authority: Authority;
  readonly lossy: boolean;
  /** Joins `room` as `self`. Status events follow. */
  connect(room: string, self: PeerSummary): void;
  send(envelope: Envelope): void;
  /** Leaves the room and lets go of the connection. */
  close(): void;
  subscribe(listener: (event: TransportEvent) => void): () => void;
}

/** A timer the wiring uses (setInterval by default; tests step it by hand). */
export type Schedule = (run: () => void, everyMs: number) => () => void;
export const intervalSchedule: Schedule = (run, everyMs) => { const id = setInterval(run, everyMs); return () => clearInterval(id); };

/**
 * Connects a session to a transport: what arrives goes to the session, what the session sends goes out, and the
 * session's timer runs. Returns the function that undoes it (it does not close the transport).
 */
export function wireSession(session: OnlineSession, transport: OnlineTransport, schedule: Schedule = intervalSchedule, tickMs = 250): () => void {
  const release = transport.subscribe((event) => {
    if (event.type === "message") session.receive(event.data);
    else if (event.type === "peers") session.setPeers(event.peers);
    else session.setConnected(event.status === "open");
  });
  const stop = schedule(() => session.tick(), tickMs);
  return () => { release(); stop(); };
}

/** A small listener set the transports share. */
export class Listeners<T> {
  private readonly set = new Set<(event: T) => void>();
  add(listener: (event: T) => void): () => void { this.set.add(listener); return () => this.set.delete(listener); }
  emit(event: T): void { for (const listener of [...this.set]) listener(event); }
  clear(): void { this.set.clear(); }
}
