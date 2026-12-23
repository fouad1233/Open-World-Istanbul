"""
Top-down picture of finished tiles, for judging the ground without the game:

    python -m owi_geo.surf_view 41.0369,28.9851,250 taksim.png          polygons, paint, trees, barriers
    python -m owi_geo.surf_view 41.0369,28.9851,250 taksim.png --cells  the class raster
"""
from __future__ import annotations

import argparse
import json
import pickle

import numpy as np
from PIL import Image, ImageDraw

from .config import CACHE, REPO, TILE, to_local

COLORS = [tuple(int(g["color"][i:i + 2], 16) for i in (1, 3, 5)) for g in json.loads((REPO / "worlds" / "ground.json").read_text("utf-8"))]
WHITE, YELLOW = (238, 238, 232), (232, 196, 60)
TREES = {0: (58, 104, 44), 1: (70, 122, 48), 2: (30, 72, 46), 3: (36, 84, 52), 4: (176, 84, 140), 5: (92, 134, 52), 6: (120, 150, 60), 7: (118, 130, 88)}
BARRIERS = [(90, 70, 60), (60, 60, 60), (120, 60, 30), (110, 100, 90), (40, 100, 40), (200, 200, 210), (150, 150, 160)]


def tiles_in(x0: float, z0: float, x1: float, z1: float):
    for tz in range(int(z0 // TILE), int(z1 // TILE) + 1):
        for tx in range(int(x0 // TILE), int(x1 // TILE) + 1):
            path = CACHE / "surfaces" / f"{tx}_{tz}.pkl"
            if path.exists():
                with open(path, "rb") as f:
                    yield tx, tz, pickle.load(f)


def draw(x: float, z: float, r: float, scale: float, cells: bool) -> Image.Image:
    size = int(2 * r * scale)
    im = Image.new("RGB", (size, size), (255, 0, 255))
    tiles = list(tiles_in(x - r, z - r, x + r, z + r))
    for tx, tz, t in tiles:
        k = round(TILE * scale)
        part = Image.fromarray(np.array(COLORS, np.uint8)[t["ground"]]).resize((k, k), Image.NEAREST)
        im.paste(part, (round((tx * TILE - x + r) * scale), round((tz * TILE - z + r) * scale)))
    if cells:
        return im
    d = ImageDraw.Draw(im)
    at = lambda p: [((a - x + r) * scale, (b - z + r) * scale) for a, b in p]
    for _, _, t in tiles:
        for c, poly in t["surfaces"]:
            if poly.bounds[0] > x + r or poly.bounds[2] < x - r or poly.bounds[1] > z + r or poly.bounds[3] < z - r:
                continue
            mask = Image.new("1", (size, size)) if poly.interiors else None
            if mask:
                m = ImageDraw.Draw(mask)
                m.polygon(at(poly.exterior.coords), fill=1)
                for h in poly.interiors:
                    m.polygon(at(h.coords), fill=0)
                im.paste(COLORS[c], mask=mask)
            else:
                d.polygon(at(poly.exterior.coords), fill=COLORS[c])
            for ring in (poly.exterior, *poly.interiors):
                d.line(at(ring.coords), fill=tuple(v * 3 // 4 for v in COLORS[c]), width=1)
    for _, _, t in tiles:
        for kind, width, pts in t["marks"]:
            paint(d, at, kind, width, np.asarray(pts), scale)
        for kind, _, pts in t["barriers"]:
            d.line(at(pts), fill=BARRIERS[kind], width=2)
        for a, b, kind, height in t["trees"]:
            (u, v), q = at([(a, b)])[0], (1.2 if kind == 2 else 2.6) * scale
            d.ellipse((u - q, v - q, u + q, v + q), outline=TREES[kind], width=2)
    return im


def paint(d: ImageDraw.ImageDraw, at, kind: int, width: float, pts: np.ndarray, scale: float) -> None:
    w = max(1, round(width * scale))
    if kind in (0, 2):  # dashed
        for piece in dashes(pts, 3.0, 6.0):
            d.line(at(piece), fill=WHITE, width=w)
    elif kind == 5:  # zebra: bars along the road, side by side across it
        run = pts[-1] - pts[0]
        n = np.hypot(*run)
        u = run / max(n, 1e-6)
        v = np.array([-u[1], u[0]]) * width / 2
        for s in np.arange(0.25, n - 0.4, 1.0):
            a, b = pts[0] + u * s, pts[0] + u * (s + 0.5)
            d.polygon(at([a - v, b - v, b + v, a + v]), fill=WHITE)
    elif kind in (7, 8, 9):
        a, b = pts[0], pts[-1]
        u = (b - a) / max(np.hypot(*(b - a)), 1e-6)
        side = np.array([-u[1], u[0]]) * {7: 0, 8: -1, 9: 1}[kind]
        tip = b if kind == 7 else a + (b - a) * 0.6 + side * 1.0
        head = u if kind == 7 else side
        across = np.array([-head[1], head[0]])
        d.line(at([a, b if kind == 7 else a + (b - a) * 0.6, tip]), fill=WHITE, width=max(1, round(0.2 * scale)))
        d.polygon(at([tip + head * 0.9, tip - across * 0.45, tip + across * 0.45]), fill=WHITE)
    else:
        d.line(at(pts), fill=(70, 74, 82) if kind == 10 else WHITE, width=w)


def dashes(pts: np.ndarray, on: float, off: float):
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(pts, axis=0).T))])
    for a in np.arange(0, s[-1], on + off):
        q = np.array([a, min(a + on, s[-1])])
        yield np.column_stack([np.interp(q, s, pts[:, 0]), np.interp(q, s, pts[:, 1])])


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("window", help="lat,lon,radius_m")
    ap.add_argument("out")
    ap.add_argument("--cells", action="store_true")
    ap.add_argument("--scale", type=float, default=4.0, help="pixels per metre")
    args = ap.parse_args()
    lat, lon, r = map(float, args.window.split(","))
    x, z = map(float, to_local(lon, lat))
    draw(x, z, r, args.scale, args.cells).save(args.out)


if __name__ == "__main__":
    main()
