/**
 * Which spells each kingdom's casters may draw, and which one a given cast gets. No Three.js in here, so the node
 * tests reach it (shared/play/spellbook.test.ts).
 *
 * A kingdom has its own magic and a caster draws from its own page: the same capture should not look the same
 * twice running, and a Queen's page is longer than a Bishop's. The book may list a spell before it is built; a
 * cast only ever draws one the library can make.
 *
 * - Korvenia (`empire`): the occult. Its Bishop and Queen cast; the rest of the army keeps powder and steel.
 * - Kwind-09 (`kwind`): the arc, and the undead's rot.
 * - Solforiz (`sun`): sun and fire.
 * - Aethelgard (`ivory`): cold witchfire, ice and water.
 *
 * Beside the eight spells built in the library (spells/library.ts) each page lists the element spells the creator gave
 * that kingdom and rank (docs/play/ELEMENTS.md, the Patch block patch/elements: Ultra Elements by Humpalumps, MIT). They
 * are drawn by the runtime under vfx/elements/ and, like any spell, only when it can make them now (`canMake`): cold,
 * too slow at this tier, reduced motion or a headset, and the draw keeps to the built eight.
 */
import type { PieceKind } from "../../../core/types";
import type { ElementSpellId } from "../elements/looks";
import type { VfxArmy } from "../wiring";

/** The spells built in the library itself (spells/library.ts), each with its own sounds. */
export const SPELL_IDS = ["lance", "unmaking", "storm-bolt", "snare", "fire-portal", "sun-pillar", "frost-line", "glacial-crown"] as const;
export type LibrarySpellId = (typeof SPELL_IDS)[number];

/**
 * The element spells on the casters' pages: each kingdom's Bishop and Queen spells from the creator's table, and
 * Solforiz's Phoenix (its Queen taking a Pawn). The moment spells (the Aegis, Supernova, Blizzard, the Ice Wall, the
 * Aurora Veil and the Knights' and Rooks' flourishes) are not drawn from a page: shared/play/elements-casting.ts.
 */
export const ELEMENT_PAGE_IDS = [
  // Korvenia
  "arcane-barrage", "rift", "portal", "starfall", "singularity", "black-flame",
  // Kwind-09
  "chain-arc", "ball-lightning", "toxic-bloom", "corrosion-cloud", "thunderstrike", "thunderstorm", "plague-swarm", "cyclone",
  // Solforiz
  "fireball", "ember-swarm", "radiant-lance", "lava-geyser", "judgment", "inferno", "solar-flare", "fire-tornado", "phoenix",
  // Aethelgard
  "glacial-spike", "tidal-lance", "geyser", "absolute-zero", "tsunami", "frozen-lightning",
] as const satisfies readonly ElementSpellId[];
export type ElementPageId = (typeof ELEMENT_PAGE_IDS)[number];

/** Every spell the book names. A spell that cannot be made now is skipped when one is drawn. */
export const BOOK_IDS = [...SPELL_IDS, ...ELEMENT_PAGE_IDS] as const;
export type SpellId = LibrarySpellId | ElementPageId;

export function isElementPageId(id: string): id is ElementPageId {
  return (ELEMENT_PAGE_IDS as readonly string[]).includes(id);
}

export interface SpellChoice {
  id: SpellId;
  /** How often it comes up against the others on the page. */
  weight: number;
  /** Only against these ranks (Solforiz's Phoenix: the Queen taking a Pawn). Any rank when not given. */
  victims?: readonly PieceKind[];
}

type Page = readonly SpellChoice[];

/**
 * The pages. Only ranks that cast have one. The eight built spells keep their weights; each element spell comes up
 * about as often as one of them, so a Bishop's page of five or six turns over in a match. Solforiz's Phoenix weighs as
 * much as three of the Queen's other spells: of her captures it is the one most often seen, never twice running.
 */
