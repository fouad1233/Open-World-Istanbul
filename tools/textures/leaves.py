"""Leaf layers: single leaves cut out of CC0 scans (or drawn) are scattered over a seamless card with an opacity mask."""
from __future__ import annotations

import numpy as np
from scipy import ndimage

from fetch import open_source
from process import LUMA, SIZE, Layer, blur, fit

N = 1024


class Sprite:
    """One leaf: colour, normal xy and opacity, stem at the bottom."""

    def __init__(self, color: np.ndarray, normal: np.ndarray, alpha: np.ndarray):
        self.color, self.normal, self.alpha = color, normal, alpha


def cut(source: str, turn: float = 0, minimum: int = 4000) -> list[Sprite]:
    m = open_source(source)
    if turn:
        m = {k: np.rot90(v, int(turn)).copy() for k, v in m.items()}
        if int(turn) % 4 == 1:
            m['normal'] = np.stack([1 - m['normal'][..., 1], m['normal'][..., 0], m['normal'][..., 2]], -1)
        elif int(turn) % 4 == 3:
            m['normal'] = np.stack([m['normal'][..., 1], 1 - m['normal'][..., 0], m['normal'][..., 2]], -1)
    labels, _ = ndimage.label(m['opacity'] > 0.4)
    out = []
    for i, box in enumerate(ndimage.find_objects(labels), 1):
        if (labels[box] == i).sum() < minimum:
            continue
        out.append(Sprite(m['color'][box], m['normal'][box][..., :2] * 2 - 1, m['opacity'][box] * (labels[box] == i)))
    if not out:
        raise ValueError(f'{source}: no leaf larger than {minimum} px')
    return out


class Card:
    """Paints sprites back to front with wrap-around. Lower leaves end up darker, as inside a crown."""

    def __init__(self, seed: int):
        self.rng = np.random.default_rng(seed)
        self.color = np.zeros((N, N, 3), np.float32)
        self.normal = np.zeros((N, N, 2), np.float32)
        self.alpha = np.zeros((N, N), np.float32)
        self.depth = np.zeros((N, N), np.float32)

    def stamp(self, s: Sprite, x: float, y: float, length: float, angle: float, level: float, shade: float = 1) -> None:
        """`x, y`: centre in pixels, `length`: height of the sprite in pixels, `angle`: radians, + turns left, `level`: 0 deep .. 1 on top."""
        k = length / s.alpha.shape[0]
        side = int(np.ceil(np.hypot(*s.alpha.shape) * k)) + 2
        yy, xx = np.mgrid[0:side, 0:side] - side / 2 + 0.5
        c, q = np.cos(angle), np.sin(angle)
        at = [(xx * q + yy * c) / k + s.alpha.shape[0] / 2, (xx * c - yy * q) / k + s.alpha.shape[1] / 2]
        order = 1
        pick = lambda a: ndimage.map_coordinates(a, at, order=1, mode='constant')
        soft = max(0.0, 0.42 / k - 0.42)
        a = pick(ndimage.gaussian_filter(s.alpha, soft) if soft else s.alpha)
        color = np.stack([pick(ndimage.gaussian_filter(s.color[..., i], soft) if soft else s.color[..., i]) for i in range(3)], -1)
        nx, ny = pick(s.normal[..., 0]), pick(s.normal[..., 1])
        lean = self.rng.normal(0, 0.22, 2)
        normal = np.stack([nx * c - ny * q + lean[0], nx * q + ny * c + lean[1]], -1)
        rows, cols = (np.arange(side) + int(y - side / 2)) % N, (np.arange(side) + int(x - side / 2)) % N
        where = np.ix_(rows, cols)
        w = np.clip(a * 1.6 - 0.3, 0, 1)[..., None]
        self.color[where] = self.color[where] * (1 - w) + color * shade * w
        self.normal[where] = self.normal[where] * (1 - w) + normal * w
        self.depth[where] = self.depth[where] * (1 - w[..., 0]) + level * w[..., 0]
        self.alpha[where] = np.maximum(self.alpha[where], a)

    def scatter(self, sprites: list[Sprite], count: int, length: tuple[float, float], tilt: float = np.pi, clump: float = 0) -> None:
        """`tilt`: how far leaves may turn from upright. `clump` > 0 gathers them, which leaves gaps to see through."""
        field = blur(self.rng.standard_normal((N, N)).astype(np.float32), 34)
        field /= field.std()
        for i in range(count):
            level = i / count
            for _ in range(12):
                x, y = self.rng.random(2) * N
                if clump == 0 or field[int(y), int(x)] > self.rng.normal(-0.2, 0.5) * clump:
                    break
            else:
                continue
            s = sprites[self.rng.integers(len(sprites))]
            self.stamp(s, x, y, self.rng.uniform(*length), self.rng.uniform(-tilt, tilt), level, self.rng.uniform(0.82, 1.15))

    def layer(self, chroma: float = 0.6, rough: float = 0.9, opaque: bool = False) -> Layer:
        solid = self.alpha > 0.5
        mean = self.color[solid].mean(0)
        ratio = self.color / np.maximum(mean, 1e-4)
        grey = (ratio @ LUMA)[..., None]
        ratio = grey + (ratio - grey) * chroma
        inner = 0.45 + 0.65 * self.depth
        ratio = ratio * inner[..., None]
        ratio /= ratio[solid].mean(0)
        # What lies under the holes shows in the small mips: keep it leaf-coloured.
        spread = (blur(np.where(solid[..., None], ratio, 0), 12) + 0.016) / (blur(solid.astype(np.float32), 12) + 0.02)[..., None]
        ratio = np.where(solid[..., None], ratio, spread if not opaque else spread * 0.22)
        height = np.clip(self.alpha, 0, 1) if not opaque else np.where(solid, 0.4 + self.depth * 0.6, 0.1)
        return {
            'albedo': fit(ratio.astype(np.float32)), 'rough': np.full((SIZE, SIZE), rough, np.float32), 'normal': fit(np.clip(self.normal * (1 if opaque else 0.9), -1, 1)),
            'ao': fit(np.clip(0.35 + self.depth * 0.75, 0, 1) if not opaque else np.where(solid, np.clip(0.3 + self.depth * 0.8, 0, 1), 0.25)),
            'height': fit(height.astype(np.float32)),
        }


