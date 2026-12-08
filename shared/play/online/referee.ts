/**
 * The rules a server that owns the room would apply (a Colyseus room, docs/online-play.md): it seats the host and one
 * guest, keeps the one true record, checks every move with chess.js (the right player, the right sequence number, a
 * legal move, the same position hash) and announces it to everyone as `confirmed`, or refuses it to its sender with the
 * record as it stands (`rejected`). Everything else (ready, offers, resignations, gestures) is relayed as sent.
 *
 * No server runs this today. It is here so the session's server-authority path is exercised end to end in the tests
 * (session.test.ts), and so the server, when there is one, starts from rules already proven against the clients.
 * A real server would also own the clocks; this reference passes the mover's figures through.
 */
import { Chess } from "chess.js";
import { playUci, positionHash, START_FEN } from "./position";
import { PROTOCOL_VERSION, decodeEnvelope, type Body, type Envelope, type GameStart, type MatchTerms, type OnlineResult, type Side } from "./protocol";

export interface RefereeOptions {
  room: string;
  serverId?: string;
  /** Sends to one peer (`to`) or to everyone in the room (`to` null), except `except`. */
  send(envelope: Envelope, to: string | null, except?: string): void;
}

export class Referee {
  private readonly options: RefereeOptions;
  private readonly id: string;
  private counter = 0;
  private host: { id: string; name: string } | null = null;
  private guest: { id: string; name: string } | null = null;
  private terms: MatchTerms | null = null;
  private game: GameStart | null = null;
  private chess = new Chess();
  private moves: string[] = [];
  private result: OnlineResult | null = null;
  private ready: Record<Side, boolean> = { w: false, b: false };
  /** Every move refused, for the tests (and a server's logs). */
  readonly refusals: { from: string; ply: number; reason: string }[] = [];

  constructor(options: RefereeOptions) { this.options = options; this.id = options.serverId ?? "server"; }

  get record(): readonly string[] { return this.moves; }

  receive(data: unknown): void {
    const decoded = decodeEnvelope(data, this.options.room);
    if (!decoded.ok) return;
    const envelope = decoded.envelope, body = envelope.body, from = envelope.from;
    switch (body.kind) {
      case "hello":
        if (body.role === "host" && (!this.host || this.host.id === from)) this.host = { id: from, name: body.name };
        else if (body.role === "guest" && (!this.guest || this.guest.id === from)) this.guest = { id: from, name: body.name };
        this.relay(envelope);
        if (this.terms && this.host) this.post({ kind: "room", terms: this.terms, host: this.host.id, hostName: this.host.name, guest: this.guest?.id ?? null, guestName: this.guest?.name ?? null, started: this.game }, null);
        if (this.game && body.resume) this.post(this.sync(), from);
        return;
      case "room":
        // The host states its terms; the server keeps them and tells the room who is seated.
        if (from !== this.host?.id || body.host !== from) return;
        this.terms = body.terms;
        this.post({ kind: "room", terms: body.terms, host: from, hostName: this.host.name, guest: this.guest?.id ?? null, guestName: this.guest?.name ?? null, started: this.game }, null);
        return;
      case "start":
        if (from !== this.host?.id || !this.guest || (this.game && body.start.game <= this.game.game)) return;
        this.game = body.start; this.terms = body.start.terms;
        this.chess = new Chess(); this.moves = []; this.result = null; this.ready = { w: false, b: false };
        this.post({ kind: "start", start: body.start }, null);
        return;
      case "move": this.onMove(from, body); return;
      case "sync-request": if (this.game && body.game === this.game.game) this.post(this.sync(), from); return;
      case "ready": { const side = this.sideOf(from); if (side && this.game && body.game === this.game.game) this.ready[side] = true; this.relay(envelope); return; }
      case "resign": if (this.sideOf(from) === body.side && !this.result) this.result = { winner: body.side === "w" ? "b" : "w", reason: "resignation" }; this.relay(envelope); return;
      case "draw": if (body.action === "accept" && !this.result && this.sideOf(from)) this.result = { winner: null, reason: "draw" }; this.relay(envelope); return;
      case "ping": this.post({ kind: "pong", t: body.t }, from); return;
      // The server answers pings itself; a peer's pong, a gesture, an offer or a goodbye goes to the others.
      default: this.relay(envelope); return;
    }
  }

  private onMove(from: string, body: Extract<Body, { kind: "move" }>): void {
    const game = this.game;
    const refuse = (reason: string) => {
      this.refusals.push({ from, ply: body.ply, reason });
      if (game) this.post({ kind: "rejected", game: game.game, ply: body.ply, reason, moves: [...this.moves] }, from);
    };
    if (!game || body.game !== game.game) return refuse("no such game");
    if (this.result) return refuse("the game is over");
    const side = this.sideOf(from);
    const turn = this.chess.turn() as Side;
    if (side !== turn) return refuse("not your move");
    if (body.ply !== this.moves.length) return refuse(`expected move ${this.moves.length}`);
    if (!playUci(this.chess, body.uci)) return refuse("illegal move");
    const hash = positionHash(this.chess.fen());
    if (hash !== body.hash) { this.chess.undo(); return refuse("position differs"); }
    this.moves.push(body.uci);
    if (this.chess.isGameOver()) this.result = this.chess.isCheckmate() ? { winner: turn, reason: "checkmate" } : { winner: null, reason: "draw" };
    this.post({ kind: "confirmed", game: game.game, ply: body.ply, uci: body.uci, hash, by: turn, clocks: body.clocks }, null);
  }

  private sync(): Body {
    const hash = this.moves.length ? positionHash(this.chess.fen()) : positionHash(START_FEN);
    const ready = (["w", "b"] as const).filter(side => this.ready[side]);
    return { kind: "sync", game: this.game!.game, moves: [...this.moves], hash, result: this.result, clocks: null, ready };
  }

  private sideOf(id: string): Side | null {
    const terms = this.game?.terms ?? this.terms;
    if (!terms) return null;
    if (id === this.host?.id) return terms.hostSide;
    if (id === this.guest?.id) return terms.hostSide === "w" ? "b" : "w";
    return null;
  }

  private relay(envelope: Envelope): void { this.options.send(envelope, null, envelope.from); }

  private post(body: Body, to: string | null): void {
    this.options.send({ v: PROTOCOL_VERSION, room: this.options.room, from: this.id, n: ++this.counter, body }, to);
  }
}