export const SPELLBOOK: Readonly<Record<VfxArmy, Readonly<Partial<Record<PieceKind, Page>>>>> = {
  empire: {
    b: [{ id: "lance", weight: 3 }, { id: "unmaking", weight: 2 }, { id: "arcane-barrage", weight: 2 }, { id: "rift", weight: 2 }, { id: "portal", weight: 2 }],
    q: [
      { id: "lance", weight: 2 }, { id: "unmaking", weight: 2 }, { id: "snare", weight: 1 },
      { id: "starfall", weight: 2 }, { id: "singularity", weight: 2 }, { id: "black-flame", weight: 2 },
    ],
  },
  kwind: {
    b: [
      { id: "storm-bolt", weight: 3 }, { id: "snare", weight: 1 },
      { id: "chain-arc", weight: 2 }, { id: "ball-lightning", weight: 2 }, { id: "toxic-bloom", weight: 2 }, { id: "corrosion-cloud", weight: 2 },
    ],
    q: [
      { id: "storm-bolt", weight: 2 }, { id: "snare", weight: 2 },
      { id: "thunderstrike", weight: 2 }, { id: "thunderstorm", weight: 2 }, { id: "plague-swarm", weight: 2 }, { id: "cyclone", weight: 2 },
    ],
  },
  sun: {
    b: [
      { id: "sun-pillar", weight: 2 }, { id: "fire-portal", weight: 2 },
      { id: "fireball", weight: 2 }, { id: "ember-swarm", weight: 2 }, { id: "radiant-lance", weight: 2 }, { id: "lava-geyser", weight: 2 },
    ],
    q: [
      { id: "sun-pillar", weight: 2 }, { id: "fire-portal", weight: 2 },
      { id: "judgment", weight: 2 }, { id: "inferno", weight: 2 }, { id: "solar-flare", weight: 2 }, { id: "fire-tornado", weight: 2 },
      { id: "phoenix", weight: 6, victims: ["p"] },
    ],
  },
  ivory: {
    b: [{ id: "frost-line", weight: 3 }, { id: "glacial-crown", weight: 2 }, { id: "glacial-spike", weight: 2 }, { id: "tidal-lance", weight: 2 }, { id: "geyser", weight: 2 }],
    q: [
      { id: "frost-line", weight: 2 }, { id: "glacial-crown", weight: 2 },
      { id: "absolute-zero", weight: 2 }, { id: "tsunami", weight: 2 }, { id: "frozen-lightning", weight: 2 },
    ],
  },
};

/** A 0..1 number from a seed: the same seed always gives the same draw. */
function unit(seed: number): number {
  let t = (seed + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export interface DrawOptions {
  /** The spell this kingdom cast before: not drawn again while the page offers anything else. */
  last?: SpellId | null;
  /** Whether a spell can be made now; every spell when not given. */
  canMake?(id: SpellId): boolean;
  /** The rank being taken, for a choice kept to some ranks (`victims`). A choice so kept is left out when not given. */
  victim?: PieceKind | null;
}

/**
 * The spell this cast gets, or null when the caster has no page or nothing on it can be made yet (the match then
 * plays its plain bolt). `last` is the spell this kingdom cast before: it is not drawn again while the page offers
 * anything else.
 */
export function chooseSpell(army: VfxArmy, caster: PieceKind, seed: number, options: DrawOptions = {}): SpellId | null {
  const page = (SPELLBOOK[army][caster] ?? []).filter((choice) =>
    (choice.victims === undefined || (options.victim != null && choice.victims.includes(options.victim))) && (options.canMake?.(choice.id) ?? true));
  if (page.length === 0) return null;
  const fresh = page.filter((choice) => choice.id !== options.last);
  const from = fresh.length > 0 ? fresh : page;
  const total = from.reduce((sum, choice) => sum + choice.weight, 0);
  let at = unit(seed) * total;
  for (const choice of from) { at -= choice.weight; if (at < 0) return choice.id; }
  return from[from.length - 1].id;
}
