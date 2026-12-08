// The recorder's in-page half: steps paused CSS animations by hand and draws the ghost pointer and the glow.
(() => {
  // Virtual time while recording: performance.now, requestAnimationFrame and timers run on a clock that advances one
  // frame per tick, so a slow software renderer never shows as stutter. Outside a recording they pass through.
  const realNow = performance.now.bind(performance), realRaf = window.requestAnimationFrame.bind(window), realCaf = window.cancelAnimationFrame.bind(window);
  const realSet = window.setTimeout.bind(window), realClear = window.clearTimeout.bind(window), realSetI = window.setInterval.bind(window), realClearI = window.clearInterval.bind(window);
  let recording = false, vt = 0, offset = 0, nextId = 1e9;
  const rafQueue = new Map(), timers = new Map();
  performance.now = () => recording ? vt : realNow() - offset;
  window.requestAnimationFrame = (cb) => { if (!recording) return realRaf(cb); const id = nextId++; rafQueue.set(id, cb); return id; };
  window.cancelAnimationFrame = (id) => { if (rafQueue.delete(id)) return; realCaf(id); };
  window.setTimeout = (cb, ms = 0, ...args) => { if (!recording || typeof cb !== 'function') return realSet(cb, ms, ...args); const id = nextId++; timers.set(id, { at: vt + Math.max(0, +ms || 0), cb, args }); return id; };
  window.clearTimeout = (id) => { if (timers.delete(id)) return; realClear(id); };
  window.setInterval = (cb, ms = 0, ...args) => { if (!recording || typeof cb !== 'function') return realSetI(cb, ms, ...args); const id = nextId++; const every = Math.max(4, +ms || 0); timers.set(id, { at: vt + every, cb, args, every }); return id; };
  window.clearInterval = (id) => { if (timers.delete(id)) return; realClearI(id); };
  const tick = (dt) => {
    const end = vt + dt;
    for (let guard = 0; guard < 200; guard++) {
      let due = null;
      for (const [id, t] of timers) if (t.at <= end && (!due || t.at < due[1].at)) due = [id, t];
      if (!due) break;
      const [id, t] = due; vt = Math.max(vt, t.at);
      if (t.every) t.at += t.every; else timers.delete(id);
      try { t.cb(...t.args); } catch (e) { console.error(e); }
    }
    vt = end;
    const queued = [...rafQueue.values()]; rafQueue.clear();
    for (const cb of queued) { try { cb(vt); } catch (e) { console.error(e); } }
  };
  const startVirtual = () => { vt = realNow() - offset; recording = true; };
  const stopVirtual = () => {
    recording = false; offset = realNow() - vt;
    const queued = [...rafQueue.values()]; rafQueue.clear(); for (const cb of queued) realRaf(cb);
    for (const [, t] of timers) realSet(() => t.cb(...t.args), 0); timers.clear();
  };
  const tracked = new Map(), glowEl = new Map();
  let on = false, ghost = null, glow = null, ripple = null, keycap = null, keyAt = null;
  const make = () => {
    if (ghost) return;
    const style = document.createElement('style');
    style.textContent = `#rec-ghost,#rec-glow,#rec-ripple{position:fixed;left:0;top:0;pointer-events:none;z-index:2147483647;transition:none!important;animation:none!important}
#rec-ghost{width:46px;height:46px;margin:-23px 0 0 -23px}
#rec-glow{border-radius:10px;border:2px solid rgba(255,214,140,.95);box-shadow:0 0 0 3px rgba(191,121,26,.55),0 0 26px 8px rgba(240,180,80,.55),inset 0 0 18px rgba(255,200,110,.35)}
#rec-key{position:fixed;left:0;top:0;pointer-events:none;z-index:2147483647;min-width:64px;height:64px;padding:0 14px;box-sizing:border-box;border-radius:12px;font:700 30px/58px Barlow,system-ui,sans-serif;text-align:center;color:#2a1a06;background:linear-gradient(#ffe6b0,#e0a948);border:3px solid #fff1cf;box-shadow:0 6px 0 #8a520f,0 0 28px rgba(240,180,80,.75)}
#rec-ripple{width:20px;height:20px;border-radius:50%;border:3px solid rgba(255,220,150,.95);box-shadow:0 0 14px rgba(255,190,90,.9)}`;
    document.head.appendChild(style);
    ghost = document.createElement('div'); ghost.id = 'rec-ghost';
    ghost.innerHTML = `<svg viewBox="0 0 46 46" width="46" height="46"><defs><radialGradient id="rg"><stop offset="0" stop-color="#fff3d6" stop-opacity=".95"/><stop offset=".45" stop-color="#f0b850" stop-opacity=".55"/><stop offset="1" stop-color="#bf791a" stop-opacity="0"/></radialGradient></defs><circle cx="23" cy="23" r="22" fill="url(#rg)"/><circle cx="23" cy="23" r="10" fill="none" stroke="#fff1cf" stroke-width="2.5"/><circle cx="23" cy="23" r="3.2" fill="#fff8e6"/></svg>`;
    glow = document.createElement('div'); glow.id = 'rec-glow';
    ripple = document.createElement('div'); ripple.id = 'rec-ripple';
    keycap = document.createElement('div'); keycap.id = 'rec-key';
    document.body.append(glow, ripple, ghost, keycap);
  };
  window.__rec = {
    begin() { startVirtual(); on = true; tracked.clear(); glowEl.clear(); make(); document.documentElement.style.cursor = 'none'; for (const v of document.querySelectorAll('video')) v.pause(); },
    end() { stopVirtual(); on = false; for (const a of tracked.keys()) { try { a.play(); } catch {} } tracked.clear(); ghost?.remove(); glow?.remove(); ripple?.remove(); keycap?.remove(); ghost = glow = ripple = keycap = null; },
    step(dt, g, glowSel, glowAmount) {
      if (!on) return;
      tick(dt);
      for (const a of document.getAnimations()) {
        if (a.playState === 'finished' && !tracked.has(a)) continue;
        let t = tracked.get(a);
        if (t === undefined) { t = Number(a.currentTime) || 0; a.pause(); }
        else t += dt;
        tracked.set(a, t);
        try { a.currentTime = t; } catch {}
      }
      for (const v of document.querySelectorAll('video')) { if (!v.paused) v.pause(); if (v.readyState > 0) v.currentTime = (v.currentTime + dt / 1000) % (v.duration || 1e9); }
      ghost.style.display = g.on ? 'block' : 'none';
      const s = 1 - 0.18 * g.press;
      ghost.style.transform = `translate(${g.x}px,${g.y}px) scale(${s})`;
      if (g.ripple >= 0 && g.ripple < 0.7) { const k = g.ripple / 0.7, r = 1 + k * 3.2; ripple.style.display = 'block'; ripple.style.opacity = String(1 - k); ripple.style.transform = `translate(${g.x - 10}px,${g.y - 10}px) scale(${r})`; }
      else ripple.style.display = 'none';
      if (g.key) { keycap.style.display = 'block'; keycap.textContent = g.key.label; const kx = g.keyX ?? (innerWidth / 2 - 32), ky = g.keyY ?? (innerHeight - 150); keycap.style.transform = `translate(${kx}px,${ky + (g.key.press ? 5 : 0)}px)`; keycap.style.boxShadow = g.key.press ? '0 1px 0 #8a520f,0 0 40px rgba(255,200,100,.95)' : ''; }
      else keycap.style.display = 'none';
      // The glow stays on the element it was first given (not a later match of the same selector), and goes when that
      // element leaves the screen.
      let el = glowSel ? glowEl.get(glowSel) : null;
      if (glowSel && !el) { try { el = document.querySelector(glowSel); } catch { el = null; } if (el) glowEl.set(glowSel, el); }
      if (el && (!el.isConnected || (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })))) el = null;
      if (el && glowAmount > 0) { const r = el.getBoundingClientRect(), p = 5; Object.assign(glow.style, { display: 'block', opacity: String(glowAmount), transform: `translate(${r.left - p}px,${r.top - p}px)`, width: `${r.width + p * 2}px`, height: `${r.height + p * 2}px` }); }
      else glow.style.display = 'none';
    },
  };
})();
