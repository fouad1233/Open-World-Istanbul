"""Things worn over or under a top: shirt fronts with a tie, knitted and safety vests, aprons, belts."""
from __future__ import annotations

from .base import B, Dummy, Piece, bridge, curve, dummy, mesh, np, settle, smoothstep
from .tops import around_neck, crew, hems, layered, leaf, lengthen, neck_loop, neckline, open_front, sew, torso


def _front(d: Dummy, lift: float, low: float, wide: float, neck: tuple) -> Piece:
    """The part of a shirt that shows between lapels: chest and a full collar line."""
    f = d.fine()
    x, on = f.v['p'], d.on_arm(f.v['w'])
    a, _ = around_neck(d, x)
    ring = np.minimum(x[:, 1] - (d.neck - 0.085 * d.unit), 0.3 - on)
    chest = np.minimum(np.minimum(x[:, 1] - low, wide - np.abs(x[:, 0])), np.where(x[:, 2] < d.j[B['neck']][2] - 0.02, 1.0, -1.0))
    s = f.clip(np.minimum(np.maximum(ring, chest), neckline(d, x, *neck)))
    s.x = bridge(s.x, 0.6 * smoothstep(d.shoulder, d.shoulder - 0.1, s.x[:, 1]))
    s.x = mesh.smooth(s.x + s.normals() * lift, s.t, 8, 0.5, np.unique(mesh.boundary_edges(s.t)))
    return s


# Metres.
DENT = 0.007


def dickey(sex: str) -> Piece:
    """Shirt front with a closed collar and a tie."""
    d = dummy(sex)
    s = _front(d, 0.007, d.waist - 0.05, 0.125, (-0.05, 0.01, -0.024)).set(slice(None), slot='inner')
    shirt = s.copy()
    s = leaf(d, s, gap=0.16, stand=0.034, width=0.045, points=0.03, lift=0.006, slot='inner')
    # This collar goes below the lapels; as a collar (zone 3) it would stay on top of them.
    s.f['zone'][:] = 0
    # Tie: the knot, then the blade.
    loop = neck_loop(shirt)
    top = shirt.x[loop][np.argmin(shirt.x[loop][:, 2])] + np.array([0, 0.012, 0])
    y = np.concatenate([[top[1] + 0.006, top[1] - 0.004, top[1] - 0.018, top[1] - 0.034, top[1] - 0.038], np.linspace(top[1] - 0.05, d.waist - 0.03, 14)])
    half = np.concatenate([[0.017, 0.021, 0.018, 0.0125, 0.0135], np.linspace(0.015, 0.041, 14)])
    lift = np.concatenate([[0.008, 0.012, 0.0125, 0.011, 0.007], np.full(14, 0.006)])
    u = np.linspace(-1, 1, 7)
    x = np.stack([(half[:, None] * u).ravel(), np.repeat(y, 7), np.full(len(y) * 7, top[2] - 0.02)], 1)
    x = shirt.rest_on(x, (lift[:, None] * (1 - 0.6 * np.abs(u) ** 3)).ravel())
    t = mesh.grid(len(y), 7, False)
    if mesh.normals(x, t)[:, 2].mean() > 0:
        t = t[:, ::-1]
    near = np.array([np.argmin(((shirt.x - q) ** 2).sum(1)) for q in x])
    tie = Piece.make(t, x, shirt.v['w'][near], shirt.v['p'][near], slot='accent').subdivide()
    # The shirt gives way below the blade: simplified and carried to other bodies it came through the silk.
    inside = np.interp(-s.x[:, 1], -y[5:], half[5:], left=-1, right=-1) - np.abs(s.x[:, 0])
    s.x = s.x - s.normals() * (DENT * smoothstep(-0.006, 0.006, inside) * (s.x[:, 2] < d.j[B['neck']][2]))[:, None]
    return s.add(tie)


def undershirt(sex: str) -> Piece:
    """Round-necked shirt that shows in an open jacket or coat."""
    d = dummy(sex)
    s = _front(d, 0.008, d.waist - 0.05, 0.13, (-0.064, 0.002, -0.036)).set(slice(None), slot='inner')
    return crew(d, s, 0.014, 0.003, slot='inner')


