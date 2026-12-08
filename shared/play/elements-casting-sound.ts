/**
 * What each element spell sounds like in the match: no new recordings, each of its moments borrows one of the gambit
 * bank's spell or summon sounds (SPELL_CUE_TAKES, RITE_CUE_TAKES in gambit-sound.ts), chosen for what it is heard as
 * (docs/play/SPELL_LIBRARY.md "How a spell sounds", docs/play/SUMMONS.md). Pure, so the node tests reach it.
 *
 * - `gather` is played by audio.spellGather, timed to crest as the spell leaves the hand, and only a spell's own
 *   gathering can be: null keeps the generic charge, which is fire gathering in the hand (Solforiz's fire keeps it, as
 *   its two built spells do).
 * - `cast` as it leaves the hand, `strike` as its blow lands: any spell or summon cue (audio.cue). Null plays the
 *   generic cast or burst for a page spell, and nothing for a moment (the match's own sounds of a check, a promotion, a
 *   castling or a blow are already there).
 * - `volume`, against the cue's own level: the moments' sounds sit under the match's.
 *
 * A moment spell (the Aegis, the flourishes...) has no gather: `cast` is heard as it is raised, `strike` as it lands or
 * breaks. The Aegis has three sounds of its own here: raised (cast), broken (strike, by a guarded blow or the mate), and
 * none as a check ends: it fades.
 */
import { isRiteCue, isSpellCue } from "./gambit-sound";

export type ElementSoundMoment = "gather" | "cast" | "strike";
export interface ElementSound { gather: string | null; cast: string | null; strike: string | null; volume: number }

const s = (gather: string | null, cast: string | null, strike: string | null, volume = 1): ElementSound => ({ gather, cast, strike, volume });

/** Every one of the 39, by its id. */
export const ELEMENT_SOUNDS: Readonly<Record<string, ElementSound>> = {
  // Korvenia: the occult, the built Lance's and Unmaking's sounds and the shadow army's.
  "arcane-barrage": s("spell.lance.gather", "spell.lance.cast", "spell.lance.strike"),
  rift: s("spell.lance.gather", "spell.unmaking.cast", "spell.unmaking.strike"),
  portal: s("spell.unmaking.gather", "rite.shadow.rise", "rite.shadow.charge"),
  starfall: s("spell.lance.gather", "spell.lance.cast", "rite.phoenix.sunburst"),
  singularity: s("spell.unmaking.gather", "spell.unmaking.cast", "spell.unmaking.strike"),
  "black-flame": s("spell.unmaking.gather", "spell.fire-portal.cast", "spell.fire-portal.strike"),
  // Kwind-09: the arc (the Storm bolt's and the Snare's current) and the undead's rot.
  "chain-arc": s("spell.storm-bolt.gather", "spell.snare.cast", "spell.storm-bolt.strike"),
  "ball-lightning": s("spell.snare.gather", "spell.storm-bolt.cast", "spell.snare.strike"),
  "toxic-bloom": s("spell.unmaking.gather", "rite.shadow.fog", "rite.shadow.burn"),
  "corrosion-cloud": s("spell.unmaking.gather", "rite.shadow.rise", "rite.shadow.burn"),
  thunderstrike: s("spell.storm-bolt.gather", "spell.storm-bolt.cast", "rite.shadow.thunder"),
  thunderstorm: s("spell.snare.gather", "rite.shadow.thunder", "spell.storm-bolt.strike"),
  "plague-swarm": s("spell.snare.gather", "rite.shadow.charge", "rite.undead.rend"),
  cyclone: s("spell.frost-line.gather", "rite.shadow.charge", "rite.wyvern.strike"),
  // Solforiz: fire keeps the generic charge; the built fire spells' roars and blasts, and the phoenix's.
  fireball: s(null, "spell.fire-portal.cast", "spell.fire-portal.strike"),
  "ember-swarm": s(null, "rite.phoenix.dive", "rite.phoenix.ignite"),
  "radiant-lance": s("spell.lance.gather", "spell.lance.cast", "spell.sun-pillar.strike"),
  "lava-geyser": s(null, "rite.undead.rise", "spell.sun-pillar.strike"),
  judgment: s(null, "spell.sun-pillar.cast", "rite.phoenix.sunburst"),
  inferno: s(null, "spell.fire-portal.cast", "spell.sun-pillar.strike"),
  "solar-flare": s(null, "rite.phoenix.dive", "spell.sun-pillar.strike"),
  "fire-tornado": s(null, "rite.phoenix.dive", "spell.fire-portal.strike"),
  phoenix: s(null, "rite.phoenix.cry", "rite.phoenix.ignite"),
  // Aethelgard: the ice spells' wind, crackle and shatter; water has no recording, so it is heard as a rush of air.
  "glacial-spike": s("spell.frost-line.gather", "spell.frost-line.cast", "spell.frost-line.strike"),
  "tidal-lance": s("spell.glacial-crown.gather", "rite.shadow.charge", "rite.wyvern.strike"),
  geyser: s("spell.glacial-crown.gather", "rite.shadow.rise", "rite.wyvern.strike"),
  "absolute-zero": s("spell.glacial-crown.gather", "spell.glacial-crown.cast", "spell.glacial-crown.strike"),
  tsunami: s("spell.frost-line.gather", "rite.shadow.charge", "rite.shadow.strike"),
  "frozen-lightning": s("spell.storm-bolt.gather", "spell.storm-bolt.cast", "spell.frost-line.strike"),
  // The moments.
  aegis: s(null, "spell.snare.gather", "spell.frost-line.strike", 0.6),
  supernova: s(null, "spell.sun-pillar.cast", "rite.shadow.strike", 0.9),
  blizzard: s(null, "spell.frost-line.gather", "spell.glacial-crown.gather", 0.8),
  "ice-wall": s(null, "spell.glacial-crown.cast", "spell.frost-line.cast", 0.8),
  "aurora-veil": s(null, "rite.shadow.rise", null, 0.5),
  "wind-slash": s(null, null, "rite.shadow.charge", 0.6),
  "dust-devils": s(null, "spell.frost-line.gather", null, 0.45),
  upheaval: s(null, null, "rite.undead.rise", 0.8),
  fissure: s(null, null, "rite.shadow.colossus", 0.7),
  meteor: s(null, "rite.phoenix.dive", "rite.shadow.strike", 0.8),
};

/** The bank's cue an element spell borrows for one of its moments, or null for none (the generic one, or silence). */
export function elementSoundCue(spell: string, moment: ElementSoundMoment): string | null {
  return ELEMENT_SOUNDS[spell]?.[moment] ?? null;
}

/** Whether a cue is one the bank has: a gathering must be a spell's own; a cast or a strike a spell's or a summon's. */
export function soundCueExists(cue: string, moment: ElementSoundMoment): boolean {
  return moment === "gather" ? isSpellCue(cue) : isSpellCue(cue) || isRiteCue(cue);
}
