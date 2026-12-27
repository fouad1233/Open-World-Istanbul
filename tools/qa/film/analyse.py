#!/usr/bin/env python3
"""Turns a folder of `Session.film` into something one can judge: film.mp4, sheet.jpg (24 pictures), pops.jpg (the places that changed most from
one picture to the next although the camera hardly moved: before, change, after), blink.jpg (what goes on and off), and a summary of log.json.
Needs numpy, pillow and ffmpeg."""
import json, subprocess, sys
from collections import Counter, defaultdict
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

W, REACH, BLOCK = 480, 10, 16

def grey(p):
    i = Image.open(p).convert('L'); return np.asarray(i.resize((W, i.height * W // i.width), Image.BILINEAR), np.float32)

def rest(a, b):
    """What stays of b when every block may come from a slightly shifted place in a: motion disappears, things that pop up stay."""
    h, w = a.shape; best = np.full((h // BLOCK, w // BLOCK), 1e9, np.float32)
    for dy in range(-REACH // 2, REACH // 2 + 1, 1):
        for dx in range(-REACH, REACH + 1, 1):
            d = np.abs(np.roll(a, (dy, dx), (0, 1)) - b)[: h // BLOCK * BLOCK, : w // BLOCK * BLOCK]
            best = np.minimum(best, d.reshape(h // BLOCK, BLOCK, w // BLOCK, BLOCK).mean((1, 3)))
    return best

def main(folder):
    f = Path(folder); data = json.loads((f / 'log.json').read_text()); log, fps = data['log'], data['fps']; files = sorted(f.glob('[0-9]*.jpg'))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(fps), '-i', str(f / '%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-crf', '23', str(f / 'film.mp4')], check=True)
    pick = [files[int(k)] for k in np.linspace(0, len(files) - 1, min(24, len(files)))]; first = Image.open(files[0]); tw = 480; th = first.height * tw // first.width
    sheet = Image.new('RGB', (tw * 4, th * ((len(pick) + 3) // 4)))
    for k, p in enumerate(pick):
        i = Image.open(p).convert('RGB').resize((tw, th)); ImageDraw.Draw(i).text((4, 2), f'{int(p.stem) / fps:.1f} s', fill=(255, 255, 0)); sheet.paste(i, (k % 4 * tw, k // 4 * th))
    sheet.save(f / 'sheet.jpg', quality=85)
    g = [grey(p) for p in files]; events = []; blink = np.zeros_like(g[0]); share = []
    for t in range(1, len(g)):
        r = rest(g[t - 1], g[t]); typical = np.median(r)
        for y, x in zip(*np.where(r > max(14, typical * 3 + 8))): events.append((float(r[y, x]), t, int(y), int(x)))
        if t > 1:
            on = (np.abs(g[t] - g[t - 2]) < 9) & (np.abs(g[t] - g[t - 1]) > 26); blink += on; share.append(float(on.mean() * 100))
    by = Counter(t for _, t, _, _ in events); events.sort(reverse=True); shown, used = [], []
    for e in events:
        if all(abs(e[1] - u[1]) > 1 or abs(e[2] - u[2]) + abs(e[3] - u[3]) > 6 for u in used): used.append(e)
        if len(used) == 12: break
    k = first.width / W; crop = int(110 * k)
    if used:
        s = Image.new('RGB', (3 * 330 + 10, len(used) * 340))
        for n, (v, t, y, x) in enumerate(used):
            cx, cy = (x + .5) * BLOCK * k, (y + .5) * BLOCK * k; box = (int(cx - crop / 2), int(cy - crop / 2), int(cx + crop / 2), int(cy + crop / 2))
            for m, q in enumerate((t - 1, t, min(t + 1, len(files) - 1))): s.paste(Image.open(files[q]).convert('RGB').crop(box).resize((328, 328)), (m * 332, n * 340))
            ImageDraw.Draw(s).text((4, n * 340 + 2), f'{t / fps:.1f} s at {int(cx)},{int(cy)} strength {v:.0f}', fill=(255, 255, 0))
        s.save(f / 'pops.jpg', quality=85)
    b = np.clip(blink / max(1, len(g)) * 900, 0, 255).astype(np.uint8); back = np.asarray(Image.open(files[len(files) // 2]).convert('RGB').resize((b.shape[1], b.shape[0]))) // 2; heat = back.copy(); heat[..., 0] = np.maximum(heat[..., 0], b)
    Image.fromarray(heat).resize((W * 2, b.shape[0] * 2)).save(f / 'blink.jpg', quality=85)
    change = defaultdict(lambda: [0, 0]); last = {}
    for e in log:
        for key, was, now in e['changed']:
            change[key][0] += 1
            if last.get(key) and (now - was) * last[key] < 0: change[key][1] += 1
            last[key] = now - was
    print(f'{data["name"]}: {len(files)} pictures, {len(files) / fps:.0f} s; levels {sorted({e["level"] for e in log})}, scene sizes {sorted({tuple(e["scene"] or ()) for e in log})}, exposure {min(e["exposure"] for e in log)}..{max(e["exposure"] for e in log)}')
    print(f'blinking pixels: mean {np.mean(share or [0]):.2f} %, worst {max(share or [0]):.2f} % at {(int(np.argmax(share)) + 2) / fps if share else 0:.1f} s')
    print('popping blocks per picture, worst:', ', '.join(f'{t / fps:.1f} s: {n}' for t, n in by.most_common(8)))
    print('things that come and go most (changes, of them back again):'); [print(f'   {a:4} {c:4}  {key}') for key, (a, c) in sorted(change.items(), key=lambda x: -x[1][1] * 3 - x[1][0])[:14]]
    cars = defaultdict(list)
    for e in log:
        for v in e['floating']: cars[f'{v[0]}#{v[1]} {v[2]}'].append((e['t'], v[3], v[4], v[5]))
    print(f'vehicles not on the ground: {len(cars)}'); [print(f'   {k}: {len(v)} pictures, first at {v[0][0]} s, {v[0][1]} m away, gap {v[0][2]} m (worst {max(v, key=lambda q: abs(q[2]))[2]}), ground ready {v[0][3]}') for k, v in sorted(cars.items(), key=lambda x: -max(abs(q[2]) for q in x[1]))[:12]]
    print('pictures:', ', '.join(str(f / n) for n in ('film.mp4', 'sheet.jpg', 'pops.jpg', 'blink.jpg')))

for folder in sys.argv[1:]: main(folder)
