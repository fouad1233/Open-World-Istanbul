"""Sound meter: loudness (LUFS), spectrum, crest and slow modulation of audio files.

    python tools/sounds/meter.py a.wav b.mp3 [--from 2 --to 12] [--picture out.png]

One line per file: integrated loudness (ITU-R BS.1770, gated), true loudest 400 ms, peak, crest factor, spectral centroid,
the worst peak between 2 and 5 kHz above a smooth curve (`stick`) and how much the loudness swings slowly (`swing`, 1-12 Hz).
Needs numpy, scipy and ffmpeg; `--picture` also pillow.
"""
import argparse
import subprocess

import numpy as np
from scipy.signal import lfilter, spectrogram, welch

RATE = 48000


def load(path: str, rate: int = RATE, start: float = 0, end: float | None = None, channels: int = 1) -> np.ndarray:
    """Samples as float, shape (n,) for mono, (n, channels) otherwise."""
    cut = ["-ss", str(start)] + (["-t", str(end - start)] if end is not None else [])
    raw = subprocess.run(["ffmpeg", "-v", "error", *cut, "-i", path, "-ac", str(channels), "-ar", str(rate), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float)
    return x if channels == 1 else x.reshape(-1, channels)


def k_weight(x: np.ndarray, rate: int = RATE) -> np.ndarray:
    """K weighting of BS.1770, both filters worked out for any sample rate."""
    k = np.tan(np.pi * 1681.974450955533 / rate)
    vh, vb, q = 10 ** (3.999843853973347 / 20), 10 ** (3.999843853973347 / 20 * 0.4996667741545416), 0.7071752369554196
    a0 = 1 + k / q + k * k
    x = lfilter([(vh + vb * k / q + k * k) / a0, 2 * (k * k - vh) / a0, (vh - vb * k / q + k * k) / a0], [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0], x, axis=0)
    k, q = np.tan(np.pi * 38.13547087602444 / rate), 0.5003270373238773
    a0 = 1 + k / q + k * k
    return lfilter([1, -2, 1], [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0], x, axis=0)


def blocks(x: np.ndarray, rate: int = RATE) -> np.ndarray:
    """Loudness of every 400 ms block (100 ms apart); channels are added as the standard says."""
    y = k_weight(x, rate) ** 2
    if y.ndim > 1:
        y = y.sum(axis=1)
    size, hop = int(rate * 0.4), int(rate * 0.1)
    total = np.concatenate([[0], np.cumsum(y)])
    at = np.arange(0, max(1, len(y) - size + 1), hop)
    return -0.691 + 10 * np.log10((total[np.minimum(at + size, len(y))] - total[at]) / size + 1e-12)


def lufs(x: np.ndarray, rate: int = RATE) -> float:
    b = blocks(x, rate)
    b = b[b > -70]
    if not len(b):
        return -70.0
    mean = lambda v: 10 * np.log10(np.mean(10 ** (v / 10)))
    return float(mean(b[b > mean(b) - 10]))


def stick(x: np.ndarray, rate: int = RATE) -> tuple[float, float]:
    """Highest peak between 2 and 5 kHz, a sixth of an octave wide, over a curve smoothed across an octave: dB and frequency."""
    f, p = welch(x, rate, nperseg=min(4096, len(x)))
    grid = np.geomspace(500, min(12000, rate * 0.45), 220)
    db = np.interp(grid, f, 10 * np.log10(p + 1e-16))
    step = np.log2(grid[1] / grid[0])
    n = int(round(0.5 / step))
    around = lambda k: np.array([db[max(0, i - k): i + k + 1].mean() for i in range(len(db))])
    smooth, db = around(n), around(max(1, int(round(1 / 12 / step))))
    band = (grid >= 2000) & (grid <= 5000)
    over = np.where(band, db - smooth, -99)
    return float(over.max()), float(grid[over.argmax()])


def measure(x: np.ndarray, rate: int = RATE) -> dict[str, float]:
    mono = x if x.ndim == 1 else x.mean(axis=1)
    f, p = welch(mono, rate, nperseg=min(8192, len(mono)))
    env = np.sqrt(np.convolve(k_weight(mono, rate) ** 2, np.ones(rate // 40) / (rate // 40), "same")[:: rate // 100] + 1e-14)
    spec = np.abs(np.fft.rfft((env - env.mean()) * np.hanning(len(env)))) / (len(env) / 4)
    fm = np.fft.rfftfreq(len(env), 0.01)
    over, hz = stick(mono, rate)
    peak = np.abs(x).max()
    return {
        "lufs": lufs(x, rate), "max": float(blocks(x, rate).max()), "peak": 20 * np.log10(peak + 1e-9),
        "crest": 20 * np.log10(peak / (np.sqrt(np.mean(mono**2)) + 1e-9) + 1e-9), "centroid": float((f * p).sum() / (p.sum() + 1e-20)),
        "stick": over, "stick_hz": hz, "swing": float(np.sqrt((spec[(fm > 1) & (fm < 12)] ** 2).sum()) / (env.mean() + 1e-9)),
    }


def picture(rows: list[tuple[str, np.ndarray]], out: str, top: float = 8000) -> None:
    """Spectrograms below each other, 40 Hz to `top` on a logarithmic axis, all with the same 70 dB of range below their own maximum."""
    from PIL import Image, ImageDraw

    width, height = 1280, 230
    sheet = Image.new("RGB", (width, (height + 6) * len(rows)), "white")
    for i, (name, x) in enumerate(rows):
        f, t, s = spectrogram(x, RATE, nperseg=4096, noverlap=3072)
        grid = np.geomspace(40, top, height)
        db = 10 * np.log10(s + 1e-14)
        db = np.stack([np.interp(grid, f, db[:, j]) for j in range(0, db.shape[1], max(1, db.shape[1] // width))], axis=1)
        v = np.clip((db - np.percentile(db, 99.8) + 70) / 70, 0, 1)[::-1]
        rgb = np.stack([np.clip(v * 2 - 0.5, 0, 1), np.clip(v * 2.2 - 1.1, 0, 1), np.clip(0.15 + v * 1.4, 0, 1) * (1 - 0.75 * np.clip(v * 2 - 1, 0, 1))], axis=2)
        im = Image.fromarray((rgb * 255).astype("uint8")).resize((width, height))
        d = ImageDraw.Draw(im)
        for hz in (100, 1000, 3000):
            y = height * (1 - np.log(hz / 40) / np.log(top / 40))
            d.line((0, y, 10, y), fill="white")
            d.text((13, y - 6), str(hz), fill="white")
        for sec in range(0, int(t[-1]) + 1, max(1, int(t[-1] / 20))):
            d.text((sec / t[-1] * width, height - 12), str(sec), fill="white")
        d.text((60, 4), name, fill="yellow")
        sheet.paste(im, (0, i * (height + 6)))
    sheet.save(out)


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("files", nargs="+")
    a.add_argument("--from", dest="start", type=float, default=0)
    a.add_argument("--to", type=float)
    a.add_argument("--picture")
    o = a.parse_args()
    print(f"{'file':38} {'LUFS':>6} {'max':>6} {'peak':>6} {'crest':>6} {'centr':>6} {'stick':>12} {'swing':>6}")
    for path in o.files:
        m = measure(load(path, start=o.start, end=o.to, channels=2))
        print(f"{path[-38:]:38} {m['lufs']:6.1f} {m['max']:6.1f} {m['peak']:6.1f} {m['crest']:6.1f} {m['centroid']:6.0f} {m['stick']:5.1f}@{m['stick_hz']:5.0f} {m['swing']:6.2f}")
    if o.picture:
        picture([(p.split("/")[-1], load(p, start=o.start, end=o.to)) for p in o.files], o.picture)
