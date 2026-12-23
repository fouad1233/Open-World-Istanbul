"""Drawn ornament: İznik tiles, Byzantine mosaic, stained glass, kilim. Shapes are painted with Pillow at high resolution."""
from __future__ import annotations

import numpy as np
from PIL import Image, ImageDraw

from fetch import to_linear
from process import Layer, blur
from synth import N, U, V, finish, noise, rgb, step

Point = tuple[float, float]


def bezier(points: list[Point], n: int = 24) -> list[Point]:
    """Smooth curve through cubic segments: p0, c, c, p1, c, c, p2 ..."""
    out = []
    for i in range(0, len(points) - 3, 3):
        p = np.array(points[i:i + 4], float)
        for t in np.linspace(0, 1, n):
            out.append(tuple((1 - t) ** 3 * p[0] + 3 * (1 - t) ** 2 * t * p[1] + 3 * (1 - t) * t * t * p[2] + t ** 3 * p[3]))
    return out


class Canvas:
    """Unit square with y upwards; shapes near an edge are repeated on the other side."""

    def __init__(self, size: int, ground: str):
        self.size = size
        self.image = Image.new('RGB', (size, size), ground)
        self.draw = ImageDraw.Draw(self.image)

    def shape(self, points: list[Point], fill: str, line: str | None = None, width: float = 0.004) -> None:
        for ox in (-1, 0, 1):
            for oy in (-1, 0, 1):
                p = [((x + ox) * self.size, (1 - y - oy) * self.size) for x, y in points]
                if max(a for a, _ in p) < 0 or min(a for a, _ in p) > self.size or max(b for _, b in p) < 0 or min(b for _, b in p) > self.size:
                    continue
                self.draw.polygon(p, fill=fill)
                if line:
                    self.draw.line([*p, p[0]], fill=line, width=max(1, round(width * self.size)), joint='curve')

    def stroke(self, points: list[Point], color: str, width: float) -> None:
        for ox in (-1, 0, 1):
            for oy in (-1, 0, 1):
                self.draw.line([((x + ox) * self.size, (1 - y - oy) * self.size) for x, y in points], fill=color, width=max(1, round(width * self.size)), joint='curve')

    def linear(self) -> np.ndarray:
        im = self.image.resize((N, N), Image.LANCZOS)
        return to_linear(np.asarray(im, np.float32) / 255)


def place(points: list[Point], x: float, y: float, scale: float = 1, turn: float = 0, mirror: bool = False) -> list[Point]:
    c, s = np.cos(turn), np.sin(turn)
    out = []
    for px, py in points:
        px = -px if mirror else px
        out.append((x + (px * c - py * s) * scale, y + (px * s + py * c) * scale))
    return out


COBALT, TURQUOISE, BOLE, GREEN, WHITE, INK = '#1f3f94', '#2f9fb3', '#b8371f', '#2f7a4d', '#f1f3ef', '#1a2650'


def tulip(c: Canvas, x: float, y: float, s: float, turn: float, fill: str = BOLE) -> None:
    side = bezier([(0, 0), (-0.32, 0.05), (-0.36, 0.45), (-0.2, 1.0), (-0.14, 0.7), (-0.05, 0.5), (0, 0.42)])
    mid = bezier([(0, 0), (-0.2, 0.2), (-0.14, 0.7), (0, 1.02), (0.14, 0.7), (0.2, 0.2), (0, 0)])
    for m in (False, True):
        c.shape(place(side, x, y, s, turn, m), fill, INK, 0.0022)
    c.shape(place(mid, x, y, s, turn), fill, INK, 0.0022)
    c.shape(place(bezier([(0, 0.1), (-0.07, 0.3), (-0.05, 0.55), (0, 0.75), (0.05, 0.55), (0.07, 0.3), (0, 0.1)]), x, y, s, turn), WHITE)


def carnation(c: Canvas, x: float, y: float, s: float, turn: float) -> None:
    fan = [(0.0, 0.0)]
    for i in range(37):
        a = np.pi * (0.14 + 0.72 * i / 36)
        r = 0.78 + 0.1 * (i % 4 in (1, 2)) - 0.08 * (i % 4 == 0)
        fan.append((float(np.cos(a)) * r, float(np.sin(a)) * r + 0.12))
    c.shape(place(fan, x, y, s, turn), BOLE, INK, 0.0022)
    for a in (-0.5, 0, 0.5):
        c.stroke(place([(0, 0.25), (np.sin(a) * 0.62, 0.12 + np.cos(a) * 0.62)], x, y, s, turn), WHITE, 0.0035)
    c.shape(place(bezier([(0, -0.12), (-0.24, 0.0), (-0.2, 0.2), (0, 0.34), (0.2, 0.2), (0.24, 0.0), (0, -0.12)]), x, y, s, turn), GREEN, INK, 0.0022)


