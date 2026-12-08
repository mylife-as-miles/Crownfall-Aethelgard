// The lessons' demonstration media (shared/lessons/media.ts reads this): a muted WebM clip and its WebP poster per
// recorded step, or a WebP plate drawn in code, as PROVENANCE.md records. URLs only: nothing loads until a lesson card
// or a codex entry asks for it. Written by the lessons-media tools (make-index); do not edit by hand.

export interface LessonMediaFiles { readonly video?: string; readonly poster: string }

export const LESSON_MEDIA_FILES: Readonly<Record<string, LessonMediaFiles>> = {
  "chapters-back": { video: new URL("./chapters-back.webm", import.meta.url).href, poster: new URL("./chapters-back.webp", import.meta.url).href },
  "chapters-browse": { video: new URL("./chapters-browse.webm", import.meta.url).href, poster: new URL("./chapters-browse.webp", import.meta.url).href },
  "chronicles-back": { video: new URL("./chronicles-back.webm", import.meta.url).href, poster: new URL("./chronicles-back.webp", import.meta.url).href },
  "chronicles-eras": { video: new URL("./chronicles-eras.webm", import.meta.url).href, poster: new URL("./chronicles-eras.webp", import.meta.url).href },
  "chronicles-record": { video: new URL("./chronicles-record.webm", import.meta.url).href, poster: new URL("./chronicles-record.webp", import.meta.url).href },
  "ealdholt-eagle": { poster: new URL("./ealdholt-eagle.webp", import.meta.url).href },
  "ealdholt-follow": { poster: new URL("./ealdholt-follow.webp", import.meta.url).href },
  "ealdholt-map": { poster: new URL("./ealdholt-map.webp", import.meta.url).href },
  "ealdholt-overview": { poster: new URL("./ealdholt-overview.webp", import.meta.url).href },
  "ealdholt-time": { poster: new URL("./ealdholt-time.webp", import.meta.url).href },
  "ealdholt-weather": { poster: new URL("./ealdholt-weather.webp", import.meta.url).href },
  "match-flip": { video: new URL("./match-flip.webm", import.meta.url).href, poster: new URL("./match-flip.webp", import.meta.url).href },
  "match-move": { video: new URL("./match-move.webm", import.meta.url).href, poster: new URL("./match-move.webp", import.meta.url).href },
  "match-pause": { video: new URL("./match-pause.webm", import.meta.url).href, poster: new URL("./match-pause.webp", import.meta.url).href },
  "match-replays": { video: new URL("./match-replays.webm", import.meta.url).href, poster: new URL("./match-replays.webp", import.meta.url).href },
  "match-view": { video: new URL("./match-view.webm", import.meta.url).href, poster: new URL("./match-view.webp", import.meta.url).href },
  "online-create": { poster: new URL("./online-create.webp", import.meta.url).href },
  "online-join": { poster: new URL("./online-join.webp", import.meta.url).href },
  "online-share": { poster: new URL("./online-share.webp", import.meta.url).href },
  "settings-back": { video: new URL("./settings-back.webm", import.meta.url).href, poster: new URL("./settings-back.webp", import.meta.url).href },
  "settings-general": { video: new URL("./settings-general.webm", import.meta.url).href, poster: new URL("./settings-general.webp", import.meta.url).href },
  "settings-language": { video: new URL("./settings-language.webm", import.meta.url).href, poster: new URL("./settings-language.webp", import.meta.url).href },
  "setup-armies": { video: new URL("./setup-armies.webm", import.meta.url).href, poster: new URL("./setup-armies.webp", import.meta.url).href },
  "setup-clock": { video: new URL("./setup-clock.webm", import.meta.url).href, poster: new URL("./setup-clock.webp", import.meta.url).href },
  "setup-computer": { video: new URL("./setup-computer.webm", import.meta.url).href, poster: new URL("./setup-computer.webp", import.meta.url).href },
  "setup-field": { video: new URL("./setup-field.webm", import.meta.url).href, poster: new URL("./setup-field.webp", import.meta.url).href },
  "setup-rival": { video: new URL("./setup-rival.webm", import.meta.url).href, poster: new URL("./setup-rival.webp", import.meta.url).href },
  "setup-start": { video: new URL("./setup-start.webm", import.meta.url).href, poster: new URL("./setup-start.webp", import.meta.url).href },
  "showcase-choose": { video: new URL("./showcase-choose.webm", import.meta.url).href, poster: new URL("./showcase-choose.webp", import.meta.url).href },
  "showcase-open": { video: new URL("./showcase-open.webm", import.meta.url).href, poster: new URL("./showcase-open.webp", import.meta.url).href },
  "welcome-home": { video: new URL("./welcome-home.webm", import.meta.url).href, poster: new URL("./welcome-home.webp", import.meta.url).href },
  "welcome-legacy": { poster: new URL("./welcome-legacy.webp", import.meta.url).href },
  "welcome-play": { video: new URL("./welcome-play.webm", import.meta.url).href, poster: new URL("./welcome-play.webp", import.meta.url).href },
  "welcome-settings": { video: new URL("./welcome-settings.webm", import.meta.url).href, poster: new URL("./welcome-settings.webp", import.meta.url).href },
};
