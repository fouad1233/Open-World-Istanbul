"""Haircuts, beards and the headscarf. uv of hair: u across the strands, v along them, in tiles of the strand texture."""
from __future__ import annotations

from scipy.spatial import cKDTree

from .head import B, HAIRLINE, Head, Piece, cloth, head, mesh, noise, np, outward, smoothstep

TILE = 0.12        # metres of hair per repeat of the strand texture


def _ridge(x: np.ndarray) -> np.ndarray:
    return 1 - np.abs((x % 1) * 2 - 1)


def _with_uv(p: Piece, uv: np.ndarray) -> Piece:
    p.v['uv'] = uv
    return p


def _flow_uv(h: Head, x: np.ndarray, whorl: np.ndarray) -> np.ndarray:
    """Strands leave the whorl in all directions."""
    q = x - (h.eye + whorl)
    a = np.arctan2(q[:, 0], -q[:, 2])
    r = np.linalg.norm(q, axis=1)
    return np.stack([a * 0.075 / TILE * 1.6, r / TILE], 1)


def lock(root: np.ndarray, path: np.ndarray, normal: np.ndarray, width: float, tip: float = 0.12) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """A pointed strand: path (k, 3) from root to tip. Returns positions, triangles, uv."""
    k = len(path)
    along = np.gradient(path, axis=0)
    across = np.cross(along, normal)
    across /= np.linalg.norm(across, axis=1, keepdims=True) + 1e-9
    s = np.linspace(0, 1, k)
    w = width * np.minimum(1, (1 - s) * 1.6 + tip) * np.minimum(1, s * 4 + 0.5)
    x = np.stack([path - across * w[:, None], path + normal * (width * 0.35), path + across * w[:, None]], 1).reshape(-1, 3)
    t = mesh.grid(k, 3, False)
    if (mesh.normals(x, t) * np.repeat(normal, 3, 0)).sum() < 0:
        t = t[:, ::-1]
    u0 = (root[0] * 37.7 + root[2] * 91.3) % 1
    uv = np.stack([np.tile([0, width, 2 * width], k) / TILE + u0, np.repeat(s * np.linalg.norm(along, axis=1).sum(), 3) / TILE], 1)
    return x, t, uv


def _locks(h: Head, cap: Piece, roots: np.ndarray, direction, length: float, width: float, lift: float, seed: int, steps: int = 5, curl: float = 0.0) -> Piece:
    """Strands that start on the cap and follow `direction(points)`; they break up the smooth outline."""
    rng = np.random.default_rng(seed)
    parts = []
    n = cap.normals()
    for r in roots:
        i = np.argmin(((cap.x - r) ** 2).sum(1))
        p, nn = cap.x[i].copy(), n[i]
        size = length * rng.uniform(0.7, 1.25)
        path, normals = [p - nn * 0.002], [nn]
        for k in range(1, steps):
            q = direction(p[None])[0]
            q = q - nn * (q @ nn) * 0.8
            p = p + q / np.linalg.norm(q) * size / (steps - 1)
            p = cap.rest_on(p[None], lift * (0.4 + k / steps * (1 + curl)))[0]
            nn = p - cap.rest_on(p[None], 0.0)[0]
            nn /= np.linalg.norm(nn) + 1e-9
            path.append(p)
            normals.append(nn)
        parts.append(lock(r, np.array(path), np.array(normals), width * rng.uniform(0.75, 1.3)))
    t, x, uv = mesh.join(*[(t, x, uv) for x, t, uv in parts])
    out = _with_uv(h.attach(x, t, 'hair'), uv)
    out.v['shade'] = np.tile(np.repeat(np.linspace(0.8, 1.12, steps), 3), len(parts))
    return out


