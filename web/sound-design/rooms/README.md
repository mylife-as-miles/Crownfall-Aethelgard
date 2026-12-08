# The arenas' reverb, and 3D sound

Two changes to how a match sounds, both in `web/src/audio/audioManager.ts`:

1. **3D sound.** Sounds that happen somewhere on the board are placed with a Web Audio `PannerNode` (HRTF) at their
   place in the world, heard from the camera (desktop) or the tracked head (Quest). The rule is
   `shared/play/spatial-sound.ts`. Settings → Audio → **3D Sound**, on desktop and Quest.
2. **The arenas' own reverb.** Each arena's halls are impulse responses baked offline with
   [Steam Audio](https://valvesoftware.github.io/steam-audio/) (Valve, Apache-2.0) from the arena's real geometry. The
   game's existing `ConvolverNode`s play them; the synthetic halls stay as the fallback. Steam Audio never runs in the
   game, and none of it is committed except its licence text ([STEAM-AUDIO-LICENSE.md](STEAM-AUDIO-LICENSE.md)).

## 3D sound

**What is placed.** Piece moves (footsteps, the set-down, gear, the trance), blows and their flesh, captures and the
claim motif, deaths, cries and body falls, souls leaving, gunfire, spell gathers, casts and strikes at their squares,
summons' cues where the beast is, duels (every exchange cue, from the fighters), the downfall (dropped weapons, kneels,
army lines), check (the bell and the king), promotions, and every piece voice from the piece: pleas, barks, talk, and
the shades from where they fell. **What is not:** the score and stings, the beds, the opening and the kingdoms' reveal,
the turn knocks, UI blips, subtitles' voices that have no place (the whispers of the fallen drift as before), a carried
piece's inner voice (it is in the player's head), lessons and narration, and everything in the menus.

Every placed call carries both its old stereo `pan` and a world position `at` (`Heard` in audioManager.ts;
`SceneEngine.heard()` makes one). The mixer's `placer()` builds the panner; anything that fails (no listener yet, a
position that is not finite, no `PannerNode`, a panner that throws) falls back on exactly the stereo pan the sound had
before, so no cue is ever lost to positioning (`shared/play/spatial-sound-mixer.test.ts`).

**The rule** (`shared/play/spatial-sound.ts`, tests beside it), in world units (a square is 1.02; a unit is 2.3 m of the
authored arena):

| Setting | Value | Why |
| --- | --- | --- |
| Distance model | inverse | the natural falloff; with these settings it stays gentle on the board |
| refDistance | 10 | the desktop camera is 10.5 from the board's centre and a headset's god's-eye head 9 to 11: a piece in the middle plays at the level it was mixed at, a nearer one is never louder |
| rolloffFactor | 0.8 | from the desktop camera the far corner (14.2) is 2.4 dB down and the near corner not at all: far pieces read clearly, distance is still heard; a summon high in the sky (30) is 8 dB down |
| maxDistance | 60 | the inverse model has no floor of its own, so the rule pulls farther sounds in to 60: at most 14.6 dB down |
| Desktop ("screen") | azimuth compressed smoothly (tanh) to ±50°, elevation × 0.3, sounds behind the camera mirrored to the front | the camera sits about 37° above the board: heard as it is, every piece would come from under the player, and a duel camera cutting in close would snap sounds hard into one ear. The board itself spans about ±20 to 28° and is barely changed |
| Quest ("head") | the true position | head movement makes sense of it |
| Panning model | HRTF; equal-power on the Low graphics tier and where the browser has no HRTF; the old stereo pan when 3D Sound is off | |
| Hall sends | taken before the panner, at a panned sound's old level (−3 dB) | the place's halls are binaural from the board already |

