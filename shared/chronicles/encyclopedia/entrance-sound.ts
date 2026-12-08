// The Chronicles Library's sound, run on Web Audio (entrance-cues.ts holds the cues and their timing; this plays
// them). One runner serves both platforms: the desktop library (main game/src/chronicles/library/entrance-audio.ts)
// and the Quest (main-game-vr/src/crownfall-system.ts). It plays the entrance and the exit, the visitor's footsteps
// while they walk, the books taken, opened, put back and hovered, and the hall's ambience while they are inside.
//
// It borrows the menu's sound-effects bus (shared/menu/audio.ts, `effectsOutput()`), so the visitor's Master and
// Effects volume, the Sound Effects switch and every suspension (hidden page, pause, a film, the projected desktop)
// apply to it exactly as to the menu's own sounds. It never creates, resumes or closes an AudioContext: before the
// menu's audio is unlocked by a gesture there is no bus and nothing sounds. While `quiet()` is true (page hidden,
// game paused) nothing new starts, and the ambience and footsteps hold off until it is false again.
//
// Every sound is scheduled on the AudioContext's clock. Clips are fetched once per page and decoded once per
// context, on first use or ahead of it (`preload`); one that fails to load is left out in silence, and one that
// arrives too late to be in step with the picture is dropped. The hall's stone is a ConvolverNode on a short
// synthesized impulse (decaying, darkening noise after a few early reflections); the room tone, the candles, the
// hover tick and the air through the doors are synthesized, seeded so every visit sounds alike. A sound can be
// placed in space (the Quest's books) with an HRTF PannerNode, relative to the listener's head.
//
// Nothing here runs at import: no browser global is touched until a runner is made and used.
import type { EntranceRunTiming, EntranceStyle } from "./entrance";
import {
  AMBIENCE, BOOK_CUES, ENTRANCE_CLIPS, HOVER_GAP, WALK, clipSpan, entranceCues, footstepCue, libraryClips, pageTurn, strideAt,
  type EntranceClip, type EntranceCue, type EntranceCueMode, type LibraryBookAction,
} from "./entrance-cues";

/** Where the sound goes: the menu's effects bus, borrowed (never closed or disconnected), or null while locked. */
export interface EntranceSoundOutput {
  readonly context: BaseAudioContext;
  readonly destination: AudioNode;
}

/**
 * A place relative to the listener's head, in metres: x to the right, y up, z toward the back of the head, so a book
 * half a metre in front at eye height is { x: 0, y: 0, z: -0.5 } (three.js camera space, `camera.worldToLocal`).
 */
export interface LibrarySoundPlace { readonly x: number; readonly y: number; readonly z: number }

export interface LibrarySoundOptions {
  /** The bus to play into, asked for each time. Null while the menu's audio is locked, unsupported or gone. */
  output(): EntranceSoundOutput | null;
  /** The app's public folder, where `audio/chronicles/` is served. */
  readonly base: string | URL;
  /** True while nothing may start (the page hidden, the game paused). The bus is silenced then as well. */
  quiet?(): boolean;
  /** Fetches a clip's bytes (defaults to `fetch`); a rejection is treated as a missing clip. */
  load?(url: string): Promise<ArrayBuffer>;
  /** Milliseconds on a steady clock (defaults to `performance.now`), to keep a late start in step with the picture. */
  now?(): number;
  /** Numbers in [0, 1) for the footsteps' pitch and the ambience's page turns (defaults to a seeded sequence). */
  random?(): number;
}

export interface LibrarySoundState {
  /** The entrance or exit sounding now, if any. */
  readonly mode: EntranceCueMode | null;
  readonly style: EntranceStyle | null;
  /** Voices of that run started (or waiting on the context clock). */
  readonly voices: number;
  /** Cues of that run left out: a clip that failed to load, or arrived too late to be in step. */
  readonly dropped: number;
  /** The ambience is on (asked for; it sounds once there is a bus and nothing is quiet). */
  readonly ambience: boolean;
  /** The walking speed last given, 0..1 (0: standing). */
  readonly walking: number;
  /** Footsteps and book sounds started since the runner was made. */
  readonly steps: number;
  readonly books: number;
}

