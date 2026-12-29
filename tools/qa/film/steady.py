#!/usr/bin/env python3
"""How calm is a film of `steady.mjs`? Every pixel is followed through three pictures: its depth and the cameras say where the same spot of the world
was one picture earlier and where it will be one later. What the pixel shows beyond the middle of these two is flicker, in steps of 255.

  python3 tools/qa/film/steady.py before-stand after-stand [--crop x,y,w,h] [--at 20]     one row per film; flicker.jpg in every folder, side by side with --crop

mean = average over all pixels of the region, worst = the strongest twentieth, sparks = share of the pixels off by more than 12 steps,
change = plain difference from picture to picture along the same way (sway of leaves counts here), sharp = mean step between neighbouring pixels,
peak = mean of the worst single picture and its number: far above the mean, something jumps on the whole screen. Look at that picture and the ones beside it.
Needs numpy and pillow."""
import argparse, json, zlib
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

REGIONS = ('crowns', 'edges', 'walls', 'road', 'far', 'sky', 'own car', 'movers')
STEP = 2  # every second pixel of the canvas along both sides is judged

def picture(folder, i):
    return np.asarray(Image.open(folder / f'{i:04d}.png').convert('RGB'), np.float32)

def grey(rgb):
    return rgb @ np.array([.3, .59, .11], np.float32)

def calm(a):
    """Half a pixel of blur, the same for every film: reading between pixels would otherwise count as flicker."""
    a = (np.roll(a, 1, 0) + 2 * a + np.roll(a, -1, 0)) / 4
    return (np.roll(a, 1, 1) + 2 * a + np.roll(a, -1, 1)) / 4

def metres(folder, i, size):
    w, h = size
    return np.exp2(np.frombuffer(zlib.decompress((folder / f'{i:04d}.depth').read_bytes()), np.uint16).reshape(h, w).astype(np.float32) / 2048 - 4)

def cubic(img, x, y):
    """Catmull-Rom at places in pixels, 0 = middle of the first one."""
    h, w = img.shape; x0, y0 = np.floor(x), np.floor(y); fx, fy = x - x0, y - y0
    weights = lambda f: (f * (-.5 + f * (1 - .5 * f)), 1 + f * f * (-2.5 + 1.5 * f), f * (.5 + f * (2 - 1.5 * f)), f * f * (-.5 + .5 * f))
    wx, wy, out = weights(fx), weights(fy), np.zeros_like(x)
    xs = [np.clip(x0 + k, 0, w - 1).astype(np.int32) for k in (-1, 0, 1, 2)]
    for j in range(4):
        row = np.clip(y0 + j - 1, 0, h - 1).astype(np.int32) * w
        out += wy[j] * sum(wx[i] * img.ravel()[row + xs[i]] for i in range(4))
    return out

def pose(car):
    x, y, z, a, b, c, d = car[:7]; m = np.eye(4); m[:3, 3] = x, y, z
    m[:3, :3] = [[1 - 2 * (b * b + c * c), 2 * (a * b - c * d), 2 * (a * c + b * d)], [2 * (a * b + c * d), 1 - 2 * (a * a + c * c), 2 * (b * c - a * d)], [2 * (a * c - b * d), 2 * (b * c + a * d), 1 - 2 * (a * a + b * b)]]; return m

