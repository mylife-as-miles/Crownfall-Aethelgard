/**
 * Who casts which element spell outside the spellbook, and when: the moments of the creator's table (docs/play/ELEMENTS.md).
 * Pure and deterministic, with no Three.js: the same match seed and move list always give the same plan, as the
 * spellbook's draw does, so a replay seeked to any ply and the live game after an Undo show what the game showed.
 *
 *   check      every kingdom: an Aegis round the King in check, in the King's own colours, held while the check lasts
 *              and let go by the move that answers it.
 *   mate       every kingdom: the mated King's Aegis rises and shatters as the mating move lands. And the winner's
 *              finisher over the mated King: Solforiz's Supernova, Aethelgard's Blizzard (Korvenia and Kwind-09 keep
 *              the downfall they have).
 *   castle     Aethelgard: an Ice Wall rises in front of the castled King.
 *   promote    every kingdom: an Aurora Veil over the square as the Pawn is crowned.
 *   flourish   every kingdom, now and then (ELEMENT_RATES): a Knight's capture cuts a Wind Slash at the blow and raises Dust
 *              Devils where it lands; a Rook's blow brings an Upheaval or a Fissure, or a Meteor for a long-range take.
 *   guard      Korvenia: a Korvenia piece its own side defends (a legal recapture exists, by chess.js) is taken: its
 *              Bishop or Queen raises an Aegis over it as the blow comes; the blow breaks it, then the piece dies.
 *
 * Nothing here changes a move, a result or a timing: it only says what to draw on top. A moment the runtime cannot
 * make (cold, over budget, reduced motion, a headset, Quest) is simply not drawn, and what plays today plays.
 */
import { Chess } from "chess.js";
import type { ElementMoment, ElementSpellId } from "../../web/src/scene/vfx/elements/looks";
import { showRandom, showSeed } from "./replay-show";
import { SPELLBOOK, isElementPageId } from "../../web/src/scene/vfx/spells/spellbook";

export type CastingArmy = "empire" | "kwind" | "sun" | "ivory";
export type CastingSide = "w" | "b";
export type CastingRank = "p" | "n" | "b" | "r" | "q" | "k";

/** What the plan reads of each played move (the game's ledger, LedgerMove in web/src/core/types.ts). */
export interface CastingMove {
  color: CastingSide;
  kind: CastingRank;
  san: string;
  from: string;
  to: string;
  capture: boolean;
  captured?: CastingRank;
  castle: boolean;
  promotion: CastingRank | null;
  check: boolean;
  mate: boolean;
}

export interface CastingInput {
  /** The match's seed (replay-show.ts showSeed); null for an older record, which is seeded from its moves alone. */
  seed: number | null;
  /** The game's moves, oldest first. */
  moves: readonly CastingMove[];
  /** Which kingdom plays each side. */
  armies: Readonly<Record<CastingSide, CastingArmy>>;
  /** The position the game started from, where it was not the usual one (a PGN's FEN header). */
  startFen?: string | null;
}

/**
 * The rate limits, so the board is not lit by fireworks on every capture. Checks, mates, castling and promotion are rare
 * and each plays its moment every time. The Knights' and Rooks' flourishes and Korvenia's guard are rolled:
 *
 * - flourish: a Knight's or a Rook's capture plays one at `knight` / `rook` (a half), and only `gap` plies (three moves
 *   each) after the last flourish of either side, so two never come in consecutive captures of one exchange. Never on
 *   the mating move, which has its own moment.
 * - guard: a defended Korvenia piece taken gets the Aegis at `chance`, the first time in a match always, and only `gap`
 *   plies after the last; never on the mating move. A capture that gets the guard gets no flourish as well.
 * - A Rook's take over `longRange` squares or more is a Meteor; one over `fissureFrom` or more is a Fissure or an Upheaval
 *   (an even roll); a shorter one an Upheaval.
 */
export const ELEMENT_RATES = {
  flourish: { knight: 0.5, rook: 0.5, gap: 6 },
  guard: { chance: 0.5, gap: 6, firstAlways: true },
  longRange: 4,
  fissureFrom: 2,
} as const;

