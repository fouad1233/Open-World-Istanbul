"""Trousers, shorts and skirts on the reference bodies."""
from __future__ import annotations

from .base import B, Dummy, Piece, bridge, curve, dummy, mesh, np, settle, smoothstep


def _legs(d: Dummy, ease, end: float, tube: float, span: float = 0.4) -> Piece:
    """Both legs down to height `end`. `ease(y)` = distance from the skin, `tube` = half width of the leg opening, `span` = how flat the seat is."""
    s = d.fine()
    y, cut = s.x[:, 1], max(end, d.ankle + 0.045)
    s = s.clip(np.minimum(np.minimum(d.waist + 0.012 - y, y - cut), 0.5 - d.on_arm(s.v['w'])))
    s.x = bridge(s.x, span * smoothstep(d.hip - 0.1, d.hip + 0.02, s.x[:, 1]))
    n = s.normals()
    s.x = s.x + n * ease(s.x[:, 1])[:, None]
    fixed = np.unique(mesh.boundary_edges(s.t))
    s.x = mesh.smooth(s.x, s.t, 14, 0.5, fixed)
    if cut > end:
        for loop in [l for l in s.loops() if s.x[l, 1].mean() < d.hip]:
            x = s.x[loop]
            side = np.sign(x[:, 0].mean())
            c = np.array([side * abs(d.j[B['foot.l']][0]), 0, d.j[B['foot.l']][2] + 0.002])
            r = (x - c) * [1, 0, 1]
            r /= np.linalg.norm(r, axis=1, keepdims=True)
            # The hem rests on the instep and hangs lower at the heel.
            low = end + 0.026 * smoothstep(-0.3, 1.0, -r[:, 2])
            goal = c + r * [tube, 0, tube * 1.12]
            count = int(np.ceil((cut - end) / 0.0085))
            rows = []
            for k in range(1, count + 1):
                q = k / count
                row = x + (goal - x) * smoothstep(0, 0.8, q)
                row[:, 1] = cut + (low - cut) * q
                rows.append(row)
            s, _ = s.extrude(loop, rows)
    return s


def _sew(d: Dummy, s: Piece, slack: float, bend: float, *, gap: float = 0.006, seconds: float = 1.3, slack_from: float = 9.0, thick: float = 0.004) -> Piece:
    """Drapes with extra cloth in the length (`slack`), folds the edges."""
    y = s.x[:, 1]
    band = y > y.max() - 0.03
    # Extra length is wanted at the bottom, where trousers break over the shoe.
    k = 1 + slack * (0.35 + 0.65 * smoothstep(slack_from, 0.1, y)) if slack_from < 9 else np.full(len(y), 1 + slack)
    order = np.argsort(y)
    stretched = np.empty_like(y)
    ys, ks = y[order], k[order]
    stretched[order] = np.concatenate([[0], np.cumsum(np.diff(ys) * (ks[1:] + ks[:-1]) / 2)])
    rest = s.x.copy()
    rest[:, 1] = stretched
    d.drape(s, rest=rest, bend=bend, pinned=band, gap=gap, seconds=seconds)
    settle(s, 2)
    s.smooth('w', 4)
    for loop in s.loops():
        s = s.hem(loop, thick=thick)
    return waisted(d, s.set(slice(None), slot='bottom'))


def waisted(d: Dummy, s: Piece) -> Piece:
    """Zone 1 = the part that an untucked top covers."""
    s.f['zone'][s.centers('p')[:, 1] > d.hip + 0.05] = 1
    return s


def jeans(sex: str) -> Piece:
    d = dummy(sex)
    s = _legs(d, lambda y: curve(y, (0.1, 0.016), (d.knee, 0.012), (d.knee + 0.2, 0.009), (d.hip, 0.007), (d.waist, 0.006)), 0.05, 0.068)
    return _sew(d, s, 0.042, 6e-7, slack_from=0.62, thick=0.003)


def trousers(sex: str) -> Piece:
    d = dummy(sex)
    s = _legs(d, lambda y: curve(y, (0.1, 0.034), (d.knee, 0.026), (d.knee + 0.2, 0.018), (d.hip, 0.010), (d.waist, 0.006)), 0.046, 0.08)
    return _sew(d, s, 0.028, 4e-7, slack_from=0.5, thick=0.003)


def shorts(sex: str) -> Piece:
    d = dummy(sex)
    s = _legs(d, lambda y: curve(y, (d.knee, 0.036), (d.knee + 0.2, 0.026), (d.hip, 0.012), (d.waist, 0.006)), d.knee - 0.01, 0.1)
    return _sew(d, s, 0.03, 1e-6)


def shalwar(sex: str) -> Piece:
    """Wide, with a low crotch, gathered above the ankle."""
    d = dummy(sex)
    s = _legs(d, lambda y: curve(y, (0.1, 0.02), (0.2, 0.055), (d.knee, 0.06), (d.knee + 0.2, 0.05), (d.hip, 0.028), (d.waist, 0.007)), d.ankle + 0.05, 0.06, 0.8)
    # The cloth between the legs hangs lower than the body.
    inner = smoothstep(0.1, 0.0, np.abs(s.x[:, 0])) * smoothstep(d.hip - 0.4, d.hip - 0.12, s.x[:, 1]) * smoothstep(d.hip, d.hip - 0.06, s.x[:, 1])
    s.x[:, 1] -= inner * 0.1
    s.x = mesh.smooth(s.x, s.t, 20, 0.5, np.unique(mesh.boundary_edges(s.t)))
    y = s.x[:, 1]
    pinned = (y > y.max() - 0.03) | (y < y.min() + 0.012)
    d.drape(s, rest=s.x * [1.04, 1.12, 1.04], bend=4e-7, pinned=pinned, seconds=1.4)
    settle(s, 2)
    s.smooth('w', 6)
    for loop in s.loops():
        s = s.hem(loop)
    return waisted(d, s.set(slice(None), slot='bottom'))


