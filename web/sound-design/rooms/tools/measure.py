"""Impulse-response measurements: EDT, T20, T30 (ISO 3382 style, Schroeder backward integration), C50, C80,
octave-band T20, spectral centroid and energy. Also renders the game's current synthetic halls (audioManager.ts
hallImpulse) for comparison, averaged over seeds because they are random noise."""
import json, sys
import numpy as np
from scipy.signal import butter, sosfiltfilt

RATE = 48000
BANDS = [125, 250, 500, 1000, 2000, 4000, 8000]


def old_hall(seconds, shape=None, rate=RATE, seed=0):
    """audioManager.ts hallImpulse, sample for sample (Math.random replaced by a seeded generator)."""
    shape = shape or {"predelay": 0.014, "open": 0.75, "close": 0.15, "air": 0.4}
    rng = np.random.default_rng(seed)
    length = int(rate * seconds)
    out = np.zeros((length, 2), np.float32)
    pre = int(rate * shape["predelay"])
    t = np.arange(length) / length
    for c in range(2):
        white = (rng.random(length) * 2 - 1) * np.exp(-6.9 * t)
        k = shape["open"] - (shape["open"] - shape["close"]) * t
        low = 0.0
        data = np.zeros(length)
        for i in range(pre, length):
            low += k[i] * (white[i] - low)
            data[i] = low * 0.6 + white[i] * shape["air"] * (1 - t[i])
        out[:, c] = data
    return out


def schroeder_db(e):
    edc = np.cumsum(e[::-1])[::-1]
    return 10 * np.log10(np.maximum(edc / max(edc[0], 1e-30), 1e-30))


def decay_time(edc_db, hi, lo, rate=RATE):
    """Seconds to fall 60 dB, from a line fitted between hi and lo dB on the decay curve (None if it never gets there)."""
    i0 = np.argmax(edc_db <= hi)
    i1 = np.argmax(edc_db <= lo)
    if edc_db[-1] > lo or i1 <= i0 + 2:
        return None
    t = np.arange(i0, i1) / rate
    slope, _ = np.polyfit(t, edc_db[i0:i1], 1)
    return float(-60 / slope) if slope < 0 else None


def onset(e, rate=RATE):
    """First sample within 20 dB of the IR's peak energy (its first arrival)."""
    return int(np.argmax(e >= e.max() * 0.01))


def measure(ir, rate=RATE):
    ir = np.atleast_2d(ir.T).T if ir.ndim == 1 else ir
    e = (ir.astype(np.float64) ** 2).mean(1)
    start = onset(e)
    edc = schroeder_db(e[start:])
    c = lambda ms: 10 * np.log10(e[start:start + int(rate * ms / 1000)].sum() / max(e[start + int(rate * ms / 1000):].sum(), 1e-30))
    mono = ir.mean(1)
    spec = np.abs(np.fft.rfft(mono, 1 << 18)) ** 2
    freqs = np.fft.rfftfreq(1 << 18, 1 / rate)
    band_t20 = {}
    band_energy = {}
    for f in BANDS:
        sos = butter(4, [f / np.sqrt(2), min(f * np.sqrt(2), rate / 2 * 0.99)], btype="band", fs=rate, output="sos")
        b = sosfiltfilt(sos, ir.astype(np.float64), axis=0)
        eb = (b ** 2).mean(1)
        band_energy[f] = float(10 * np.log10(max(eb.sum(), 1e-30)))
        band_t20[f] = decay_time(schroeder_db(eb[start:]), -5, -25)
    lr = None
    if ir.shape[1] == 2:
        lr = float(np.corrcoef(ir[start:, 0], ir[start:, 1])[0, 1])
    return {
        "length_s": round(len(e) / rate, 3),
        "first_arrival_ms": round(start / rate * 1000, 1),
        "energy_db": round(float(10 * np.log10(e.sum())), 2),
        "EDT_s": decay_time(edc, 0, -10),
        "T20_s": decay_time(edc, -5, -25),
        "T30_s": decay_time(edc, -5, -35),
        "C50_db": round(float(c(50)), 2),
        "C80_db": round(float(c(80)), 2),
        "centroid_hz": round(float((spec * freqs).sum() / spec.sum())),
        "band_T20_s": {k: (round(v, 2) if v else None) for k, v in band_t20.items()},
        "band_energy_db": {k: round(v - band_energy[1000], 1) for k, v in band_energy.items()},
        "lr_correlation": None if lr is None else round(lr, 3),
    }


def fmt(m):
    r = lambda v: "n/a" if v is None else f"{v:.2f}"
    return (f"E {m['energy_db']:+6.1f} dB  EDT {r(m['EDT_s'])}  T20 {r(m['T20_s'])}  T30 {r(m['T30_s'])}  "
            f"C50 {m['C50_db']:+5.1f}  C80 {m['C80_db']:+5.1f}  centroid {m['centroid_hz']} Hz  first {m['first_arrival_ms']} ms")


if __name__ == "__main__":
    for path in sys.argv[1:]:
        ch = 2 if ".bin." in path or path.endswith(".st.f32") else 1
        ir = np.fromfile(path, dtype=np.float32).reshape(-1, ch)
        print(path, fmt(measure(ir)))
