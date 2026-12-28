"""What `stand.mjs` recorded, in numbers and pictures: python tools/sounds/stand.py <folder> <name> [<name> ...] [--picture out.png]

Gaps are 2 ms or more of digital silence between two loud moments, jumps are single steps of the wave far above its surroundings.
Speaking at once = sources; loudness steps = 100 ms windows that are 10 dB off the one before.
"""
import json
import sys
from collections import Counter, defaultdict

import numpy as np
from scipy.io import wavfile
from scipy.signal import spectrogram


def load(folder, name):
    rate, x = wavfile.read(f'{folder}/{name}.wav')
    return rate, x.astype(np.float32) / 32768, json.load(open(f'{folder}/{name}.json'))


def windows(x, rate, seconds=0.1):
    n = int(rate * seconds)
    m = x[: len(x) // n * n].reshape(-1, n, x.shape[1])
    return 10 * np.log10((m ** 2).mean(axis=(1, 2)) + 1e-10)


def measure(rate, x, r):
    mono = x.mean(axis=1)
    order = sorted(r['starts'].items(), key=lambda kv: kv[1])
    first = order[0][1]
    # The recorder starts a moment after the context; the clock of the context started with it.
    out = {}
    for i, (name, at) in enumerate(order):
        a, b = int(at * rate), int(order[i + 1][1] * rate) if i + 1 < len(order) else len(mono)
        part, both = mono[a:b], x[a:b]
        if len(part) < rate:
            continue
        silent = np.abs(both).max(axis=1) < 1.5 / 32768
        edges = np.flatnonzero(np.diff(np.r_[0, silent.astype(np.int8), 0]))
        runs = [(s, e) for s, e in zip(edges[::2], edges[1::2]) if e - s > rate * 0.002]
        gaps = 0
        for s, e in runs:
            before = part[max(0, s - 240):s]
            after = part[e:e + 240]
            if len(before) and len(after) and np.abs(before).max() > 0.002 and np.abs(after).max() > 0.002:
                gaps += 1
        d2 = np.abs(np.diff(part, 2))
        block = 480
        m = d2[: len(d2) // block * block].reshape(-1, block)
        # A click is one sample far above everything around it, not the crack of a shot.
        typical = np.percentile(m, 90, axis=1) + 2e-4
        clicks = int(((m.max(axis=1) > 14 * typical) & (m.max(axis=1) > 0.02)).sum())
        level = windows(both, rate)
        seen = [s for s in r['seconds'] if s['scene'] == name]
        asked = [q for q in r['requests'] if q['t'] >= (seen[0]['t'] - 1 if seen else 0) and q['t'] < (seen[-1]['t'] if seen else 0)]
        shots = [q for q in asked if not q['loop']]
        heard = [q for q in shots if q['late'] is not None]
        late = sorted(q['late'] * 1000 for q in heard)
        out[name] = dict(
            seconds=round(len(part) / rate, 1), gaps=gaps, clicks=clicks, clipped=int((np.abs(both) > 0.985).sum()), peak=round(float(np.abs(both).max()), 2),
            rms=round(float(10 * np.log10((both ** 2).mean() + 1e-10)), 1), steps=int((np.abs(np.diff(level)) > 10).sum()),
            sources=max((s['sources'] for s in seen), default=0), voices=max((s['voices'] for s in seen), default=0),
            nodes=max((sum(s['nodes'].values()) for s in seen), default=0), panners=max((s['nodes'].get('StereoPanner', 0) for s in seen), default=0),
            biquads=max((s['nodes'].get('BiquadFilter', 0) for s in seen), default=0), autom=round(np.mean([s['automations'] for s in seen])) if seen else 0,
            cpu=round(float(np.mean([sum(r['usage'][k].values()) for k, s in enumerate(r['seconds']) if s['scene'] == name and 1 < k < len(r['usage'])] or [0])), 2),
            wait=max((s.get('wait', 0) for s in seen), default=0),
            lag=max((s['lag'] for s in seen), default=0), asked=len(shots), dropped=len(shots) - len(heard), late50=sum(v > 50 for v in late), worst=round(late[-1]) if late else 0,
        )
    return out


def table(name, r, m):
    print(f'== {name}: errors {len(r["errors"])}, main thread {r["cost"]:.2f} ms per frame')
    keys = list(next(iter(m.values())))
    print('scene     ' + ' '.join(f'{k:>8}' for k in keys))
    for scene, row in m.items():
        print(f'{scene:10}' + ' '.join(f'{str(row[k]):>8}' for k in keys))
    busy = defaultdict(list)
    for u in r['usage'][2:-1]:
        busy['all'].append(sum(u.values()))
        for k, v in u.items():
            busy[k].append(v)
    print('audio threads, share of a core: ' + ', '.join(f'{k} mean {np.mean(v):.2f} max {np.max(v):.2f}' for k, v in busy.items()))
    lost = Counter(q['id'] for q in r['requests'] if not q['loop'] and q['late'] is None)
    slow = Counter(q['id'] for q in r['requests'] if q['late'] is not None and q['late'] > 0.05)
    never = Counter(q['id'] for q in r['requests'] if q['loop'] and q['late'] is None and not q['refused'])
    print('asked, never heard:', dict(lost.most_common(14)))
    print('later than 50 ms  :', {k: [n, round(max(q['late'] for q in r['requests'] if q['id'] == k and q['late'] is not None), 1)] for k, n in slow.most_common(16)})
    print('loops never heard :', dict(never.most_common(10)))


def picture(path, items):
    from PIL import Image, ImageDraw
    rows = []
    for name, rate, x, r in items:
        mono = x.mean(axis=1)
        f, _, s = spectrogram(mono, rate, nperseg=2048, noverlap=0, scaling='spectrum')
        db = 10 * np.log10(s + 1e-12)
        w = 1800
        cols = np.array_split(np.arange(db.shape[1]), w)
        small = np.stack([db[:, c].max(axis=1) if len(c) else db[:, 0] for c in cols], axis=1)
        ys = np.geomspace(40, 16000, 230)
        img = small[[int(np.argmin(np.abs(f - y))) for y in ys[::-1]]]
        v = np.clip((img + 95) / 65, 0, 1)
        rgb = np.stack([v ** 0.8, v ** 1.6, np.clip(np.sin(v * 3.1), 0, 1) * 0.6], axis=-1)
        im = Image.new('RGB', (w, 330), (16, 18, 22))
        im.paste(Image.fromarray((rgb * 255).astype(np.uint8)), (0, 0))
        d = ImageDraw.Draw(im)
        level = windows(x, rate)
        px = [(i / len(level) * w, 325 - np.clip((v + 70) / 60, 0, 1) * 90) for i, v in enumerate(level)]
        d.line(px, fill=(242, 181, 68))
        for scene, at in r['starts'].items():
            d.line([(at / (len(mono) / rate) * w, 0), (at / (len(mono) / rate) * w, 330)], fill=(120, 200, 255))
            d.text((at / (len(mono) / rate) * w + 3, 3), f'{name}: {scene}', fill=(255, 255, 255))
        rows.append(im)
    out = Image.new('RGB', (1800, 334 * len(rows)))
    for i, im in enumerate(rows):
        out.paste(im, (0, i * 334))
    out.save(path)


if __name__ == '__main__':
    args = sys.argv[1:]
    out = args.pop(args.index('--picture') + 1) if '--picture' in args else None
    args = [a for a in args if a != '--picture']
    items = []
    for name in args[1:]:
        rate, x, r = load(args[0], name)
        table(name, r, measure(rate, x, r))
        items.append((name, rate, x, r))
    if out:
        picture(out, items)
