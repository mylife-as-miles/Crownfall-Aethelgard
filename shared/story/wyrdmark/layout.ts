// SPDX-License-Identifier: MIT
// WYRDMARK LAYOUT CONTRACT
// One coordinate system for the burial grounds, the cathedral and the under-cathedral. Both zone
// builders (zones/cathedral, zones/graveyard) read their measurements from here so the two line up.
// Change a value here only through the foundation owner; a change moves both zones.
//
//   Units: metres. +Y is up.
//   +X is EAST (towards the altar). -X is WEST (out of the west door, down the burial road).
//   +Z is SOUTH. -Z is NORTH. Looking east down the nave, north is on the left.
//   The origin is the centre of the 8x8 board at nave floor level (Y = 0).
//
//   Levels:  Y =   0     nave floor, west door sill, the terrace in front of the west front
//            Y = -11     under-cathedral floor = burial ground at the foot of the retaining wall (the breach sill)
//            the burial ground falls away to the west at YARD.slope (the road rises towards the cathedral)
//
//   Plan (X):  .. -50         burial grounds (graveyard zone; it extends to the south-west, X down to about -260)
//              -50 .. -47.5   retaining wall of the terrace, with the breach        (graveyard builds the wall)
//              -47.5          HAND-OFF PLANE below Y = 0: the under-cathedral east of it is the cathedral zone's
//              -50 .. -37     terrace paving at Y = 0 (graveyard), under-cathedral hall below it (cathedral)
//              -37            WEST FRONT PLANE: outer face of the west wall. The graveyard zone builds everything west
//                             of it (portal, galleries, gables, towers, buttresses) and everything above the eaves that
//                             only the outside sees (roofs, spires, flying buttresses). The cathedral zone builds the
//                             wall itself X[-37,-34] with the door leaves and the rose (tracery and glass, both faces).
//              -34            inner face of the west wall
//              -34 .. 54      nave, 8 bays of 11 m, ending in a flat east wall X[54,56] with the east rose window
//
//   Ownership in one line: graveyard = X < -47.5 below the terrace, X < -37 above it, plus roofs and exterior
//   dressing of the shell; cathedral = the shell's walls and everything inside, and the under-cathedral.
//
// The interior is larger than a real cathedral because the board fixes it: 8 squares of 2.4 m, pews either
// side, piers 3.2 m across. The exterior target shows a narrower nave bay between its towers; the compromise
// is recorded at FRONT below.

export const SQ = 2.2;                       // one board square (the brief allows 2.2 to 2.6)
export const BOARD_HALF = SQ * 4;            // 8.8
export const BOARD_TOP = 0.3;                // the risen board stands proud of the nave floor
export const SLAB_THICK = 0.46;
export const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;

/** Centre of a square on the board top. Files run across the nave (a at the north), ranks 1-8 run west to east. */
export function squareCentre(file: number, rank: number): { x: number; y: number; z: number } {
  return { x: -BOARD_HALF + (rank + 0.5) * SQ, y: BOARD_TOP, z: -BOARD_HALF + (file + 0.5) * SQ };
}
export function squareName(file: number, rank: number): string { return `${FILES[file]}${rank + 1}`; }
/** Black squares are the ones where file + rank is even (a1 is dark, and so is e5, the altar stone). */
export function squareIsDark(file: number, rank: number): boolean { return (file + rank) % 2 === 0; }

/** The nave: footprint and heights. */
export const NAVE = {
  bay: 11,
  pierX: [-23, -12, -1, 10, 21, 32, 43] as readonly number[],
  pierZ: 16.6,            // pier centre line, north and south
  pierR: 1.6,
  westIn: -34,            // inner face of the west wall
  westOut: -37,           // outer face of the west wall: the west front plane
  eastIn: 54,             // inner face of the flat east wall (the interior target has a rose window here, no apse)
  eastOut: 56,            // outer face of the east wall: the building ends here
  /** @deprecated The apse was removed when the interior target changed. Kept so older zone code still compiles: use eastIn / eastOut. */
  apseX: 43,
  /** @deprecated see apseX */
  apseR: 15.6,
  /** @deprecated see apseX */
  apseSides: 7,
  wallT: 2.0,             // arcade wall thickness above the piers
  aisleWallZ: 27.2,       // inner face of the aisle wall
  aisleWallT: 1.8,        // so the building's flanks are at Z = +-29
  capY: 16,               // underside of the pier capital
  capTop: 17.1,           // arcade springing
  arcadeApex: 23.7,
  stringY: 24.5,
  triforiumTop: 28.6,     // vault springing
  clerestorySill: 29.8,
  crownY: 45,             // nave vault crown (inside)
  eavesY: 46,             // top of the clerestory walls: the nave roof starts here
  aisleCrownY: 23,
  aisleEavesY: 25,        // top of the aisle walls
  roofRidgeY: 58,
} as const;
/** Half width of the building at the aisle walls' outer faces. */
export const FLANK_Z = NAVE.aisleWallZ + NAVE.aisleWallT;     // 29