**Level.** Chrome's HRTF is not level-neutral against the old pan. Measured with noise at seven board squares from the
desktop camera it is +3 dB at 125–250 Hz, −3.4 dB at 1 kHz and −9 to −12 dB at 6–8 kHz (the pinna's notch for a source
in front and below), against the old pan's flat −3 dB. Spoken lines (strong at 125–250 Hz) came out up to 6 dB louder,
steel up to 6 dB quieter. Two peaking filters ahead of an HRTF panner (`SPATIAL_SOUND.hrtfEqualisation`) were fitted on
the match's own clips with K-weighted loudness (BS.1770):

| Clips (120 each, random) | EQ | Placed minus panned, before | After |
| --- | --- | --- | --- |
| Voices | 200 Hz −8.5 dB (Q 0.8), 8 kHz +2.5 dB (Q 1.2) | +2.4 dB ± 1.7 (−1.4 to +5.7) | 0.0 dB ± 0.5 (−1.2 to +1.2) |
| Effects | 200 Hz −8 dB (Q 0.8), 8 kHz +4.5 dB (Q 1.2) | +1.5 dB ± 2.5 (−6.4 to +6.0) | 0.0 dB ± 0.8 (−3.6 to +1.9) |

The notch is mostly kept (+2.5 to +4.5 of its 9–12 dB): it is the direction. In the offline render of the proof reel,
the placed events' K-weighted loudness over 0.6 s, once the intended distance falloff is taken out, is −0.3 dB ± 0.9 from
the old; the body falling on a8 is the outlier (−2.4 dB: a bass-heavy take, and the cut at 200 Hz). Unweighted, the
3D path is 2 to 3 dB leaner below 330 Hz; the deep bass (63 Hz) is within 0.3 dB.

**Defaults.** 3D Sound is **on** on both versions: placed sounds were already panned to where they happen, a Quest's
speakers sit at the ears (HRTF works as meant), and on desktop the placement is kept gentle and in front, so speakers
lose little and headphones gain most. The setting is saved with the other audio settings
(`shared/menu/audio.ts` `spatialSound`; desktop preferences and the Quest's `crownfall.quest.preferences`), and a
category reset turns it back on.

**Who plays what.** Quest's Start match opens the same desktop Play app (`docs/quest-play-arena.md`), so matches on both
use this mixer; in a headset the listener is the head pose (`renderer.xr.getCamera()`), on desktop the camera. The
village (My Legacy, Ealdholt) plays only the procedural garden soundscape (`shared/legacy/aethelgard/environment/
garden-soundscape.ts`), which has no convolver and no placed events: it is unchanged.

## The arenas' reverb

### Getting Steam Audio without the 181 MB download

`tools/rangezip.py` reads only the members it needs from the release zip
(`https://github.com/ValveSoftware/steam-audio/releases/download/v4.8.1/steamaudio_4.8.1.zip`) through HTTP Range
requests: a file-like object over Range GETs (after following the redirect), handed to Python's `zipfile`. Fetched:
`steamaudio/lib/linux-x64/libphonon.so` (40.5 MB), `steamaudio/include/phonon*.h` and `LICENSE.md`; `zipfile` checks
each member's CRC. Kept in a scratch directory only.

### Geometry

`tools/export_geom.py` (with `tools/glb.py`, a small numpy GLB reader) exports each arena in its authored metres from
the uncompressed GLBs the match stages: `main game/public/gameport/<scene>/arena.glb` and `environment.glb` (the baked
arena), plus the look package's `gameport-look/look/<setting>/extras.glb` drawn over them (the board, Violet Night's
crystals and runes). The look path draws Draco/meshopt-compressed copies of the same arena and environment
(`gameport-look/optimized`); the uncompressed ones were used. Skipped: `MossShell` nodes (the match hides them), the look
package's own pieces and weapons (the engine draws its own figures), and FX sprites.

| Place | Triangles | Notes |
| --- | --- | --- |
| scene-01, Eclipse | 2,798,494 | a plateau over an abyss, open to the sky: dais, carved ritual floor, colonnade and arcades, the giant hand and skull scans, cliffs to ~370 m |
| scene-02, Violet Night | 5,845,458 | the same arena plus three large scans 70–170 m out and the crystals |

