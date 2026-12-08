/**
 * One player's side of an online duel: the room (host, guest, spectators), the game's record, its clocks, offers and
 * the connection, as a state machine with no DOM, no timers and no network of its own. The transport hands it what
 * arrives (`receive`, `setPeers`, `setConnected`), the game hands it the local player's moves (`localMove`), and a
 * timer calls `tick`. What it decides comes out as messages (`send`) and events (`onEvent`) the match acts on.
 *
 * Authority. With peers (BroadcastChannel, Supabase broadcast) each side is the author of its own moves and both
 * check every move with the rules; a move is pending until the opponent acknowledges it, and where the two records
 * ever disagree the host's record wins. With a server (a Colyseus-style room: referee.ts is the reference for its
 * rules) the server checks each move and announces it as `confirmed`, or refuses it with the record as it stands
 * (`rejected`); the local move stays pending until then, and a refusal rolls the board back to the server's record.
 *
 * Moves are authoritative and their presentation is local: the session only says which move comes next; the match
 * plays it when its board is free (a duel still on screen finishes first).
 */
import { Chess } from "chess.js";
import { estimatedRemaining, nextRoundTrip } from "./clock";
import { playUci, positionHash, replayUci, sideAfter, START_FEN } from "./position";
import {
  PROTOCOL_VERSION, RELIABLE, decodeEnvelope,
  type Body, type Clocks, type Envelope, type GameStart, type MatchTerms, type OnlineResult, type Role, type Side,
} from "./protocol";

export type Authority = "peers" | "server";
export interface PeerSummary { id: string; name: string; role: Role }

export interface SessionTiming {
  /** A reliable message not yet acknowledged is sent again this often. */
  resendMs: number;
  /** ...this many times at most. */
  resendLimit: number;
  /** A gap in the moves (a later one arrived first) is waited for this long before the record is asked for. */
  gapMs: number;
  /** A dropped opponent has this long to come back before the game is theirs to lose by forfeit. */
  reconnectWindowMs: number;
  /** Round-trip measurement. */
  pingMs: number;
  /**
   * A dropped opponent's clock must be this far past zero, by this side's estimate, before their time is claimed. The
   * estimate cannot see the duel their board may still be showing (which stops their clock), so it is generous.
   */
  flagGraceMs: number;
  /** A guest says hello again this often until the host seats it. */
  helloMs: number;
}
export const DEFAULT_TIMING: Readonly<SessionTiming> = Object.freeze({
  resendMs: 1500, resendLimit: 40, gapMs: 2500, reconnectWindowMs: 60_000, pingMs: 4000, flagGraceMs: 15_000, helloMs: 2000,
});

export type SessionPhase = "connecting" | "lobby" | "playing" | "over" | "closed";

export interface SessionState {
  phase: SessionPhase;
  role: Role;
  room: string;
  selfId: string;
  /** The side this client plays in the current game (null for a spectator, or before the room's terms are known). */
  side: Side | null;
  host: { id: string; name: string } | null;
  guest: { id: string; name: string } | null;
  /** The guest's seat went to someone else: this client can watch instead. */
  full: boolean;
  terms: MatchTerms | null;
  game: GameStart | null;
  /** The game's moves in UCI: every confirmed one, then this client's own move still pending, if any. */
  moves: readonly string[];
  /** How many of `moves` are confirmed (the rest, at most one, is pending). */
  confirmed: number;
  ready: Readonly<Record<Side, boolean>>;
  result: OnlineResult | null;
  /** A standing draw offer: by whom, after how many moves. */
  drawOffer: { by: Side; ply: number } | null;
  /** A rematch offer after the game: by whom. */
  rematchOffer: { by: Side } | null;
  /** The opponent's last reported clocks (their own measure), and when they arrived. */
  clocks: Clocks | null;
  roundTrip: number | null;
  opponentPresent: boolean;
  /** Since when the opponent has been gone (null: here). */
  opponentAwaySince: number | null;
  connected: boolean;
  /** The other player's protocol version, when it is one this build cannot play with. */
  incompatible: number | null;
  /** Desync repairs made in this game (a test and the HUD read it). */
  repairs: number;
  /** Co-located Mixed Reality: the board width the host shared (null until shared). */
  tableWidth: number | null;
}

export type SessionEvent =
  /** A game begins (the first, or a rematch): load or reset the battlefield for it. */
  | { type: "start"; start: GameStart; side: Side | null }
  /** Both battlefields are up: the clocks may run. */
  | { type: "both-ready"; game: number }
  /** The opponent's move `ply`, to be played on the board (in this order, when the board is free). */
  | { type: "remote-move"; game: number; ply: number; uci: string }
  /** The board must stand at exactly these moves (a desync repaired, a refusal rolled back, a resume). */
  | { type: "restore"; game: number; moves: readonly string[] }
  /** The opponent's clocks as they reported them with their move. */
  | { type: "clocks"; clocks: Clocks }
  /** The game ended by something the board cannot see (resignation, an agreed draw, time, a forfeit). */
  | { type: "result"; game: number; result: OnlineResult }
  | { type: "emote"; gesture: "bow" | "salute" | "fist"; side: Side | null }
  /** The host shared the board's width on the real table (co-located Mixed Reality). */
  | { type: "table"; width: number }
  | { type: "changed" };

