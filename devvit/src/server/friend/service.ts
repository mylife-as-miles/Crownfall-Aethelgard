import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { Chess } from 'chess.js';
import type { Faction, GameResult } from '../../../../web/src/core/types';
import {
  isFriendId, isRoyalSeat, parseFriendInvite, royalSide, ROYAL_TEAMS,
  type FriendDuel, type FriendDuelSummary, type RoyalClock, type RoyalCouncil, type RoyalLobby, type RoyalProposal, type RoyalSeat,
} from '../../../../shared/play/friend/duel';
import { royalOwnership } from '../../../../shared/play/friend/royal-ownership';
import { parseUci, playUci, replayUci, sideAfter } from '../../../../shared/play/online/position';

export interface FriendPlayer { id: string; name: string }
interface SavedMatch {
  id: string;
  postId: string;
  token: string;
  seed: number;
  revision: number;
  updatedAt: number;
  moves: string[];
  result: GameResult | null;
}

interface SavedDuel extends SavedMatch {
  version: 1;
  players: { w: FriendPlayer; b: FriendPlayer | null };
}

interface RoyalMember extends FriendPlayer {
  seat: RoyalSeat | null;
  ready: boolean;
  leadVote: RoyalSeat | null;
}

type SavedRoyalClock = Omit<RoyalClock, 'serverNow'>;

interface SavedRoyal extends SavedMatch {
  version: 2;
  hostId: string;
  members: RoyalMember[];
  started: boolean;
  council: RoyalCouncil;
  /** Remaining time at turnSince, with the active army charged on read or move. */
  clock: SavedRoyalClock | null;
}

export type SavedFriendDuel = SavedDuel | SavedRoyal;

export function friendMemberIds(duel: SavedFriendDuel): string[] {
  return duel.version === 2
    ? duel.members.map(member => member.id)
    : [duel.players.w.id, ...(duel.players.b ? [duel.players.b.id] : [])];
}

export interface FriendStore {
  read(id: string): Promise<SavedFriendDuel | null>;
  change(id: string, update: (before: SavedFriendDuel | null) => SavedFriendDuel): Promise<{ duel: SavedFriendDuel; changed: boolean }>;
  list(userId: string, offset: number, count: number): Promise<SavedFriendDuel[]>;
}

export class FriendError extends Error {
  constructor(readonly status: 400 | 403 | 404 | 409 | 503, message: string) { super(message); }
}

const OPEN_COUNCIL: RoyalCouncil = { proposals: [], decision: null };
const ROYAL_CLOCK_MS = 30 * 60_000;
const duelSide = (duel: SavedDuel, userId: string): Faction | null =>
  duel.players.w.id === userId ? 'w' : duel.players.b?.id === userId ? 'b' : null;
const royalMember = (duel: SavedRoyal, userId: string) => duel.members.find(member => member.id === userId);
const royalPlayer = (duel: SavedRoyal, seat: RoyalSeat) => duel.members.find(member => member.seat === seat);
const inviteCode = (duel: SavedFriendDuel) => `crownfall-v1.${duel.id}.${duel.token}`;
const opposing = (side: Faction): Faction => side === 'w' ? 'b' : 'w';

function requireDuel(duel: SavedFriendDuel | null, userId: string): SavedFriendDuel {
  if (!duel || !(duel.version === 2 ? royalMember(duel, userId) : duelSide(duel, userId))) {
    throw new FriendError(404, 'Match not found.');
  }
  return duel;
}

function requireRoyal(duel: SavedFriendDuel | null, userId: string): SavedRoyal {
  const match = requireDuel(duel, userId);
  if (match.version !== 2) throw new FriendError(409, 'This match is a 1v1 Duel.');
  return match;
}

function teamLead(duel: SavedRoyal, side: Faction): RoyalSeat | null {
  const [first, second] = ROYAL_TEAMS[side].map(seat => royalPlayer(duel, seat));
  return first?.leadVote && first.leadVote === second?.leadVote ? first.leadVote : null;
}

function requireCouncilTurn(duel: SavedRoyal, userId: string, ply: number): RoyalSeat {
  if (!duel.started || duel.result || ply !== duel.moves.length) throw new FriendError(409, 'The saved position has changed.');
  const seat = royalMember(duel, userId)!.seat;
  if (!seat || royalSide(seat) !== sideAfter(ply)) throw new FriendError(409, 'It is the other team’s turn.');
  return seat;
}