**Missing:** none of the match's arenas. The **Ealdholt village** was not baked: its models (the private Elderbloom
release) are not installed in this workspace (`private-assets/elderbloom` is empty), and it has no convolver to play an
IR anyway. Nothing of the arena packages is committed; only the resulting IRs are.

### Materials

Three bands (400 Hz, 2.5 kHz, 15 kHz). Stone and metal follow Steam Audio's own table; soil, lava rock, moss, foliage and
crystal are typical published values reduced to three bands. There is no wood or cloth in the arenas (only on the
look package's pieces and weapons, which are skipped).

| Class | Absorption | Scattering | Triangles (Eclipse) | Mapped from |
| --- | --- | --- | --- | --- |
| stone, rough | 0.03 / 0.05 / 0.07 | 0.55 | 766,948 | ashlar, masonry, carved stone, the hand and skull scans |
| stone, polished | 0.01 / 0.02 / 0.02 | 0.10 | 382,827 | obsidian plates, marble, onyx, paving, the board |
| rock, natural | 0.04 / 0.06 / 0.09 | 0.70 | 377,229 | cliffs, basalt, seat rock, landmasses, far ridges |
| lava rock | 0.10 / 0.20 / 0.30 | 0.75 | 123,506 | cooled and molten lava crust |
| soil | 0.15 / 0.35 / 0.50 | 0.65 | 87,129 | plateau and mound ground |
| moss | 0.20 / 0.45 / 0.60 | 0.80 | 217,352 | moss cushions |
| foliage | 0.12 / 0.30 / 0.50 (transmits) | 0.90 | 743,621 | leaves, ferns, sedge, vines, roots, fungus |
| metal | 0.20 / 0.07 / 0.06 | 0.20 | 96,730 | bronze inlay, the manacle, the board's gold |
| crystal | 0.06 / 0.03 / 0.02 | 0.05 | 3,152 | Violet Night's crystals and runes |

### The bake

`tools/bake.c` (gcc against `phonon.h`) loads the mesh into a default Steam Audio scene, runs one reflections
simulation (convolution type: 32,768 rays, 64 bounces, 3 s, second-order ambisonics, 4 threads) from the listener to
the sources, applies each source's IR to a unit impulse through `iplReflectionEffect`, and renders it **binaural**
through `iplAmbisonicsDecodeEffect` with Steam Audio's default HRTF (plus the omnidirectional W channel, for measuring).

- **Listener:** the desktop camera's usual spot, (0, 14.7, 19.8) m, looking at the board's centre. A headset's seated
  god's-eye head is at about (0, 7.8–16, 16.6) m: close enough that one IR serves both.
- **Sources:** `hall` is four sources 1.2 m over the board at its quadrant centres (±4.6, 1.06, ±4.6); `far` is one
  25 m beyond the board, 1.4 m over the ground (0, −1.5, −25).
- **Calibration** (the `plane` scene: an infinite mirror floor): Steam Audio's IR starts at the direct sound's arrival
  (time zero is direct; the floor bounce 1,730 samples after it starts exactly at its 10 ms energy bin), is relative to
  a source 1 m away, and the HRTF decode adds 5.3 ms. Each source's IR is therefore multiplied by its direct distance
  (normalised to its own direct sound) and needs no shift.

Baking took 12 s (Eclipse) and 26 s (Violet Night) on four cores, most of it building the ray tracer's tree.

`tools/process.py` then: sums the four board sources and divides by 2 (independent noise syntheses: their mean
energy); cuts the first 10 ms of reflections (15 ms with the decode) with a 4 ms raised-cosine fade, because Steam
Audio puts the board's own floor bounce, which arrives within a millisecond of the direct sound, in that first bin, and a
convolver would play it 6–16 ms late as a comb over the dry clip; trims each tail where its decay curve reaches −60 dB
(the raw IRs reach exact zero after about 0.3 s: the sky is open, and most of the cliffs are below the plateau's edge,
out of sight of both the board and the seat); and writes 16-bit stereo WAV at 48 kHz. MP3 was tried and dropped: at
192 kbps its low-pass took the bright stone's top octave (waveform error −8 to −10 dB); the WAVs are exact and total
380 KB (`web/src/assets/audio/rooms/`).

### What each convolver plays

`shared/play/room-reverb.ts` (tests beside it) builds them at run time, once both of the place's IRs have arrived
(`audio.setRoom`, called when the arena is staged):

- **the voices' hall** (`reverb`) plays the place's `hall` IR;
- **the wounds' and the dead's halls** (`woundHall`, `shadeHall`) start with the place's own reflections (`hall` and
  `far`), later and darker by their existing shapes (`WOUND_HALL`, `SHADE_HALL`: the same predelay and closing one-pole
  low-pass), and hand over with a raised cosine to their long synthetic tails as those reflections die away. The arenas
  ring for under half a second; those two halls are the mix's devices (a cut ringing on in the cold, the dead heard from
  far off), not the room, and their length is part of what was designed and measured for them.

