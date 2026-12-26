"""Turns a piece of a recording into an endless loop: follows the pitch of the engine, irons it flat and finds an invisible seam."""
import numpy as np
from scipy.ndimage import gaussian_filter1d, median_filter
from scipy.signal import butter, resample_poly, sosfiltfilt, stft


def ridge(x: np.ndarray, rate: int, hint: float, agile: float = 0.02) -> tuple[np.ndarray, float, float]:
    """Phase (in periods, per sample) of the spectral line that starts near `hint` Hz; also its lowest and highest frequency."""
    down = max(1, rate // 2000)
    y, r = resample_poly(x, 1, down), rate / down
    size, hop = int(r * 0.28), int(r * 0.01)
    f, t, z = stft(y, r, nperseg=size, noverlap=size - hop, nfft=8192)
    s = np.abs(z)
    double = np.stack([np.interp(2 * f, f, s[:, j]) for j in range(s.shape[1])], axis=1)
    s = s + 0.5 * double
    line, at = np.zeros(s.shape[1]), hint
    # The first look may be wrong by a tenth, later steps move slowly.
    for j in range(s.shape[1]):
        width = 0.1 if j == 0 else agile
        i0, i1 = np.searchsorted(f, [at * (1 - width), at * (1 + width)])
        line[j] = at = f[i0 + int(np.argmax(s[i0:i1 + 1, j]))]
    line = gaussian_filter1d(median_filter(line, 7, mode="nearest"), 4, mode="nearest")
    n = np.arange(len(x)) / rate
    phase = np.cumsum(np.interp(n, t, line)) / rate
    # Second pass: the phase that is left after taking the rough one away.
    rest = x * np.exp(-2j * np.pi * phase)
    low = butter(2, min(6, hint * 0.12), fs=rate, output="sos")
    rest = sosfiltfilt(low, rest.real) + 1j * sosfiltfilt(low, rest.imag)
    phase = phase + np.unwrap(np.angle(rest)) / (2 * np.pi)
    return phase, float(line.min()), float(line.max())


def straighten(x: np.ndarray, rate: int, hint: float) -> tuple[np.ndarray, float, float, float]:
    """The same sound at one constant pitch: samples, frequency of the line, lowest and highest frequency before."""
    phase, lo, hi = ridge(x, rate, hint)
    phase = np.maximum.accumulate(phase + np.arange(len(phase)) * 1e-9)
    hz = (phase[-1] - phase[0]) / (len(x) / rate)
    even = np.arange(phase[0], phase[-1], hz / rate)
    return np.interp(np.interp(even, phase, np.arange(len(x))), np.arange(len(x)), x), hz, lo, hi


def level_out(x: np.ndarray, rate: int, seconds: float = 0.18) -> np.ndarray:
    """Takes slow changes of the volume away, so that a loop does not pump."""
    env = np.sqrt(gaussian_filter1d(x * x, seconds * rate, mode="nearest") + 1e-12)
    return x * (np.sqrt(np.mean(x * x)) / env)


def loop(x: np.ndarray, rate: int, seconds: float, hz: float = 0, fade: float = 0.09) -> tuple[np.ndarray, float]:
    """Best loop of about `seconds`: tries starts and lengths (whole periods of `hz`), keeps the pair whose ends look most alike."""
    n = int(fade * rate)
    low = sosfiltfilt(butter(2, min(900, rate * 0.4), fs=rate, output="sos"), x)
    want = min(seconds, len(x) / rate - fade - 0.05)
    period = rate / hz if hz else rate * 0.0021
    lengths = np.unique(np.round(np.arange(np.ceil(0.72 * want * rate / period), np.floor(want * rate / period) + 1) * period).astype(int))
    best = (-2.0, 0, int(want * rate))
    for start in np.linspace(0, max(1, len(x) - want * rate - n - 2), 14).astype(int):
        head = low[start:start + n]
        for length in lengths:
            tail = low[start + length:start + length + n]
            if len(tail) < n:
                break
            r = float(head @ tail / (np.linalg.norm(head) * np.linalg.norm(tail) + 1e-12))
            if r > best[0]:
                best = (r, start, int(length))
    r, start, length = best
    y = x[start:start + length].copy()
    up = 0.5 - 0.5 * np.cos(np.pi * (np.arange(n) + 0.5) / n)
    # The two ends are alike by `r`: this keeps the power constant for any likeness.
    y[:n] = (up * y[:n] + (1 - up) * x[start + length:start + length + n]) / np.sqrt(up**2 + (1 - up) ** 2 + 2 * up * (1 - up) * max(0.0, r))
    # Start at a rising zero crossing.
    cross = np.flatnonzero((y[:-1] <= 0) & (y[1:] > 0))
    return np.roll(y, -int(cross[0]) - 1) if len(cross) else y, r
