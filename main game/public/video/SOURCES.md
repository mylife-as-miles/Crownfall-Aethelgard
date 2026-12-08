# End-credits film provenance

`crownfall-end-credits.mp4` is the Crownfall: Aethelgard end-credits film: the
Project EON studio mark, the Crownfall: Aethelgard title and the credit cards,
drawn in code with the creator's cines-engine and scored to the game's own
soundtrack track "Sanguis et Terra".

- A film by Osita Miles. Music: "Sanguis et Terra" by Osita Miles (the same
  track as `audio/soundtrack/sanguis-et-terra.mp3`).
- Source: https://github.com/mylife-as-miles/cines-engine, branch
  `crownfall-credits`, directory `films/crownfall-credits`, commit
  `60b737a04303ee1e17f9ffc91f0cba3ddabccadd`.
- Encode: 1920 x 1080, 24 fps, H.264 High (level 5.0) with AAC-LC stereo at
  44.1 kHz, MP4 with faststart. Duration 182.25 s (ffprobe 182.252993 s).
- Size: 7,606,715 bytes.
- SHA-256: `4e27cc61f5b61613eb6a85be023d1867a7ce6fca80f7b8ede9233497529d9b56`.
- Rights: creator-owned film and music for Crownfall. The repository's MIT
  licence does not apply to this file.

The web encode is committed unchanged. Per-file values are recorded in
`provenance.json`, and `npm run check:sync` verifies the desktop file and its
Quest copy against them. This canonical directory is mirrored into
`main-game-vr/public/video/` by `scripts/sync-menu-assets.mjs`; do not edit or
commit the Quest copy.

# Opening film provenance

`crownfall-opening.mp4` is the Crownfall: Aethelgard opening, played the first
time the game starts: the Project EON studio mark, the narrated chronicle of the
Seven That Remained (subtitles in the picture), Year 33 and the Crownfall:
Aethelgard title. `crownfall-opening-titles.mp4` is its title sequence alone
(the studio mark, Year 33 and the title), played on every later start. Both are
drawn in code with the creator's cines-engine; `shared/menu/opening-film.ts`
decides which one plays.

- A film by Osita Miles. Narration: the creator's text, read by ElevenLabs'
  voice George (eleven_v4) on the creator's account. Music: "Cyning Slieht" and
  "La Felure Demure" by Osita Miles (the same tracks as
  `audio/soundtrack/cyning-slieht.mp3` and `audio/soundtrack/la-felure-demure.mp3`).
- Source: https://github.com/mylife-as-miles/cines-engine, branch
  `crownfall-intro`, directory `films/crownfall-intro`, commit
  `e0b131f468443781d6d2579281580f8fe3e3dd37`. This is the cut the creator
  chose; later commits on that branch (a painted world map, Stable Audio sound
  effects) are not in these files.
- Encode: 1280 x 720, 24 fps, H.264 High (level 3.1) with AAC-LC stereo at
  48 kHz, MP4 with faststart. The full film's soundtrack is the creator-approved
  delivery's AAC stream, copied unchanged; the title sequence's sound is that
  soundtrack cut and faded at its join and re-encoded at 160 kb/s.
- `crownfall-opening.mp4`: 241.41 s (ffprobe 241.408 s), 27,606,154 bytes,
  SHA-256 `6615895dda443928b810dc08d28ca144d13bfac734b3838e0211b1a887e49c91`.
- `crownfall-opening-titles.mp4`: 28.33 s (ffprobe 28.333333 s), 1,291,470
  bytes, SHA-256 `4e663041a60343a7e5325f3d02bc280312239dd0749dd599731f0cbb0c6a9db8`.
- Rights: creator-owned film, text and music for Crownfall. The repository's
  MIT licence does not apply to these files.

# Prologue film provenance

`crownfall-prologue.mp4` is the Crownfall: Aethelgard Story mode prologue, "The
Name They Buried", played from the Prologue entry in Chapters: the coup of the
twelfth year and the curse the Seven never knew they made, Sive's escape with
the infant heir, Cael raised as a ward of Ealdholt, the ford and the Muster
won through the King's Gambit, his death on the gridiron, and the Wyrdmark. It
ends on Chapter One, The Pawn Who Would Not Die. English subtitles are in the
picture; the in-world lines are in Old Aethel and High Drakonic from the
creator's Ash & Aether Linguistic Atlas.

- A film by Osita Miles, from the creator's story. Voices: ElevenLabs voices on
  the creator's account (George narrates, Harry is Cael, Lily is the voice in
  the dark; six other voices speak the in-world lines). Music: "Le Roi Muet",
  "Slay the Iron Slave", "Krom Shahid" and "La Felure Demure" by Osita Miles
  (the same tracks as under `audio/soundtrack/`). Eleven designed sounds made
  with Stable Audio 3.0 Small SFX (Stability AI Community License).