def _cap(h: Head, thickness, line: np.ndarray = HAIRLINE, soft: float = 0.014, whorl=(0.0, 0.1, 0.115), clump: float = 0.0025, freq: float = 26, extra=None) -> Piece:
    """Hair as a layer on the scalp: `thickness(local points)` in metres, thinning out towards the hairline."""
    s = h.fine_skin()
    field = h.scalp_field(s.x, line)
    # A slightly irregular edge.
    field = np.minimum(field + 0.002 * noise(s.x, 0.008, 3), (0.12 - s.v['ear']) * 0.03)
    if extra is not None:
        field = np.minimum(field, extra(h.local(s.x)))
    s = s.clip(field)
    # Crumbs that the irregular edge leaves around the ears would hover there.
    part = mesh.components(s.t, len(s.x))[s.t[:, 0]]
    s = s.keep(np.bincount(part)[part] > 0.1 * len(part))
    q = h.local(s.x)
    edge = np.clip(h.scalp_field(s.x, line), 0, None)
    if extra is not None:
        edge = np.minimum(edge, np.clip(extra(q), 0, None))
    tall = thickness(q) * smoothstep(0, soft, edge) ** 0.6 + 0.0006
    n = mesh.smooth(s.normals(), s.t, 12)
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    uv = _flow_uv(h, s.x, np.array(whorl))
    strands = _ridge(uv[:, 0] * freq / 12 + 0.35 * noise(s.x, 0.03, 5))
    s.x = s.x + n * (tall + clump * (strands - 0.5) * smoothstep(0.004, 0.02, tall))[:, None]
    del s.v['ear']
    s.v['uv'] = uv
    s.v['shade'] = (0.72 + 0.28 * smoothstep(0, soft, edge)) * (0.86 + 0.2 * strands)
    return s.set(slice(None), slot='hair')


def _crown_zone(h: Head, s: Piece) -> Piece:
    """Zone 1 = under a hat."""
    c = h.local(s.centers())
    s.f['zone'][c[:, 1] > 0.062 - (c[:, 2] + 0.02) * 0.3] = 1
    return s


def _short_height(q: np.ndarray, top: float, side: float, nape: float) -> np.ndarray:
    y, z = q[:, 1], q[:, 2]
    k = smoothstep(0.02, 0.085, y)
    back = smoothstep(0.09, 0.16, z)
    return (side * (1 - back) + nape * back + (side * 0.8) * back * smoothstep(-0.06, 0.03, y)) * (1 - k) + top * k


def short(sex: str) -> Piece:
    """Barber's cut: volume on top combed up and to the side, tight sides."""
    h = head(sex)
    s = _cap(h, lambda q: _short_height(q, 0.021, 0.006, 0.004) + 0.012 * smoothstep(0.03, -0.02, q[:, 2]) * smoothstep(0.06, 0.09, q[:, 1]) + 0.004 * noise(q, 0.03, 2) * smoothstep(0.04, 0.08, q[:, 1]))
    rng = np.random.default_rng(4)
    top = s.x[(h.local(s.x)[:, 1] > 0.08)]
    front = top[h.local(top)[:, 2] < 0.012]
    roots = np.concatenate([front[rng.choice(len(front), 16)], top[rng.choice(len(top), 26)]])
    s = s.add(_locks(h, s, roots, lambda p: np.stack([0.75 + 0 * p[:, 0], 0.25 + 0 * p[:, 0], 0.55 + 0 * p[:, 0]], 1), 0.03, 0.0055, 0.0025, 1))
    return _crown_zone(h, s)


def crop(sex: str) -> Piece:
    """Textured crop with a short fringe combed forwards."""
    h = head(sex)
    s = _cap(h, lambda q: _short_height(q, 0.016, 0.0035, 0.0025) + 0.005 * noise(q, 0.022, 7) * smoothstep(0.05, 0.08, q[:, 1]), clump=0.003)
    rng = np.random.default_rng(9)
    top = s.x[(h.local(s.x)[:, 1] > 0.078)]
    front = top[h.local(top)[:, 2] < 0.004]
    roots = np.concatenate([front[rng.choice(len(front), 24)], top[rng.choice(len(top), 24)]])
    s = s.add(_locks(h, s, roots, lambda p: np.stack([(p[:, 0] - h.eye[0]) * 3, -0.35 + 0 * p[:, 0], -1 + 0 * p[:, 0]], 1), 0.02, 0.005, 0.0025, 2))
    return _crown_zone(h, s)


