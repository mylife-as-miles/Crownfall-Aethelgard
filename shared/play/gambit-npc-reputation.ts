/**
 * The unseen hand's reputation: how the player treats the pieces' kind, remembered across games (NPC.md "The Hand").
 * It rises when the hand keeps its pieces alive, guards them and avenges them; it falls with careless losses and
 * sacrifices that buy nothing. It drives the pieces' `hand` lines (trust, dread) and how often fear wins in them. It
 * only observes: it never changes a move, a clock or a result.
 *
 * One game, for the hand's side (from the battle memory; nothing else is read):
 *
 *   kept      = what still stands of the side's worth (Pawn 1, Knight and Bishop 3, Rook 5, Queen 9; the King not
 *               counted) over what it started with, 0..1
 *   careless  = the worth of each piece lost and not bought back: no capture of at least its worth (less half a
 *               point) by the hand within two plies before and three after, and no win within six plies; a companion,
 *               a veteran or the Queen counts 1.3 times. A loss in the last three plies of a game still going is not
 *               judged yet.
 *   traded    = the worth of each piece lost and bought back
 *   protected = plies the side's figures stood guard over one another under attack (the memory's cover), up to 20
 *   avenged   = captures that took the killer of one of the side's own
 *
 *   honour(game) = clamp(0.6 (kept - 0.5) + 0.1 avenged + 0.02 protected - 0.06 careless - 0.01 traded, -1, 1)
 *
 * Across games (an exponential average, so the last few games weigh most and one bad game does not damn the hand):
 *
 *   honour' = clamp(0.7 honour + 0.3 honour(game), -1, 1)
 *
 * and during a game the pieces feel the stored honour and the game so far, the game more as it goes on:
 *
 *   live = (1 - w) stored + w honour(game so far),  w = min(0.35, plies / 120)
 *
 * The hand is the player's side against the computer (and in the campaign), both sides at one board (their honours
 * averaged). An exhibition, the menu's board and a replay have no hand: nothing is judged, nothing is stored.
 *
 * Kept in local storage (HAND_STORE_KEY) behind try/catch: without storage (a private window, blocked site data) the
 * hand starts each page as a stranger (honour 0) and the game is the same. Pure: the store is passed in.
 */
import type { BattleMemory, Rank, Side } from "./battle-memory";

export const VALUE: Readonly<Record<Rank, number>> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
/** Plies before and after a loss in which a capture of at least its worth buys it back. */
export const BOUGHT_BEFORE = 2;
export const BOUGHT_AFTER = 3;
/** A win this soon after a loss bought it. */
export const BOUGHT_BY_WIN = 6;
/** How much one game moves the stored honour. */
export const GAME_WEIGHT = .3;
/** The most the game in progress weighs in the live honour. */
export const LIVE_WEIGHT = .35;
/** Honour from which the pieces trust the hand, and under which they dread it. */
export const TRUST_AT = .3;
export const DREAD_AT = -.2;
export const HAND_STORE_KEY = "crownfall.npc.hand.v1";

export interface HandLedger {
  readonly kept: number;
  readonly careless: number;
  readonly traded: number;
  readonly protected: number;
  readonly avenged: number;
  /** Losses judged careless, by ply: the pieces remember them (the reels and the docs show them). */
  readonly carelessAt: readonly number[];
}

const clamp = (value: number, low = -1, high = 1) => Math.min(high, Math.max(low, Number.isFinite(value) ? value : 0));

/** One game's ledger for the hand's `side`. `winner` once the game is over (null for a draw); undefined while it goes on. */
export function handLedger(memory: BattleMemory, side: Side, winner?: Side | null): HandLedger {
  const over = winner !== undefined, now = memory.plies;
  let start = 0, standing = 0;
  for (const soldier of memory.soldiers) {
    if (soldier.side !== side || soldier.born === "k") continue;
    start += VALUE[soldier.born];
    if (soldier.square !== null) standing += VALUE[soldier.kind];
  }
  let careless = 0, traded = 0, avenged = 0;
  const carelessAt: number[] = [];
  for (const fall of memory.falls) {
    if (fall.side !== side) {
      if (fall.avenges.length) avenged += 1;
      continue;
    }
    const worth = VALUE[fall.victimKind];
    if (!over && fall.ply > now - 1 - BOUGHT_AFTER) continue;
    let back = 0;
    for (const other of memory.falls) {
      if (other.side === side || other.ply < fall.ply - BOUGHT_BEFORE || other.ply > fall.ply + BOUGHT_AFTER) continue;
      back += VALUE[other.victimKind];
    }
    const won = winner === side && now - fall.ply <= BOUGHT_BY_WIN;
    if (won || back >= worth - .5) traded += worth;
    else { careless += worth * (fall.loss === "stranger" ? 1 : 1.3); carelessAt.push(fall.ply); }
  }
  let cover = 0;
  const mine = memory.soldiers.filter((soldier) => soldier.side === side);
  for (let i = 0; i < mine.length; i += 1) for (let j = i + 1; j < mine.length; j += 1) cover += memory.bondTerms(mine[i].id, mine[j].id)?.cover ?? 0;
  return { kept: start > 0 ? Math.min(1, standing / start) : 1, careless, traded, protected: Math.min(20, cover), avenged, carelessAt };
}