def painted(shade: np.ndarray, normal: np.ndarray, alpha: np.ndarray, tone: tuple[float, float, float] = (1, 1, 1)) -> Sprite:
    return Sprite((shade[..., None] * np.array(tone, np.float32)).astype(np.float32), normal.astype(np.float32), alpha.astype(np.float32))


def strokes(size: tuple[int, int], lines: list[tuple[float, float, float, float, float, float]], tone: tuple[float, float, float]) -> Sprite:
    """Tapered round strokes (x0, y0, x1, y1, width, brightness) in pixels, y down: needles, blades, leaflets."""
    h, w = size
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    shade, alpha, normal = np.zeros((h, w)), np.zeros((h, w)), np.zeros((h, w, 2))
    for x0, y0, x1, y1, width, bright in lines:
        dx, dy = x1 - x0, y1 - y0
        length = max(np.hypot(dx, dy), 1e-3)
        t = np.clip(((xx - x0) * dx + (yy - y0) * dy) / length ** 2, 0, 1)
        off = ((xx - x0) * dy - (yy - y0) * dx) / length
        gap = np.hypot(xx - x0 - t * dx, yy - y0 - t * dy)
        r = width / 2 * np.sqrt(np.clip(1.02 - t, 0, 1)) * np.clip(t * 6 + 0.45, 0, 1)
        a = np.clip(r - gap + 0.5, 0, 1)
        across = np.clip(off / np.maximum(r, 0.5), -1, 1)
        shade = np.where(a > 0.3, bright * (0.78 + 0.32 * t), shade)
        normal[a > 0.3] = np.stack([across * dy / length, across * dx / length], -1)[a > 0.3] * 0.6
        alpha = np.maximum(alpha, a)
    return painted(shade, normal, alpha, tone)


def broad() -> Layer:
    c = Card(1)
    c.scatter(cut('acg:LeafSet024'), 760, (46, 74), clump=0.55)
    return c.layer()


def plane_tree() -> Layer:
    c = Card(2)
    c.scatter(cut('acg:LeafSet010'), 290, (80, 140), clump=0.6)
    return c.layer(chroma=0.5)


def ivy() -> Layer:
    c = Card(3)
    c.scatter(cut('acg:LeafSet017'), 620, (62, 100), tilt=1.0)
    return c.layer(chroma=0.5, rough=0.8)


def cypress() -> Layer:
    c = Card(4)
    # The scan shows the sprays lying down; they grow upwards.
    c.scatter(cut('acg:LeafSet019', turn=3), 190, (190, 330), tilt=0.45)
    return c.layer(chroma=0.5)


def hedge() -> Layer:
    c = Card(5)
    c.scatter(cut('acg:LeafSet024') + cut('acg:LeafSet001'), 1900, (38, 60))
    return c.layer(opaque=True)


def pine() -> Layer:
    rng = np.random.default_rng(6)
    tufts = []
    for _ in range(6):
        lines = [(100, 235, 100, 70, 7, 0.55)]
        for k in range(110):
            y = rng.uniform(60, 225)
            a = rng.uniform(-1.15, 1.15)
            n = rng.uniform(60, 95)
            lines.append((100, y, 100 + np.sin(a) * n, y - np.cos(a) * n, 2.7, rng.uniform(0.7, 1.3)))
        tufts.append(strokes((240, 200), lines, (0.8, 1.0, 0.62)))
    c = Card(6)
    c.scatter(tufts, 150, (190, 260), tilt=0.9, clump=0.8)
    return c.layer(chroma=0.6)


