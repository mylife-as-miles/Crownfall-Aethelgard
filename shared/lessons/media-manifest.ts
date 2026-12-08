/**
 * The lessons' demonstration media, as data: for every step, whether its picture was recorded from the game's own screen
 * (a clip and its poster) or drawn in code, the file's name in web/src/assets/lessons-media, what it shows (alt) and
 * where the action is in the frame. No asset is imported here, so a build that needs only the posters (the Quest plate:
 * media-poster.ts) or nothing at all never pulls the clips in. shared/lessons/media.ts resolves the files.
 */

/** How a step's media was made: recorded from the game's own screen, or drawn in code. */
export type LessonMediaKind = "clip" | "drawn";

export interface LessonMediaEntry {
  readonly kind: LessonMediaKind;
  /** The file's name in web/src/assets/lessons-media (without extension). */
  readonly file: string;
  readonly alt: string;
  readonly focus?: readonly [number, number];
}

const clip = (file: string, alt: string, focus?: readonly [number, number]): LessonMediaEntry => Object.freeze({ kind: "clip", file, alt, ...(focus ? { focus } : {}) });
const drawn = (file: string, alt: string, focus?: readonly [number, number]): LessonMediaEntry => Object.freeze({ kind: "drawn", file, alt, ...(focus ? { focus } : {}) });

