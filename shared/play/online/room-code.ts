/**
 * Room codes for online duels: five letters a player can read out across a room or over a call, and type on a large
 * keypad in the headset.
 *
 * The alphabet is thirteen consonants. Left out: every vowel (so no code spells a word), and the letters that are
 * mistaken for a digit or for each other on a screen or a painted panel: B (8), D (0), G (6), I and L (1), O and Q (0),
 * S (5), Z (2), U and V (each other). What is left has one spoken name each (cee, eff, aitch, jay, kay, em, en, pee, ar,
 * tee, double-u, ex, why). Five of them make 371,293 codes: plenty for rooms that live minutes, and a stray guess at a
 * live room is unlikely (the host still sees who joins and the room takes one guest).
 */

export const ROOM_CODE_ALPHABET = "CFHJKMNPRTWXY";
export const ROOM_CODE_LENGTH = 5;

/** A fresh code. `random` returns [0, 1) (Math.random by default; tests pass a seeded one). */
export function createRoomCode(random: () => number = Math.random): string {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) code += ROOM_CODE_ALPHABET[Math.min(ROOM_CODE_ALPHABET.length - 1, Math.floor(random() * ROOM_CODE_ALPHABET.length))];
  return code;
}

/**
 * What the player typed, as a code: upper case, with everything a code cannot hold (spaces, dashes, vowels, digits)
 * dropped, and cut at five letters. The result can be shorter than a whole code (a code being typed).
 */
export function normalizeRoomCode(input: string): string {
  let out = "";
  for (const char of input.toUpperCase()) {
    if (ROOM_CODE_ALPHABET.includes(char)) out += char;
    if (out.length === ROOM_CODE_LENGTH) break;
  }
  return out;
}

export function isRoomCode(value: unknown): value is string {
  return typeof value === "string" && value.length === ROOM_CODE_LENGTH && [...value].every(char => ROOM_CODE_ALPHABET.includes(char));
}

/** The code as it is shown large and read out: letters spaced, so each one is seen and said on its own. */
export function spacedRoomCode(code: string): string {
  return [...code].join(" ");
}
