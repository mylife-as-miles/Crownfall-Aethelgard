// The lessons' demonstration stills only (shared/lessons/media-poster.ts reads this, for the Quest plate, which shows
// posters and never video): a build that imports this and not index.ts carries none of the clips. URLs only. Written by
// the lessons-media tools (make-index); do not edit by hand.

export const LESSON_MEDIA_POSTERS: Readonly<Record<string, string>> = {
  "chapters-back": new URL("./chapters-back.webp", import.meta.url).href,
  "chapters-browse": new URL("./chapters-browse.webp", import.meta.url).href,
  "chronicles-back": new URL("./chronicles-back.webp", import.meta.url).href,
  "chronicles-eras": new URL("./chronicles-eras.webp", import.meta.url).href,
  "chronicles-record": new URL("./chronicles-record.webp", import.meta.url).href,
  "match-flip": new URL("./match-flip.webp", import.meta.url).href,
  "match-move": new URL("./match-move.webp", import.meta.url).href,
  "match-pause": new URL("./match-pause.webp", import.meta.url).href,
  "match-replays": new URL("./match-replays.webp", import.meta.url).href,
  "match-view": new URL("./match-view.webp", import.meta.url).href,
  "online-create": new URL("./online-create.webp", import.meta.url).href,
  "online-join": new URL("./online-join.webp", import.meta.url).href,
  "online-share": new URL("./online-share.webp", import.meta.url).href,
  "settings-back": new URL("./settings-back.webp", import.meta.url).href,
  "settings-general": new URL("./settings-general.webp", import.meta.url).href,
  "settings-language": new URL("./settings-language.webp", import.meta.url).href,
  "setup-armies": new URL("./setup-armies.webp", import.meta.url).href,
  "setup-clock": new URL("./setup-clock.webp", import.meta.url).href,
  "setup-computer": new URL("./setup-computer.webp", import.meta.url).href,
  "setup-field": new URL("./setup-field.webp", import.meta.url).href,
  "setup-rival": new URL("./setup-rival.webp", import.meta.url).href,
  "setup-start": new URL("./setup-start.webp", import.meta.url).href,
  "showcase-choose": new URL("./showcase-choose.webp", import.meta.url).href,
  "showcase-open": new URL("./showcase-open.webp", import.meta.url).href,
  "welcome-home": new URL("./welcome-home.webp", import.meta.url).href,
  "welcome-play": new URL("./welcome-play.webp", import.meta.url).href,
  "welcome-settings": new URL("./welcome-settings.webp", import.meta.url).href,
};