/** Plays the library's sound. Every method is safe to call at any time, any number of times; none throws. */
export interface LibrarySoundRunner {
  /**
   * The entrance (`enter`) or the doors closing (`exit`) in a style from `entranceStyle`; cuts a run still sounding.
   * `run` is the run's own phase lengths where it has them (the desktop hall's walk, timed by distance).
   */
  start(style: EntranceStyle, mode: EntranceCueMode, run?: EntranceRunTiming): void;
  /** The entrance or exit skipped to its end: what has not begun is cancelled and what sounds fades out at once. */
  skip(): void;
  /** Footsteps while the desktop visitor walks: speed 0..1 (0 stands still). Call when it changes, or every frame. */
  walk(speed: number): void;
  /** A book taken, opened, put back or hovered, optionally placed where the book is (head-relative metres). */
  book(action: LibraryBookAction, place?: LibrarySoundPlace): void;
  /** The hall's ambience while the visitor is in the library: on fades it in, off fades it out. */
  ambience(on: boolean): void;
  /** Fetches (and, once a bus exists, decodes) every clip ahead of first use. */
  preload(): void;
  /** Stops everything and lets go of the graph. The borrowed bus and context are left as they were. */
  dispose(): void;
  readonly state: LibrarySoundState;
}

/** How late a clip may begin and still be in step with the picture, in seconds. */
const LATE = 0.12;
/** A start waits this long for the menu's audio to unlock (the gesture that opened the library is resuming it). */
const UNLOCK_WAIT = 450;
const UNLOCK_POLL = 50;
const UNLOCK_TRIES = Math.ceil(UNLOCK_WAIT / UNLOCK_POLL);
/** Scheduled this far ahead, so nothing is in the past by the time the graph is built. */
const AHEAD = 0.025;
/** Skipping: what sounds fades over this long. */
const SKIP_FADE = 0.12;
const ROOM_SKIP_FADE = 0.25;
/** A new run cuts the last one this quickly. */
const CUT_FADE = 0.06;
/** The footstep and ambience clocks look this far ahead, every TICK ms. */
const LOOKAHEAD = 0.15;
const TICK = 50;

// ---------------------------------------------------------------- clips: fetched once per page, decoded once per context
const bytes = new Map<string, Promise<ArrayBuffer | null>>();
const decoded = new WeakMap<BaseAudioContext, Map<string, Promise<AudioBuffer | null>>>();

function fetchBytes(url: string, load: (url: string) => Promise<ArrayBuffer>): Promise<ArrayBuffer | null> {
  let pending = bytes.get(url);
  if (!pending) {
    pending = Promise.resolve().then(() => load(url)).catch(() => null);
    bytes.set(url, pending);
    // A failure may be the network: a later visit may try again.
    void pending.then((data) => { if (!data) bytes.delete(url); });
  }
  return pending;
}

function decodeClip(context: BaseAudioContext, url: string, load: (url: string) => Promise<ArrayBuffer>): Promise<AudioBuffer | null> {
  let forContext = decoded.get(context);
  if (!forContext) { forContext = new Map(); decoded.set(context, forContext); }
  let pending = forContext.get(url);
  if (!pending) {
    pending = fetchBytes(url, load).then((data) => {
      if (!data) return null;
      // decodeAudioData takes the buffer over; a copy keeps the fetched bytes for another context.
      return new Promise<AudioBuffer | null>((resolve) => {
        try {
          const result = context.decodeAudioData(data.slice(0), (buffer) => resolve(buffer), () => resolve(null));
          if (result && typeof result.then === "function") result.then(resolve, () => resolve(null));
        } catch { resolve(null); }
      });
    }).catch(() => null);
    const map = forContext;
    map.set(url, pending);
    void pending.then((buffer) => { if (!buffer) map.delete(url); });
  }
  return pending;
}

// ---------------------------------------------------------------- synthesized sound, seeded
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Synths { readonly impulse: AudioBuffer; readonly room: AudioBuffer; readonly air: AudioBuffer; readonly tick: AudioBuffer; readonly crackle: AudioBuffer }
const synths = new WeakMap<BaseAudioContext, Synths>();

