// Shared capture harness: the repository's virtual clock (main game/scripts/verify-cinematic-replay.mjs), plus a log of
// every sound the game starts, so the soundtrack can be rebuilt from the game's own clips after a silent capture.
export function initScript(prefs) {
  localStorage.setItem('crownfall.main-game.preferences', JSON.stringify(prefs));
  localStorage.setItem('crownfall.opening.seen', 'true');
  window.__crownfallCombatTrace = [];
  const R = { now: performance.now.bind(performance), raf: window.requestAnimationFrame.bind(window), caf: window.cancelAnimationFrame.bind(window),
    st: window.setTimeout.bind(window), ct: window.clearTimeout.bind(window), si: window.setInterval.bind(window), ci: window.clearInterval.bind(window) };
  const C = window.__clock = { virtual: false, vt: 0, vt0: 0, rafs: [], timers: [], id: 1e7, R };
  performance.now = () => (C.virtual ? C.vt : R.now());
  const realDate = Date.now.bind(Date);
  Date.now = () => (C.virtual ? Math.round(C.dateBase + (C.vt - C.vt0)) : realDate());
  window.requestAnimationFrame = (cb) => { if (!C.virtual) return R.raf(cb); const id = ++C.id; C.rafs.push({ id, cb }); return id; };
  window.cancelAnimationFrame = (id) => { C.rafs = C.rafs.filter((entry) => entry.id !== id); R.caf(id); };
  window.setTimeout = (cb, ms = 0, ...a) => { if (!C.virtual || typeof cb !== 'function') return R.st(cb, ms, ...a); const id = ++C.id; C.timers.push({ id, cb, a, due: C.vt + Math.max(0, +ms || 0) }); return id; };
  window.setInterval = (cb, ms = 0, ...a) => { if (!C.virtual || typeof cb !== 'function') return R.si(cb, ms, ...a); const id = ++C.id; C.timers.push({ id, cb, a, due: C.vt + Math.max(1, +ms || 0), every: Math.max(1, +ms || 0) }); return id; };
  window.clearTimeout = window.clearInterval = (id) => { C.timers = C.timers.filter((entry) => entry.id !== id); R.ct(id); R.ci(id); };
  C.go = () => { C.vt = C.vt0 = R.now(); C.dateBase = realDate(); C.virtual = true; };
  C.step = (ms) => {
    C.vt += ms;
    for (let guard = 0; guard < 5000; guard += 1) {
      const due = C.timers.filter((entry) => entry.due <= C.vt).sort((a, b) => a.due - b.due)[0];
      if (!due) break;
      if (due.every) due.due += due.every; else C.timers = C.timers.filter((entry) => entry !== due);
      try { due.cb(...due.a); } catch (error) { console.error('timer', error); }
    }
    const frames = C.rafs; C.rafs = [];
    for (const entry of frames) { try { entry.cb(C.vt); } catch (error) { console.error('raf', error); } }
  };
  const realTime = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime').get;
  const bases = new WeakMap();
  const ctxTime = (ctx) => {
    if (!C.virtual) return realTime.call(ctx);
    const run = (C.vt - C.vt0) / 1000;
    if (!bases.has(ctx)) bases.set(ctx, realTime.call(ctx) - run);
    return bases.get(ctx) + run;
  };
  Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { configurable: true, get() { return ctxTime(this); } });
  window.__skipDraws = false;
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) {
    const original = WebGL2RenderingContext.prototype[name];
    if (original) WebGL2RenderingContext.prototype[name] = function (...args) { if (!window.__skipDraws) return original.apply(this, args); };
  }
  // ---- the sound log: which buffer came from which file, and when each was started, how fast, how loud, where.
  const urlOf = new WeakMap();
  window.__soundLog = [];
  const realFetch = window.fetch.bind(window);
  const bodyUrl = new WeakMap();
  window.fetch = async (input, init) => {
    const response = await realFetch(input, init);
    const url = typeof input === 'string' ? input : input.url;
    const original = response.arrayBuffer.bind(response);
    response.arrayBuffer = async () => { const buffer = await original(); bodyUrl.set(buffer, url); return buffer; };
    return response;
  };
  const decode = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = function (data, ok, bad) {
    const url = bodyUrl.get(data);
    const promise = decode.call(this, data);
    return promise.then((buffer) => { if (url) urlOf.set(buffer, url); ok?.(buffer); return buffer; }, (error) => { bad?.(error); throw error; });
  };
  // The path from a source to the speakers: product of the gains on the way, and the last panner's pan.
  const outs = new WeakMap();
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (target, ...rest) { if (target instanceof AudioNode) { const list = outs.get(this) ?? []; list.push(target); outs.set(this, list); } return connect.call(this, target, ...rest); };
  const level = (node, seen = new Set()) => {
    if (seen.has(node)) return { gain: 0, pan: 0 };
    seen.add(node);
    if (node instanceof AudioDestinationNode) return { gain: 1, pan: 0 };
    let best = { gain: 0, pan: 0 };
    for (const next of outs.get(node) ?? []) {
      const down = level(next, seen);
      const own = node instanceof GainNode ? node.gain.value : 1;
      const pan = node instanceof StereoPannerNode ? node.pan.value : down.pan;
      const g = own * down.gain;
      if (g > best.gain) best = { gain: g, pan };
    }
    return best;
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, duration) {
    try {
      const now = ctxTime(this.context);
      const at = (C.virtual ? (C.vt - C.vt0) / 1000 : -1) + Math.max(0, (when || now) - now);
      const route = level(this);
      window.__soundLog.push({ at, url: this.buffer ? urlOf.get(this.buffer) ?? null : null, offset, duration: duration ?? null, rate: this.playbackRate.value,
        loop: this.loop, gain: route.gain, pan: route.pan, length: this.buffer?.duration ?? 0, virtual: C.virtual });
    } catch (error) { /* logging never breaks a sound */ }
    return start.call(this, when, offset, duration);
  };
  for (const media of [HTMLMediaElement.prototype]) {
    const play = media.play;
    media.play = function (...args) { window.__soundLog.push({ at: C.virtual ? (C.vt - C.vt0) / 1000 : -1, media: this.currentSrc || this.src, time: this.currentTime, volume: this.volume, loop: this.loop }); return play.apply(this, args); };
  }
}
