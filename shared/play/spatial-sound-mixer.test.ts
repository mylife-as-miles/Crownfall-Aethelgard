/**
 * The match mixer's 3D sound and arena halls (web/src/audio/audioManager.ts), on a recording stand-in for Web Audio:
 * which panner each sound gets, that a sound is never lost because it could not be placed, which sounds stay
 * unplaced, and how the halls change with the place.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { AudioManager } from "../../web/src/audio/audioManager";
import { GAMBIT_CLIPS } from "../../web/src/audio/gambit-assets";
import { placeSound, SPATIAL_SOUND, type Vec3 } from "./spatial-sound";

class Param {
  constructor(public value = 0) {}
  setValueAtTime(v: number) { this.value = v; return this; }
  linearRampToValueAtTime(v: number) { this.value = v; return this; }
  exponentialRampToValueAtTime(v: number) { this.value = v; return this; }
  cancelScheduledValues() { return this; }
}
class Node {
  outputs: Node[] = [];
  channelCount = 2;
  channelCountMode = "max";
  constructor(public kind: string) {}
  connect(to: Node) { this.outputs.push(to); return to; }
  disconnect() { this.outputs = []; }
}
class Buffer {
  data: Float32Array[];
  constructor(public numberOfChannels: number, public length: number, public sampleRate: number) {
    this.data = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  }
  get duration() { return this.length / this.sampleRate; }
  getChannelData(c: number) { return this.data[c]; }
}

interface Options { panner?: "ok" | "throws" | "no-hrtf" | "missing"; decode?: "ok" | "fails" }
function fakeContext(options: Options = {}) {
  const made: Node[] = [];
  const make = <T extends Node>(node: T) => { made.push(node); return node; };
  const ctx = {
    state: "running", currentTime: 0, sampleRate: 48000, destination: new Node("destination"),
    listener: { positionX: new Param(), positionY: new Param(), positionZ: new Param(), forwardX: new Param(), forwardY: new Param(), forwardZ: new Param(-1), upX: new Param(), upY: new Param(1), upZ: new Param() },
    createGain: () => make(Object.assign(new Node("gain"), { gain: new Param(1) })),
    createBiquadFilter: () => make(Object.assign(new Node("filter"), { type: "", frequency: new Param(), Q: new Param(), gain: new Param() })),
    createStereoPanner: () => make(Object.assign(new Node("stereo"), { pan: new Param() })),
    createDynamicsCompressor: () => make(Object.assign(new Node("limiter"), { threshold: new Param(), knee: new Param(), ratio: new Param(), attack: new Param(), release: new Param() })),
    createConvolver: () => make(Object.assign(new Node("convolver"), { normalize: true, buffer: null as Buffer | null })),
    createBufferSource: () => make(Object.assign(new Node("source"), { buffer: null, playbackRate: new Param(1), start() {}, stop() {}, onended: null })),
    createOscillator: () => make(Object.assign(new Node("osc"), { type: "", frequency: new Param(), start() {}, stop() {} })),
    createBuffer: (channels: number, length: number, rate: number) => new Buffer(channels, length, rate),
    decodeAudioData: async () => {
      if (options.decode === "fails") throw new Error("cannot decode");
      const b = new Buffer(2, 9600, 48000);
      for (const d of b.data) for (let i = 720; i < d.length; i += 1) d[i] = Math.sin(i * 1.7) * Math.exp(-i / 2000);
      return b;
    },
    ...(options.panner === "missing" ? {} : {
      createPanner: () => {
        if (options.panner === "throws") throw new Error("no panner today");
        let model = "equalpower";
        const panner = Object.assign(new Node("panner"), {
          distanceModel: "", refDistance: 0, rolloffFactor: 0, maxDistance: 0,
          positionX: new Param(), positionY: new Param(), positionZ: new Param(),
        });
        // A browser without HRTF keeps its equal-power model when asked for HRTF.
        Object.defineProperty(panner, "panningModel", {
          get: () => model,
          set: (value: string) => { if (!(options.panner === "no-hrtf" && value === "HRTF")) model = value; },
        });
        return make(panner);
      },
    }),
    resume: async () => {}, suspend: async () => {}, close: async () => {},
  };
  return { ctx, made };
}

/** A mixer on the stand-in context, its graph built, every clip "decoded" and the desktop camera listening. */
function mixer(options: Options = {}) {
  const { ctx, made } = fakeContext(options);
  (globalThis as unknown as { window: unknown }).window = { AudioContext: function () { return ctx; } };
  (globalThis as unknown as { fetch: unknown }).fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
  const m = new AudioManager();
  const inside = m as unknown as { graph(): unknown; buffers: Map<string, unknown> };
  inside.graph();
  for (const id of Object.keys(GAMBIT_CLIPS)) inside.buffers.set(id, new Buffer(1, 4800, 48000));
  m.setListener(DESK.position, DESK.forward, DESK.up, "screen");
  return { m, ctx, made };
}
const DESK = { position: [0, 6.4, 8.6] as Vec3, forward: [0, -6.4, -8.6] as Vec3, up: [0, 1, 0] as Vec3 };
const E5: Vec3 = [0.51, 0.4, -0.51];
const panners = (made: Node[]) => made.filter((n) => n.kind === "panner") as unknown as { panningModel: string; distanceModel: string; refDistance: number; rolloffFactor: number; positionX: Param; positionY: Param; positionZ: Param; channelCount: number }[];
const stereo = (made: Node[]) => made.filter((n) => n.kind === "stereo") as unknown as { pan: Param }[];

