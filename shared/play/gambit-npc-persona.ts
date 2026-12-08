/**
 * Each figure's persona: four traits, seeded from the match and the figure's identity, that shift its chances, its mood
 * thresholds and the lines it reaches for (NPC.md "Persona").
 *
 * - courage: holds fear down; a brave figure is lifted resolute where a timid one is lifted afraid.
 * - faith: in the trance, in the crown, in something; feeds resolve, and the dead trouble it less.
 * - bitterness: turns grief to anger, and makes it talk.
 * - loyalty: deepens grief for a comrade, and makes it seek its comrades out to talk.
 *
 * Each trait starts from the rank's (a footsoldier is less brave than a knight, a bishop more faithful than a rook),
 * leans by kingdom (Solforiz burns for its sun, Kwind-09 has stopped believing), and is jittered by up to a quarter
 * from the match seed: the kingdoms on the board, the starting position and the figure's identity (its side and the
 * square it started on, as the battle memory names it). The same match gives the same people; a crowned Pawn is the
 * same person. Pure.
 */
import { barkSeed, seededRandom } from "./gambit-barks";
import type { GambitKingdom, GambitRank } from "./gambit-sound";

export interface Persona {
  readonly courage: number;
  readonly faith: number;
  readonly bitterness: number;
  readonly loyalty: number;
}

export const TRAITS = ["courage", "faith", "bitterness", "loyalty"] as const;
type Trait = (typeof TRAITS)[number];

/** Each rank's traits before the kingdom and the seed. */
export const RANK_PERSONA: Readonly<Record<GambitRank, Persona>> = {
  p: { courage: .35, faith: .45, bitterness: .45, loyalty: .6 },
  n: { courage: .7, faith: .4, bitterness: .4, loyalty: .55 },
  b: { courage: .45, faith: .75, bitterness: .3, loyalty: .5 },
  r: { courage: .6, faith: .45, bitterness: .5, loyalty: .75 },
  q: { courage: .7, faith: .55, bitterness: .35, loyalty: .65 },
  k: { courage: .5, faith: .6, bitterness: .4, loyalty: .5 },
};

/** How each kingdom leans. */
export const KINGDOM_LEAN: Readonly<Record<GambitKingdom, Partial<Persona>>> = {
  ivory: { faith: .1, loyalty: .05 },
  sun: { faith: .15, courage: .05 },
  empire: { loyalty: .1, bitterness: .05 },
  kwind: { bitterness: .15, faith: -.15 },
};

/** How far the seed moves a trait, either way. */
export const PERSONA_JITTER = .25;

const clamp = (value: number) => Math.min(.95, Math.max(.05, value));

/**
 * The match a persona is seeded from: the two kingdoms, the starting position (a game set up from a FEN keeps it) and
 * the match's own seed when it has one (the controller's, which its record keeps, so a replay meets the same people).
 */
export function matchKey(kingdoms: Readonly<Record<"w" | "b", GambitKingdom>>, startFen?: string, seed?: number | null): string {
  return `${kingdoms.w}:${kingdoms.b}:${startFen ?? "start"}${seed === null || seed === undefined ? "" : `:${seed}`}`;
}

/** A figure's persona: `id` is the battle memory's identity ("w:g1"). */
export function personaOf(match: string, id: string, kingdom: GambitKingdom, born: GambitRank): Persona {
  const random = seededRandom(barkSeed([], `persona:${match}:${id}`));
  const base = RANK_PERSONA[born], lean = KINGDOM_LEAN[kingdom];
  const trait = (name: Trait) => clamp(base[name] + (lean[name] ?? 0) + (random() * 2 - 1) * PERSONA_JITTER);
  return { courage: trait("courage"), faith: trait("faith"), bitterness: trait("bitterness"), loyalty: trait("loyalty") };
}

/** A figure's personas, cached for the match (the adapter asks once per figure, not every move). */
export class PersonaBook {
  private readonly cache = new Map<string, Persona>();
  constructor(private match = "") {}
  /** A new match: new people. */
  reset(match: string): void {
    if (match === this.match) return;
    this.match = match;
    this.cache.clear();
  }
  of(id: string, kingdom: GambitKingdom, born: GambitRank): Persona {
    const key = `${id}:${kingdom}`;
    let persona = this.cache.get(key);
    if (!persona) this.cache.set(key, (persona = personaOf(this.match, id, kingdom, born)));
    return persona;
  }
}
