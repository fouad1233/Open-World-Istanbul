"""python fabric.py <folder with unpacked ambientCG materials>: `public/characters/fabric.webp`, the shared close-up detail of cloth, leather and skin.

Seven tiles of 256 texels, one below the other, as four grey pictures side by side: normal x, normal y, brightness (128 = unchanged), roughness (128 = unchanged).
Knit: Fabric019, leather: Leather026, smooth woven cloth: Fabric060 (ambientCG, CC0). Denim, canvas, wool and skin are drawn here.
"""
from __future__ import annotations

import glob
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

N = 256
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/characters/fabric.webp')


def scan(folder: str, name: str, part: float = 1.0) -> np.ndarray:
    """Maps of a scanned material: (n, n, 4) nx, ny, brightness, roughness, all around 0."""
    def read(kind: str) -> np.ndarray:
        a = Image.open(glob.glob(f'{folder}/{name}/*_{kind}.jpg')[0]).convert('RGB')
        return np.asarray(a.resize((N, N), Image.LANCZOS), float) / 255
    n, c, r = read('NormalGL'), read('Color').mean(2), read('Roughness')[..., 0]
    return np.stack([n[..., 0] * 2 - 1, n[..., 1] * 2 - 1, c / c.mean() - 1, r - r.mean()], -1) * [part, part, 1, 1]


def relief(h: np.ndarray, deep: float, light: np.ndarray, rough: np.ndarray | None = None) -> np.ndarray:
    """h: height 0..1; deep: how steep it looks."""
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * deep, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * deep
    s = np.sqrt(1 + dx ** 2 + dy ** 2)
    return np.stack([-dx / s, dy / s, light - light.mean(), np.zeros_like(h) if rough is None else rough - rough.mean()], -1)


def fuzz(rng: np.random.Generator, *sizes: float) -> np.ndarray:
    out = np.zeros((N, N))
    for k in sizes:
        a = gaussian_filter(rng.normal(size=(N, N)), k, mode='wrap')
        out += a / a.std()
    return out / len(sizes)


def twill(rng: np.random.Generator, yarns: int, over: int, uneven: float) -> tuple[np.ndarray, np.ndarray]:
    """Warp lies over `over` yarns and below one, shifted by one each row: the diagonal of denim. Returns height and which yarn is on top (1 = warp)."""
    y, x = np.mgrid[0:N, 0:N] / N * yarns
    warp_wide = rng.uniform(1 - uneven, 1 + uneven, yarns)[x.astype(int)]
    ix, iy = x.astype(int), y.astype(int)
    down = (ix + iy) % (over + 1) == 0
    warp = np.sin(np.pi * (x % 1)) ** 0.7 * warp_wide
    weft = np.sin(np.pi * (y % 1)) ** 0.7 * rng.uniform(1 - uneven, 1 + uneven, yarns)[iy]
    h = np.where(down, 0.55 * weft + 0.1, 0.45 + 0.55 * warp)
    return gaussian_filter(h, 0.6, mode='wrap'), gaussian_filter((~down).astype(float), 0.6, mode='wrap')


def main(folder: str) -> None:
    rng = np.random.default_rng(5)
    tiles = []
    # 0 canvas: tight twill of jackets and shirts
    h, up = twill(rng, 42, 2, 0.12)
    tiles.append(relief(h, 0.55, 0.16 * h + 0.05 * fuzz(rng, 1.2, 9)))
    # 1 knit
    k = scan(folder, 'Fabric019')
    k[..., 2] = np.clip(k[..., 2] * 1.6, -0.5, 0.4)
    tiles.append(k)
    # 2 denim: dark warp, light weft that shines through, uneven yarns
    h, up = twill(rng, 32, 3, 0.3)
    slub = np.repeat(gaussian_filter(rng.normal(size=(1, N)), (0, 1.2), mode='wrap'), N, 0)
    slub = slub / slub.std()
    tiles.append(relief(h, 0.8, 0.5 * (1 - up) + 0.16 * h + 0.09 * slub + 0.06 * fuzz(rng, 1, 14), 0.1 * h))
    # 3 leather
    a = scan(folder, 'Leather026', 1.3)
    a[..., 2] = np.clip(a[..., 2], -0.3, 0.3) * 0.7
    tiles.append(a)
    # 4 wool: felt with loose hairs
    f = fuzz(rng, 0.8, 2.2)
    for _ in range(4):
        d = rng.integers(2, 6)
        f += 0.35 * fuzz(rng, 0.7) * (np.roll(f, d, 0) > 0.4)
    tiles.append(relief(f, 0.22, 0.05 * f + 0.02 * fuzz(rng, 5)))
    # 5 smooth cloth: linings, polyester
    w, _ = twill(rng, 64, 1, 0.1)
    tiles.append(relief(w, 0.25, 0.08 * w + 0.03 * fuzz(rng, 6)))
    # 6 skin: pores between a net of fine lines, uneven colour, oily and dry spots
    cells = rng.uniform(0, N, (520, 2))
    y, x = np.mgrid[0:N, 0:N]
    near = np.full((2, N, N), 1e9)
    for cy, cx in cells:
        d = np.hypot((x - cx + N / 2) % N - N / 2, (y - cy + N / 2) % N - N / 2)
        near[1] = np.minimum(near[1], np.maximum(d, near[0]))
        near[0] = np.minimum(near[0], d)
    net = np.clip((near[1] - near[0]) / 3.5, 0, 1)
    pores = np.zeros((N, N))
    for cy, cx in cells[::3]:
        d = np.hypot((x - cx + N / 2) % N - N / 2, (y - cy + N / 2) % N - N / 2)
        pores = np.maximum(pores, np.exp(-(d / 1.8) ** 2))
    h = gaussian_filter(net, 0.7, mode='wrap') * 0.6 - pores
    tiles.append(relief(h, 0.42, 0.05 * fuzz(rng, 7, 20) + 0.03 * net - 0.09 * pores, 0.09 * fuzz(rng, 4, 16) + 0.08 * pores))
    # Rotated and shifted tiles repeat less: nothing here may have a mean of its own.
    a = np.stack(tiles)
    a[..., :2] -= a[..., :2].mean((1, 2), keepdims=True)
    q = np.round(np.clip(a * [0.5, 0.5, 0.5, 0.5] + 0.5, 0, 1) * 255).astype(np.uint8)
    Image.fromarray(np.concatenate([q[..., i].reshape(-1, N) for i in range(4)], 1)).save(OUT, quality=88, method=5)
    print(q.shape, os.path.getsize(OUT), 'bytes; spread', np.round(a.std((1, 2)), 3).tolist())


if __name__ == '__main__':
    main(sys.argv[1])
