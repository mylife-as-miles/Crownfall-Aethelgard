// The Knight's Harrow's narration (web/src/assets/audio/knights/<locale>/<line>.mp3): George, as the First Lesson's is
// (../tutorial/PROVENANCE.md). Written by ../tutorial/tools/make-voice.py --set knights from the takes that passed their
// check; a line is listed in its language as soon as it passes, and the lesson falls back line by line to English, then
// to the caption alone.
import type { Locale } from "../../../../../shared/menu/localization";
import type { KnightLineId } from "../../../../../shared/play/tutorial/lines";

export const KNIGHT_VOICE: Partial<Record<Locale, Partial<Readonly<Record<KnightLineId, string>>>>> = {
  "en": {
    "knightWelcome": new URL("./en/knightWelcome.mp3", import.meta.url).href,
    "knightLeap": new URL("./en/knightLeap.mp3", import.meta.url).href,
    "knightBite": new URL("./en/knightBite.mp3", import.meta.url).href,
    "knightFork": new URL("./en/knightFork.mp3", import.meta.url).href,
    "knightQueen": new URL("./en/knightQueen.mp3", import.meta.url).href,
    "knightCrown": new URL("./en/knightCrown.mp3", import.meta.url).href,
    "knightGift": new URL("./en/knightGift.mp3", import.meta.url).href,
    "knightStalemate": new URL("./en/knightStalemate.mp3", import.meta.url).href,
    "knightFinale": new URL("./en/knightFinale.mp3", import.meta.url).href,
  },
  "es": {
    "knightWelcome": new URL("./es/knightWelcome.mp3", import.meta.url).href,
    "knightLeap": new URL("./es/knightLeap.mp3", import.meta.url).href,
    "knightBite": new URL("./es/knightBite.mp3", import.meta.url).href,
    "knightFork": new URL("./es/knightFork.mp3", import.meta.url).href,
    "knightQueen": new URL("./es/knightQueen.mp3", import.meta.url).href,
    "knightCrown": new URL("./es/knightCrown.mp3", import.meta.url).href,
    "knightGift": new URL("./es/knightGift.mp3", import.meta.url).href,
    "knightStalemate": new URL("./es/knightStalemate.mp3", import.meta.url).href,
    "knightFinale": new URL("./es/knightFinale.mp3", import.meta.url).href,
  },
  "fr": {
    "knightWelcome": new URL("./fr/knightWelcome.mp3", import.meta.url).href,
    "knightLeap": new URL("./fr/knightLeap.mp3", import.meta.url).href,
    "knightBite": new URL("./fr/knightBite.mp3", import.meta.url).href,
    "knightFork": new URL("./fr/knightFork.mp3", import.meta.url).href,
    "knightQueen": new URL("./fr/knightQueen.mp3", import.meta.url).href,
    "knightCrown": new URL("./fr/knightCrown.mp3", import.meta.url).href,
    "knightGift": new URL("./fr/knightGift.mp3", import.meta.url).href,
    "knightStalemate": new URL("./fr/knightStalemate.mp3", import.meta.url).href,
    "knightFinale": new URL("./fr/knightFinale.mp3", import.meta.url).href,
  },
  "zh-CN": {
    "knightWelcome": new URL("./zh-CN/knightWelcome.mp3", import.meta.url).href,
    "knightLeap": new URL("./zh-CN/knightLeap.mp3", import.meta.url).href,
    "knightBite": new URL("./zh-CN/knightBite.mp3", import.meta.url).href,
    "knightFork": new URL("./zh-CN/knightFork.mp3", import.meta.url).href,
    "knightQueen": new URL("./zh-CN/knightQueen.mp3", import.meta.url).href,
    "knightCrown": new URL("./zh-CN/knightCrown.mp3", import.meta.url).href,
    "knightGift": new URL("./zh-CN/knightGift.mp3", import.meta.url).href,
    "knightStalemate": new URL("./zh-CN/knightStalemate.mp3", import.meta.url).href,
    "knightFinale": new URL("./zh-CN/knightFinale.mp3", import.meta.url).href,
  },
  "ja": {
    "knightWelcome": new URL("./ja/knightWelcome.mp3", import.meta.url).href,
    "knightLeap": new URL("./ja/knightLeap.mp3", import.meta.url).href,
    "knightBite": new URL("./ja/knightBite.mp3", import.meta.url).href,
    "knightFork": new URL("./ja/knightFork.mp3", import.meta.url).href,
    "knightQueen": new URL("./ja/knightQueen.mp3", import.meta.url).href,
    "knightCrown": new URL("./ja/knightCrown.mp3", import.meta.url).href,
    "knightGift": new URL("./ja/knightGift.mp3", import.meta.url).href,
    "knightStalemate": new URL("./ja/knightStalemate.mp3", import.meta.url).href,
    "knightFinale": new URL("./ja/knightFinale.mp3", import.meta.url).href,
  },
  "pcm": {
    "knightWelcome": new URL("./pcm/knightWelcome.mp3", import.meta.url).href,
    "knightLeap": new URL("./pcm/knightLeap.mp3", import.meta.url).href,
    "knightBite": new URL("./pcm/knightBite.mp3", import.meta.url).href,
    "knightFork": new URL("./pcm/knightFork.mp3", import.meta.url).href,
    "knightQueen": new URL("./pcm/knightQueen.mp3", import.meta.url).href,
    "knightCrown": new URL("./pcm/knightCrown.mp3", import.meta.url).href,
    "knightGift": new URL("./pcm/knightGift.mp3", import.meta.url).href,
    "knightStalemate": new URL("./pcm/knightStalemate.mp3", import.meta.url).href,
    "knightFinale": new URL("./pcm/knightFinale.mp3", import.meta.url).href,
  },
};