Every hall is **level-matched** to the energy its synthetic predecessor had as the browser played it
(`ConvolverNode.normalize` on scaled each synthetic hall by its RMS, so its level depended only on its length), and the
place's halls play with `normalize` off and a mono send (a binaural room from a point). The sends and wets that were
measured against the old halls (the flesh's ring 10–16 dB under everything, the shades' words still heard) keep their
meaning. Physically, the plateau's reflections at send 1 would be **+6.5 dB** over the direct sound for a figure on the
board heard from the seat, almost all of it in the first 50 ms; that is in the numbers below for anyone who wants to raise
the wet levels. A place that fails to load, or a browser that cannot build the buffers, keeps the synthetic halls; going
back to the menu (or a match without a staged arena) restores them.

### Old against new

Energy is per channel, for a unit send, as the convolver plays it (old: after the browser's normalisation). EDT, T20
and T30 are decay times to −60 dB from the Schroeder curve (−0 to −10, −5 to −25, −5 to −35 dB); C50/C80 are early to
late energy; centroid is the spectral centroid; "first" is the first arrival after the dry sound. Measured by
`tools/measure.py`; all values in `measurements.json`.

| IR | Energy | EDT | T20 | T30 | C50 | C80 | Centroid | First |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| old voices' hall (synthetic, 3.2 s) | −6.9 dB | 2.80 s | 2.77 s | 2.74 s | −5.5 dB | −3.2 dB | 10.4 kHz | 14 ms |
| **Eclipse voices' hall** | −6.9 dB | 0.11 s | 0.81 s | 0.57 s | +11.9 dB | +12.8 dB | 10.6 kHz | 12 ms |
| **Violet Night voices' hall** | −6.9 dB | 0.10 s | 0.82 s | 0.55 s | +12.4 dB | +13.1 dB | 10.6 kHz | 12 ms |
| old wounds' hall (3.8 s) | −6.2 dB | 3.53 s | 3.46 s | 3.43 s | −6.8 dB | −4.4 dB | 4.3 kHz | 45 ms |
| **Eclipse wounds' hall** | −6.2 dB | 4.93 s | 3.49 s | 3.44 s | +1.1 dB | +1.3 dB | 2.1 kHz | 57 ms |
| **Violet Night wounds' hall** | −6.2 dB | 4.97 s | 3.49 s | 3.44 s | +1.2 dB | +1.4 dB | 2.1 kHz | 57 ms |
| old dead's hall (5.6 s) | −4.5 dB | 5.17 s | 5.15 s | 5.09 s | −8.4 dB | −6.1 dB | 2.8 kHz | 80 ms |
| **Eclipse dead's hall** | −4.5 dB | 5.95 s | 5.15 s | 5.09 s | −1.6 dB | −0.9 dB | 1.3 kHz | 95 ms |
| **Violet Night dead's hall** | −4.5 dB | 6.82 s | 5.18 s | 5.11 s | −0.8 dB | −0.2 dB | 1.1 kHz | 94 ms |

The baked IRs themselves, at their physical level (reflections re the direct sound, send 1):

| Baked IR | Energy re direct | EDT | T20 | C50 | Length shipped |
| --- | --- | --- | --- | --- | --- |
| Eclipse `hall` | +6.5 dB | 0.11 s | 0.81 s | +11.9 dB | 0.44 s |
| Eclipse `far` | +0.8 dB | 0.39 s | 0.47 s | +7.6 dB | 0.45 s |
| Violet Night `hall` | +6.6 dB | 0.10 s | 0.82 s | +12.4 dB | 0.44 s |
| Violet Night `far` | +2.5 dB | 0.81 s | 0.46 s | +4.8 dB | 0.65 s (one echo off the far scans near 0.6 s) |

Octave-band energy re 1 kHz (125 Hz … 8 kHz): old voices' hall −8.7, −6.2, −2.7, 0, +3.1, +5.7, +7.7 dB (a bright noise
tail); Eclipse hall −1.5, +2.4, +3.6, 0, −1.2, +3.7, +5.5 dB (the stone absorbs little, the soil and moss take the 2 kHz
band); Eclipse far +2.5, +8.7, +6.5, 0, −0.6, +7.1, +8.3 dB. Octave-band T20 of the Eclipse hall: 0.59, 0.63, 0.89, 0.91,
0.85, 0.80, 0.80 s (the old: 2.7 to 3.0 s in every band).

