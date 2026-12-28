"""How calm a place sounds: python tools/sounds/city.py <folder> <name> [<name> ...] [--from s] [--to s]     what `stems.mjs` made with foot=1
                          (one name and --mix <file.mp3>: also writes what one hears)
                          python tools/sounds/city.py --clips <file.mp3> ...                             finished clips
                          python tools/sounds/city.py --files <folder of recordings> [--worst n]         every recording by itself

floor     level between 2 and 12 kHz in the quietest tenth of the time: what hisses while nothing happens
rumble    level below 80 Hz
2-5 kHz   middle and loudest twentieth: what is sharp
bright    level from 2 to 8 kHz against 300 Hz to 2 kHz, the part a small loudspeaker plays: far below the old value = dull there
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import stft

from stems import k_weighted, lufs

NAMES = ['bed', 'single', 'vehicles', 'player']
dB = lambda p: 10 * np.log10(np.maximum(p, 1e-14))


def power(x, rate, low, high):
    """Mean square in a band for every 21 ms."""
    n = int(rate / 1000 * 43)
    f, _, s = stft(x, rate, nperseg=n, noverlap=n // 2, axis=0)
    p = (np.abs(s) ** 2).mean(axis=1) if x.ndim > 1 else np.abs(s) ** 2
    return 2 * p[(f >= low) & (f < high)].sum(axis=0)


def calm(x, rate):
    hiss, sharp = power(x, rate, 2000, 12000), power(x, rate, 2000, 5000)
    return dict(floor=dB(np.percentile(hiss, 10)), rumble=dB(power(x, rate, 10, 80).mean()), sharp=dB(np.median(sharp)), sharpest=dB(np.percentile(sharp, 95)), bright=dB(power(x, rate, 2000, 8000).mean()) - dB(power(x, rate, 300, 2000).mean()))


def decode(path, rate=48000):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '2', '-ar', str(rate), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float), rate


def row(name, x, rate):
    c = calm(x, rate)
    print(f'{name:22}{lufs(x, rate):8.1f}{c["floor"]:9.1f}{c["rumble"]:9.1f}{c["sharp"]:9.1f}{c["sharpest"]:9.1f}{c["bright"]:9.1f}')


def main():
    args = sys.argv[1:]
    take = lambda key, usual: (lambda i: [args.pop(i), args.pop(i)][1])(args.index(key)) if key in args else usual
    mix = take('--mix', None)
    worst, start, end = int(take('--worst', 0)), float(take('--from', 0)), float(take('--to', 1e9))
    title = f'{"":22}{"LUFS":>8}{"floor":>9}{"rumble":>9}{"2-5 kHz":>9}{"loudest":>9}{"bright":>9}'
    if args[0] == '--clips':
        print(title)
        for path in args[1:]:
            row(Path(path).stem, *decode(path))
        return
    if args[0] == '--files':
        folder = Path(args[1])
        notes = {n['file']: n for n in json.load(open(folder / 'sources.json' if (folder / 'sources.json').exists() else folder.parent / 'sources.json'))}
        rows = []
        for path in sorted(folder.glob('*.wav')):
            n = notes.get(path.name)
            if not n:
                continue
            x, rate = decode(path)
            m = int(rate * 0.1)
            k = (k_weighted(x, rate) ** 2).sum(axis=1)
            loudest = max(k[i:i + m].mean() for i in range(0, max(1, len(k) - m), m // 4))
            # As loud as it is in the game: its loudest 100 ms at the level of its sheet.
            c = {q: v - dB(loudest) + n['level'] for q, v in calm(x, rate).items()}
            rows.append((c['floor'], path.stem, n, c, c['sharpest'] - c['floor']))
        print(f'{"":24}{"level":>7}{"floor":>8}{"rumble":>8}{"2-5 kHz":>8}{"loudest":>8}{"above floor":>12}')
        loops, shots = [r for r in rows if r[2]['loop']], [r for r in rows if not r[2]['loop']]
        for r in sorted(loops, key=lambda r: -r[0]) + sorted(shots, key=lambda r: -r[0])[:worst or None]:
            print(f'{r[1]:24}{r[2]["level"]:7.1f}{r[0]:8.1f}{r[3]["rumble"]:8.1f}{r[3]["sharp"]:8.1f}{r[3]["sharpest"]:8.1f}{r[4]:12.1f}')
        return
    folder, names = args[0], args[1:]
    for name in names:
        rate, x = wavfile.read(f'{folder}/{name}.stems.wav')
        x = x[int(start * rate):int(min(end * rate, len(x)))].astype(float) / 32768
        parts = {n: x[:, 2 * i:2 * i + 2] for i, n in enumerate(NAMES)}
        print(f'== {name}\n{title}')
        if mix:
            pcm = (np.clip(sum(parts.values()), -1, 1) * 32767).astype('<i2').tobytes()
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 's16le', '-ar', str(rate), '-ac', '2', '-i', '-', '-b:a', '160k', mix], input=pcm, check=True)
        for n, p in [('all', sum(parts.values())), *parts.items()]:
            if np.abs(p).max() > 1e-4:
                row(n, p, rate)
        # The loudest 100 ms of each second against the bed around it.
        step = int(rate * 0.1)
        loud = {n: (k_weighted(p, rate)[:len(p) // step * step] ** 2).sum(axis=1).reshape(-1, step).mean(axis=1) for n, p in parts.items()}
        bed = np.convolve(np.pad(loud['bed'], 15, mode='edge'), np.ones(31) / 31, 'valid')
        for n in ('single', 'vehicles', 'player'):
            over = dB(loud[n]) - dB(bed)
            print(f'  {n:9} loudest {over.max():5.1f} dB above the bed, more than 12 dB above it {100 * (over > 12).mean():.0f} % of the time, above it {100 * (over > 0).mean():.0f} %')
        beds = [b for t, b in json.load(open(f'{folder}/{name}.diary.json')) if start <= t < end]
        print(f'  beds at once: {min(map(len, beds))} to {max(map(len, beds))}; in the middle: {", ".join(beds[len(beds) // 2])}')


if __name__ == '__main__':
    main()