/** A place on the board in squares: file 0 (a) to 7 (h), rank 0 (1) to 7 (8); whole numbers are a square's centre. */
export interface BoardSpot { file: number; rank: number }

/** One element spell to cast at a moment. */
export interface ElementCue {
  spell: ElementSpellId;
  moment: ElementMoment;
  /** Whose colours it is drawn in, and the rank that casts it or is shielded by it (looks.ts elementLook). */
  army: CastingArmy;
  side: CastingSide;
  rank: CastingRank;
  /** Where it stands, the square it is for when it is one, and where it comes from (a line: the slash, the fissure). */
  at: BoardSpot;
  square?: string;
  from?: BoardSpot;
  /** Held until let go (the Aegis). */
  held?: boolean;
}

/** What one move brings, by the beat of the move it plays on. */
export interface ElementMovePlan {
  index: number;
  /** The King of this side was in check, and this move answers it: its Aegis comes down. */
  ends: CastingSide | null;
  /** Korvenia's guard: raised over the piece as the capture begins, broken at the blow (`cue.square` is the piece's). */
  guard: ElementCue | null;
  /** A Knight's or Rook's flourish: `blow` at the killing blow, `land` (Dust Devils) once the Knight stands on its square. */
  flourish: { piece: "n" | "r"; blow: ElementCue | null; land: ElementCue | null } | null;
  /** Aethelgard's Ice Wall, as the castling King has taken its square. */
  castle: ElementCue | null;
  /** The Aurora Veil, as the Pawn is crowned. */
  promotion: ElementCue | null;
  /** The Aegis round the King this move puts in check, once the move has landed; held. */
  check: ElementCue | null;
  /** Checkmate, as the mating move lands: the mated King's Aegis, raised and shattered, then the winner's finisher. */
  mate: { shatter: ElementCue; finisher: ElementCue | null } | null;
}

/** The spell each moment casts. */
export const MOMENT_SPELLS = {
  check: "aegis", guard: "aegis", mateShatter: "aegis", castle: "ice-wall", promote: "aurora-veil",
  knightBlow: "wind-slash", knightLand: "dust-devils", rookNear: "upheaval", rookFar: "meteor", rookLine: "fissure",
} as const satisfies Record<string, ElementSpellId>;

/** The winner's finisher over a mated King, by the winning kingdom; Korvenia and Kwind-09 keep the downfall alone. */
export const MATE_FINISHER: Readonly<Record<CastingArmy, ElementSpellId | null>> = { sun: "supernova", ivory: "blizzard", empire: null, kwind: null };

/** Every element spell a moment may cast (the other 29 are on the casters' pages, spells/spellbook.ts). */
export const MOMENT_SPELL_IDS = ["aegis", "supernova", "blizzard", "ice-wall", "aurora-veil", "wind-slash", "dust-devils", "upheaval", "fissure", "meteor"] as const satisfies readonly ElementSpellId[];

/**
 * Every element spell a kingdom may cast in a match: its casters' pages and the moments it has (the Aegis, the Aurora
 * Veil and the flourishes for all; Supernova for Solforiz; Blizzard and the Ice Wall for Aethelgard). What the runtime
 * warms for a match is the two kingdoms' lists.
 */
export function elementSpellsFor(army: CastingArmy): ElementSpellId[] {
  const pages = Object.values(SPELLBOOK[army]).flatMap((page) => (page ?? []).map((choice) => choice.id)).filter(isElementPageId);
  const moments: ElementSpellId[] = ["aegis", "aurora-veil", "wind-slash", "dust-devils", "upheaval", "fissure", "meteor"];
  if (MATE_FINISHER[army]) moments.push(MATE_FINISHER[army]!);
  if (army === "ivory") moments.push("ice-wall");
  return [...new Set<ElementSpellId>([...pages, ...moments])];
}

const FILES = "abcdefgh";
export function spotOf(square: string): BoardSpot {
  return { file: FILES.indexOf(square[0]), rank: Number(square[1]) - 1 };
}

