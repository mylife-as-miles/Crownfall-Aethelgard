// The entrance's sound: one cue sheet for both platforms, on the entrance's own clock.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ARRIVE_STOP, ENTRANCE_TIMING, entranceLength, entranceTiming, EXIT_TIMING, SHORT_CUT, swingStart, type EntranceRunTiming, type EntranceStyle } from "./encyclopedia/entrance";
import {
  AMBIENCE, BOOK_CUES, clipSpan, ENTRANCE_CLIP_NAMES, ENTRANCE_CLIPS, ENTRANCE_CUE_SHEET, entranceCues, footstepCue, hallSteps, HOVER_GAP,
  libraryClips, pageTurn, phaseStarts, SHUT_AT, strideAt, WALK, type EntranceCueMode,
} from "./encyclopedia/entrance-cues";
import { createLibrarySoundRunner, entranceSoundLength } from "./encyclopedia/entrance-sound";

const STYLES: readonly EntranceStyle[] = ["full", "short", "gentle", "still"];
const MODES: readonly EntranceCueMode[] = ["enter", "exit"];
const names = (style: EntranceStyle, mode: EntranceCueMode) => entranceCues(style, mode).map((cue) => cue.name);
const only = (style: EntranceStyle, mode: EntranceCueMode, name: string) => entranceCues(style, mode).filter((cue) => cue.name === name);
const PUBLIC = new URL("../../main game/public/", import.meta.url);

test("every sheet is in order, starts no earlier than its run, and ends soon after it", () => {
  for (const mode of MODES) for (const style of STYLES) {
    const cues = entranceCues(style, mode);
    assert.ok(Object.isFrozen(cues) && cues.every(Object.isFrozen), `${mode} ${style} is frozen`);
    const length = mode === "enter" ? entranceLength(style) : EXIT_TIMING[style];
    for (let i = 0; i < cues.length; i++) {
      const cue = cues[i];
      assert.ok(cue.at >= 0 && cue.offset >= 0, `${mode} ${style} ${cue.name} starts in the run`);
      assert.ok(cue.hit >= cue.at && cue.hit <= length, `${mode} ${style} ${cue.name} lands within the run`);
      assert.ok(cue.gain > 0 && cue.gain <= 1 && cue.reverb >= 0 && cue.reverb <= 1 && Math.abs(cue.pan) <= 1 && cue.rate > 0.5 && cue.rate < 1.5);
      if (i) assert.ok(cue.at >= cues[i - 1].at, `${mode} ${style} is in the order it begins`);
    }
    assert.ok(entranceSoundLength(style, mode) <= length + 1500, `${mode} ${style} does not outstay the entrance`);
  }
});

test("each moment follows the picture's clock, not a fixed time", () => {
  for (const style of ["full", "short", "gentle"] as const) {
    const timing = ENTRANCE_TIMING[style], start = phaseStarts(style);
    const [latch] = only(style, "enter", "latch"), [doors] = only(style, "enter", "doors"), [settle] = only(style, "enter", "settle");
    // The latch lifts at the end of the doors phase, before they move; the swing begins with the open phase.
    assert.ok(latch.hit > start.doors && latch.hit < start.open, `${style}: the latch lifts before the doors move`);
    assert.equal(doors.hit, Math.round(start.open + swingStart(style) * timing.open), `${style}: the creak starts with the swing`);
    if (style !== "gentle") assert.equal(doors.hit - start.open, 90, `${style}: after the latch's 90 ms hold`);
    assert.ok(doors.hit > latch.hit);
    const [air] = only(style, "enter", "air");
    assert.ok(air.at >= start.open && air.hit < start.open + timing.open, `${style}: the air moves while the doors open`);
    // The book settles as the shelf becomes the bookcase: as the walked view comes to rest, halfway in a headset.
    assert.equal(settle.hit, Math.round(start.arrive + (style === "gentle" ? 0.5 : ARRIVE_STOP) * timing.arrive));
    const [room] = only(style, "enter", "room");
    assert.equal(room.at, 0);
    assert.equal(room.fadeIn, timing.doors + timing.open / 2, `${style}: the room tone rises as the doors open`);
    assert.equal(room.length - room.fadeOut, start.arrive, `${style}: and falls away as the reader comes in`);
    // Leaving: the thud is when the leaves meet.
    const [shut] = only(style, "exit", "shut");
    assert.equal(SHUT_AT, 0.62);
    assert.equal(shut.hit, Math.round(SHUT_AT * EXIT_TIMING[style]));
    assert.deepEqual(names(style, "exit").sort(), ["air", "room", "shut"]);
  }
  assert.deepEqual(phaseStarts("full"), { doors: 0, open: 700, hall: 1800, arrive: 3300 });
});

