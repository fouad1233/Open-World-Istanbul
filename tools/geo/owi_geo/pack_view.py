"""Top view of finished tile files: everything that is in them on one picture, to see whether it lines up."""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from .columns import read
from .config import TILE
from .pack_check import GROUND, Tile

_COLORS = np.array([[int(g["color"][i:i + 2], 16) for i in (1, 3, 5)] for g in GROUND], np.uint8)


def view(folder: Path, x: float, z: float, size: float, pixels: int, out: Path) -> None:
    """A square of `size` metres with its centre at (x, z)."""
    k = pixels / size
    x0, z0 = x - size / 2, z - size / 2
    image = Image.new("RGB", (pixels, pixels), (30, 60, 90))
    d = ImageDraw.Draw(image, "RGBA")
    tiles = [Tile(p) for tz in range(int(z0 // TILE), int((z0 + size) // TILE) + 1) for tx in range(int(x0 // TILE), int((x0 + size) // TILE) + 1) if (p := folder / "tiles" / f"{tx}_{tz}.owt").exists()]
    at = {id(t): np.array([t.tx * TILE - x0, t.tz * TILE - z0]) for t in tiles}
    line = lambda t, p, **o: d.line([tuple(q) for q in ((p + at[id(t)]) * k).tolist()], **o)

    def rings(t: Tile, polygons):
        n, sizes, xz = polygons
        ends = np.cumsum(sizes)
        r = 0
        for i, m in enumerate(n):
            yield i, [((xz[ends[q] - sizes[q]:ends[q]] + at[id(t)]) * k) for q in range(r, r + m)]
            r += m

    def lines(t: Tile, prefix: str):
        size, xz = t.c[f"{prefix}.size"].astype(int), t.plan(prefix)
        ends = np.cumsum(size)
        for i, e in enumerate(ends):
            yield i, xz[e - size[i]:e]

    for t in tiles:
        cells = Image.fromarray(_COLORS[t.ground]).resize((int(TILE * k) + 1,) * 2, Image.NEAREST)
        image.paste(cells, tuple(int(v) for v in np.round(at[id(t)] * k)))
    for t in tiles:
        for i, r in rings(t, t.surfaces):
            color = tuple(_COLORS[t.c["s.ground"][i]].tolist())
            for q in r:
                d.line([tuple(p) for p in np.vstack([q, q[:1]]).tolist()], fill=tuple(int(v * 0.72) for v in color), width=1)
    for t in tiles:
        for prefix in ("m", "dm"):
            for i, p in lines(t, prefix):
                kind, width = t.c[f"{prefix}.kind"][i], t.c[f"{prefix}.width"][i]
                line(t, p, fill=(255, 235, 150, 120) if kind == 5 else (255, 255, 255, 230), width=max(int(width * k), 1))
        for i, p in lines(t, "r"):
            line(t, p, fill=(90, 70, 200, 90) if t.c["r.flags"][i] & 2 else (110, 40, 160, 255), width=max(int(0.8 * k), 1))
        for i, p in lines(t, "f"):
            line(t, p, fill=(150, 90, 40, 255), width=max(int(0.3 * k), 1))
        start = np.cumsum(t.c["deck.verts"].astype(int)) - t.c["deck.verts"].astype(int)
        tri = t.c["deck.index"].reshape(-1, 3) + np.repeat(start, t.c["deck.tris"].astype(int))[:, None]
        for q in ((t.plan("deck") + at[id(t)]) * k)[tri.astype(int)]:
            d.polygon([tuple(p) for p in q.tolist()], fill=(120, 170, 220, 110))
    for t in tiles:
        tall = np.where(t.c["b.height"] > 0, t.c["b.height"], t.c["b.estimate"])
        first = 0
        for i, r in rings(t, t.houses):
            tone = int(np.clip(235 - tall[i] * 2.2, 90, 235))
            d.polygon([tuple(p) for p in r[0].tolist()], fill=(tone, tone - 12, tone - 30, 255))
            for q in r[1:]:
                d.polygon([tuple(p) for p in q.tolist()], fill=(120, 130, 100, 255))
            for q in r:
                flags = t.c["b.edges"][first:first + len(q)]
                first += len(q)
                for a, b, f in zip(q, np.roll(q, -1, axis=0), flags):
                    color = (40, 170, 60) if f & 4 else (240, 130, 20) if f & 8 else (190, 40, 40) if f & 2 else (60, 60, 60)
                    d.line([tuple(a), tuple(b)], fill=color, width=2 if f & 14 else 1)
        s = max(0.9 * k, 1.5)
        for p in (t.plan("t") + at[id(t)]) * k:
            d.ellipse([*(p - 2 * s), *(p + 2 * s)], fill=(40, 120, 50, 150))
        yaw = t.c["poi.yaw"]
        for p, a in zip((t.plan("poi") + at[id(t)]) * k, yaw):
            d.line([*p, *(p + np.array([-np.sin(a), -np.cos(a)]) * 3 * k)], fill=(200, 0, 120), width=1)
            d.ellipse([*(p - s), *(p + s)], fill=(230, 0, 140))
    if (folder / "roads.owc").exists():
        _, c = read(folder / "roads.owc")
        xz = (c["pt.xz"].reshape(-1, 2) - (x0, z0)) * k
        ends = np.cumsum(c["e.size"].astype(int))
        first = ends - c["e.size"].astype(int)
        inside = ((xz > -50) & (xz < pixels + 50)).all(axis=1)
        for e in np.flatnonzero(np.logical_or.reduceat(inside, first)):
            cars = c["e.flags"][e] & 16
            d.line([tuple(p) for p in xz[first[e]:ends[e]].tolist()], fill=(0, 220, 255, 170) if cars else (0, 160, 120, 110), width=1)
    image.save(out)
