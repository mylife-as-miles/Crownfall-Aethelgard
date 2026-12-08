/**
 * The board moves (web/src/assets/chess/board-moves, docs/MOTIONBRICKS_INTAKE.md "Pieces"): every rigged figure's
 * start, walk, stops and stepping turns, made with NVIDIA MotionBricks from the figure's own stance and walk. The GLBs
 * are read from disk and put through the runtime's own validators, and the joins the runtime relies on are checked:
 * a start ends on the walk frame it names, each stop begins on its walk frame, every start and stop ends or begins in
 * the stance, and a turn ends in the stance turned by its angle. Also the ragdoll handover's timing.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type * as THREE from "three";
import { BOARD_MOVES_VERSION, hasBoardMoveLibrary, supportsBoardMoveSource, validateBoardMoveMetadata } from "../../web/src/scene/boardMoveLibrary";
import { rootTravelOf, validateCombatTracks } from "../../web/src/scene/combatAnimationLibrary";
import { RAGDOLL_HANDOVER_SHARE, RAGDOLL_HANDOVER_UNPLANNED, ragdollHandover } from "../../web/src/scene/death/ragdoll/handover";

const file = (path: string) => readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)));
const folder = "web/src/assets/chess/board-moves";
const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const FIGURES = ["w", "b", "e", "k"].flatMap(army => ["p", "n", "r", "b", "q", "k"].map(kind => `${army}${kind}`));
const NOTICE = "Licensed by NVIDIA Corporation under the NVIDIA Open Model Agreement.";

interface Track { name: string; times: Float32Array; values: Float32Array; getValueSize(): number }
interface Clip { name: string; duration: number; tracks: Track[]; extras: any }

function readLibrary(bytes: Buffer): Clip[] {
  assert.equal(bytes.toString("ascii", 0, 4), "glTF");
  const jsonLength = bytes.readUInt32LE(12), doc = JSON.parse(bytes.toString("utf8", 20, 20 + jsonLength));
  const bin = bytes.subarray(20 + jsonLength + 8);
  const read = (index: number): Float32Array => {
    const accessor = doc.accessors[index], view = doc.bufferViews[accessor.bufferView];
    const width = { SCALAR: 1, VEC3: 3, VEC4: 4 }[accessor.type as "SCALAR" | "VEC3" | "VEC4"];
    const offset = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0), out = new Float32Array(accessor.count * width);
    for (let i = 0; i < out.length; i++) out[i] = bin.readFloatLE(offset + i * 4);
    return out;
  };
  return (doc.animations as any[]).map(animation => {
    const tracks: Track[] = animation.channels.map((channel: any) => {
      const sampler = animation.samplers[channel.sampler], node = doc.nodes[channel.target.node].name as string, path = channel.target.path as string;
      const size = path === "rotation" ? 4 : 3;
      return { name: `${node}.${path === "translation" ? "position" : "quaternion"}`, times: read(sampler.input), values: read(sampler.output), getValueSize: () => size };
    });
    return { name: animation.name, duration: Math.max(...tracks.map(t => t.times[t.times.length - 1])), tracks, extras: animation.extras?.crownfall };
  });
}
const asClip = (clip: Clip) => clip as unknown as THREE.AnimationClip;
const quat = (track: Track, frame: number) => [...track.values.subarray(frame * 4, frame * 4 + 4)];
const angle = (a: number[], b: number[]) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) * 180 / Math.PI;
/** The largest joint rotation between two frames of two clips, hips aside (degrees). */
function poseGap(a: Clip, fa: number, b: Clip, fb: number, skipHips = false): number {
  let worst = 0;
  for (const track of a.tracks) {
    if (!track.name.endsWith(".quaternion") || (skipHips && track.name.startsWith("Hips."))) continue;
    const other = b.tracks.find(t => t.name === track.name);
    if (other) worst = Math.max(worst, angle(quat(track, fa), quat(other, fb)));
  }
  return worst;
}

