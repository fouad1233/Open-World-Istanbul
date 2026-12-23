"""Sewing details painted into the texture tiles, in metres on the reference body: seams, pockets, buttons, zips, stripes.

Every function gets the texels and `i` (p = skin point, x = cloth point, n = normal, w = weights, slot) and returns relief in metres, brightness, mask of the second colour.
"""
from __future__ import annotations

import numpy as np

from garments.base import B, Dummy, dummy
from garments.head import noise
from piece import SLOT, smoothstep


class Work:
    """Collects the details of one garment."""

    def __init__(self, tx, i: dict[str, np.ndarray], sex: str) -> None:
        self.d: Dummy = dummy(sex)
        self.x, self.p, self.n = i['x'], i['p'], i['n']
        self.on = self.d.on_arm(i['w'])
        self.arm = self.d.arm(i['p'])
        self.slot = i['slot']
        self.front = self.n[:, 2] < 0.15
        self.body = self.on < 0.45
        k = len(self.x)
        self.relief, self.bright, self.mask = np.zeros(k), np.ones(k), np.zeros(k)

    def seam(self, distance: np.ndarray, where: np.ndarray | bool = True, deep: float = 0.0009, wide: float = 0.0022, dark: float = 0.16) -> Work:
        """A stitched line where `distance` is zero."""
        k = np.exp(-(distance / wide) ** 2) * where
        self.relief -= k * deep
        self.bright *= 1 - dark * k
        return self

    def raised(self, distance: np.ndarray, where: np.ndarray | bool = True, tall: float = 0.0012, soft: float = 0.0025, dark: float = 0.18) -> Work:
        """A patch of cloth on top: distance < 0 inside. Its edge casts a thin shadow."""
        self.relief += smoothstep(soft, -soft, distance) * where * tall
        self.bright *= 1 - dark * np.exp(-((distance - 0.001) / 0.0028) ** 2) * where
        return self

    def dots(self, points: list[tuple[float, float]], radius: float, where: np.ndarray | bool = True, color: float = 0.0, dark: float = 0.45) -> Work:
        """Buttons or rivets at (x, y)."""
        for px, py in points:
            d = np.hypot(self.x[:, 0] - px, self.x[:, 1] - py)
            k = smoothstep(radius + 0.0012, radius - 0.0012, d) * where
            self.relief += k * 0.0016
            self.bright *= 1 - k * dark - 0.3 * np.exp(-((d - radius - 0.001) / 0.0018) ** 2) * where
            self.mask = np.maximum(self.mask, k * color)
        return self

    def ribs(self, where: np.ndarray, around: np.ndarray, pitch: float = 0.0075, deep: float = 0.0009) -> Work:
        wave = np.cos(around / pitch * 2 * np.pi)
        self.relief += where * wave * deep
        self.bright *= 1 + where * (0.1 * wave - 0.05)
        return self

    def done(self) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        return self.relief, self.bright, self.mask


def box(x: np.ndarray, y: np.ndarray, cx: float, cy: float, wx: float, wy: float, round_: float = 0.006, point: float = 0.0) -> np.ndarray:
    """Signed distance to a rectangle with half sizes wx, wy; `point`: how far the lower edge runs down in the middle."""
    y = y + point * np.clip(1 - np.abs(x - cx) / wx, 0, 1) * (y < cy)
    qx, qy = np.abs(x - cx) - wx + round_, np.abs(y - cy) - wy + round_
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - round_


def _around(g: Work) -> np.ndarray:
    """Arc length around the trunk."""
    c = g.d.j[B['chest']]
    return np.arctan2(g.x[:, 0], -(g.x[:, 2] - c[2])) * 0.16


def _wrist(g: Work) -> np.ndarray:
    """Arc length around the forearm."""
    out = np.zeros(len(g.x))
    for s in 'lr':
        a, b = g.d.j[B[f'forearm.{s}']], g.d.j[B[f'hand.{s}']]
        f = (b - a) / np.linalg.norm(b - a)
        side = np.cross(f, [0, 0, 1.0])
        up = np.cross(side, f)
        q = g.x - a
        on = g.x[:, 0] * (-1 if s == 'l' else 1) > 0
        out = np.where(on, np.arctan2(q @ up, q @ side) * 0.034, out)
    return out