/** The west front: the only openings that go through the west wall, so both zones see the same door and rose.
 *  COMPROMISE (targets disagree): ext_hero shows a screen facade about 67 m wide whose central bay is only about
 *  15 m wide, with slender turrets; int_hero needs a 33 m nave. They are not reconciled: the exterior is a screen
 *  the graveyard zone builds in front of this wall, and only the door and the rose are shared. Every other window
 *  on the exterior front is blind. The lancet gallery under the rose (Y 29..33 outside) is blind too. */
export const FRONT = {
  x: NAVE.westOut,
  /** West door: a rectangular opening, two leaves, sill at Y = 0, centred on Z = 0. Solid wall (tympanum) above the lintel. */
  doorHalfZ: 3.4, doorH: 7.6,
  /** Rose window: centre and glazed radius of the round opening; mouldings may reach roseOuterR. The cathedral
   *  zone builds its tracery and glass at X = -35.5 (lit face east, dark face west). */
  roseY: 38.5, roseR: 5.5, roseOuterR: 6.3,
  /** Exterior masses must not block the aisle or clerestory windows: nothing may stand against the flanks
   *  (|Z| 29..31) east of X = -37, and nothing over the aisles below aisleEavesY or over the nave below eavesY. */
  clearFlankZ: 31,
} as const;

/** The shell's outer envelope, for the roofs, buttresses and flank dressing the graveyard zone adds.
 *  Bays are 11 m; bay boundaries (pier and buttress positions) are at X = -34, -23, -12, -1, 10, 21, 32, 43, 54. */
export const ENVELOPE = {
  flankZ: 29,                   // outer face of the aisle walls
  aisleEavesY: 25,              // top of the aisle walls
  clerestoryZ: 17.2,            // outer face of the clerestory walls
  eavesY: 46,                   // top of the clerestory walls: the nave roof springs here
  ridgeY: 58,                   // suggested nave ridge
  /** Aisle windows, one centred in each bay: width, sill, springing (apex about 17.6). */
  aisleWindow: { w: 4.6, sill: 6.2, spring: 13.6 },
  /** Clerestory windows, one centred in each bay (apex about 40.7). */
  clerestoryWindow: { w: 6.2, sill: 29.8, spring: 35.2 },
  /** East end: a flat wall, outer face X = 56, across the nave and both aisles (Z -29 .. 29), with a rose window
   *  (centre Y 24, radius 6.3) on the axis and one aisle window each side. Roofs run from the west front to here. */
  eastOutX: 56,
  /** @deprecated the apse is gone; use eastOutX */
  apseOuterR: 17.4,
} as const;

/** The west end of the nave. From the west door (Y = 0, under the west gallery) steps go down to a sunken
 *  landing; from the landing a stair climbs to the board's west edge on the north half, and on the south half
 *  the floor is torn open: the drop into the under-cathedral. North of the stair a balustraded well holds the
 *  long stair that comes up from the under-cathedral (E1). */
export const WEST = {
  tribuneX1: -26, tribuneY: 5.4,                 // west gallery over the door: X[westIn, tribuneX1], floor at tribuneY
  doorFloorX1: -27,                              // floor at Y = 0 from the west wall to here
  landingY: -2.0, steps: 12, stepRise: 2.0 / 12, stepRun: 0.36,
  landingX0: -22.68, landingX1: -13.12, landingHalfZ: BOARD_HALF + 0.8,   // sunken landing, 12 steps below the nave floor
  stairZ0: -(BOARD_HALF + 0.8), stairZ1: 0.6,     // the stair up to the board: north half
  dropZ0: 0.6, dropZ1: BOARD_HALF + 0.8,          // the drop: X[landingX1, -BOARD_HALF], open to the under-cathedral
  /** E1: the long stair from the under-cathedral. It runs along X in a well north of the board, top step at wellX1. */
  wellZ0: -13.7, wellZ1: -9.9, wellX0: -17.2, wellX1: -9.2, cryptRise: 11 / 66, cryptRun: 0.34,
} as const;

