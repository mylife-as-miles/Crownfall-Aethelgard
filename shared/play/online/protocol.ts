/**
 * The online duel's wire protocol: what two Crownfall clients (and, where a server owns the room, the server) say to
 * each other. Every message is one small JSON envelope; the transport only carries it (transport.ts).
 *
 * Versioning. `v` is the sender's protocol version. A message from a version this build cannot read is not acted on:
 * the session reports the mismatch so the player is told to update, instead of the game going wrong quietly.
 * Additions that older builds can ignore keep the version; a change in meaning raises it.
 *
 * Ordering and duplicates. `n` counts each sender's messages from 1. A receiver acts on each (from, n) once, so a
 * message delivered twice does nothing the second time. Moves carry their own sequence number (`ply`, the move's
 * index in the game) and are applied in that order whatever order they arrive in. A message marked `rel` is resent
 * until the opponent acknowledges it (`ack`), because Realtime broadcast delivers at most once.
 */
import type { ArmyId } from "../match";
import { isRoomCode } from "./room-code";
import { parseUci } from "./position";

export const PROTOCOL_VERSION = 1;
/** The oldest version this build can play with. */
export const PROTOCOL_MIN_VERSION = 1;

export type Side = "w" | "b";
export type Role = "host" | "guest" | "spectator";
export type Setting = "scene-01" | "scene-02";

/** What the host chose: the battlefield, the clock, who plays which side and with which kingdom, the duel's seed. */
export interface MatchTerms {
  setting: Setting;
  /** Minutes each, or null for an untimed duel. */
  clockMinutes: number | null;
  /** The side the host plays (a "random" choice is resolved when the room is made). */
  hostSide: Side;
  armies: Record<Side, ArmyId>;
}

export interface GameStart {
  /** The game's number in this room: 1, then each rematch. */
  game: number;
  /** The seed every show-time choice of the game is drawn from (the same duels on both screens). */
  seed: number;
  terms: MatchTerms;
}

export type ResultReason = "checkmate" | "stalemate" | "threefold" | "insufficient" | "fiftymove" | "resignation" | "timeout" | "draw" | "abandoned";
export interface OnlineResult { winner: Side | null; reason: ResultReason }

/** Each side's remaining time in milliseconds, as its owner measured it. */
export interface Clocks { w: number; b: number }

export type Body =
  /** Joining (or rejoining) the room. `resume` is what a returning player already has of the game. */
  | { kind: "hello"; role: Role; name: string; resume?: { game: number; plies: number } }
  /** Leaving on purpose (Leave room, Back to Play). */
  | { kind: "bye" }
  /** Presence where the transport has none of its own (BroadcastChannel). */
  | { kind: "beat" }
  /** The host's answer to a hello: the room's terms and who holds the guest's seat (null: free). */
  | { kind: "room"; terms: MatchTerms; host: string; hostName: string; guest: string | null; guestName: string | null; started: GameStart | null }
  /** A game begins (the host sends it; both clients load the battlefield). */
  | { kind: "start"; start: GameStart }
  /** This client's battlefield is up for `game`: clocks run once both are. */
  | { kind: "ready"; game: number }
  /** A move: the `ply`th of `game`, as UCI, the position's hash after it, the mover's clocks after it. */
  | { kind: "move"; game: number; ply: number; uci: string; hash: string; clocks: Clocks | null }
  /** Delivery receipt for a `rel` message (`of` is its `n`). */
  | { kind: "ack"; of: number }
  /** Asks the authority for the game from move `from` on (a gap, an illegal move or a hash that did not match). */
  | { kind: "sync-request"; game: number; from: number }
  /** The authority's record of the game: every move, its result if over, the clocks. */
  | { kind: "sync"; game: number; moves: string[]; hash: string; result: OnlineResult | null; clocks: Clocks | null; ready: Side[] }
  | { kind: "resign"; game: number; side: Side }
  /** A draw offered after `ply` moves, accepted, declined, or withdrawn (a move withdraws it too). */
  | { kind: "draw"; game: number; ply: number; action: "offer" | "accept" | "decline" }
  /** Another game in this room. The host answers an accepted rematch with `start`. */
  | { kind: "rematch"; game: number; action: "offer" | "accept" | "decline" }
  /** `side` ran out of time (its owner says so, or the other claims it after the owner went silent). */
  | { kind: "flag"; game: number; side: Side }
  /** The game ended for a reason only one side can know (the opponent abandoned it). */
  | { kind: "over"; game: number; result: OnlineResult }
  | { kind: "ping"; t: number }
  | { kind: "pong"; t: number }
  /** A small gesture shown to the other player (milestone 2). */
  | { kind: "emote"; gesture: "bow" | "salute" | "fist" }
  /** Co-located Mixed Reality: the board's width on the shared real table, in metres (the host's placement decides). */
  | { kind: "table"; width: number }
  // From a server that owns the room (server authority only; peers never send these).
  /** The server accepted move `ply` (sent to everyone: it is how the opponent's moves arrive). */
  | { kind: "confirmed"; game: number; ply: number; uci: string; hash: string; by: Side; clocks: Clocks | null }
  /** The server refused move `ply`: `moves` is the game as it stands. */
  | { kind: "rejected"; game: number; ply: number; reason: string; moves: string[] };

