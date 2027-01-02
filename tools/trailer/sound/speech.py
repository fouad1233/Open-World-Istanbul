"""Makes a dry voice big enough for a film: weight, clearness, even loudness, a room around it."""
import numpy as np

from audio import SR, filt


def tone(x, bells):
    """Equaliser: bells of (Hz, dB, width in octaves)."""
    n = 1 << int(np.ceil(np.log2(len(x) + 4096)))
    f = np.maximum(np.fft.rfftfreq(n, 1 / SR), 1)
    db = sum(gain * np.exp(-0.5 * (np.log2(f / hz) / width) ** 2) for hz, gain, width in bells)
    return np.fft.irfft(np.fft.rfft(x, n) * 10 ** (db / 20), n)[:len(x)]


def envelope(x, attack, release, hop=48):
    """Loudness per millisecond that rises and sinks with these times (seconds)."""
    n = len(x) // hop + 1
    power = np.sqrt((np.pad(x, (0, n * hop - len(x))).reshape(n, hop) ** 2).mean(1) + 1e-12)
    up, down = np.exp(-hop / SR / attack), np.exp(-hop / SR / release)
    out, last = np.empty(n), 0.0
    for i, p in enumerate(power):
        k = up if p > last else down
        last = out[i] = p + (last - p) * k
    return np.interp(np.arange(len(x)), np.arange(n) * hop + hop / 2, out)


def squeeze(x, threshold_db=-24, ratio=3.0):
    over = np.maximum(0, 20 * np.log10(envelope(x, 0.005, 0.12) + 1e-9) - threshold_db)
    return x * 10 ** (-over * (1 - 1 / ratio) / 20)


def deess(x, most_db):
    """Holds the hiss of an S at `most_db` against the loudness of the words: a short "sür" is mostly S and would cut the ear."""
    words = filt(x, 250, 4500)
    low = filt(x, 0, 5200)
    hiss = x - low
    told = envelope(words, 0.01, 0.05)
    limit = np.sqrt(np.mean(words[told > 0.1 * told.max()] ** 2)) * 10 ** (most_db / 20)
    return low + hiss * np.minimum(1, limit / (envelope(hiss, 0.002, 0.03) + 1e-9))


def level(x):
    """Loudness (dB) of the parts that speak, in the band that carries the words."""
    x = filt(x, 250, 4500)
    e = envelope(x, 0.01, 0.05)
    return 20 * np.log10(np.sqrt(np.mean(x[e > 0.1 * e.max()] ** 2)) + 1e-9)


def room(seconds, seed):
    """Left and right answer of a dark hall: noise that dies away, without the lows that would make it boom."""
    rng = np.random.default_rng(seed)
    t = np.arange(int(seconds * 1.4 * SR)) / SR
    tail = rng.standard_normal((len(t), 2)) * np.exp(-6.9 * t / seconds)[:, None] * np.minimum(1, t / 0.012)[:, None]
    tail = filt(tail, 280, 5200)
    return tail / np.sqrt((tail ** 2).sum(0))


def reverb(x, seconds, wet_db, ahead=0.028):
    hall = room(seconds, 5)
    n = len(x) + len(hall) + int(ahead * SR)
    size = 1 << int(np.ceil(np.log2(n)))
    wet = np.fft.irfft(np.fft.rfft(x, size)[:, None] * np.fft.rfft(hall, size, axis=0), size, axis=0)[:n]
    out = np.zeros((n, 2))
    out[:len(x)] = x[:, None]
    s = int(ahead * SR)
    out[s:] += wet[:n - s] * 10 ** (wet_db / 20)
    return out


def film_voice(x, db=0.0, hall=(0.9, -17), hiss=-11):
    """Mono take -> stereo line, its words at -20 dB (+ db), its S at most at `hiss` dB against them, with its room."""
    x = tone(filt(x, 70), [(130, 2.0, 0.6), (380, -2.0, 0.6), (3300, 3.0, 0.8), (7200, -1.5, 0.35), (11000, 1.5, 0.5)])
    x = squeeze(x * 10 ** ((-20 - level(x)) / 20))
    return reverb(deess(x, hiss) * 10 ** ((-20 + db - level(x)) / 20), *hall)
