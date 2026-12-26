"""Hair of the hero as cards: ribbons of strands with see-through gaps, in layers over the scalp. Also the lashes.

uv: u across the strands, v along them, in tiles of the strand texture. `blush` of a card vertex = 0 at the root .. 1 at the tip: the shader thins the strands there.
"""
from __future__ import annotations

import mh
import shapes
from scipy.spatial import cKDTree

from .hair import TILE, _crown_zone
from .head import B, Head, Piece, head, mesh, noise, np, smoothstep


def _unit(a: np.ndarray) -> np.ndarray:
    return a / (np.linalg.norm(a, axis=1, keepdims=True) + 1e-9)


def _scatter(s: Piece, weight: np.ndarray, count: int, rng: np.random.Generator) -> np.ndarray:
    """Points spread evenly over a surface, `weight` per triangle."""
    a, b, c = (s.x[s.t[:, k]] for k in range(3))
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1) * weight
    # Three times too many, then the ones that stand too close go.
    i = rng.choice(len(area), count * 3, p=area / area.sum())
    u, v = rng.uniform(size=(2, len(i)))
    flip = u + v > 1
    u[flip], v[flip] = 1 - u[flip], 1 - v[flip]
    x = a[i] + (b - a)[i] * u[:, None] + (c - a)[i] * v[:, None]
    keep, near = [0], np.linalg.norm(x - x[0], axis=1)
    for _ in range(count - 1):
        k = int(np.argmax(near))
        keep.append(k)
        near = np.minimum(near, np.linalg.norm(x - x[k], axis=1))
    return x[keep]


def cards(h: Head, skin: Piece, roots: np.ndarray, flow, length: np.ndarray, width: np.ndarray, height: np.ndarray, steps: int, roll: float, seed: int, *, sheer: np.ndarray | float = 0.0, tone: float = 1.0) -> Piece:
    """`flow(points)` = direction of growth, `height` = metres over the skin where the strand is highest, `sheer` 0..1 = how much one sees through it from the root on, `tone` = brightness."""
    rng = np.random.default_rng(seed)
    n, s = len(roots), np.linspace(0, 1, steps + 1)
    # Up from the root, then lying down on the layer below.
    rise = np.minimum(1, s / 0.4) ** 0.7 * (1 - 0.4 * np.maximum(0, s - 0.4) ** 1.5)
    path = [skin.rest_on(roots, -0.0006)]
    for a, b, k in zip(s, s[1:], rise[1:]):
        path.append(skin.rest_on(path[-1] + _unit(flow(path[-1])) * (length * (b - a))[:, None], height * k))
    x = np.stack(path, 1)
    along = np.gradient(x, axis=1)
    up = _unit((x - skin.rest_on(x.reshape(-1, 3), -0.004).reshape(x.shape)).reshape(-1, 3)).reshape(x.shape)
    side = np.cross(along, up)
    side += up * (rng.uniform(-roll, roll, n)[:, None] * np.linalg.norm(side, axis=2))[..., None]
    side /= np.linalg.norm(side, axis=2, keepdims=True) + 1e-9
    w = width[:, None] * np.interp(s, [0, 0.3, 0.7, 1], [0.85, 1, 0.9, 0.4])[None] / 2
    points = np.stack([x - side * w[..., None], x + side * w[..., None]], 2).reshape(-1, 3)
    grid = mesh.grid(steps + 1, 2, False)
    t = (grid[None] + (np.arange(n) * 2 * (steps + 1))[:, None, None]).reshape(-1, 3)
    out = np.repeat(up[:, -1], len(grid), 0)
    turned = (np.cross(points[t[:, 1]] - points[t[:, 0]], points[t[:, 2]] - points[t[:, 0]]) * out).sum(1) < 0
    t[turned] = t[turned][:, ::-1]
    p = h.attach(points, t, 'hair')
    u0, v0 = rng.uniform(size=(2, n))
    p.v['uv'] = np.stack([(u0[:, None, None] + np.stack([-w, w], 2) / TILE).ravel(), (v0[:, None, None] + (s[None] * length[:, None])[..., None] / TILE * np.ones((1, 1, 2))).ravel()], 1)
    veil = np.broadcast_to(np.asarray(sheer, float), n)[:, None]
    p.v['blush'] = np.repeat(np.clip(0.01 + veil * 0.9 + (0.99 - veil * 0.9) * s[None], 0.01, 1), 2, axis=1).ravel()
    p.v['shade'] = ((tone * rng.uniform(0.93, 1.06, n))[:, None, None] * np.interp(s, [0, 0.45, 1], [0.6, 0.95, 1.06])[None, :, None] * np.ones((1, 1, 2))).ravel()
    return p


