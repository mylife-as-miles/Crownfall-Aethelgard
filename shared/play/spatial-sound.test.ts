import assert from "node:assert/strict";
import test from "node:test";
import { distanceGain, placeSound, relativeDirection, spatialModel, SPATIAL_SOUND, type ListenerPose, type Vec3 } from "./spatial-sound";

const deg = (radians: number) => (radians * 180) / Math.PI;
const db = (gain: number) => 20 * Math.log10(gain);
/** The authored desktop shot (scene/viewport.ts): 10.5 from the centre, 8.6 back and 6.4 up, looking at the board. */
const desk: ListenerPose = { position: [0, 6.4, 8.6], forward: [0, -6.4, -8.6], up: [0, 1, 0] };
/** A headset's god's-eye head (XR_GOD: scale 9, table 0.82 m, 0.8 m back; seated eyes 1.2 m), looking at the board. */
const head: ListenerPose = { position: [0, 3.4, 7.2], forward: [0, -3.4, -7.2], up: [0, 1, 0] };
/** squareToWorld (scene/board.ts): TILE 1.02, a1 at the near left. */
const square = (file: number, rank: number): Vec3 => [(file - 3.5) * 1.02, 0.4, (3.5 - rank) * 1.02];
const heardAt = (source: Vec3, listener: ListenerPose, view: "screen" | "head") => relativeDirection(placeSound(source, listener, view)!, listener)!;

test("a sound straight ahead stays straight ahead, at its distance", () => {
  const at = heardAt([0, 0.4, 0], desk, "screen");
  assert.ok(Math.abs(at.azimuth) < 1e-9);
  assert.ok(Math.abs(at.distance - Math.hypot(6.0, 8.6)) < 1e-9);
});

test("the board's files are placed left to right, mirrored, and gently from the high desktop camera", () => {
  for (let rank = 0; rank < 8; rank += 1) {
    const left = heardAt(square(0, rank), desk, "screen"), right = heardAt(square(7, rank), desk, "screen");
    assert.ok(left.azimuth < 0 && right.azimuth > 0, `rank ${rank + 1} reads left to right`);
    assert.ok(Math.abs(left.azimuth + right.azimuth) < 1e-9, "the a and h files are mirror images");
    assert.ok(Math.abs(deg(right.azimuth)) <= 30, `rank ${rank + 1}: the board spans at most +-30 degrees (${deg(right.azimuth).toFixed(1)})`);
    // Farther ranks are narrower, as they look on screen.
    if (rank > 0) assert.ok(right.azimuth < heardAt(square(7, rank - 1), desk, "screen").azimuth + 1e-9);
  }
});

test("on the desktop nothing is ever placed beyond the screen's gentle width, behind, or far below", () => {
  const max = deg(SPATIAL_SOUND.screen.maxAzimuth);
  // A duel camera cut in close to the fighters: one at its side, one behind it, one right under it.
  const close: ListenerPose = { position: [0, 0.9, 1.2], forward: [0, -0.2, -1], up: [0, 1, 0] };
  for (const source of [[1.5, 0.4, 1.2], [-1.5, 0.4, 1.2], [0.3, 0.4, 3], [0, 0, 1.2], [-4, 0.4, 0.5]] as Vec3[]) {
    const at = heardAt(source, close, "screen");
    assert.ok(Math.abs(deg(at.azimuth)) < max, `azimuth ${deg(at.azimuth).toFixed(1)} within ${max}`);
    assert.ok(Math.abs(at.azimuth) < Math.PI / 2, "in front of the player");
    assert.ok(deg(at.elevation) > -30, "not from under the player");
  }
});

test("a headset hears the true position: behind stays behind, below stays below", () => {
  const behind: Vec3 = [0.5, 3.4, 12];
  const at = heardAt(behind, head, "head");
  const truth = relativeDirection(behind, head)!;
  assert.ok(Math.abs(at.azimuth - truth.azimuth) < 1e-9 && Math.abs(at.elevation - truth.elevation) < 1e-9);
  assert.ok(Math.abs(at.azimuth) > Math.PI / 2);
  const level: ListenerPose = { ...head, forward: [0, 0, -1] };
  assert.ok(deg(heardAt(square(3, 0), level, "head").elevation) < -20, "the near ranks are well below a seated giant looking level");
});

test("far pieces still read clearly, and nothing far away falls below the floor", () => {
  const near = Math.hypot(square(7, 0)[0], 6.0, 8.6 - square(7, 0)[2]);
  const far = Math.hypot(square(7, 7)[0], 6.0, 8.6 - square(7, 7)[2]);
  assert.equal(distanceGain(near), 1, "a near piece is not louder than it was mixed");
  assert.ok(db(distanceGain(far)) > -3, `the far corner is ${db(distanceGain(far)).toFixed(1)} dB down`);
  assert.ok(db(distanceGain(far)) < -1, "but distance is still heard");
  const sky: Vec3 = [0, 400, -900];
  assert.ok(Math.abs(heardAt(sky, desk, "screen").distance - SPATIAL_SOUND.maxDistance) < 1e-6, "pulled in to maxDistance");
  assert.ok(db(distanceGain(1e6)) > -15);
});

test("a sound at the listener, or a broken pose or position, never throws", () => {
  const at = placeSound(desk.position, desk, "screen")!;
  assert.ok(at.every(Number.isFinite));
  assert.equal(placeSound([NaN, 0, 0], desk, "screen"), null);
  assert.equal(placeSound([0, 0, 0], { ...desk, forward: [0, 0, 0] }, "head"), null);
  assert.equal(placeSound([0, 0, 0], { ...desk, forward: [0, 1, 0] }, "head"), null, "forward parallel to up");
  assert.equal(placeSound([0, 0, 0], { ...desk, position: [Infinity, 0, 0] }, "screen"), null);
});

test("HRTF when it can, equal-power on the Low tier or without HRTF, the old stereo pan when 3D sound is off", () => {
  assert.equal(spatialModel({ enabled: true, lowTier: false, hrtf: true, panner: true }), "HRTF");
  assert.equal(spatialModel({ enabled: true, lowTier: true, hrtf: true, panner: true }), "equalpower");
  assert.equal(spatialModel({ enabled: true, lowTier: false, hrtf: false, panner: true }), "equalpower");
  assert.equal(spatialModel({ enabled: false, lowTier: false, hrtf: true, panner: true }), null);
  assert.equal(spatialModel({ enabled: true, lowTier: false, hrtf: true, panner: false }), null);
});