def blossom() -> Layer:
    """Clusters of small flowers straight on the twigs, as on a Judas tree in April. White, so the tint gives the kind."""
    rng = np.random.default_rng(8)
    flowers = []
    for _ in range(8):
        n = 72
        yy, xx = np.mgrid[0:n, 0:n] / n * 2 - 1
        a, r = np.arctan2(yy, xx) + rng.random() * 6, np.hypot(xx, yy)
        lobe = 0.58 + 0.34 * np.abs(np.cos(2.5 * a)) ** 0.7
        alpha = np.clip((lobe - r) * 14, 0, 1)
        shade = 0.7 + 0.5 * np.clip(r / lobe, 0, 1) - 0.35 * np.exp(-(r / 0.16) ** 2)
        normal = np.stack([xx, -yy], -1) * 0.7
        flowers.append(painted(shade, normal, alpha, (1.0, rng.uniform(0.86, 1.0), rng.uniform(0.95, 1.05))))
    twig = strokes((300, 60), [(30, 298, 30 + d * 0.6, 4, 7, 0.32) for d in (-14, 10)], (0.6, 0.5, 0.5))
    c = Card(8)
    for _ in range(58):
        x, y, a = *(c.rng.random(2) * N), c.rng.uniform(-0.9, 0.9)
        c.stamp(twig, x, y, 300, a, 0.35)
        for _ in range(34):
            t = c.rng.uniform(-0.5, 0.5) * 290
            c.stamp(flowers[c.rng.integers(8)], x - np.sin(a) * t + c.rng.normal(0, 17), y - np.cos(a) * t + c.rng.normal(0, 17), c.rng.uniform(24, 38), c.rng.random() * 6, c.rng.uniform(0.4, 1), c.rng.uniform(0.85, 1.1))
    return c.layer(chroma=0.9)


def palm() -> Layer:
    """A frond that runs on upwards: the rib in the middle of the card, leaflets to both sides."""
    rng = np.random.default_rng(9)
    lines = []
    for side in (-1, 1):
        for k in range(-6, 30):
            y = 1024 - k * 40 + rng.normal(0, 5) + side * 8
            n = rng.uniform(400, 480)
            lines.append((512, y, 512 + side * n, y - n * rng.uniform(0.42, 0.62), 25, rng.uniform(0.8, 1.2)))
    lines += [(512, 1100, 512, -400, 26, 0.95)]
    s = strokes((1024, 1024), lines, (0.85, 1.0, 0.5))
    c = Card(9)
    c.color, c.normal, c.alpha = s.color.copy(), s.normal.copy(), s.alpha.copy()
    c.depth[:] = 0.8
    return c.layer(chroma=0.8, rough=0.7)


def grass_blades() -> Layer:
    """Tuft of grass that stands on the lower edge; the upper edge stays empty."""
    rng = np.random.default_rng(10)
    c = Card(10)
    for i in range(210):
        x, h = rng.random() * N, rng.uniform(0.35, 0.93) * N * (1 - 0.45 * (i / 210) ** 2)
        bend = rng.normal(0, 0.22) * h
        w = rng.uniform(13, 22)
        side = int(abs(bend) + w * 2 + 8)
        x0 = side - w if bend < 0 else w
        mid = (x0 + bend * 0.32, h * 0.42)
        s = strokes((int(h), side), [(x0, h, *mid, w, 0.75), (mid[0], mid[1] + 6, x0 + bend, 3, w * 0.95, 1.1)], (rng.uniform(0.75, 1.1), 1.0, rng.uniform(0.4, 0.6)))
        rows = np.arange(int(h)) + N - int(h)
        cols = (np.arange(side) + int(x)) % N
        where = np.ix_(rows, cols)
        a = np.clip(s.alpha * 1.6 - 0.3, 0, 1)[..., None]
        foot = np.linspace(1.05, 0.42, int(h))[:, None, None]
        c.color[where] = c.color[where] * (1 - a) + s.color * foot * a * rng.uniform(0.85, 1.15)
        c.normal[where] = c.normal[where] * (1 - a) + s.normal * a
        c.alpha[where] = np.maximum(c.alpha[where], s.alpha)
        c.depth[where] = c.depth[where] * (1 - a[..., 0]) + (0.55 + 0.45 * i / 210) * a[..., 0]
    # Nothing may wrap from the top to the ground.
    c.alpha[:24] = 0
    return c.layer(chroma=0.7, rough=0.85)