/** Scales a channel to an RMS level. */
function level(data: Float32Array, rms: number): void {
  let sum = 0;
  for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
  const scale = rms / Math.sqrt(sum / data.length || 1);
  for (let i = 0; i < data.length; i++) data[i] *= scale;
}

/**
 * The hall: a stereo impulse of decaying noise, about two seconds to fall 60 dB, darkening as it fades (stone and
 * books soak up the highs), after a few early reflections off the near walls.
 */
function hallImpulse(context: BaseAudioContext): AudioBuffer {
  const rate = context.sampleRate, seconds = 2.2, decay = 1.9, predelay = 0.016;
  const length = Math.floor(rate * seconds);
  const buffer = context.createBuffer(2, length, rate);
  const reflections = [[0.011, 0.5], [0.019, 0.38], [0.027, 0.3], [0.041, 0.24], [0.053, 0.18]];
  for (let channel = 0; channel < 2; channel++) {
    const random = seeded(0x51ab + channel * 977), data = buffer.getChannelData(channel);
    let low = 0;
    for (let i = Math.floor(predelay * rate); i < length; i++) {
      const t = i / rate - predelay;
      // A one-pole low-pass that closes as the tail goes on: bright at first, dark by the end.
      const cutoff = 0.85 * Math.exp(-t * 1.6) + 0.05;
      low += cutoff * ((random() * 2 - 1) - low);
      const swell = Math.min(1, t / 0.012);
      data[i] = low * Math.exp((-6.9 * t) / decay) * swell;
    }
    for (const [time, gain] of reflections) {
      const at = Math.floor((time + channel * 0.0035) * rate);
      if (at < length) data[at] += gain * (channel ? -1 : 1) * 0.6;
    }
  }
  return buffer;
}

/** A seamless loop of noise, shaped by `shape` (a one-pole filter state per sample), crossfaded at its seam. */
function noiseLoop(context: BaseAudioContext, seconds: number, seed: number, shape: (white: number, state: { a: number; b: number }) => number): AudioBuffer {
  const rate = context.sampleRate, length = Math.floor(rate * seconds), fade = Math.floor(rate * 0.25);
  const buffer = context.createBuffer(1, length, rate), data = buffer.getChannelData(0);
  const random = seeded(seed), state = { a: 0, b: 0 };
  const raw = new Float32Array(length + fade);
  for (let i = 0; i < raw.length; i++) raw[i] = shape(random() * 2 - 1, state);
  for (let i = 0; i < length; i++) data[i] = raw[i];
  // The overrun is blended into the head, so the end runs into the start without a seam.
  for (let i = 0; i < fade; i++) { const w = i / fade; data[i] = raw[length + i] * (1 - w) + raw[i] * w; }
  let mean = 0;
  for (let i = 0; i < length; i++) mean += data[i];
  mean /= length;
  for (let i = 0; i < length; i++) data[i] -= mean;
  level(data, 0.1);
  return buffer;
}

function synthsFor(context: BaseAudioContext): Synths {
  let made = synths.get(context);
  if (!made) {
    made = {
      impulse: hallImpulse(context),
      // The room: a deep, slow rumble of air in a large stone space (brown noise), filtered further in the graph.
      room: noiseLoop(context, 4, 0x2f71, (white, s) => { s.a = (s.a + 0.02 * white) / 1.02; return s.a * 3.5; }),
      // Air: pink-ish noise for the rush through the doorway, swept by a band-pass in the graph.
      air: noiseLoop(context, 2, 0x7a1c, (white, s) => { s.a = 0.97 * s.a + white * 0.2; s.b = 0.6 * s.b + white * 0.4; return s.a + s.b * 0.5; }),
      tick: hoverTick(context),
      crackle: candleCrackle(context),
    };
    synths.set(context, made);
  }
  return made;
}

/** The hover tick: a tiny, soft, woody knock (a damped low tone under a breath of noise), 40 ms. */
function hoverTick(context: BaseAudioContext): AudioBuffer {
  const rate = context.sampleRate, length = Math.floor(rate * 0.04);
  const buffer = context.createBuffer(1, length, rate), data = buffer.getChannelData(0), random = seeded(0x71c4);
  let low = 0;
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    low += 0.35 * ((random() * 2 - 1) - low);
    data[i] = (Math.sin(2 * Math.PI * 820 * t) * 0.7 + low * 0.5) * Math.exp(-t / 0.007) * Math.min(1, t / 0.0008);
  }
  return buffer;
}

