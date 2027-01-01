"""Finds the beats of the recording. The piece speeds up, so the tracker follows a tempo curve."""
import numpy as np

from audio import ROOT, load

PIECE = ROOT / 'public/music/mountain-king.mp3'
RATE = 22050
HOP = 110
FPS = RATE / HOP
# (second of the recording, beats per minute), read off the autocorrelation of the onsets
TEMPO = [(0, 104), (15, 106), (50, 108), (60, 118), (70, 125), (80, 134), (88, 143), (96, 158),
         (104, 170), (112, 178), (120, 186), (126, 190), (136, 205), (153, 215)]


def onsets(x, n=1024):
    window = np.hanning(n)
    frames = np.lib.stride_tricks.sliding_window_view(np.pad(x, (n // 2, n // 2)), n)[::HOP]
    mag = np.log1p(100 * np.abs(np.fft.rfft(frames * window, axis=1)))
    flux = np.maximum(0, np.diff(mag, axis=0, prepend=mag[:1])).sum(1)
    flux = np.maximum(0, flux - np.convolve(flux, np.ones(80) / 80, 'same'))
    return flux / flux.std()


def beats():
    """Beat times in seconds of the recording; beat 6 + 16 n opens a four-bar phrase."""
    flux = np.convolve(onsets(load(PIECE, RATE, 1)[:, 0]), np.hanning(13) / 6, 'same')
    period = 60 * FPS / np.interp(np.arange(len(flux)) / FPS, *zip(*TEMPO))
    score = flux.copy()
    back = -np.ones(len(flux), int)
    for i, p in enumerate(period):
        j = np.arange(max(0, int(i - 1.35 * p)), int(i - 0.75 * p))
        if len(j) == 0:
            continue
        c = score[j] - 96 * np.log((i - j) / p) ** 2
        k = int(np.argmax(c))
        score[i] += c[k]
        back[i] = j[k]
    i = len(flux) - int(3 * period[-1]) + int(np.argmax(score[-int(3 * period[-1]):]))
    out = []
    while i >= 0:
        out.append(i)
        i = back[i]
    return np.array(out[::-1]) / FPS