def knit_vest(sex: str) -> Piece:
    """Sleeveless V-neck pullover, worn over a shirt."""
    d = dummy(sex)
    f = d.fine()
    neck = np.minimum(neckline(d, f.x, -0.05, -0.012, -0.045), open_front(d, f.x, d.shoulder - 0.17, 0.33, 0))
    s = torso(d, hem=d.hip + 0.0, sleeve=0.03, neck=neck, span=0.85,
              ease=lambda y: curve(y, (d.hip, 0.026), (d.hip + 0.06, 0.036), (d.waist, 0.037), (d.shoulder - 0.15, 0.024), (d.shoulder, 0.015), (d.neck, 0.012)),
              arm_ease=lambda k: 0 * k + 0.012)
    # The arm hole runs over the shoulder, not down the arm.
    s = s.clip(0.33 - d.on_arm(s.v['w']))
    s = sew(d, s, length=0.015, girth=0.02, arm=0.0, bend=1e-7, gap=0.02, band=0.045, rounds=3)
    for loop in s.loops():
        n, out = s.rim(loop, 8)
        x = s.x[loop]
        s, ids = s.extrude(loop, [x + n * 0.003 + out * 0.001, x + n * 0.002 + out * 0.009, x - n * 0.004 + out * 0.009, x - n * 0.006 - out * 0.015])
        s.v['shade'][ids[0]] *= 0.75
        s.v['shade'][ids[-1]] *= 0.3
    return s


def safety_vest(sex: str) -> Piece:
    """High-visibility vest: accent colour with reflective bands, zipped."""
    d = dummy(sex)
    f = d.fine()
    neck = np.minimum(neckline(d, f.x, -0.05, -0.02, -0.05), open_front(d, f.x, d.shoulder - 0.12, 0.4, 0))
    s = torso(d, hem=d.hip - 0.03, sleeve=0.03, neck=neck, span=1.0,
              ease=lambda y: curve(y, (d.hip, 0.034), (d.waist, 0.04), (d.shoulder - 0.15, 0.03), (d.shoulder, 0.017), (d.neck, 0.014)),
              arm_ease=lambda k: 0 * k + 0.014)
    s = s.clip(0.33 - d.on_arm(s.v['w']))
    s = sew(d, s, length=0.0, girth=0.0, arm=0.0, bend=1e-7, gap=0.022, rounds=2)
    return hems(s, thick=0.003).set(slice(None), slot='accent')


def apron(sex: str) -> Piece:
    """Bib apron to the knee with a neck strap and waist ties."""
    d = dummy(sex)
    s = torso(d, hem=d.hip + 0.031, sleeve=0.05, neck=None, span=1.0,
              ease=lambda y: curve(y, (d.hip, 0.032), (d.waist, 0.034), (d.shoulder - 0.15, 0.028), (d.shoulder, 0.02)), arm_ease=lambda k: 0 * k + 0.02)
    under = s.copy()
    s = lengthen(d, s, d.knee + 0.03, 0.03, 0.016)
    x = s.x
    bib = d.shoulder - 0.09
    half = curve(x[:, 1], (d.knee, 0.21), (d.waist + 0.0, 0.2), (d.waist + 0.06, 0.15), (bib, 0.105))
    angle = np.where(x[:, 2] < -0.02, 1.0, -1.0) * 0.05
    side = np.where(x[:, 1] < d.waist + 0.01, 0.09 + (x[:, 2] < 0) * 0.2 - x[:, 2], 1.0)
    s = s.clip(np.minimum(np.minimum(half - np.abs(x[:, 0]), bib - x[:, 1]), np.minimum(np.where(x[:, 1] > d.waist, angle, 1.0), np.where(x[:, 1] <= d.waist, 0.03 - x[:, 2], 1.0))))
    y = s.x[:, 1]
    d.drape(s, bend=3e-7, gap=0.024, pinned=np.abs(y - d.waist - 0.02) < 0.02, pull=np.where(y > d.waist, 0.02, 0.0), seconds=0.9)
    settle(s, 2).smooth('w', 3)
    s = hems(s, thick=0.003)
    # Neck strap and waist tie are flat ribbons on the shirt.
    def ribbon(path: np.ndarray, half_width: float, lift: float) -> Piece:
        path = under.rest_on(path, lift)
        n = path - under.rest_on(path, 0.0)
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        along = np.gradient(path, axis=0)
        across = np.cross(along, n)
        across /= np.linalg.norm(across, axis=1, keepdims=True)
        rows = np.stack([path - across * half_width - n * 0.003, path - across * half_width * 0.9 + n * 0.001, path + across * half_width * 0.9 + n * 0.001, path + across * half_width - n * 0.003], 1)
        t = mesh.grid(len(path), 4, False)
        xx = rows.reshape(-1, 3)
        if (mesh.normals(xx, t) * np.repeat(n, 4, 0)).sum() < 0:
            t = t[:, ::-1]
        near = np.array([np.argmin(((under.x - q) ** 2).sum(1)) for q in xx])
        p = Piece.make(t, xx, under.v['w'][near], under.v['p'][near])
        p.v['mark'][:] = 1
        return p

    a = np.linspace(-1, 1, 41)
    for_neck = np.stack([np.interp(np.abs(a), [0, 0.45, 1], [0.0, 0.075, 0.095]) * np.sign(a), np.interp(np.abs(a), [0, 0.45, 1], [d.neck - 0.05, d.neck - 0.012, bib - 0.01]),
                         np.interp(np.abs(a), [0, 0.3, 0.45, 1], [0.05, 0.035, -0.02, -0.13])], 1)
    s = s.add(ribbon(for_neck, 0.011, 0.012))
    b = np.linspace(-2.2, 2.2, 45)
    waist = np.stack([np.sin(b) * 0.19, np.full(45, d.waist + 0.02), np.cos(b) * 0.14], 1)
    s = s.add(ribbon(waist, 0.012, 0.007))
    return s.set(slice(None), slot='accent')


