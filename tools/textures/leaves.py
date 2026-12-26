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
        lean = self.rng.normal(0, 0.34, 2)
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
        inner = 0.36 + 0.78 * self.depth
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


#: Half a twig in pixels: eight of them, standing on their foot, fill the seamless card like the squares of a turned chessboard.
HALF = N // 4
TWIGS = [(x, y) for i in range(2) for j in range(2) for x, y in ((HALF + i * 2 * HALF, HALF + j * 2 * HALF), (i * 2 * HALF, j * 2 * HALF))]


def line(c: Card, x0: float, y0: float, x1: float, y1: float, width: float, bright: float, tone: tuple[float, float, float], level: float) -> None:
    """One tapered stroke in pixels of the card, y down, with wrap-around."""
    m = int(width) + 3
    left, top = int(np.floor(min(x0, x1))) - m, int(np.floor(min(y0, y1))) - m
    w, h = int(abs(x1 - x0)) + 2 * m + 2, int(abs(y1 - y0)) + 2 * m + 2
    s = strokes((h, w), [(x0 - left, y0 - top, x1 - left, y1 - top, width, bright)], tone)
    where = np.ix_((np.arange(h) + top) % N, (np.arange(w) + left) % N)
    a = np.clip(s.alpha * 1.6 - 0.3, 0, 1)[..., None]
    c.color[where] = c.color[where] * (1 - a) + s.color * a
    c.normal[where] = c.normal[where] * (1 - a) + s.normal * a
    c.depth[where] = c.depth[where] * (1 - a[..., 0]) + level * a[..., 0]
    c.alpha[where] = np.maximum(c.alpha[where], s.alpha)


def inside(dx: float, dy: float, room: float = 0.97) -> bool:
    """Whether a point, relative to the middle of a twig, lies in its diamond."""
    return abs(dx) + abs(dy) < HALF * room


def twigs(c: Card, sprites: list[Sprite], count: int, length: tuple[float, float], spread: float, wood: tuple[float, float, float], limbs: int = 8) -> None:
    """
    Draws the eight twigs: a stem with side shoots and leaves that hang on them. No leaf crosses the edge of its diamond, so a
    kite of two triangles shows a whole twig with the outline of its leaves and wastes no pixels on empty corners.
    """
    rng = c.rng
    for cx, cy in TWIGS:
        shoots = [(0.0, HALF * 0.98, rng.normal(0, 0.05), HALF * 1.7)]
        for k in range(limbs):
            t, side = (k + 0.6) / limbs, 1 if k % 2 else -1
            y = HALF * (0.8 - 1.45 * t)
            a, n = -side * rng.uniform(0.65, 1.05), (HALF - abs(y)) * rng.uniform(0.85, 1.1)
            while not inside(np.sin(a) * n, y - np.cos(a) * n, 0.84):
                n *= 0.94
            shoots.append((0.0, y, a, n))
        for x, y, a, n in shoots:
            line(c, cx + x, cy + y, cx + x - np.sin(a) * n, cy + y - np.cos(a) * n, 7 if n > HALF else 4.5, 0.55, wood, 0.25)
        weights = np.array([s[3] for s in shoots])
        weights[0] *= 0.6
        weights /= weights.sum()
        for i in range(count):
            # Of a few places the emptiest: leaves hang beside each other and turn to the light, they do not pile up.
            best, choice = 2.0, None
            for _ in range(7):
                x, y, a, n = shoots[rng.choice(len(shoots), p=weights)]
                t = rng.uniform(0.2, 1) ** 0.6 * n
                turn, size = a + rng.choice([-1, 1]) * rng.uniform(0.1, spread), rng.uniform(*length)
                fx, fy = x - np.sin(a) * t, y - np.cos(a) * t
                tx, ty = fx - np.sin(turn) * size, fy - np.cos(turn) * size
                # The flanks of the leaf must stay inside as well.
                wide = size * 0.3
                if inside(tx, ty) and inside((fx + tx) / 2 + np.cos(turn) * wide, (fy + ty) / 2 - np.sin(turn) * wide) and inside((fx + tx) / 2 - np.cos(turn) * wide, (fy + ty) / 2 + np.sin(turn) * wide):
                    px, py, r = int(cx + (fx + tx) / 2), int(cy + (fy + ty) / 2), max(2, int(size * 0.3))
                    full = c.alpha[np.ix_(np.arange(py - r, py + r + 1, 3) % N, np.arange(px - r, px + r + 1, 3) % N)].mean()
                    if full < best:
                        best, choice = full, (cx + (fx + tx) / 2, cy + (fy + ty) / 2, size, turn)
            if choice:
                c.stamp(sprites[rng.integers(len(sprites))], *choice, i / count, rng.uniform(0.72, 1.24))


def broad() -> Layer:
    c = Card(1)
    twigs(c, cut('acg:LeafSet024'), 112, (30, 52), 0.95, (0.3, 0.3, 0.1))
    return c.layer()


def plane_tree() -> Layer:
    c = Card(2)
    twigs(c, cut('acg:LeafSet010'), 60, (48, 86), 1.0, (0.36, 0.36, 0.1), limbs=6)
    return c.layer(chroma=0.5)


