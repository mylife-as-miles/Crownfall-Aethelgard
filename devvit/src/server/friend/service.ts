import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { Chess } from 'chess.js';
import type { Faction, GameResult } from '../../../../web/src/core/types';
import { isFriendId, parseFriendInvite, type FriendDuel, type FriendDuelSummary } from '../../../../shared/play/friend/duel';
import { parseUci, playUci, replayUci } from '../../../../shared/play/online/position';

export interface FriendPlayer { id: string; name: string }
export interface SavedFriendDuel {
  version: 1;
  id: string;
  postId: string;
  token: string;
  seed: number;
  revision: number;
  updatedAt: number;
  players: { w: FriendPlayer; b: FriendPlayer | null };
  moves: string[];
  result: GameResult | null;
}

export interface FriendStore {
  read(id: string): Promise<SavedFriendDuel | null>;
  change(id: string, update: (before: SavedFriendDuel | null) => SavedFriendDuel): Promise<{ duel: SavedFriendDuel; changed: boolean }>;
  list(userId: string, offset: number, count: number): Promise<SavedFriendDuel[]>;
}

export class FriendError extends Error {
  constructor(readonly status: 400 | 403 | 404 | 409 | 503, message: string) { super(message); }
}

const sideOf = (duel: SavedFriendDuel, userId: string): Faction | null =>
  duel.players.w.id === userId ? 'w' : duel.players.b?.id === userId ? 'b' : null;

function requireDuel(duel: SavedFriendDuel | null, userId: string): SavedFriendDuel {
  if (!duel || !sideOf(duel, userId)) throw new FriendError(404, 'Duel not found.');
  return duel;
}

function duelView(duel: SavedFriendDuel, userId: string): FriendDuel {
  const side = sideOf(duel, userId);
  if (!side) throw new FriendError(404, 'Duel not found.');
  return {
    id: duel.id, postId: duel.postId, seed: duel.seed, revision: duel.revision,
    players: { w: duel.players.w.name, b: duel.players.b?.name ?? null },
    side, moves: duel.moves, result: duel.result,
    invite: side === 'w' && !duel.players.b && !duel.result ? `crownfall-v1.${duel.id}.${duel.token}` : null,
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

export class FriendDuels {
  constructor(private readonly store: FriendStore, private readonly notify: (id: string, revision: number) => Promise<void>) {}

  private async update(id: string, userId: string, change: (before: SavedFriendDuel | null) => SavedFriendDuel): Promise<FriendDuel> {
    const { duel, changed } = await this.store.change(id, change);
    if (changed) await this.notify(duel.id, duel.revision);
    return duelView(duel, userId);
  }

  async list(userId: string, offset: number): Promise<{ matches: FriendDuelSummary[]; next: number | null }> {
    const pageSize = 20;
    const rows = await this.store.list(userId, offset, pageSize + 1);
    const matches = rows.slice(0, pageSize).map(duel => {
      const { id, side, players, result } = duelView(duel, userId);
      return { id, side, players, result, turn: (duel.moves.length % 2 ? 'b' : 'w') as Faction };
    });
    return { matches, next: rows.length > pageSize ? offset + pageSize : null };
  }

  async read(id: string, userId: string): Promise<FriendDuel> {
    return duelView(requireDuel(await this.store.read(id), userId), userId);
  }

  create(id: unknown, postId: string, host: FriendPlayer): Promise<FriendDuel> {
    if (!isFriendId(id)) throw new FriendError(400, 'Invalid duel ID.');
    return this.update(id, host.id, (before) => {
      if (before) {
        if (before.players.w.id !== host.id || before.postId !== postId) throw new FriendError(409, 'This duel ID is in use.');
        return before;
      }
      return { version: 1, id, postId, token: randomBytes(16).toString('hex'), seed: randomBytes(4).readUInt32LE(),
        revision: 1, updatedAt: Date.now(), players: { w: host, b: null }, moves: [], result: null };
    });
  }

  join(invite: unknown, player: FriendPlayer): Promise<FriendDuel> {
    const parsed = parseFriendInvite(invite);
    if (!parsed) throw new FriendError(400, 'Invalid invite link.');
    return this.update(parsed.id, player.id, (duel) => {
      if (!duel || !timingSafeEqual(Buffer.from(duel.token, 'hex'), Buffer.from(parsed.token, 'hex'))) {
        throw new FriendError(404, 'Invite not found.');
      }
      if (sideOf(duel, player.id)) return duel;
      if (duel.players.b || duel.result) throw new FriendError(409, 'This invite has already been used.');
      return revised(duel, { players: { ...duel.players, b: player } });
    });
  }

  move(id: string, userId: string, ply: unknown, uci: unknown): Promise<FriendDuel> {
    if (typeof ply !== 'number' || !Number.isSafeInteger(ply) || ply < 0 || typeof uci !== 'string' || !parseUci(uci)) {
      throw new FriendError(400, 'Invalid chess move.');
    }
    return this.update(id, userId, (before) => {
      const duel = requireDuel(before, userId);
      const mover = ply % 2 ? 'b' : 'w';
      if (sideOf(duel, userId) !== mover) throw new FriendError(409, 'It is your friend’s turn.');
      if (duel.moves[ply] === uci) return duel;
      if (!duel.players.b || duel.result || ply !== duel.moves.length) throw new FriendError(409, 'The saved position has changed.');
      const { chess, illegalAt } = replayUci(duel.moves);
      if (illegalAt !== -1) throw new Error('Saved friend duel contains an invalid move.');
      if (!playUci(chess, uci)) throw new FriendError(400, 'Illegal chess move.');
      return revised(duel, { moves: [...duel.moves, uci], result: resultOf(chess, mover) });
    });
  }

  resign(id: string, userId: string): Promise<FriendDuel> {
    return this.update(id, userId, (before) => {
      const duel = requireDuel(before, userId);
      if (duel.result) return duel;
      if (!duel.players.b) throw new FriendError(409, 'The duel is waiting for your friend.');
      return revised(duel, { result: { winner: sideOf(duel, userId) === 'w' ? 'b' : 'w', reason: 'resignation' } });
    });
  }
}

function revised(duel: SavedFriendDuel, patch: Partial<Pick<SavedFriendDuel, 'players' | 'moves' | 'result'>>): SavedFriendDuel {
  return { ...duel, ...patch, revision: duel.revision + 1, updatedAt: Date.now() };
}