def _cut(sex: str, top: float, volume: float, forward: float, seed: int) -> Piece:
    """Faded at the neck and the sides (there the hair is in the picture of the skin), long on top. `top`, `volume`: metres; `forward`: 0 = from the forehead up and to the side, 1 = towards the forehead."""
    h, rng = head(sex), np.random.default_rng(seed)
    skin = h.fine_skin()
    scalp = skin.clip(np.minimum(h.scalp_field(skin.x), (0.12 - skin.v['ear']) * 0.03))
    c = scalp.centers()
    # No ruler was used for the hairline.
    q, edge = h.local(c), h.scalp_field(c) - 0.002 + 0.003 * noise(c, 0.009, 31) + 0.0015 * noise(c, 0.004, 32)
    normal, tree = skin.normals(), cKDTree(skin.x)

    def upper(l: np.ndarray) -> np.ndarray:
        """1 = the long hair on top, 0 = clipped. The border runs from the temples to the crown."""
        return smoothstep(0.046, 0.072, l[:, 1] - 0.12 * np.maximum(l[:, 2] - 0.07, 0))

    def flow(x: np.ndarray) -> np.ndarray:
        l, n = h.local(x), normal[tree.query(x)[1]]
        ahead = smoothstep(0.07, -0.02, l[:, 2])
        back = np.stack([0.62 + 0.2 * ahead, 0.25 * ahead - 0.5 * smoothstep(0.09, 0.15, l[:, 2]), 0.42 + 0.3 * (1 - ahead)], 1)
        fore = np.stack([0.42 + 0 * ahead, 0 * ahead - 0.1, -0.85 + 0 * ahead], 1)
        # Behind the crown everything falls down.
        behind = smoothstep(0.1, 0.135, l[:, 2])[:, None]
        comb = _unit(back * (1 - forward) + fore * forward) * (1 - behind) + np.array([0.12, -1, 0.1]) * behind
        down = np.stack([-l[:, 0] * 2 * smoothstep(0.1, 0.14, l[:, 2]), -1 + 0 * l[:, 0], 0.4 * smoothstep(0.11, 0.05, l[:, 2])], 1)
        k = upper(l)[:, None]
        d = comb * k + _unit(down) * (1 - k) + 0.13 * np.stack([noise(x, 0.016, k + seed) for k in (21, 22, 23)], 1) + 0.06 * np.stack([noise(x, 0.006, k + seed) for k in (24, 25, 26)], 1)
        return d - n * (d * n).sum(1, keepdims=True)

    def lift(l: np.ndarray) -> np.ndarray:
        """Metres of the highest hair over the skin."""
        return 0.0022 + upper(l) * (volume * (0.62 + 0.55 * smoothstep(0.05, -0.02, l[:, 2])) * (1 - 0.55 * smoothstep(0.09, 0.15, l[:, 2])))

    parts, long = [], upper(q)
    inside = smoothstep(0.005, 0.016, edge)
    # From below: the closed layer, the hair one sees, single locks on top. Count, width, height, share of the length, sheer, tone.
    for i, (count, wide, high, far, sheer, tone) in enumerate(((330, 0.0135, 0.42, 0.85, 0.0, 0.78), (380, 0.0095, 0.74, 1.0, 0.08, 0.96), (260, 0.0052, 1.0, 1.1, 0.28, 1.08))):
        x = _scatter(scalp, long * inside, count, rng)
        l = h.local(x)
        size = top * far * rng.uniform(0.75, 1.15, count) * (0.45 + 0.55 * upper(l))
        parts.append(cards(h, skin, x, flow, size, wide * rng.uniform(0.75, 1.2, count), lift(l) * high * rng.uniform(0.85, 1.1, count), 4, 0.08, seed + i, sheer=sheer, tone=tone))
    # Where the hair of the crown parts, short locks stand in a rosette and hide the skin.
    whorl = h.eye + np.array([0.0, 0.1, 0.115])
    x = _scatter(scalp, np.exp(-(np.linalg.norm(c - whorl, axis=1) / 0.026) ** 2), 110, rng)
    turn = lambda p: _unit(p - whorl) + 0.9 * np.cross(_unit(p - whorl), _unit(p - h.centre)) + np.array([0, -0.2, 0.3])
    parts.append(cards(h, skin, x, turn, 0.026 * rng.uniform(0.8, 1.2, len(x)), rng.uniform(0.007, 0.011, len(x)), rng.uniform(0.0035, 0.0065, len(x)), 3, 0.15, seed + 7, sheer=0.05, tone=0.92))
    # The hairline: thin locks that begin where the skin ends.
    x = _scatter(scalp, smoothstep(0.0, 0.0015, edge) * smoothstep(0.008, 0.004, edge) * smoothstep(0.03, 0.06, q[:, 1]) * (q[:, 2] < 0.05), 260, rng)
    l = h.local(x)
    parts.append(cards(h, skin, x, flow, 0.026 * rng.uniform(0.6, 1.3, len(x)), rng.uniform(0.003, 0.0055, len(x)), lift(l) * rng.uniform(0.3, 0.55, len(x)), 3, 0.12, seed + 5, sheer=0.92, tone=0.95))
    # Sides and back: short, flat, thinner towards the skin.
    x = _scatter(scalp, (1 - long) * smoothstep(0.01, 0.028, q[:, 1] + 0.35 * np.maximum(q[:, 2] - 0.1, 0)) * smoothstep(0.0, 0.004, edge) * (1 + long), 700, rng)
    l = h.local(x)
    tall = smoothstep(-0.02, 0.06, l[:, 1])
    parts.append(cards(h, skin, x, flow, (0.008 + 0.012 * tall) * rng.uniform(0.8, 1.2, len(x)), 0.0055 + 0.003 * tall, (0.0008 + 0.0022 * tall) * rng.uniform(0.6, 1.2, len(x)), 2, 0.1, seed + 6, sheer=0.95 * (1 - tall) ** 0.8, tone=0.85))
    if forward > 0.5:
        # Nothing hangs into the forehead.
        parts = [p.keep(h.scalp_field(p.centers()) > -0.004) for p in parts]
    return _crown_zone(h, parts[0].add(*parts[1:]))


