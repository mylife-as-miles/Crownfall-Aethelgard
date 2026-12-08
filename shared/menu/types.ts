// Shared menu contracts contain no browser, renderer, or framework dependencies.
export type Direction = "left" | "right" | "up" | "down";
export type MenuTab = "play" | "settings";
export type MenuScreen = MenuTab | "chapters" | "chronicles" | "replays";
export type PlayCardId = "classic" | "local-duel" | "chapters" | "online-duel";
export type MenuPanel = Exclude<PlayCardId, "chapters"> | "chapter-preview" | null;
export type SettingsCategory = "general" | "controls" | "input" | "video" | "audio" | "credits";

export interface PlayCard {
  id: PlayCardId;
  artwork: "new" | "resume" | "load" | "browse";
  title: string;
  label: string;
  subtitle: string;
  description: string;
  preview: string;
}

export interface ChapterItem {
  id: string;
  title: string;
  imageSrc: string;
  imagePosition: string;
  previewable: boolean;
  locked: boolean;
  /** A Story-mode film this entry plays instead of a preview dialog (shared/menu/opening-film.ts). */
  film?: "prologue";
  subtitle?: string;
  status?: "coming-soon";
}

export interface ModalContent {
  title: string;
  description: string;
  note?: string;
}
