"""Turns the raw Steam Audio bakes into the game's room impulse responses (16-bit WAV), and measures old against new.

hall: the four board sources (quadrant centres, 1.2 m over the board), each normalised to its own direct sound
      (times its distance: Steam Audio's reflections are relative to a source at 1 m), summed and divided by 2 (the
      four syntheses are independent noise, so this keeps their mean energy).
far:  the source 25 m beyond the board, normalised to its own direct sound.

The first 10 ms of reflections (plus the 5.3 ms the HRTF decode adds) are cut with a 4 ms raised-cosine fade: Steam
Audio puts the board's own floor bounce, which arrives within a millisecond of the direct sound, in its first 10 ms
energy bin, and a convolver would play it 6-16 ms late as a comb over the dry clip. The tail is trimmed where its
decay curve reaches -60 dB (at most 3 s) and faded over its last 150 ms.

The wound and shade halls are derived at run time (audioManager.ts shapedImpulse) with the same shapes the game's
synthetic halls use; derive() below is the same arithmetic, so they can be measured here.
"""
import json, os, subprocess, sys, wave
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from measure import measure, old_hall, schroeder_db, fmt, RATE

D = [20.9329, 20.9329, 28.3221, 28.3221, 47.6271]
CUT_S, FADE_IN_S, FADE_OUT_S = 0.015, 0.004, 0.15
VOICES = {"predelay": 0.014, "open": 0.75, "close": 0.15, "air": 0.4}
WOUND = {"seconds": 3.8, "predelay": 0.045, "open": 0.2, "close": 0.04, "air": 0.04, "wet": 0.8}
SHADE = {"seconds": 5.6, "predelay": 0.08, "open": 0.12, "close": 0.025, "air": 0.02, "wet": 0.9}


def raw(scene, s):
    return np.fromfile(f"ir/raw/{scene}_s{s}.bin.f32", np.float32).reshape(-1, 2).astype(np.float64) * D[s]


def finish(ir, cap):
    n = len(ir)
    t = np.arange(n) / RATE
    gate = np.clip((t - (CUT_S - FADE_IN_S)) / FADE_IN_S, 0, 1)
    ir = ir * (0.5 - 0.5 * np.cos(np.pi * gate))[:, None]
    edc = schroeder_db((ir ** 2).mean(1))
    end = min(int(cap * RATE), int(np.argmax(edc <= -60)) if (edc <= -60).any() else n)
    ir = ir[:end].copy()
    fade = min(int(FADE_OUT_S * RATE), end)
    ir[-fade:] *= (0.5 + 0.5 * np.cos(np.linspace(0, np.pi, fade)))[:, None]
    return ir


def derive(ir, shape):
    """audioManager.ts shapedImpulse: the place's IR, later and darker, as the synthetic hall of that shape was."""
    pre = int(RATE * shape["predelay"])
    n = len(ir) + pre
    out = np.zeros((n, 2))
    t = np.arange(len(ir)) / len(ir)
    k = shape["open"] - (shape["open"] - shape["close"]) * t
    for c in range(2):
        low = 0.0
        x = ir[:, c]
        y = np.zeros(len(ir))
        for i in range(len(ir)):
            low += k[i] * (x[i] - low)
            y[i] = low + x[i] * shape["air"] * (1 - t[i])
        out[pre:, c] = y
    return out


def place_impulse(place, synthetic, shape=None):
    """shared/play/room-reverb.ts placeImpulse, in numpy: what the game's convolver plays (normalize off)."""
    rms = np.sqrt((synthetic ** 2).mean())
    level = 0.00125 * 44100 / RATE / max(rms, 0.000125)
    energy = lambda x: (x ** 2).sum() / x.shape[1]
    target = energy(synthetic) * level ** 2
    if shape is None:
        return place * np.sqrt(target / energy(place))
    early = derive(place, shape)
    pre = int(RATE * shape["predelay"])
    handover = len(early)
    n = max(handover, len(synthetic))
    i = np.arange(len(synthetic))
    t = np.clip((i - pre) / max(1, handover - pre), 0, 1)
    tail = np.zeros((n, 2))
    tail[:len(synthetic)] = synthetic * level * (0.5 - 0.5 * np.cos(np.pi * t))[:, None]
    gain = np.sqrt(max(0.0, target - energy(tail)) / energy(early))
    tail[:handover] += early * gain
    return tail


def effective_old(seconds, shape, seed=1):
    """The synthetic hall as the browser plays it: ConvolverNode.normalize scales it to 0.00125 * 44100/rate RMS."""
    ir = old_hall(seconds, shape, seed=seed).astype(np.float64)
    rms = np.sqrt((ir ** 2).mean())
    return ir * (0.00125 * 44100 / RATE / rms)


def write_wav(path, ir):
    pcm = (np.clip(ir, -1, 1) * 32767).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(RATE); w.writeframes(pcm.tobytes())


def main(outdir):
    os.makedirs(outdir, exist_ok=True)
    report = {}
    olds = {
        "voices (reverb)": effective_old(3.2, VOICES),
        "wound (woundHall)": effective_old(WOUND["seconds"], WOUND),
        "shade (shadeHall)": effective_old(SHADE["seconds"], SHADE),
    }
    for name, ir in olds.items():
        report[f"old {name}"] = measure(ir.astype(np.float32))
    manifest = {}
    for scene in ["scene-01", "scene-02"]:
        hall = finish(sum(raw(scene, s) for s in range(4)) / 2, 2.6)
        far = finish(raw(scene, 4), 3.0)
        for kind, ir in [("hall", hall), ("far", far)]:
            base = f"{outdir}/{scene}-{kind}"
            write_wav(base + ".wav", ir)
            manifest[f"{scene}-{kind}"] = {"seconds": round(len(ir) / RATE, 3), "peak": round(float(np.abs(ir).max()), 4),
                                           "bytes": os.path.getsize(base + ".wav")}
            report[f"new {scene} {kind}"] = measure(ir.astype(np.float32))
        # What each convolver plays in the game: the place's IRs level-matched to the synthetic halls they replace.
        synth = {k: old_hall(sec, shp, seed=1).astype(np.float64) for k, sec, shp in (("voices", 3.2, VOICES), ("wound", WOUND["seconds"], WOUND), ("shade", SHADE["seconds"], SHADE))}
        report[f"game {scene} voices hall"] = measure(place_impulse(hall, synth["voices"]).astype(np.float32))
        report[f"game {scene} wound hall"] = measure(place_impulse(hall, synth["wound"], WOUND).astype(np.float32))
        report[f"game {scene} shade hall"] = measure(place_impulse(far, synth["shade"], SHADE).astype(np.float32))
        # Physical level, before level-matching: reflections re the direct sound (send 1, wet 1).
        report[f"new {scene} hall"]["energy_re_direct_db"] = round(float(10 * np.log10((hall ** 2).sum() / 2)), 2)
        report[f"new {scene} far"]["energy_re_direct_db"] = round(float(10 * np.log10((far ** 2).sum() / 2)), 2)
    with open(f"{outdir}/measurements.json", "w") as f:
        json.dump({"manifest": manifest, "measurements": report}, f, indent=1, default=str)
    for k, m in report.items():
        print(f"{k:32s} {fmt(m)}")
        print(f"{'':32s} band T20 {m['band_T20_s']}  band energy re 1k {m['band_energy_db']}")
    print(json.dumps(manifest, indent=1))


if __name__ == "__main__":
    main(sys.argv[1])