function teamFor(duel: SavedRoyal, team: Faction): string {
  return ROYAL_TEAMS[team].flatMap(seat => royalPlayer(duel, seat)?.name ?? []).join(' & ');
}

function savedPosition(moves: readonly string[]): Chess {
  const { chess, illegalAt } = replayUci(moves);
  if (illegalAt !== -1) throw new Error('Saved match contains an invalid move.');
  return chess;
}

function remainingClock(duel: SavedRoyal, now: number): SavedRoyalClock | null {
  const clock = duel.clock;
  if (!clock || clock.turnSince === null) return clock;
  const turn = sideAfter(duel.moves.length);
  const remaining = Math.max(0, clock.remainingMs[turn] - Math.max(0, now - clock.turnSince));
  return { ...clock, remainingMs: { ...clock.remainingMs, [turn]: remaining } };
}

function expireClock(duel: SavedRoyal, now: number): SavedRoyal {
  const clock = remainingClock(duel, now);
  if (!clock || clock.turnSince === null) return duel;
  const turn = sideAfter(duel.moves.length);
  if (clock.remainingMs[turn] > 0) return duel;
  const other = opposing(turn);
  // A bare king cannot deliver checkmate even with perfect cooperation from its opponent.
  const canMate = savedPosition(duel.moves).board().some(rank => rank.some(piece => piece?.color === other && piece.type !== 'k'));
  return revised(duel, { clock: { ...clock, turnSince: null }, result: { winner: canMate ? other : null, reason: 'timeout' } }, now);
}

function duelView(saved: SavedFriendDuel, userId: string, now: number): FriendDuel {
  const duel = requireDuel(saved, userId);
  const { id, postId, seed, revision, moves, result } = duel;
  const common = { id, postId, seed, revision, moves, result };
  if (duel.version === 1) {
    const side = duelSide(duel, userId);
    return {
      ...common, side, players: { w: duel.players.w.name, b: duel.players.b?.name ?? null },
      invite: side === 'w' && !duel.players.b && !result ? inviteCode(duel) : null,
    };
  }
  const seat = royalMember(duel, userId)!.seat;
  const side = seat ? royalSide(seat) : null;
  const publicSeat = (seat: RoyalSeat) => {
    const player = royalPlayer(duel, seat);
    return player ? { name: player.name, ready: player.ready, leadVote: player.leadVote } : null;
  };
  const clock = remainingClock(duel, now);
  const royal: RoyalLobby = {
    seat, started: duel.started,
    seats: { w1: publicSeat('w1'), w2: publicSeat('w2'), b1: publicSeat('b1'), b2: publicSeat('b2') },
    unseated: duel.members.filter(member => !member.seat).map(member => member.name),
    lead: { w: teamLead(duel, 'w'), b: teamLead(duel, 'b') },
    council: duel.started && !result && side === sideAfter(moves.length) ? duel.council : null,
    clock: clock && { ...clock, serverNow: now },
    ownedSquares: seat ? [...royalOwnership(savedPosition(moves).history({ verbose: true }))]
      .flatMap(([square, owner]) => owner === seat ? [square] : []) : [],
  };
  return {
    ...common, side, royal,
    players: { w: teamFor(duel, 'w'), b: teamFor(duel, 'b') || null },
    invite: userId === duel.hostId && !duel.started && duel.members.length < 4 ? inviteCode(duel) : null,
  };
}

function resultOf(chess: Chess, mover: Faction): GameResult | null {
  if (chess.isCheckmate()) return { winner: mover, reason: 'checkmate' };
  if (chess.isStalemate()) return { winner: null, reason: 'stalemate' };
  if (chess.isThreefoldRepetition()) return { winner: null, reason: 'threefold' };
  if (chess.isInsufficientMaterial()) return { winner: null, reason: 'insufficient' };
  if (chess.isDrawByFiftyMoves()) return { winner: null, reason: 'fiftymove' };
  return null;
}

function validMove(ply: unknown, uci: unknown): { ply: number; uci: string } {
  if (typeof ply !== 'number' || !Number.isSafeInteger(ply) || ply < 0 || typeof uci !== 'string' || !parseUci(uci)) {
    throw new FriendError(400, 'Invalid chess move.');
  }
  return { ply, uci };
}

function positionAfter(moves: readonly string[], uci: string): Chess {
  const chess = savedPosition(moves);
  if (!playUci(chess, uci)) throw new FriendError(400, 'Illegal chess move.');
  return chess;
}