**In short:** the voices' hall goes from a 2.8-second synthetic stone hall to an open-air court: strong early
reflections off the dais, the carved floor and the colonnade inside 50 ms, and nothing much after 0.4 s. The wounds'
and the dead's halls keep their designed length and level, but now begin with the arena's own reflections. Judged by
measurement only: nobody on this change listened to it.

## Proof

The reel (`spatial-audio-reel.mp4`, not committed; 39 s) plays the same six moments twice through the real mixer,
rendered offline in Chromium with an `OfflineAudioContext` and the same takes both times: old (stereo pan, synthetic
hall), then new (HRTF, the Eclipse halls). Each moment names its square; a board diagram, left/right level meters, the
waveform and a scrolling spectrum run beside it. **Listen on headphones.** Measured on it: interaural time differences
appear only in the new render (+0.15 ms for h5 on the right edge, −0.13 ms for a8 far left, +0.10 ms for g6), and the
level differences stay as gentle as the old pan's (h5: +3.3 dB old, +3.4 dB new).

## Remaking

```sh
python3 tools/rangezip.py <zip url> <scratch>/steamaudio steamaudio/lib/linux-x64/libphonon.so steamaudio/include/ LICENSE.md
gcc -O2 -o <scratch>/bake tools/bake.c -I<scratch>/steamaudio/steamaudio/include -L<scratch>/steamaudio/steamaudio/lib/linux-x64 -lphonon -lm -Wl,-rpath,<scratch>/steamaudio/steamaudio/lib/linux-x64
python3 tools/export_geom.py <scratch>/geom/scene-01.bin "main game/public/gameport/scene-01/arena.glb" "main game/public/gameport/scene-01/environment.glb" "main game/public/gameport-look/look/setting-01/extras.glb"
<scratch>/bake <scratch>/geom/scene-01.bin <scratch>/ir/raw/scene-01 0 14.72 19.78 0 0 0 32768 64 3.0 2 4.6 1.06 4.6 -4.6 1.06 4.6 4.6 1.06 -4.6 -4.6 1.06 -4.6 0 -1.5 -25
(the same for scene-02, with setting-02's extras)
python3 tools/process.py <scratch>/ir/out    # run from <scratch>; reads ir/raw, writes the WAVs and measurements.json
```

The tools need numpy and scipy. Do not commit `libphonon.so`, the headers or the exported geometry.