def curly(sex: str) -> Piece:
    h = head(sex)
    woman = sex == 'female'
    line = HAIRLINE.copy()
    if woman:
        line[-5:, 1] -= 0.03
    s = _cap(h, lambda q: (0.027 if woman else 0.022) + (0.007 if woman else 0.003) * smoothstep(0.0, 0.08, q[:, 1]), line, soft=0.02, clump=0)
    n = mesh.smooth(s.normals(), s.t, 6)
    tall = smoothstep(0.0, 0.02, np.clip(h.scalp_field(s.v['p'], line), 0, None))
    # Curls no smaller than the triangles can draw: finer ones folded over and stood out as black splinters.
    curls = 0.7 * noise(s.x, 0.02, 11) + 0.3 * noise(s.x, 0.013, 12)
    s.x = mesh.smooth(s.x + n * ((0.011 if woman else 0.0085) * curls * tall ** 2)[:, None], s.t, 2, 0.4)
    s.v['shade'] = np.clip(0.88 + 0.35 * curls, 0.55, 1.2) * (0.7 + 0.3 * tall)
    return _crown_zone(h, s)


def bald_ring(sex: str) -> Piece:
    h = head(sex)
    s = _cap(h, lambda q: 0.007 + 0.003 * smoothstep(0.1, 0.16, q[:, 2]) + 0.002 * noise(q, 0.012, 3), extra=lambda q: 0.05 - q[:, 1] - 0.35 * np.maximum(0.06 - q[:, 2], 0) + 0.006 * noise(q, 0.02, 8), soft=0.018)
    return s


def _knot(h: Head, elevation: float, lift: float) -> np.ndarray:
    """Point at the back of the head where hair is tied, seen from the centre of the skull."""
    e = np.radians(elevation)
    return h.cast(h.centre[None], np.array([[0, np.sin(e), np.cos(e)]]), lift)[0]


def _pulled(h: Head, tie: np.ndarray, thick: float = 0.0) -> Piece:
    s = _cap(h, lambda q: 0.005 + thick + 0.007 * smoothstep(0.0, 0.05, h.scalp_field(q + h.eye)), whorl=tuple(tie - h.eye), clump=0.0012, freq=60, soft=0.012)
    return _crown_zone(h, s)


def _tube(h: Head, path: np.ndarray, radius: np.ndarray, sides: int, flat: float = 1.0, twist: float = 0.0, ridge: float = 0.12, waves: int = 5) -> Piece:
    along = np.gradient(path, axis=0)
    along /= np.linalg.norm(along, axis=1, keepdims=True)
    side = np.tile([1.0, 0, 0], (len(path), 1))
    side -= along * (side * along).sum(1, keepdims=True)
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    up = np.cross(along, side)
    a = np.linspace(0, 2 * np.pi, sides + 1)[:-1]
    s = np.linspace(0, 1, len(path))
    k = radius[:, None] * (1 + ridge * np.cos(a[None] * waves + s[:, None] * twist))
    x = path[:, None] + side[:, None] * (np.cos(a)[None] * k)[..., None] + up[:, None] * (np.sin(a)[None] * k * flat)[..., None]
    x = x.reshape(-1, 3)
    t = mesh.grid(len(path), sides, True)
    t = outward(x, t, path.mean(0)) if radius.max() * 3 > np.ptp(path[:, 1]) else t
    if ((x - np.repeat(path, sides, 0)) * mesh.normals(x, t)).sum() < 0:
        t = t[:, ::-1]
    p = h.attach(x, t, 'hair')
    length = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    p.v['uv'] = np.stack([np.tile(a * 0.03 / TILE * 1.5, len(path)), np.repeat(length / TILE, sides)], 1)
    p.v['shade'] = np.tile(0.88 + 0.16 * np.cos(a * waves), len(path)) * np.repeat(np.linspace(0.85, 1.1, len(path)), sides)
    return p


def ponytail(sex: str) -> Piece:
    h = head(sex)
    c = _knot(h, 14, 0.008)
    s = _pulled(h, c)
    u = np.linspace(0, 1, 15)
    path = c + np.stack([0.006 * np.sin(u * 5), 0.012 * np.sin(u * 3.1) - 0.2 * u ** 1.25, 0.012 + 0.045 * np.sin(np.minimum(u * 2.6, np.pi * 0.62)) - 0.022 * u], 1)
    r = np.interp(u, [0, 0.08, 0.35, 0.8, 1], [0.011, 0.016, 0.024, 0.017, 0.002])
    tail = _tube(h, path, r, 12, 0.8, 2.0)
    # The tail swings with the neck and chest instead of cutting through them.
    drop = smoothstep(0.35, 1.0, np.repeat(u, 12))
    tail.v['w'][:, B['head']] = 1 - drop * 0.45
    tail.v['w'][:, B['neck']] = drop * 0.3
    tail.v['w'][:, B['chest']] = drop * 0.15
    band = _tube(h, c + np.stack([0 * np.arange(3), 0 * np.arange(3), np.array([0.002, 0.008, 0.014])], 1), np.array([0.013, 0.0155, 0.013]), 10, ridge=0)
    return s.add(tail, band.set(slice(None), slot='accent'))


