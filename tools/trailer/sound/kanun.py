"""Changes of scene are played, not hissed: glides over a real kanun, in the key of the music and as loud as what is around them.

`kanun.mp3`: 17 single notes, every second half tone from 56 to 88 (MIDI), 1.4 s each.
"""
from pathlib import Path

import numpy as np

from audio import SR, fade, filt, load, place
from speech import reverb

SIZE, LOW, COUNT = 1.4, 56, 17
# what the seventeen takes really sound like; the orchestra stands 0.03 above A = 440 Hz
PITCH = (55.94, 58.14, 59.82, 61.95, 64.07, 66.02, 67.87, 70.05, 71.91, 73.95, 76.0, 78.21, 80.18, 81.92, 83.97, 85.97, 88.12)
TUNE = 0.03
# B minor with A sharp: the music, and hicaz on F sharp to a Turkish ear
SCALE = (11, 1, 2, 4, 6, 7, 10)
LADDER = [k for k in range(54, 89) if k % 12 in SCALE]


class Kanun:
    def __init__(self):
        self.tape = load(Path(__file__).with_name('kanun.mp3'), channels=1)[:, 0]

    def note(self, key, seconds):
        """The nearest take, turned to the pitch wanted; peak 1, the tail let go softly."""
        i = min(range(COUNT), key=lambda i: abs(PITCH[i] - key))
        size = min(seconds, SIZE * 0.92)
        at = (i * SIZE + np.arange(int(size * SR)) / SR * 2 ** ((key + TUNE - PITCH[i]) / 12)) * SR
        x = filt(np.interp(at, np.arange(len(self.tape)), self.tape), 90, 8500)
        return fade(x / (np.abs(x).max() + 1e-9), 0.002, min(0.6, size / 2))

    def glide(self, to, notes, seconds, down=False):
        """Over `notes` strings in `seconds`, louder and louder, to the one that rings; with its hall."""
        i = LADDER.index(to)
        way = LADDER[i:i + notes][::-1] if down else LADDER[max(0, i - notes + 1):i + 1]
        last = len(way) - 1
        bus = np.zeros((int((seconds + SIZE) * SR), 2))
        for j, key in enumerate(way):
            k = j / last
            place(bus, self.note(key, SIZE if j == last else 0.75), seconds * k ** 0.85,
                  1 if j == last else 0.62 * (0.35 + 0.65 * k ** 1.5), 0.35 * (2 * k - 1))
        out = reverb(bus.mean(1), 1.7, -8)
        out[:len(bus)] += bus - bus.mean(1)[:, None]
        return fade(out, 0.002, 0.4)


def _landing(music, t, around):
    """The string of the scale that agrees best with the chord sounding at t."""
    y = music[int(t * SR):int((t + 0.55) * SR)].mean(1)
    size = 2 ** 17
    f = np.abs(np.fft.rfft(y * np.hanning(len(y)), size))
    hz = np.maximum(np.fft.rfftfreq(size, 1 / SR), 1)
    heard, keys = (hz > 180) & (hz < 1500), 69 + 12 * np.log2(hz / 440)
    chord = np.array([(f[heard & (np.abs((keys - p + 6) % 12 - 6) < 0.3)] ** 2).sum() for p in range(12)])
    chord /= chord.max() + 1e-9
    near = [k for k in LADDER if abs(k - around) <= 5]
    return max(near, key=lambda k: chord[k % 12] - 0.03 * abs(k - around))


def _loud(x):
    return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-7)


def play(cues, music, bed):
    """Every cue `glide` { t, notes, seconds, down } lands at t. Few notes stay below the bed, many stand a little above it."""
    kanun, bus = Kanun(), np.zeros_like(bed)
    words = filt(bed, 600, 5000)
    for n, c in enumerate(cues):
        t, notes, seconds = c['t'], c.get('notes', 4), c.get('seconds', 0.15)
        x = kanun.glide(_landing(music, t, min(83, 75 + notes)), notes, seconds, c.get('down', False))
        around = _loud(words[max(0, int((t - 0.6) * SR)):int((t + 1.2) * SR)])
        want = np.clip(around + np.interp(notes, (4, 8, 15), (-3, 0, 2)), -36, -24) + 20 * np.log10(c.get('gain', 1))
        a = int(max(0, seconds - 0.5) * SR)
        place(bus, x * 10 ** ((want - _loud(filt(x, 600, 5000)[a:a + int(1.1 * SR)])) / 20), t - seconds)
    return bus