def saz_leaf(c: Canvas, x: float, y: float, s: float, turn: float, mirror: bool, fill: str = COBALT) -> None:
    leaf = bezier([(0, 0), (-0.35, 0.3), (-0.3, 0.9), (0.25, 1.3), (0.02, 0.95), (0.12, 0.4), (0, 0)])
    c.shape(place(leaf, x, y, s, turn, mirror), fill, INK, 0.0022)
    c.stroke(place(bezier([(0, 0.08), (-0.13, 0.4), (-0.12, 0.8), (0.12, 1.12)]), x, y, s, turn, mirror), WHITE, 0.004)


def rosette(c: Canvas, x: float, y: float, s: float) -> None:
    for ring, petals, r, w, fill in ((0, 8, 1.0, 0.42, COBALT), (1, 8, 0.7, 0.34, TURQUOISE), (2, 6, 0.42, 0.24, BOLE)):
        for k in range(petals):
            a = 2 * np.pi * (k + 0.5 * (ring % 2)) / petals
            petal = bezier([(0, 0), (-w, 0.35), (-w, 0.8), (0, 1), (w, 0.8), (w, 0.35), (0, 0)])
            c.shape(place(petal, x, y, s * r, a), fill, WHITE, 0.0035)
    disc = [(np.cos(t) * 0.14, np.sin(t) * 0.14) for t in np.linspace(0, 2 * np.pi, 24)]
    c.shape(place(disc, x, y, s), WHITE, INK, 0.002)


def ogee(width: float, height: float) -> list[Point]:
    """Right half of a pointed medallion around the origin."""
    w, h = width / 2, height / 2
    return bezier([(0, -h), (w * 0.12, -h * 0.6), (w, -h * 0.44), (w, 0), (w, h * 0.44), (w * 0.12, h * 0.6), (0, h)])


def iznik() -> Layer:
    """Classical 16th-century repeat, 50 cm wide: ogee medallions with rosettes, tulips and carnations between saz leaves."""
    c = Canvas(2048, WHITE)
    for ox, oy in ((0.25, 0.25), (0.75, 0.25), (0.25, 0.75), (0.75, 0.75)):
        # Two interlaced lattices half a step apart fill the plane.
        for dx, dy in ((0, 0), (0.25, 0.25)):
            for m in (False, True):
                line = place(ogee(0.27, 0.5), ox + dx, oy + dy, 1, 0, m)
                c.stroke(line, INK, 0.0195)
                c.stroke(line, TURQUOISE, 0.015)
                c.stroke(line, WHITE, 0.002)
        for m in (False, True):
            side = -1 if m else 1
            c.stroke(place(bezier([(0, -0.17), (0.03, -0.12), (0.1, -0.1), (0.1, 0), (0.1, 0.09), (0.05, 0.12), (0, 0.17)]), ox, oy, 1, 0, m), GREEN, 0.0045)
            saz_leaf(c, ox + side * 0.012, oy + 0.085, 0.078, 0.35 * side, m)
            saz_leaf(c, ox + side * 0.012, oy - 0.085, 0.078, np.pi - 0.35 * side, not m)
            for sy in (-1, 1):
                rosette(c, ox + side * 0.088, oy + sy * 0.066, 0.021)
        rosette(c, ox, oy, 0.092)
        # Between the medallions: tulips up, carnation down.
        x, y = ox + 0.25, oy + 0.25
        for m in (False, True):
            side = -1 if m else 1
            c.stroke(bezier([(x, y - 0.02), (x + side * 0.05, y - 0.03), (x + side * 0.07, y + 0.0), (x + side * 0.068, y + 0.05)]), GREEN, 0.005)
            tulip(c, x + side * 0.068, y + 0.04, 0.066, -side * 0.12, COBALT)
            saz_leaf(c, x + side * 0.008, y - 0.03, 0.07, -side * 1.95, m, GREEN)
            tulip(c, x + side * 0.055, y - 0.09, 0.05, np.pi + side * 0.4, BOLE)
        c.stroke([(x, y - 0.14), (x, y + 0.06)], GREEN, 0.006)
        tulip(c, x, y + 0.03, 0.125, 0)
        carnation(c, x, y - 0.055, 0.095, np.pi)
        rosette(c, x, y - 0.008, 0.03)
    color = c.linear()
    rng = np.random.default_rng(1561)
    fx, fy = U * 4 % 1, V * 4 % 1
    cell = (np.floor(V * 4).astype(int), np.floor(U * 4).astype(int))
    edge = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)) / 4
    joint = 1 - step(0.0012, 0.0028, edge)
    tile = rng.uniform(0.93, 1.04, (4, 4))[cell]
    color = color * tile[..., None] * (1 + noise(rng, 3, 20)[..., None] * 0.02) * (1 - joint[..., None]) + rgb('#a39c8c') * joint[..., None]
    height = np.clip((1 - joint) * (0.75 + step(0.002, 0.01, edge) * 0.1) + noise(rng, 14) * 0.012, 0, 1)
    return finish(color, height, depth=6, rough=np.where(joint > 0.5, 1.0, 0.6), ao=0.6, tilt=rng.normal(0, 0.012, (4, 4, 2))[cell])


