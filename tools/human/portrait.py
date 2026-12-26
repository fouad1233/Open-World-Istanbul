"""python portrait.py <folder>: the skin of the player, `public/characters/hero-skin.webp`, from photographs.

<folder> holds unpacked CC0 packs of the MakeHuman community (`skins02`, `makehuman_system_assets`; authors in docs/LICENSES.md). They share the unwrapping of the base mesh.
Head and hands get a sheet of their own, 2048 x 1408 texels, the face in the largest place. The file is one grey picture of 2048 x 2112:
  top     `detail`: 0.5..1 = brightness of the skin 0.5..1.5 (1 = the skin colour of the person), 0.5..0 = more and more hair. The iris lies in a corner.
  bottom  eight tiles of 512 x 352: red, blue (what is left of them without brightness, x 0.5), occlusion, roughness / thinness, beard zone, scalp zone, lips
"""
from __future__ import annotations

import glob
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

import mh
import skin
from bake import Texels, grow
from face import _bump, beard_zone
from garments.head import head as skull
from garments.head import noise
from levels import Part
from piece import Piece, smoothstep

W, H = 2048, 1408
LOW = 4
# Charts of the base mesh: which uv belong to them -> scale (texels per unit), place on the sheet, turned or not.
CHARTS = [
    (lambda u, v: (u > 0.6) & (v > 0.09) & (v < 0.9), 0.63, 0.135, 2985, 0, 0, True),
    (lambda u, v: (u > 0.2) & (u < 0.56) & (v > 0.7), 0.223, 0.753, 1390, 0, 1100, False),
    (lambda u, v: (u > 0.35) & (u < 0.77) & (v < 0.21), 0.357, 0.009, 1590, 434, 1100, False),
    (lambda u, v: (u < 0.17) & (v > 0.5) & (v < 0.66), 0.006, 0.535, 1950, 1096, 1100, False),
    (lambda u, v: (u < 0.05) & (v > 0.76), 0.004, 0.785, 1350, 1096, 1302, False),
    (lambda u, v: (u > 0.7) & (u < 0.79) & (v > 0.76), 0.72, 0.785, 1350, 1160, 1302, False),
    (lambda u, v: (u > 0.755) & (v < 0.09), 0.755, 0.005, 1200, 1222, 1310, False),
]
EYE = (1408, 1104, 300)
SOURCES = {'head': skin.head, 'hands': skin.fine_hands}


def place(uv: np.ndarray, hands: bool) -> np.ndarray:
    """Coordinates of the base mesh -> texels of the sheet. The charts of head and hands reach into each other."""
    out, done = np.zeros_like(uv), np.zeros(len(uv), bool)
    for inside, u0, v0, scale, x, y, turned in [c for i, c in enumerate(CHARTS) if (i in (2, 4, 5)) == hands]:
        k = ~done & inside(uv[:, 0], uv[:, 1])
        a, b = (uv[k, 0] - u0) * scale, (uv[k, 1] - v0) * scale
        out[k] = np.stack([b + x, a + y] if turned else [a + x, b + y], 1)
        done |= k
    assert done.all(), uv[~done][:5]
    return out