test("a blow on the board is placed with an HRTF panner where the rule puts it, with the board's distance settings", () => {
  const { m, made } = mixer();
  m.strike("p", { pan: 0.3, at: E5 });
  const [p] = panners(made);
  assert.ok(p, "a PannerNode was made");
  assert.equal(p.panningModel, "HRTF");
  assert.equal(p.distanceModel, "inverse");
  assert.equal(p.refDistance, SPATIAL_SOUND.refDistance);
  assert.equal(p.rolloffFactor, SPATIAL_SOUND.rolloffFactor);
  assert.equal(p.channelCount, 1, "a point source");
  const want = placeSound(E5, DESK, "screen")!;
  assert.deepEqual([p.positionX.value, p.positionY.value, p.positionZ.value].map((v) => +v.toFixed(9)), want.map((v) => +v.toFixed(9)));
  assert.equal(stereo(made).length, 0, "no stereo pan on top");
  assert.equal(m.spatialStatus.model, "HRTF");
  // The HRTF's equalisation sits right ahead of it, so a placed sound is about as loud as its stereo pan was.
  type Filter = Node & { type: string; frequency: Param; gain: Param };
  const feeding = (node: Node) => made.find((n) => n.outputs.includes(node)) as Filter;
  const last = feeding(p as unknown as Node), first = feeding(last);
  assert.deepEqual([first, last].map((f) => [f.type, f.frequency.value, f.gain.value]), SPATIAL_SOUND.hrtfEqualisation.effect.map((b) => ["peaking", b.frequency, b.gain]));
});

test("a sound is never lost because it could not be placed: it falls back on its stereo pan", () => {
  for (const panner of ["throws", "missing"] as const) {
    const { m, made } = mixer({ panner });
    const warn = console.warn; console.warn = () => {};
    try {
      assert.equal(m.cue("clash.shield.iron", { volume: 1, pan: 0.5, at: E5 }), true, `${panner}: the cue still sounds`);
      m.footstep({ pan: -0.4, at: E5, timbre: "plate" });
    } finally { console.warn = warn; }
    assert.equal(panners(made).length, 0);
    const pans = stereo(made).map((s) => +s.pan.value.toFixed(4));
    assert.ok(pans.includes(+(0.5 * 0.55).toFixed(4)), `${panner}: the cue at its old pan (${pans})`);
    assert.ok(pans.includes(+(-0.4 * 0.6).toFixed(4)), `${panner}: the step at its old pan`);
  }
  const { m, made } = mixer();
  m.strike("p", { pan: 0.3, at: [NaN, 0, 0] });
  assert.equal(panners(made).length, 0, "a position that is not finite is not placed");
  assert.ok(stereo(made).some((s) => Math.abs(s.pan.value - 0.3 * 0.55) < 1e-9));
});