for (const figure of FIGURES) {
  test(`${figure}: the board moves load, name their sources and join where the runtime joins them`, () => {
    assert.ok(hasBoardMoveLibrary(figure));
    const bytes = file(`${folder}/${figure}.glb`), sidecar = JSON.parse(file(`${folder}/${figure}.json`).toString());
    assert.equal(sidecar.version, BOARD_MOVES_VERSION);
    assert.equal(sidecar.sha256, sha256(bytes));
    assert.equal(sidecar.bytes, bytes.length);
    const provenance = JSON.parse(file(`${folder}/provenance.json`).toString());
    assert.equal(provenance.tool.notice, NOTICE);
    assert.match(provenance.tool.licence, /NVIDIA Open Model Agreement/);
    assert.equal(provenance.figures[figure].sha256, sidecar.sha256, "the provenance names these exact bytes");
    const rig = sidecar.sources.find((source: any) => source.role === "rigged");
    assert.ok(supportsBoardMoveSource(figure, rig.url), `${figure} names the rig the runtime renders`);
    const clips = readLibrary(bytes), byId = new Map(clips.map(clip => [clip.name, clip]));
    for (const clip of clips) {
      validateCombatTracks(asClip(clip));
      const meta = validateBoardMoveMetadata(clip.extras, figure, asClip(clip));
      assert.equal(meta.id, clip.name);
      assert.equal(clip.extras.source?.notice, NOTICE, "NVIDIA's notice travels with every clip");
      // Only the pelvis moves through space.
      for (const track of clip.tracks) if (track.name.endsWith(".position")) assert.equal(track.name, "Hips.position");
    }
    const start = byId.get("move.start")!, walk = byId.get("move.walk")!;
    assert.ok(start && walk, "a start and a walk");
    const stops = clips.filter(clip => clip.name.startsWith("move.stop-"));
    assert.equal(stops.length, 4, "a stop from each quarter of the walk");
    const turns = clips.filter(clip => clip.name.startsWith("move.turn-"));
    assert.deepEqual(turns.map(t => t.name).sort(), ["move.turn-180", "move.turn-l135", "move.turn-l45", "move.turn-l90", "move.turn-r135", "move.turn-r45", "move.turn-r90"]);
    // The walk loops; the start ends on its walk frame; each stop begins on its walk frame.
    assert.ok(poseGap(walk, 0, walk, walk.tracks[0].times.length - 1) < 2, "the walk closes on itself");
    assert.ok(poseGap(start, start.tracks[0].times.length - 1, walk, start.extras.walk.phaseFrame) < 1.5, "the start hands over to the walk");
    for (const stop of stops) assert.ok(poseGap(stop, 0, walk, stop.extras.walk.phaseFrame) < 1.5, `${stop.name} picks up the walk`);
    // A start leaves the stance and a stop comes back to it (frame 0 of each and the last of each stop agree).
    for (const stop of stops) assert.ok(poseGap(stop, stop.tracks[0].times.length - 1, start, 0) < 1.5, `${stop.name} ends in the stance`);
    for (const turn of turns) assert.ok(poseGap(turn, 0, start, 0) < 1.5, `${turn.name} starts in the stance`);
    // Turns end in the stance with only the pelvis turned.
    for (const turn of turns) assert.ok(poseGap(turn, turn.tracks[0].times.length - 1, start, 0, true) < 1.5, `${turn.name} ends in the stance`);
    // Starts, stops and the two short steps go forward; the walk and the turns stay where they are.
    const steps = clips.filter(clip => clip.name.startsWith("move.step-"));
    assert.deepEqual(steps.map(c => c.name).sort(), ["move.step-25", "move.step-50"]);
    for (const step of steps) assert.ok(poseGap(step, 0, start, 0) < 1.5 && poseGap(step, step.tracks[0].times.length - 1, start, 0) < 1.5, `${step.name} goes stance to stance`);
    for (const clip of [start, ...stops, ...steps]) {
      const travel = rootTravelOf(asClip(clip));
      assert.ok(travel && travel.net.z > 0 && Math.abs(travel.net.x) < travel.net.z * .2, `${clip.name} travels forward`);
    }
    assert.ok(walk.extras.walk.speed > 0);
  });
}

test("the ragdoll takes a fall over on the body's way down, not on the frame of the blow", () => {
  // A fight's death clip with its landing: physics takes over part-way to the floor.
  assert.equal(ragdollHandover({ land: 1 }, 2), RAGDOLL_HANDOVER_SHARE);
  assert.ok(ragdollHandover({ land: .5 }, .8) > .25 && ragdollHandover({ land: .5 }, .8) < .5);
  // A clip that lands at once (or a skipped death) is handed over at once.
  assert.equal(ragdollHandover({ land: .1 }, .8), 0);
  assert.equal(ragdollHandover({ land: 1 }, 0), 0);
  // A figure's own death with no known landing plays only its first moments.
  assert.equal(ragdollHandover(null, 3), RAGDOLL_HANDOVER_UNPLANNED);
  assert.ok(ragdollHandover(null, .5) <= .5 * .3 + 1e-9);
});