export interface SessionOptions {
  room: string;
  self: { id: string; name: string };
  role: Role;
  authority?: Authority;
  /** Whether the transport may lose messages (broadcast): then reliable messages are acknowledged and resent. */
  lossy?: boolean;
  /** The host's terms. */
  terms?: MatchTerms;
  now(): number;
  random?(): number;
  send(envelope: Envelope): void;
  onEvent?(event: SessionEvent): void;
  timing?: Partial<SessionTiming>;
  /** A returning player's message counter, so its next messages are not taken for repeats. */
  counter?: number;
  /** The server's peer id, where a server owns the room. */
  serverId?: string;
}

const otherSide = (side: Side): Side => (side === "w" ? "b" : "w");

interface Outstanding { envelope: Envelope; sentAt: number; tries: number }

export class OnlineSession {
  private readonly options: SessionOptions;
  private readonly timing: SessionTiming;
  private readonly authority: Authority;
  private readonly lossy: boolean;
  private readonly serverId: string;
  private counter: number;
  private state: SessionState;
  private chess = new Chess();
  private hashes: string[] = [];
  /** Moves that arrived ahead of a gap, by ply. */
  private ahead = new Map<number, { uci: string; hash: string; clocks: Clocks | null }>();
  private gapSince: number | null = null;
  private outstanding = new Map<number, Outstanding>();
  private seen = new Map<string, { low: number; above: Set<number> }>();
  private peers = new Map<string, PeerSummary>();
  private lastPing = -Infinity;
  private lastHello = -Infinity;
  /** When this side's last move went out (the opponent's clock runs from about then). */
  private movedAt: number | null = null;
  /** This client's own connection dropped during the current game (a forfeit claimed against it may be true). */
  private droppedThisGame = false;
  /** The message number of this side's pending move (its acknowledgement confirms it, with peers). */
  private pendingMoveN: number | null = null;
  private bothReadyGame = 0;
  private listeners = new Set<(event: SessionEvent) => void>();

  constructor(options: SessionOptions) {
    this.options = options;
    this.timing = { ...DEFAULT_TIMING, ...options.timing };
    this.authority = options.authority ?? "peers";
    this.lossy = options.lossy ?? this.authority === "peers";
    this.counter = options.counter ?? 0;
    this.serverId = options.serverId ?? "server";
    if (options.onEvent) this.listeners.add(options.onEvent);
    const host = options.role === "host" ? { id: options.self.id, name: options.self.name } : null;
    this.state = {
      phase: options.role === "host" ? "lobby" : "connecting",
      role: options.role, room: options.room, selfId: options.self.id,
      side: options.role === "host" && options.terms ? options.terms.hostSide : null,
      host, guest: null, full: false, terms: options.role === "host" ? options.terms ?? null : null, game: null,
      moves: [], confirmed: 0, ready: { w: false, b: false }, result: null, drawOffer: null, rematchOffer: null,
      clocks: null, roundTrip: null, opponentPresent: false, opponentAwaySince: null, connected: false, incompatible: null, repairs: 0, tableWidth: null,
    };
    if (options.role === "host" && !options.terms) throw new Error("The host must set the room's terms.");
  }

  // ------------------------------------------------------------------ reading

  getState(): SessionState { return this.state; }
  /** The message counter, kept by a page that may be reloaded mid-game (see `counter`). */
  getCounter(): number { return this.counter; }
  subscribe(listener: (event: SessionEvent) => void): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  get opponentId(): string | null {
    const s = this.state;
    return s.role === "host" ? s.guest?.id ?? null : s.role === "guest" ? s.host?.id ?? null : null;
  }
  get opponentName(): string | null {
    const s = this.state;
    return s.role === "host" ? s.guest?.name ?? null : s.role === "guest" ? s.host?.name ?? null : null;
  }
  /** Whether it is the local player's move (and the game is on). */
  get myTurn(): boolean {
    const s = this.state;
    return s.phase === "playing" && !s.result && s.side !== null && sideAfter(s.moves.length) === s.side;
  }

  // ------------------------------------------------------------------ the transport's side

  /** The transport is connected (true) or has dropped and is trying again (false). */
  setConnected(connected: boolean): void {
    const s = this.state;
    if (s.connected === connected) return;
    if (!connected && s.phase === "playing") this.droppedThisGame = true;
    // Time spent offline here cannot be held against the other player: their window starts again on return.
    this.patch({ connected, ...(connected && s.opponentAwaySince !== null ? { opponentAwaySince: this.options.now() } : {}) });
    if (connected) this.hello();
  }