/** Squares between two (the larger of the file and rank steps). */
export function squareDistance(a: string, b: string): number {
  const p = spotOf(a), q = spotOf(b);
  return Math.max(Math.abs(p.file - q.file), Math.abs(p.rank - q.rank));
}

/** The FEN a PGN starts from, when its headers name one. */
export function startFenOf(pgn: string | null | undefined): string | null {
  const found = /\[FEN\s+"([^"]+)"\]/.exec(pgn ?? "");
  return found ? found[1] : null;
}

/** One of the match's dice for one choice of the move at `index` (the moves through it): replay-show.ts showSeed. */
function roll(input: CastingInput, index: number, salt: string): number {
  return showRandom(showSeed(input.seed ?? 0, input.moves.slice(0, index + 1).map((move) => move.san), `elements ${salt}`))();
}

const other = (side: CastingSide): CastingSide => (side === "w" ? "b" : "w");

function kingSquare(chess: Chess, side: CastingSide): string | null {
  for (const row of chess.board()) for (const cell of row) if (cell?.type === "k" && cell.color === side) return cell.square;
  return null;
}

/**
 * Who raises Korvenia's guard over a piece just taken on `square` (the capturer now stands there), in the position after
 * the capture: the side's Bishop or Queen that could take back, the nearest; else none when nothing can take back at
 * all; else, when only a Pawn, Knight, Rook or the King can, the side's nearest Bishop or Queen still standing. Null
 * when the piece was not defended or the side has no Bishop or Queen left.
 */
export function guardian(after: Chess, side: CastingSide, square: string): { square: string; kind: "b" | "q" } | null {
  if (after.turn() !== side) return null;
  const takes = after.moves({ verbose: true }).filter((move) => move.to === square);
  if (takes.length === 0) return null;
  const nearest = (candidates: { square: string; kind: "b" | "q" }[]) =>
    candidates.sort((a, b) => squareDistance(a.square, square) - squareDistance(b.square, square) || (a.square < b.square ? -1 : 1))[0] ?? null;
  const casters = takes.filter((move) => move.piece === "b" || move.piece === "q").map((move) => ({ square: move.from as string, kind: move.piece as "b" | "q" }));
  if (casters.length > 0) return nearest(casters);
  const standing: { square: string; kind: "b" | "q" }[] = [];
  for (const row of after.board()) for (const cell of row) if (cell && cell.color === side && (cell.type === "b" || cell.type === "q")) standing.push({ square: cell.square, kind: cell.type });
  return nearest(standing);
}

/**
 * Every move's plan, from the first move of the game: the rolled moments' spacing is the history's, walked by the
 * same rules each time, so the plan of any move is the same however it is reached.
 */
