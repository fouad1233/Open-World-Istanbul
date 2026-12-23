"""Hats: every one starts from the outline of the head at the hat line, so it fits all heads."""
from __future__ import annotations

from .head import B, Head, Piece, head, mesh, np, outward, smoothstep

SIDES = 40


def _line(h: Head, front: float, back: float, room: float, sides: int = SIDES) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Outline of the head in a tilted plane. Returns points (sides, 3), outward unit vectors and azimuths (0 = front)."""
    a = np.linspace(0, 2 * np.pi, sides + 1)[:-1]
    r = np.stack([np.sin(a), 0 * a, -np.cos(a)], 1)
    y = h.eye[1] + (front + back) / 2 + (front - back) / 2 * np.cos(a)
    x = np.zeros((sides, 3))
    for shift in (0, -0.012, 0.012):
        o = np.stack([0 * a, y + shift, np.full(sides, h.centre[2])], 1)
        p = h.cast(o, r, room)
        x = np.where(np.linalg.norm((p - o), axis=1, keepdims=True) > np.linalg.norm(x - o - [0, 0, 0], axis=1, keepdims=True) if shift else True, p, x)
        x[:, 1] = y
    # Ears must not dent the hat: keep the smooth part of the radius.
    q = x - np.stack([0 * a, y, np.full(sides, h.centre[2])], 1)
    k = np.linalg.norm(q, axis=1)
    f = np.fft.rfft(k)
    f[5:] = 0
    k = np.fft.irfft(f, sides)
    return np.stack([0 * a, y, np.full(sides, h.centre[2])], 1) + r * k[:, None], r, a


def _stack(h: Head, rows: list[np.ndarray], slot: str = 'hat', close: bool = True) -> Piece:
    n = len(rows[0])
    x = np.concatenate(rows)
    # Rows run from the inside over the lower edge and up to the top, so the winding is known.
    t = mesh.grid(len(rows), n, True, flip=True)
    if close:
        c = rows[-1].mean(0, keepdims=True)
        i = np.arange(n)
        base = (len(rows) - 1) * n
        t = np.concatenate([t, np.stack([base + (i + 1) % n, base + i, np.full(n, len(x))], 1)])
        x = np.concatenate([x, c])
    return h.attach(x, t, slot)


def _dome(line: np.ndarray, r: np.ndarray, tall: float, steps: int = 8, square: float = 2.0, centre: np.ndarray | None = None, start: float = 0.0) -> list[np.ndarray]:
    """Rows from the hat line to the top. `square` > 2 = flatter crown with fuller sides."""
    c = line.mean(0) if centre is None else centre
    rows = []
    for k in np.linspace(0, 1, steps + 1)[1:]:
        s = np.sin(k * np.pi / 2) ** (2 / square * 1.0)
        w = np.maximum(1 - s ** square, 0) ** (1 / square)
        w = max(w, 0.05)
        p = c + (line - c) * [w, 0, w]
        p[:, 1] = line[:, 1] * (1 - s) + (c[1] + tall) * s + start
        rows.append(p)
    return rows


def _inside(line: np.ndarray, r: np.ndarray) -> list[np.ndarray]:
    return [line - r * 0.004 + [0, 0.02, 0], line - r * 0.003]


def _peak(h: Head, line: np.ndarray, a: np.ndarray, reach: float, half: float, drop: float, slot: str, curve: float = 0.012, thick: float = 0.003) -> Piece:
    """Peak of a cap. half: half angle, drop: how far the tip hangs."""
    use = np.concatenate([np.nonzero(a > 2 * np.pi - half)[0], np.nonzero(a < half)[0]])
    base = line[use]
    aa = np.where(a[use] > np.pi, a[use] - 2 * np.pi, a[use]) / half
    rows = []
    for q in (0, 0.3, 0.6, 0.85, 1.0):
        round_off = np.sqrt(np.maximum(1 - np.abs(aa) ** 2.6, 0)) * q
        p = base + np.stack([base[:, 0] * 0.12 * round_off, -(drop * q ** 0.4 + curve * aa ** 2) * round_off, -reach * round_off], 1)
        rows.append(p)
    under = [p - [0, thick, 0] for p in rows[::-1]]
    x = np.concatenate(rows + under)
    t = mesh.grid(len(rows) * 2, len(use), False)
    if mesh.normals(x, t)[len(use) * 2:len(use) * 3, 1].mean() < 0:
        t = t[:, ::-1]
    p = h.attach(x, t, slot)
    p.v['shade'][len(rows) * len(use):] *= 0.55
    return p


def cap(sex: str) -> Piece:
    """Baseball cap."""
    h = head(sex)
    line, r, a = _line(h, 0.06, 0.022, 0.0125)
    s = _stack(h, [*_inside(line, r), line, line + [0, 0.012, 0], *_dome(line + [0, 0.012, 0], r, 0.088, 8, 2.3)])
    s = s.add(_peak(h, line + r * 0.001 + [0, 0.004, 0], a, 0.068, 0.95, 0.016, 'hat'))
    top = s.x[np.argmax(s.x[:, 1])]
    button = _stack(h, [top + np.stack([np.sin(k * np.pi / 3), 0 * k, -np.cos(k * np.pi / 3)], 1) * w + [0, y, 0] for k in [np.arange(6)] for w, y in ((0.007, -0.002), (0.006, 0.0025))])
    return s.add(button)


def beanie(sex: str) -> Piece:
    """Knitted cap with a turned-up edge."""
    h = head(sex)
    line, r, a = _line(h, 0.052, -0.012, 0.0115)
    up = np.array([0, 1.0, 0])
    cuff = [line - r * 0.003 + up * 0.02, line, line + r * 0.004 - up * 0.001, line + r * 0.007 + up * 0.014, line + r * 0.0065 + up * 0.034, line + r * 0.003 + up * 0.038, line + r * 0.0005 + up * 0.036]
    base = line + up * 0.036
    s = _stack(h, [*cuff, *_dome(base, r, 0.092, 8, 2.1)])
    s.v['shade'][6 * SIDES:7 * SIDES] *= 0.6
    s.v['uv'] = np.stack([np.append(np.tile(a * 0.09 / 0.12, len(s.x) // SIDES), 0), s.x[:, 1] / 0.12], 1)
    return s


def flat_cap(sex: str) -> Piece:
    """Wide tweed cap, pulled forwards over a short peak."""
    h = head(sex)
    line, r, a = _line(h, 0.056, 0.012, 0.012)
    front = 0.5 + 0.5 * np.cos(a)
    up = np.array([0, 1.0, 0])
    c = line.mean(0)
    rows = [*_inside(line, r), line, line + r * 0.003 + up * 0.014]
    wide = line + r * (0.016 + 0.008 * front[:, None]) + up * (0.034 - 0.013 * front[:, None])
    rows.append(wide)
    for w, y in ((0.93, 0.05), (0.75, 0.066), (0.5, 0.074), (0.25, 0.077)):
        p = c + (wide - c) * [w, 0, w]
        p[:, 1] = c[1] + y - 0.014 * front * w + 0.004 * (1 - front) * w
        p[:, 2] -= 0.006 * (1 - w)
        rows.append(p)
    s = _stack(h, rows)
    return s.add(_peak(h, line + r * 0.004 + [0, 0.006, 0], a, 0.05, 0.9, 0.012, 'hat', 0.008))


def fez(sex: str) -> Piece:
    h = head(sex)
    line, r, a = _line(h, 0.064, 0.036, 0.0115)
    c = line.mean(0)
    rows = [*_inside(line, r), line]
    for k in (0.33, 0.66, 0.97, 1.0):
        w = 1 - 0.2 * k - (0.03 if k == 1 else 0)
        p = c + (line - c) * [w, 0, w]
        p[:, 1] = line[:, 1] * (1 - k) + (c[1] + 0.112) * k
        rows.append(p)
    s = _stack(h, rows)
    # Tassel: a cord from the middle over the edge.
    u = np.linspace(0, 1, 9)
    top = c + [0, 0.113, 0]
    cord = top + np.stack([0.075 * np.minimum(u * 1.7, 1), 0.003 - 0.075 * np.maximum(u - 0.56, 0) / 0.44, 0.03 * np.minimum(u * 1.7, 1)], 1)
    from .hair import _tube
    tassel = _tube(h, cord, np.interp(u, [0, 0.6, 0.72, 0.85, 1], [0.002, 0.002, 0.004, 0.0075, 0.009]), 6, ridge=0)
    tassel.f['slot'][:] = 13
    del tassel.v['uv']
    return s.add(tassel)


def helmet(sex: str) -> Piece:
    """Open-face motorcycle helmet with a dark visor pushed down to the brow."""
    h = head(sex)
    c = h.centre + np.array([0, 0.012, 0.0])
    a = np.linspace(0, 2 * np.pi, 49)[:-1]
    ring = np.stack([np.sin(a), 0 * a, -np.cos(a)], 1)
    e = np.radians(np.linspace(-34, 86, 13))
    size = np.array([0.118, 0.13, 0.142])
    x = np.concatenate([c + (ring * np.cos(k) + [0, np.sin(k), 0]) * size for k in e])
    p = h.attach(x, outward(x, mesh.grid(len(e), 48, True), c), 'hat')
    top = np.array([[c[0], c[1] + 0.13, c[2]]])
    p = p.subdivide(rounded=False)
    q = p.x - h.eye
    # Face opening down to the jaw.
    field = np.where(q[:, 2] < 0.075, np.maximum(np.abs(q[:, 0]) - 0.082 - 0.25 * np.maximum(q[:, 2] - 0.03, 0), q[:, 1] - 0.062), 1.0)
    p = p.clip(field)
    for l in p.loops():
        if len(l) > 60:
            p = p.hem(l, thick=0.012, deep=0.03, slot='frame')
    del top
    # Visor
    aa = np.linspace(-1.25, 1.25, 17)
    rows = []
    for y, out in ((0.09, 0.003), (0.074, 0.011), (0.05, 0.015), (0.022, 0.013)):
        el = np.arcsin(np.clip((h.eye[1] + y - c[1]) / 0.13, -1, 1))
        rows.append(c + np.stack([np.sin(aa) * np.cos(el) * (size[0] + out), np.full(17, np.sin(el) * 0.13), -np.cos(aa) * np.cos(el) * (size[2] + out)], 1))
    v = np.concatenate(rows)
    visor = h.attach(v, outward(v, mesh.grid(4, 17, False), c), 'frame')
    return p.add(visor)


def _peaked(sex: str, crown: str, band: str, rise: float) -> Piece:
    """Service cap: straight band, wide flat top that rises at the front, glossy peak, badge."""
    h = head(sex)
    line, r, a = _line(h, 0.056, 0.026, 0.0125)
    up = np.array([0, 1.0, 0])
    front = (0.5 + 0.5 * np.cos(a))[:, None]
    b = _stack(h, [*_inside(line, r), line, line + r * 0.001 + up * 0.034], band, close=False)
    edge = line + r * 0.001 + up * 0.034
    wide = line + r * (0.03 + 0.004 * front) + up * (0.058 + rise * front)
    c = wide.mean(0)
    top = [c + (wide - c) * [w, 1, w] + up * y for w, y in ((0.96, 0.008), (0.7, 0.018), (0.35, 0.024))]
    s = b.add(_stack(h, [edge, (edge + wide) / 2 + r * 0.004 + up * 0.002, wide, *top], crown))
    s = s.add(_peak(h, line + r * 0.002 + up * 0.003, a, 0.052, 0.92, 0.024, 'frame', 0.012))
    i = 0
    n = r[i]
    badge_c = line[i] + n * 0.0035 + up * 0.022
    k = np.arange(8) * np.pi / 4
    disk = badge_c + np.stack([np.cos(k) * 0.011, np.sin(k) * 0.013, 0 * k], 1)
    x = np.concatenate([disk, disk * [1, 1, 1] + n * 0.003, badge_c[None] + n * 0.005])
    t = np.concatenate([mesh.grid(2, 8, True), np.stack([8 + np.arange(8), 8 + (np.arange(8) + 1) % 8, np.full(8, 16)], 1)])
    return s.add(h.attach(x, outward(x, t, h.centre), 'metal'))


def police_cap(sex: str) -> Piece:
    return _peaked(sex, 'hat', 'hat', 0.022)


def captain(sex: str) -> Piece:
    return _peaked(sex, 'reflective', 'hat', 0.014)


def chef(sex: str) -> Piece:
    """Tall pleated toque."""
    h = head(sex)
    line, r, a = _line(h, 0.062, 0.034, 0.0125)
    up = np.array([0, 1.0, 0])
    c = line.mean(0)
    rows = [*_inside(line, r), line, line + up * 0.055]
    pleat = np.cos(a * 10)[:, None]
    for y, w, d in ((0.068, 1.12, 0.004), (0.1, 1.2, 0.006), (0.135, 1.22, 0.007), (0.158, 1.1, 0.006), (0.168, 0.75, 0.003), (0.166, 0.35, 0.001)):
        p = c + (line - c) * [w, 0, w] + r * pleat * d
        p[:, 1] = c[1] + y + 0.01 * np.cos(a) * (y > 0.12)
        rows.append(p)
    return _stack(h, rows)


def sun_hat(sex: str) -> Piece:
    """Straw hat with a wide, slightly wavy brim and a ribbon."""
    h = head(sex)
    line, r, a = _line(h, 0.06, 0.036, 0.0135)
    up = np.array([0, 1.0, 0])
    wave = (0.006 * np.sin(a * 3 + 0.7) + 0.004 * np.sin(a * 5))[:, None]
    brim = [line + r * w + up * (y + wave * w / 0.1) for w, y in ((0.0, 0), (0.035, -0.004), (0.07, -0.011), (0.1, -0.02))]
    under = [p - up * 0.003 for p in brim]
    s = _stack(h, [*under, *brim[::-1]], close=False)
    s.v['shade'][:4 * SIDES] *= 0.6
    crown = _stack(h, [*_inside(line, r), line, line + up * 0.03, *_dome(line + up * 0.03, r, 0.09, 7, 3.0)])
    ribbon = _stack(h, [line + r * 0.0025 + up * 0.002, line + r * 0.0025 + up * 0.024], 'accent', close=False)
    return s.add(crown, ribbon)


def hard_hat(sex: str) -> Piece:
    h = head(sex)
    line, r, a = _line(h, 0.066, 0.034, 0.018)
    up = np.array([0, 1.0, 0])
    front = (0.5 + 0.5 * np.cos(a))[:, None]
    lip = line + r * (0.012 + 0.026 * front ** 3) - up * 0.004
    rows = [*_inside(line, r), line - up * 0.002, lip - up * 0.002, lip + up * 0.001, line + up * 0.006, *_dome(line + up * 0.006, r, 0.098, 9, 2.25)]
    s = _stack(h, rows)
    # Three ridges along the top.
    q = s.x - h.eye
    ridge = np.maximum(np.exp(-(q[:, 0] / 0.012) ** 2), 0.7 * np.exp(-((np.abs(q[:, 0]) - 0.032) / 0.008) ** 2)) * smoothstep(0.1, 0.13, q[:, 1] + 0.02)
    s.x[:, 1] += ridge * 0.006
    return s