def tube(d: Dummy, top: np.ndarray, end: float, flare: float, rows: int, pleats: int = 0, depth: float = 0.0) -> list[np.ndarray]:
    """Rows of a skirt that starts at the points `top` (n, 3) and hangs around both legs; `flare` = growth of the half width at the hem."""
    c = np.array([0, 0, d.j[B['hips']][2]])
    a = np.arctan2(top[:, 2] - c[2], top[:, 0])
    u = np.stack([np.cos(a), np.zeros_like(a), np.sin(a)], 1)
    legs = d.v[:13380]
    legs = legs[(np.abs(legs[:, 0]) < 0.27) & (legs[:, 1] < top[:, 1].max() + 0.02) & (d.on_arm(d.w[:13380]) < 0.05)]
    start = np.linalg.norm((top - c)[:, [0, 2]], axis=1)
    out, reach = [], start.copy()
    y0 = top[:, 1]
    for k in range(1, rows + 1):
        q = k / rows
        y = y0 + (end - y0) * q
        # Support function of both legs together: a skirt spans the gap between them.
        near = legs[np.abs(legs[:, 1] - y.mean()) < 0.035]
        support = ((near - c) @ u.T).max(0) + 0.022
        reach = np.maximum(reach * 1.0, support)
        r = np.maximum(start + flare * q ** 0.85, reach if q < 0.5 else support)
        if pleats:
            r = r + depth * q ** 0.7 * np.cos(a * pleats)
        out.append(np.stack([c[0] + u[:, 0] * r, y, c[2] + u[:, 2] * r], 1))
    return out


def hang(d: Dummy, piece: Piece, rows: list[np.ndarray], ids: list[np.ndarray]) -> None:
    """Weights and body points of skirt rows: hips above, thighs below, shins from the knee on.
    Below the knee nearly everything hangs on the shins: shared half and half with the thighs the hem folded up into itself as soon as somebody sat down.
    Each side also follows the other leg a little, the more the lower, so a step does not tear the cloth in two."""
    for x, i in zip(rows, ids):
        y = x[:, 1]
        below = smoothstep(d.knee + 0.05, d.knee - 0.22, y)
        side = 0.5 + (smoothstep(-0.14, 0.14, x[:, 0]) - 0.5) * (1 - 0.35 * below)
        thigh = smoothstep(d.hip + 0.03, d.hip - 0.16, y) * 0.97
        shin = smoothstep(d.knee + 0.07, d.knee - 0.09, y) * 0.94
        w = np.zeros((len(x), 26))
        w[:, B['hips']] = 1 - thigh
        for s, k in (('l', 1 - side), ('r', side)):
            w[:, B[f'thigh.{s}']] = thigh * k * (1 - shin)
            w[:, B[f'shin.{s}']] = thigh * k * shin
        piece.v['w'][i] = w
        # Follow the outside of the legs at this height.
        piece.v['p'][i] = np.stack([np.clip(x[:, 0], -0.17, 0.17), y, np.clip(x[:, 2], -0.12, 0.12)], 1)


def _skirt(sex: str, end: float, flare: float, pleats: int, depth: float, bend: float, slack: float) -> Piece:
    d = dummy(sex)
    s = d.fine()
    y = s.x[:, 1]
    s = s.clip(np.minimum(np.minimum(d.waist + 0.012 - y, y - (d.hip + 0.02)), 0.5 - d.on_arm(s.v['w'])))
    s.x = bridge(s.x, smoothstep(d.waist, d.waist - 0.05, s.x[:, 1]))
    s.x = mesh.smooth(s.x + s.normals() * 0.009, s.t, 12, 0.5, np.unique(mesh.boundary_edges(s.t)))
    loop = min(s.loops(), key=lambda l: s.x[l, 1].mean())
    rows = tube(d, s.x[loop], end, flare, int((d.hip - end) / 0.014), pleats, depth)
    s, ids = s.extrude(loop, rows)
    hang(d, s, rows, ids)
    s.x = mesh.smooth(s.x, s.t, 6, 0.5, np.unique(mesh.boundary_edges(s.t)))
    y = s.x[:, 1]
    d.drape(s, rest=s.x * [1 + slack, 1.02, 1 + slack], bend=bend, pinned=y > y.max() - 0.03, seconds=1.4)
    settle(s, 2)
    # Only the waist is folded: a fold along the pleats of the hem cost half of the triangles and came out in shreds.
    s = s.hem(max(s.loops(), key=lambda l: s.x[l, 1].mean()), deep=0.03)
    return waisted(d, s.set(slice(None), slot='bottom'))


def skirt(sex: str) -> Piece:
    d = dummy(sex)
    return _skirt(sex, d.knee - 0.03, 0.08, 0, 0, 4e-7, 0.012)


def long_skirt(sex: str) -> Piece:
    d = dummy(sex)
    return _skirt(sex, 0.1, 0.15, 13, 0.016, 1e-6, 0.03)
