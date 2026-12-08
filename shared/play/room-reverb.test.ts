import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { convolverNormalization, energy, placeImpulse, shapeImpulse, type HallShape } from "./room-reverb";

const RATE = 48000;
/** Seeded noise, decaying like the halls, so the tests are repeatable. */
function decaying(seconds: number, seed: number, channels = 2): Float32Array[] {
  let state = seed >>> 0;
  const random = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 2 ** 32; };
  const n = Math.floor(seconds * RATE);
  return Array.from({ length: channels }, () => Float32Array.from({ length: n }, (_, i) => (random() * 2 - 1) * Math.exp(-6.9 * i / n)));
}
const WOUND: HallShape = { predelay: 0.045, open: 0.2, close: 0.04, air: 0.04 };

test("the browser's normalisation is the spec's: a buffer at 0.00125 x 44100/rate RMS after scaling", () => {
  const ir = decaying(1, 1);
  const scale = convolverNormalization(ir, RATE);
  const rms = Math.sqrt(energy(ir) / ir[0].length) * scale;
  assert.ok(Math.abs(rms - 0.00125 * 44100 / RATE) < 1e-9);
  assert.ok(convolverNormalization([new Float32Array(10), new Float32Array(10)], RATE) > 0, "silence is protected");
});

test("the voices' hall plays the place at the energy the synthetic hall had", () => {
  const place = decaying(0.45, 2), synthetic = decaying(3.2, 3);
  const level = convolverNormalization(synthetic, RATE);
  const out = placeImpulse(place, synthetic, RATE)!;
  assert.equal(out[0].length, place[0].length, "the place's own length");
  assert.ok(Math.abs(energy(out) / (energy(synthetic) * level * level) - 1) < 1e-6);
  // Only a level change: the shape is the place's.
  assert.ok(Math.abs(out[0][1000] / place[0][1000] - out[1][5000] / place[1][5000]) < 1e-4);
});

test("a shaped hall starts with the place's reflections after its predelay and ends on the synthetic tail", () => {
  const place = decaying(0.45, 4), synthetic = decaying(3.8, 5);
  const level = convolverNormalization(synthetic, RATE);
  const out = placeImpulse(place, synthetic, RATE, WOUND)!;
  const pre = Math.floor(RATE * WOUND.predelay);
  assert.equal(out[0].length, synthetic[0].length);
  for (let i = 0; i < pre; i += 1) assert.equal(out[0][i], 0, "silent before the predelay");
  const end = out[0].length - 100;
  assert.ok(Math.abs(out[0][end] - synthetic[0][end] * level) < 1e-7, "the late tail is the synthetic hall's, as loud as it was");
  const ratio = energy(out) / (energy(synthetic) * level * level);
  assert.ok(Math.abs(ratio - 1) < 0.05, `the whole has the synthetic hall's energy (${ratio.toFixed(3)})`);
  // Darker: the shaped place has less high-frequency energy than the place (first difference as a crude high-pass).
  const shaped = shapeImpulse(place, WOUND, RATE);
  const hf = (x: Float32Array[]) => energy(x.map((d) => d.map((v, i) => i ? v - d[i - 1] : 0))) / energy(x);
  assert.ok(hf(shaped) < hf(place) * 0.5);
});

test("a silent or mismatched place gives null, so the synthetic hall stays", () => {
  const synthetic = decaying(1, 6);
  assert.equal(placeImpulse([new Float32Array(100), new Float32Array(100)], synthetic, RATE), null);
  assert.equal(placeImpulse(decaying(0.2, 7, 1), synthetic, RATE), null);
  assert.equal(placeImpulse([], synthetic, RATE), null);
});

test("each arena's baked impulse responses ship, small, with their manifest", () => {
  const manifest = readFileSync(fileURLToPath(new URL("../../web/src/audio/room-assets.ts", import.meta.url)), "utf8");
  for (const scene of ["scene-01", "scene-02"]) for (const kind of ["hall", "far"]) {
    const path = fileURLToPath(new URL(`../../web/src/assets/audio/rooms/${scene}-${kind}.wav`, import.meta.url));
    assert.ok(existsSync(path), `${scene}-${kind}.wav`);
    // 16-bit PCM, stereo, 48 kHz: exact (a perceptual codec's low-pass took the bright stone's top octave), and small.
    const head = readFileSync(path).subarray(0, 44);
    assert.equal(head.toString("ascii", 0, 4), "RIFF");
    assert.deepEqual([head.readUInt16LE(22), head.readUInt32LE(24), head.readUInt16LE(34)], [2, 48000, 16]);
    assert.ok(statSync(path).size < 160_000, "small enough to fetch with the match");
    assert.ok(manifest.includes(`${scene}-${kind}.wav`));
  }
});