def _sleeve_seam(g: Work) -> Work:
    return g.seam((g.arm - 0.05) * 0.27, (g.on > 0.25) & (np.abs(g.arm - 0.05) < 0.1), 0.0012, 0.003, 0.14)


def _hem_stitch(g: Work, up: float = 0.02, sleeve: float | None = None) -> Work:
    y = g.x[:, 1]
    low = y[g.body].min()
    g.seam(y - low - up, g.body, 0.0006, 0.0018, 0.12)
    if sleeve:
        g.seam((g.arm - sleeve) * 0.27, g.on > 0.6, 0.0006, 0.0018, 0.12)
    return g


def tshirt(tx, i):
    g = Work(tx, i, 'male')
    _hem_stitch(_sleeve_seam(g), 0.018, 0.66)
    # Two chest stripes, visible only when the second colour differs.
    y = g.x[:, 1] - (g.d.shoulder - 0.15)
    g.mask = np.where(g.arm < 0.72, smoothstep(0.02, 0.018, np.abs(y)) + smoothstep(0.007, 0.005, np.abs(y + 0.038)), 0) * (g.arm < 0.6)
    return g.done()


def jersey(tx, i):
    g = Work(tx, i, 'male')
    _hem_stitch(_sleeve_seam(g), 0.015, 0.68)
    x = np.abs(g.x[:, 0])
    # Wide vertical stripes on the trunk, solid sleeves with a cuff in the second colour.
    stripe = smoothstep(-0.05, 0.05, np.cos((g.x[:, 0] - 0.0) / 0.095 * np.pi * 2 / 2) - 0.0)
    g.mask = np.where(g.body, stripe, smoothstep(0.58, 0.59, g.arm))
    # A number on the back would need a texture of its own; a panel stays plain for it.
    back = box(g.x[:, 0], g.x[:, 1], 0, g.d.shoulder - 0.14, 0.11, 0.11) < 0
    g.mask = np.where(back & (g.n[:, 2] > 0.3), 0, g.mask)
    g.raised(box(x * np.sign(g.x[:, 0]), g.x[:, 1], -0.085, g.d.shoulder - 0.12, 0.02, 0.024, 0.01, 0.008), g.front, 0.0007)
    return g.done()


def _shirt(g: Work, pockets: tuple[int, ...]) -> Work:
    x, y = g.x[:, 0], g.x[:, 1]
    trunk = g.front & g.body & (g.slot == SLOT['top'])
    g.raised(np.abs(x) - 0.0155, trunk, 0.0009)
    g.seam(np.abs(x) - 0.0115, trunk, 0.0004, 0.0013, 0.08)
    top = g.d.neck - 0.13
    g.dots([(0.0, top - k * 0.088) for k in range(7)], 0.0052, trunk, 1.0, 0.1)
    for s in pockets:
        b = box(x, y, s * 0.088, g.d.shoulder - 0.155, 0.05, 0.058, 0.008, 0.012)
        g.raised(b, trunk, 0.001)
        g.seam(b + 0.005, trunk & (b < 0), 0.0004, 0.0013, 0.08)
        g.seam(y - (g.d.shoulder - 0.155 + 0.034), trunk & (b < -0.002), 0.0005, 0.0015, 0.12)
    # Yoke on the back, cuffs.
    g.seam(y - (g.d.shoulder - 0.075), g.body & ~g.front, 0.0008, 0.002, 0.12)
    _sleeve_seam(g)
    g.seam((g.arm - 1.845) * 0.27, g.on > 0.6, 0.0012, 0.003, 0.2)
    g.seam((g.arm - 1.95) * 0.27, g.on > 0.6, 0.0004, 0.0015, 0.08)
    return g


def shirt(tx, i):
    g = _shirt(Work(tx, i, 'male'), (-1,))
    return _hem_stitch(g, 0.008).done()


def tucked_shirt(tx, i):
    g = _shirt(Work(tx, i, 'male'), (-1, 1))
    x, y = g.x[:, 0], g.x[:, 1]
    trunk = g.front & g.body & (g.slot == SLOT['top'])
    for s in (-1, 1):
        flap = box(x, y, s * 0.088, g.d.shoulder - 0.113, 0.052, 0.017, 0.004, 0.012)
        g.raised(flap, trunk, 0.0012)
        g.dots([(s * 0.088, g.d.shoulder - 0.13)], 0.005, trunk, 1.0, 0.1)
    # Badge
    badge = box(x, y, -0.088, g.d.shoulder - 0.075, 0.016, 0.02, 0.012)
    g.raised(badge, trunk, 0.002)
    g.mask = np.maximum(g.mask, smoothstep(0.001, -0.001, badge) * trunk)
    return g.done()


