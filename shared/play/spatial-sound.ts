/**
 * 3D sound in a match: where a sound that happens somewhere on the board is put for the listener, and which panner
 * plays it. Pure arithmetic, shared by the mixer (web/src/audio/audioManager.ts) and its tests; the mixer turns the
 * result into a Web Audio PannerNode (HRTF, or equal-power on the Low tier and where HRTF is missing) and falls back
 * to the stereo pan the sound always had whenever any of this cannot be done.
 *
 * Positions are the match's world units (one square is 1.02; the arena is drawn at 1/2.3, so a unit is 2.3 m of the
 * authored hall). The listener is the camera on desktop and the tracked head in a headset.
 */

export type Vec3 = readonly [number, number, number];

/** Where the listener is and which way it faces (forward and up need not be unit length or exactly perpendicular). */
export interface ListenerPose {
  readonly position: Vec3;
  readonly forward: Vec3;
  readonly up: Vec3;
}

/**
 * "screen": the desktop camera, high over the board and looking down at it through a flat screen. Placement is kept
 * gentle there (see SPATIAL_SOUND.screen). "head": a tracked head in a headset, where a sound is put exactly where
 * it is, because the player's own head movement then makes sense of it.
 */
export type ListenerView = "screen" | "head";

export type PanningModel = "HRTF" | "equalpower";

export const SPATIAL_SOUND = {
  distanceModel: "inverse",
  /**
   * Full level out to here. The desktop camera is 10.5 units from the board's centre (scene/viewport.ts) and a
   * headset's god's-eye head 9 to 11, so a piece in the middle of the board plays at the level it was mixed at, and
   * a nearer one is never louder than that.
   */
  refDistance: 10,
  /**
   * Gentle: from the desktop camera the far corner of the board (14.2 units) is 2.4 dB down and the near corner
   * (8.9) not at all, so far pieces still read clearly; a summon high in the sky (30 units) is 8 dB down.
   */
  rolloffFactor: 0.8,
  /**
   * The inverse model has no floor of its own (the Web Audio spec applies maxDistance to the linear model only), so
   * placeSound() pulls anything farther than this in to it: at most 14.6 dB down.
   */
  maxDistance: 60,
  screen: {
    /**
     * Left and right are compressed smoothly towards this angle (tanh), so a duel camera cutting in close, or a sound
     * just off the frame, never snaps hard into one ear. From the desktop camera the board itself spans about +-20
     * to 28 degrees and is barely changed.
     */
    maxAzimuth: (50 * Math.PI) / 180,
    /**
     * The camera looks down on the board from about 37 degrees up. Heard at that elevation every piece would come from
     * under the listener; scaled by this they sit just below ear level, in front, where the screen is.
     */
    elevationScale: 0.3,
  },
  /** A sound at the listener itself (a degenerate direction) is put this far straight ahead. */
  nearest: 0.05,
  /**
   * Two peaking filters ahead of an HRTF panner, so a placed sound is about as loud as its stereo pan was. Chrome's
   * HRTF, measured with noise at seven board squares from the desktop camera, is +3 dB at 125-250 Hz, -3.4 dB at 1 kHz
   * and -9 to -12 dB at 6-8 kHz (the pinna's notch for a source in front and below) against the old pan's flat -3 dB;
   * spoken lines, strong at 125-250 Hz, came out up to 6 dB louder and steel up to 6 dB quieter. Fitted (K-weighted
   * loudness, BS.1770) on 120 of the match's voice clips and 120 of its effects, placed minus panned goes from
   * +2.4 dB +- 1.7 to 0.0 +- 0.5 for the voices and from +1.5 dB +- 2.5 to 0.0 +- 0.8 for the effects. The notch is
   * mostly kept (+2.5 to +4.5 of its 9-12 dB): it is the direction. Equal-power panning needs none.
   */
  hrtfEqualisation: {
    voice: [
      { frequency: 200, Q: 0.8, gain: -8.5 },
      { frequency: 8000, Q: 1.2, gain: 2.5 },
    ],
    effect: [
      { frequency: 200, Q: 0.8, gain: -8 },
      { frequency: 8000, Q: 1.2, gain: 4.5 },
    ],
  },
} as const;

