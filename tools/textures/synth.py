"""Generated layers: masonry, sheet metal, glazing, mosaics. Everything is drawn at twice the final size and wraps."""
from __future__ import annotations

import numpy as np

from fetch import open_source, to_linear
from process import Layer, blur, fit, normal_from_height, occlusion, stretch, tintable

N = 1024
#: Pixel centres, 0..1; v runs downwards like the rows of a picture.
U, V = np.meshgrid((np.arange(N) + 0.5) / N, (np.arange(N) + 0.5) / N)


def rgb(code: str) -> np.ndarray:
    return to_linear(np.array([int(code[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255)


def noise(rng: np.random.Generator, *sigmas: float, aspect: float = 1) -> np.ndarray:
    """Sum of blurred white noise, mean 0, deviation 1. `aspect` > 1 stretches it downwards into streaks."""
    out = np.zeros((N, N), np.float32)
    for k, s in enumerate(sigmas):
        a = rng.standard_normal((N, N)).astype(np.float32)
        a = np.fft.irfft2(np.fft.rfft2(a) * _low_pass(s, s * aspect), s=(N, N))
        out += a / max(a.std(), 1e-6) / (1 + k * 0.7)
    return (out - out.mean()) / out.std()


def _low_pass(sx: float, sy: float) -> np.ndarray:
    fy, fx = np.fft.fftfreq(N)[:, None], np.fft.rfftfreq(N)[None]
    return np.exp(-2 * np.pi ** 2 * ((fx * sx) ** 2 + (fy * sy) ** 2))


def step(lo: float, hi: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def finish(albedo: np.ndarray, height: np.ndarray, *, depth: float, rough: np.ndarray | float = 1.0, chroma: float | None = None,
           contrast: float = 1, ao: float = 1, tilt: np.ndarray | None = None) -> Layer:
    """`depth`: relief in pixels of the double-size drawing. `chroma` None keeps the colours instead of making them tintable."""
    normal = normal_from_height(height, depth)
    if tilt is not None:
        normal = normal + tilt
    return {
        'albedo': fit(albedo) if chroma is None else tintable(fit(albedo), chroma, contrast, 0),
        'rough': fit(np.broadcast_to(np.asarray(rough, np.float32), (N, N)).copy()),
        'normal': fit(normal), 'ao': fit(occlusion(height, ao)), 'height': fit(np.clip(height, 0, 1)),
    }


class Blocks:
    """Courses of rectangular blocks. `inside` is the distance to the joint in tile units, `key` one number per block."""

    def __init__(self, rng: np.random.Generator, courses: list[tuple[float, float, float]], joint: float, jitter: float = 0.0, regular: bool = False):
        """`courses`: (height share, block length share, tag). Heights are normalised to fill the tile."""
        self.inside = np.zeros((N, N), np.float32)
        self.key = np.zeros((N, N), np.float32)
        self.tag = np.zeros((N, N), np.float32)
        total, y = sum(c[0] for c in courses), 0.0
        wave = noise(rng, 14) * jitter
        for index, (h, length, tag) in enumerate(courses):
            y1 = y + h / total
            rows = (V >= y) & (V < y1)
            count = max(1, round(1 / length))
            cuts = np.arange(count) / count + (0.0 if regular else rng.uniform(-0.22, 0.22, count) / count)
            cuts -= cuts[0]
            offset = (index % 2) * 0.5 / count if regular else rng.random()
            u = (U[rows] + offset + wave[rows]) % 1
            cell = np.searchsorted(cuts, u, side='right') - 1
            left, right = cuts[cell], np.append(cuts, 1.0)[cell + 1]
            v = V[rows] + wave[rows] * 0.6
            self.inside[rows] = np.minimum(np.minimum(u - left, right - u), np.minimum(v - y, y1 - v)) - joint / 2
            keys = rng.random(count)
            self.key[rows] = keys[cell]
            self.tag[rows] = tag
            y = y1


def grain(source: str, contrast: float = 1) -> np.ndarray:
    """Fine structure of a photograph as a tintable picture of size N."""
    return tintable(fit(open_source(source)['color'], N), 0.5, contrast, 0.8)


def byzantine() -> Layer:
    """Opus mixtum of the land walls: bands of flat brick with mortar as thick as the brick, between courses of small ashlar."""
    rng = np.random.default_rng(1453)
    band = [(0.2, 0.13, 0.0)] * 5 + [(0.092, 0.12, 1.0)] * 5
    b = Blocks(rng, band * 2, 0.008, jitter=0.0016)
    brick = b.tag > 0.5
    chips = noise(rng, 3, 9) * 0.0016 + np.maximum(noise(rng, 22) - 1.1, 0) * 0.006
    # Brick joints are far thicker than those of the stone.
    d = b.inside - np.where(brick, 0.0025 + chips * 0.35, chips)
    solid = step(0, 0.004, d)
    fine, stone_grain = noise(rng, 1, 3), grain('acg:Bricks084')
    tone = (b.key - 0.5)[..., None]
    stone = rgb('#b3a78e') * (1 + tone * 0.75) * stone_grain
    clay = rgb('#a4583c') * (1 + tone * 0.6) * np.where(b.key[..., None] > 0.82, 0.62, 1) * (1 + fine[..., None] * 0.07)
    mortar = rgb('#b9a98f') * (1 + fine[..., None] * 0.06 + noise(rng, 30)[..., None] * 0.06)
    color = mortar * (1 - solid[..., None]) + np.where(brick[..., None], clay, stone) * solid[..., None]
    soot = step(0.2, 2.2, noise(rng, 40, 12))[..., None]
    color = color * (1 - 0.35 * soot)
    height = solid * (0.62 + 0.2 * b.key + noise(rng, 5, 2) * 0.035) + (1 - solid) * (0.3 + noise(rng, 3) * 0.05)
    return finish(color, height, depth=16, chroma=0.9)


def lead_sheet() -> Layer:
    """Dome lead: sheets of 60 x 150 cm with rolled seams along the slope and overlaps that alternate from bay to bay."""
    rng = np.random.default_rng(7)
    bays = 5
    x = U * bays
    bay = np.floor(x).astype(int)
    fx = x - bay
    y = (V * 2 + (bay % 2) * 0.5) % 2
    sheet = np.floor(y)
    fy = y - sheet
    key = np.random.default_rng(11).random((bays, 2))[bay, sheet.astype(int)]
    seam = np.exp(-(np.minimum(fx, 1 - fx) * 3 / bays / 0.018) ** 2)
    # Water runs down the picture: a sheet lies over the one below it, so its lower edge stands proud.
    lap = step(0.985, 0.998, fy) * (1 - step(0.998, 1.0, fy)) + fy * 0.25
    dents = noise(rng, 18, 40) * 0.05
    height = np.clip(0.25 + seam * 0.6 + lap * 0.12 + dents, 0, 1)
    streak = noise(rng, 5, 2, aspect=14)
    bloom = step(0.1, 1.8, noise(rng, 24, 7) + streak * 0.6)
    shade = 0.9 + (key - 0.5) * 0.3 + bloom * 0.35 - step(0.5, 2, streak) * 0.16 - np.exp(-(fy * 40) ** 2) * 0.2
    shade = shade * (1 - 0.22 * np.exp(-((np.minimum(fx, 1 - fx) * 3 / bays - 0.03) / 0.018) ** 2))
    color = shade[..., None] * (1 + np.array([-0.03, 0, 0.03]) * bloom[..., None])
    return finish(color, height, depth=22, chroma=1, rough=np.clip(0.75 + bloom * 0.25 - seam * 0.1, 0, 1), ao=0.7)


def copper_patina() -> Layer:
    """Verdigris over brown copper: pale where rain runs, dark in the shelter of the seams."""
    rng = np.random.default_rng(23)
    streak = noise(rng, 4, 11, aspect=12)
    spots = noise(rng, 3, 9, 30)
    green = step(-2.4, -0.5, streak * 0.7 + spots * 0.7)
    pale = step(0.6, 2.2, streak + spots * 0.4)
    color = rgb('#5d5140') * (1 - green[..., None]) + rgb('#5f9a84') * green[..., None]
    color = color * (1 - 0.45 * pale[..., None]) + rgb('#9cc7b4') * 0.45 * pale[..., None]
    fx = (U * 5) % 1
    seam = np.exp(-(np.minimum(fx, 1 - fx) * 3 / 5 / 0.014) ** 2)
    color *= (1 - 0.3 * np.exp(-(np.minimum(fx, 1 - fx) * 3 / 5 / 0.03) ** 2))[..., None]
    height = np.clip(0.3 + seam * 0.5 + noise(rng, 2, 6) * 0.03 + noise(rng, 30) * 0.05, 0, 1)
    return finish(color, height, depth=14, chroma=0.8, rough=np.clip(0.8 + green * 0.2, 0, 1), ao=0.6)


def slabs(source: str, courses: list[tuple[float, float, float]], seed: int, joint: float, depth: float, joint_color: float, contrast: float = 1) -> Layer:
    """Sawn stone slabs: the photograph gives the stone, every slab shows another part of it."""
    rng = np.random.default_rng(seed)
    b = Blocks(rng, courses, joint)
    stone = grain(source, contrast)
    shift = (b.key * 7919).astype(int)
    rows, cols = np.indices((N, N))
    stone = stone[(rows + shift * 131) % N, (cols + shift * 57) % N]
    solid = step(0, 0.0025, b.inside)[..., None]
    color = stone * (0.88 + b.key[..., None] * 0.24) * solid + joint_color * (1 - solid)
    height = np.clip(solid[..., 0] * (0.8 + b.key * 0.12) + noise(rng, 1.2) * 0.012, 0, 1)
    return finish(color, height, depth=depth, chroma=0.8, rough=1 - 0.1 * solid[..., 0], ao=0.8)


def granite_slab() -> Layer:
    return slabs('acg:Granite005A', [(1, 0.3, 0), (0.8, 0.45, 0), (1, 0.36, 0), (1.2, 0.3, 0)], 3, 0.003, 7, 0.42)


def travertine() -> Layer:
    return slabs('acg:Travertine001', [(1, 0.5, 0), (1, 0.5, 0), (1, 0.5, 0), (1, 0.5, 0)], 5, 0.003, 7, 0.45)


def facade_mosaic() -> Layer:
    """2 cm glass tiles that cover thousands of apartment blocks of the 1960s to 1980s ("BTB")."""
    rng = np.random.default_rng(1970)
    n = 30
    cx, cy = np.floor(U * n).astype(int), np.floor(V * n).astype(int)
    fx, fy = U * n % 1, V * n % 1
    inside = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy))
    solid = step(0.045, 0.12, inside)
    pick = rng.random((n, n))
    tone = np.where(pick > 0.93, 0.7, np.where(pick < 0.12, 1.25, 1)) * rng.uniform(0.9, 1.1, (n, n))
    hue = rng.normal(0, 0.05, (n, n, 3))
    lost = rng.random((n, n)) > 0.996
    tile = (tone[cy, cx][..., None] * (1 + hue[cy, cx])) * (1 + noise(rng, 2)[..., None] * 0.03)
    color = tile * solid[..., None] + 0.62 * (1 - solid[..., None])
    gone = lost[cy, cx]
    color[gone] = 0.5
    height = np.where(gone, 0.15, solid * (0.7 + step(0.05, 0.3, inside) * 0.15) + (1 - solid) * 0.3)
    lean = rng.normal(0, 0.05, (n, n, 2))[cy, cx] * solid[..., None]
    return finish(color, height, depth=5, chroma=0.9, rough=np.where(solid > 0.5, 0.75, 1.0), ao=0.6, tilt=lean)


def curtain_wall() -> Layer:
    """Office glazing, 4 x 2 panels of 1.5 x 3 m: vision glass above a dark spandrel. Height 1 marks what lights up at night."""
    rng = np.random.default_rng(34)
    cols, rows = 4, 2
    cx, cy = np.floor(U * cols).astype(int), np.floor(V * rows).astype(int)
    fx, fy = (U * cols % 1) * 1.5, (1 - V * rows % 1) * 3
    mullion = 1 - step(0.028, 0.034, np.minimum(fx, 1.5 - fx))
    transom = 1 - step(0.022, 0.028, np.minimum(np.abs(fy - 0.75), np.minimum(fy, 3 - fy)))
    frame = np.maximum(mullion, transom)
    vision = step(0.75, 0.76, fy) * (1 - frame)
    blind = rng.choice([0, 0, 0.35, 0.6, 1.1], (rows, cols))[cy, cx]
    drawn = vision * step(3 - blind - 0.01, 3 - blind + 0.01, fy) * (blind > 0)
    pane = rng.uniform(0.9, 1.12, (rows, cols))[cy, cx]
    shade = pane * (0.55 + 0.5 * vision) + drawn * 0.35
    color = (shade * (1 - frame) + 0.75 * frame)[..., None] * np.ones(3)
    height = np.where(frame > 0.5, 0.0, vision * (1 - drawn * 0.45))
    # Panes never hang perfectly plane: a slight lean and bulge breaks the reflection from pane to pane.
    lean = rng.normal(0, 0.012, (rows, cols, 2))[cy, cx]
    bulge = np.stack([(fx / 1.5 - 0.5) * 0.03, (fy / 3 - 0.5) * 0.03], -1)
    layer = finish(color, blur(frame, 1.2), depth=7, chroma=0, rough=np.where(frame > 0.5, 1.0, np.where(vision > 0.5, 0.55, 0.8)), ao=0, tilt=(lean + bulge) * (1 - frame[..., None]))
    layer['height'] = fit(height)
    return layer


def metal_plate() -> Layer:
    m = open_source('acg:DiamondPlate003')
    height = stretch(fit(m['height'], N))
    return finish(tintable(fit(m['color'], N), 0.2, 0.8, 0.8), height, depth=9, chroma=0.3, rough=0.95, ao=0.5)