export type Kind = Body["kind"];

export interface Envelope {
  v: number;
  room: string;
  /** The sender's peer id (a random id per visit, kept through reconnects). */
  from: string;
  /** The sender's message counter, from 1. */
  n: number;
  /** Resend until acknowledged. */
  rel?: 1;
  body: Body;
}

/** The messages that must arrive: resent until the opponent acknowledges them. */
export const RELIABLE: ReadonlySet<Kind> = new Set<Kind>(["start", "ready", "move", "sync", "sync-request", "resign", "draw", "rematch", "flag", "over", "table"]);

const SIDES = new Set(["w", "b"]);
const ARMIES = new Set(["ivory", "sun", "empire", "kwind"]);
const REASONS = new Set<ResultReason>(["checkmate", "stalemate", "threefold", "insufficient", "fiftymove", "resignation", "timeout", "draw", "abandoned"]);
const HASH = /^[0-9a-f]{8}$/;

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const isCount = (value: unknown, max = 100_000): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;
const isSide = (value: unknown): value is Side => typeof value === "string" && SIDES.has(value);
const isName = (value: unknown): value is string => typeof value === "string" && value.length <= 40;
const isPeer = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{4,64}$/.test(value);
const isMs = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 24 * 3600_000;

export function isTerms(value: unknown): value is MatchTerms {
  if (!isObject(value)) return false;
  const armies = value.armies;
  return (value.setting === "scene-01" || value.setting === "scene-02")
    && (value.clockMinutes === null || (isCount(value.clockMinutes, 180) && (value.clockMinutes as number) > 0))
    && isSide(value.hostSide)
    && isObject(armies) && ARMIES.has(armies.w as string) && ARMIES.has(armies.b as string) && armies.w !== armies.b;
}
function isStart(value: unknown): value is GameStart {
  return isObject(value) && isCount(value.game) && (value.game as number) >= 1 && Number.isInteger(value.seed) && (value.seed as number) >= 0 && (value.seed as number) <= 0xffffffff && isTerms(value.terms);
}
const isClocks = (value: unknown): value is Clocks | null => value === null || (isObject(value) && isMs(value.w) && isMs(value.b));
const isResult = (value: unknown): value is OnlineResult | null => value === null || (isObject(value) && (value.winner === null || isSide(value.winner)) && REASONS.has(value.reason as ResultReason));
const isMoves = (value: unknown): value is string[] => Array.isArray(value) && value.length <= 1200 && value.every(item => parseUci(item) !== null);
const isGame = (value: unknown) => isCount(value) && (value as number) >= 1;