test("footsteps walk the hall at an even pace while the view travels, the last of them the halt as it comes to rest", () => {
  const runs: [EntranceStyle, EntranceRunTiming | undefined][] = [["full", undefined], ["short", undefined], ["full", { hall: 1800, arrive: 1400 }], ["full", { hall: 3557, arrive: 1400 }], ["full", { hall: 6000, arrive: 1400 }]];
  for (const [style, run] of runs) {
    const start = phaseStarts(style, run), timing = entranceTiming(style, run), label = `${style} ${run?.hall ?? "default"}`;
    const cues = entranceCues(style, "enter", run);
    const steps = cues.filter((cue) => cue.name === "step"), [halt] = cues.filter((cue) => cue.name === "halt");
    const rest = start.arrive + ARRIVE_STOP * timing.arrive;
    assert.ok(steps.length >= 1, label);
    for (const step of steps) assert.ok(step.hit >= start.hall && step.hit < rest, `${label}: a step while the view travels`);
    assert.ok(halt.hit > start.arrive && halt.hit < rest, `${label}: the visitor halts as the view comes to rest`);
    const hits = [...steps, halt].map((step) => step.hit);
    const gaps = hits.slice(1).map((hit, i) => hit - hits[i]);
    for (const gap of gaps) assert.ok(gap >= 250 && gap <= 500, `${label}: a stride after the last (${gap})`);
    assert.ok(Math.max(...gaps) - Math.min(...gaps) <= 2, `${label}: even, as the view glides at an even pace`);
    // Left, right, left: the feet alternate, and no two steps in a row use the same recording.
    for (let i = 1; i < steps.length; i++) {
      assert.equal(Math.sign(steps[i].pan), -Math.sign(steps[i - 1].pan));
      assert.notEqual(steps[i].sound, steps[i - 1].sound);
    }
    assert.ok(steps.every((step) => step.reverb >= 0.5), "the steps carry the hall's stone");
    const [settle] = cues.filter((cue) => cue.name === "settle");
    assert.equal(settle.hit, Math.round(rest), `${label}: the book settles as the view comes to rest`);
  }
  assert.deepEqual(hallSteps(0), []);
  assert.deepEqual(hallSteps(399), [], "shorter than a stride: not walked");
  assert.deepEqual(hallSteps(1600), [200, 600, 1000, 1400]);
});

test("a run with its own timing has its own sheet; the short style's cut to a flare is not walked", () => {
  const run = { hall: 4200, arrive: 1400 };
  const cues = entranceCues("full", "enter", run);
  assert.notEqual(cues, entranceCues("full", "enter"));
  assert.ok(Object.isFrozen(cues) && cues.every(Object.isFrozen));
  for (let i = 1; i < cues.length; i++) assert.ok(cues[i].at >= cues[i - 1].at);
  for (const cue of cues) assert.ok(cue.hit <= entranceLength("full", run), `${cue.name} lands within the run`);
  assert.ok(entranceSoundLength("full", "enter", run) <= entranceLength("full", run) + 1500);
  assert.equal(entranceCues("full", "exit", run), entranceCues("full", "exit"), "leaving keeps the style's sheet");
  assert.equal(entranceCues("full", "enter", undefined), ENTRANCE_CUE_SHEET.enter.full);
  const cut = { hall: SHORT_CUT };
  const flare = entranceCues("short", "enter", cut);
  const start = phaseStarts("short", cut);
  assert.equal(flare.filter((cue) => cue.name === "step").length, 0, "no footsteps through a cut");
  const [halt] = flare.filter((cue) => cue.name === "halt");
  assert.ok(halt.hit > start.arrive && halt.hit < start.arrive + ENTRANCE_TIMING.short.arrive / 2, "one step, settling, as the visitor stands at the section");
  const [doors] = flare.filter((cue) => cue.name === "doors");
  assert.equal(doors.hit, start.open + 90);
});

test("in a headset the doors, the air and the arrival sound, but no steps: the visitor does not travel", () => {
  assert.equal(ENTRANCE_TIMING.gentle.hall, 0);
  assert.deepEqual(names("gentle", "enter"), ["room", "latch", "doors", "air", "settle"]);
});

test("reduced motion has one soft cue at most each way", () => {
  for (const mode of MODES) {
    const cues = entranceCues("still", mode);
    assert.ok(cues.length <= 1, `still ${mode}`);
    for (const cue of cues) {
      assert.ok(cue.gain <= 0.35, `still ${mode} is soft`);
      assert.ok(cue.gain < Math.min(...entranceCues("full", mode).filter((other) => other.sound === cue.sound).map((other) => other.gain)));
    }
  }
});

