"""Reading, writing, filtering and levelling of sound with numpy and ffmpeg."""
import subprocess
from pathlib import Path

import numpy as np

SR = 48000
ROOT = Path(__file__).resolve().parents[3]


def load(path, sr=SR, channels=2, at=0.0, length=None):
    cmd = ['ffmpeg', '-v', 'error', '-i', str(path), '-ss', f'{at}']
    if length is not None:
        cmd += ['-t', f'{length}']
    cmd += ['-ac', str(channels), '-ar', str(sr), '-f', 'f32le', '-']
    raw = subprocess.run(cmd, check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, channels).astype(np.float64)


def save(path, x):
    cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-',
           '-c:a', 'pcm_s24le', str(path)]
    subprocess.run(cmd, check=True, input=x.astype(np.float32).tobytes())


def filt(x, low=0.0, high=24000.0):
    """Band pass in the frequency domain, with soft edges (no ringing worth hearing)."""
    n = 1 << int(np.ceil(np.log2(len(x) + 4096)))
    f = np.fft.rfftfreq(n, 1 / SR)
    g = np.ones_like(f)
    if low > 0:
        g *= (f / low) ** 4 / (1 + (f / low) ** 4)
    if high < SR / 2:
        g /= 1 + (f / high) ** 4
    if x.ndim == 2:
        g = g[:, None]
    return np.fft.irfft(np.fft.rfft(x, n, axis=0) * g, n, axis=0)[:len(x)]


def fade(x, head=0.005, tail=0.005):
    x = x.copy()
    for seconds, part in ((head, slice(None)), (tail, slice(None, None, -1))):
        view = x[part]
        n = min(len(view), int(seconds * SR))
        ramp = np.sin(np.linspace(0, np.pi / 2, n)) ** 2
        view[:n] *= ramp if x.ndim == 1 else ramp[:, None]
    return x


def place(bus, x, t, gain=1.0, pan=0.0):
    """Adds x (mono or stereo) into the stereo bus at t seconds; pan -1..1."""
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    a = int(round(t * SR))
    if a < 0:
        x, a = x[-a:], 0
    n = min(len(x), len(bus) - a)
    if n > 0:
        bus[a:a + n] += x[:n] * gain * np.array([min(1, 1 - pan), min(1, 1 + pan)])


def measure(path):
    """Integrated loudness (LUFS) and true peak (dBTP) as ffmpeg's ebur128 reads them."""
    err = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-af',
                          'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    summary = err[err.rindex('Summary:'):].split()
    return float(summary[summary.index('I:') + 1]), float(summary[summary.index('Peak:') + 1])


def true_peak_env(x, over=4):
    """Per sample: the largest absolute value of both channels, also between samples."""
    env = np.abs(x).max(1)
    half = 16
    t = np.arange(-half, half)
    for k in range(1, over):
        d = t + k / over
        h = np.sinc(d) * np.cos(np.pi * d / (2 * half + 2)) ** 2
        for c in range(x.shape[1]):
            env = np.maximum(env, np.abs(np.convolve(x[:, c], h, 'full')[half:half + len(x)]))
    return env


def limit(x, ceiling_db=-1.5, look=0.004, release=0.12):
    ceiling = 10 ** (ceiling_db / 20)
    block = 48
    env = true_peak_env(x)
    n = int(np.ceil(len(x) / block))
    peak = np.pad(env, (0, n * block - len(env))).reshape(n, block).max(1)
    want = np.minimum(1, ceiling / np.maximum(peak, 1e-9))
    ahead = int(look * SR / block) + 1
    padded = np.pad(want, (ahead, ahead), constant_values=1)
    want = np.lib.stride_tricks.sliding_window_view(padded, 2 * ahead + 1).min(1)
    step = np.exp(-block / (release * SR))
    g = np.empty(n)
    last = 1.0
    for i, w in enumerate(want):
        last = w if w < last else w + (last - w) * step
        g[i] = last
    gain = np.interp(np.arange(len(x)), np.arange(n) * block + block / 2, g)
    return x * gain[:, None]


def master(x, path, target=-14.0):
    """Gain and limiter until ffmpeg reads the target loudness; writes the file."""
    gain = 1.0
    for _ in range(5):
        save(path, limit(x * gain))
        loud, peak = measure(path)
        if abs(loud - target) < 0.15:
            break
        gain *= 10 ** ((target - loud) / 20)
    return loud, peak, gain