/** Candles: a loop of sparse, tiny crackles and the odd soft pop, filtered in the graph. */
function candleCrackle(context: BaseAudioContext): AudioBuffer {
  const rate = context.sampleRate, length = Math.floor(rate * 7);
  const buffer = context.createBuffer(1, length, rate), data = buffer.getChannelData(0), random = seeded(0xc4a1);
  for (let at = Math.floor(rate * 0.1); at < length - rate * 0.05;) {
    const pop = random() < 0.12, size = (pop ? 0.6 : 0.15 + random() * 0.35) * (random() < 0.5 ? 1 : -1);
    const decay = (pop ? 0.004 : 0.0012) * rate;
    for (let i = 0; i < decay * 5 && at + i < length; i++) data[at + i] += size * (random() * 2 - 1) * Math.exp(-i / decay);
    // Crackles come in little clusters, with quiet between.
    at += Math.floor(rate * (random() < 0.3 ? 0.02 + random() * 0.06 : 0.25 + random() * 0.9));
  }
  level(data, 0.1);
  return buffer;
}

// ---------------------------------------------------------------- the runner
interface Voice { readonly source: AudioScheduledSourceNode; readonly gain: GainNode; readonly nodes: AudioNode[]; readonly start: number; readonly room: boolean; ended: boolean }
/** A set of voices with their own dry and reverb feeds: an entrance run, the loose sounds, or the ambience. */
interface Layer { readonly context: BaseAudioContext; readonly dry: GainNode; readonly send: GainNode; readonly voices: Set<Voice> }
interface Run extends Layer {
  readonly id: number; readonly style: EntranceStyle; readonly mode: EntranceCueMode; readonly timing?: EntranceRunTiming;
  readonly origin: number; dropped: number; over: boolean;
}
interface Graph { readonly output: EntranceSoundOutput; readonly bus: GainNode; readonly reverb: ConvolverNode; readonly wet: GainNode; readonly loose: Layer }
interface Ambience extends Layer { readonly levels: readonly GainNode[]; nextPage: number }

const defaultLoad = (url: string): Promise<ArrayBuffer> =>
  fetch(url).then((response) => { if (!response.ok) throw new Error(`${response.status}`); return response.arrayBuffer(); });
const defaultNow = (): number => (typeof performance !== "undefined" ? performance.now() : 0);
const SYNTHS = new Set(["room", "air", "tick", "crackle"]);