def belt(sex: str) -> Piece:
    """Leather belt with a buckle, for tucked shirts."""
    d = dummy(sex)
    f = d.fine()
    y = f.v['p'][:, 1]
    s = f.clip(np.minimum(np.minimum(y - (d.waist - 0.03), d.waist + 0.012 - y), 0.5 - d.on_arm(f.v['w'])))
    s.x = bridge(s.x, np.full(len(s.x), 0.9))
    s.x = mesh.smooth(s.x + s.normals() * [0.017, 0, 0.017], s.t, 6)
    s = hems(s, thick=0.006, deep=0.004).set(slice(None), slot='leather')
    c = s.x[np.argmin(np.where(np.abs(s.x[:, 0]) < 0.02, s.x[:, 2], 9))]
    s.set((np.abs(s.centers()[:, 0]) < 0.022) & (s.centers()[:, 2] < c[2] + 0.02), slot='metal')
    return s


def tucked_shirt(sex: str) -> Piece:
    """Work shirt with epaulettes, tucked into the trousers."""
    d = dummy(sex)
    s = torso(d, hem=d.waist - 0.03, sleeve=1.97, neck=neckline(d, d.fine().x, -0.055, 0.008, -0.026, 0.03, 0.4),
              ease=lambda y: curve(y, (d.waist - 0.03, 0.008), (d.waist + 0.02, 0.016), (d.waist + 0.08, 0.03), (d.shoulder - 0.15, 0.017), (d.shoulder, 0.006), (d.neck, 0.004)),
              arm_ease=lambda k: curve(k, (0, 0.012), (0.5, 0.02), (1.7, 0.021), (1.82, 0.012), (2, 0.01)))
    s = sew(d, s, length=0.03, girth=0.03, arm=0.08, bend=4e-7, gap=0.009, cuffs=1.84, band=0.03)
    s = leaf(d, s, gap=0.3, stand=0.03, width=0.044, points=0.028, lift=0.006)
    s = layered(d, hems(s, thick=0.0025))
    for sign in (-1, 1):
        u = np.linspace(0, 1, 7)
        path = np.stack([sign * (0.085 + 0.09 * u), np.full(7, d.shoulder + 0.05), np.full(7, d.j[B['upperarm.l']][2])], 1)
        cross = np.linspace(-0.021, 0.021, 4)
        x = (path[:, None] + np.stack([0 * cross, 0 * cross, cross], 1)[None]).reshape(-1, 3)
        x = s.rest_on(x, 0.004)
        t = mesh.grid(7, 4, False)
        if mesh.normals(x, t)[:, 1].mean() < 0:
            t = t[:, ::-1]
        near = np.array([np.argmin(((s.x - q) ** 2).sum(1)) for q in x])
        tab = Piece.make(t, x, s.v['w'][near], s.v['p'][near], slot='accent')
        s = s.add(tab)
    return s