export function planElementMoments(input: CastingInput): ElementMovePlan[] {
  const chess = input.startFen ? new Chess(input.startFen) : new Chess();
  const plans: ElementMovePlan[] = [];
  let lastFlourish = -Infinity, lastGuard = -Infinity, guards = 0;
  for (const [index, move] of input.moves.entries()) {
    let played;
    try { played = chess.move(move.san); } catch { played = null; }
    if (!played) break;
    const mover = input.armies[move.color], foe = other(move.color), foeArmy = input.armies[foe];
    const plan: ElementMovePlan = { index, ends: null, guard: null, flourish: null, castle: null, promotion: null, check: null, mate: null };
    const previous = index > 0 ? input.moves[index - 1] : null;
    if (previous?.check && !previous.mate && previous.color !== move.color) plan.ends = move.color;

    // Korvenia's guard over a defended piece.
    if (move.capture && !move.mate && foeArmy === "empire") {
      const taken = played.captured;
      const by = taken && taken !== "k" ? guardian(chess, foe, move.to) : null;
      if (by) {
        const first = guards === 0 && ELEMENT_RATES.guard.firstAlways;
        const spaced = index - lastGuard >= ELEMENT_RATES.guard.gap;
        if (spaced && (first || roll(input, index, "guard") < ELEMENT_RATES.guard.chance)) {
          // The piece stood on `to`, or beside it for en passant: the dome is over the piece, raised from its guardian.
          const victim = played.isEnPassant() ? `${move.to[0]}${move.from[1]}` : move.to;
          plan.guard = { spell: MOMENT_SPELLS.guard, moment: "guard", army: "empire", side: foe, rank: by.kind, at: spotOf(victim), square: victim, from: spotOf(by.square), held: true };
          lastGuard = index; guards += 1;
        }
      }
    }

    // A Knight's or a Rook's flourish.
    if (move.capture && !move.mate && !plan.guard && (move.kind === "n" || move.kind === "r") && index - lastFlourish >= ELEMENT_RATES.flourish.gap
      && roll(input, index, "flourish") < ELEMENT_RATES.flourish[move.kind === "n" ? "knight" : "rook"]) {
      const at = spotOf(move.to), from = spotOf(move.from), base = { army: mover, side: move.color, rank: move.kind, moment: "flourish" as const };
      if (move.kind === "n") {
        plan.flourish = {
          piece: "n",
          blow: { ...base, spell: MOMENT_SPELLS.knightBlow, at, square: move.to, from },
          land: { ...base, spell: MOMENT_SPELLS.knightLand, at, square: move.to },
        };
      } else {
        const reach = squareDistance(move.from, move.to);
        const spell = reach >= ELEMENT_RATES.longRange ? MOMENT_SPELLS.rookFar
          : reach >= ELEMENT_RATES.fissureFrom && roll(input, index, "rook line") < 0.5 ? MOMENT_SPELLS.rookLine : MOMENT_SPELLS.rookNear;
        plan.flourish = { piece: "r", blow: { ...base, spell, at, square: move.to, from }, land: null };
      }
      lastFlourish = index;
    }

    // Aethelgard castles: the wall rises along the line between the King's rank and the one before it, across the King's
    // and the Rook's new squares and a file beyond the King, facing the enemy.
    if (move.castle && mover === "ivory") {
      const king = spotOf(move.to), rookFile = move.to[0] === "g" ? 5 : 3, beyond = move.to[0] === "g" ? 7 : 1;
      const forward = move.color === "w" ? 1 : -1;
      const file = (Math.min(rookFile, king.file, beyond) + Math.max(rookFile, king.file, beyond)) / 2;
      plan.castle = { spell: MOMENT_SPELLS.castle, moment: "castle", army: "ivory", side: move.color, rank: "k", at: { file, rank: king.rank + 0.5 * forward }, square: move.to, from: king };
    }

    if (move.promotion) {
      plan.promotion = { spell: MOMENT_SPELLS.promote, moment: "promote", army: mover, side: move.color, rank: move.promotion, at: spotOf(move.to), square: move.to };
    }

    const king = kingSquare(chess, foe);
    if (king && move.mate) {
      const finisher = MATE_FINISHER[mover];
      plan.mate = {
        shatter: { spell: MOMENT_SPELLS.mateShatter, moment: "mate", army: foeArmy, side: foe, rank: "k", at: spotOf(king), square: king, held: true },
        finisher: finisher ? { spell: finisher, moment: "mate", army: mover, side: move.color, rank: "k", at: spotOf(king), square: king, from: spotOf(move.to) } : null,
      };
    } else if (king && move.check) {
      plan.check = { spell: MOMENT_SPELLS.check, moment: "check", army: foeArmy, side: foe, rank: "k", at: spotOf(king), square: king, held: true };
    }
    plans.push(plan);
  }
  return plans;
}

/**
 * The plan of the move at `index` (by default the last one played): what the match casts on it, and when. Null when the
 * moves cannot be replayed from the start position (a record this engine does not read), and nothing is cast.
 */
export function chooseElementMoment(input: CastingInput, index = input.moves.length - 1): ElementMovePlan | null {
  if (index < 0) return null;
  return planElementMoments({ ...input, moves: input.moves.slice(0, index + 1) })[index] ?? null;
}