def _linear(path: str) -> np.ndarray:
    a = np.asarray(Image.open(path).convert('RGB'), np.float32) / 255
    return np.where(a < 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def _on_sheet(photo: np.ndarray) -> np.ndarray:
    """A photograph in the unwrapping of the base mesh, carried over to the sheet."""
    out, size = np.zeros((H, W, photo.shape[2]), np.float32), photo.shape[0]
    ends = [(2048, 1096), (430, H), (1090, H), (1400, 1298), (1156, H), (1218, H), (1402, H)]
    for (_, u0, v0, scale, x, y, turned), (x1, y1) in zip(CHARTS, ends):
        gy, gx = np.mgrid[y:y1, x:x1].astype(np.float32)
        a, b = (gx - x + 0.5) / scale, (gy - y + 0.5) / scale
        u, v = (u0 + b, v0 + a) if turned else (u0 + a, v0 + b)
        for c in range(photo.shape[2]):
            out[y:y1, x:x1, c] = map_coordinates(photo[..., c], [(1 - v) * size - 0.5, u * size - 0.5], order=3, mode='nearest')
    return np.maximum(out, 0.002)


def _brows(folder: str, q: np.ndarray, front: np.ndarray) -> np.ndarray:
    """Thickness of the brow hair at points of the face, 0..1. The picture shows brows from the front, 9.4 texels per millimetre."""
    a = np.asarray(Image.open(f'{folder}/eyebrows/eyebrow012/eyebrow012.png').convert('RGBA'), np.float32) / 255
    ink = gaussian_filter(a[..., 3] * (1 - a[..., :3].mean(2) * 0.5), 1.1)
    side, y = np.abs(q[:, 0]), q[:, 1]
    x = 16 + (side - 0.0105) * 9400
    # The inner end lies low: raised it looks worried.
    row = 437 - (y - 0.0205 + 0.0014 * smoothstep(0.026, 0.01, side) + 0.0008 * smoothstep(0.03, 0.058, side)) * 8800
    out = map_coordinates(ink, [np.clip(row, 372, 500), np.clip(x, 2, 509)], order=1)
    return np.clip(out * 1.5, 0, 1) * (0.35 + 0.65 * smoothstep(0.0095, 0.0175, side)) * front * (row > 373) * (row < 499) * (side > 0.009)


def _hairs(tx: Texels, weight: np.ndarray, down: np.ndarray, count: int, length: float, thick: float, rng: np.random.Generator) -> np.ndarray:
    """Single short hairs drawn on the sheet: `weight` per texel = how many, `down` = where they point, metres."""
    out = np.zeros((W, W), np.float32)
    i = rng.choice(len(weight), count, p=weight / weight.sum())
    d = down[i] + rng.normal(0, 0.3, (count, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    step = np.stack([(tx.du[i] * d).sum(1), (tx.dv[i] * d).sum(1)], 1) * W * length * rng.uniform(0.6, 1.3, (count, 1))
    y, x = tx.at[0][i] + rng.uniform(-0.5, 0.5, count), tx.at[1][i] + rng.uniform(-0.5, 0.5, count)
    n = 9
    for k in range(n):
        s = k / (n - 1)
        px, py = x + step[:, 0] * s, y + step[:, 1] * s
        x0, y0 = np.floor(px).astype(int), np.floor(py).astype(int)
        for ox in (0, 1):
            for oy in (0, 1):
                w = (1 - np.abs(px - x0 - ox)) * (1 - np.abs(py - y0 - oy)) * thick * (1 - 0.6 * s)
                np.maximum.at(out, (np.clip(y0 + oy, 0, W - 1), np.clip(x0 + ox, 0, W - 1)), w)
    return out


def bake(folder: str, head: tuple[Part, Piece], hands: tuple[Part, Piece], eyes: Piece) -> Image.Image:
    photos = {name: _on_sheet(_linear(glob.glob(f'{folder}/skins/{name}/*{part}*.png')[0])) for name, part in (
        ('young_caucasian_male2', 'diffuse'), ('middleage_caucasian_male', 'diffuse'), ('jartur69_middleage_slavic_male_with_genitals_and_beard', 'lighter'))}
    base = 0.45 * photos['young_caucasian_male2'] + 0.55 * photos['middleage_caucasian_male']
    bearded = photos['jartur69_middleage_slavic_male_with_genitals_and_beard']
    grey = lambda a: a @ np.array([0.2126, 0.7152, 0.0722], np.float32)

    h, rng = skull('male'), np.random.default_rng(4)
    part, s = head
    t, x = part.levels[0], s.x[part.source]
    tx = Texels(part.uv * [1, H / W], t, x, s.normals()[part.source], W)
    q = tx.x - h.eye
    side, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]
    front = smoothstep(0.075, 0.045, z)
    m = np.stack([side, y, z], 1)
    on = np.zeros((H, W), bool)
    on[tx.at] = True

    def sheet(value: np.ndarray, rest: float = 0.0) -> np.ndarray:
        a = np.zeros((W, W), np.float32)
        a[tx.at] = value
        return np.where(np.arange(W)[:, None] < H, grow(a, tx.mask), rest)[:H]

    cheek = (side < 0.055) & (y > -0.04) & (y < 0.06) & (z < 0.03) & ~((np.abs(y) < 0.018) & (side > 0.012)) & (side > 0.02)
    middle = np.median(base[tx.at][cheek], 0)
    base = base / middle
    light = grey(base)
    # Broad shadows of the photographs go: the lamps of the game make them.
    broad = np.exp(gaussian_filter(np.log(light), 60))
    light = light / broad ** 0.55
    red, blue = base[..., 0] / grey(base), base[..., 2] / grey(base)

    ratio = grey(bearded) / grey(photos['middleage_caucasian_male'])
    hair = np.clip((0.95 - ratio / np.median(ratio[tx.at][cheek])) / 0.62, 0, 1)
    beard = beard_zone(side, y, z)
    scalp = smoothstep(-0.004, 0.012, h.scalp_field(tx.x))
    # Clipped close at the neck and round the ears, longer above: a fade.
    clipped = 0.2 + 0.8 * smoothstep(-0.05, 0.016, y + 0.35 * np.maximum(z - 0.1, 0))
    down = np.stack([0 * y, -1 + 0 * y, 0.25 * smoothstep(0, 0.06, z)], 1)
    short = np.maximum(_hairs(tx, beard + 1e-5, down, 15000, 0.0013, 0.8, rng)[:H], 0.55 * _hairs(tx, scalp + 1e-5, down, 60000, 0.0022, 0.95, rng)[:H])
    zone = {'beard': sheet(beard), 'scalp': sheet(scalp), 'clipped': sheet(clipped)}
    cover = np.clip(hair * 0.72 + short * 0.6, 0, 1) * np.maximum(zone['beard'], zone['scalp'] * zone['clipped'])
    # Below the cards there is hair as well, not a bald head.
    cover = np.maximum(cover, zone['scalp'] * np.clip((zone['clipped'] - 0.22) * 1.3, 0, 1) * (0.82 + 0.3 * short))
    red, blue = (a + (1 - a) * 0.8 * zone['scalp'] for a in (red, blue))
    # Under the lower lip and in the dimples it grows thin.
    cover *= 1 - 0.55 * sheet(_bump(np.hypot(side - 0.014, y + 0.083), 0.006) * front)

    # The front of the throat is a chart of its own with coarser texels: no single hairs there.
    throat = np.zeros((H, W), bool)
    throat[1100:, :430] = True
    cover = np.where(throat, gaussian_filter(cover, 5) * 0.45, cover)

    ear = smoothstep(0.074, 0.082, side) * smoothstep(-0.06, -0.04, y) * smoothstep(0.045, 0.02, y)
    red_part = np.clip((red - 1.02) / 0.22, 0, 1) * (light < 1.0)
    lips = sheet(np.clip(red_part[tx.at] * 1.6, 0, 1) * front * (side < 0.03) * (y > -0.088) * (y < -0.058))
    lips = gaussian_filter(lips, 2)
    cover *= 1 - np.clip(lips * 1.6, 0, 0.97)
    brows = sheet(_brows(folder, q, front))
    near = np.full(len(y), 1.0)
    for sign in (-1, 1):
        ball = eyes.x[eyes.x[:, 0] * sign > 0]
        c = np.linalg.lstsq(np.c_[2 * ball, np.ones(len(ball))], (ball ** 2).sum(1), rcond=None)[0]
        near = np.minimum(near, np.abs(np.linalg.norm(tx.x - c[:3], axis=1) - np.sqrt(c[3] + (c[:3] ** 2).sum())))
    lid = _bump(np.maximum(near - 0.0007, 0), 0.0008) * (np.abs(y) < 0.016) * front
    upper = lid * smoothstep(-0.002, 0.003, y)

    seen = np.clip((tx.pick(s.v['shade'][part.source]) - 0.25) / 0.75, 0, 1)
    occlusion = sheet(0.45 + 0.55 * smoothstep(0.0, 0.75, seen))
    nostril = sheet(_bump(np.linalg.norm((m - [0.0075, -0.0455, -0.026]) * [1, 1.3, 0.7], axis=1), 0.004))
    occlusion *= 1 - 0.75 * nostril
    oily = 0.95 * _bump(np.hypot(side * 0.6, y - 0.048), 0.026) + _bump(np.linalg.norm(m - [0, -0.03, -0.045], axis=1), 0.021) + 0.55 * _bump(np.hypot(side, y + 0.098), 0.012) + 0.35 * _bump(np.hypot(side - 0.043, y + 0.02), 0.014)
    rough = 0.54 - 0.11 * np.clip(oily, 0, 1) * front + 0.05 * beard + 0.1 * scalp - 0.3 * lid * smoothstep(0.002, -0.003, y)
    rough = sheet(rough + 0.03 * noise(tx.x, 0.01, 5)) - 0.13 * lips
    thin = sheet(np.clip(ear * smoothstep(0.02, 0.05, z) + 0.6 * _bump(np.linalg.norm(m - [0.0145, -0.041, -0.026], axis=1), 0.008), 0, 1))
    cover = np.maximum(np.maximum(cover, brows), sheet(upper) * 0.92)

    # Hands: the photograph as it is, and at the wrist the plain skin of the arm.
    part, s = hands
    hx = Texels(part.uv * [1, H / W], part.levels[0], s.x[part.source], s.normals()[part.source], W)
    arm = np.ones((W, W), np.float32)
    arm[hx.at] = smoothstep(1.92, 2.12, hx.pick(s.v['arm'][part.source]))
    arm = np.where(hx.mask, arm, 1)[:H]
    dark = np.full((W, W), 1.0, np.float32)
    dark[hx.at] = np.clip(hx.pick(s.v['shade'][part.source]), 0, 1)
    hand = np.zeros((H, W), bool)
    hand[1100:, 434:1090] = hand[1302:, 1096:1218] = True
    low = light[hand & hx.mask[:H]].mean()
    light, red, blue = (np.where(hand, 1 + (a / k - 1) * arm, a) for a, k in ((light, low), (red, 1), (blue, 1)))
    occlusion, rough, thin = np.where(hand, grow(dark, hx.mask)[:H], occlusion), np.where(hand, 0.5, rough), np.where(hand, 0.12 * arm, thin)
    cover = np.where(hand, 0, cover)
    for name in zone:
        zone[name] = np.where(hand, 0, zone[name])

    detail = (0.5 + (np.clip(light, 0.5, 1.5) - 0.5) * 0.5) * (1 - cover)
    iris = np.asarray(Image.open(f'{folder}/eyes/materials/brown_eye.png').convert('RGB'), np.float32) / 255
    colour = gaussian_filter(iris[..., 0] - iris[..., 2], 3)
    colour[:, :560] = 0
    yy, xx = np.nonzero(colour > 0.25)
    cx, cy, r = (xx.min() + xx.max()) / 2, (yy.min() + yy.max()) / 2, (np.ptp(xx) + np.ptp(yy)) / 4 * 1.12
    print('iris', cx, cy, r)
    ex, ey, size = EYE
    g = (np.arange(size) + 0.5) / size * 2 - 1
    light_eye = iris.max(2)
    detail[ey:ey + size, ex:ex + size] = np.clip(map_coordinates(light_eye, np.meshgrid(cy + g * r, cx + g * r, indexing='ij'), order=1) * 1.25, 0, 1)

    small = lambda a: a.reshape(H // LOW, LOW, W // LOW, LOW).mean((1, 3))
    soft = [gaussian_filter(red, 2) * 0.5, gaussian_filter(blue, 2) * 0.5, occlusion, rough, thin, zone['beard'], zone['scalp'], np.where(hand, 0, lips)]
    rows = [np.concatenate([small(a) for a in soft[i:i + 4]], 1) for i in (0, 4)]
    return Image.fromarray(np.round(np.clip(np.concatenate([detail, *rows], 0), 0, 1) * 255).astype(np.uint8))


def main() -> None:
    import pickle

    done = {}
    for name in ('head', 'hands'):
        with open(f'{mh.CACHE}/hero/{name}.pkl', 'rb') as f:
            done[name] = (pickle.load(f)[0], SOURCES[name]())
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/characters/hero-skin.webp')
    bake(sys.argv[1], done['head'], done['hands'], skin.eyes()).save(out, quality=88, method=5)
    print(os.path.getsize(out), 'bytes')


if __name__ == '__main__':
    main()