function revised<T extends SavedFriendDuel>(duel: T, patch: Partial<T>, now: number): T {
  return { ...duel, ...patch, revision: duel.revision + 1, updatedAt: now };
}

export class FriendDuels {
  constructor(
    private readonly store: FriendStore,
    private readonly notify: (id: string, revision: number) => Promise<void>,
    private readonly now: () => number = Date.now,
  ) {}

  private async update(id: string, userId: string, change: (before: SavedFriendDuel | null, now: number) => SavedFriendDuel): Promise<FriendDuel> {
    const { duel, changed } = await this.store.change(id, before => change(before, this.now()));
    if (changed) await this.notify(duel.id, duel.revision);
    return duelView(duel, userId, this.now());
  }

  async list(userId: string, offset: number): Promise<{ matches: FriendDuelSummary[]; next: number | null }> {
    const pageSize = 20;
    const rows = await this.store.list(userId, offset, pageSize + 1);
    const now = this.now();
    const matches = rows.slice(0, pageSize).map(saved => {
      const duel = requireDuel(saved, userId);
      const { id, moves } = duel;
      const turn = sideAfter(moves.length);
      if (duel.version === 1) {
        return { id, side: duelSide(duel, userId), players: { w: duel.players.w.name, b: duel.players.b?.name ?? null }, result: duel.result, turn };
      }
      const { result } = expireClock(duel, now);
      const seat = royalMember(duel, userId)!.seat;
      const side = seat ? royalSide(seat) : null;
      const decision = duel.council.decision;
      return {
        id, side, result, turn,
        players: { w: teamFor(duel, 'w'), b: teamFor(duel, 'b') || null },
        royal: {
          started: duel.started,
          yourMove: !result && duel.started && seat !== null && decision?.owner === seat,
          waitingForCouncil: !result && duel.started && side === turn && !decision,
        },
      };
    });
    return { matches, next: rows.length > pageSize ? offset + pageSize : null };
  }

  async read(id: string, userId: string): Promise<FriendDuel> {
    const duel = requireDuel(await this.store.read(id), userId);
    const now = this.now();
    if (duel.version === 2 && expireClock(duel, now) !== duel) {
      return this.update(id, userId, (before, now) => expireClock(requireRoyal(before, userId), now));
    }
    return duelView(duel, userId, now);
  }

  create(id: unknown, postId: string, host: FriendPlayer, mode: unknown = 'duel', clockMinutes: unknown = null): Promise<FriendDuel> {
    if (!isFriendId(id)) throw new FriendError(400, 'Invalid match ID.');
    if (mode !== 'duel' && mode !== 'royal-command') throw new FriendError(400, 'Invalid multiplayer mode.');
    if (clockMinutes !== null && (mode !== 'royal-command' || clockMinutes !== 30)) {
      throw new FriendError(400, 'Choose an untimed match or a 30-minute team clock.');
    }
    return this.update(id, host.id, (before, now) => {
      if (before) {
        const sameMode = before.version === (mode === 'royal-command' ? 2 : 1);
        const sameClock = before.version === 1 || (before.clock !== null) === (clockMinutes !== null);
        const hostId = before.version === 2 ? before.hostId : before.players.w.id;
        if (!sameMode || !sameClock || hostId !== host.id || before.postId !== postId) throw new FriendError(409, 'This match ID is in use.');
        return before;
      }
      const base = { id, postId, token: randomBytes(16).toString('hex'), seed: randomBytes(4).readUInt32LE(),
        revision: 1, updatedAt: now, moves: [], result: null };
      if (mode === 'duel') return { ...base, version: 1, players: { w: host, b: null } };
      const clock = clockMinutes === null ? null : { remainingMs: { w: ROYAL_CLOCK_MS, b: ROYAL_CLOCK_MS }, turnSince: null };
      return {
        ...base, version: 2, hostId: host.id, members: [{ ...host, seat: null, ready: false, leadVote: null }],
        started: false, council: OPEN_COUNCIL, clock,
      };
    });
  }