test("a later opening is lighter than the first, and nothing in the walk is louder than the doors", () => {
  const loudest = (style: EntranceStyle) => Math.max(...entranceCues(style, "enter").map((cue) => cue.gain));
  assert.ok(loudest("short") < loudest("full"));
  for (const style of ["full", "short", "gentle"] as const) assert.equal(only(style, "enter", "doors")[0].gain, loudest(style), style);
  for (const style of ["full", "short", "gentle"] as const) assert.equal(only(style, "exit", "shut")[0].gain, Math.max(...entranceCues(style, "exit").map((cue) => cue.gain)));
});

test("a clip that would outlast a short entrance is cut with a fade", () => {
  for (const mode of MODES) for (const style of STYLES) for (const cue of entranceCues(style, mode)) {
    if (!(cue.sound in ENTRANCE_CLIPS) || !cue.length) continue;
    assert.ok(cue.fadeOut > 0 && cue.fadeOut <= cue.length, `${mode} ${style} ${cue.name} fades as it is cut`);
    assert.ok(cue.length < clipSpan({ ...cue, length: 0 }));
  }
  const [doors] = only("short", "enter", "doors");
  assert.ok(doors.length > 0 && doors.at + doors.length <= entranceLength("short") + 500);
});

test("every clip is on disk, recorded in its provenance with the same impact, and CC0", () => {
  const provenance = JSON.parse(readFileSync(new URL("audio/chronicles/provenance.json", PUBLIC), "utf8")) as {
    source: { licence: string; toolbox: string }; files: { path: string; bytes: number; sha256: string; hitMs: number }[];
  };
  assert.equal(provenance.source.licence, "CC0 1.0 Universal");
  assert.equal(provenance.source.toolbox, "patch/kenney-rpg-audio");
  assert.deepEqual(libraryClips().sort(), [...ENTRANCE_CLIP_NAMES].sort(), "every clip is used, and only those are kept");
  for (const name of ENTRANCE_CLIP_NAMES) {
    const clip = ENTRANCE_CLIPS[name];
    const record = provenance.files.find((file) => file.path === clip.path);
    assert.ok(record, `${clip.path} is recorded`);
    const data = readFileSync(new URL(clip.path, PUBLIC));
    assert.equal(data.length, record.bytes, clip.path);
    assert.equal(createHash("sha256").update(data).digest("hex"), record.sha256, `${clip.path} is the file recorded`);
    assert.equal(record.hitMs, clip.hit, `${clip.path}: the sheet and the clip agree where it lands`);
    assert.match(clip.path, /\.mp3$/, "MP3, which every browser (Safari included) decodes");
  }
  assert.equal(provenance.files.length, ENTRANCE_CLIP_NAMES.length);
});

test("the sheet is the same object for both platforms", () => {
  assert.equal(entranceCues("gentle", "enter"), ENTRANCE_CUE_SHEET.enter.gentle);
  assert.equal(entranceCues("gentle", "enter"), entranceCues("gentle", "enter"));
});

// ---------------------------------------------------------------- the cue runner, on a stand-in Web Audio graph
interface Scheduled { kind: string; when?: number; offset?: number; stopped?: number; rate?: number }
function fakeContext(state: AudioContextState = "running") {
  const log: Scheduled[] = [];
  const param = () => ({ value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} });
  const node = (extra: object = {}) => ({ connect() {}, disconnect() {}, gain: param(), frequency: param(), Q: param(), pan: param(), ...extra });
  const source = (kind: string) => {
    const entry: Scheduled = { kind };
    log.push(entry);
    return node({
      buffer: null as unknown, loop: false, playbackRate: { ...param(), set value(v: number) { entry.rate = v; }, get value() { return entry.rate ?? 1; } },
      onended: null, start(when: number, offset: number) { entry.when = when; entry.offset = offset; }, stop(when = 0) { entry.stopped = when; },
    });
  };
  const context = {
    state, currentTime: 0, sampleRate: 8000,
    createGain: () => node(), createConvolver: () => node({ buffer: null, normalize: true }), createBiquadFilter: () => node({ type: "lowpass" }),
    createStereoPanner: () => node(), createPanner: () => node({ positionX: param(), positionY: param(), positionZ: param() }), createBufferSource: () => source("buffer"),
    createBuffer: (channels: number, length: number, rate: number) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { numberOfChannels: channels, length, sampleRate: rate, duration: length / rate, getChannelData: (c: number) => data[c] };
    },
    decodeAudioData: (_data: ArrayBuffer, ok: (buffer: unknown) => void) => { const buffer = { duration: 3 }; ok(buffer); return Promise.resolve(buffer); },
  };
  return { context: context as unknown as BaseAudioContext, log };
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