// ------------------------------------------------------------------ the finishers' hold on the ending's camera

/**
 * The two finishers that stand over the mated King and are larger than the ending's close shot (Solforiz's Supernova:
 * a star born over him, about two units over the stone, that blows out across a square or two; Aethelgard's Blizzard:
 * driven snow round him). While each builds the ending's camera is held wide enough for it, from the ending's own
 * side; once it has peaked (`peakAfter` seconds after its blow) the downfall's shot takes over again over `release`
 * seconds. `radius` and `air` are in board units at the look's size 1 (the library's radius 4 m and air 2, at one library
 * metre to half a unit); the look's `size` scales them. No other spell holds the camera.
 */
export const FINISHER_HOLD: Readonly<Record<"supernova" | "blizzard", { radius: number; air: number; peakAfter: number; release: number }>> = {
  supernova: { radius: 2, air: 2.2, peakAfter: 1.2, release: 1.2 },
  blizzard: { radius: 2, air: 1.4, peakAfter: 1.8, release: 1.2 },
};

export function holdsEnding(spell: string): spell is keyof typeof FINISHER_HOLD {
  return Object.prototype.hasOwnProperty.call(FINISHER_HOLD, spell);
}

export interface ShotXYZ { x: number; y: number; z: number }
export interface ShotPose { position: ShotXYZ; target: ShotXYZ; fov: number }

/** The points a finisher fills: a cylinder of `radius` round `centre`, from the stone to `top` over it. */
export function finisherPoints(centre: ShotXYZ, extent: { radius: number; top: number }): ShotXYZ[] {
  const out: ShotXYZ[] = [{ x: centre.x, y: centre.y + extent.top, z: centre.z }];
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * 2 * Math.PI, x = centre.x + extent.radius * Math.cos(a), z = centre.z + extent.radius * Math.sin(a);
    out.push({ x, y: centre.y, z }, { x, y: centre.y + extent.top, z });
  }
  return out;
}

/** Whether every point is inside a camera's frame (vertical lens `fov` in degrees, `aspect`), with a small margin. */
export function framesAll(pose: ShotPose, points: readonly ShotXYZ[], aspect: number, margin = 0.94): boolean {
  let fx = pose.target.x - pose.position.x, fy = pose.target.y - pose.position.y, fz = pose.target.z - pose.position.z;
  const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
  let rx = -fz, rz = fx; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
  const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
  const tan = Math.tan((pose.fov * Math.PI) / 360) * margin;
  for (const p of points) {
    const dx = p.x - pose.position.x, dy = p.y - pose.position.y, dz = p.z - pose.position.z;
    const z = dx * fx + dy * fy + dz * fz;
    if (z <= 0.05) return false;
    if (Math.abs((dx * ux + dy * uy + dz * uz) / z) > tan || Math.abs((dx * rx + dz * rz) / z) > tan * aspect) return false;
  }
  return true;
}

/**
 * The ending's shot (`pose`), pulled back along its own line, looking where it looks, just far enough that the finisher's
 * points are all in frame; unchanged where the shot already frames them (so nothing jumps as the hold comes and goes).
 * An eye that would stand beyond `reach` of the board's centre stops at it and the lens widens instead (up to 75 degrees).
 */
export function finisherPose(pose: ShotPose, points: readonly ShotXYZ[], aspect: number, reach: number): ShotPose {
  if (framesAll(pose, points, aspect)) return pose;
  let dx = pose.position.x - pose.target.x, dy = pose.position.y - pose.target.y, dz = pose.position.z - pose.target.z;
  const d0 = Math.hypot(dx, dy, dz) || 1; dx /= d0; dy /= d0; dz /= d0;
  const at = (d: number, fov = pose.fov): ShotPose => ({ position: { x: pose.target.x + dx * d, y: pose.target.y + dy * d, z: pose.target.z + dz * d }, target: pose.target, fov });
  const inside = (d: number) => Math.hypot(pose.target.x + dx * d, pose.target.z + dz * d) <= reach;
  let lo = d0, hi = d0 + 40;
  for (let i = 0; i < 40; i += 1) { const mid = (lo + hi) / 2; if (framesAll(at(mid), points, aspect)) hi = mid; else lo = mid; }
  if (inside(hi)) return at(hi);
  let near = d0, far = hi;
  if (!inside(near)) return pose;
  for (let i = 0; i < 40; i += 1) { const mid = (near + far) / 2; if (inside(mid)) near = mid; else far = mid; }
  let low = pose.fov, high = 75;
  for (let i = 0; i < 40; i += 1) { const mid = (low + high) / 2; if (framesAll(at(near, mid), points, aspect)) high = mid; else low = mid; }
  return at(near, high);
}