  join(invite: unknown, player: FriendPlayer): Promise<FriendDuel> {
    const parsed = parseFriendInvite(invite);
    if (!parsed) throw new FriendError(400, 'Invalid invite link.');
    return this.update(parsed.id, player.id, (duel, now) => {
      if (!duel || !timingSafeEqual(Buffer.from(duel.token, 'hex'), Buffer.from(parsed.token, 'hex'))) {
        throw new FriendError(404, 'Invite not found.');
      }
      if (duel.version === 2) {
        if (royalMember(duel, player.id)) return expireClock(duel, now);
        if (duel.started || duel.members.length >= 4) throw new FriendError(409, 'This Royal Command lobby is full.');
        return revised(duel, { members: [...duel.members, { ...player, seat: null, ready: false, leadVote: null }] }, now);
      }
      if (duelSide(duel, player.id)) return duel;
      if (duel.players.b || duel.result) throw new FriendError(409, 'This invite has already been used.');
      return revised(duel, { players: { ...duel.players, b: player } }, now);
    });
  }

  selectSeat(id: string, userId: string, seat: unknown): Promise<FriendDuel> {
    if (seat !== null && !isRoyalSeat(seat)) throw new FriendError(400, 'Invalid Royal Command seat.');
    return this.update(id, userId, (before, now) => {
      const duel = requireRoyal(before, userId);
      const member = royalMember(duel, userId)!;
      if (member.seat === seat) return expireClock(duel, now);
      if (duel.started) throw new FriendError(409, 'The teams are locked for this match.');
      if (seat && royalPlayer(duel, seat)) throw new FriendError(409, 'That seat is filled. Choose another.');
      const oldSide = member.seat ? royalSide(member.seat) : null;
      const newSide = seat ? royalSide(seat) : null;
      const members = duel.members.map(player => {
        if (player.id === userId) return { ...player, seat, ready: false, leadVote: null };
        if (!player.seat) return player;
        const side = royalSide(player.seat);
        return side === oldSide || side === newSide ? { ...player, ready: false, leadVote: null } : player;
      });
      return revised(duel, { members }, now);
    });
  }

  selectLead(id: string, userId: string, seat: unknown): Promise<FriendDuel> {
    if (!isRoyalSeat(seat)) throw new FriendError(400, 'Choose a Royal Command teammate as council lead.');
    return this.update(id, userId, (before, now) => {
      const duel = requireRoyal(before, userId);
      const member = royalMember(duel, userId)!;
      if (member.leadVote === seat) return expireClock(duel, now);
      if (duel.started) throw new FriendError(409, 'The council lead is locked for this match.');
      const side = royalSide(seat);
      if (!member.seat || royalSide(member.seat) !== side || !royalPlayer(duel, seat)) {
        throw new FriendError(409, 'Choose an occupied seat on your own team.');
      }
      const members = duel.members.map(player =>
        player.seat && royalSide(player.seat) === side
          ? { ...player, ready: false, leadVote: player.id === userId ? seat : player.leadVote }
          : player);
      return revised(duel, { members }, now);
    });
  }

  ready(id: string, userId: string, seat: unknown, ready: unknown): Promise<FriendDuel> {
    if (!isRoyalSeat(seat) || typeof ready !== 'boolean') throw new FriendError(400, 'Choose a team seat before readying up.');
    return this.update(id, userId, (before, now) => {
      const duel = requireRoyal(before, userId);
      const member = royalMember(duel, userId)!;
      if (member.seat !== seat) throw new FriendError(409, 'Your seat changed. Check your team and try again.');
      if (member.ready === ready) return expireClock(duel, now);
      if (duel.started) throw new FriendError(409, 'The match has already started.');
      if (ready && !teamLead(duel, royalSide(seat))) throw new FriendError(409, 'Both teammates must vote for the same council lead before readying up.');
      const members = duel.members.map(player => player.id === userId ? { ...player, ready } : player);
      const started = members.length === 4 && members.every(player => player.ready);
      const clock = started && duel.clock ? { ...duel.clock, turnSince: now } : duel.clock;
      return revised(duel, { members, started, clock }, now);
    });
  }

  suggest(id: string, userId: string, rawPly: unknown, rawUci: unknown): Promise<FriendDuel> {
    const { ply, uci } = validMove(rawPly, rawUci);
    return this.update(id, userId, (before, now) => {
      const duel = requireRoyal(before, userId);
      const expired = expireClock(duel, now);
      if (expired !== duel) return expired;
      const seat = requireCouncilTurn(duel, userId, ply);
      const { proposals, decision } = duel.council;
      if (proposals.some(proposal => proposal.by === seat && proposal.uci === uci)) return duel;
      if (decision) throw new FriendError(409, 'The council has already chosen a move.');
      const chess = savedPosition(duel.moves);
      const ownership = royalOwnership(chess.history({ verbose: true }));
      const move = playUci(chess, uci);
      if (!move) throw new FriendError(400, 'Illegal chess move.');
      const owner = ownership.get(move.from);
      if (!owner) throw new Error('A legal move has no Royal Command owner.');
      const proposal: RoyalProposal = { by: seat, uci, owner };
      const other = proposals.find(existing => existing.by !== seat);
      const council = { proposals: other ? [other, proposal] : [proposal], decision: other?.uci === uci ? other : null };
      return revised(duel, { council }, now);
    });
  }