export function createLibrarySoundRunner(options: LibrarySoundOptions): LibrarySoundRunner {
  const load = options.load ?? defaultLoad;
  const now = options.now ?? defaultNow;
  const random = options.random ?? seeded(0x1b7a);
  const base = new URL(String(options.base));
  if (!base.pathname.endsWith("/")) base.pathname += "/";
  const urlOf = (clip: EntranceClip) => new URL(ENTRANCE_CLIPS[clip].path, base).href;
  let graph: Graph | null = null;
  let run: Run | null = null;
  let runs = 0;
  let waiting: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;
  // The library's ongoing sound: footsteps and ambience, kept by one clock while either is wanted.
  let speed = 0, nextStep: number | null = null, stepIndex = 0, steps = 0, books = 0;
  let ambienceWanted = false, ambience: Ambience | null = null;
  let clock: ReturnType<typeof setInterval> | null = null;
  let lastHover = -Infinity;

  const quiet = (): boolean => { try { return !!options.quiet?.(); } catch { return false; } };
  const output = (): EntranceSoundOutput | null => {
    try {
      const found = options.output();
      return found && found.context.state !== "closed" ? found : null;
    } catch { return null; }
  };

  function layer(context: BaseAudioContext, into: { readonly bus: AudioNode; readonly reverb: AudioNode }): Layer {
    const dry = context.createGain(), send = context.createGain();
    dry.connect(into.bus); send.connect(into.reverb);
    return { context, dry, send, voices: new Set() };
  }

  function graphFor(found: EntranceSoundOutput): Graph | null {
    if (graph && graph.output.context === found.context && graph.output.destination === found.destination) return graph;
    releaseGraph();
    try {
      const context = found.context;
      const bus = context.createGain(), reverb = context.createConvolver(), wet = context.createGain();
      bus.gain.value = 1; wet.gain.value = 0.9;
      reverb.normalize = true;
      reverb.buffer = synthsFor(context).impulse;
      reverb.connect(wet); wet.connect(bus); bus.connect(found.destination);
      graph = { output: found, bus, reverb, wet, loose: layer(context, { bus, reverb }) };
      return graph;
    } catch { graph = null; return null; }
  }

  /** The graph for the bus as it is now, or null (locked, gone, or quiet when `audible` is asked). */
  function current(audible = true): Graph | null {
    if (disposed || (audible && quiet())) return null;
    const found = output();
    return found ? graphFor(found) : null;
  }

  function releaseGraph(): void {
    if (!graph) return;
    if (ambience) { releaseLayer(ambience); ambience = null; }
    releaseLayer(graph.loose);
    for (const node of [graph.reverb, graph.wet, graph.bus]) { try { node.disconnect(); } catch { /* already apart */ } }
    graph = null;
    nextStep = null;
  }

  function releaseLayer(target: Layer): void {
    for (const voice of target.voices) release(voice);
    target.voices.clear();
    for (const node of [target.dry, target.send]) { try { node.disconnect(); } catch { /* already apart */ } }
  }

  function release(voice: Voice): void {
    if (voice.ended) return;
    voice.ended = true;
    voice.source.onended = null;
    try { voice.source.stop(); } catch { /* not started, or already stopped */ }
    for (const node of voice.nodes) { try { node.disconnect(); } catch { /* already apart */ } }
  }

  /** Fades a layer's voices: those not begun never sound, the rest fade over `fade` s (a room tone over `roomFade`). */
  function fadeVoices(target: Layer, fade: number, roomFade = fade): void {
    const t = target.context.currentTime;
    for (const voice of target.voices) {
      if (voice.start > t + 0.005) { release(voice); target.voices.delete(voice); continue; }
      const length = voice.room ? roomFade : fade;
      try {
        const level = voice.gain.gain;
        level.cancelScheduledValues(t);
        level.setValueAtTime(level.value, t);
        level.linearRampToValueAtTime(0, t + length);
        voice.source.stop(t + length + 0.02);
      } catch { release(voice); target.voices.delete(voice); }
    }
  }

  /** Ends an entrance run; its feeds go once the last voice has faded. */
  function end(target: Run, fade: number, roomFade = fade): void {
    if (target.over) return;
    target.over = true;
    fadeVoices(target, fade, roomFade);
    setTimeout(() => releaseLayer(target), (Math.max(fade, roomFade) + 0.1) * 1000);
  }

  function voiceOf(target: Layer, source: AudioScheduledSourceNode, item: EntranceCue, start: number, chain: AudioNode[], place?: LibrarySoundPlace): void {
    const context = target.context;
    const gain = context.createGain();
    gain.gain.value = 0;
    const nodes: AudioNode[] = [source, ...chain, gain];
    let last: AudioNode = source;
    for (const node of chain) { last.connect(node); last = node; }
    last.connect(gain);
    let out: AudioNode = gain;
    if (place && typeof context.createPanner === "function") {
      // Where the book is: HRTF, relative to the head (the listener stays at the origin, facing -z).
      const panner = context.createPanner();
      panner.panningModel = "HRTF"; panner.distanceModel = "inverse"; panner.refDistance = 0.6; panner.rolloffFactor = 1;
      const finite = (value: number) => (Number.isFinite(value) ? value : 0);
      if (panner.positionX) { panner.positionX.value = finite(place.x); panner.positionY.value = finite(place.y); panner.positionZ.value = finite(place.z); }
      else panner.setPosition(finite(place.x), finite(place.y), finite(place.z));
      gain.connect(panner); nodes.push(panner); out = panner;
    } else if (item.pan && typeof context.createStereoPanner === "function") {
      const pan = context.createStereoPanner();
      pan.pan.value = item.pan;
      gain.connect(pan); nodes.push(pan); out = pan;
    }
    out.connect(target.dry);
    if (item.reverb > 0) {
      const send = context.createGain();
      send.gain.value = item.reverb;
      out.connect(send); send.connect(target.send); nodes.push(send);
    }
    const voice: Voice = { source, gain, nodes, start, room: item.name === "room", ended: false };
    source.onended = () => { release(voice); target.voices.delete(voice); };
    target.voices.add(voice);
    envelope(gain.gain, item, start);
  }

  /** The cue's level over time: its fades, and the shape of a synthesized swell. */
  function envelope(param: AudioParam, item: EntranceCue, start: number): void {
    const length = item.length / 1000;
    if (item.sound === "air") {
      // A soft rush: up to the moment the doors let the most air through, then away.
      const peak = Math.max(0.05, Math.min(length - 0.05, (item.hit - item.at) / 1000));
      param.setValueAtTime(0, start);
      param.linearRampToValueAtTime(item.gain, start + peak);
      param.exponentialRampToValueAtTime(item.gain * 0.002, start + length - 0.006);
      param.linearRampToValueAtTime(0, start + length);
      return;
    }
    const fadeIn = item.fadeIn / 1000, fadeOut = item.fadeOut / 1000;
    if (fadeIn > 0) { param.setValueAtTime(0, start); param.linearRampToValueAtTime(item.gain, start + fadeIn); }
    else if (item.offset > 0) { param.setValueAtTime(0, start); param.linearRampToValueAtTime(item.gain, start + 0.006); }
    else param.setValueAtTime(item.gain, start);
    if (length > 0 && fadeOut > 0) {
      const from = Math.max(start + fadeIn, start + length - fadeOut);
      param.setValueAtTime(item.gain, from);
      param.linearRampToValueAtTime(0, start + length);
    }
  }

  /** A synthesized sound beginning at `start` (context seconds); `length` 0 runs until stopped. */
  function synthesize(target: Layer, item: EntranceCue, start: number, place?: LibrarySoundPlace): boolean {
    const context = target.context, made = synthsFor(context);
    if (start < context.currentTime - LATE && item.name !== "room") return false;
    const at = Math.max(start, context.currentTime);
    const source = context.createBufferSource();
    source.buffer = made[item.sound as "room" | "air" | "tick" | "crackle"];
    source.loop = item.sound !== "tick";
    const chain: AudioNode[] = [];
    if (item.sound === "room") {
      // Low and warm: the weight of the hall.
      const low = context.createBiquadFilter();
      low.type = "lowpass"; low.frequency.value = 320; low.Q.value = 0.5;
      const body = context.createBiquadFilter();
      body.type = "peaking"; body.frequency.value = 95; body.Q.value = 0.9; body.gain.value = 4;
      chain.push(low, body);
    } else if (item.sound === "air") {
      const band = context.createBiquadFilter();
      band.type = "bandpass"; band.Q.value = 0.8;
      const peak = Math.max(0.05, (item.hit - item.at) / 1000), length = item.length / 1000;
      band.frequency.setValueAtTime(260, at);
      band.frequency.exponentialRampToValueAtTime(1150, at + peak);
      band.frequency.exponentialRampToValueAtTime(420, at + Math.max(peak + 0.05, length));
      const soft = context.createBiquadFilter();
      soft.type = "lowpass"; soft.frequency.value = 2400;
      chain.push(band, soft);
    } else if (item.sound === "crackle") {
      // Candles along the shelves: small, bright and far off.
      const band = context.createBiquadFilter();
      band.type = "bandpass"; band.frequency.value = 2600; band.Q.value = 0.7;
      chain.push(band);
    }
    voiceOf(target, source, item, at, chain, place);
    source.start(at, source.loop && start < at ? (at - start) % (source.buffer.duration || 1) : 0);
    if (item.length > 0) source.stop(start + item.length / 1000 + 0.02);
    return true;
  }

  function playClip(target: Layer, item: EntranceCue, buffer: AudioBuffer, start: number, place?: LibrarySoundPlace): boolean {
    const context = target.context;
    if (context.currentTime - start > LATE) return false;
    const at = Math.max(start, context.currentTime + 0.002);
    const offset = item.offset / 1000 + Math.max(0, at - start) * item.rate;
    if (offset >= buffer.duration) return false;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = item.rate;
    voiceOf(target, source, item, at, [], place);
    source.start(at, offset);
    if (item.length > 0) source.stop(start + item.length / 1000 + 0.01);
    return true;
  }

  /** Plays one cue at `start` (context seconds) into a layer, a clip once it is decoded. Calls `done(played)`. */
  function play(target: Layer, item: EntranceCue, start: number, alive: () => boolean, done: (played: boolean) => void, place?: LibrarySoundPlace): void {
    if (SYNTHS.has(item.sound)) { done(synthesize(target, item, start, place)); return; }
    void decodeClip(target.context, urlOf(item.sound as EntranceClip), load).then((buffer) => {
      if (disposed || !alive()) return;
      if (!buffer) { done(false); return; }
      try { done(playClip(target, item, buffer, start, place)); } catch { done(false); }
    });
  }

  // ---------------------------------------------------------------- the entrance and the exit
  function schedule(target: Run): void {
    for (const item of entranceCues(target.style, target.mode, target.timing)) {
      // The library's own ambience already carries the room tone.
      if (item.name === "room" && ambience) continue;
      play(target, item, target.origin + item.at / 1000, () => !target.over && run === target, (played) => { if (!played) target.dropped++; });
    }
  }

  function begin(style: EntranceStyle, mode: EntranceCueMode, timing: EntranceRunTiming | undefined, asked: number, id: number, tries = 0): void {
    if (disposed || id !== runs || quiet()) return;
    const found = output();
    if (!found) {
      // The press that opened the library may still be unlocking the menu's audio: wait a moment for it.
      if (tries < UNLOCK_TRIES && now() - asked < UNLOCK_WAIT) waiting = setTimeout(() => { waiting = null; begin(style, mode, timing, asked, id, tries + 1); }, UNLOCK_POLL);
      return;
    }
    const built = graphFor(found);
    if (!built) return;
    try {
      // The sheet's zero is when it was asked for: a start held for the unlock picks up where the picture is.
      const origin = found.context.currentTime + AHEAD - (now() - asked) / 1000;
      run = { ...layer(found.context, built), id, style, mode, timing, origin, dropped: 0, over: false };
      schedule(run);
    } catch {
      if (run) end(run, 0);
    }
  }

  // ---------------------------------------------------------------- footsteps and ambience, on one clock
  function ensureClock(): void {
    if (clock || disposed) return;
    clock = setInterval(tick, TICK);
    tick();
  }

  function tick(): void {
    if (disposed) return;
    const wanted = speed > 0 || ambienceWanted || ambience;
    if (!wanted) { if (clock) { clearInterval(clock); clock = null; } return; }
    const live = current();
    if (!live) { nextStep = null; return; }
    const t = live.output.context.currentTime;
    // Ambience: on when wanted (and the bus is there), with a page turned far off now and then.
    if (ambienceWanted && !ambience) startAmbience(live);
    if (ambience && ambienceWanted && t + LOOKAHEAD >= ambience.nextPage) {
      const turn = pageTurn({ delay: random(), pick: random(), gain: random(), pan: random() });
      const at = Math.max(ambience.nextPage, t + AHEAD), target = ambience;
      play(target, turn.cue, at, () => ambience === target, () => { /* a missing page is no matter */ });
      ambience.nextPage = at + turn.delay / 1000;
    }
    // Footsteps: every stride while walking; the first soon after setting off.
    const stride = strideAt(speed);
    if (stride === null) { nextStep = null; return; }
    if (nextStep === null || nextStep < t - LATE) nextStep = t + WALK.lead / 1000;
    while (nextStep < t + LOOKAHEAD) {
      const item = footstepCue(stepIndex++, speed, random());
      play(live.loose, item, nextStep, () => true, (played) => { if (played) steps++; });
      nextStep += stride / 1000;
    }
  }

  function startAmbience(live: Graph): void {
    const context = live.output.context, t = context.currentTime;
    // Its dry sound and its reverb both pass through the ambience's own fade, so coming and going fade them together.
    const levels = [context.createGain(), context.createGain()];
    for (const level of levels) { level.gain.setValueAtTime(0, t); level.gain.linearRampToValueAtTime(1, t + AMBIENCE.fadeIn / 1000); }
    levels[0].connect(live.bus); levels[1].connect(live.reverb);
    const dry = context.createGain(), send = context.createGain();
    dry.connect(levels[0]); send.connect(levels[1]);
    ambience = { context, dry, send, voices: new Set(), levels, nextPage: t + 2.5 + random() * 3 };
    const room: EntranceCue = Object.freeze({ ...BOOK_CUES.hover, name: "room", sound: "room", length: 0, gain: AMBIENCE.room, reverb: 0, pan: 0, rate: 1 });
    const crackle: EntranceCue = Object.freeze({ ...room, name: "crackle", sound: "crackle", gain: AMBIENCE.crackle, reverb: 0.35, pan: -0.25 });
    synthesize(ambience, room, t);
    synthesize(ambience, crackle, t);
  }

  function stopAmbience(fade: number): void {
    const leaving = ambience;
    if (!leaving) return;
    ambience = null;
    const t = leaving.context.currentTime;
    for (const level of leaving.levels) {
      try {
        level.gain.cancelScheduledValues(t);
        level.gain.setValueAtTime(level.gain.value, t);
        level.gain.linearRampToValueAtTime(0, t + fade);
      } catch { /* closed */ }
    }
    for (const voice of leaving.voices) { try { voice.source.stop(t + fade + 0.05); } catch { release(voice); } }
    setTimeout(() => { releaseLayer(leaving); for (const level of leaving.levels) { try { level.disconnect(); } catch { /* apart */ } } }, (fade + 0.2) * 1000);
  }

  return {
    start(style, mode, timing) {
      if (disposed) return;
      if (waiting) { clearTimeout(waiting); waiting = null; }
      if (run) end(run, CUT_FADE);
      run = null;
      runs += 1;
      begin(style, mode, timing, now(), runs);
    },
    skip() {
      if (waiting) { clearTimeout(waiting); waiting = null; }
      runs += 1;
      if (run) end(run, SKIP_FADE, ROOM_SKIP_FADE);
    },
    walk(value) {
      if (disposed) return;
      const next = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
      speed = strideAt(next) === null ? 0 : next;
      if (speed > 0) ensureClock();
    },
    book(action, place) {
      const live = current();
      if (!live) return;
      const t = live.output.context.currentTime;
      if (action === "hover") {
        if ((t - lastHover) * 1000 < HOVER_GAP) return;
        lastHover = t;
      }
      // Copied now: the caller may reuse its vector before the clip is decoded.
      const where = place ? { x: place.x, y: place.y, z: place.z } : undefined;
      play(live.loose, BOOK_CUES[action], t + AHEAD, () => true, (played) => { if (played) books++; }, where);
    },
    ambience(on) {
      if (disposed) return;
      ambienceWanted = on;
      if (on) ensureClock();
      else stopAmbience(AMBIENCE.fadeOut / 1000);
    },
    preload() {
      if (disposed) return;
      const found = output();
      for (const clip of libraryClips()) {
        if (found) void decodeClip(found.context, urlOf(clip), load);
        else void fetchBytes(urlOf(clip), load);
      }
      if (found) { try { synthsFor(found.context); } catch { /* made again on first use */ } }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (waiting) { clearTimeout(waiting); waiting = null; }
      if (clock) { clearInterval(clock); clock = null; }
      if (run) end(run, 0.02);
      run = null;
      releaseGraph();
    },
    get state(): LibrarySoundState {
      const live = run && !run.over ? run : null;
      return {
        mode: live?.mode ?? null, style: live?.style ?? null, voices: live?.voices.size ?? 0, dropped: live?.dropped ?? 0,
        ambience: ambienceWanted, walking: speed, steps, books,
      };
    },
  };
}

/** How long a sheet sounds, in ms, its last clip or swell included (the hall's reverb rings a little after). */
export function entranceSoundLength(style: EntranceStyle, mode: EntranceCueMode, run?: EntranceRunTiming): number {
  return entranceCues(style, mode, run).reduce((longest, item) => Math.max(longest, item.at + (item.length || clipSpan(item))), 0);
}
