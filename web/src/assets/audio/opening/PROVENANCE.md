# The match opening's and the kingdoms' reveal's sound: provenance

Every clip in this folder was cut from the creator's own Stable Audio bank, the sound effects made for Crownfall's
intro film in cines-engine (github.com/mylife-as-miles/cines-engine, private), and is used with the creator's permission.
Nothing else went into them: no other sound, library or generator. The game plays them from
web/src/audio/opening-cues.ts (what, when and how loud) through web/src/audio/audioManager.ts (the section
"the match's opening and the kingdoms' reveal").

## The bank

- Repository: github.com/mylife-as-miles/cines-engine, branch `crownfall-intro`, commit `0443c569e1638a32d9f751dc2654d8dfcb8628a9`. It was fetched shallow, so the
  commit that first added each file is not known here; each source's git blob id below names its exact contents.
- Files: `films/crownfall-intro/audio/sfx_sa/<id>.wav`; prompts, seeds and the model from `sfx_sa/plan.json`;
  earshot's verdicts from `sfx_sa/check.json` (both at the same commit).
- Model: Stable Audio 3.0 Small SFX (q8_0 GGUF via audio.cpp, Soundbox) (model id `audiocpp-stable-audio-3-sfx`).
- Engine: Soundbox 0.4.1 CLI driving audio.cpp v0.9.4 (CPU build, stable_audio family); Soundbox defaults for this model: 8 steps, guidance 1.0; audio.cpp generates 6 s past the asked duration and truncates; 44.1 kHz stereo 16-bit out of audio.cpp.
- The bank's own finish: 48 kHz (soxr); cut 3 ms before the first 1 ms frame within 40 dB of the peak (held in 3 of 10 frames), 2 ms de-click; peak -1 dBFS; 0.15 s raised-cosine fade-out; 24-bit stereo WAV.
- Checked with: earshot 0.4.1: api.describe and api.match (CLAP laion/larger_clap_general @ 16c8cc3, AudioSet tagger MIT/ast-finetuned-audioset-10-10-0.4593 @ f826b80). Rule: pass = the check beats every 'not' alternative in earshot's forced choice (p_vs_alts), and is 'strong' (z >= 3) or has at least 60% of the choice and 2x the best alternative.
- Licence: Stability AI Community License (https://stability.ai/license).
  Free for commercial use below USD $1M annual revenue; above that an Enterprise licence is needed. The GGUF conversion does not change the licence of the weights.
  The creator has allowed its use in the game.

## How each clip was made from it

Each clip is one or more layers of bank files, mixed to mono (the bank's files are dual mono but for the wing beat,
which is folded down), levelled to an EBU R128 target and encoded as the game's own effects are: 44.1 kHz mono MP3,
96 kbps CBR (libmp3lame, resampled with soxr). It is measured again as encoded: none is hotter than -1.3 dBTP. A clip
under a second is measured as a seamless repeat of itself, as the game's other short clips are. Where a clip is nearly all transient, the -1.3 dBTP ceiling stops it under its loudness target: open_crown (-22.7 against -17), reveal_burst (-17.7 against -17); the cue sheet's gains allow for it.
Every layer starts with a 4 ms fade-in unless said otherwise, and every clip has 2 ms fades at both ends.

The bank's generator often stops a sound dead a little before the end of its file; every cut here ends on a fade of
its own before that point.

### open_arena.mp3

The match opening's arena beat: a soft low swell under the game's own opening bell (start_toll), which this beat now rings.

- Encoded: 2.450 s, 30137 bytes, -21.4 LUFS (target -21), -6.6 dBTP; levelled by -5.20 dB after the mix; loudest 20 ms at 0.87 s.
- Layer: `E02_bloom.wav` (blob `c89e5fe9e401269f844d503939f75b57d0768e26`)
  - Prompt: "a soft low swell of deep rumbling air, slowly rising and fading away, a dark breathy whoosh, atmospheric sound effect"; seed 1102; asked for 3 s; generated in 11.7 s; raw peak -9.7 dBFS, 0 clipped samples; bank gain +8.7 dB.
  - earshot: asked for "a soft low swell" against 'an explosion', 'a car engine', 'music': pass, strong (z +3.2, 100%). It sounds most like: a soft air whoosh (z +3.5), a deep cinematic whoosh (z +3.5), a gust of wind rushing past (z +3.3).
  - Edits: source 0.000-2.450 s; raised-cosine fade-out 1.650-2.450 s.

### open_muster.mp3

Each army taking the field (White's at rate 1, Black's at 0.94): a deep rumble timed so that it crests as the King and Queen stand whole.

- Encoded: 2.620 s, 32331 bytes, -21.5 LUFS (target -21), -2.2 dBTP; levelled by -0.80 dB after the mix; loudest 20 ms at 2.01 s.
- Layer: `E12_rise.wav` (blob `87d3e99aaea9421e5f8f478ed4212e350f470f54`)
  - Prompt: "a deep rumble of mountains rising from the earth, grinding stone, low wind"; seed 112; asked for 4 s; generated in 12.0 s; raw peak -0.12 dBFS, 0 clipped samples; bank gain -0.88 dB.
  - earshot: asked for "a deep rumble of grinding stone" against 'a truck engine', 'an airplane', 'thunder': pass, strong (z +3.2, 94%). It sounds most like: a fast whoosh (z +3.2), a deep cinematic whoosh (z +2.9), a soft air whoosh (z +2.8).
  - Edits: source 0.000-2.620 s; raised-cosine fade-out 2.170-2.620 s.

### open_crown.mp3

The army's King and Queen standing whole: one heavy blow, sent lightly to the stone hall.

- Encoded: 0.950 s, 12269 bytes, -22.7 LUFS (target -17), -1.5 dBTP; levelled by +0.00 dB after the mix; loudest 20 ms at 0.03 s.
- Layer: `E17_strike.wav` (blob `86b1c721a4c25a5ae87865241f23a759c627b61a`)
  - Prompt: "a colossal heavy impact, a huge beast slamming down onto the ground, deep thud with crunching rock and a low rumble"; seed 1117; asked for 2 s; generated in 11.3 s; raw peak -4.39 dBFS, 0 clipped samples; bank gain +3.39 dB.
  - earshot: asked for "a heavy impact" against 'a door closing', 'a gunshot', 'a drum': pass, strong (z +3.7, 100%). It sounds most like: a punchy impact hit (z +3.5), a heavy thud (z +3.3), a kick drum (z +3.0).
  - Edits: source 0.000-0.950 s; raised-cosine fade-out 0.120-0.950 s.

### open_versus.mp3

The versus cut: a deep boom. Also the reveal's title, far softer.

- Encoded: 2.590 s, 32017 bytes, -17.4 LUFS (target -17), -2.6 dBTP; levelled by -1.20 dB after the mix; loudest 20 ms at 0.35 s.
- Layer: `E33_title_boom.wav` (blob `b2756cf1b1a4c05b17a2348cd406c64a4bd5022d`)
  - Prompt: "a deep cinematic boom with a long dark tail, epic, heavy"; seed 133; asked for 5 s; generated in 12.8 s; raw peak -0.0 dBFS, 121 clipped samples; bank gain -1.0 dB.
  - earshot: asked for "a deep boom" against 'thunder', 'a door slam', 'fireworks': pass, strong (z +3.5, 99%). It sounds most like: a deep cinematic boom (z +3.9), an explosion (z +3.5), a deep cinematic whoosh (z +3.2).
  - Edits: source 0.010-2.600 s; raised-cosine fade-out 0.900-2.600 s.

### open_draw.mp3

A blade drawn into the versus cut, started in the beat before so that it rings on the cut.

- Encoded: 0.750 s, 9761 bytes, -22.3 LUFS (target -22), -6.1 dBTP; levelled by -5.90 dB after the mix; loudest 20 ms at 0.41 s.
- Layer: `E13_blade.wav` (blob `ddf8b7081c8a2c9ab8d6a45a57dd8250ed4fefbf`)
  - Prompt: "a blade drawn slowly from a sheath, a cold metallic ring"; seed 113; asked for 2 s; generated in 10.4 s; raw peak -8.1 dBFS, 0 clipped samples; bank gain +7.47 dB.
  - earshot: asked for "a sword being drawn" against 'a door creaking', 'a bell', 'a whistle': pass, strong (z +3.2, 100%). It sounds most like: a reverse cymbal swell (z +3.4), a sword being drawn (z +3.2), crisp hi-hats (z +3.1).
  - Edits: source 0.100-0.850 s; raised-cosine fade-out 0.550-0.750 s.

### open_begin.mp3

The camera swinging round into the match: a whoosh at full rush half way through the swing.

- Encoded: 1.212 s, 15404 bytes, -22.4 LUFS (target -22), -7.9 dBTP; levelled by -6.80 dB after the mix; loudest 20 ms at 0.55 s.
- Layer: `E04_whoosh_up.wav` (blob `9c002fbfebd0762bf0d8a00696f34321d2a175db`)
  - Prompt: "a deep soft cinematic whoosh, a slow camera move through air, no music"; seed 104; asked for 2 s; generated in 11.4 s; raw peak -7.46 dBFS, 0 clipped samples; bank gain +6.62 dB.
  - earshot: asked for "a whoosh" against 'a car passing', 'a gunshot', 'speech': pass, clear margin (z +2.7, 100%). It sounds most like: a spray can hissing (z +3.8), a fast whoosh (z +3.6), a swoosh passing by (z +3.3).
  - Edits: source 0.030-1.060 s; speed 0.85x (pitch with it; soxr); raised-cosine fade-out 0.860-1.210 s.

### reveal_crown.mp3

The reveal: the crown trembling and splitting, a reversed swell rising under gold cracking, stopping at the burst.

- Encoded: 1.450 s, 18225 bytes, -21.5 LUFS (target -21), -1.8 dBTP; levelled by +1.40 dB after the mix; loudest 20 ms at 1.41 s.
- Layer: `E02_bloom.wav` (blob `c89e5fe9e401269f844d503939f75b57d0768e26`)
  - Prompt: "a soft low swell of deep rumbling air, slowly rising and fading away, a dark breathy whoosh, atmospheric sound effect"; seed 1102; asked for 3 s; generated in 11.7 s; raw peak -9.7 dBFS, 0 clipped samples; bank gain +8.7 dB.
  - earshot: asked for "a soft low swell" against 'an explosion', 'a car engine', 'music': pass, strong (z +3.2, 100%). It sounds most like: a soft air whoosh (z +3.5), a deep cinematic whoosh (z +3.5), a gust of wind rushing past (z +3.3).
  - Edits: source 1.000-2.450 s; reversed; gain curve -30 dB at 0 s, -11 dB at 0.5 s, -2 dB at 1.2 s, +0 dB at 1.42 s, -70 dB at 1.45 s.
- Layer: `E08_crack.wav` (blob `33e00ed12b4c37cf397249e7685340f94f9f92e1`)
  - Prompt: "gold metal cracking under strain, sharp ticks and creaks of a crown splitting, tense"; seed 108; asked for 2 s; generated in 10.2 s; raw peak -12.03 dBFS, 0 clipped samples; bank gain +11.11 dB.
  - earshot: asked for "metal cracking" against 'a clock ticking', 'footsteps', 'rain': pass, clear margin (z +1.5, 99%). It sounds most like: an old typewriter (z +3.0), a keyboard typing fast (z +2.8), a laptop keyboard typing (z +2.7).
  - Edits: source 0.030-1.480 s; peaks held 8 dB under their own loudest (1 ms look-ahead limiter, 25 ms release); gain curve -10 dB at 0 s, +0 dB at 0.6 s, +0 dB at 1.45 s; raised-cosine fade-out 1.420-1.450 s; +6 dB in the mix.

### reveal_burst.mp3

The reveal: the crown bursting on the flash.

- Encoded: 2.500 s, 30764 bytes, -17.7 LUFS (target -17), -1.3 dBTP; levelled by +0.10 dB after the mix; loudest 20 ms at 0.17 s.
- Layer: `E09_shatter.wav` (blob `cf2bc5564ba75dd6e50be8c333ce3509483b6ca2`)
  - Prompt: "a golden crown shattering into many pieces, a bright metallic burst with ringing shards scattering, cinematic impact"; seed 109; asked for 3 s; generated in 11.8 s; raw peak -0.0 dBFS, 74 clipped samples; bank gain -1.96 dB.
  - earshot: asked for "metal shattering" against 'a glass of water', 'a bell ringing', 'applause': pass, strong (z +4.8, 100%). It sounds most like: a sword being drawn (z +2.9), a triangle hit (z +2.9), a metal scrape (z +2.9).
  - Edits: source 0.100-2.600 s; raised-cosine fade-out 1.300-2.500 s.

### reveal_flight.mp3

The reveal: the four pieces in flight, a whoosh over their arc and gold dust glittering.

- Encoded: 1.300 s, 16344 bytes, -22.3 LUFS (target -22), -8.1 dBTP; levelled by -7.70 dB after the mix; loudest 20 ms at 0.47 s.
- Layer: `E04_whoosh_up.wav` (blob `9c002fbfebd0762bf0d8a00696f34321d2a175db`)
  - Prompt: "a deep soft cinematic whoosh, a slow camera move through air, no music"; seed 104; asked for 2 s; generated in 11.4 s; raw peak -7.46 dBFS, 0 clipped samples; bank gain +6.62 dB.
  - earshot: asked for "a whoosh" against 'a car passing', 'a gunshot', 'speech': pass, clear margin (z +2.7, 100%). It sounds most like: a spray can hissing (z +3.8), a fast whoosh (z +3.6), a swoosh passing by (z +3.3).
  - Edits: source 0.030-1.060 s; raised-cosine fade-out 0.750-1.030 s.
- Layer: `E06_dust.wav` (blob `6fb647156bc66d218145e88c330a24b39ee57d81`)
  - Prompt: "a shimmering dissolve of fine gold dust drifting away, airy and dark, soft chimes fading, no music"; seed 1106; asked for 3 s; generated in 74.7 s; raw peak -7.87 dBFS, 0 clipped samples; bank gain +7.23 dB.
  - earshot: asked for "a soft shimmering sound" against 'an explosion', 'speech', 'a dog barking': pass, clear margin (z +1.4, 100%). It sounds most like: crisp hi-hats (z +3.4), a reverse cymbal swell (z +3.2), a glissando on bar chimes (z +2.8).
  - Edits: source 0.000-1.300 s; raised-cosine fade-out 0.600-1.300 s; -8 dB in the mix.

### reveal_land.mp3

The reveal: each piece landing on its pedestal, in turn and where it stands (a stone thud, a gold tick, a breath of dust for the beam).

- Encoded: 0.450 s, 6313 bytes, -17.5 LUFS (target -17), -1.3 dBTP; levelled by +5.10 dB after the mix; loudest 20 ms at 0.05 s.
- Layer: `E25_board.wav` (blob `a3a911d3df38a443bb9890e779511bfda7489e6a`)
  - Prompt: "heavy stone blocks grinding and scraping against each other, rough stone on stone friction, then a heavy thud as they lock into place"; seed 1125; asked for 4 s; generated in 35.9 s; raw peak -4.56 dBFS, 0 clipped samples; bank gain +3.47 dB.
  - earshot: asked for "stone grinding" against 'thunder', 'a truck', 'an earthquake alarm': pass, strong (z +3.0, 100%). It sounds most like: digging in soil (z +3.2), a metal scrape (z +2.7), a knife chopping on a board (z +2.4).
  - Edits: source 2.585-2.860 s; raised-cosine fade-out 0.150-0.275 s.
- Layer: `E26_coin.wav` (blob `e4eb7f92ab5afc1462e950955530a852c599fd8a`)
  - Prompt: "a single gold coin dropped on a stone floor, bouncing and ringing to rest"; seed 126; asked for 2 s; generated in 10.4 s; raw peak -12.3 dBFS, 0 clipped samples; bank gain +11.76 dB.
  - earshot: asked for "a coin dropping" against 'a bell', 'keys', 'a glass breaking': pass, strong (z +4.0, 100%). It sounds most like: coins dropping (z +5.1), dominoes falling (z +4.5), an old typewriter (z +3.7).
  - Edits: source 0.000-0.110 s; raised-cosine fade-out 0.060-0.110 s; -10 dB in the mix.
- Layer: `E06_dust.wav` (blob `6fb647156bc66d218145e88c330a24b39ee57d81`)
  - Prompt: "a shimmering dissolve of fine gold dust drifting away, airy and dark, soft chimes fading, no music"; seed 1106; asked for 3 s; generated in 74.7 s; raw peak -7.87 dBFS, 0 clipped samples; bank gain +7.23 dB.
  - earshot: asked for "a soft shimmering sound" against 'an explosion', 'speech', 'a dog barking': pass, clear margin (z +1.4, 100%). It sounds most like: crisp hi-hats (z +3.4), a reverse cymbal swell (z +3.2), a glissando on bar chimes (z +2.8).
  - Edits: source 0.300-0.750 s; raised-cosine fade-out 0.100-0.450 s; -14 dB in the mix.

### reveal_flag.mp3

The reveal: each flag catching the air as it unfurls.

- Encoded: 0.344 s, 5059 bytes, -22.4 LUFS (target -22), -4.4 dBTP; levelled by -2.00 dB after the mix; loudest 20 ms at 0.13 s.
- Layer: `E15_wingbeat.wav` (blob `5b2771703f09dbaadef80c4264d0f9a11ac1dd85`)
  - Prompt: "huge leathery wings flapping, slow powerful wing beats of a giant dragon flying overhead, deep heavy whooshing flaps"; seed 1115; asked for 3 s; generated in 12.0 s; raw peak -0.0 dBFS, 10 clipped samples; bank gain -1.01 dB.
  - earshot: asked for "large wings flapping" against 'a helicopter', 'a flag in the wind', 'applause': pass, clear margin (z +2.0, 97%). It sounds most like: a fast whoosh (z +4.1), a deep cinematic whoosh (z +3.3), a swoosh passing by (z +3.0).
  - Edits: source 0.000-0.550 s; speed 1.6x (pitch with it; soxr); high-pass 180 Hz (2 poles); raised-cosine fade-out 0.220-0.340 s.

### reveal_settle.mp3

The reveal skipped, or shown still: one soft landing and dust, instead of the rest.

- Encoded: 1.000 s, 12896 bytes, -21.2 LUFS (target -21), -8.0 dBTP; levelled by +2.30 dB after the mix; loudest 20 ms at 0.05 s.
- Layer: `E25_board.wav` (blob `a3a911d3df38a443bb9890e779511bfda7489e6a`)
  - Prompt: "heavy stone blocks grinding and scraping against each other, rough stone on stone friction, then a heavy thud as they lock into place"; seed 1125; asked for 4 s; generated in 35.9 s; raw peak -4.56 dBFS, 0 clipped samples; bank gain +3.47 dB.
  - earshot: asked for "stone grinding" against 'thunder', 'a truck', 'an earthquake alarm': pass, strong (z +3.0, 100%). It sounds most like: digging in soil (z +3.2), a metal scrape (z +2.7), a knife chopping on a board (z +2.4).
  - Edits: source 2.585-2.860 s; raised-cosine fade-out 0.150-0.275 s; -4 dB in the mix.
- Layer: `E06_dust.wav` (blob `6fb647156bc66d218145e88c330a24b39ee57d81`)
  - Prompt: "a shimmering dissolve of fine gold dust drifting away, airy and dark, soft chimes fading, no music"; seed 1106; asked for 3 s; generated in 74.7 s; raw peak -7.87 dBFS, 0 clipped samples; bank gain +7.23 dB.
  - earshot: asked for "a soft shimmering sound" against 'an explosion', 'speech', 'a dog barking': pass, clear margin (z +1.4, 100%). It sounds most like: crisp hi-hats (z +3.4), a reverse cymbal swell (z +3.2), a glissando on bar chimes (z +2.8).
  - Edits: source 0.250-1.250 s; fade-in 30 ms; raised-cosine fade-out 0.400-1.000 s; -9 dB in the mix.

## Not heard

Nobody has listened to these. They were chosen and shaped by the bank's prompts and earshot's verdicts, and by
measured loudness, envelopes and spectrograms; offline preview mixes of the opening, a rematch and the reveal, at the
game's own gains, are in the work folder (game-patches/shots/opening-sound) for the creator to judge.