def bun(sex: str) -> Piece:
    h = head(sex)
    c = _knot(h, 26, 0.022)
    s = _pulled(h, c)
    a = np.linspace(-np.pi / 2, np.pi / 2, 11)
    path = c + np.stack([0 * a, 0.026 * np.sin(a), 0.012 * np.sin(a)], 1)
    knot = _tube(h, path, 0.034 * np.cos(a) ** 0.7 + 0.001, 16, 0.9, 5.0, 0.07, 6)
    return s.add(knot)


def _curtain(h: Head, length: float, volume: float, seed: int, part: float, columns: int = 72, front_low: float = 62, wave: float = 0.0, inward: float = 0.0) -> Piece:
    """Hair that falls from a parting over the skull and hangs down around the neck. `length`: height of the ends relative to the eyes."""
    rng = np.random.default_rng(seed)
    sides = []
    for sign in (-1, 1):
        k = np.linspace(0, 1, columns // 2)
        rows = 44
        s = np.linspace(0, 1, rows)
        start = np.radians(np.interp(k, [0, 1], [8, 186]))
        end = np.radians(np.interp(k, [0, 0.12, 1], [front_low, front_low + 14, 187]))
        clumps = np.repeat(rng.uniform(-1, 1, columns // 8 + 1), 4)[:len(k)]
        clumps = np.convolve(np.pad(clumps, 1, 'edge'), [0.25, 0.5, 0.25], 'valid')
        x = np.zeros((rows, len(k), 3))
        over = 0.5
        for r, q in enumerate(s):
            if q <= over:
                g = q / over
                el = np.radians(88 - 92 * g)
                az = start + (end - start) * smoothstep(0.3 * (1 - k), 1.0, g)
                dirs = np.stack([sign * np.sin(az) * np.cos(el), np.full(len(k), np.sin(el)), -np.cos(az) * np.cos(el)], 1)
                origin = np.tile(h.centre + np.array([sign * part * (1 - g) ** 2, 0, 0]), (len(k), 1))
                puff = volume * (0.45 + 0.55 * smoothstep(0.0, 0.5, g)) * (0.35 + 0.65 * smoothstep(0, 0.16, k))
                x[r] = h.cast(origin, dirs, puff)
            else:
                g = (q - over) / (1 - over)
                if r and s[r - 1] <= over:
                    edge = x[r - 1].copy()
                low = h.eye[1] + length + 0.007 * clumps + 0.015 * (1 - k)
                p = edge.copy()
                p[:, 1] += (low - edge[:, 1]) * g
                # Long strands part at the shoulder: the front ones fall on the chest, the others on the back.
                ahead = k < 0.22
                goal_x = np.where(ahead, 0.06 + 0.2 * k, 0.125 * (1 - (k - 0.22) / 0.78))
                goal_z = np.where(ahead, h.centre[2] - 0.055, h.centre[2] + 0.075)
                fall = smoothstep(0.1, 0.75, g) * (1 if length < -0.2 else 0)
                p[:, 0] += (sign * goal_x - p[:, 0]) * fall
                p[:, 2] += (goal_z - p[:, 2]) * fall
                out = (edge - h.centre) * [1, 0, 1]
                p -= out * inward * g ** 2
                f = h.d.field
                turn = np.where(ahead, -1.0, 1.0)
                for _ in range(14):
                    m = cloth.sample(f.d, f.origin, f.cell, p)
                    push = np.clip(volume * (1 - 0.3 * g) + 0.008 * fall - m[:, 0], 0, 0.015)[:, None]
                    side = np.stack([m[:, 1] * (1 - fall), 0 * turn, m[:, 3] * (1 - fall) + turn * fall], 1)
                    p += side * push
                x[r] = p
        for _ in range(6):
            x[4:-1] = (x[3:-2] + 2 * x[4:-1] + x[5:]) / 4
            x[4:, 1:-1] = (x[4:, :-2] + 2 * x[4:, 1:-1] + x[4:, 2:]) / 4
        ridge = _ridge(np.arange(len(k)) / 4.6 + 0.25 + 0.5 * np.sin(np.arange(len(k)) * 0.9 + seed))
        depth = 0.005 * (0.3 + 0.7 * s)[:, None] * (ridge - 0.5)[None] + wave * np.sin(s * 34 + 0.6 * np.sin(np.arange(len(k)) * 1.7)[:, None]).T * smoothstep(0.4, 0.8, s)[:, None]
        out = (x - h.centre) * [1, 0, 1]
        out /= np.linalg.norm(out, axis=2, keepdims=True) + 1e-9
        x += out * depth[..., None] * smoothstep(0.08, 0.3, s)[:, None, None]
        flat = x.reshape(-1, 3)
        t = mesh.grid(rows, len(k), False)
        t = outward(flat, t, h.centre + np.array([0, -0.05, 0]))
        p = h.attach(flat, t, 'hair', flow=False)
        run = np.concatenate([np.zeros((1, len(k))), np.cumsum(np.linalg.norm(np.diff(x, axis=0), axis=2), 0)])
        p.v['uv'] = np.stack([np.tile(np.arange(len(k)) * 0.0085 / TILE, rows) + (0.37 if sign > 0 else 0), (run / TILE).ravel()], 1)
        p.v['shade'] = (np.tile(0.8 + 0.28 * ridge, (rows, 1)) * (0.86 + 0.2 * s)[:, None]).ravel()
        hang = smoothstep(h.eye[1] - 0.09, h.eye[1] - 0.2, flat[:, 1])
        p.v['w'][:] = 0
        p.v['w'][:, B['head']] = 1 - 0.8 * hang
        p.v['w'][:, B['neck']] = 0.35 * hang
        p.v['w'][:, B['chest']] = 0.45 * hang
        sides.append(p)
    # The scalp itself is covered too, so the parting never shows skin.
    under = _pulled(h, h.eye + np.array([0, 0.105, 0.09]), -0.001)
    return _crown_zone(h, under.add(*sides))


def long(sex: str) -> Piece:
    return _curtain(head(sex), -0.27, 0.012, 5, 0.012, front_low=56, wave=0.004)


def bob(sex: str) -> Piece:
    return _curtain(head(sex), -0.12, 0.014, 8, 0.02, front_low=54, inward=0.16)


def beard(sex: str) -> Piece:
    """Full beard with moustache."""
    h = head(sex)
    s = h.fine_skin()
    q = h.local(s.x)
    x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]
    # Upper edge: sideburn, cheek, moustache; the lips stay free; lower edge under the jaw.
    cheek = np.interp(x, [0, 0.012, 0.03, 0.046, 0.058, 0.066], [-0.044, -0.045, -0.052, -0.045, -0.02, 0.0]) - y
    lips = np.sqrt((x / 0.027) ** 2 + ((y + 0.0685) / 0.0115) ** 2) * 0.012 - 0.012
    low = y + 0.112 + 0.1 * np.maximum(z - 0.03, 0) - 0.25 * np.maximum(z - 0.05, 0)
    back = np.interp(y, [-0.09, -0.05, 0], [0.06, 0.072, 0.079]) - z
    field = np.minimum(np.minimum(cheek, lips), np.minimum(low, back))
    s = s.clip(field + 0.0015 * noise(s.x, 0.006, 4))
    q = h.local(s.x)
    x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]
    n = mesh.smooth(s.normals(), s.t, 8)
    del s.v['ear']
    rim = mesh.loops(s.t)
    away = cKDTree(s.x[np.concatenate(rim)]).query(s.x)[0]
    tall = (0.006 + 0.007 * smoothstep(-0.075, -0.1, y) * smoothstep(0.03, 0.0, x)) * smoothstep(0, 0.012, away) + 0.0005
    s.x = s.x + n * (tall + 0.0016 * noise(s.x, 0.005, 6) * smoothstep(0, 0.01, away))[:, None] + np.array([0, -1.0, 0]) * (tall * 0.5)[:, None]
    s.v['uv'] = np.stack([q[:, 0] / TILE * 1.6 + q[:, 2] / TILE * 1.6 * np.sign(q[:, 0]), q[:, 1] / TILE], 1)
    s.v['shade'] = 0.82 + 0.2 * noise(s.x, 0.006, 9)
    return s.set(slice(None), slot='brow')


def moustache(sex: str) -> Piece:
    h = head(sex)
    s = h.fine_skin()
    q = h.local(s.x)
    x, y = np.abs(q[:, 0]), q[:, 1]
    top = np.interp(x, [0, 0.01, 0.026, 0.036], [-0.0455, -0.0445, -0.052, -0.066]) - y
    low = y - np.interp(x, [0, 0.008, 0.02, 0.03, 0.036], [-0.057, -0.0585, -0.0615, -0.069, -0.076])
    s = s.clip(np.minimum(np.minimum(top, low), np.minimum(0.0355 - x, -q[:, 2] + 0.02)))
    away = cKDTree(s.x[np.concatenate(mesh.loops(s.t))]).query(s.x)[0]
    q = h.local(s.x)
    n = mesh.smooth(s.normals(), s.t, 6)
    del s.v['ear']
    tall = 0.007 * smoothstep(0, 0.006, away) + 0.0006
    s.x = s.x + n * (tall + 0.0008 * noise(s.x, 0.004, 6))[:, None] + np.array([0, -1.0, 0]) * (tall * 0.45)[:, None]
    s.v['uv'] = np.stack([q[:, 1] / TILE * 1.6, np.abs(q[:, 0]) / TILE], 1)
    s.v['shade'] = 0.85 + 0.2 * noise(s.x, 0.005, 9)
    return s.set(slice(None), slot='brow')


def headscarf(sex: str) -> Piece:
    """A square scarf that covers hair, ears and neck; its end lies on the chest, narrower than the shoulders, and a shorter one on the back."""
    h = head(sex)
    d = h.d
    columns = 120
    az = np.linspace(0, 2 * np.pi, columns + 1)[:-1]
    ring = np.stack([np.sin(az), 0 * az, -np.cos(az)], 1)
    c = h.centre
    rows = []
    for el in np.radians(np.linspace(86, -22, 26)):
        dirs = ring * np.cos(el) + [0, np.sin(el), 0]
        # Room for the hair that is gathered at the back.
        knot = 0.02 * np.exp(-((el - 0.1) / 0.5) ** 2) * smoothstep(1.7, 3.0, np.minimum(az, 2 * np.pi - az))
        rows.append(h.cast(np.tile(c, (columns, 1)), dirs, 0.011 + knot))
    front = np.minimum(az, 2 * np.pi - az)
    neck = d.j[B['neck']]
    hem = np.interp(front, [0, 0.5, 1.1, 1.7, 2.4, np.pi], [-0.19, -0.15, -0.075, -0.055, -0.085, -0.15])
    last = rows[-1]
    for k in np.linspace(0, 1, 22)[1:]:
        y = last[:, 1] + (neck[1] + hem - last[:, 1]) * k
        origin = np.stack([np.zeros(columns), y, np.full(columns, neck[2] - 0.02)], 1)
        flare = 0.012 + 0.012 * k
        p = h.cast(origin, ring, flare, 0.3)
        p[:, 1] = y
        top = np.linalg.norm((last - origin)[:, [0, 2]], axis=1)
        r = np.linalg.norm((p - origin)[:, [0, 2]], axis=1)
        soft = np.maximum(r, top * (1 - smoothstep(0, 0.55, k)))
        rows.append(origin + ring * soft[:, None])
    x = np.stack(rows)
    flat = x.reshape(-1, 3)
    t = outward(flat, mesh.grid(len(rows), columns, True), c)
    s = h.attach(flat, t, 'hair', flow=True).subdivide(rounded=False)
    s.x = mesh.smooth(s.x, s.t, 10)
    q = h.local(s.x)
    opening = np.sqrt((q[:, 0] / 0.064) ** 2 + ((q[:, 1] + 0.03) / np.where(q[:, 1] > -0.03, 0.088, 0.071)) ** 2) - 1
    s = s.clip(np.where(q[:, 2] < 0.075, opening * 0.07, 1.0))
    s = s.keep(np.isin(mesh.components(s.t, len(s.x))[s.t[:, 0]], np.argmax(np.bincount(mesh.components(s.t, len(s.x))))))
    # The edge lies on the skin all around the face; the skull part is tight, the part under the chin has cloth to spare.
    face_edge = max(s.loops(), key=lambda l: s.x[l, 1].mean())
    away = cKDTree(s.x[face_edge]).query(s.x)[0]
    tight = s.x.copy()
    for _ in range(25):
        m = cloth.sample(d.field.d, d.field.origin, d.field.cell, tight)
        tight -= m[:, 1:4] * np.clip(m[:, :1] - 0.006, -0.004, 0.004)
    s.x += (tight - s.x) * smoothstep(0.045, 0.0, away)[:, None]
    s.x = mesh.smooth(s.x, s.t, 4)
    q = h.local(s.x)
    loose = smoothstep(-0.03, -0.12, q[:, 1])
    rest = s.x.copy()
    rest[:, [0, 2]] = rest[:, [0, 2]] + (s.x[:, [0, 2]] - [0, c[2]]) * 0.045 * loose[:, None]
    rest[:, 1] -= 0.012 * loose
    near = np.zeros(len(s.x), bool)
    near[face_edge] = True
    near |= (q[:, 1] > 0.03) | (away < 0.012)
    s.x = cloth.drape(s.x, s.t, d.field, rest=rest, bend=4e-7, gap=np.where(q[:, 1] < -0.13, 0.012 + 0.012 * smoothstep(0.12, 0.06, np.abs(q[:, 0])), 0.009), pinned=near, seconds=1.0)
    s.x = mesh.smooth(s.x, s.t, 1, 0.4)
    # Cloth that reached the arms stood on them like a plate: beside the neck it ends where the shoulder begins to slope.
    low, front = neck[1] - 0.03 - s.x[:, 1], smoothstep(neck[2] + 0.02, neck[2] - 0.05, s.x[:, 2])
    side = np.abs(s.x[:, 0] - 0.02 * front * smoothstep(0, 0.12, low)) / (0.088 + 0.012 * front)
    s = s.clip((1 - side ** (2.4 - 0.8 * front) - (np.maximum(low, 0) / (0.105 + 0.065 * front)) ** 1.5) * 0.04)
    s = s.keep(np.isin(mesh.components(s.t, len(s.x))[s.t[:, 0]], np.argmax(np.bincount(mesh.components(s.t, len(s.x))[s.t[:, 0]]))))
    # Folds: hollows that hang from ear to ear below the chin, one end laid over the other, long ones from the back of the head to the nape.
    q, low = h.local(s.x), neck[1] - s.x[:, 1]
    front, rear = smoothstep(neck[2] + 0.01, neck[2] - 0.05, s.x[:, 2]), smoothstep(neck[2] - 0.01, neck[2] + 0.05, s.x[:, 2])
    calm = smoothstep(0.004, 0.035, cKDTree(s.x[np.concatenate(s.loops())]).query(s.x)[0])
    wave = lambda c: (0.5 + 0.5 * np.cos(2 * np.pi * c)) ** 1.4 * calm
    hang = low - 4.5 * (s.x[:, 0] - 0.015) ** 2
    deep = 0.008 * wave(hang / 0.05 + 0.9 * noise(s.x, 0.09, 3)) * (0.65 + 0.5 * noise(s.x, 0.07, 8)) * front * smoothstep(-0.05, -0.02, low)
    deep += 0.007 * wave(s.x[:, 0] / 0.045 + 0.8 * noise(s.x * [1, 0.3, 1], 0.05, 5)) * (0.65 + 0.5 * noise(s.x, 0.07, 9)) * rear * smoothstep(0.02, -0.06, q[:, 1])
    over = (s.x[:, 0] - 0.045) * 0.8 + (low + 0.045) * 0.42
    deep += 0.007 * smoothstep(-0.005, 0.005, over) * calm * front * smoothstep(-0.055, -0.03, low)
    s.x = s.x + s.normals() * deep[:, None]
    # It hangs from head, neck and chest: a lifted arm does not take it along.
    arms = [B[f'{n}.{k}'] for k in 'lr' for n in ('shoulder', 'upperarm', 'forearm')]
    s.v['w'][:, B['chest']] += s.v['w'][:, arms].sum(1)
    s.v['w'][:, arms] = 0
    s.smooth('w', 8)
    for l in s.loops():
        s = s.hem(l, thick=0.003, deep=0.012)
    s.v['uv'] = np.zeros((len(s.x), 2))
    return s