class Film:
    def __init__(self, folder):
        self.folder = Path(folder); data = json.loads((self.folder / 'log.json').read_text()); self.log = data['log']; self.fps = data['fps']; self.n = len(self.log); self.cache = {}

    def load(self, i):
        if i not in self.cache:
            for k in [k for k in self.cache if k < i - 2]: del self.cache[k]
            rgb = picture(self.folder, i); e = self.log[i]
            self.cache[i] = dict(rgb=rgb, l=calm(grey(rgb)), z=metres(self.folder, i, e['size']), p=np.array(e['camera']['p']).reshape(4, 4).T, v=np.array(e['camera']['v']).reshape(4, 4).T)
        return self.cache[i]

    within = None

    def boxes(self, i):
        """Place, turn and half size of everything that moves by itself."""
        camera = self.log[i]['camera']; return {**camera.get('movers', {}), **({'car': camera['car']} if len(camera.get('car', ())) > 7 else {})}

    def judge(self, i):
        """Flicker, change and region of every judged pixel of picture i; NaN where the spot was hidden before or after."""
        b, a, c = self.load(i), self.load(i - 1), self.load(i + 1); H, W = b['l'].shape; h, w = b['z'].shape
        ys, xs = np.mgrid[0:H:STEP, 0:W:STEP]; u, v = (xs + .5) / W, (ys + .5) / H; zx, zy = np.minimum((u * w).astype(np.int32), w - 1), np.minimum((v * h).astype(np.int32), h - 1)
        near = b['z'].copy()
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1): near = np.minimum(near, np.roll(b['z'], (dy, dx), (0, 1)))
        z = near[zy, zx].astype(np.float64); P = b['p']
        # Place in the frame of the camera, then of the world.
        view = np.stack([(u * 2 - 1 + P[0, 2]) / P[0, 0] * z, (1 - v * 2 + P[1, 2]) / P[1, 1] * z, -z, np.ones_like(z)], -1); world = view @ np.linalg.inv(b['v']).T
        read, seen = [], np.ones(z.shape, bool)
        for o in (a, c):
            if np.allclose(o['v'], b['v'], atol=1e-9) and np.allclose(o['p'], b['p']):
                read.append(o['l'][::STEP, ::STEP]); continue
            q = world @ o['v'].T; far = -q[..., 2]; far = np.where(far > .05, far, np.nan); clip = q @ o['p'].T
            x, y = (clip[..., 0] / far * .5 + .5), (.5 - clip[..., 1] / far * .5); ok = np.isfinite(far) & (x > .002) & (x < .998) & (y > .002) & (y < .998); x, y, far = np.where(ok, x, .5), np.where(ok, y, .5), np.where(ok, far, 1)
            kx, ky = np.minimum((x * w).astype(np.int32), w - 1), np.minimum((y * h).astype(np.int32), h - 1); found = np.zeros_like(ok)
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1): found |= np.abs(o['z'][np.clip(ky + dy, 0, h - 1), np.clip(kx + dx, 0, w - 1)] - far) < far * .04 + .1
            seen &= ok & found; read.append(cubic(o['l'], x * W - .5, y * H - .5))
        here, region = b['l'][::STEP, ::STEP], self.regions(i, z, world)
        # Whatever goes its own way: the same spot of it, one picture earlier and later.
        read = [r.copy() for r in read]
        for key, now in self.boxes(i).items():
            q = world @ np.linalg.inv(pose(now)).T; own = (np.abs(q[..., 0]) < now[7]) & (q[..., 1] > .06) & (q[..., 1] < now[8]) & (np.abs(q[..., 2]) < now[9])
            # The shadow under it goes with it and the road does not: neither way is right there.
            seen[(np.abs(q[..., 0]) < now[7] + 1) & (np.abs(q[..., 2]) < now[9] + 1) & (np.abs(q[..., 1]) <= .06 + z * .004)] = False
            if not own.any(): continue
            region[own] = 6 if key == 'car' else 7; seen[own] = True
            for n, (o, k) in enumerate(((a, i - 1), (c, i + 1))):
                then = self.boxes(k).get(key)
                if then is None: seen[own] = False; continue
                p = world[own] @ (o['v'] @ pose(then) @ np.linalg.inv(pose(now))).T; clip = p @ o['p'].T; far = np.maximum(-p[:, 2], .05); x, y = clip[:, 0] / far * .5 + .5, .5 - clip[:, 1] / far * .5
                read[n][own] = cubic(o['l'], (x * W - .5)[None], (y * H - .5)[None])[0]; seen[own] &= (x > 0) & (x < 1) & (y > 0) & (y < 1)
        if self.within:
            x, y, w, h = self.within; seen &= (xs >= x) & (xs < x + w) & (ys >= y) & (ys < y + h)
        off = np.where(seen, np.abs(here - (read[0] + read[1]) / 2), np.nan); change = np.where(seen, np.abs(here - read[0]), np.nan)
        return off, change, region

    def regions(self, i, z, world):
        """0 crowns, 1 edges of houses, 2 the rest of them, 3 road, 4 far city, 5 sky, 6 own car, 7 other cars and people (`judge` adds these two)."""
        b = self.load(i); H, W = b['l'].shape; eye = np.linalg.inv(b['v'])[:3, 3]; ground = self.log[i]['at'][1]; driving = self.log[i]['v'] > 4
        soft = np.asarray(Image.fromarray(b['rgb'].astype(np.uint8)).resize((W // 12, H // 12), Image.BOX).resize((z.shape[1], z.shape[0]), Image.BILINEAR), np.float32); r, gr, bl = soft[..., 0], soft[..., 1], soft[..., 2]
        away = np.hypot(world[..., 0] - eye[0], world[..., 2] - eye[2]); up = world[..., 1] - ground; out = np.full(z.shape, 2)
        out[z > 220] = 4; out[z > 30000] = 5
        l = b['l']; slope = np.hypot(np.roll(l, -2, 1) - np.roll(l, 2, 1), np.roll(l, -2, 0) - np.roll(l, 2, 0))[::STEP, ::STEP]; steep = slope.copy()
        for d in (-1, 1): steep = np.maximum(steep, np.maximum(np.roll(slope, d, 0), np.roll(slope, d, 1)))
        out[(out == 2) & (steep > 30)] = 1
        out[(np.abs(up) < .5 + away * .045) & (z < 120) & (np.mgrid[0:z.shape[0], 0:z.shape[1]][0] > z.shape[0] * .45)] = 3
        green = (gr > r * 1.04) & (gr > bl * 1.12) & (gr > 24); out[green & (z < 260) & (up > 1.2)] = 0; out[green & (z > 30000)] = 0
        if driving and not self.log[i]['camera'].get('car'): out[(z < 9) & (np.abs(np.mgrid[0:z.shape[0], 0:z.shape[1]][1] / z.shape[1] - .5) < .17) & (up > .1) & (np.mgrid[0:z.shape[0], 0:z.shape[1]][0] > z.shape[0] * .4)] = 6
        return out

def judge(folder):
    f = Film(folder); sums = {k: [] for k in range(8)}; total = None; sharp = {k: [] for k in range(8)}
    for i in range(1, f.n - 1):
        off, change, region = f.judge(i); l = grey(f.load(i)['rgb']); step = ((np.abs(np.roll(l, -1, 1) - l) + np.abs(np.roll(l, -1, 0) - l)) / 2)[::STEP, ::STEP]
        for k in sums:
            m = (region == k) & np.isfinite(off)
            if m.sum() > 200:
                x = off[m]; cut = np.partition(x, int(x.size * .95))[int(x.size * .95):]; sums[k].append((x.mean(), cut.mean(), (x > 12).mean() * 100, change[m].mean(), m.mean() * 100, i)); sharp[k].append(step[m].mean())
        total = np.nan_to_num(off) if total is None else total + np.nan_to_num(off)
        if i == f.n // 2:
            colours = np.array([[60, 200, 60], [255, 80, 40], [150, 110, 90], [120, 120, 130], [90, 90, 220], [150, 200, 255], [240, 220, 60], [255, 60, 220]], np.uint8)
            Image.blend(Image.fromarray(colours[region]), Image.fromarray(f.load(i)['rgb'][::STEP, ::STEP].astype(np.uint8)), .5).save(f.folder / 'regions.jpg', quality=85)
    Image.fromarray(np.clip(total / (f.n - 2) * 8, 0, 255).astype(np.uint8)).save(f.folder / 'flicker.jpg', quality=88)
    table = {REGIONS[k]: [float(np.mean([s[j] for s in v])) for j in range(5)] + [float(np.mean(sharp[k])), max((float(s[0]), s[5]) for s in v)] for k, v in sums.items() if v}
    (f.folder / 'flicker.json').write_text(json.dumps(table)); return table

if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('folders', nargs='+'); a.add_argument('--crop'); a.add_argument('--at', type=int); a.add_argument('--within', help='x,y,w,h of the canvas: only this part is judged'); a.add_argument('-o', '--out'); a.add_argument('--again', action='store_true'); o = a.parse_args()
    if o.within: Film.within = tuple(map(int, o.within.split(',')))
    tables = []
    for x in o.folders:
        known = Path(x) / 'flicker.json'; tables.append(json.loads(known.read_text()) if known.exists() and not o.again else judge(x))
    print(f'{"":10}' + ''.join(f'{Path(x).name[-34:]:>47}' for x in o.folders)); print(f'{"region":10}' + '   mean worst sparks% change  sharp  peak  at    ' * len(tables))
    for name in REGIONS:
        if any(name in t for t in tables): print(f'{name:10}' + ''.join(('%7.2f %5.1f %6.2f %6.2f %6.2f %5.1f %4s   ' % (*t[name][:4], t[name][5], *(t[name][6] if len(t[name]) > 6 else (0, '-')))) if name in t else ' ' * 47 for t in tables))
    if o.crop:
        x, y, w, h = map(int, o.crop.split(',')); at = o.at if o.at is not None else 20; sheet = Image.new('RGB', ((w + 6) * len(o.folders), h * 2 + 6))
        for k, folder in enumerate(o.folders):
            sheet.paste(Image.open(Path(folder) / f'{at:04d}.png').convert('RGB').crop((x, y, x + w, y + h)), (k * (w + 6), 0)); ImageDraw.Draw(sheet).text((k * (w + 6) + 6, 4), Path(folder).name, fill=(255, 255, 0))
            sheet.paste(Image.open(Path(folder) / 'flicker.jpg').convert('RGB').resize((Image.open(Path(folder) / f'{at:04d}.png').size)).crop((x, y, x + w, y + h)), (k * (w + 6), h + 6))
        sheet.save(o.out or Path(o.folders[0]) / 'compare.png'); print(o.out or Path(o.folders[0]) / 'compare.png')
