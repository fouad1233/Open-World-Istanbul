"""The words the lists of cuts are written in. Every take remembers where it came from."""
import json
import re
from pathlib import Path

from shape import *

HERE = Path(__file__).parent
# How loud each sound shall be is written in the recipes of the game.
LEVEL = {}
for f in (HERE.parents[2] / 'src/modules/engine/audio/recipes').glob('*.ts'):
    for m in re.finditer(r"'([a-z]+\.[a-z-]+)': (?:\{[^{}]*?level: (-?\d+)|step\((-?\d+))", f.read_text()): LEVEL[m[1]] = int(m[2] or int(m[3]) - 7)
ORIGINS = json.loads((HERE / 'origins.json').read_text())
cache = {}
def raw(i, ch=1, at=0, dur=None):
    k = (i, ch, at, dur)
    if k not in cache: cache[k] = two(load(i, ch=ch, at=at, dur=dur))
    return cache[k]
ref = lambda i, a, b, g=0: dict(id=i, at=round(float(a), 2), to=round(float(b), 2), **({'gain': g} if g else {}))
def E(i, n, lo=120, hi=0, gap=.09, maxlen=.45, nr=10, t=(0, 60), tail=.5, isolated=0, over=12, drop=22, ch=1, min_snr=0, skip=(), rate=1, minlen=0, close=1, lead=0, whine=0):
    """n clean single events of one recording."""
    x = band(raw(i, ch, t[0], t[1] - t[0]), lo, hi); x = quiet(dewhine(x) if whine else x, nr); ev = [e for e in events(x, gap=gap, over=over, drop=drop, lo=lo, maxlen=maxlen, isolated=isolated) if e[3] >= min_snr and e[1] - e[0] >= minlen]
    ev = [e for k, e in enumerate(ev) if k not in skip]; out = []
    for s, e, _, _ in best(x, ev, n, close):
        y = x[:, int(s * SR):int(e * SR)]
        if lead: q = to_peak(y, lead); y = y[:, q:]; s += q / SR
        y = pitch(y, rate) if rate != 1 else y; out.append((fades(y, .001, (e - s) * tail), [ref(i, t[0] + s, t[0] + e)]))
    return out
def C(i, at, to, lo=60, hi=0, nr=0, a=.002, b=.08, ch=1, snap=True, rate=1, gain=0, noise=None, pad=.3, lead=0):
    """One piece cut by hand; `snap` moves the start to the attack."""
    p = max(0, at - pad); x = raw(i, ch, p, to - p + pad); x = quiet(band(x, lo, hi), nr, noise=noise); s = int((at - p) * SR); y = x[:, s:int((to - p) * SR)]
    if snap: e = db(frames(y.mean(0), SR, .001, .0005)); q = max(0, int(np.argmax(e > e.max() - 26) * .0005 * SR) - int(.003 * SR)); y = y[:, q:]; at += q / SR
    if lead: q = to_peak(y, lead); y = y[:, q:]; at += q / SR
    y = pitch(y, rate) if rate != 1 else y; return fades(y, a, b), [ref(i, at, to, gain)]
def M(seconds, *parts, b=.15, lo=0, hi=0):
    """Layers: (take, at, gain dB) ..."""
    y = put([(p[0][0], p[1], p[2] - loud100(p[0][0]) - 20) for p in parts], seconds); y = band(y, lo, hi) if lo or hi else y; return fades(y, .001, b), [dict(r, gain=p[2], at_in_mix=p[1]) for p in parts for r in p[0][1]]
def bed(i, at, L, xf=2, lo=60, hi=0, nr=0, ch=2, k=.7, press=7, w=.8):
    """A seamless stereo bed out of one place of a recording."""
    x = quiet(band(raw(i, ch, max(0, at - .5), L + xf + 1), lo, hi), nr); s = int(min(at, .5) * SR); y = loop(x[:, s:], L, xf); y = tame(ride(y, k, w), press) if press else ride(y, k, w); return y, [ref(i, at, at + L + xf)]
def bed2(i, a, b, L, xf=1.5, j=None, m=.35, **o):
    """The same out of a mono recording: another stretch for each ear."""
    p, q = bed(i, a, L, xf, ch=1, **o), bed(j or i, b, L, xf, ch=1, **o); return wide(p[0], q[0], m), p[1] + q[1]
def cycle(i, at, about_s, times, lo=60, hi=0, nr=0, slack=.12, xf=.012):
    """A loop of whole periods of something that repeats: the end is moved until the wave fits the start."""
    x = quiet(band(raw(i, 1, max(0, at - .3), about_s * times + 1.2), lo, hi), nr)[0]; s = int(min(at, .3) * SR); n = int(about_s * times * SR); m = int(.25 * SR); sl = int(slack * SR); a = x[s:s + m]; z = x[s + n - sl:s + n + sl + m]; c = signal.correlate(z, a, 'valid'); c /= np.sqrt(energy(z, m) + 1e-9); n = n - sl + int(np.argmax(c)); return loop(x[s:], n / SR, xf), [ref(i, at, at + n / SR)]
OUT = {}
def add(id, takes, note, where='near', pause=.2, loud=None, is_loop=False, extra=None):
    lv = LEVEL.get(id.replace('.run', ''), -24) if loud is None else loud; ls = np.array([loud100(t[0]) for t in takes]); of = np.clip(ls - np.median(ls), -1.5, 1.5) if len(takes) > 1 else [0]
    OUT[id] = [dict(id=id, n=k + 1, x=level(t[0], lv + float(o), is_loop), level=round(lv + float(o), 1), sources=t[1], note=note, where=where, pause=pause, loop=is_loop, **(extra or {})) for k, (t, o) in enumerate(zip(takes, of))]