test("3D sound off is the old stereo pan; the Low tier and a browser without HRTF place with equal power", () => {
  const off = mixer();
  off.m.configure({ spatialSound: false });
  off.m.strike("p", { pan: 0.3, at: E5 });
  assert.equal(panners(off.made).length, 0);
  assert.ok(stereo(off.made).some((s) => Math.abs(s.pan.value - 0.3 * 0.55) < 1e-9));
  const low = mixer();
  low.m.setSpatialTier(true);
  low.m.strike("p", { pan: 0.3, at: E5 });
  assert.equal(panners(low.made)[0].panningModel, "equalpower");
  assert.equal(low.made.filter((n) => n.kind === "filter" && (n as unknown as { type: string }).type === "peaking").length, 0, "equal power needs no equalisation");
  const noHrtf = mixer({ panner: "no-hrtf" });
  noHrtf.m.strike("p", { pan: 0.3, at: E5 });
  noHrtf.m.strike("p", { pan: 0.3, at: E5 });
  assert.equal(noHrtf.m.spatialStatus.model, "equalpower", "found out on the first sound");
  assert.equal(panners(noHrtf.made).at(-1)!.panningModel, "equalpower");
});

test("what has no place stays unplaced: unplaced calls, the turn knocks, a carried piece's inner voice, before any listener", () => {
  const { m, made } = mixer();
  m.turnCue("w");
  m.footstep({ pan: 0.2, timbre: "scuff" });
  m.npcLine({ clip: Object.keys(GAMBIT_CLIPS).find((id) => id.includes("npc"))!, pan: 0.4, at: E5, tier: 1, inner: true, gap: 0 });
  assert.equal(panners(made).length, 0);
  const fresh = mixer();
  fresh.m.clearListener();
  fresh.m.strike("p", { pan: 0.3, at: E5 });
  assert.equal(panners(fresh.made).length, 0, "no listener yet: the stereo pan");
});

test("a placed sound's hall send is taken before its panner, at a panned sound's old level", () => {
  const { m, made } = mixer();
  m.promote({ pan: 0.2, at: E5 });
  const [p] = panners(made) as unknown as Node[];
  // Back from the panner through its equalisation to the dry sound.
  let into = p;
  for (;;) {
    const fed = made.filter((n) => n.outputs.includes(into));
    assert.equal(fed.length, 1);
    into = fed[0];
    if (into.kind !== "filter" || (into as unknown as { type: string }).type !== "peaking") break;
  }
  const send = into.outputs.find((n) => n.kind === "gain") as unknown as { gain: Param; outputs: Node[] };
  assert.ok(send, "the dry sound feeds the send directly");
  assert.ok(Math.abs(send.gain.value - 0.35 * Math.SQRT1_2) < 1e-9);
  assert.equal(send.outputs[0].kind, "convolver");
});

test("the arena's halls replace the synthetic ones once they arrive, and a place that fails keeps them", async () => {
  const { m, made } = mixer();
  const convolvers = () => made.filter((n) => n.kind === "convolver") as unknown as { normalize: boolean; channelCount: number; buffer: Buffer; outputs: Node[] }[];
  assert.equal(m.spatialStatus.halls, "synthetic");
  assert.equal(convolvers().length, 3);
  m.setRoom("scene-01");
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(m.spatialStatus.halls, "baked");
  const baked = convolvers().slice(3);
  assert.equal(baked.length, 3, "three fresh convolvers");
  for (const hall of baked) {
    assert.equal(hall.normalize, false, "played at the level it was made at");
    assert.equal(hall.channelCount, 1, "a mono send into a binaural room");
    assert.equal(hall.outputs[0].kind, "gain", "on the hall's own return");
  }
  m.setRoom(null);
  assert.equal(m.spatialStatus.halls, "synthetic");
  assert.equal(convolvers().at(-1)!.normalize, true);

  const failing = mixer({ decode: "fails" });
  const warn = console.warn; console.warn = () => {};
  try {
    failing.m.setRoom("scene-02");
    for (let i = 0; i < 20; i += 1) await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 10));
  } finally { console.warn = warn; }
  assert.equal(failing.m.spatialStatus.halls, "synthetic");
  assert.equal(failing.m.spatialStatus.room, "scene-02");
});
