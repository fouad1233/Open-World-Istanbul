"""Shirts, knitwear, jackets, coats and dresses. Heights are measured on the reference man; `d.unit` scales them for the woman."""
from __future__ import annotations

import cloth

from .base import B, Dummy, Piece, bridge, curve, dummy, mesh, np, settle, smoothstep
from .bottoms import hang, tube


def around_neck(d: Dummy, x: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Angle around the neck (0 = front, pi = nape, sign = side) and the horizontal unit vector away from its axis."""
    r = np.stack([x[:, 0], np.zeros(len(x)), x[:, 2] - (d.j[B['neck']][2] - 0.014)], 1)
    r /= np.linalg.norm(r, axis=1, keepdims=True) + 1e-12
    return np.arctan2(r[:, 0], -r[:, 2]), r


def neckline(d: Dummy, x: np.ndarray, front: float, side: float, back: float, v_low: float = 0.0, v_wide: float = 0.5) -> np.ndarray:
    """Clip field of a neck opening: heights relative to the neck joint at the front, side and nape. `v_low`: extra depth of a V, `v_wide`: its half angle."""
    a, _ = around_neck(d, x)
    a = np.abs(a)
    q = np.where(a < np.pi / 2, smoothstep(0.25, 1.5, a), smoothstep(0.1, 1.5, np.pi - a))
    h = np.where(a < np.pi / 2, front, back) * (1 - q) + side * q
    h = h * d.unit
    if v_low:
        h = h - v_low * d.unit * np.clip(1 - a / v_wide, 0, 1)
    return d.neck + h - x[:, 1]


def torso(d: Dummy, *, hem: float, sleeve: float, neck: np.ndarray | None, ease, arm_ease, span: float = 0.75, rounds: int = 14) -> Piece:
    """Uncut top: `hem` = height of the lower edge, `sleeve` = end on the arm scale of `Dummy.arm`, `ease` = distance from the skin by height, `arm_ease` along the arm."""
    s = d.fine()
    p, on = s.v['p'], d.on_arm(s.v['w'])
    skirted = hem < d.hip + 0.03
    cut = np.minimum(np.maximum(p[:, 1] - max(hem, d.hip + 0.03), (on - 0.5) * 0.4), (sleeve - d.arm(p) * smoothstep(0.2, 0.55, on)) * 0.27)
    if neck is not None:
        cut = np.minimum(cut, neck)
    s = s.clip(cut)
    p, on = s.v['p'], d.on_arm(s.v['w'])
    span = np.maximum(span, smoothstep(d.waist, d.hip + 0.05, p[:, 1]))
    s.x = bridge(s.x, span * smoothstep(d.shoulder + 0.02, d.shoulder - 0.1, p[:, 1]) * smoothstep(0.55, 0.15, on), on > 0.5)
    fixed = np.unique(mesh.boundary_edges(s.t))
    s.x = mesh.smooth(s.x, s.t, 4, 0.5, fixed)
    e = ease(p[:, 1]) * (1 - on) + arm_ease(d.arm(p)) * on
    n = s.normals()
    s.x = s.x + n * e[:, None]
    s.x = mesh.smooth(s.x, s.t, rounds, 0.5, fixed)
    return lengthen(d, s, hem, 0.0, 0.008) if skirted else s


def bottom_loop(s: Piece) -> np.ndarray:
    """The lower edge of the body part of a top (not a sleeve)."""
    return min(s.loops(), key=lambda l: s.x[l, 1].mean() + 5 * (np.abs(s.x[l, 0]).mean() > 0.2))


def lengthen(d: Dummy, s: Piece, end: float, flare: float, step: float = 0.015, pleats: int = 0, depth: float = 0.0) -> Piece:
    """Continues the lower edge downwards around both legs."""
    loop = bottom_loop(s)
    rows = tube(d, s.x[loop], end, flare, max(2, int((s.x[loop, 1].mean() - end) / step)), pleats, depth)
    s, ids = s.extrude(loop, rows)
    hang(d, s, rows, ids)
    s.x = mesh.smooth(s.x, s.t, 6, 0.5, np.unique(mesh.boundary_edges(s.t)))
    return s


def pattern(d: Dummy, s: Piece, length: float, girth: float, arm: float) -> np.ndarray:
    """Rest shape: the start shape with extra length, width and sleeve length."""
    p, on = s.v['p'], smoothstep(0.35, 0.9, d.on_arm(s.v['w']))
    k = np.maximum(d.arm(p), 0)
    rest = s.x.copy()
    y0 = d.neck
    rest = rest * (1 - on[:, None]) + rest * on[:, None]
    rest[:, 1] += (rest[:, 1] - y0) * length * (1 - on)
    rest[:, [0, 2]] *= 1 + girth * (1 - on[:, None]) * smoothstep(d.shoulder, d.shoulder - 0.15, p[:, 1])[:, None]
    for side, sign in (('l', -1), ('r', 1)):
        a, b, c = (d.j[B[f'{n}.{side}']] for n in ('upperarm', 'forearm', 'hand'))
        here = (p[:, 0] * sign > 0) * on
        rest += arm * here[:, None] * (np.minimum(k, 1)[:, None] * (b - a) + np.clip(k - 1, 0, 1)[:, None] * (c - b))
    return rest


def sew(d: Dummy, s: Piece, *, length=0.03, girth=0.02, arm=0.06, bend=8e-7, gap=0.012, cuffs: float | None = None, band: float | None = None, seconds=1.2, rounds=1) -> Piece:
    """Drapes a top. `cuffs`: the sleeve is held from this arm position on; `band`: the hem is held over this height (ribbed edges)."""
    p = s.v['p']
    k = d.arm(p)
    fixed = np.zeros(len(p), bool)
    neck_loop = max(s.loops(), key=lambda l: s.x[l, 1].mean())
    near = np.linalg.norm(s.x[:, None] - s.x[neck_loop][None, ::4], axis=2).min(1) if len(neck_loop) < 900 else np.ones(len(p))
    fixed |= near < 0.012
    on = d.on_arm(s.v['w'])
    if cuffs is not None:
        fixed |= (k > cuffs) & (on > 0.5)
    if band is not None:
        low = s.x[on < 0.3, 1].min()
        fixed |= (s.x[:, 1] < low + band) & (on < 0.3)
    d.drape(s, rest=pattern(d, s, length, girth, arm), bend=bend, gap=gap, pinned=fixed, seconds=seconds)
    settle(s, rounds)
    s.smooth('w', 3)
    return s


def pads(d: Dummy, s: Piece, tall: float) -> Piece:
    """Shoulder pads: the seam at the top of the sleeve is lifted and squared."""
    for side in 'lr':
        c = d.j[B[f'upperarm.{side}']] + np.array([0, 0.05, 0])
        k = np.exp(-(((s.x - c) / [0.05, 0.07, 0.07]) ** 2).sum(1))
        s.x[:, 1] += k * tall
        s.x[:, 0] += np.sign(c[0]) * k * tall * 0.5
    return s


def neck_loop(s: Piece) -> np.ndarray:
    return max(s.loops(), key=lambda l: s.x[l, 1].mean())


def hems(s: Piece, thick: float = 0.004, deep: float = 0.02, above: float = 0.0) -> Piece:
    """Folds every open edge. `above`: pleated edges lower than this stay single; their fold cost half of the triangles and came out in shreds."""
    for l in s.loops():
        if s.v['mark'][l].min() < 0.5 and s.x[l, 1].mean() > above:
            s = s.hem(l, thick=thick, deep=deep)
    return s


def crew(d: Dummy, s: Piece, tall: float = 0.012, thick: float = 0.003, **face) -> Piece:
    """A ribbed band around the neck opening."""
    l = neck_loop(s)
    n, out = s.rim(l, 8)
    _, r = around_neck(d, s.x[l])
    x = s.x[l]
    up = out * 0.5 + np.array([0, 0.5, 0]) - r * 0.15
    rows = [x + n * thick, x + n * thick * 0.9 + up * tall * 0.5, x + n * thick * 0.5 + up * tall, x - n * thick * 0.6 + up * tall * 0.95, x - n * thick * 1.2 - up * tall * 0.6]
    s, ids = s.extrude(l, rows, **face)
    s.v['mark'][ids[-1]] = 1
    s.v['shade'][ids[0]] *= 0.72
    s.v['shade'][ids[-1]] *= 0.3
    return s


def part_loop(d: Dummy, s: Piece, loop: np.ndarray, gap: float) -> np.ndarray:
    """The loop without its front part (|angle| < gap), ordered from one front end around the nape to the other."""
    a, _ = around_neck(d, s.x[loop])
    start = int(np.argmin(np.abs(a)))
    loop, a = np.roll(loop, -start), np.roll(a, -start)
    return loop[np.abs(a) > gap]


def strip(s: Piece, loop: np.ndarray, rows: list[np.ndarray], flip: bool, closed: bool = False, **face) -> tuple[Piece, np.ndarray]:
    """A separate band of cloth whose rows take weights and body points from `loop`. `flip`: the visible side is the inside of the garment (folded over)."""
    k = len(loop)
    t = mesh.grid(len(rows), k, closed, flip=not flip)
    part = Piece(t, {n: np.concatenate([a[loop]] * len(rows)) for n, a in s.v.items()}, {n: np.full(len(t), a[0]) for n, a in s.f.items()})
    part.x = np.concatenate(rows)
    part.v['mark'][:] = 1
    n = len(s.x)
    out = s.add(part.set(slice(None), **face))
    return out, np.arange(n, n + len(part.x)).reshape(len(rows), k)


def leaf(d: Dummy, s: Piece, *, gap: float, stand: float, width: float, points: float, lift: float, spread: float = 0.012, **face) -> Piece:
    """Shirt collar: a stand and a folded leaf that lies on the shoulders and ends in points at the front."""
    edge = part_loop(d, s, neck_loop(s), gap)
    x = s.x[edge]
    a, r = around_neck(d, x)
    for _ in range(10):
        r[1:-1] = (r[:-2] + r[1:-1] * 2 + r[2:]) / 4
    r /= np.linalg.norm(r, axis=1, keepdims=True)
    front = smoothstep(1.5, gap, np.abs(a))
    up = np.array([0, 1.0, 0])
    w = (width + points * front ** 1.5)[:, None]
    # Collar points look forwards and down.
    fall = -up + np.stack([np.sign(a) * 0.6 * front, 0 * a, -0.45 * front], 1)
    fall /= np.linalg.norm(fall, axis=1, keepdims=True)
    h = (stand * (1 - 0.35 * front))[:, None]
    top = x + up * h - r * 0.007
    rows = [x - up * 0.004, x + up * h * 0.5 - r * 0.001, top, top + r * 0.0035 + up * 0.002, top + r * 0.008 - up * 0.002]
    rows += [top + r * (0.008 + spread * q) + fall * w * q for q in (0.35, 0.7, 1.0)]
    for i in range(5, len(rows)):
        above = s.rest_on(rows[i], lift)
        # Only the part that would sink into the shoulders is lifted.
        inside = (np.einsum('nk,nk->n', above - rows[i], r) > 0) | (above[:, 1] > rows[i][:, 1])
        rows[i] = np.where(inside[:, None], above, rows[i])
    under = [rows[-1] - r * 0.002 + up * 0.001, rows[5] - r * 0.004 - up * 0.004]
    s, ids = strip(s, edge, rows + under, True, zone=3, **face)
    s.v['shade'][ids[-1]] *= 0.3
    s.v['shade'][ids[0]] *= 0.5
    return s


def band_collar(d: Dummy, s: Piece, *, gap: float, tall: float, lean: float = 0.0, thick: float = 0.005, **face) -> Piece:
    """Stand-up collar of a zipped jacket."""
    edge = part_loop(d, s, neck_loop(s), gap)
    x = s.x[edge]
    a, r = around_neck(d, x)
    front = smoothstep(1.2, gap, np.abs(a))
    up = np.array([0, 1.0, 0])
    h = (tall * (1 - 0.15 * front))[:, None]
    o = (0.004 + lean * front)[:, None]
    rows = [x + up * h * 0.33 + r * o * 0.6, x + up * h * 0.7 + r * o, x + up * h + r * o * 1.2, x + up * h * 1.02 + r * (o * 1.2 - thick), x + up * h * 0.5 + r * (o - thick), x + r * -thick]
    s, ids = s.extrude(edge, rows, closed=False, zone=3, **face)
    s.v['mark'][ids[-1]] = 1
    s.v['shade'][ids[-1]] *= 0.35
    s.v['shade'][ids[-2]] *= 0.7
    return s


def lapel(d: Dummy, s: Piece, *, button: float, wide: float, collar: float, notch: float, lift: float, **face) -> Piece:
    """Folded front edges of a jacket: lapels up to the notch, then the collar around the nape. `notch`: height above which the collar starts."""
    loop = neck_loop(s)
    x = s.x[loop]
    start = int(np.argmin(np.where(x[:, 2] < 0, x[:, 1], 9)))
    loop = np.roll(loop, -start)
    x = s.x[loop]
    use = (x[:, 1] > button) | (x[:, 2] > 0)
    loop = loop[use]
    n_all, out_all = s.rim(loop, 10)
    x = s.x[loop]
    a, r = around_neck(d, x)
    y = x[:, 1]
    span = notch - button
    q = np.clip((y - button) / span, 0, 1)
    lap = wide * np.minimum(q * 1.25, 1) ** 0.75
    is_front = np.abs(a) < 1.75
    w = np.where((y < notch) & is_front, lap, collar)
    # The notch itself: a short dip between lapel and collar.
    w *= 1 - 0.55 * np.exp(-((y - notch) / 0.006) ** 2) * is_front
    w[:2] = w[-2:] = 0.004
    away = -out_all
    rows = [x + n_all * 0.004 + out_all * 0.003]
    for k in (0.15, 0.4, 0.7, 1.0):
        rows.append(s.rest_on(x + n_all * 0.006 + away * (w * k)[:, None], lift * (0.8 + 0.5 * np.sin(k * np.pi))))
    out = (rows[-1] - rows[-2]) / (np.linalg.norm(rows[-1] - rows[-2], axis=1, keepdims=True) + 1e-9)
    under = [s.rest_on(rows[-1] - out * 0.001, lift * 0.35), s.rest_on(rows[2], 0.0005)]
    s, ids = strip(s, loop, [x - n_all * 0.003 - out_all * 0.012, *rows, *under], True, **face)
    s.v['shade'][ids[-1]] *= 0.3
    return s


def open_front(d: Dummy, x: np.ndarray, button: float, slope: float, top: float, below: float = 0.0) -> np.ndarray:
    """Clip field of a jacket front: a V above the button and, with `below`, rounded fronts under it. Metres from the edge."""
    y, side = x[:, 1], np.abs(x[:, 0])
    v = side - np.maximum(y - button, 0) * slope
    if below:
        v = np.minimum(v, side - np.maximum(button - 0.02 - y, 0) ** 1.6 * below)
    v = np.where(y > button, v, np.where(below > 0, v, 1.0))
    front = x[:, 2] < d.j[B['neck']][2] - 0.01
    return np.where(front, v, 1.0)


# ---------------------------------------------------------------- the garments

def tshirt(sex: str) -> Piece:
    d = dummy(sex)
    s = torso(d, hem=d.hip - 0.055, sleeve=0.6, neck=neckline(d, d.fine().x, -0.072, -0.004, -0.04),
              ease=lambda y: curve(y, (d.hip - 0.1, 0.02), (d.waist, 0.024), (d.shoulder - 0.15, 0.014), (d.shoulder, 0.005), (d.neck, 0.004)),
              arm_ease=lambda k: curve(k, (0, 0.008), (0.3, 0.018), (0.6, 0.026)))
    s = sew(d, s, length=0.02, girth=0.03, arm=0.02, bend=6e-7, gap=0.009)
    s = crew(d, s)
    return hems(s, thick=0.003)


def jersey(sex: str) -> Piece:
    d = dummy(sex)
    s = torso(d, hem=d.hip - 0.075, sleeve=0.72, neck=neckline(d, d.fine().x, -0.07, -0.004, -0.04, 0.045, 0.6),
              ease=lambda y: curve(y, (d.hip - 0.1, 0.03), (d.waist, 0.036), (d.shoulder - 0.15, 0.022), (d.shoulder, 0.006), (d.neck, 0.004)),
              arm_ease=lambda k: curve(k, (0, 0.012), (0.3, 0.026), (0.72, 0.036)))
    s = sew(d, s, length=0.02, girth=0.05, arm=0.02, bend=1.5e-6, gap=0.009)
    s = crew(d, s, 0.014, slot='accent')
    return hems(s, thick=0.003)


def layered(d: Dummy, s: Piece) -> Piece:
    """Zones of a shirt: 1 = under a sleeveless vest, 2 = behind an apron."""
    c, on = s.centers('p'), d.on_arm(s.v['w'])[s.t].mean(1)
    front = c[:, 2] < d.j[B['neck']][2] - 0.01
    neck, _ = around_neck(d, c)
    r = np.hypot(c[:, 0], c[:, 2] - d.j[B['neck']][2] + 0.014)
    # Between the edges of the V neck the shirt shows, but only down to the waist.
    v = np.where(front & (c[:, 1] > d.waist), np.abs(c[:, 0]) - np.maximum(c[:, 1] - (d.shoulder - 0.18), 0) * 0.42 > 0.035, True)
    vest = (on < 0.25) & v & ((r > 0.125) | (c[:, 1] < d.shoulder - 0.06)) & ((s.v['mark'][s.t].max(1) < 0.5) | (c[:, 1] < d.waist))
    s.f['zone'][vest] = 1
    apron = vest & front & (c[:, 1] < d.shoulder - 0.13) & (np.abs(c[:, 0]) < curve(c[:, 1], (d.waist, 0.14), (d.waist + 0.07, 0.1), (d.shoulder - 0.1, 0.075)))
    s.f['zone'][apron] = 2
    return s


def shirt(sex: str) -> Piece:
    d = dummy(sex)
    f = d.fine().x
    s = torso(d, hem=d.hip - 0.06, sleeve=1.97, neck=neckline(d, f, -0.058, 0.008, -0.026, 0.06, 0.45),
              ease=lambda y: curve(y, (d.hip - 0.1, 0.02), (d.waist, 0.026), (d.shoulder - 0.15, 0.015), (d.shoulder, 0.005), (d.neck, 0.004)),
              arm_ease=lambda k: curve(k, (0, 0.012), (0.5, 0.02), (1.7, 0.021), (1.82, 0.012), (2, 0.01)))
    # Shirt tails: the hem curves up at the sides.
    side = smoothstep(0.05, 0.15, np.abs(s.v['p'][:, 0])) * (d.on_arm(s.v['w']) < 0.3)
    s = s.clip(np.where(s.v['p'][:, 1] < d.hip + 0.1, s.v['p'][:, 1] - (d.hip - 0.06) - side * 0.035, 1.0))
    s = sew(d, s, length=0.025, girth=0.04, arm=0.085, bend=5e-7, gap=0.009, cuffs=1.84)
    s = leaf(d, s, gap=0.38, stand=0.03, width=0.046, points=0.03, lift=0.007)
    return layered(d, hems(s, thick=0.0025))


def sweater(sex: str) -> Piece:
    d = dummy(sex)
    s = torso(d, hem=d.hip - 0.03, sleeve=2.0, neck=neckline(d, d.fine().x, -0.06, 0.004, -0.03),
              ease=lambda y: curve(y, (d.hip - 0.03, 0.013), (d.hip + 0.02, 0.026), (d.waist, 0.034), (d.shoulder - 0.15, 0.02), (d.shoulder, 0.01), (d.neck, 0.006)),
              arm_ease=lambda k: curve(k, (0, 0.016), (0.5, 0.025), (1.75, 0.026), (1.86, 0.011), (2, 0.01)))
    s = sew(d, s, length=0.022, girth=0.03, arm=0.07, bend=1.2e-7, gap=0.013, cuffs=1.87, band=0.05, rounds=3)
    s = crew(d, s, 0.018, 0.005)
    return hems(s, thick=0.006)


def hood(d: Dummy, s: Piece) -> Piece:
    """A hood that lies folded on the back: a soft roll around the neck that grows into a pouch behind the nape."""
    a = np.linspace(-np.pi, np.pi, 73)[1:]
    around = np.linspace(0, 2 * np.pi, 15)[:-1]
    back = smoothstep(0.7, 2.9, np.abs(a))[:, None]
    axis = d.j[B['neck']] + np.array([0, 0, -0.014])
    r = np.stack([np.sin(a), 0 * a, -np.cos(a)], 1)
    up = np.array([0, 1.0, 0])
    thick, tall = 0.012 + 0.028 * back, 0.017 + 0.05 * back
    path = axis + r * (0.082 + 0.012 * back) + up * (-0.036 + 0.006 * np.cos(2 * a)[:, None] - 0.05 * back)
    path = s.rest_on(path, thick[:, 0] * 0.7)
    n = path - s.rest_on(path, 0.0)
    # Even turns: where the shirt has a fold the roll would cross itself.
    for _ in range(12):
        n = 0.5 * n + 0.25 * (np.roll(n, 1, 0) + np.roll(n, -1, 0))
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    along = np.roll(path, -1, 0) - np.roll(path, 1, 0)
    along /= np.linalg.norm(along, axis=1, keepdims=True)
    high = np.cross(along, n)
    # One sign for the whole ring; at the nape `high` lies nearly flat and would flip from row to row.
    high *= np.sign(high[:, 1].sum())
    c, q = np.cos(around)[None, :, None], np.sin(around)[None, :, None]
    # The free edge of the hood falls outwards, the pouch hangs in a soft point.
    x = path[:, None] + n[:, None] * thick[:, None] * (c + 0.35 * back[:, None] * q) + high[:, None] * tall[:, None] * (q - 0.55 * back[:, None] * (0.5 - 0.5 * q))
    x = x + n[:, None] * (0.004 * back[:, None] * np.cos(a[:, None, None] * 6) * np.sin(around[None, :, None] * 2))
    rows, cols = x.shape[:2]
    x = x.reshape(-1, 3)
    t = np.concatenate([mesh.grid(rows, cols, True), mesh.grid(2, cols, True) + 0])
    last, first = (rows - 1) * cols, 0
    t[-2 * cols:] = np.where(t[-2 * cols:] >= cols, t[-2 * cols:] - cols + first, t[-2 * cols:] + last)
    if ((x - np.repeat(path, cols, 0)) * mesh.normals(x, t)).sum() < 0:
        t = t[:, ::-1]
    w = np.zeros((len(x), 26))
    w[:, B['chest']], w[:, B['neck']] = 0.85, 0.15
    part = Piece.make(t, x, w, np.repeat(path - n * thick, cols, 0))
    part.v['shade'] = np.repeat(np.ones(rows), cols) * np.tile(1 - 0.45 * np.clip(-np.cos(around - 1.2), 0, 1), rows)
    return s.add(part.subdivide())


def hoodie(sex: str) -> Piece:
    d = dummy(sex)
    s = torso(d, hem=d.hip - 0.05, sleeve=2.0, neck=neckline(d, d.fine().x, -0.064, 0.002, -0.034),
              ease=lambda y: curve(y, (d.hip - 0.05, 0.016), (d.hip, 0.034), (d.waist, 0.042), (d.shoulder - 0.15, 0.026), (d.shoulder, 0.012), (d.neck, 0.007)),
              arm_ease=lambda k: curve(k, (0, 0.02), (0.5, 0.03), (1.75, 0.031), (1.86, 0.012), (2, 0.011)))
    s = sew(d, s, length=0.03, girth=0.03, arm=0.08, bend=2e-7, gap=0.013, cuffs=1.87, band=0.05, rounds=2)
    s = crew(d, s, 0.014, 0.006)
    return hood(d, hems(s, thick=0.006))


def jacket(sex: str) -> Piece:
    """Zipped, open at the top, ribbed hem and cuffs."""
    d = dummy(sex)
    f = d.fine().x
    zip_top = d.shoulder - 0.13
    neck = np.minimum(neckline(d, f, -0.045, 0.006, -0.024), open_front(d, f, zip_top, 0.28, 0))
    s = torso(d, hem=d.hip - 0.02, sleeve=2.02, neck=neck,
              ease=lambda y: curve(y, (d.hip - 0.02, 0.018), (d.hip + 0.03, 0.036), (d.waist, 0.042), (d.shoulder - 0.15, 0.03), (d.shoulder, 0.016), (d.neck, 0.011)),
              arm_ease=lambda k: curve(k, (0, 0.024), (0.5, 0.032), (1.75, 0.032), (1.88, 0.014), (2, 0.013)))
    s = sew(d, s, length=0.028, girth=0.02, arm=0.07, bend=1.5e-7, gap=0.018, cuffs=1.89, band=0.055, rounds=2)
    s = band_collar(d, s, gap=0.3, tall=0.05, lean=0.014)
    return hems(s, thick=0.006)


def suit(sex: str) -> Piece:
    d = dummy(sex)
    f = d.fine().x
    button = d.waist + 0.07 * d.unit
    neck = np.minimum(neckline(d, f, -0.045, 0.004, -0.03), open_front(d, f, button, 0.27, 0, 1.1))
    s = torso(d, hem=d.hip - 0.09, sleeve=1.96, neck=neck, span=0.95,
              ease=lambda y: curve(y, (d.hip - 0.1, 0.03), (d.hip, 0.026), (d.waist, 0.024), (d.shoulder - 0.15, 0.022), (d.shoulder, 0.016), (d.neck, 0.01)),
              arm_ease=lambda k: curve(k, (0, 0.021), (0.5, 0.024), (1.96, 0.024)), rounds=20)
    pads(d, s, 0.014)
    s = sew(d, s, length=0.008, girth=0.0, arm=0.035, bend=4e-8, gap=0.017, rounds=3, seconds=0.9)
    s = lapel(d, s, button=button + 0.012, wide=0.08, collar=0.042, notch=d.shoulder + 0.012, lift=0.0055)
    return hems(s, thick=0.004)


def coat(sex: str) -> Piece:
    """Wool overcoat to just above the knee."""
    d = dummy(sex)
    f = d.fine().x
    button = d.waist + 0.13 * d.unit
    neck = np.minimum(neckline(d, f, -0.04, 0.002, -0.03), open_front(d, f, button, 0.3, 0))
    s = torso(d, hem=d.hip + 0.031, sleeve=2.06, neck=neck, span=1.0,
              ease=lambda y: curve(y, (d.hip, 0.04), (d.waist, 0.04), (d.shoulder - 0.15, 0.034), (d.shoulder, 0.022), (d.neck, 0.014)),
              arm_ease=lambda k: curve(k, (0, 0.03), (0.5, 0.034), (2.06, 0.034)), rounds=20)
    s = lengthen(d, s, d.knee + 0.05, 0.05, 0.016)
    pads(d, s, 0.012)
    s = sew(d, s, length=0.01, girth=0.015, arm=0.04, bend=6e-8, gap=0.024, rounds=3)
    s = lapel(d, s, button=button + 0.012, wide=0.095, collar=0.06, notch=d.shoulder, lift=0.008)
    return hems(s, thick=0.006)


def dress(sex: str) -> Piece:
    """Fitted above the waist, a swinging skirt to the calf, elbow sleeves."""
    d = dummy(sex)
    s = torso(d, hem=d.waist - 0.01, sleeve=0.95, neck=neckline(d, d.fine().x, -0.085, -0.008, -0.045), span=0.7,
              ease=lambda y: curve(y, (d.waist, 0.008), (d.shoulder - 0.15, 0.012), (d.shoulder, 0.005), (d.neck, 0.004)),
              arm_ease=lambda k: curve(k, (0, 0.01), (0.5, 0.02), (0.95, 0.034)))
    s = lengthen(d, s, d.knee - 0.16, 0.16, 0.014, 9, 0.012)
    waist = np.abs(s.x[:, 1] - (d.waist - 0.01)) < 0.012
    rest = pattern(d, s, 0.0, 0.0, 0.03)
    low = s.x[:, 1] < d.waist - 0.01
    rest[low] = s.x[low] * [1.03, 1.02, 1.03]
    fixed = waist | (s.x[:, 1] > d.neck - 0.03)
    fixed[neck_loop(s)] = True
    d.drape(s, rest=rest, bend=1e-6, gap=0.008, pinned=fixed, seconds=1.4)
    settle(s, 2).smooth('w', 2)
    s = crew(d, s, 0.006, 0.002)
    return hems(s, thick=0.003, deep=0.03, above=d.knee + 0.1)


def robe(sex: str) -> Piece:
    """Long loose overgarment to the ankles with wide sleeves (cübbe, ferace)."""
    d = dummy(sex)
    f = d.fine().x
    s = torso(d, hem=d.hip + 0.06, sleeve=1.93, neck=neckline(d, f, -0.05, 0.006, -0.026, 0.05, 0.4), span=1.0,
              ease=lambda y: curve(y, (d.hip, 0.05), (d.waist, 0.045), (d.shoulder - 0.15, 0.03), (d.shoulder, 0.012), (d.neck, 0.007)),
              arm_ease=lambda k: curve(k, (0, 0.03), (0.5, 0.042), (1.2, 0.05), (1.93, 0.062)), rounds=18)
    s = lengthen(d, s, 0.10, 0.12, 0.017, 11, 0.012)
    s = sew(d, s, length=0.01, girth=0.03, arm=0.03, bend=4e-7, gap=0.02, rounds=2, seconds=1.4)
    s = band_collar(d, s, gap=0.42, tall=0.028, lean=0.004, thick=0.003)
    return hems(s, thick=0.004, deep=0.03, above=d.knee)