/** One game's honour, -1..1 (the formula above). */
export function gameHonour(ledger: HandLedger): number {
  return clamp(.6 * (ledger.kept - .5) + .1 * ledger.avenged + .02 * ledger.protected - .06 * ledger.careless - .01 * ledger.traded);
}

export interface HandReputation {
  /** -1 (the pieces dread it) .. 1 (they trust it). */
  readonly honour: number;
  /** Games judged. */
  readonly games: number;
  /** The last games judged, by key, so a game is counted once however often its end is shown. */
  readonly seen: readonly string[];
}

export const STRANGER: HandReputation = { honour: 0, games: 0, seen: [] };

/** The reputation after a game whose honour is `honour`; the same game (`key`) twice counts once. */
export function nextReputation(reputation: HandReputation, honour: number, key: string): HandReputation {
  if (reputation.seen.includes(key)) return reputation;
  return {
    honour: clamp((1 - GAME_WEIGHT) * reputation.honour + GAME_WEIGHT * clamp(honour)),
    games: reputation.games + 1,
    seen: [...reputation.seen, key].slice(-12),
  };
}

/** What the pieces feel during a game: the stored honour, and the game so far, more as it goes on. */
export function liveHonour(stored: number, sofar: number, plies: number): number {
  const w = Math.min(LIVE_WEIGHT, Math.max(0, plies) / 120);
  return clamp((1 - w) * stored + w * sofar);
}

/** Which of the hand's lines its pieces reach for, and how often, as it takes one up: trust, dread, or none. */
export function handFeeling(honour: number): { ctx: "trust" | "dread"; chance: number } | null {
  if (honour >= TRUST_AT) return { ctx: "trust", chance: .12 + .3 * (honour - TRUST_AT) / (1 - TRUST_AT) };
  if (honour <= DREAD_AT) return { ctx: "dread", chance: .12 + .35 * (DREAD_AT - honour) / (1 + DREAD_AT) };
  return null;
}

/** The sides whose figures the hand moves, by the game's mode; none for an exhibition, the menu's board or a replay. */
export function handSides(mode: string, playerColor: Side, replay: boolean): Side[] {
  if (replay) return [];
  if (mode === "ai" || mode === "campaign") return [playerColor];
  if (mode === "hotseat") return ["w", "b"];
  return [];
}

/** The hand's honour in one game, over its sides. */
export function handHonour(memory: BattleMemory, sides: readonly Side[], winner?: Side | null): number {
  if (sides.length === 0) return 0;
  let sum = 0;
  for (const side of sides) sum += gameHonour(handLedger(memory, side, winner));
  return sum / sides.length;
}

/** A store like localStorage. */
export interface ReputationStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** The stored reputation; a stranger's when there is no store, nothing stored, or what is stored cannot be read. */
export function loadReputation(store: ReputationStore | null | undefined): HandReputation {
  try {
    const raw = store?.getItem(HAND_STORE_KEY);
    if (!raw) return STRANGER;
    const value = JSON.parse(raw) as Partial<HandReputation>;
    const honour = typeof value.honour === "number" ? clamp(value.honour) : 0;
    const games = typeof value.games === "number" && value.games >= 0 ? Math.floor(value.games) : 0;
    const seen = Array.isArray(value.seen) ? value.seen.filter((key): key is string => typeof key === "string").slice(-12) : [];
    return { honour, games, seen };
  } catch {
    return STRANGER;
  }
}

/** Keeps the reputation; false when it could not be kept (the game goes on the same). */
export function saveReputation(store: ReputationStore | null | undefined, reputation: HandReputation): boolean {
  try {
    if (!store) return false;
    store.setItem(HAND_STORE_KEY, JSON.stringify(reputation));
    return true;
  } catch {
    return false;
  }
}