/** Checks a body's shape: whatever a peer sends is untrusted until it passes. */
export function isBody(value: unknown): value is Body {
  if (!isObject(value)) return false;
  const b = value;
  switch (b.kind) {
    case "hello": return (b.role === "host" || b.role === "guest" || b.role === "spectator") && isName(b.name)
      && (b.resume === undefined || (isObject(b.resume) && isCount(b.resume.game) && isCount(b.resume.plies, 1200)));
    case "bye": case "beat": return true;
    case "room": return isTerms(b.terms) && isPeer(b.host) && isName(b.hostName) && (b.guest === null || isPeer(b.guest)) && (b.guestName === null || isName(b.guestName)) && (b.started === null || isStart(b.started));
    case "start": return isStart(b.start);
    case "ready": return isGame(b.game);
    case "move": return isGame(b.game) && isCount(b.ply, 1200) && parseUci(b.uci) !== null && typeof b.hash === "string" && HASH.test(b.hash) && isClocks(b.clocks);
    case "ack": return isCount(b.of, Number.MAX_SAFE_INTEGER);
    case "sync-request": return isGame(b.game) && isCount(b.from, 1200);
    case "sync": return isGame(b.game) && isMoves(b.moves) && typeof b.hash === "string" && HASH.test(b.hash) && isResult(b.result) && isClocks(b.clocks) && Array.isArray(b.ready) && b.ready.every(isSide);
    case "resign": return isGame(b.game) && isSide(b.side);
    case "draw": return isGame(b.game) && isCount(b.ply, 1200) && (b.action === "offer" || b.action === "accept" || b.action === "decline");
    case "rematch": return isGame(b.game) && (b.action === "offer" || b.action === "accept" || b.action === "decline");
    case "flag": return isGame(b.game) && isSide(b.side);
    case "over": return isGame(b.game) && isResult(b.result) && b.result !== null;
    case "ping": case "pong": return typeof b.t === "number" && Number.isFinite(b.t);
    case "emote": return b.gesture === "bow" || b.gesture === "salute" || b.gesture === "fist";
    case "table": return typeof b.width === "number" && b.width >= 0.4 && b.width <= 1.4;
    case "confirmed": return isGame(b.game) && isCount(b.ply, 1200) && parseUci(b.uci) !== null && typeof b.hash === "string" && HASH.test(b.hash) && isSide(b.by) && isClocks(b.clocks);
    case "rejected": return isGame(b.game) && isCount(b.ply, 1200) && typeof b.reason === "string" && b.reason.length <= 200 && isMoves(b.moves);
    default: return false;
  }
}

export type Decoded =
  | { ok: true; envelope: Envelope }
  | { ok: false; reason: "malformed" | "other-room" | "version"; version?: number };

/** Reads an incoming message for `room`: its envelope, or why it is not one this build acts on. */
export function decodeEnvelope(value: unknown, room: string): Decoded {
  let data = value;
  if (typeof data === "string") { try { data = JSON.parse(data); } catch { return { ok: false, reason: "malformed" }; } }
  if (!isObject(data) || !Number.isInteger(data.v) || typeof data.room !== "string" || !isPeer(data.from) || !isCount(data.n, Number.MAX_SAFE_INTEGER) || (data.n as number) < 1) return { ok: false, reason: "malformed" };
  if (data.room !== room) return { ok: false, reason: "other-room" };
  const v = data.v as number;
  if (v < PROTOCOL_MIN_VERSION || v > PROTOCOL_VERSION) return { ok: false, reason: "version", version: v };
  if (!isBody(data.body)) return { ok: false, reason: "malformed" };
  return { ok: true, envelope: { v, room: data.room, from: data.from as string, n: data.n as number, ...(data.rel === 1 ? { rel: 1 as const } : {}), body: data.body } };
}

export function isRoom(room: unknown): room is string { return isRoomCode(room); }

/** A random peer id for this visit (letters and digits; crypto where the page has it). */
export function createPeerId(random: () => number = Math.random): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  let id = "p";
  const bytes = typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function" ? crypto.getRandomValues(new Uint8Array(15)) : null;
  for (let i = 0; i < 15; i++) id += alphabet[(bytes ? bytes[i]! : Math.floor(random() * 256)) % alphabet.length];
  return id;
}
