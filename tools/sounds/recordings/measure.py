"""Loading, loudness and pictures of recordings. 48 kHz everywhere."""
import glob
import os
import subprocess

import numpy as np
from scipy import signal
from PIL import Image, ImageDraw, ImageFont

# Folder for downloads and results; not part of the repository.
WORK = os.environ.get('OWI_RECORDINGS', '')


def find(i):
    """The downloaded original of a source."""
    found = glob.glob(f'{WORK}/src/{i}.*')
    if not found: raise FileNotFoundError(f'{i}: run fetch.py first')
    return found[0]


def load(i, sr=48000, ch=1, at=0, dur=None):
    a = ['ffmpeg', '-v', 'error'] + (['-ss', str(at)] if at else []) + (['-t', str(dur)] if dur else []) + ['-i', find(i), '-f', 'f32le', '-ac', str(ch), '-ar', str(sr), '-']
    b = subprocess.run(a, capture_output=True).stdout
    x = np.frombuffer(b, np.float32).astype(np.float64)
    return x if ch == 1 else x.reshape(-1, ch).T
db = lambda x: 20 * np.log10(np.maximum(np.abs(x), 1e-9))
def hp(x, f, sr=48000, n=2): return signal.sosfiltfilt(signal.butter(n, f, 'high', fs=sr, output='sos'), x)
def lp(x, f, sr=48000, n=2): return signal.sosfiltfilt(signal.butter(n, f, 'low', fs=sr, output='sos'), x)
def ear(x, sr=48000):
    """The weighting of dsp/level.ts: high pass 60 Hz, +4 dB around 3 kHz."""
    s = signal.butter(2, 60, 'high', fs=sr, output='sos'); y = signal.sosfilt(s, x)
    A = 10 ** (4 / 40); w = 2 * np.pi * 3000 / sr; al = np.sin(w) / (2 * 0.7); c = np.cos(w)
    b = np.array([1 + al * A, -2 * c, 1 - al * A]); a = np.array([1 + al / A, -2 * c, 1 - al / A]); return signal.lfilter(b / a[0], a / a[0], y)
def frames(x, sr=48000, w=0.02, h=None):
    n = int(sr * w); h = int(sr * (h or w)); m = max(1, 1 + (len(x) - n) // h); c = np.concatenate([[0], np.cumsum(x ** 2)])
    i = np.arange(m) * h; return np.sqrt((c[np.minimum(i + n, len(x))] - c[i]) / n)
def loud100(x, sr=48000):
    """Loudest 100 ms, ear weighted, in dB: what `level` means in the game."""
    x = np.atleast_2d(x); e = sum(frames(ear(c, sr), sr, 0.1, 0.025) ** 2 for c in x) / len(x); return 10 * np.log10(e.max() + 1e-12)
def lut():
    k = [(0, 0, 4), (40, 11, 84), (101, 21, 110), (159, 42, 99), (212, 72, 66), (245, 125, 21), (250, 193, 39), (252, 255, 164)]; t = np.linspace(0, 1, 256) * (len(k) - 1); i = np.minimum(t.astype(int), len(k) - 2); f = (t - i)[:, None]; k = np.array(k, float)
    return (k[i] * (1 - f) + k[i + 1] * f).astype(np.uint8)
LUT = lut()
try: FONT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 11)
except Exception: FONT = ImageFont.load_default()
def cell(x, sr, W, H, title='', lo=60, hi=16000, span=70, marks=()):
    """Spectrogram with a level strip under it. `marks`: seconds to mark."""
    im = Image.new('RGB', (W, H), (18, 18, 22)); d = ImageDraw.Draw(im); th = 14; sh = 18; sp = H - th - sh
    if len(x) > 256:
        n = 1024; hop = max(64, len(x) // W); y = np.pad(x, n // 2); f, t, S = signal.stft(y, sr, nperseg=n, noverlap=max(0, n - hop), boundary=None, padded=False)
        P = db(S); fr = np.geomspace(lo, min(hi, sr / 2 * 0.98), sp)[::-1]; idx = np.clip(np.round(fr / f[1]).astype(int), 0, len(f) - 1)
        P = P[idx]; top = np.percentile(P, 99.7); G = np.clip((P - top + span) / span, 0, 1); A = LUT[(G * 255).astype(int)]
        im.paste(Image.fromarray(A).resize((W, sp), Image.BILINEAR), (0, th))
        e = np.array([np.abs(s).max() if len(s) else 0 for s in np.array_split(x, W)]); e = e / (e.max() + 1e-9)
        for i, v in enumerate(e): h = int(v * (sh - 2)); d.line([(i, H - 1), (i, H - 1 - h)], fill=(120, 190, 230))
        dur = len(x) / sr; st = 0.1 if dur < 1.2 else 1 if dur < 25 else 10 if dur < 200 else 60
        for k in range(1, int(dur / st) + 1): xx = int(k * st / dur * W); d.line([(xx, th), (xx, th + 3)], fill=(255, 255, 255))
        for m in marks: xx = int(m / dur * W); d.line([(xx, th), (xx, H)], fill=(0, 255, 120))
    d.text((2, 0), title, fill=(235, 235, 235), font=FONT); return im
def grid(cells, cols, path):
    W, H = cells[0].size; rows = -(-len(cells) // cols); im = Image.new('RGB', (cols * (W + 3), rows * (H + 3)), (70, 70, 80))
    for i, c in enumerate(cells): im.paste(c, (i % cols * (W + 3), i // cols * (H + 3)))
    im.save(path); return im.size
