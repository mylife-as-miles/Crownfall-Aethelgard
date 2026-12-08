// The arenas' room impulse responses (web/src/assets/audio/rooms), baked offline with Steam Audio (Apache-2.0) from
// each arena's real geometry; how, and what they measure, is in web/sound-design/rooms/README.md. Binaural stereo
// (Steam Audio's ambisonics decode with its default HRTF), 16-bit WAV at 48 kHz (exact: MP3's low-pass took the bright
// stone's top octave), normalised to the direct sound from the board to the player's seat. shared/play/room-reverb.ts
// turns them into what the match's three convolvers play.
import type { GamePortSetting } from "../../../shared/play/match";

export interface RoomImpulses {
  /** From the board (four sources, one per quadrant) to the player's seat. */
  hall: string;
  /** From 25 m beyond the board to the player's seat: the dead's hall starts here. */
  far: string;
}

export const ROOM_IMPULSES: Readonly<Record<GamePortSetting, RoomImpulses>> = {
  "scene-01": {
    hall: new URL("../assets/audio/rooms/scene-01-hall.wav", import.meta.url).href,
    far: new URL("../assets/audio/rooms/scene-01-far.wav", import.meta.url).href,
  },
  "scene-02": {
    hall: new URL("../assets/audio/rooms/scene-02-hall.wav", import.meta.url).href,
    far: new URL("../assets/audio/rooms/scene-02-far.wav", import.meta.url).href,
  },
};