/** Every step's media, by `<lesson>.<step>`. A step missing here has none. */
export const LESSON_MEDIA: Readonly<Record<string, LessonMediaEntry>> = Object.freeze({
  "welcome.home": clip("welcome-home", "The pointer presses Home in the menu's top bar.", [0.3, 0.12]),
  "welcome.legacy": drawn("welcome-legacy", "A drawn plate: the My Legacy tile lit, with a crowned shield, and the pointer resting on it.", [0.35, 0.5]),
  "welcome.play": clip("welcome-play", "The pointer presses Play in the menu's top bar, and the Play page opens.", [0.4, 0.12]),
  "welcome.settings": clip("welcome-settings", "The pointer presses Settings in the menu's top bar, and the Settings tiles appear.", [0.6, 0.12]),
  "welcome.lessons": clip("settings-general", "In Settings, the pointer presses General, where the Lessons list is.", [0.3, 0.45]),

  "ealdholt.time": drawn("ealdholt-time", "A drawn plate: under Time, a finger picks a faster speed for the day.", [0.5, 0.45]),
  "ealdholt.weather": drawn("ealdholt-weather", "A drawn plate: under Sky, a finger picks clear, rain or a storm.", [0.5, 0.45]),
  "ealdholt.follow": drawn("ealdholt-follow", "A drawn plate: with Watch lit, one villager is ringed in light and followed along their path.", [0.55, 0.6]),
  "ealdholt.overview": drawn("ealdholt-overview", "A drawn plate: Views is open and a finger chooses Overview.", [0.7, 0.5]),
  "ealdholt.eagle": drawn("ealdholt-eagle", "A drawn plate: the G key sends the view up as the eagle, and G again brings it back.", [0.5, 0.45]),
  "ealdholt.map": drawn("ealdholt-map", "A drawn plate: the M key opens the large map of the land.", [0.55, 0.5]),
  "ealdholt.tray": drawn("ealdholt-tray", "A drawn plate: the tray floats beside an open hand, and a fingertip touches Views.", [0.6, 0.5]),
  "ealdholt.eagle-seat": drawn("ealdholt-eagle-seat", "A drawn plate: a fingertip touches Eagle on the near-hand tray.", [0.7, 0.45]),
  "ealdholt.perch": drawn("ealdholt-perch", "A drawn plate: five perches across the land, and a fingertip picks the temple.", [0.5, 0.5]),
  "ealdholt.teleport": drawn("ealdholt-teleport", "A drawn plate: with Walk lit, a pinch aims a gold arc at a ring on the ground.", [0.55, 0.6]),
  "ealdholt.comfort": drawn("ealdholt-comfort", "A drawn plate: a turn darkens the edges of the view; Vignette is lit beside Snap turn.", [0.5, 0.5]),

  "play-setup.field": clip("setup-field", "The pointer picks a battlefield in the setup.", [0.5, 0.4]),
  "play-setup.clock": clip("setup-clock", "The pointer picks a clock for the match.", [0.5, 0.5]),
  "play-setup.computer": clip("setup-computer", "The pointer picks the computer's strength.", [0.5, 0.5]),
  "play-setup.rival": clip("setup-rival", "The pointer picks the opponent's kingdom.", [0.5, 0.5]),
  "play-setup.armies": clip("setup-armies", "The pointer picks each player's kingdom for a Local Duel.", [0.5, 0.5]),
  "play-setup.start": clip("setup-start", "The pointer presses Start match.", [0.7, 0.85]),

  "match.view": clip("match-view", "The pointer drags across the battlefield, and the view turns one way, then back.", [0.5, 0.5]),
  "match.move": clip("match-move", "A pawn is picked up and set down on an enemy pawn, and their duel begins.", [0.5, 0.55]),
  "match.flip": clip("match-flip", "The F key flips the board to the other side.", [0.5, 0.5]),
  "match.pause": clip("match-pause", "The Esc key opens the pause menu.", [0.5, 0.5]),
  "match.replays": clip("match-replays", "In the pause menu, the pointer presses Resume and the match goes on.", [0.5, 0.5]),

  "chapters.prologue": clip("chapters-browse", "The pointer moves along the chapters.", [0.5, 0.5]),
  "chapters.back": clip("chapters-back", "The pointer presses Back to leave Chapters.", [0.1, 0.1]),

  "chronicles.eras": clip("chronicles-eras", "The pointer turns Chronicles to another era, The Interregnum.", [0.4, 0.15]),
  "chronicles.record": clip("chronicles-record", "On the era's timeline, the pointer opens a record.", [0.3, 0.85]),
  "chronicles.back": clip("chronicles-back", "The pointer presses Back to leave Chronicles.", [0.1, 0.1]),

  "showcase.choose": clip("showcase-choose", "The pointer moves along the Showcase choices.", [0.5, 0.5]),
  "showcase.open": clip("showcase-open", "The pointer opens Arenas in Showcase.", [0.5, 0.5]),

  "settings.general": clip("settings-general", "The pointer presses the General tile in Settings.", [0.3, 0.45]),
  "settings.language": clip("settings-language", "The pointer changes the menu's language in Settings.", [0.5, 0.5]),
  "settings.back": clip("settings-back", "The pointer presses Back to leave Settings.", [0.1, 0.1]),

  "mixed-reality.enter": drawn("mr-enter", "A drawn plate: in the outline of a room, a pinch on Mixed Reality.", [0.5, 0.55]),
  "mixed-reality.table": drawn("mr-table", "A drawn plate: a hand points at a real table, outlined in light.", [0.5, 0.6]),
  "mixed-reality.place": drawn("mr-place", "A drawn plate: a pinch sets the board down on the table.", [0.5, 0.6]),

  "hand-menu.palm": drawn("hands-palm", "A drawn plate: a palm turned up opens the hand menu above it.", [0.5, 0.5]),
  "hand-menu.choose": drawn("hands-choose", "A drawn plate: a fingertip pokes a choice on the hand menu.", [0.5, 0.5]),
  "hand-menu.close": drawn("hands-close", "A drawn plate: the palm turns away and the hand menu closes.", [0.5, 0.5]),

  "online-duel.create": drawn("online-create", "A drawn plate: a door to a new room, and the pointer on its button.", [0.5, 0.6]),
  "online-duel.share": drawn("online-share", "A drawn plate: the room's code, shown large to tell a friend.", [0.5, 0.5]),
  "online-duel.join": drawn("online-join", "A drawn plate: the code typed in, a tick on the join button, and the board ready.", [0.5, 0.55]),
});