def sweater(tx, i):
    g = Work(tx, i, 'male')
    y = g.x[:, 1]
    low = y[g.body].min()
    a, r = _around(g), _wrist(g)
    g.ribs(smoothstep(0.054, 0.05, y - low) * g.body, a)
    g.ribs(smoothstep(1.86, 1.875, g.arm) * (g.on > 0.6), r, 0.0068)
    g.seam(y - low - 0.053, g.body, 0.0015, 0.004, 0.2)
    g.seam((g.arm - 1.867) * 0.27, g.on > 0.6, 0.0015, 0.004, 0.2)
    _sleeve_seam(g)
    # Wide knit: fine columns, and three cables on the chest.
    plain = g.body & (y - low > 0.056)
    g.ribs(plain * 0.45, a, 0.011, 0.0007)
    for c in (-0.075, 0.0, 0.075):
        q = np.abs(a - c)
        twist = np.cos((y - low) / 0.045 * 2 * np.pi + np.sign(a - c) * (a - c) * 90)
        k = smoothstep(0.016, 0.012, q) * plain * g.front
        g.relief += k * (0.0011 * twist + 0.001)
        g.bright *= 1 + k * 0.12 * twist
        g.seam(q - 0.018, plain * g.front, 0.0012, 0.0022, 0.18)
    return g.done()


def knit_vest(tx, i):
    g = Work(tx, i, 'male')
    y, a = g.x[:, 1], _around(g)
    low = y.min()
    g.ribs(smoothstep(0.05, 0.046, y - low), a)
    # Diamonds in the second colour.
    u, v = a / 0.062, (y - low) / 0.085
    diamond = 0.5 - (np.abs((u + 0.5) % 1 - 0.5) + np.abs((v + 0.5) % 1 - 0.5))
    g.mask = smoothstep(-0.02, 0.02, diamond) * (y - low > 0.055) * g.front * 0.9
    g.ribs((y - low > 0.055) * 0.35, a, 0.009, 0.0006)
    return g.done()


def _zip(g: Work, top: float, wide: float = 0.0045) -> Work:
    x, y = g.x[:, 0], g.x[:, 1]
    on = g.front & g.body & (y < top)
    teeth = np.cos(y / 0.0055 * 2 * np.pi)
    k = smoothstep(wide, wide - 0.0015, np.abs(x)) * on
    g.relief += k * (0.0009 + 0.0005 * teeth)
    g.bright *= 1 - k * (0.35 - 0.15 * teeth)
    g.raised(np.abs(x) - 0.013, on, 0.0008)
    g.seam(np.abs(x) - 0.018, on, 0.0005, 0.0015, 0.12)
    return g


