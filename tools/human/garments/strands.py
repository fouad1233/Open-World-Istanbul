"""Hair of the hero as cards: ribbons of strands with see-through gaps, in layers over the scalp. Also eyebrows and lashes.

uv: u across the strands, v along them, in tiles of the strand texture. `blush` of a card vertex = 0 at the root .. 1 at the tip: the shader thins the strands there.
"""
from __future__ import annotations

import mh
import shapes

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


def cards(h: Head, skin: Piece, roots: np.ndarray, flow, length: np.ndarray, width: np.ndarray, height: np.ndarray, steps: int, roll: float, seed: int, slot: str = 'hair') -> Piece:
    """`flow(points)` = direction of growth, `height` = metres of the tip over the skin."""
    rng = np.random.default_rng(seed)
    n, s = len(roots), np.linspace(0, 1, steps + 1)
    path = [skin.rest_on(roots, -0.0008)]
    for a, b in zip(s, s[1:]):
        d = _unit(flow(path[-1]))
        path.append(skin.rest_on(path[-1] + d * (length * (b - a))[:, None], height * b ** 0.75))
    x = np.stack(path, 1)
    along = np.gradient(x, axis=1)
    up = x[:, -1] - skin.rest_on(x[:, -1], 0.0)
    side = _unit(np.cross(along[:, -1], up))
    side = _unit(side + _unit(up) * rng.uniform(-roll, roll, n)[:, None])
    w = width[:, None] * np.interp(s, [0, 0.3, 0.7, 1], [0.8, 1, 0.9, 0.45])[None] / 2
    left, right = x - side[:, None] * w[..., None], x + side[:, None] * w[..., None]
    points = np.stack([left, right], 2).reshape(-1, 3)
    grid = mesh.grid(steps + 1, 2, False)
    t = (grid[None] + (np.arange(n) * 2 * (steps + 1))[:, None, None]).reshape(-1, 3)
    out = np.repeat(_unit(up), len(grid), 0)
    turned = (np.cross(points[t[:, 1]] - points[t[:, 0]], points[t[:, 2]] - points[t[:, 0]]) * out).sum(1) < 0
    t[turned] = t[turned][:, ::-1]
    p = h.attach(points, t, slot)
    u0, v0 = rng.uniform(size=(2, n))
    p.v['uv'] = np.stack([(u0[:, None, None] + np.stack([-w, w], 2) / TILE).ravel(), (v0[:, None, None] + (s[None] * length[:, None])[..., None] / TILE * np.ones((1, 1, 2))).ravel()], 1)
    p.v['blush'] = np.tile(np.repeat(s, 2), n)
    low = 0.62 + 0.38 * smoothstep(0, 1, height / height.max())
    p.v['shade'] = ((low * rng.uniform(0.93, 1.06, n))[:, None, None] * np.interp(s, [0, 0.5, 1], [0.55, 0.9, 1.08])[None, :, None] * np.ones((1, 1, 2))).ravel()
    return p


def _cut(sex: str, top: float, volume: float, forward: float, seed: int) -> Piece:
    """Tapered at the neck and the sides, long on top. `top`, `volume`: metres; `forward`: 1 = combed to the forehead, 0 = to the side."""
    h, rng = head(sex), np.random.default_rng(seed)
    skin = h.fine_skin()
    field = np.minimum(h.scalp_field(skin.x) + 0.003 * noise(skin.x, 0.008, 3), (0.12 - skin.v['ear']) * 0.03)
    scalp = skin.clip(field)
    c = scalp.centers()
    q, edge = h.local(c), h.scalp_field(c)
    whorl = h.eye + np.array([0.012, 0.098, 0.105])

    def flow(x: np.ndarray) -> np.ndarray:
        l = h.local(x)
        on_top = smoothstep(0.055, 0.085, l[:, 1])[:, None]
        away = _unit(x - whorl)
        # Hair turns out of the whorl.
        away = _unit(away + 0.7 * np.cross(away, _unit(x - h.centre)))
        comb = _unit(np.stack([0.7 * (1 - forward) + 0 * l[:, 0] + forward * l[:, 0] * 4, 0 * l[:, 0] + 0.1, -0.6 - 0.6 * forward + 0 * l[:, 0]], 1))
        near = np.exp(-(np.linalg.norm(x - whorl, axis=1) / 0.045) ** 2)[:, None]
        # Sides: down and a little back; the nape: down and inwards.
        down = np.stack([-l[:, 0] * 2 * smoothstep(0.1, 0.14, l[:, 2]), -1 + 0 * l[:, 0], 0.45 * smoothstep(0.1, 0.05, l[:, 2])], 1)
        d = (away * near + comb * (1 - near)) * on_top + _unit(down) * (1 - on_top)
        return d + 0.16 * np.stack([noise(x, 0.012, k + seed) for k in (21, 22, 23)], 1)

    side, near_whorl = smoothstep(0.1, 0.065, q[:, 1]), np.exp(-(np.linalg.norm(c - whorl, axis=1) / 0.028) ** 2)
    # Seen from behind: twice as many where they are short, down to single hairs at the neck.
    low = smoothstep(0.01, -0.03, q[:, 1])
    short = _scatter(scalp, side * (1 + 0.8 * low) * smoothstep(-0.002, 0.003, edge) + 0.3 + 2.5 * near_whorl, 1450, rng)
    tall = smoothstep(-0.06, 0.075, h.local(short)[:, 1])
    vary = rng.uniform(0.75, 1.25, len(short))
    tiny = tall < 0.3
    parts = []
    for pick, steps in ((tiny, 1), (~tiny, 2)):
        k, m = tall[pick], vary[pick]
        parts.append(cards(h, skin, short[pick], flow, (0.0095 + 0.019 * k ** 1.2) * m, 0.0036 + 0.005 * k, (0.0008 + 0.0095 * k ** 1.7) * rng.uniform(0.35, 1.1, len(k)), steps, 0.18, seed + steps))
    long = _scatter(scalp, smoothstep(0.055, 0.08, q[:, 1]) * smoothstep(-0.001, 0.004, edge) * (1 + near_whorl + 1.6 * smoothstep(0.006, -0.02, q[:, 2])) + 1e-4, 470, rng)
    l = h.local(long)
    front = smoothstep(0.03, -0.03, l[:, 2])
    size = top * (0.85 + 0.3 * front) * rng.uniform(0.7, 1.2, len(long))
    parts.append(cards(h, skin, long, flow, size, rng.uniform(0.007, 0.0115, len(long)), (volume * (0.8 + 0.5 * front)) * rng.uniform(0.25, 1.1, len(long)), 3, 0.28, seed + 3))
    a, b, c = parts
    return _crown_zone(h, a.add(b, c))


