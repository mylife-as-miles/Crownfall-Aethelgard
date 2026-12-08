/**
 * George, for the lessons: each step's line in the player's language where it was voiced and passed its check, else in
 * English under the player's own captions (the First Lesson's rule, shared/play/tutorial/support.ts narrationLocale, line
 * by line), else no voice at all: the caption alone, given the time it would take to say, so the lesson keeps its pace.
 */
import type { Locale } from "../../../shared/menu/localization";
import { LESSONS_VOICE } from "../../../web/src/assets/audio/lessons";

export type NarrationVoice = "own" | "english" | "none";

/** Which recording a line is heard in, for `locale`. */
export function narrationFor(key: string, locale: Locale, voice = LESSONS_VOICE): { url: string | null; voice: NarrationVoice } {
  const own = voice[locale]?.[key];
  if (own) return { url: own, voice: "own" };
  const english = voice.en?.[key];
  return english ? { url: english, voice: "english" } : { url: null, voice: "none" };
}

/** Seconds a caption alone stays "spoken": about as long as reading it aloud. */
export function captionSeconds(text: string): number { return Math.max(2.2, text.length * 0.06); }

export class LessonNarrator {
  private readonly audio: HTMLAudioElement | null = typeof Audio === "undefined" ? null : new Audio();
  private until = 0;
  private playing = false;
  private volume = 1;

  constructor(private readonly onEnd: () => void) {
    if (!this.audio) return;
    this.audio.preload = "auto";
    this.audio.addEventListener("ended", () => { this.playing = false; this.onEnd(); });
    this.audio.addEventListener("error", () => { this.playing = false; this.until = performance.now() / 1000 + 2; });
  }

  setVolume(volume: number): void { this.volume = Math.max(0, Math.min(1, volume)); if (this.audio) this.audio.volume = this.volume; }

  /** Speaks `key` (its caption `text` in `locale`); returns which voice is heard. */
  speak(key: string, text: string, locale: Locale): NarrationVoice {
    const { url, voice } = narrationFor(key, locale);
    this.until = performance.now() / 1000 + captionSeconds(text);
    if (!url || !this.audio || this.volume <= 0) { this.stopAudio(); return url ? voice : "none"; }
    this.audio.src = url;
    this.audio.volume = this.volume;
    this.playing = true;
    this.until = Infinity;
    void this.audio.play().catch(() => { this.playing = false; this.until = performance.now() / 1000 + captionSeconds(text); });
    return voice;
  }

  /** Whether the line is still being said (or its caption still being given its time). */
  get speaking(): boolean { return this.playing ? !this.audio!.ended : performance.now() / 1000 < this.until; }

  stop(): void { this.stopAudio(); this.until = 0; }

  private stopAudio(): void { this.playing = false; if (this.audio && !this.audio.paused) this.audio.pause(); }

  dispose(): void { this.stop(); this.audio?.removeAttribute("src"); }
}