  /** Who is in the room now, by the transport's presence. */
  setPeers(peers: readonly PeerSummary[]): void {
    this.peers = new Map(peers.filter(peer => peer.id !== this.state.selfId).map(peer => [peer.id, peer]));
    this.updatePresence();
  }

  /** A message arrived (raw: untrusted until decoded). */
  receive(data: unknown): void {
    const decoded = decodeEnvelope(data, this.state.room);
    if (!decoded.ok) {
      if (decoded.reason === "version" && decoded.version !== undefined) this.patch({ incompatible: decoded.version });
      return;
    }
    const envelope = decoded.envelope;
    if (envelope.from === this.state.selfId) return;
    // Acknowledged first (a repeat is acknowledged again: the first receipt may be what was lost).
    if (envelope.rel && this.lossy && this.state.role !== "spectator" && this.isPlayer(envelope.from)) this.post({ kind: "ack", of: envelope.n });
    if (this.isRepeat(envelope.from, envelope.n)) return;
    this.heard(envelope.from);
    this.handle(envelope);
  }

  /** Called every few hundred milliseconds: resends, gaps, presence windows, pings, a silent opponent's clock. */
  tick(): void {
    const now = this.options.now(), s = this.state;
    if (s.phase === "closed") return;
    if (this.lossy) {
      for (const [n, item] of this.outstanding) {
        if (now - item.sentAt < this.timing.resendMs) continue;
        if (item.tries >= this.timing.resendLimit) { this.outstanding.delete(n); continue; }
        if (!s.opponentPresent && s.role !== "spectator") continue;
        item.tries++; item.sentAt = now;
        this.options.send(item.envelope);
      }
    }
    if (s.role !== "host" && !this.seated() && !s.full && now - this.lastHello >= this.timing.helloMs) this.hello();
    if (this.gapSince !== null && now - this.gapSince >= this.timing.gapMs && s.game) {
      this.gapSince = now;
      this.post({ kind: "sync-request", game: s.game.game, from: s.moves.length }, true);
    }
    if (s.opponentPresent && now - this.lastPing >= this.timing.pingMs) { this.lastPing = now; this.post({ kind: "ping", t: now }); }
    // Only a client that is itself connected can judge that the other has gone.
    if (s.phase === "playing" && !s.result && s.side && s.connected) {
      // A dropped opponent who does not come back in time forfeits the game.
      if (s.opponentAwaySince !== null && now - s.opponentAwaySince >= this.timing.reconnectWindowMs) {
        this.conclude({ winner: s.side, reason: "abandoned" }, true);
        return;
      }
      // A dropped opponent whose clock has run out loses on time. An opponent who is here is never flagged by this
      // side's estimate: their own game times them (a long duel on their screen stops their clock) and says when it
      // runs out. (Found in the two-tab run: a queen's capture shown for minutes on a slow machine.)
      const opponent = otherSide(s.side);
      if (!s.opponentPresent && s.terms?.clockMinutes && s.clocks && this.movedAt !== null && sideAfter(s.moves.length) === opponent && s.confirmed === s.moves.length) {
        const left = estimatedRemaining(s.clocks[opponent], now - this.movedAt, s.roundTrip);
        if (left < -this.timing.flagGraceMs) this.conclude({ winner: s.side, reason: "timeout" }, true, { kind: "flag", game: s.game!.game, side: opponent });
      }
    }
  }

  // ------------------------------------------------------------------ the local player's side

  /** Announces this client (connect, reconnect). The host also states the room. */
  hello(): void {
    const s = this.state;
    this.lastHello = this.options.now();
    this.post({ kind: "hello", role: s.role, name: this.options.self.name, ...(s.game ? { resume: { game: s.game.game, plies: s.moves.length } } : {}) });
    if (s.role === "host") this.postRoom();
  }

  /** The host begins the game (the guest must be seated). */
  start(): boolean {
    const s = this.state;
    if (s.role !== "host" || !s.terms || !s.guest || !s.opponentPresent || (s.phase !== "lobby" && s.phase !== "over")) return false;
    const start: GameStart = { game: (s.game?.game ?? 0) + 1, seed: this.seed(), terms: s.terms };
    this.post({ kind: "start", start }, true);
    this.begin(start);
    return true;
  }

  /** This client's battlefield is up for the current game. */
  markReady(): void {
    const s = this.state;
    if (!s.game || !s.side || s.ready[s.side]) return;
    this.patch({ ready: { ...s.ready, [s.side]: true } });
    this.post({ kind: "ready", game: s.game.game }, true);
    this.checkBothReady();
  }