test("the runner schedules the sheet on the context clock and is silent without a bus", async () => {
  const { context, log } = fakeContext();
  const fetched: string[] = [];
  const load = async (url: string) => { fetched.push(url); return new ArrayBuffer(8); };
  const runner = createLibrarySoundRunner({ output: () => ({ context, destination: {} as AudioNode }), base: "https://example.test/app", load, now: () => 0 });
  runner.start("gentle", "enter");
  await settle();
  assert.equal(runner.state.voices, entranceCues("gentle", "enter").length);
  assert.equal(runner.state.dropped, 0);
  const starts = log.map((entry) => entry.when ?? -1).sort((a, b) => a - b);
  const expected = entranceCues("gentle", "enter").map((cue) => 0.025 + cue.at / 1000).sort((a, b) => a - b);
  starts.forEach((when, i) => assert.ok(Math.abs(when - expected[i]) < 0.005, `cue ${i} at ${expected[i]}`));
  assert.ok(fetched.every((url) => url.startsWith("https://example.test/app/audio/chronicles/")), "clips come from the app's public folder");
  runner.skip();
  assert.equal(runner.state.voices, 0, "skipping ends the run");
  runner.dispose();

  // No bus (audio locked or sound unsupported), or quiet (hidden, paused): nothing is scheduled.
  const silent = createLibrarySoundRunner({ output: () => null, base: "https://example.test/", load, now: () => 1e9 });
  silent.start("full", "enter");
  assert.equal(silent.state.mode, null);
  const { context: other, log: none } = fakeContext();
  const quiet = createLibrarySoundRunner({ output: () => ({ context: other, destination: {} as AudioNode }), base: "https://example.test/", load, quiet: () => true });
  quiet.start("full", "enter");
  await settle();
  assert.equal(none.length, 0);
});

test("a clip that fails to load is left out in silence; the rest still play", async () => {
  const { context } = fakeContext();
  const runner = createLibrarySoundRunner({
    output: () => ({ context, destination: {} as AudioNode }), base: "https://example.test/", now: () => 0,
    load: async (url) => { if (url.includes("doors-open")) throw new Error("offline"); return new ArrayBuffer(8); },
  });
  assert.doesNotThrow(() => runner.start("full", "enter"));
  await settle();
  assert.equal(runner.state.dropped, 1);
  assert.equal(runner.state.voices, entranceCues("full", "enter").length - 1);
  runner.dispose();
  assert.doesNotThrow(() => { runner.start("full", "enter"); runner.skip(); runner.preload(); });
});

test("skipping cancels cues not yet begun, and a new run cuts the last", async () => {
  const { context, log } = fakeContext();
  const runner = createLibrarySoundRunner({ output: () => ({ context, destination: {} as AudioNode }), base: "https://example.test/", load: async () => new ArrayBuffer(8), now: () => 0 });
  runner.start("full", "enter");
  await settle();
  (context as { currentTime: number }).currentTime = 1;
  runner.start("full", "exit");
  // Everything of the entrance that had not begun by second 1 is stopped; what had begun is stopped after a short fade.
  const entrance = log.slice(0, entranceCues("full", "enter").length);
  for (const entry of entrance) assert.ok(entry.stopped !== undefined && entry.stopped <= 1.2, "the entrance is cut");
  await settle();
  assert.equal(runner.state.mode, "exit");
  runner.dispose();
});

// ---------------------------------------------------------------- the library itself
test("footsteps quicken and firm up with walking speed, and stop when the visitor stands", () => {
  assert.equal(strideAt(0), null);
  assert.equal(strideAt(WALK.least / 2), null);
  assert.equal(strideAt(Number.NaN), null);
  assert.equal(strideAt(1), WALK.brisk);
  assert.ok(strideAt(0.2)! > strideAt(0.6)! && strideAt(0.6)! > strideAt(1)!);
  assert.ok(WALK.brisk >= 400 && WALK.slow <= 800, "a walk, not a run or a shuffle");
  assert.ok(footstepCue(0, 1, 0.5).gain > footstepCue(0, 0.2, 0.5).gain);
  for (let i = 1; i < 12; i++) {
    const [a, b] = [footstepCue(i - 1, 0.6, 0.5), footstepCue(i, 0.6, 0.5)];
    assert.equal(Math.sign(a.pan), -Math.sign(b.pan), "left, right");
    assert.notEqual(a.sound, b.sound, "no recording follows itself");
    assert.equal(b.at, 0);
  }
  assert.ok(Math.abs(footstepCue(0, 1, 0).rate - (1 - WALK.pitch)) < 1e-9 && Math.abs(footstepCue(0, 1, 1).rate - (1 + WALK.pitch)) < 1e-9);
});