def short(sex: str) -> Piece:
    """Modern barber's cut: faded sides, the top combed from the forehead back and to the side."""
    return _cut(sex, 0.054, 0.021, 0.0, 4)


def crop(sex: str) -> Piece:
    """Textured crop: faded sides, the top combed forwards."""
    return _cut(sex, 0.034, 0.012, 0.9, 9)


def lashes(sex: str) -> Piece:
    """Upper lashes; the brows are in the picture of the skin."""
    h, rng = head(sex), np.random.default_rng(3)
    out = None
    v = shapes.all_shapes()[0][shapes.MALE if sex == 'male' else shapes.FEMALE]
    for sign, name in ((1, 'l'), (-1, 'r')):
        ball = v[np.unique(mh.base().groups[f'helper-{name}-eye'])]
        c, r = (ball.min(0) + ball.max(0)) / 2, np.ptp(ball[:, 0]) / 2
        near = h.d.v[:13380]
        near = near[(np.abs(np.linalg.norm(near - c, axis=1) - r) < 0.0018) & (near[:, 2] < c[2] - 0.3 * r) & (np.abs(near[:, 0] - c[0]) < 0.0145)]
        # The rim: of all skin on the upper half of the ball the lowest.
        upper = near[near[:, 1] > c[1] + 0.0008]
        bins = np.round((upper[:, 0] - c[0]) / 0.0025).astype(int)
        rim = np.array([upper[bins == b][np.argmin(upper[bins == b][:, 1])] for b in np.unique(bins)])
        lid = np.polyfit(rim[:, 0] - c[0], rim[:, 1], 2)
        a = np.linspace(-0.0125, 0.0125, 34) + rng.uniform(-0.0003, 0.0003, 34)
        y = np.polyval(lid, a) - 0.0003
        z = c[2] - np.sqrt(np.maximum((r + 0.001) ** 2 - a ** 2 - (y - c[1]) ** 2, 1e-6))
        root = np.stack([c[0] + a, y, z], 1)
        s = np.linspace(0, 1, 3)
        size = 0.005 * (0.75 + 0.35 * (a * sign / 0.0125))
        way = _unit(np.stack([a * 22, 0.05 + 0 * a, -1 + 0 * a], 1))
        x = root[:, None] + way[:, None] * (size[:, None] * s)[..., None] + np.array([0, 1, 0]) * (size[:, None] * 0.3 * s ** 2)[..., None]
        across = np.array([1.0, 0, 0]) * 0.0008
        w = np.interp(s, [0, 1], [1, 0.25])[None, :, None]
        points = np.stack([x - across * w, x + across * w], 2).reshape(-1, 3)
        grid = mesh.grid(3, 2, False)
        t = (grid[None] + (np.arange(len(a)) * 6)[:, None, None]).reshape(-1, 3)
        p = h.attach(points, t, 'brow')
        u0 = rng.uniform(size=len(a))
        p.v['uv'] = np.stack([(u0[:, None, None] + np.array([-0.0011, 0.0011])[None, None] / TILE * np.ones((1, 3, 1))).ravel(), np.tile(np.repeat(s, 2), len(a)) * 0.05], 1)
        p.v['blush'] = 0.16 + np.tile(np.repeat(s, 2), len(a)) * 0.55
        p.v['shade'][:] = 0.5
        out = p if out is None else out.add(p)
    return out


__all__ = ['B', 'cards', 'crop', 'lashes', 'short']