  /**
   * The local player made `uci` on the board (with the clocks as their game measured them). False when the session
   * does not take it (not their turn, not legal by the record): the board is then told to stand at the record.
   */
  localMove(uci: string, clocks: Clocks | null): boolean {
    const s = this.state;
    if (!this.myTurn || !s.game || s.confirmed !== s.moves.length) { this.repairBoard(); return false; }
    const ply = s.moves.length;
    if (!playUci(this.chess, uci)) { this.repairBoard(); return false; }
    const hash = positionHash(this.chess.fen());
    this.hashes.push(hash);
    this.movedAt = this.options.now();
    // A move withdraws a draw offer, the player's own or the other's (a move answers it).
    this.patch({ moves: [...s.moves, uci], drawOffer: null });
    this.pendingMoveN = this.post({ kind: "move", game: s.game.game, ply, uci, hash, clocks }, true).n;
    this.settleNaturalEnd();
    return true;
  }

  resign(): void {
    const s = this.state;
    if (s.phase !== "playing" || s.result || !s.side || !s.game) return;
    this.conclude({ winner: otherSide(s.side), reason: "resignation" }, true, { kind: "resign", game: s.game.game, side: s.side });
  }

  /** The local player's clock ran out (their own game says so). */
  localTimeout(): void {
    const s = this.state;
    if (s.phase !== "playing" || s.result || !s.side || !s.game) return;
    this.conclude({ winner: otherSide(s.side), reason: "timeout" }, true, { kind: "flag", game: s.game.game, side: s.side });
  }

  offerDraw(): boolean {
    const s = this.state;
    if (s.phase !== "playing" || s.result || !s.side || !s.game || s.drawOffer) return false;
    this.patch({ drawOffer: { by: s.side, ply: s.moves.length } });
    this.post({ kind: "draw", game: s.game.game, ply: s.moves.length, action: "offer" }, true);
    return true;
  }

  answerDraw(accept: boolean): boolean {
    const s = this.state, offer = s.drawOffer;
    if (s.phase !== "playing" || s.result || !s.side || !s.game || !offer || offer.by === s.side) return false;
    this.patch({ drawOffer: null });
    if (accept) this.conclude({ winner: null, reason: "draw" }, true, { kind: "draw", game: s.game.game, ply: offer.ply, action: "accept" });
    else this.post({ kind: "draw", game: s.game.game, ply: offer.ply, action: "decline" }, true);
    return true;
  }

  offerRematch(): boolean {
    const s = this.state;
    if (s.phase !== "over" || !s.side || !s.game) return false;
    if (s.rematchOffer && s.rematchOffer.by !== s.side) return this.answerRematch(true);
    this.patch({ rematchOffer: { by: s.side } });
    this.post({ kind: "rematch", game: s.game.game, action: "offer" }, true);
    return true;
  }

  answerRematch(accept: boolean): boolean {
    const s = this.state, offer = s.rematchOffer;
    if (s.phase !== "over" || !s.side || !s.game || !offer || offer.by === s.side) return false;
    this.patch({ rematchOffer: accept ? offer : null });
    this.post({ kind: "rematch", game: s.game.game, action: accept ? "accept" : "decline" }, true);
    // Agreed: the host starts the next game.
    if (accept && s.role === "host") { this.patch({ rematchOffer: null }); this.start(); }
    return true;
  }

  emote(gesture: "bow" | "salute" | "fist"): void { if (this.state.phase !== "closed") this.post({ kind: "emote", gesture }); }

  /** The host shares the board's width on the real table, so the guest's board is the same size (co-located MR). */
  shareTable(width: number): boolean {
    const s = this.state;
    if (s.role !== "host" || !(width >= 0.4 && width <= 1.4)) return false;
    this.patch({ tableWidth: width });
    this.post({ kind: "table", width }, true);
    return true;
  }

  /** Leaving the room on purpose: the opponent is told at once (no reconnect window), then nothing more is sent. */
  leave(): void {
    if (this.state.phase === "closed") return;
    this.post({ kind: "bye" });
    this.outstanding.clear();
    this.patch({ phase: "closed" });
  }

  // ------------------------------------------------------------------ handling