def ivy() -> Layer:
    c = Card(3)
    twigs(c, cut('acg:LeafSet017'), 105, (50, 84), 1.2, (0.3, 0.3, 0.12))
    return c.layer(chroma=0.5, rough=0.8)


def cypress() -> Layer:
    c = Card(4)
    # The scan shows the sprays lying down; they grow upwards.
    twigs(c, cut('acg:LeafSet019', turn=3), 52, (90, 170), 0.45, (0.26, 0.28, 0.1), limbs=6)
    return c.layer(chroma=0.5)


def hedge() -> Layer:
    c = Card(5)
    c.scatter(cut('acg:LeafSet024') + cut('acg:LeafSet001'), 1900, (38, 60))
    return c.layer(opaque=True)


def pine() -> Layer:
    """Brushes of long needles at the ends of short shoots."""
    rng = np.random.default_rng(6)
    tufts = []
    for _ in range(8):
        lines = [(75, 148, 75, 80, 6, 0.5)]
        for _ in range(64):
            a, n, y = rng.normal(0, 0.62), rng.uniform(52, 80), rng.uniform(78, 128)
            lines.append((75, y, 75 + np.sin(a) * n, y - np.cos(a) * n, 2.7, rng.uniform(0.65, 1.35)))
        tufts.append(strokes((150, 150), lines, (0.8, 1.0, 0.62)))
    c = Card(6)
    twigs(c, tufts, 66, (84, 128), 0.85, (0.55, 0.4, 0.28), limbs=6)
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
    c = Card(8)
    twigs(c, flowers, 300, (17, 31), 1.4, (0.5, 0.4, 0.4), limbs=9)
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
    """
    Four tufts, each on the lower edge of its quarter and thinner towards the sides, so nothing ever ends in a straight cut.
    Lower row: lawn, lawn with clover. Upper row: tall grass with ears, meadow flowers whose heads stand in the upper 40 %.
    """
    rng = np.random.default_rng(10)
    c = Card(10)
    half = N // 2
    lean = lambda: rng.normal(0, 0.2)

    def blade(x: float, foot: float, h: float, bend: float, w: float, level: float, tone: tuple[float, float, float]) -> tuple[float, float]:
        mid = (x + bend * h * 0.3, foot - h * 0.52)
        tip = (x + bend * h, foot - h * (1 - 0.22 * abs(bend)))
        line(c, x, foot, *mid, w, 0.6, tone, level)
        line(c, mid[0], mid[1] + w * 0.5, *tip, w * 0.92, 1.05, tone, level)
        return tip

    for column, row in ((0, 1), (1, 1), (0, 0), (1, 0)):
        x0, foot = column * half + half / 2, (row + 1) * half - 1
        tall, flower = row == 0 and column == 0, row == 0 and column == 1
        n = 44 if tall else 30 if flower else 78
        for i in range(n):
            u = float(np.clip(rng.normal(0, 0.4), -1, 1))
            top = (0.9 if tall else 0.5 if flower else 0.86) * (1 - 0.5 * u * u) * rng.uniform(0.55, 1) * (1 - 0.35 * (i / n) ** 2)
            tone = (rng.uniform(0.72, 1.15), 1.0, rng.uniform(0.4, 0.62))
            tip = blade(x0 + u * half * 0.3, foot, half * top, u * 0.42 + lean(), rng.uniform(7, 12), 0.4 + 0.6 * i / n, tone)
            if tall and i % 4 == 0:
                for k in range(7):
                    line(c, tip[0] + (k % 2 * 2 - 1) * 4, tip[1] + 6 + k * 7, tip[0] + (k % 2 * 2 - 1) * 9, tip[1] - 6 + k * 7, 8, 1.25, (1.25, 1.05, 0.62), 1)
        if column == 1 and row == 1:
            # Three round leaves on every stalk.
            for _ in range(17):
                x, y, r = x0 + rng.normal(0, 0.17) * half, foot - rng.uniform(0.12, 0.5) * half, rng.uniform(13, 19)
                line(c, x, foot, x, y, 4, 0.6, (0.8, 1.0, 0.55), 0.7)
                for k in range(3):
                    a = k * 2.094 + rng.uniform(-0.3, 0.3)
                    q = np.array([np.cos(a), np.sin(a)]) * r * 0.8
                    line(c, x + q[0] * 0.35, y + q[1] * 0.35, x + q[0] * 1.2, y + q[1] * 1.2, r * 1.5, rng.uniform(0.85, 1.15), (0.72, 1.0, 0.6), 1)
        if flower:
            for _ in range(9):
                x, y, r = x0 + rng.normal(0, 0.2) * half, foot - rng.uniform(0.66, 0.88) * half, rng.uniform(17, 24)
                line(c, x0 + (x - x0) * 0.4, foot, x, y, 5, 0.7, (0.8, 1.0, 0.5), 0.8)
                for k in range(8):
                    a = k * np.pi / 4
                    line(c, x, y, x + np.cos(a) * r, y + np.sin(a) * r * 0.62, 11, 1.6, (1, 1, 1), 1)
                line(c, x - 5, y, x + 5, y - 1, 11, 0.9, (1.2, 0.95, 0.3), 1)
        # Nothing may wrap to the ground of the tuft above.
        c.alpha[row * half:row * half + 14, column * half:(column + 1) * half] = 0
    return c.layer(chroma=0.7, rough=0.85)