/**
 * The panner model to use, or null to keep the plain stereo pan: 3D sound off, or no PannerNode at all. The Low tier,
 * and a browser without HRTF, get equal-power panning: cheaper, and still placed and distance-attenuated.
 */
export function spatialModel(options: { enabled: boolean; lowTier: boolean; hrtf: boolean; panner: boolean }): PanningModel | null {
  if (!options.enabled || !options.panner) return null;
  return options.lowTier || !options.hrtf ? "equalpower" : "HRTF";
}

const finite = (v: Vec3) => Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];

/** The listener's right, up and forward as unit vectors, or null when its pose is degenerate. */
export function listenerFrame(listener: ListenerPose): { right: Vec3; up: Vec3; forward: Vec3 } | null {
  if (!finite(listener.position) || !finite(listener.forward) || !finite(listener.up)) return null;
  const f = length(listener.forward);
  if (f < 1e-9) return null;
  const forward = scale(listener.forward, 1 / f);
  const r = cross(forward, listener.up);
  const rl = length(r);
  if (rl < 1e-9) return null;
  const right = scale(r, 1 / rl);
  return { right, up: cross(right, forward), forward };
}

/**
 * A source as the listener hears it: azimuth (radians, 0 ahead, positive to the right), elevation (positive up) and
 * distance, in the listener's own frame. Null when anything is not finite.
 */
export function relativeDirection(source: Vec3, listener: ListenerPose): { azimuth: number; elevation: number; distance: number } | null {
  const frame = listenerFrame(listener);
  if (!frame || !finite(source)) return null;
  const d: Vec3 = [source[0] - listener.position[0], source[1] - listener.position[1], source[2] - listener.position[2]];
  const distance = length(d);
  if (distance < 1e-9) return { azimuth: 0, elevation: 0, distance: 0 };
  const x = dot(d, frame.right), y = dot(d, frame.up), z = dot(d, frame.forward);
  return { azimuth: Math.atan2(x, z), elevation: Math.asin(Math.max(-1, Math.min(1, y / distance))), distance };
}

/**
 * Where the PannerNode for a sound at `source` goes, in world units, with the listener at `listener`. "head" keeps the
 * true position; "screen" brings a sound behind the camera round to the front (a desktop player faces the screen),
 * compresses left-right smoothly to SPATIAL_SOUND.screen.maxAzimuth and lifts it towards ear level. Both keep the
 * distance, pulled in to maxDistance. Null when the source or the pose is not finite: the caller keeps its stereo pan.
 */
export function placeSound(source: Vec3, listener: ListenerPose, view: ListenerView): Vec3 | null {
  const frame = listenerFrame(listener);
  const heard = relativeDirection(source, listener);
  if (!frame || !heard) return null;
  const p = listener.position;
  const distance = Math.min(SPATIAL_SOUND.maxDistance, heard.distance);
  if (distance < SPATIAL_SOUND.nearest) {
    const at = scale(frame.forward, SPATIAL_SOUND.nearest);
    return [p[0] + at[0], p[1] + at[1], p[2] + at[2]];
  }
  let { azimuth, elevation } = heard;
  if (view === "screen") {
    if (Math.abs(azimuth) > Math.PI / 2) azimuth = Math.sign(azimuth) * (Math.PI - Math.abs(azimuth));
    const max = SPATIAL_SOUND.screen.maxAzimuth;
    azimuth = max * Math.tanh(azimuth / max);
    elevation *= SPATIAL_SOUND.screen.elevationScale;
  }
  const x = distance * Math.cos(elevation) * Math.sin(azimuth);
  const y = distance * Math.sin(elevation);
  const z = distance * Math.cos(elevation) * Math.cos(azimuth);
  return [
    p[0] + frame.right[0] * x + frame.up[0] * y + frame.forward[0] * z,
    p[1] + frame.right[1] * x + frame.up[1] * y + frame.forward[1] * z,
    p[2] + frame.right[2] * x + frame.up[2] * y + frame.forward[2] * z,
  ];
}

/** The level the inverse distance model leaves at `distance` with SPATIAL_SOUND's settings (as a PannerNode computes it). */
export function distanceGain(distance: number): number {
  const { refDistance, rolloffFactor, maxDistance } = SPATIAL_SOUND;
  const d = Math.min(maxDistance, Math.max(distance, refDistance));
  return refDistance / (refDistance + rolloffFactor * (d - refDistance));
}