  private handle(envelope: Envelope): void {
    const body = envelope.body, from = envelope.from, s = this.state;
    if (s.phase === "closed") return;
    switch (body.kind) {
      case "ack": {
        if (!this.isPlayer(from)) return;
        this.outstanding.delete(body.of);
        if (body.of === this.pendingMoveN && this.authority === "peers") { this.pendingMoveN = null; this.confirmPending(); }
        return;
      }
      case "ping": this.post({ kind: "pong", t: body.t }); return;
      case "pong": { const sample = this.options.now() - body.t; if (sample >= 0) this.patch({ roundTrip: nextRoundTrip(s.roundTrip, sample) }); return; }
      case "beat": return;
      case "hello": this.onHello(from, body); return;
      case "bye": if (from === this.opponentId) this.onOpponentLeft(); return;
      case "room": this.onRoom(from, body); return;
      case "emote": if (from === this.opponentId || from === s.host?.id || from === s.guest?.id) this.emit({ type: "emote", gesture: body.gesture, side: this.sideOf(from) }); return;
      case "table": if (from === s.host?.id && s.role !== "host") { this.patch({ tableWidth: body.width }); this.emit({ type: "table", width: body.width }); } return;
      default: break;
    }
    if (body.kind === "start") { if (from === s.host?.id || this.fromServer(from)) this.begin(body.start); return; }
    const game = s.game;
    if (!game) return;
    if ("game" in body && body.game !== game.game) {
      // A message for a later game than this one: this client missed its start.
      if (body.game > game.game) this.post({ kind: "sync-request", game: body.game, from: 0 }, true);
      return;
    }
    switch (body.kind) {
      case "ready": { const side = this.sideOf(from); if (side && !s.ready[side]) { this.patch({ ready: { ...s.ready, [side]: true } }); this.checkBothReady(); } return; }
      case "move": if (this.authority === "peers" && this.sideOf(from) === sideAfter(body.ply)) this.onMove(from, body.ply, body.uci, body.hash, body.clocks); return;
      case "confirmed": if (this.authority === "server") this.onConfirmed(body); return;
      case "rejected": if (this.authority === "server") this.onRejected(body.moves); return;
      case "sync-request": this.onSyncRequest(); return;
      case "sync": this.onSync(from, body); return;
      case "resign": if (this.sideOf(from) === body.side && !s.result) this.conclude({ winner: otherSide(body.side), reason: "resignation" }, false); return;
      case "flag": if (!s.result && (this.sideOf(from) === body.side || this.authority === "server")) this.conclude({ winner: otherSide(body.side), reason: "timeout" }, false); return;
      case "over": if (!s.result && this.acceptsResult(from, body.result)) this.conclude(body.result, false); return;
      case "draw": this.onDraw(from, body); return;
      case "rematch": this.onRematch(from, body.action); return;
      default: return;
    }
  }

  private onHello(from: string, body: Extract<Body, { kind: "hello" }>): void {
    const s = this.state;
    this.peers.set(from, { id: from, name: body.name, role: body.role });
    if (s.role === "host") {
      if (body.role === "guest" && (!s.guest || s.guest.id === from) && s.phase !== "closed") {
        if (!s.guest) this.patch({ guest: { id: from, name: body.name } });
      }
      this.postRoom();
    }
    this.updatePresence();
    // A returning player is given the record (each side sends its own: the merge keeps the longer, the host's on a conflict).
    if (s.game && (from === this.opponentId || body.role === "spectator") && body.resume) this.sendSync();
  }

  private onRoom(from: string, body: Extract<Body, { kind: "room" }>): void {
    const s = this.state;
    if (s.role === "host" || (body.host !== from && !this.fromServer(from)) || (s.host && s.host.id !== body.host)) return;
    const seated = body.guest === s.selfId;
    const side = s.role === "guest" && seated ? otherSide(body.terms.hostSide) : null;
    this.patch({
      host: { id: body.host, name: body.hostName }, guest: body.guest ? { id: body.guest, name: body.guestName ?? "" } : null,
      terms: body.terms, side, full: s.role === "guest" && !!body.guest && !seated,
      phase: s.phase === "connecting" && (seated || s.role === "spectator") ? "lobby" : s.phase,
    });
    this.updatePresence();
    // Joined (or came back) after the game began.
    if (body.started && (!s.game || s.game.game < body.started.game) && (seated || s.role === "spectator")) { this.begin(body.started); this.requestRecord(); }
  }

  private onMove(from: string, ply: number, uci: string, hash: string, clocks: Clocks | null): void {
    const s = this.state;
    if (s.result && ply >= s.moves.length) return;
    // This side's own pending move was received: the opponent's reply proves it (its acknowledgement may be lost).
    if (ply === s.moves.length && s.confirmed < s.moves.length) this.confirmPending();
    if (ply < s.moves.length) {
      // Already have it: a repeat, or a conflict (the records differ).
      if (s.moves[ply] !== uci) this.conflict();
      return;
    }
    if (ply > s.moves.length) {
      this.ahead.set(ply, { uci, hash, clocks });
      this.gapSince ??= this.options.now();
      return;
    }
    if (!this.applyRemote(ply, uci, hash, clocks)) { this.conflict(); return; }
    // What waited behind the gap follows in order.
    for (let next = this.state.moves.length; this.ahead.has(next); next = this.state.moves.length) {
      const item = this.ahead.get(next)!;
      this.ahead.delete(next);
      if (!this.applyRemote(next, item.uci, item.hash, item.clocks)) { this.conflict(); return; }
    }
    if (this.ahead.size === 0) this.gapSince = null;
    void from;
  }

