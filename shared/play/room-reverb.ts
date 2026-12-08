/**
 * The match's three halls, made from the place the match is staged in. Each arena has two impulse responses baked
 * offline with Steam Audio from its real geometry (web/sound-design/rooms/README.md): `hall`, from the board to the
 * player's seat, and `far`, from 25 m beyond the board. This file turns them into what each convolver plays:
 *
 * - the voices' hall (audioManager `reverb`) plays the place's `hall` as it is;
 * - the wounds' and the dead's halls (`woundHall`, `shadeHall`) start with the place's own reflections (`hall` and
 *   `far`), later and darker by their shapes, and hand over to their long synthetic tails as those reflections die
 *   away: the arenas are open to the sky and ring for under half a second, and those two halls are the mix's devices
 *   (a cut ringing on in the cold; the dead heard from far off), not the room.
 *
 * Every hall is level-matched to the energy its synthetic predecessor had as the browser played it (ConvolverNode
 * normalize on), so the sends and wets that were measured against those halls keep their meaning. The baked IRs carry
 * their physical level relative to the direct sound; the report in the README gives that too.
 */

export interface HallShape {
  /** Seconds before the first reflection. */
  predelay: number;
  /** The one-pole low-pass on the tail: its coefficient at the start, and at the end. */
  open: number;
  close: number;
  /** How much unfiltered air is left in the tail, fading out over it. */
  air: number;
}

type Channels = readonly Float32Array[];

/** Mean energy per channel. */
export function energy(channels: Channels): number {
  let total = 0;
  for (const data of channels) for (let i = 0; i < data.length; i += 1) total += data[i] * data[i];
  return channels.length ? total / channels.length : 0;
}

/** The scale a ConvolverNode applies to a buffer when `normalize` is on (Web Audio spec, normalizationScale). */
export function convolverNormalization(channels: Channels, sampleRate: number): number {
  const length = channels[0]?.length ?? 0;
  let power = 0;
  for (const data of channels) for (let i = 0; i < data.length; i += 1) power += data[i] * data[i];
  power = Math.sqrt(power / Math.max(1, channels.length * length));
  if (!Number.isFinite(power) || power < 0.000125) power = 0.000125;
  let scale = (1 / power) * 0.00125 * (44100 / sampleRate);
  if (channels.length === 4) scale *= 0.5;
  return scale;
}

/** `place` later and darker by `shape`: the same one-pole low-pass, closing over the tail, as the synthetic halls. */
export function shapeImpulse(place: Channels, shape: HallShape, sampleRate: number): Float32Array[] {
  const pre = Math.floor(sampleRate * shape.predelay);
  return place.map((data) => {
    const out = new Float32Array(data.length + pre);
    let low = 0;
    for (let i = 0; i < data.length; i += 1) {
      const t = i / data.length;
      const k = shape.open - (shape.open - shape.close) * t;
      low += k * (data[i] - low);
      out[pre + i] = low + data[i] * shape.air * (1 - t);
    }
    return out;
  });
}

/**
 * What a place's convolver plays (normalize off). Without `shape`: `place` scaled to the energy `synthetic` had as
 * the browser normalised it. With `shape`: `place` shaped, plus `synthetic`'s own tail (at the level the browser gave
 * it) faded in with a raised cosine across the shaped reflections, the place's part scaled so the whole has the
 * synthetic hall's energy. Null when the place's IR is silent or not the same channel count.
 */
export function placeImpulse(place: Channels, synthetic: Channels, sampleRate: number, shape?: HallShape): Float32Array[] | null {
  if (!place.length || place.length !== synthetic.length) return null;
  const level = convolverNormalization(synthetic, sampleRate);
  const target = energy(synthetic) * level * level;
  if (!shape) {
    const own = energy(place);
    if (!(own > 0) || !(target > 0)) return null;
    const gain = Math.sqrt(target / own);
    return place.map((data) => data.map((v) => v * gain));
  }
  const early = shapeImpulse(place, shape, sampleRate);
  const own = energy(early);
  if (!(own > 0) || !(target > 0)) return null;
  const pre = Math.floor(sampleRate * shape.predelay);
  const handover = early[0].length;
  const length = Math.max(handover, synthetic[0].length);
  const tail = synthetic.map((data) => {
    const out = new Float32Array(length);
    for (let i = 0; i < data.length; i += 1) {
      const t = i <= pre ? 0 : i >= handover ? 1 : (i - pre) / (handover - pre);
      out[i] = data[i] * level * (0.5 - 0.5 * Math.cos(Math.PI * t));
    }
    return out;
  });
  const gain = Math.sqrt(Math.max(0, target - energy(tail)) / own);
  return tail.map((out, c) => {
    const data = early[c];
    for (let i = 0; i < data.length; i += 1) out[i] += data[i] * gain;
    return out;
  });
}