/** The east end: checker paving runs on from the board to the altar steps, then the dais, the altar, the reredos. */
export const ALTAR = {
  /** Static checker paving (same module as the board) from rank 8 to the steps: `pavingRanks` more rows. */
  pavingRanks: 11,
  stepsX0: BOARD_HALF + 11 * SQ + 0.2, stepRun: 0.42, stepRise: 0.17, steps: 10,
  daisY: 1.7, daisHalfZ: 13.4, stepsHalfZ: 9.4,
  altarX: 41, altarHalfZ: 4.2, altarH: 3.1, altarHalfX: 1.5,
  reredosX: 51.6, reredosH: 12.6,
  /** East rose window: centre height and glazed radius, on the axis, in the east wall. */
  roseY: 24, roseR: 6.3,
} as const;
export const DAIS_X = ALTAR.stepsX0 + ALTAR.stepRun * ALTAR.steps;

/** The under-cathedral: one hall under the terrace and the west half of the nave. */
export const UNDER = {
  floorY: -11, ceilY: -1.1,
  x0: -47.5,                    // inner face of the retaining wall: the hand-off plane
  x1: 47,                       // east end: under the altar, so the bell can answer from below it
  halfZ: FLANK_Z,
} as const;
export const CRYPT_STEPS = 66;         // 66 steps of 0.1667 from Y = -11 to the nave floor; the stair foot is at X = -31.6

/** The terrace, its retaining wall and the breach. The graveyard zone builds the wall, the terrace paving and
 *  everything west; the cathedral zone keeps the under-cathedral open and dark behind the breach. */
export const YARD = {
  wallOutX: -50,                    // outer face of the retaining wall: the burial ground starts here
  wallInX: -47.5,                   // inner face = UNDER.x0
  wallTopY: 1.0,                    // parapet height above the terrace (broken in places)
  /** The breach: a ragged opening through the retaining wall, sill at UNDER.floorY, about 8 m wide and 8.5 m high,
   *  the wall crest above it collapsed to about Y = -1. The road walks straight in. */
  breachZ0: -6, breachZ1: 2, breachH: 8.5,
  /** Burial ground level at the foot of the wall, and its gentle fall away from the cathedral (about 0.8 m over 115 m). */
  groundY: -11, slope: 0.007,
} as const;
/** Where the road meets the cathedral: the breach mouth. The west door is 11 m above it, on the terrace. */
export const ROAD_END = { x: YARD.wallOutX, y: UNDER.floorY, z: (YARD.breachZ0 + YARD.breachZ1) / 2 } as const;

/** Sky and key light: NIGHT. The moon is the one cool key of both zones. `keyDir` is the unit vector pointing AT
 *  the moon: 3 degrees north of east, 24 degrees up. It was chosen so that moonlight comes through the east rose
 *  window and rakes west down the board (the interior's focal shaft); outside, the same moon stands above and
 *  behind the cathedral as seen from the burial road, rim-lighting the spires. One value for both zones: ask the
 *  foundation owner before moving it, because the interior shaft depends on its azimuth staying within about
 *  5 degrees of due east. The light bakes use these values for the night sky's fill. */
export const SKY = {
  night: true,
  keyDir: [0.9123, 0.4067, -0.0478] as readonly [number, number, number],
  /** Moon phase, 0 = new, 0.5 = full. A little past full: bright enough to key the scene. */
  moonPhase: 0.56,
  /** Radiance of the night sky at the zenith in scene units (the overcast day this replaced was 1.0). */
  zenith: 0.1,
  /** Horizon radiance relative to the zenith. */
  horizon: 0.7,
  /** Extra brightness towards the moon (thin cloud lit from behind). */
  glow: 2.2,
  tint: [0.62, 0.76, 1.0] as readonly [number, number, number],
} as const;

/** Stable names of the cathedral zone's objects the script needs (the graveyard zone exports its own list).
 *  The hand-over doc says what each one is. */
export const NAMED = {
  board: "wyrdmark.board",                       // 64 slabs named wyrdmark.board.<a1..h8>
  altarStone: "wyrdmark.board.e5",
  pews: "wyrdmark.nave.pews",                    // merged mesh; userData.pews lists every pew
  stairs: "wyrdmark.nave.stairs",                // E1: the under-cathedral stair
  pinPier: "wyrdmark.nave.pier.pin",             // F1
  flames: "wyrdmark.nave.flames",                // F4
  altar: "wyrdmark.nave.altar",
  doors: "wyrdmark.nave.westDoors",
  drop: "wyrdmark.under.drop",                   // C4.3: where she lands in the under-cathedral
} as const;