  /** Applies the opponent's move `ply`; false when it is not legal or its hash differs (nothing is changed then). */
  private applyRemote(ply: number, uci: string, hash: string, clocks: Clocks | null): boolean {
    const s = this.state, game = s.game!;
    if (ply !== s.moves.length || s.confirmed !== s.moves.length) return false;
    const move = playUci(this.chess, uci);
    if (!move) return false;
    const mine = positionHash(this.chess.fen());
    if (mine !== hash) { this.chess.undo(); return false; }
    this.hashes.push(mine);
    this.patch({ moves: [...s.moves, uci], confirmed: s.moves.length + 1, drawOffer: null, ...(clocks ? { clocks } : {}) });
    this.emit({ type: "remote-move", game: game.game, ply, uci });
    if (clocks) this.emit({ type: "clocks", clocks });
    this.settleNaturalEnd();
    return true;
  }

  private confirmPending(): void {
    const s = this.state;
    this.pendingMoveN = null;
    if (s.confirmed < s.moves.length) this.patch({ confirmed: s.moves.length });
  }

  private onConfirmed(body: Extract<Body, { kind: "confirmed" }>): void {
    const s = this.state;
    if (body.by === s.side) {
      // The server took (or replaced) this side's own move.
      if (body.ply === s.moves.length - 1 && s.moves[body.ply] === body.uci && s.confirmed === body.ply) { this.patch({ confirmed: s.moves.length }); return; }
      if (body.ply < s.confirmed && s.moves[body.ply] === body.uci) return;
    }
    if (body.ply < s.confirmed) { if (s.moves[body.ply] !== body.uci) this.requestRecord(); return; }
    if (body.ply === s.moves.length && s.confirmed === s.moves.length) {
      if (!this.applyRemote(body.ply, body.uci, body.hash, body.clocks)) this.requestRecord();
      return;
    }
    // Anything else means this record and the server's have parted: ask for the server's.
    this.requestRecord();
  }

  private onRejected(moves: readonly string[]): void {
    this.adopt(moves, true);
  }

  private onSyncRequest(): void {
    const s = this.state;
    // In a peer room both players answer; a spectator never does. With a server, the server answers.
    if (s.role !== "spectator" && this.authority === "peers") this.sendSync();
  }

  private sendSync(): void {
    const s = this.state;
    if (!s.game) return;
    const hash = positionHash(this.chess.fen());
    const ready = (["w", "b"] as const).filter(side => s.ready[side]);
    // Only the confirmed record is offered (a pending move is still this side's to resend).
    const confirmed = s.moves.slice(0, s.confirmed);
    const confirmedHash = confirmed.length === s.moves.length ? hash : replayUci(confirmed).hashes.at(-1) ?? positionHash(START_FEN);
    this.post({ kind: "sync", game: s.game.game, moves: [...confirmed], hash: confirmedHash, result: s.result, clocks: s.clocks, ready }, true);
  }

  private onSync(from: string, body: Extract<Body, { kind: "sync" }>): void {
    const s = this.state;
    const authoritative = this.authority === "server" ? this.fromServer(from) : from === s.host?.id;
    if (!authoritative && (this.authority === "server" || from !== this.opponentId)) return;
    const theirs = body.moves, full = s.moves;
    const replayed = replayUci(theirs);
    if (replayed.illegalAt !== -1 || (replayed.hashes.at(-1) ?? positionHash(START_FEN)) !== body.hash) return;
    const prefix = (a: readonly string[], b: readonly string[]) => a.length <= b.length && a.every((move, i) => b[i] === move);
    const ready = { w: s.ready.w || body.ready.includes("w"), b: s.ready.b || body.ready.includes("b") };
    if (ready.w !== s.ready.w || ready.b !== s.ready.b) { this.patch({ ready }); this.checkBothReady(); }
    if (prefix(full, theirs)) {
      // Their record holds everything this one does (this side's pending move included, which confirms it).
      if (full.length > s.confirmed) this.confirmPending();
      if (theirs.length > full.length) this.extend(theirs, body.clocks);
    } else if (prefix(theirs, full)) {
      // They are behind: this side's record is offered (a pending move of its own is resent by itself).
      if (s.role !== "spectator" && theirs.length < s.confirmed) this.sendSync();
    } else if (authoritative) {
      this.adopt(theirs, true);
    } else if (s.role === "host") {
      // A guest's record that conflicts with the host's: the host's wins and is sent.
      this.sendSync();
    }
    if (body.result && !this.state.result && this.acceptsResult(from, body.result)) this.conclude(body.result, false);
  }

  /**
   * Whether a result another client states is taken. A server's always. From the opponent: their own resignation or
   * flag (they lost), a draw this side offered, or a forfeit, in their favour, only where this side's own connection
   * dropped during the game (so it may truly have been gone). Ends the rules decide are never taken from anyone: this
   * side's own record decides them. A doctored client cannot end the game in its favour by saying so.
   */
  private acceptsResult(from: string, result: OnlineResult): boolean {
    const s = this.state;
    if (this.fromServer(from)) return true;
    const sender = this.sideOf(from);
    if (!sender || !s.side) return s.role === "spectator" && from === s.host?.id;
    switch (result.reason) {
      case "resignation": case "timeout": return result.winner !== sender;
      case "draw": return result.winner === null && s.drawOffer?.by === s.side;
      case "abandoned": return result.winner === sender ? this.droppedThisGame : true;
      default: return false;
    }
  }