test("books: taken, opened and put back at once; hover is a very quiet tick", () => {
  for (const action of ["take", "open", "return", "page"] as const) {
    const cue = BOOK_CUES[action];
    assert.equal(cue.at, 0);
    assert.equal(cue.offset, 0);
    assert.ok(cue.sound in ENTRANCE_CLIPS);
    assert.ok(cue.gain <= Math.min(...entranceCues("full", "enter").filter((other) => other.name === "doors").map((other) => other.gain)), "never louder than the doors");
  }
  assert.equal(BOOK_CUES.hover.sound, "tick");
  assert.ok(BOOK_CUES.hover.gain <= 0.06 && BOOK_CUES.hover.length <= 60);
  assert.ok(HOVER_GAP >= 75, "no faster than the menu's own navigation tick");
});

test("the hall's ambience: low room tone and candles, and a page turned far off now and then", () => {
  assert.ok(AMBIENCE.fadeIn >= 1000 && AMBIENCE.fadeOut >= 800);
  assert.ok(AMBIENCE.crackle < AMBIENCE.room);
  const soon = pageTurn({ delay: 0, pick: 0, gain: 0, pan: 0 }), late = pageTurn({ delay: 1, pick: 1, gain: 1, pan: 1 });
  assert.equal(soon.delay, AMBIENCE.pageEvery[0]);
  assert.equal(late.delay, AMBIENCE.pageEvery[1]);
  assert.notEqual(soon.cue.sound, late.cue.sound);
  assert.ok(late.cue.gain <= AMBIENCE.pageGain[1] && soon.cue.pan === -AMBIENCE.pagePan && late.cue.pan === AMBIENCE.pagePan);
  assert.ok(late.cue.reverb >= 0.6, "far off, in the stone");
});

test("the runner walks, places books, and keeps the ambience on and off", async () => {
  const { context, log } = fakeContext();
  const runner = createLibrarySoundRunner({ output: () => ({ context, destination: {} as AudioNode }), base: "https://example.test/", load: async () => new ArrayBuffer(8), now: () => 0, random: () => 0.5 });
  runner.walk(1);
  await settle();
  assert.equal(runner.state.walking, 1);
  assert.ok(runner.state.steps >= 1, "a step soon after setting off");
  const first = log.find((entry) => entry.rate !== undefined);
  assert.ok(first && Math.abs((first.when ?? 0) - WALK.lead / 1000) < 0.01);
  runner.walk(0);
  assert.equal(runner.state.walking, 0);
  const stepsThen = runner.state.steps;
  (context as { currentTime: number }).currentTime = 5;
  await new Promise((resolve) => setTimeout(resolve, 120));
  assert.equal(runner.state.steps, stepsThen, "standing: no more steps");

  runner.book("take", { x: 0.2, y: -0.1, z: -0.5 });
  runner.book("hover"); runner.book("hover"); runner.book("hover");
  await settle();
  assert.equal(runner.state.books, 2, "one take, and one hover tick of three in the same moment");

  const before = log.length;
  runner.ambience(true);
  await settle();
  assert.equal(runner.state.ambience, true);
  assert.ok(log.length >= before + 2, "room tone and candles");
  runner.ambience(false);
  assert.equal(runner.state.ambience, false);
  runner.dispose();
  assert.doesNotThrow(() => { runner.walk(1); runner.book("open"); runner.ambience(true); });
});

test("the library is silent with sound locked, and while quiet", async () => {
  const { context, log } = fakeContext();
  let hidden = true;
  const runner = createLibrarySoundRunner({ output: () => ({ context, destination: {} as AudioNode }), base: "https://example.test/", load: async () => new ArrayBuffer(8), quiet: () => hidden });
  runner.walk(1); runner.book("open"); runner.ambience(true);
  await new Promise((resolve) => setTimeout(resolve, 120));
  assert.equal(log.length, 0, "hidden or paused: nothing starts");
  hidden = false;
  await new Promise((resolve) => setTimeout(resolve, 120));
  assert.ok(log.length > 0, "once visible again, the ambience and the steps resume");
  runner.dispose();
  const locked = createLibrarySoundRunner({ output: () => null, base: "https://example.test/" });
  locked.walk(1); locked.book("take"); locked.ambience(true);
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.equal(locked.state.books + locked.state.steps, 0);
  locked.dispose();
});