- Source: https://github.com/mylife-as-miles/cines-engine, branch
  `crownfall-prologue`, directory `films/crownfall-prologue`, commit
  `27c75f77b3b7efe483fdf21ac3bc8a0176ce81ec`.
- Encode: 1280 x 720, 24 fps, H.264 High (level 3.1) with AAC-LC stereo at
  48 kHz, MP4 with faststart; the soundtrack is the film's mix, copied
  unchanged. 356.0 s (ffprobe), 31,593,586 bytes, SHA-256
  `4eea5e4849a9ac47d9ad4886ced021abf3ac94f768def88233d33a224217f6cd`.
- `assets/chapters/prologue.webp` (the Prologue entry's art) is a still from
  this film, rendered from the same source.
- Rights: creator-owned film, story, voices and music for Crownfall. The
  repository's MIT licence does not apply to these files.

# House Ealdholt opening provenance

`crownfall-ealdholt-opening.mp4` is the My Legacy opening. It plays once,
before a player's first visit to the village of House Ealdholt: before dawn the
village lies dark in its trees under the mountains while the sky turns from
night to day; then, in full morning, the view races low through its lanes and
over the pond, leaps over the treetops and dives between the long houses,
climbs through the trees, swoops round the church towers and draws back until
the whole village lies in its woods; it ends on the HOUSE EALDHOLT title in
gold. It has no narration. `shared/menu/opening-film.ts` decides whether it
plays (`ealdholtOpeningShouldPlay`) and records that it has
(`crownfall.legacy.ealdholt-opening.seen.v1`); My Legacy's loading screen and
the village follow it. `assets/legacy/ealdholt-loading.webp`, that loading
screen's backdrop, is a still of the village from this film (frame 752, before
the title), enlarged from 1280 x 720 to 1920 x 1080.

**The picture and the soundtrack are final.** The soundtrack was laid into the
cut afterwards: the picture stream is copied unchanged (ffmpeg `-c:v copy`, the
H.264 bitstream byte for byte that of the earlier silent encode), and only the
sound track is new.

- Picture: shot inside the game's own village renderer, so the film looks like
  the village that opens after it: the licensed Elderbloom village model (Fab
  Standard License) in the game's woodland, terrain, water and sky. It is not
  graded. This encode was shot at 1280 x 720, one exposure a frame. The model
  itself is not redistributed: it stays in the ignored
  `private-assets/` directory and is not part of this repository.
- How it is shot: `tools/shoot.mjs` in the film's folder opens the game's
  development build with `?ealdholtFilm=1`. That turns on a hook that exists
  only in development builds (`main game/src/legacy/aethelgard/village-view.ts`,
  `window.__ealdholtFilm`), through which the script places the camera and
  sets the sky's hour for each frame and captures the picture.
- Camera: the low run (from the fenced lane on) and the climb through the
  trees follow the camera moves of "FIRST BLOOM" by Leonxlnx
  (https://github.com/Leonxlnx/first-bloom). That repository states no licence
  for its code: reuse to be confirmed with its author. Nothing else of FIRST
  BLOOM is used; the opening, the rest of the run, the spiral round the church,
  the ending and the title are this film's own.
- Title: HOUSE EALDHOLT in the manner of the game's CROWNFALL / AETHELGARD
  title, with Ealdholt's arms (a sprig on russet) from the Crownfall film kit;
  Cinzel, SIL Open Font License.
- Soundtrack: one music cue and fourteen sound effects made for this film with
  Stable Audio 3.0 Small (the Music and SFX models; Stability AI Community
  License, free for commercial use below USD $1M annual revenue), run locally
  through Soundbox and audio.cpp. Each sound was checked with earshot; the cue
  was chosen from four takes for its shape against the picture. The music
  leads and the sounds sit few and quiet under it; there is no voice. Mixed by
  the film's `tools/mix.py` to -16 LUFS integrated with a true peak under
  -1 dBTP.
- Source: https://github.com/mylife-as-miles/cines-engine (private), branch
  `crownfall-ealdholt-opening`, directory `films/crownfall-ealdholt-opening`,
  commit `e5e3297`.
- Encode: 1280 x 720, 30 fps, H.264 High (level 3.1) with AAC-LC stereo at
  48 kHz, 160 kbit/s (the soundtrack: -16.3 LUFS integrated, peak -2.3 dBFS),
  MP4 with faststart. 30.0 s (ffprobe 30.000000 s),
  13,820,923 bytes, SHA-256
  `cabfcb4780ee7a27675122c9350d257d351e3c7b257da8c18a0d62dfa698fa9e`.
- Rights: the repository's MIT licence does not apply to this file. Its reuse
  depends on the Fab Standard License for the model and on the FIRST BLOOM
  author's confirmation for the two camera moves, as stated above.