  /** The record grew by moves this client missed: they are played (a few, as moves; more, as a jump). */
  private extend(moves: readonly string[], clocks: Clocks | null): void {
    const s = this.state;
    const missing = moves.length - s.confirmed;
    if (missing <= 2) {
      for (let ply = s.confirmed; ply < moves.length; ply++) {
        const next = replayUci(moves.slice(0, ply + 1));
        if (!this.applyRemote(ply, moves[ply]!, next.hashes.at(-1)!, ply === moves.length - 1 ? clocks : null)) { this.adopt(moves, true); return; }
      }
      this.ahead.clear(); this.gapSince = null;
      return;
    }
    this.adopt(moves, false);
    if (clocks) { this.patch({ clocks }); this.emit({ type: "clocks", clocks }); }
  }

  /** The board must stand at `moves`: the record is replaced and the board told. */
  private adopt(moves: readonly string[], repair: boolean): void {
    const s = this.state, game = s.game;
    if (!game) return;
    const replayed = replayUci(moves);
    if (replayed.illegalAt !== -1) return;
    this.chess = replayed.chess; this.hashes = replayed.hashes;
    this.ahead.clear(); this.gapSince = null; this.pendingMoveN = null;
    this.patch({ moves: [...moves], confirmed: moves.length, drawOffer: null, repairs: s.repairs + (repair ? 1 : 0) });
    this.emit({ type: "restore", game: game.game, moves: [...moves] });
    this.settleNaturalEnd();
  }

  /** The two records differ: the host sends its record; anyone else asks for it. */
  private conflict(): void {
    const s = this.state;
    if (!s.game) return;
    if (this.authority === "peers" && s.role === "host") this.sendSync();
    else this.requestRecord();
  }

  private requestRecord(): void {
    const s = this.state;
    if (s.game) this.post({ kind: "sync-request", game: s.game.game, from: s.confirmed }, true);
  }

  /** The board and the record disagree about the local player's move: the board is put back to the record. */
  private repairBoard(): void {
    const s = this.state;
    if (s.game) this.emit({ type: "restore", game: s.game.game, moves: [...s.moves] });
  }

  private onDraw(from: string, body: Extract<Body, { kind: "draw" }>): void {
    const s = this.state, side = this.sideOf(from);
    if (!side || s.result || !s.side) return;
    if (body.action === "offer") { if (body.ply === s.moves.length) this.patch({ drawOffer: { by: side, ply: body.ply } }); return; }
    if (!s.drawOffer || s.drawOffer.by !== s.side || s.drawOffer.ply !== body.ply) return;
    if (body.action === "accept") this.conclude({ winner: null, reason: "draw" }, false);
    else this.patch({ drawOffer: null });
  }

  private onRematch(from: string, action: "offer" | "accept" | "decline"): void {
    const s = this.state, side = this.sideOf(from);
    if (!side || side === s.side || s.phase !== "over" || !s.side) return;
    if (action === "offer") {
      // Both asked: agreed.
      if (s.rematchOffer?.by === s.side) { if (s.role === "host") { this.patch({ rematchOffer: null }); this.start(); } else this.post({ kind: "rematch", game: s.game!.game, action: "accept" }, true); return; }
      this.patch({ rematchOffer: { by: side } });
      return;
    }
    if (!s.rematchOffer || s.rematchOffer.by !== s.side) return;
    if (action === "decline") { this.patch({ rematchOffer: null }); return; }
    if (s.role === "host") { this.patch({ rematchOffer: null }); this.start(); }
  }

  private onOpponentLeft(): void {
    const s = this.state;
    this.peers.delete(this.opponentId ?? "");
    // Leaving a game in progress forfeits it at once.
    if (s.phase === "playing" && !s.result && s.side) this.conclude({ winner: s.side, reason: "abandoned" }, false);
    if (s.role === "host" && s.phase !== "playing") { this.patch({ guest: null }); this.postRoom(); }
    this.updatePresence(true);
  }

  // ------------------------------------------------------------------ helpers

  private begin(start: GameStart): void {
    const s = this.state;
    if (s.game && s.game.game >= start.game) return;
    const side = s.role === "host" ? start.terms.hostSide : s.role === "guest" ? otherSide(start.terms.hostSide) : null;
    this.chess = new Chess(); this.hashes = []; this.ahead.clear(); this.gapSince = null; this.movedAt = null; this.pendingMoveN = null;
    this.droppedThisGame = !s.connected;
    this.patch({
      phase: "playing", game: start, terms: start.terms, side, moves: [], confirmed: 0, ready: { w: false, b: false },
      result: null, drawOffer: null, rematchOffer: null, clocks: null, repairs: 0,
    });
    this.emit({ type: "start", start, side });
  }

