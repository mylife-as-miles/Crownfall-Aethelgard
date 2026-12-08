import type {
  ChapterItem, Direction, MenuPanel, MenuTab,
  ModalContent, PlayCard, SettingsCategory,
} from "./types";

// Both desktop and Quest consume these exact labels, supplied artwork and
// availability states. Change the common content here rather than copying it.
export const PLAY_CARDS = [
  {
    id: "classic",
    artwork: "new",
    title: "CLASSIC",
    label: "Classic",
    subtitle: "Make your opening move.",
    description: "Traditional chess against the computer.",
    preview: "Choose Eclipse or Violet Night, then play against the computer.",
  },
  {
    id: "local-duel",
    artwork: "resume",
    title: "LOCAL DUEL",
    label: "Local Duel",
    subtitle: "Share the board.",
    description: "Two players. One device.",
    preview: "Choose Eclipse or Violet Night, then share one board with another player.",
  },
  {
    id: "chapters",
    artwork: "load",
    title: "CHAPTERS",
    label: "Chapters",
    subtitle: "Choose a chapter.",
    description: "Tactical missions and lasting consequences.",
    preview: "Crownfall's campaign chapters are not connected to this menu.",
  },
  {
    id: "online-duel",
    artwork: "browse",
    title: "ONLINE DUEL",
    label: "Online Duel",
    subtitle: "Unavailable in this build.",
    description: "",
    preview: "Online play is unavailable in this build. No matchmaking service is connected.",
  },
] as const satisfies readonly PlayCard[];
export const NAV_TABS = [
  { id: "play", label: "PLAY", aria: "Play" },
  { id: "settings", label: "SETTINGS", aria: "Settings" },
] as const satisfies readonly { id: MenuTab; label: string; aria: string }[];

export const CHAPTER_COLUMNS = 5;
const artwork = ["new", "resume", "load", "browse"] as const;
const positions = ["42% 50%", "53% 50%", "60% 50%", "42% 50%", "75% 45%", "22% 50%", "15% 50%", "78% 50%", "12% 50%", "84% 50%", "36% 50%", "18% 50%", "62% 50%", "65% 50%"];

// Story mode opens with the Prologue, "The Name They Buried": choosing it plays the
// prologue film (shared/menu/opening-film.ts), drawn in the creator's cines-engine;
// its art is a still from that film. Numbered slots stay locked until shared
// story progress reveals Chapter One's Coming soon overview; dedicated artwork can
// replace the supplied environment placeholders.
export const PROLOGUE_CHAPTER: ChapterItem = Object.freeze({
  id: "prologue",
  title: "Prologue",
  imageSrc: "/assets/chapters/prologue.webp",
  imagePosition: "50% 50%",
  previewable: true,
  locked: false,
  film: "prologue",
});
export const CHAPTERS: readonly ChapterItem[] = [PROLOGUE_CHAPTER, ...Array.from({ length: 14 }, (_, index) => ({
  id: `chapter-${String(index + 1).padStart(2, "0")}`,
  title: `Chapter ${String(index + 1).padStart(2, "0")}`,
  imageSrc: `/assets/environments/card-${artwork[index % artwork.length]}.webp`,
  imagePosition: positions[index],
  previewable: false,
  locked: true,
  ...(index === 0 ? { subtitle: "The Pawn Who Would Not Die" } : {}),
}))];

export function getNextChapter(index: number, direction: Direction, preferredColumn = index % CHAPTER_COLUMNS): number {
  const current = Math.max(0, Math.min(CHAPTERS.length - 1, index));
  const row = Math.floor(current / CHAPTER_COLUMNS);
  if (direction === "left" || direction === "right") {
    const first = row * CHAPTER_COLUMNS;
    const last = Math.min(first + CHAPTER_COLUMNS - 1, CHAPTERS.length - 1);
    return Math.max(first, Math.min(last, current + (direction === "left" ? -1 : 1)));
  }
  const lastRow = Math.floor((CHAPTERS.length - 1) / CHAPTER_COLUMNS);
  const nextRow = Math.max(0, Math.min(lastRow, row + (direction === "up" ? -1 : 1)));
  return Math.min(nextRow * CHAPTER_COLUMNS + preferredColumn, CHAPTERS.length - 1);
}

export const ARENAS = [
  { label: "Arena 01", source: "/assets/environments/card-new.webp", alt: "Luminous ruined landscape with a ferris wheel" },
  { label: "Arena 02", source: "/assets/environments/card-resume.webp", alt: "Blue gateway and floating architecture" },
  { label: "Arena 03", source: "/assets/environments/card-load.webp", alt: "Timber bridges and distant arches" },
  { label: "Arena 04", source: "/assets/environments/card-browse.webp", alt: "Crystal cliffs, dragons and towers" },
];


// The parent uses this order for keyboard/controller and hand-accessible views.
export const SETTINGS_CATEGORIES = ["general", "controls", "input", "video", "audio", "credits"] as const satisfies readonly SettingsCategory[];

export function getModalContent(
  panel: MenuPanel,
  chapter?: Pick<ChapterItem, "title" | "subtitle" | "status"> | null,
): ModalContent {
  const mode = PLAY_CARDS.find((item) => item.id === panel);
  if (mode) return { title: mode.label, description: mode.preview, note: "Menu preview only. No gameplay will start here." };
  if (panel === "chapter-preview" && chapter?.status === "coming-soon") return {
    title: chapter.title,
    description: chapter.subtitle || chapter.title,
    note: "Coming soon",
  };
  if (panel === "chapter-preview" && chapter) return {
    title: chapter.title,
    description: "Chapter gameplay is not connected in this build.",
    note: "This is a chapter-selection preview. Campaign progress and unlocks are not recorded.",
  };
  return { title: "Crownfall", description: "" };
}
