import type { Move } from 'chess.js';
import { ROYAL_TEAMS, type RoyalSeat } from './duel';

/** Ownership belongs to each original piece as it moves, including a promoted pawn or a castling rook. */
export function royalOwnership(moves: readonly Pick<Move, 'from' | 'to' | 'flags'>[]): ReadonlyMap<string, RoyalSeat> {
  const owners = new Map<string, RoyalSeat>();
  for (const [index, file] of [...'abcdefgh'].entries()) {
    const wing = index < 4 ? 0 : 1;
    owners.set(file + '1', ROYAL_TEAMS.w[wing]);
    owners.set(file + '2', ROYAL_TEAMS.w[wing]);
    owners.set(file + '7', ROYAL_TEAMS.b[wing]);
    owners.set(file + '8', ROYAL_TEAMS.b[wing]);
  }

  const moveOwner = (from: string, to: string) => {
    const owner = owners.get(from);
    if (!owner) throw new Error('A saved move has no Royal Command owner.');
    owners.delete(from);
    owners.set(to, owner);
  };

  for (const { from, to, flags } of moves) {
    moveOwner(from, to);
    if (flags.includes('e')) owners.delete(to[0] + from[1]);
    if (flags.includes('k')) moveOwner('h' + from[1], 'f' + from[1]);
    if (flags.includes('q')) moveOwner('a' + from[1], 'd' + from[1]);
  }
  return owners;
}