  private checkBothReady(): void {
    const s = this.state;
    if (s.game && s.ready.w && s.ready.b && this.bothReadyGame !== s.game.game) {
      this.bothReadyGame = s.game.game;
      this.emit({ type: "both-ready", game: s.game.game });
    }
  }

  /** The rules ended the game (mate, stalemate, repetition, material, fifty moves): both sides see it, nobody says so. */
  private settleNaturalEnd(): void {
    const s = this.state, chess = this.chess;
    if (s.result || !chess.isGameOver() || !s.game) return;
    const loser = chess.turn() as Side;
    const result: OnlineResult = chess.isCheckmate() ? { winner: otherSide(loser), reason: "checkmate" }
      : chess.isStalemate() ? { winner: null, reason: "stalemate" } : chess.isThreefoldRepetition() ? { winner: null, reason: "threefold" }
      : chess.isInsufficientMaterial() ? { winner: null, reason: "insufficient" } : chess.isDrawByFiftyMoves() ? { winner: null, reason: "fiftymove" } : { winner: null, reason: "draw" };
    this.patch({ result, phase: "over", drawOffer: null });
    this.emit({ type: "changed" });
  }

  private conclude(result: OnlineResult, announce: boolean, body?: Body): void {
    const s = this.state;
    if (s.result || !s.game) return;
    this.patch({ result, phase: "over", drawOffer: null, rematchOffer: null });
    if (announce) this.post(body ?? { kind: "over", game: s.game.game, result }, true);
    this.emit({ type: "result", game: s.game.game, result });
  }

  private postRoom(): void {
    const s = this.state;
    if (s.role !== "host" || !s.terms) return;
    this.post({ kind: "room", terms: s.terms, host: s.selfId, hostName: this.options.self.name, guest: s.guest?.id ?? null, guestName: s.guest?.name ?? null, started: s.game });
  }

  private post(body: Body, reliable = false): Envelope {
    // A spectator's messages are never resent (nobody acknowledges them): its gap and hello timers ask again.
    const rel = reliable && this.state.role !== "spectator" && RELIABLE.has(body.kind);
    const envelope: Envelope = { v: PROTOCOL_VERSION, room: this.state.room, from: this.state.selfId, n: ++this.counter, ...(rel ? { rel: 1 as const } : {}), body };
    if (this.state.phase === "closed") return envelope;
    if (envelope.rel && this.lossy) this.outstanding.set(envelope.n, { envelope, sentAt: this.options.now(), tries: 0 });
    this.options.send(envelope);
    return envelope;
  }

  private seated(): boolean {
    const s = this.state;
    return s.role === "spectator" ? s.host !== null : s.guest?.id === s.selfId;
  }

  private isPlayer(id: string): boolean { return id === this.state.host?.id || id === this.state.guest?.id; }

  private sideOf(id: string): Side | null {
    const s = this.state, terms = s.game?.terms ?? s.terms;
    if (!terms) return null;
    if (id === s.host?.id) return terms.hostSide;
    if (id === s.guest?.id) return otherSide(terms.hostSide);
    return null;
  }

  private fromServer(id: string): boolean { return this.authority === "server" && id === this.serverId; }

  private isRepeat(from: string, n: number): boolean {
    let record = this.seen.get(from);
    if (!record) { record = { low: 0, above: new Set() }; this.seen.set(from, record); }
    if (n <= record.low || record.above.has(n)) return true;
    record.above.add(n);
    while (record.above.has(record.low + 1)) { record.low++; record.above.delete(record.low); }
    // A peer that skipped numbers (messages to others, lost for good) does not grow the set without end.
    if (record.above.size > 512) { const lowest = Math.min(...record.above); record.low = lowest - 1; }
    return false;
  }

  /** Any message from the opponent shows they are here. */
  private heard(from: string): void {
    if (from === this.opponentId && !this.peers.has(from)) {
      const role: Role = this.state.role === "host" ? "guest" : "host";
      this.peers.set(from, { id: from, name: this.opponentName ?? "", role });
      this.updatePresence();
    }
  }

  private updatePresence(left = false): void {
    const s = this.state, id = this.opponentId;
    const present = !left && id !== null && this.peers.has(id);
    if (present === s.opponentPresent) return;
    const now = this.options.now();
    this.patch({ opponentPresent: present, opponentAwaySince: present || !id ? null : s.opponentAwaySince ?? now });
    // Back after a drop: each side offers its record, so whatever was missed is filled in.
    if (present && s.game) this.sendSync();
  }

  private seed(): number { return Math.floor((this.options.random ?? Math.random)() * 0xffffffff) >>> 0; }

  private patch(change: Partial<SessionState>): void {
    this.state = { ...this.state, ...change };
    this.emit({ type: "changed" });
  }

  private emit(event: SessionEvent): void {
    for (const listener of [...this.listeners]) listener(event);
  }
}