def _welt(g: Work, x0: float, y0: float, x1: float, y1: float, wide: float = 0.008, dark: float = 0.3) -> Work:
    """A slanted pocket opening on both sides."""
    q = np.stack([np.abs(g.x[:, 0]), g.x[:, 1]], 1)
    a, b = np.array([x0, y0]), np.array([x1, y1])
    k = np.clip((q - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
    d = np.linalg.norm(q - a - k[:, None] * (b - a), axis=1)
    on = g.front & g.body
    g.raised(d - wide, on, 0.0012)
    return g.seam(d, on, 0.0014, 0.0026, dark)


def jacket(tx, i):
    g = Work(tx, i, 'male')
    y = g.x[:, 1]
    low = y[g.body].min()
    _zip(g, g.d.shoulder - 0.12)
    _welt(g, 0.075, g.d.waist + 0.07, 0.125, g.d.waist - 0.05)
    g.ribs(smoothstep(0.058, 0.054, y - low) * g.body * (np.abs(g.x[:, 0]) > 0.02), _around(g))
    g.ribs(smoothstep(1.88, 1.895, g.arm) * (g.on > 0.6), _wrist(g), 0.0068)
    g.seam(y - low - 0.057, g.body, 0.0018, 0.005, 0.22)
    g.seam((g.arm - 1.888) * 0.27, g.on > 0.6, 0.0018, 0.005, 0.22)
    _sleeve_seam(g)
    # Shoulder yoke; the second colour runs down the sleeve.
    g.seam(y - (g.d.shoulder - 0.07), g.body, 0.001, 0.0024, 0.14)
    return g.done()


def _tailored(g: Work, button: float, count: int, step: float, flap: float, twin: float = 0.0) -> Work:
    x, y = g.x[:, 0], g.x[:, 1]
    trunk = g.front & g.body
    # The left front lies over the right one.
    g.seam(x - 0.017, trunk & (y < button + 0.02), 0.0024, 0.0028, 0.42)
    for s in ((-twin, twin) if twin else (0.0,)):
        g.dots([(s, button - k * step) for k in range(count)], 0.0095, trunk, 0.0, 0.5)
    for s in (-1, 1):
        b = box(x, y, s * 0.115, flap, 0.062, 0.02, 0.005)
        g.raised(b, trunk, 0.002, 0.003, 0.35)
    g.raised(box(x, y, -0.1, g.d.shoulder - 0.115, 0.046, 0.009, 0.003), trunk & (g.slot == SLOT['top']), 0.0012, 0.002, 0.25)
    _sleeve_seam(g)
    g.seam(x, g.body & ~g.front, 0.001, 0.0024, 0.14)
    wrist = _wrist(g)
    for k in range(3):
        d = np.hypot((g.arm - 1.86 + 0.045 * k) * 0.27, wrist - 0.05)
        q = smoothstep(0.0062, 0.0042, d) * (g.on > 0.6)
        g.relief += q * 0.0012
        g.bright *= 1 - 0.45 * q
    return g


def suit(tx, i):
    g = Work(tx, i, 'male')
    return _tailored(g, g.d.waist + 0.055, 2, 0.1, g.d.waist - 0.06).done()


def coat(tx, i):
    g = Work(tx, i, 'male')
    _tailored(g, g.d.waist + 0.11, 4, 0.12, g.d.waist - 0.09, 0.055)
    g.relief += 0.0005 * noise(g.x, 0.004, 3)
    g.bright *= 1 + 0.07 * noise(g.x, 0.005, 4)
    return g.done()


def hoodie(tx, i):
    g = Work(tx, i, 'male')
    x, y = g.x[:, 0], g.x[:, 1]
    low = y[g.body].min()
    trunk = g.front & g.body
    # Kangaroo pocket: a box with two slanted openings.
    b = np.maximum(box(x, y, 0, g.d.waist - 0.035, 0.145, 0.095, 0.01), (np.abs(x) - 0.145 + 0.6 * np.maximum(y - g.d.waist + 0.045, 0)))
    g.raised(b, trunk, 0.0022, 0.004, 0.32)
    g.seam(b + 0.007, trunk & (b < 0), 0.0005, 0.0015, 0.1)
    g.ribs(smoothstep(0.054, 0.05, y - low) * g.body, _around(g))
    g.ribs(smoothstep(1.86, 1.875, g.arm) * (g.on > 0.6), _wrist(g), 0.0068)
    g.seam(y - low - 0.053, g.body, 0.0018, 0.005, 0.22)
    g.seam((g.arm - 1.867) * 0.27, g.on > 0.6, 0.0018, 0.005, 0.22)
    # Cords
    for s in (-1, 1):
        q = np.abs(x - s * (0.03 + 0.004 * np.sin(y * 40)))
        on = trunk & (y > g.d.shoulder - 0.2) & (y < g.d.shoulder + 0.02)
        k = smoothstep(0.004, 0.0022, q) * on
        g.relief += k * 0.0025
        g.bright *= 1 - 0.25 * np.exp(-((q - 0.0045) / 0.002) ** 2) * on
        g.mask = np.maximum(g.mask, k)
    return _sleeve_seam(g).done()


def dress(tx, i):
    g = Work(tx, i, 'female')
    y = g.x[:, 1]
    g.seam(y - (g.d.waist - 0.01), g.on < 0.4, 0.0012, 0.003, 0.2)
    # Small flowers in the second colour.
    a = np.arctan2(g.x[:, 0], -g.x[:, 2]) * 0.17
    u, v = a / 0.05, y / 0.05
    v = v + (np.floor(u) % 2) * 0.5
    cu, cv = u - np.floor(u) - 0.5, v - np.floor(v) - 0.5
    ang, rad = np.arctan2(cv, cu), np.hypot(cu, cv)
    petal = 0.2 * (0.72 + 0.28 * np.cos(ang * 5 + np.floor(u) * 1.3 + np.floor(v) * 2.1))
    g.mask = smoothstep(petal + 0.03, petal - 0.03, rad) * (rad > 0.055) * (g.on < 0.45)
    return g.done()


def robe(tx, i):
    g = Work(tx, i, 'male')
    x = g.x[:, 0]
    trunk = g.front & g.body
    g.seam(x - 0.008, trunk, 0.0018, 0.003, 0.3)
    g.dots([(-0.006, g.d.neck - 0.12 - k * 0.075) for k in range(9)], 0.005, trunk, 1.0, 0.2)
    return _sleeve_seam(_hem_stitch(g, 0.03, 1.86)).done()


def apron(tx, i):
    g = Work(tx, i, 'male')
    x, y = g.x[:, 0], g.x[:, 1]
    b = box(x, y, 0, g.d.waist - 0.09, 0.125, 0.075, 0.008)
    g.raised(b, g.front, 0.0014)
    g.seam(b + 0.005, g.front & (b < 0), 0.0005, 0.0014, 0.1)
    g.seam(x, g.front & (b < 0), 0.0006, 0.0014, 0.12)
    g.raised(np.abs(y - g.d.waist - 0.02) - 0.014, g.front & (np.abs(x) > 0.08), 0.0008)
    return g.done()


def safety_vest(tx, i):
    g = Work(tx, i, 'male')
    x, y = np.abs(g.x[:, 0]), g.x[:, 1]
    band = 0.024
    waist = np.minimum(np.abs(y - g.d.waist - 0.01), np.abs(y - g.d.waist - 0.115)) - band
    shoulder = np.where(y > g.d.waist + 0.115, np.abs(x - 0.105) - band, 1.0)
    d = np.minimum(waist, shoulder)
    g.raised(d, True, 0.001, 0.002, 0.1)
    g.mask = smoothstep(0.001, -0.001, d)
    # Glass beads in small diamonds.
    g.bright *= 1 + g.mask * 0.08 * np.cos(x / 0.006 * np.pi) * np.cos(y / 0.006 * np.pi)
    return _zip(g, g.d.shoulder - 0.1).done()


def _trouser_front(g: Work, slant: bool) -> Work:
    x, y = g.x[:, 0], g.x[:, 1]
    d = g.d
    g.seam(y - (d.waist - 0.032), True, 0.0014, 0.003, 0.24)
    # Fly: the seam in the middle and the curved stitch beside it.
    fly = g.front & (y > d.hip - 0.06) & (y < d.waist - 0.03)
    g.seam(x - 0.002, fly, 0.0016, 0.0026, 0.28)
    g.seam(x - 0.034 * np.sqrt(np.clip((y - d.hip + 0.055) / 0.06, 0, 1)), fly, 0.0006, 0.0016, 0.14)
    q = np.abs(x)
    if slant:
        g.seam((q - 0.085) - (d.waist - 0.03 - y) * 0.3, g.front & (y > d.waist - 0.19) & (y < d.waist - 0.03), 0.0018, 0.0026, 0.3)
    else:
        r = np.hypot(q - 0.165, y - (d.waist - 0.03))
        g.seam(r - 0.085, g.front & (y < d.waist - 0.03), 0.0018, 0.0026, 0.3)
        g.seam(r - 0.092, g.front & (y < d.waist - 0.03), 0.0005, 0.0014, 0.12)
    # Side seam
    for s in 'lr':
        hip, knee = d.j[B[f'thigh.{s}']], d.j[B[f'shin.{s}']]
        z = np.interp(y, [0, knee[1], hip[1]], [d.j[B[f'foot.{s}']][2], knee[2], hip[2]])
        out = g.n[:, 0] * (-1 if s == 'l' else 1) > 0.5
        g.seam(g.x[:, 2] - z, out & (y < d.waist - 0.03) & (g.x[:, 0] * (-1 if s == 'l' else 1) > 0), 0.0012, 0.0024, 0.16)
    return g


def _legs(g: Work) -> np.ndarray:
    """Distance from the middle of the leg, positive outwards."""
    y = g.x[:, 1]
    q = np.abs(g.x[:, 0])
    j = np.abs(g.d.j)
    return q - np.interp(y, [0, g.d.knee, g.d.hip], [j[B['foot.l']][0], j[B['shin.l']][0], j[B['thigh.l']][0]])


def jeans(tx, i):
    g = _trouser_front(Work(tx, i, 'male'), False)
    x, y, d = g.x[:, 0], g.x[:, 1], g.d
    back = g.n[:, 2] > 0.2
    for s in (-1, 1):
        b = box(x, y, s * 0.082, d.hip + 0.02, 0.066, 0.07, 0.006, 0.022)
        g.raised(b, back, 0.0015)
        g.seam(b + 0.006, back & (b < 0), 0.0005, 0.0014, 0.12)
    g.seam(x, back & (y > d.hip - 0.12), 0.0014, 0.0026, 0.22)
    g.seam(y - (d.waist - 0.075) - np.abs(x) * 0.14, back, 0.0009, 0.002, 0.16)
    _hem_stitch(g, 0.015)
    # Washed out where cloth rubs: thighs, knees, seat; darker along the seams.
    leg = _legs(g)
    front = np.exp(-(leg / 0.045) ** 2) * g.front
    faded = front * (0.75 * np.exp(-((y - d.knee - 0.22) / 0.15) ** 2) + 0.5 * np.exp(-((y - d.knee) / 0.07) ** 2)) + 0.4 * back * np.exp(-((y - d.hip + 0.05) / 0.09) ** 2)
    g.bright *= 0.93 + 0.4 * faded + 0.05 * noise(g.x * [1, 0.25, 1], 0.006, 5)
    whisker = np.cos((y - np.abs(x) * 0.5) / 0.022 * 2 * np.pi) * np.exp(-((y - d.hip + 0.06) / 0.05) ** 2) * g.front
    g.bright *= 1 + 0.06 * whisker
    return g.done()


def trousers(tx, i):
    g = _trouser_front(Work(tx, i, 'male'), True)
    y, d = g.x[:, 1], g.d
    # Pressed crease
    leg = _legs(g)
    k = np.exp(-(leg / 0.004) ** 2) * (np.abs(g.n[:, 2]) > 0.55) * smoothstep(d.hip - 0.02, d.hip - 0.12, y)
    g.relief += k * 0.0022
    g.bright *= 1 + 0.1 * k
    back = g.n[:, 2] > 0.2
    for s in (-1, 1):
        g.raised(box(g.x[:, 0], y, s * 0.08, d.hip + 0.06, 0.058, 0.007, 0.003), back, 0.0011, 0.002, 0.3)
    return g.done()


def shorts(tx, i):
    g = _trouser_front(Work(tx, i, 'male'), True)
    x, y, d = np.abs(g.x[:, 0]), g.x[:, 1], g.d
    # Cargo pockets on the sides.
    side = np.abs(g.n[:, 0]) > 0.55
    b = box(g.x[:, 2], y, d.j[B['thigh.l']][2] - 0.005, d.knee + 0.17, 0.065, 0.075, 0.008)
    g.raised(b, side & (x > 0.1), 0.002, 0.003, 0.28)
    g.raised(box(g.x[:, 2], y, d.j[B['thigh.l']][2] - 0.005, d.knee + 0.235, 0.069, 0.02, 0.005), side & (x > 0.1), 0.0016, 0.003, 0.28)
    return _hem_stitch(g, 0.02).done()


def shalwar(tx, i):
    g = Work(tx, i, 'male')
    a = np.arctan2(g.x[:, 0], -g.x[:, 2]) * 0.15
    g.ribs(smoothstep(g.d.waist - 0.05, g.d.waist - 0.03, g.x[:, 1]), a, 0.012, 0.0018)
    return g.done()


def skirt(tx, i):
    g = Work(tx, i, 'female')
    g.seam(g.x[:, 1] - (g.d.waist - 0.028), True, 0.0014, 0.003, 0.24)
    return _hem_stitch(g, 0.03).done()


def long_skirt(tx, i):
    return skirt(tx, i)


def headscarf(tx, i):
    """A border and a loose pattern in the second colour."""
    from garments.head import head
    h = head('female')
    g = Work(tx, i, 'female')
    q = g.x - h.eye
    u, v = np.arctan2(q[:, 0], -q[:, 2] + 0.07) * 0.1 / 0.045, q[:, 1] / 0.045
    v = v + (np.floor(u) % 2) * 0.5
    cu, cv = u - np.floor(u) - 0.5, v - np.floor(v) - 0.5
    r = np.hypot(cu, cv)
    leaf = np.abs(cu * np.cos(np.floor(v) * 2.4) + cv * np.sin(np.floor(v) * 2.4)) + 0.4 * r
    g.mask = smoothstep(0.17, 0.13, leaf) * (r < 0.36) * 0.85
    return g.done()


def sneakers(tx, i):
    g = Work(tx, i, 'male')
    d = g.d
    foot = np.where(g.x[:, 0] < 0, d.j[B['foot.l']][0], d.j[B['foot.r']][0])
    sign = np.sign(g.x[:, 0])
    a = (g.x[:, 0] - foot) * sign
    z, y = g.x[:, 2] - d.j[B['foot.l']][2], g.x[:, 1]
    top = (g.slot == SLOT['shoes'])
    # Lacing area, laces, toe cap, a swoosh-free side panel.
    lane = top & (g.n[:, 1] > 0.35) & (z < -0.035) & (z > -0.125)
    centre = a - 0.004 - z * -0.02
    g.raised(np.abs(centre) - 0.026, lane, 0.0012, 0.002, 0.2)
    g.seam(np.abs(centre) - 0.011, lane, 0.0022, 0.0028, 0.4)
    lace = smoothstep(0.3, 0.75, np.cos(z / 0.0125 * 2 * np.pi)) * (np.abs(centre) < 0.021) * lane
    g.relief += lace * 0.0024
    g.bright *= 1 + 0.18 * lace
    g.mask = np.maximum(g.mask, lace)
    g.seam(z + 0.135 - 0.02 * np.cos(centre * 28), top & (y < 0.06), 0.0016, 0.0026, 0.26)
    heel = top & (z > 0.012)
    g.raised(0.03 - z - y * 0.2, heel, 0.0012)
    g.mask = np.maximum(g.mask, smoothstep(0.001, -0.001, 0.036 - z - y * 0.2) * heel * 0.9)
    side = top & (g.n[:, 1] < 0.5) & (z < 0.0) & (z > -0.1)
    stripe = np.abs((z + 0.05) + (y - 0.03) * 0.9) - 0.006
    second = np.abs((z + 0.026) + (y - 0.03) * 0.9) - 0.006
    g.mask = np.maximum(g.mask, smoothstep(0.001, -0.001, np.minimum(stripe, second)) * side)
    sole = g.slot == SLOT['sole']
    g.seam(y - 0.0, sole, 0.0012, 0.002, 0.2)
    g.bright *= np.where(sole, 1 - 0.25 * smoothstep(0.0, -0.02, y), 1)
    return g.done()


def dress_shoes(tx, i):
    g = Work(tx, i, 'male')
    d = g.d
    foot = np.where(g.x[:, 0] < 0, d.j[B['foot.l']][0], d.j[B['foot.r']][0])
    a = (g.x[:, 0] - foot) * np.sign(g.x[:, 0])
    z, y = g.x[:, 2] - d.j[B['foot.l']][2], g.x[:, 1]
    top = g.slot == SLOT['shoes']
    g.seam(z + 0.128, top, 0.0014, 0.0022, 0.24)
    lane = top & (g.n[:, 1] > 0.35) & (z < -0.03) & (z > -0.085)
    g.seam(np.abs(a - 0.004) - 0.007, lane, 0.0018, 0.0024, 0.34)
    lace = smoothstep(0.4, 0.8, np.cos(z / 0.012 * 2 * np.pi)) * (np.abs(a - 0.004) < 0.013) * lane
    g.relief += lace * 0.0016
    g.bright *= 1 - 0.2 * lace
    return g.done()


def backpack(tx, i):
    g = Work(tx, i, 'male')
    x, y = g.x[:, 0], g.x[:, 1]
    d = g.d
    mid = (d.shoulder + d.waist) / 2
    on = g.n[:, 2] > 0.2
    out = box(x, y, 0, mid, 0.128, 0.215, 0.07)
    g.seam(out, on, 0.0022, 0.003, 0.35)
    g.seam(y - (mid + 0.02), on & (np.abs(x) < 0.12), 0.002, 0.003, 0.3)
    g.mask = smoothstep(0.004, 0.002, np.abs(y - (mid + 0.028))) * on * (np.abs(x) < 0.12) * 0.6
    return g.done()