def carpet() -> Layer:
    """Wall-to-wall mosque carpet: tulips in an ogee lattice, tone on tone so the tint sets the colour."""
    c = Canvas(2048, '#8c8c8c')
    light, dark = '#e6e6e6', '#4c4c4c'
    for i in range(4):
        for j in range(2):
            for dx, dy in ((0, 0), (0.125, 0.25)):
                x, y = i / 4 + 0.125 + dx, j / 2 + 0.25 + dy
                for m in (False, True):
                    line = place(ogee(0.25, 0.5), x, y, 1, 0, m)
                    c.stroke(line, dark, 0.02)
                    c.stroke(line, light, 0.011)
                    c.shape(place(bezier([(0, 0), (-0.35, 0.3), (-0.3, 0.9), (0.25, 1.3), (0.02, 0.95), (0.12, 0.4), (0, 0)]), x, y - 0.1, 0.075, -0.5 if m else 0.5, m), light)
                c.stroke([(x, y - 0.12), (x, y)], light, 0.007)
                tulip(c, x, y - 0.02, 0.105, 0, light)
    rng = np.random.default_rng(99)
    pile = noise(rng, 1.1, 2.4)
    tone = c.linear()[..., :1] / 0.26
    color = (0.45 + 0.5 * np.minimum(tone, 2)) * (1 + pile[..., None] * 0.12 + noise(rng, 60)[..., None] * 0.03) * np.ones(3)
    return finish(color, np.clip(0.5 + pile * 0.16 + (tone[..., 0] > 1.5) * 0.12, 0, 1), depth=3, chroma=1, ao=0.7)


def _tesserae(design: np.ndarray, n: int, seed: int, wobble: float = 0.16) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.random.Generator]:
    """Cuts a picture into n x n slightly crooked stones: colour, solid mask, lean."""
    rng = np.random.default_rng(seed)
    jx, jy = noise(rng, 9) * wobble / n, noise(rng, 9) * wobble / n
    u, v = (U + jx) % 1, (V + jy) % 1
    cx, cy = np.floor(u * n).astype(int) % n, np.floor(v * n).astype(int) % n
    fx, fy = u * n % 1, v * n % 1
    solid = step(0.05, 0.15, np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)))
    at = ((np.arange(n) + 0.5) * N / n).astype(int)
    stones = design[np.ix_(at, at)]
    tone = np.exp(rng.normal(0, 0.16, (n, n)))[..., None] * (1 + rng.normal(0, 0.05, (n, n, 3)))
    return (stones * tone)[cy, cx], solid, rng.normal(0, 0.09, (n, n, 2))[cy, cx] * solid[..., None], rng


