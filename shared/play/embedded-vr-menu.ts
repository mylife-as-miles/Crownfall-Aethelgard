import type { MenuAudioPreferences } from "../menu/audio";
import type { Locale } from "../menu/localization";
import type { SettingsCategory } from "../menu/types";
import type { ViolenceIntensity } from "../menu/violence";
import type { LibraryBookAction } from "../chronicles/encyclopedia/entrance-cues";
import type { LibrarySoundPlace } from "../chronicles/encyclopedia/entrance-sound";
import type { EncyclopediaShelf } from "../chronicles/encyclopedia/types";

// The bridge between the Quest app and the desktop app it projects in the headset (main-game-vr/src/play/
// embedded-original-play.ts loads the desktop app into the Quest page; window.__crownfallVrMenu is this object).
// Types only, plus one dependency-free helper: neither app imports the other's runtime (IWSDK's Three alias must
// never reach the desktop renderer, nor React the Quest app).

export type VrMenuInput = "hands" | "controllers";
export type VrSubtitleSize = "small" | "medium" | "large";

export interface VrMenuPreferences extends MenuAudioPreferences {
  locale: Locale;
  motion: boolean;
  quality: "low" | "medium" | "high";
  showHints: boolean;
  textScale: 100 | 125 | 150;
  panelDistance: 1.2 | 1.5 | 1.8;
  panelHeight: "lower" | "middle" | "higher";
  posture: "seated" | "standing";
  contrast: "standard" | "high";
  violence: ViolenceIntensity;
  subtitles: boolean;
  subtitleSize: VrSubtitleSize;
}

export interface EmbeddedVrMenuSnapshot {
  preferences: VrMenuPreferences;
  saved: boolean;
  input: VrMenuInput;
  playing: boolean;
  paused: boolean;
  /**
   * [chronicles] The Quest app draws the Chronicles Library around the visitor (its doors, its room, its books):
   * the projected reader skips its own doors (their sound still plays, on the desktop app's effects bus, which is the
   * one sounding while the desktop screen is used). Absent or false: the reader plays its own doors, as before.
   */
  immersiveLibrary?: boolean;
}

/** [chronicles] Quest to desktop: what the projected encyclopedia reader shows. */
export type EmbeddedEncyclopediaCommand =
  /** Open the reader at this article (a book taken down in the room). */
  | { readonly open: string }
  /** Open the reader at this shelf's own list (the room's List control). */
  | { readonly list: EncyclopediaShelf }
  /** Close the reader: back to the archive (the room's Return to the Atlas). */
  | { readonly close: true };

/**
 * [chronicles] Quest to desktop: a sound of the room, played on the desktop app's effects bus while the desktop
 * screen is in use (the Quest's own audio is suspended then). `place` is relative to the head, in metres.
 */
export type EmbeddedLibrarySound =
  | { readonly book: LibraryBookAction; readonly place?: LibrarySoundPlace }
  /** A press skipped the room's entrance: what has not begun is cancelled. */
  | { readonly skip: true };

/**
 * [chronicles] Desktop to Quest: a wish of the projected reader for the immersive room. `show`: "Show on the shelf"
 * for this article (search results, chronology rows, the notebook's Recent list): the room turns to the book's
 * section under a short fade, the reader's screen stands aside, and the book stands out of its row, lit and
 * labelled. Checked on the Quest side (embedded-commands.ts `libraryRequestArticle`): an unknown or hidden article
 * does nothing.
 */
export type EmbeddedLibraryRequest = { readonly show: string };

/** What the projected desktop app answers to, registered with `EmbeddedVrMenu.connect`. */
export interface EmbeddedDesktopCommands {
  encyclopedia(command: EmbeddedEncyclopediaCommand): void;
  librarySound?(sound: EmbeddedLibrarySound): void;
}

export interface EmbeddedVrMenu {
  snapshot(): EmbeddedVrMenuSnapshot;
  subscribe(listener: () => void): () => void;
  apply(patch: Partial<VrMenuPreferences>): void;
  retrySave(): void;
  reset(category: SettingsCategory): void;
  navigate(screen: "home" | "play" | "showcase" | "settings"): void;
  command(action: "recenter" | "pause" | "exit"): void;
  /** [game-lessons] Plays a lesson of the Quest app's own screens (its menu, the village), asked for in the desktop Settings. */
  lesson?(id: string): void;
  /**
   * [chronicles] The desktop app registers what it answers to (the Chronicles screen does, while it is mounted); the
   * returned function lets go. Optional: an older Quest page (or a test's stand-in) offers no channel.
   */
  connect?(commands: EmbeddedDesktopCommands): () => void;
  /**
   * [chronicles] The projected reader asks the immersive room for something (`EmbeddedLibraryRequest`). True when the
   * room took it; false (or absent: an older Quest page) and the reader does it itself (the book's shelf in its list).
   */
  library?(request: EmbeddedLibraryRequest): boolean;
}

declare global {
  interface Window {
    __crownfallVrMenu?: EmbeddedVrMenu;
  }
}

/** The Quest side of the command channel: what `EmbeddedVrMenu.connect` hands its commands to. */
export interface EmbeddedCommandChannel {
  /** For `EmbeddedVrMenu.connect`: the latest registration wins; a command waiting for one is delivered to it at once. */
  connect(commands: EmbeddedDesktopCommands): () => void;
  /** Sends to the desktop reader; held (only the latest) until the desktop app has connected. */
  encyclopedia(command: EmbeddedEncyclopediaCommand): void;
  /** Plays on the desktop app's bus; false when nothing connected plays it (the caller plays it itself). */
  librarySound(sound: EmbeddedLibrarySound): boolean;
  /** Something is connected. */
  readonly connected: boolean;
  /** Forgets the connection and anything held (the desktop app was closed). */
  reset(): void;
}

export function createEmbeddedCommandChannel(): EmbeddedCommandChannel {
  let receiver: EmbeddedDesktopCommands | null = null;
  let held: EmbeddedEncyclopediaCommand | null = null;
  return {
    connect(commands) {
      receiver = commands;
      if (held) { const command = held; held = null; commands.encyclopedia(command); }
      return () => { if (receiver === commands) receiver = null; };
    },
    encyclopedia(command) {
      if (receiver) receiver.encyclopedia(command);
      else held = command;
    },
    librarySound(sound) {
      if (!receiver?.librarySound) return false;
      receiver.librarySound(sound);
      return true;
    },
    get connected() { return receiver !== null; },
    reset() { receiver = null; held = null; },
  };
}
