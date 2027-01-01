"""Sounds made here in code: drums, darbuka, booms, key clicks."""
import numpy as np

from audio import SR, fade, filt


def _t(seconds):
    return np.arange(int(seconds * SR)) / SR


def _noise(seconds, seed):
    return np.random.default_rng(seed).standard_normal(int(seconds * SR))


def _sweep(t, start, end, rate):
    f = end + (start - end) * np.exp(-t * rate)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def drum(seed=1):
    """A deep frame drum: a falling skin tone and a short slap."""
    t = _t(0.9)
    body = _sweep(t, 110, 48, 22) * np.exp(-t * 5.5)
    slap = filt(_noise(0.9, seed), 120, 1800) * np.exp(-t * 35) * 0.5
    return fade(np.tanh(1.6 * (body + slap)), 0.001, 0.1)


def dum():
    t = _t(0.35)
    return fade(_sweep(t, 190, 92, 40) * np.exp(-t * 12) + filt(_noise(0.35, 2), 200, 900) * np.exp(-t * 60) * 0.3,
                0.001, 0.05)


def tek():
    t = _t(0.12)
    ring = np.sin(2 * np.pi * 2350 * t) * 0.35 + np.sin(2 * np.pi * 3720 * t) * 0.2
    return fade((filt(_noise(0.12, 3), 2500, 9000) * 0.6 + ring) * np.exp(-t * 45), 0.0005, 0.02)


def ka():
    t = _t(0.08)
    return fade((filt(_noise(0.08, 4), 1800, 7000) * 0.5 + np.sin(2 * np.pi * 1500 * t) * 0.25) * np.exp(-t * 70),
                0.0005, 0.02)


def boom(seconds=2.6):
    """The low hit: sub tone, a dull blow and a long dark tail."""
    t = _t(seconds)
    sub = _sweep(t, 90, 36, 6) * np.exp(-t * 1.8)
    blow = filt(_noise(seconds, 5), 30, 400) * np.exp(-t * 9) * 0.6
    tail = np.stack([filt(_noise(seconds, s), 60, 700) for s in (6, 7)], 1) * (np.exp(-t * 2.2) * 0.22)[:, None]
    return fade(np.tanh(1.4 * (sub + blow))[:, None] + tail, 0.001, 0.4)


def key(seed=0, heavy=False):
    """One key of a keyboard: the click of the switch, then the softer return."""
    out = np.zeros(int(0.14 * SR))
    for at, gain, s in ((0.0, 1.0, 20 + seed), (0.055 if heavy else 0.045, 0.4, 60 + seed)):
        t = _t(0.05)
        low = 170 if heavy else 320 + 25 * (seed % 4)
        x = filt(_noise(0.05, s), 1400, 7500) * np.exp(-t * 220) + np.sin(2 * np.pi * low * t) * np.exp(-t * 90) * 0.7
        a = int(at * SR)
        out[a:a + len(x)] += x * gain
    return out / np.abs(out).max() * (1.0 if heavy else 0.8)
