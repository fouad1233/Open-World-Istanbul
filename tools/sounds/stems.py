"""Measures what `stems.mjs` took apart: python tools/sounds/stems.py <folder> <name> [<name> ...] [--from s] [--to s] [--mp3 <folder> <first words>] [--gear]

Loudness of every stem (BS.1770, as ebur128), its level per octave, and how much of the music is covered: the share of time in which the rest
is less than 6 dB below the music in a third of an octave. `--mp3` writes the mix and the stems as MP3.
"""
import subprocess
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import lfilter, stft

NAMES = ['music', 'motor', 'road', 'outside']


def k_weighted(x, rate):
    k = np.tan(np.pi * 1681.974450955533 / rate); q = 0.7071752369554196; h = 10 ** (3.999843853973347 / 20); b = h ** 0.4996667741545416; a = 1 + k / q + k * k
    x = lfilter([(h + b * k / q + k * k) / a, 2 * (k * k - h) / a, (h - b * k / q + k * k) / a], [1, 2 * (k * k - 1) / a, (1 - k / q + k * k) / a], x, axis=0)
    k = np.tan(np.pi * 38.13547087602444 / rate); q = 0.5003270373238773; a = 1 + k / q + k * k
    return lfilter([1, -2, 1], [1, 2 * (k * k - 1) / a, (1 - k / q + k * k) / a], x, axis=0)


def lufs(x, rate):
    p = (k_weighted(x, rate) ** 2).sum(axis=1)
    n, hop = int(rate * 0.4), int(rate * 0.1)
    c = np.r_[0, np.cumsum(p)]
    block = np.array([(c[i + n] - c[i]) / n for i in range(0, len(p) - n, hop)])
    loud = block[block > 1.2e-7]
    if not len(loud):
        return -99.0
    loud = loud[loud > loud.mean() / 10]
    return -0.691 + 10 * np.log10(loud.mean())


def bands(x, rate, edges):
    f, _, s = stft(x.mean(axis=1), rate, nperseg=4096, noverlap=2048)
    p = np.abs(s) ** 2
    return np.array([p[(f >= a) & (f < b)].sum(axis=0) + 1e-14 for a, b in zip(edges[:-1], edges[1:])])


def main():
    args = sys.argv[1:]
    take = lambda key, n=1: (lambda i: [args.pop(i) for _ in range(n + 1)][1:])(args.index(key)) if key in args else None
    mp3, start, end = take('--mp3', 2), take('--from'), take('--to')
    take_gear = '--gear' in args and not args.remove('--gear')
    start, end = float(start[0]) if start else 0, float(end[0]) if end else None
    folder, names = args[0], args[1:]
    octaves = [45, 90, 180, 355, 710, 1400, 2800, 5600, 11200]
    thirds = 10 ** (np.arange(16.5, 40.6) / 10)
    for name in names:
        rate, x = wavfile.read(f'{folder}/{name}.stems.wav')
        x = x[int(start * rate):int(end * rate) if end else None].astype(np.float64) / 32768
        parts = {n: x[:, 2 * i:2 * i + 2] for i, n in enumerate(NAMES)}
        rest = parts['motor'] + parts['road'] + parts['outside']
        parts |= {'own car': parts['motor'] + parts['road'], 'all but music': rest, 'mix': rest + parts['music']}
        music = lufs(parts['music'], rate)
        print(f'== {name}: {len(x) / rate:.0f} s' + ' ' * 6 + 'LUFS  below music   level per octave in dB: ' + ' '.join(f'{c:>6}' for c in ('63', '125', '250', '500', '1k', '2k', '4k', '8k')))
        for n, p in parts.items():
            level = lufs(p, rate)
            print(f'{n:14}{level:12.1f}{(music - level if n not in ("music", "mix") else 0):13.1f}' + ' ' * 27 + ' '.join(f'{v:6.1f}' for v in 10 * np.log10(bands(p, rate, octaves).mean(axis=1))))
        if music > -80:
            m, r = bands(parts['music'], rate, thirds), bands(rest, rate, thirds)
            there = m > m.max(axis=1, keepdims=True) / 1e4
            covered = (r > m / 4) & there
            low, mid, high = [(thirds[:-1] >= a) & (thirds[:-1] < b) for a, b in ((45, 300), (300, 3000), (3000, 11000))]
            print('music covered: ' + ', '.join(f'{100 * covered[w].sum() / there[w].sum():.0f} % {n}' for w, n in ((low, 'below 300 Hz'), (mid, '300-3000 Hz'), (high, 'above 3 kHz'))))
        # The gear lever: the loudest 30 ms of the own engine between 300 and 1500 Hz against the music there at the same moment.
        if take_gear:
            g, m = bands(parts['motor'], rate, [300, 1500])[0], bands(parts['music'], rate, [300, 1500])[0]
            i = int(np.argmax(g))
            print(f'loudest click of the lever at {start + i * 2048 / rate:.1f} s: {10 * np.log10(g[i] / m[max(0, i - 6):i + 7].mean()):.0f} dB against the music between 300 and 1500 Hz')
        if mp3:
            for n, file in (('mix', '-hepsi'), ('music', 'a-muzik'), ('motor', 'b-motor'), ('road', 'c-yol-ruzgar'), ('outside', 'd-disarisi')):
                pcm = (np.clip(parts[n], -1, 1) * 32767).astype('<i2').tobytes()
                subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 's16le', '-ar', str(rate), '-ac', '2', '-i', '-', '-b:a', '160k', f'{mp3[0]}/{mp3[1]}{file}.mp3'], input=pcm, check=True)


if __name__ == '__main__':
    main()