def short(sex: str) -> Piece:
    """Modern barber's cut, combed up and to the side."""
    return _cut(sex, 0.043, 0.02, 0.25, 4)


def crop(sex: str) -> Piece:
    """Textured crop, combed to the forehead and a little to the side."""
    return _cut(sex, 0.034, 0.016, 0.62, 9)


def lashes(sex: str) -> Piece:
    """Eyebrows and upper lashes."""
    h, rng = head(sex), np.random.default_rng(3)
    skin = h.fine_skin()
    out = None
    v = shapes.all_shapes()[0][shapes.MALE if sex == 'male' else shapes.FEMALE]
    for sign, name in ((1, 'l'), (-1, 'r')):
        k = np.linspace(0.02, 0.98, 74)
        side = 0.011 + 0.047 * k
        line = np.interp(k, [0, 0.25, 0.6, 0.85, 1], [0.0165, 0.0195, 0.0245, 0.0235, 0.0185])
        half = np.interp(k, [0, 0.12, 0.5, 0.85, 1], [0.0034, 0.0046, 0.0042, 0.0026, 0.0012])
        angle = np.interp(k, [0, 0.2, 0.6, 1], [1.2, 0.7, 0.15, -0.5])
        y = line + half * (rng.uniform(-1.05, 0.75, len(k)))
        guess = h.eye + np.stack([sign * side, y, np.full(len(k), -0.02)], 1)
        front = skin.x[(h.local(skin.x)[:, 2] < 0.03)]
        d = np.linalg.norm(front[None, :, :2] - guess[:, None, :2], axis=2)
        guess[:, 2] = np.where(d < 0.004, front[None, :, 2], 1).min(1)
        way = np.stack([sign * np.cos(angle), np.sin(angle), 0.35 * k], 1)
        brow = cards(h, skin, guess, lambda p: way, rng.uniform(0.006, 0.0095, len(k)), rng.uniform(0.0014, 0.0022, len(k)), rng.uniform(0.0006, 0.0016, len(k)), 1, 0.3, 5, 'brow')
        brow.v['shade'][:] = 1.05
        out = brow if out is None else out.add(brow)
        ball = v[np.unique(mh.base().groups[f'helper-{name}-eye'])]
        c, r = (ball.min(0) + ball.max(0)) / 2, np.ptp(ball[:, 0]) / 2
        near = h.d.v[:13380]
        near = near[(np.abs(np.linalg.norm(near - c, axis=1) - r) < 0.0018) & (near[:, 2] < c[2] - 0.3 * r) & (np.abs(near[:, 0] - c[0]) < 0.0145)]
        upper = near[near[:, 1] > np.polyval(np.polyfit(near[:, 0], near[:, 1], 1), near[:, 0])]
        lid = np.polyfit(upper[:, 0] - c[0], upper[:, 1], 2)
        a = np.linspace(-0.0125, 0.0125, 34) + rng.uniform(-0.0003, 0.0003, 34)
        y = np.polyval(lid, a) - 0.0003
        z = c[2] - np.sqrt(np.maximum((r + 0.001) ** 2 - a ** 2 - (y - c[1]) ** 2, 1e-6))
        root = np.stack([c[0] + a, y, z], 1)
        s = np.linspace(0, 1, 3)
        size = 0.0065 * (0.75 + 0.35 * (a * sign / 0.0125))
        way = _unit(np.stack([a * 22, 0.25 + 0 * a, -1 + 0 * a], 1))
        x = root[:, None] + way[:, None] * (size[:, None] * s)[..., None] + np.array([0, 1, 0]) * (size[:, None] * 0.65 * s ** 2)[..., None]
        across = np.array([1.0, 0, 0]) * 0.0011
        w = np.interp(s, [0, 1], [1, 0.25])[None, :, None]
        points = np.stack([x - across * w, x + across * w], 2).reshape(-1, 3)
        grid = mesh.grid(3, 2, False)
        t = (grid[None] + (np.arange(len(a)) * 6)[:, None, None]).reshape(-1, 3)
        p = h.attach(points, t, 'brow')
        u0 = rng.uniform(size=len(a))
        p.v['uv'] = np.stack([(u0[:, None, None] + np.array([-0.0011, 0.0011])[None, None] / TILE * np.ones((1, 3, 1))).ravel(), np.tile(np.repeat(s, 2), len(a)) * 0.05], 1)
        p.v['blush'] = np.tile(np.repeat(s, 2), len(a)) * 0.8
        p.v['shade'][:] = 0.5
        out = out.add(p)
    return out


__all__ = ['B', 'cards', 'crop', 'lashes', 'short']
