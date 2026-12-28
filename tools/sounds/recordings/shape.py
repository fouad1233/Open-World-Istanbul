"""Shaping: noise out, single events, seamless loops, layers, levels. All arrays: (channels, samples) at 48 kHz."""
from measure import *
from scipy.ndimage import uniform_filter1d, minimum_filter1d, gaussian_filter
SR = 48000
two = lambda x: np.atleast_2d(np.asarray(x, float))


def energy(x, n):
    """Sum of the squares of every stretch of n samples. (A convolution would crawl through the tiny numbers of a silence.)"""
    c = np.concatenate([[0], np.cumsum(x ** 2)]); return np.maximum(c[n:] - c[:-n], 0)


def band(x, lo=0, hi=0, n=2):
    x = two(x)
    if lo: x = hp(x, lo, SR, n)
    if hi and hi < SR / 2: x = lp(x, hi, SR, n)
    return x
def quiet(x, amount=12, q=12, over=1.6, noise=None):
    """Takes the steady noise down by at most `amount` dB. The noise is learned from the quietest frames (or from seconds `noise`)."""
    if not amount: return two(x)
    out = []
    for c in two(x):
        n, h = 1024, 256; f, t, S = signal.stft(c, SR, nperseg=n, noverlap=n - h); P = np.abs(S) ** 2
        if noise: a, b = [int(v * SR / h) for v in noise]; N = P[:, a:max(b, a + 4)].mean(1)
        else: e = P[4:].sum(0); k = np.argsort(e)[: max(6, int(len(e) * q / 100))]; N = P[:, k].mean(1)
        N = uniform_filter1d(N, 5)[:, None]; Ps = gaussian_filter(P, (1.2, 1.6)); G = np.clip(1 - over * N / (Ps + 1e-20), 10 ** (-amount / 10), 1) ** 0.5
        G = gaussian_filter(G, (1, 1)); _, y = signal.istft(S * G, SR, nperseg=n, noverlap=n - h); out.append(y[: len(c)] if len(y) >= len(c) else np.pad(y, (0, len(c) - len(y))))
    return np.array(out)