  approve(id: string, userId: string, rawPly: unknown, rawUci: unknown, tieBreak: unknown = false): Promise<FriendDuel> {
    const { ply, uci } = validMove(rawPly, rawUci);
    if (typeof tieBreak !== 'boolean') throw new FriendError(400, 'Invalid council vote.');
    return this.update(id, userId, (before, now) => {
      const duel = requireRoyal(before, userId);
      const expired = expireClock(duel, now);
      if (expired !== duel) return expired;
      const seat = requireCouncilTurn(duel, userId, ply);
      const { proposals, decision } = duel.council;
      if (decision?.uci === uci) return duel;
      if (decision) throw new FriendError(409, 'The council has already chosen a move.');
      if (tieBreak && (teamLead(duel, royalSide(seat)) !== seat || proposals.length !== 2)) {
        throw new FriendError(409, 'Only the elected lead can resolve two differing proposals.');
      }
      const proposal = proposals.find(proposal => proposal.uci === uci && (tieBreak || proposal.by !== seat));
      if (!proposal) throw new FriendError(409, 'Choose a current proposal from your teammate.');
      return revised(duel, { council: { proposals, decision: proposal } }, now);
    });
  }

  move(id: string, userId: string, rawPly: unknown, rawUci: unknown): Promise<FriendDuel> {
    const { ply, uci } = validMove(rawPly, rawUci);
    return this.update(id, userId, (before, now) => {
      const duel = requireDuel(before, userId);
      const mover = sideAfter(ply);
      if (duel.version === 2) {
        const expired = expireClock(duel, now);
        if (expired !== duel) return expired;
        if (duel.moves[ply] === uci) {
          const piece = royalOwnership(savedPosition(duel.moves.slice(0, ply)).history({ verbose: true })).get(uci.slice(0, 2));
          if (piece === royalMember(duel, userId)!.seat) return duel;
          throw new FriendError(409, 'Only the player who owns that piece can execute the move.');
        }
        const seat = requireCouncilTurn(duel, userId, ply);
        const decision = duel.council.decision;
        if (!decision || decision.uci !== uci) throw new FriendError(409, 'The council must approve this move before it is played.');
        if (decision.owner !== seat) throw new FriendError(409, 'Only the player who owns that piece can execute the move.');
        const result = resultOf(positionAfter(duel.moves, uci), mover);
        const remaining = remainingClock(duel, now);
        const clock = remaining && { ...remaining, turnSince: result ? null : now };
        return revised(duel, { moves: [...duel.moves, uci], result, council: OPEN_COUNCIL, clock }, now);
      }
      if (duelSide(duel, userId) !== mover) throw new FriendError(409, 'It is your friend’s turn.');
      if (duel.moves[ply] === uci) return duel;
      if (!duel.players.b || duel.result || ply !== duel.moves.length) throw new FriendError(409, 'The saved position has changed.');
      const result = resultOf(positionAfter(duel.moves, uci), mover);
      return revised(duel, { moves: [...duel.moves, uci], result }, now);
    });
  }

  resign(id: string, userId: string): Promise<FriendDuel> {
    return this.update(id, userId, (before, now) => {
      const duel = requireDuel(before, userId);
      if (duel.result) return duel;
      if (duel.version === 2) {
        const expired = expireClock(duel, now);
        if (expired !== duel) return expired;
        const turn = sideAfter(duel.moves.length);
        if (!duel.started || royalMember(duel, userId)!.seat !== teamLead(duel, turn)) {
          throw new FriendError(409, 'Only the elected lead can resign on their team’s turn.');
        }
        const remaining = remainingClock(duel, now);
        const clock = remaining && { ...remaining, turnSince: null };
        return revised(duel, { result: { winner: opposing(turn), reason: 'resignation' }, council: OPEN_COUNCIL, clock }, now);
      }
      if (!duel.players.b) throw new FriendError(409, 'The duel is waiting for your friend.');
      return revised(duel, { result: { winner: duelSide(duel, userId) === 'w' ? 'b' : 'w', reason: 'resignation' } }, now);
    });
  }
}