def mosaic() -> Layer:
    """Gold-ground wall mosaic: a net of roundels with crosses and rosettes, tesserae of 1.5 cm at 1 m per repeat."""
    c = Canvas(2048, '#c99a35')
    circle = lambda x, y, r: [(x + r * np.cos(t), y + r * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 64)]
    for x in (0.0, 0.5):
        for y in (0.0, 0.5):
            c.shape(circle(x, y, 0.235), '#7e1f1b')
            c.shape(circle(x, y, 0.212), '#e9dfc2')
            c.shape(circle(x, y, 0.19), '#1d3f7d')
            for k in range(8):
                a = k * np.pi / 4
                c.shape(place([(0, 0.03), (-0.035, 0.11), (0, 0.165), (0.035, 0.11)], x, y, 1, a), '#d8ab40' if k % 2 == 0 else '#3f8f86')
            c.shape(circle(x, y, 0.036), '#7e1f1b')
            c.shape(circle(x, y, 0.02), '#e9dfc2')
    for x, y in ((0.25, 0.25), (0.75, 0.25), (0.25, 0.75), (0.75, 0.75)):
        for k in range(4):
            c.shape(place([(0, 0.0), (-0.03, 0.055), (0, 0.1), (0.03, 0.055)], x, y, 1, k * np.pi / 2), '#2f6b57')
        c.shape(circle(x, y, 0.022), '#7e1f1b')
    color, solid, lean, rng = _tesserae(c.linear(), 64, 532)
    color = color * solid[..., None] + rgb('#9b8d74') * (1 - solid[..., None])
    return finish(color, solid * 0.7 + 0.1, depth=4, rough=np.where(solid > 0.5, 0.7, 1.0), ao=0.5, tilt=lean)


def stained_glass() -> Layer:
    """Revzen window: coloured glass behind a white plaster net of circles and drops."""
    c = Canvas(2048, '#efe7d6')
    circle = lambda x, y, r: [(x + r * np.cos(t), y + r * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 48)]
    colors = ['#c8301f', '#1f58b8', '#e0a21e', '#2a8a54']
    for i in range(4):
        for j in range(4):
            x, y = i / 4, j / 4
            c.shape(circle(x, y, 0.062), colors[(i + j) % 4])
            c.shape(circle(x, y, 0.03), '#efe7d6')
            c.shape(circle(x, y, 0.022), '#f2d26a')
            for k in range(4):
                c.shape(place(bezier([(0, 0.075), (-0.05, 0.1), (-0.045, 0.14), (0, 0.17), (0.045, 0.14), (0.05, 0.1), (0, 0.075)]), x, y, 1, k * np.pi / 2 + np.pi / 4), colors[(i + j + 1 + k % 2) % 4])
            for k in range(2):
                c.shape(place([(0, 0.078), (-0.022, 0.125), (0, 0.172), (0.022, 0.125)], x, y, 1, k * np.pi / 2), colors[(i + 2 * j + 2) % 4])
    color = c.linear()
    net = step(0.5, 0.6, color.min(-1))
    height = np.clip(blur(net, 2) * 0.8 + 0.1, 0, 1)
    return finish(color, height, depth=9, rough=np.where(net > 0.5, 1.0, 0.45), ao=0.7)


def kilim() -> Layer:
    """Flat-woven rug: stepped diamonds and hooks in madder red, indigo, ochre and natural white."""
    rng = np.random.default_rng(17)
    n = 96
    gx, gy = np.meshgrid(np.arange(n), np.arange(n))
    tones = [rgb(h) for h in ('#8f2a22', '#22365e', '#c98a33', '#e4d6b8', '#3d5a45', '#2a1d18')]
    cell = np.zeros((n, n), int)
    x, y = np.abs(gx % 48 - 23.5), np.abs(gy % 48 - 23.5)
    d = np.floor(x / 2) * 2 + np.floor(y / 2) * 2
    for limit, tone in ((48, 0), (42, 5), (40, 3), (36, 1), (28, 3), (26, 2), (20, 0), (12, 3), (9, 4), (4, 2)):
        cell[d < limit] = tone
    hook = (np.abs(d - 32) < 3) & ((gy // 3) % 3 == 0)
    cell[hook] = 2
    band = gy % 48 < 4
    cell[band] = np.where((gx[band] // 4) % 2 == 0, 3, 5)
    cy, cx = np.floor(V * n).astype(int), np.floor(U * n).astype(int)
    abrash = 1 + rng.normal(0, 0.05, n)[cy]
    weave = 0.5 + 0.5 * np.cos(2 * np.pi * V * n) * np.sign(np.cos(np.pi * U * n))
    color = np.array(tones)[cell[cy, cx]] * (abrash * (0.9 + weave * 0.12) * (1 + noise(rng, 1.5) * 0.08))[..., None]
    return finish(color, 0.4 + weave * 0.4, depth=2.2, rough=1.0, ao=0.5)