def fades(x, a=0.002, b=0.03, curve=2):
    x = two(x).copy(); n = x.shape[1]; i, j = min(int(a * SR), n // 4), min(int(b * SR), n // 2)
    if i: x[:, :i] *= np.sin(np.linspace(0, np.pi / 2, i)) ** 2
    if j: x[:, n - j:] *= (np.cos(np.linspace(0, np.pi / 2, j)) ** 2) ** (curve / 2)
    return x
def level(x, dbs, circular=False):
    """Same rule as dsp/level.ts normalise()."""
    x = round_(x, lambda y: band(y, 18)) if circular else band(x, 18); x = x * 10 ** ((dbs - loud100(x)) / 20); a = np.abs(x); return np.where(a <= 0.7, x, np.sign(x) * (0.7 + 0.25 * np.tanh((a - 0.7) / 0.25)))
def events(x, gap=0.09, over=12, drop=22, lo=100, hi=12000, maxlen=0.6, pre=0.003, isolated=0.0):
    """Finds single sounds: [(start, end, peak dB, snr dB)] in seconds."""
    y = band(x, lo, hi).mean(0); w, h = 0.006, 0.001; e = db(frames(y, SR, w, h)); fl = np.percentile(e, 10); top = np.percentile(e, 99.7); thr = max(fl + over, top - drop); on = e > thr; r = []
    i = 0; g = int(gap / h)
    while i < len(on):
        if on[i]:
            j = i; last = i
            while j < len(on) and j - last <= g:
                if on[j]: last = j
                j += 1
            r.append([i, last]); i = j
        else: i += 1
    out = []
    for k, (a, b) in enumerate(r):
        p = e[a:b + 1].max(); fast = db(frames(y[max(0, int((a - 30) * h * SR)): int((b + 6) * h * SR) + 1], SR, 0.001, 0.0005)); q = np.argmax(fast > p - 20); s = max(0, a - 30) * h + q * 0.0005 - pre
        nxt = r[k + 1][0] * h - 0.012 if k + 1 < len(r) else len(y) / SR; tail = e[b:min(len(e), int((s + maxlen) / h))]; z = np.argmax(tail < max(fl + 4, p - 48)) if (tail < max(fl + 4, p - 48)).any() else len(tail); en = min(nxt, b * h + z * h + 0.01, s + maxlen)
        prev = r[k - 1][1] * h if k else -9
        s = max(s, 0.0)
        if en - s > 0.02 and s - prev >= isolated: out.append((s, en, p, p - fl))
    return out
def bands(x):
    P = np.abs(np.fft.rfft(two(x).mean(0) * 1.0, 1 << 15)) ** 2; fr = np.fft.rfftfreq(1 << 15, 1 / SR); ed = np.geomspace(80, 15000, 19); v = np.array([P[(fr >= a) & (fr < b)].sum() for a, b in zip(ed, ed[1:])]); v = 10 * np.log10(v + 1e-12); return v - v.max()
def best(x, ev, n, close=1.0):
    """The n events that are cleanest and most like the others, in the order of the recording."""
    if len(ev) <= n: return ev
    B = np.array([bands(two(x)[:, int(s * SR):int(e * SR)]) for s, e, _, _ in ev]); B = np.maximum(B, -45); m = np.median(B, 0); d = np.sqrt(((B - m) ** 2).mean(1)); p = np.array([v[2] for v in ev]); ln = np.array([v[1] - v[0] for v in ev]); pm = np.percentile(p, 70)
    s = close * d / (np.median(d) + 1e-9) + np.maximum(0, pm - p) / 4 + np.maximum(0, p - pm) / 9 + np.abs(ln - np.median(ln)) / (np.median(ln) + 1e-9); return [ev[i] for i in sorted(np.argsort(s)[:n])]
def ride(x, k=0.7, w=0.8, most=6):
    """Slow, circular evening of the level: k = how much of the swing is taken away."""
    e = np.sqrt(uniform_filter1d((x ** 2).mean(0), int(w * SR), mode='wrap') + 1e-14); g = np.clip(20 * k * np.log10(np.sqrt((x ** 2).mean()) / e), -most, most); return x * 10 ** (uniform_filter1d(g, int(w * SR / 2), mode='wrap') / 20)
def tame(x, over=7, ratio=4):
    """Single events that stick out of a bed are pressed down (circular)."""
    e = db(np.sqrt(uniform_filter1d((band(x, 200) ** 2).mean(0), int(0.03 * SR), mode='wrap') + 1e-14)); t = np.median(e) + over; g = -np.maximum(0, e - t) * (1 - 1 / ratio); g = -uniform_filter1d(np.maximum.reduce([np.roll(-g, s) for s in range(-int(0.04 * SR), int(0.04 * SR), 240)]), int(0.05 * SR), mode='wrap'); return x * 10 ** (g / 20)
def loop(x, L, xf=1.5):
    n, m = int(L * SR), int(xf * SR); x = two(x)[:, :n + m]; assert x.shape[1] >= n + m, (x.shape[1] / SR, L + xf); t = np.linspace(0, np.pi / 2, m); y = x[:, :n].copy(); y[:, :m] = x[:, :m] * np.sin(t) + x[:, n:n + m] * np.cos(t); return y
def seam(x):
    """How different are the last and the first half second, and how even is the whole: (seam dB, spread dB, highest event dB)."""
    n = SR // 2; a, b = bands(x[:, -n:]), bands(x[:, :n]); f = db(frames(band(x, 60).mean(0), SR, 0.4, 0.1)); g = db(frames(band(x, 60).mean(0), SR, 0.05)); return round(float(np.sqrt(((np.maximum(a, -40) - np.maximum(b, -40)) ** 2).mean())), 1), round(float(np.percentile(f, 95) - np.percentile(f, 5)), 1), round(float(g.max() - np.median(g)), 1)
def wide(a, b, m=0.35):
    """Two different stretches of one mono recording as a stereo bed."""
    n = min(a.shape[-1], b.shape[-1]); a, b = two(a)[0][:n], two(b)[0][:n]; b = b * np.sqrt((a ** 2).mean() / ((b ** 2).mean() + 1e-14)); return np.array([a + m * b, b + m * a])
def pitch(x, r):
    """Plays faster (r > 1) or slower."""
    n = two(x).shape[1]; return signal.resample_poly(two(x), 1000, int(round(1000 * r)), axis=1)
def put(parts, seconds):
    """Mix of (sound, at seconds, gain dB)."""
    ch = max(two(p[0]).shape[0] for p in parts); y = np.zeros((ch, int(seconds * SR)))
    for s, at, g in parts:
        s = two(s); i = int(at * SR); m = min(s.shape[1], y.shape[1] - i)
        if m > 0: y[:, i:i + m] += s[:, :m] * 10 ** (g / 20)
    return y

def dewhine(x, over=9, most=10):
    """Takes out steady narrow lines (mains hum, whine of a coil)."""
    x = two(x)
    if x.shape[1] < SR * .5: return x
    f, P = signal.welch(x.mean(0), SR, nperseg=16384, average='median'); D = 10 * np.log10(P + 1e-20); from_ = signal.medfilt(D, 101); k, _ = signal.find_peaks(D - from_, height=over, width=(None, 6)); k = [q for q in sorted(k, key=lambda q: from_[q] - D[q]) if 40 < f[q] < 14000][:most]
    for q in k: b, a = signal.iirnotch(f[q], max(12, f[q] / 14), SR); x = signal.filtfilt(b, a, x)
    return x
def to_peak(y, lead):
    """Cuts off what comes long before the strongest moment: a step must be heard when the foot lands."""
    e = frames(band(y, 150).mean(0), SR, .004, .001); m = int(np.argmax(e[: max(4, int(len(e) * .75))])); lo = max(0, m - int(lead * 1000)); w = db(e[lo:m + 1]); q = np.where(w < w[-1] - 20)[0]; s = lo + (int(q[-1]) if len(q) else 0); return int(max(0, s - 2) * .001 * SR)

def round_(x, f, wrap=.6):
    """Runs a filter over a loop as if it had no ends."""
    x = two(x); w = min(int(wrap * SR), x.shape[1]); return f(np.concatenate([x[:, -w:], x, x[:, :w]], 1))[:, w:-w]

def scramble(x, seed=7, lo=.11, hi=.26):
    """Speech cut between its syllables and put together in another order: voice and rhythm stay, no word does."""
    x = two(x); e = uniform_filter1d(frames(band(x, 200).mean(0), SR, .02, .005), 5); cuts = [0]
    while cuts[-1] * .005 < x.shape[1] / SR - hi - .02: a = cuts[-1] + int(lo / .005); b = cuts[-1] + int(hi / .005); cuts.append(a + int(np.argmin(e[a:b])))
    g = [(p * 240, q * 240) for p, q in zip(cuts, cuts[1:])]; rn = np.random.default_rng(seed); order = rn.permutation(len(g))
    while (np.diff(order) == 1).any(): order = rn.permutation(len(g))
    f = int(.012 * SR); out = np.zeros((x.shape[0], x.shape[1] + SR)); at = 0; r = np.sin(np.linspace(0, np.pi / 2, f))
    for k in order: a, b = g[k]; y = x[:, a:min(b + f, x.shape[1])].copy(); y[:, :f] *= r; y[:, -f:] *= r[::-1]; out[:, at:at + y.shape[1]] += y; at += b - a
    return out[:, :at]
def hold(x, a, b, xf=.25, search=.03):
    """Makes the stretch from a to b seconds of a held tone endless: b moves to where the wave fits, then its end glides into its beginning."""
    m, n, s = int(xf * SR), int(b * SR), int(search * SR); i = int(a * SR); ref_ = lp(x.mean(0), 900); w = ref_[i - m:i]; z = ref_[n - m - s:n + s]; c = signal.correlate(z, w, 'valid') / np.sqrt(energy(z, m) + 1e-12); n = n - s + int(np.argmax(c)); y = x.copy(); t = np.linspace(0, 1, m); y[:, n - m:n] = x[:, n - m:n] * (1 - t) + x[:, i - m:i] * t; return y, n / SR, round(float(c.max() / np.sqrt((w ** 2).sum() + 1e-12)), 2)