/** How much of the finisher's wide pose the camera keeps at `now`: all of it until the peak, then easing to none. */
export function finisherWeight(now: number, peakAt: number, release: number): number {
  if (now <= peakAt) return 1;
  const t = Math.min(1, (now - peakAt) / Math.max(1e-3, release));
  return 1 - t * t * (3 - 2 * t);
}

/** `wide` laid over `pose` by `weight` (0: the pose; 1: wide). */
export function blendPose(pose: ShotPose, wide: ShotPose, weight: number): ShotPose {
  const mix = (a: ShotXYZ, b: ShotXYZ) => ({ x: a.x + (b.x - a.x) * weight, y: a.y + (b.y - a.y) * weight, z: a.z + (b.z - a.z) * weight });
  return { position: mix(pose.position, wide.position), target: mix(pose.target, wide.target), fov: pose.fov + (wide.fov - pose.fov) * weight };
}

// ------------------------------------------------------------------ the Wind Slash in a Knight's vault

/**
 * A Knight's vault has a cut of its own: the whirl's crescent of light through the piece. Filmed with the Wind Slash
 * landing on that cut, the slash's dust lay over the Knight just as its crescent began, and for a quarter second the two
 * read as one double arc with the Knight veiled. So in a vault the slash lands `ahead` seconds before the whirl begins,
 * fading as the crescent comes, and it comes across the piece from the side (`side` board units out from it, square to
 * the Knight's line, on the far side from the eye), through the piece and never along the Knight. The plain charge
 * keeps its own slash, from the Knight to the piece as the charge begins.
 */
export const VAULT_SLASH = { ahead: 0.3, side: 0.95 } as const;

export interface VaultSlash {
  /** Seconds from now to cast it, and when its blow lands (from now). */
  delay: number;
  landsIn: number;
  /** Where it comes from, and where it lands (the piece's chest). */
  from: ShotXYZ;
  at: ShotXYZ;
}

/**
 * The vault's Wind Slash: `crescentIn` is how long until the whirl (and its crescent) begins; `blowLead` is the runtime's
 * plan of the seconds from a cast to its blow for a path (elementMoments.ts plannedBlow). Cast at once where the whirl is
 * too near for the full beat: it then lands as early as it can, still before the crescent where the lead allows.
 */
export function vaultSlash(input: { knight: ShotXYZ; victim: ShotXYZ; eye: ShotXYZ; crescentIn: number; blowLead(from: ShotXYZ, at: ShotXYZ): number }): VaultSlash {
  const { knight, victim, eye } = input;
  let lx = victim.x - knight.x, lz = victim.z - knight.z;
  const line = Math.hypot(lx, lz);
  if (line < 1e-6) { lx = 0; lz = 1; } else { lx /= line; lz /= line; }
  // Square to the Knight's line, on the side away from the eye.
  let sx = -lz, sz = lx;
  if (sx * (eye.x - victim.x) + sz * (eye.z - victim.z) > 0) { sx = -sx; sz = -sz; }
  const from = { x: victim.x + sx * VAULT_SLASH.side, y: victim.y, z: victim.z + sz * VAULT_SLASH.side };
  const at = { ...victim };
  const lead = Math.max(0, input.blowLead(from, at));
  const delay = Math.max(0, input.crescentIn - VAULT_SLASH.ahead - lead);
  return { delay, landsIn: delay + lead, from, at };
}
