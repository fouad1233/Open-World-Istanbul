"""Proof for ears that are not there: loudness per section, accents on onsets, a picture of the mix.

    python3 tools/trailer/sound/check.py [--out folder]     (after mix.py)
"""
import argparse
import json
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from analyse import FPS, RATE, onsets
from audio import load

W, WAVE, SPEC = 1400, 180, 260


def picture(mix, beats, path):
    length = beats['length']
    im = Image.new('RGB', (W, WAVE + SPEC + 20), (11, 22, 32))
    d = ImageDraw.Draw(im)
    mono = mix.mean(1)
    for i, col in enumerate(np.array_split(mono, W)):
        a = np.abs(col).max() * WAVE / 2
        d.line([(i, WAVE / 2 - a), (i, WAVE / 2 + a)], fill=(246, 239, 224))
    rows = np.geomspace(30, 20000, SPEC)
    spec = np.zeros((SPEC, W))
    for i in range(W):
        a = int(i * len(mono) / W)
        s = mono[a:a + 4096]
        m = np.abs(np.fft.rfft(s * np.hanning(len(s)), 4096))
        spec[:, i] = np.interp(rows, np.fft.rfftfreq(4096, 1 / 48000), m)
    db = np.clip((20 * np.log10(spec + 1e-6) + 40) / 80, 0, 1)[::-1]
    colour = np.stack([db * 255, db ** 2 * 190, np.sqrt(db) * 90], 2).astype(np.uint8)
    im.paste(Image.fromarray(colour), (0, WAVE + 20))
    for s in beats['sections']:
        x = s['start'] / length * W
        d.line([(x, 0), (x, WAVE + SPEC + 20)], fill=(239, 106, 168))
        d.text((x + 3, WAVE + 4), f"{s['name']} {s['start']:.1f}", fill=(239, 106, 168))
    for a in beats['accents']:
        if a['strength'] >= 0.85:
            x = a['t'] / length * W
            d.polygon([(x - 4, 0), (x + 4, 0), (x, 9)], fill=(217, 138, 91))
    im.save(path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=str(Path(tempfile.gettempdir()) / 'trailer-sound'))
    out = Path(ap.parse_args().out)
    beats = json.loads((out / 'beats.json').read_text())
    mix, music = load(out / 'mix.wav'), load(out / 'music.wav')
    print(f'mix.wav {len(mix) / 48000:.3f} s')
    for s in beats['sections']:
        a, z = int(s['start'] * 48000), int(s['end'] * 48000)
        rms = lambda x: 20 * np.log10(np.sqrt(np.mean(x[a:z] ** 2)) + 1e-9)
        print(f"  {s['name']:7} mix {rms(mix):6.1f} dB   music {rms(music):6.1f} dB")

    flux = onsets(load(out / 'mix.wav', RATE, 1)[:, 0])

    def nearest(t, reach=0.09):
        a, z = int((t - reach) * FPS), int((t + reach) * FPS)
        k = a + int(np.argmax(flux[a:z]))
        return k / FPS - t, flux[k]

    print('accents of strength 0.7 and more: offset of the strongest onset within 90 ms (its size in sigma)')
    for a in beats['accents']:
        if a['strength'] >= 0.7:
            off, size = nearest(a['t'])
            print(f"  {a['t']:6.2f} {off * 1000:+4.0f} ms ({size:4.1f})  {a['what']}")
    plain = onsets(load(out / 'music.wav', RATE, 1)[:, 0])
    flux = plain
    got = [nearest(b['t']) for b in beats['beats'] if b['t'] < beats['length'] - 2]
    off = np.array([o for o, s in got if s > 1.5]) * 1000
    print(f'music: {len(off)} of {len(got)} beats carry a clear onset; median offset {np.median(off):+.0f} ms, '
          f'90 % within {np.percentile(np.abs(off - np.median(off)), 90):.0f} ms of it')
    print('joins of the recording (largest sample step around them, against the 99.9th percentile of the piece)')
    step = np.abs(np.diff(music.mean(1)))
    for p, q in zip(beats['edit'], beats['edit'][1:]):
        t = q['at']
        if abs(p['at'] + p['to'] - p['from'] - t) < 0.002:
            a = int((t - 0.08) * 48000)
            print(f"  {t:6.2f}  {p['to']:.2f} -> {q['from']:.2f}: {step[a:a + 4800].max():.4f} / {np.percentile(step, 99.9):.4f}")
    picture(mix, beats, out / 'mix.png')
    print('picture', out / 'mix.png')


if __name__ == '__main__':
    main()
