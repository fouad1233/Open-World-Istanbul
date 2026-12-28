"""Shoes, glasses and the backpack."""
from __future__ import annotations

import cloth

from .base import B, Dummy, Piece, bridge, curve, dummy, mesh, np, smoothstep
from .head import head, outward


def _shoe(d: Dummy, kind: str) -> Piece:
    """Both shoes. The sole lies 20 mm under the bare foot (`SOLE` in the game)."""
    f = d.fine()
    out = None
    low = kind == 'dress'
    for sign in (-1, 1):
        foot = np.array([sign * abs(d.j[B['foot.l']][0]), 0, d.j[B['foot.l']][2]])
        x, on = f.v['p'], f.v['w'][:, B['foot.l' if sign < 0 else 'foot.r']] + f.v['w'][:, B['toes.l' if sign < 0 else 'toes.r']]
        z = x[:, 2] - foot[2]
        # Opening: low at the ankle bones, higher at the heel and over the instep.
        rim = curve(z, (-0.09, 0.072), (-0.05, 0.078 if not low else 0.062), (0.0, 0.056 if not low else 0.044), (0.04, 0.07 if not low else 0.056))
        near = np.where(x[:, 0] * sign > 0, 1.0, -1.0)
        s = f.clip(np.minimum(np.minimum(rim - x[:, 1], near), np.minimum(x[:, 1] - 0.003, np.where(x[:, 1] < 0.2, 1.0, -1.0))))
        p = s.v['p']
        n = s.normals()
        ease = 0.0065 if not low else 0.0045
        s.x = p + n * ease
        # Toe box: rounder and higher than toes, a little longer than the foot.
        toe = smoothstep(-0.10, -0.17, p[:, 2] - foot[2])
        s.x[:, 1] += toe * (0.011 if not low else 0.005) * smoothstep(0.0, 0.02, p[:, 1])
        s.x[:, 2] -= toe * (0.008 if not low else 0.016)
        s.x = mesh.smooth(s.x, s.t, 16, 0.5, np.unique(mesh.boundary_edges(s.t)))
        s.set(slice(None), slot='shoes')
        # Sole from the outline of the upper.
        ring = s.x[s.x[:, 1] < 0.03]
        a = np.linspace(0, 2 * np.pi, 37)[:-1]
        mid = np.array([foot[0] + sign * 0.006, 0, (ring[:, 2].min() + ring[:, 2].max()) / 2])
        u = np.stack([np.sin(a), 0 * a, -np.cos(a)], 1)
        support = ((ring - mid) @ u.T).max(0)
        cos = u @ u.T
        radius = np.where(cos > 0.2, support[None] / np.maximum(cos, 0.2), 9).min(1)
        # The hull is too wide at the waist of the foot.
        zz = u[:, 2] * radius
        radius *= 1 - 0.07 * np.exp(-((zz - 0.01) / 0.05) ** 2)
        o = mid + u * radius[:, None]
        heel = smoothstep(0.02, 0.05, o[:, 2] - foot[2] + 0.02)
        toe_up = 0.006 * smoothstep(-0.13, -0.19, o[:, 2] - foot[2])
        if low:
            bottom = -0.02 + 0.0 * heel + 0.013 * (1 - heel) * 0.0 + toe_up
            levels = [(bottom, 0.0), (np.full(36, 0.0) + toe_up * 0.4, 0.002), (np.full(36, 0.005), -0.002), (np.full(36, 0.008), -0.008)]
        else:
            bottom = -0.02 + toe_up
            # No bevel at the ground: with few triangles it became a row of teeth.
            levels = [(bottom, 0.001), (np.full(36, 0.006) + toe_up * 0.3 + 0.004 * heel, 0.004), (np.full(36, 0.012) + 0.004 * heel, 0.001), (np.full(36, 0.012) + 0.004 * heel, -0.008)]
        rows = []
        for y, out_by in levels:
            r = mid + u * (radius + out_by)[:, None]
            r[:, 1] = y
            rows.append(r)
        v = np.concatenate([*rows, rows[0].mean(0, keepdims=True)])
        i = np.arange(36)
        t = np.concatenate([mesh.grid(len(levels), 36, True), np.stack([i, (i + 1) % 36, np.full(36, len(v) - 1)], 1)])
        t = outward(v, t, mid + [0, -0.005, 0])
        toe_w = smoothstep(-0.095, -0.14, v[:, 2] - foot[2])
        side = 'l' if sign < 0 else 'r'
        w = np.zeros((len(v), 26))
        w[:, B[f'foot.{side}']], w[:, B[f'toes.{side}']] = 1 - toe_w, toe_w
        sole = Piece.make(t, v, w, np.stack([v[:, 0] * 0.96 + foot[0] * 0.04, np.maximum(v[:, 1], 0.004), v[:, 2]], 1), slot='leather' if low else 'sole')
        s = s.add(sole)
        out = s if out is None else out.add(s)
    # Inner edge of the opening only.
    for l in out.loops():
        if out.x[l, 1].mean() > 0.035:
            out = out.hem(l, thick=0.005, deep=0.012)
    return out


def sneakers(sex: str) -> Piece:
    return _shoe(dummy(sex), 'sneaker')


def dress_shoes(sex: str) -> Piece:
    return _shoe(dummy(sex), 'dress')


def glasses(sex: str) -> Piece:
    """Frame with temples; the lenses are separate faces (zone 4: only drawn for sunglasses)."""
    h = head(sex)
    parts = []
    k = np.linspace(0, 2 * np.pi, 21)[:-1]
    front = h.eye[2] - 0.031
    for sign in (-1, 1):
        shape = lambda grow: np.stack([sign * 0.0325 + np.sign(np.cos(k)) * np.abs(np.cos(k)) ** 0.75 * (0.0245 + grow), h.eye[1] - 0.004 + np.sign(np.sin(k)) * np.abs(np.sin(k)) ** 0.75 * (0.0185 + grow) + 0 * k, np.zeros(20)], 1)
        bow = lambda x: np.stack([x[:, 0], x[:, 1], front + 4.5 * x[:, 0] ** 2], 1)
        inner, outer = bow(shape(0)), bow(shape(0.0028))
        f, b = np.array([0, 0, -0.0016]), np.array([0, 0, 0.0016])
        x = np.concatenate([inner + b, inner + f, outer + f, outer + b])
        t = mesh.grid(4, 20, True)
        ring_c = np.array([sign * 0.0325, h.eye[1] - 0.004, front])
        t = t if ((mesh.normals(x, t)[40:60] * (outer - ring_c)).sum() > 0) else t[:, ::-1]
        parts.append(h.attach(x, t, 'frame'))
        lens = np.concatenate([inner, inner.mean(0, keepdims=True) - [0, 0, 0.0015]])
        lt = np.stack([np.arange(20), (np.arange(20) + 1) % 20, np.full(20, 20)], 1)
        if mesh.normals(lens, lt)[:, 2].mean() > 0:
            lt = lt[:, ::-1]
        parts.append(h.attach(lens, lt, 'frame').set(slice(None), zone=4))
        # Temple along the side of the head to the ear.
        z = np.linspace(0, 1, 6)
        start, end = np.array([sign * 0.0595, h.eye[1] + 0.006, front + 0.0175]), np.array([sign * 0.0735, h.eye[1] + 0.004, h.eye[2] + 0.088 / h.depth])
        path = start + (end - start) * z[:, None]
        path = np.concatenate([[[sign * 0.0585, h.eye[1] + 0.006, front + 0.0155]], path, [end + [0, -0.018, 0.012]]])
        path[1:-1] = np.where(np.abs(h.skin.rest_on(path[1:-1], 0.002)[:, :1]) > np.abs(path[1:-1, :1]), h.skin.rest_on(path[1:-1], 0.002), path[1:-1])
        tall, thick = np.array([0, 0.0022, 0]), np.array([sign * 0.0012, 0, 0])
        x = np.stack([path - tall - thick, path - tall + thick, path + tall + thick, path + tall - thick], 1).reshape(-1, 3)
        t = mesh.grid(len(path), 4, True)
        if ((x - np.repeat(path, 4, 0)) * mesh.normals(x, t)).sum() < 0:
            t = t[:, ::-1]
        parts.append(h.attach(x, t, 'frame'))
    # Bridge
    b = np.array([[-0.0095, 0.004], [0, 0.0065], [0.0095, 0.004]])
    path = np.stack([b[:, 0], h.eye[1] - 0.002 + b[:, 1], np.full(3, front + 0.0005)], 1)
    x = np.stack([path + [0, -0.0015, -0.0015], path + [0, 0.0015, -0.0015], path + [0, 0.0015, 0.0015], path + [0, -0.0015, 0.0015]], 1).reshape(-1, 3)
    t = mesh.grid(3, 4, True)
    if ((x - np.repeat(path, 4, 0)) * mesh.normals(x, t)).sum() < 0:
        t = t[:, ::-1]
    return parts[0].add(*parts[1:], h.attach(x, t, 'frame'))


def backpack(sex: str) -> Piece:
    """Everyday rucksack with a front pocket and two padded straps over the clothes."""
    d = dummy(sex)
    a = np.linspace(0, 2 * np.pi, 29)[:-1]
    top, low = d.shoulder + 0.02, d.waist - 0.02
    tall = top - low
    rounded = lambda e, wx, wy: np.stack([np.sign(np.cos(e)) * np.abs(np.cos(e)) ** 0.55 * wx, np.sign(np.sin(e)) * np.abs(np.sin(e)) ** 0.55 * wy, 0 * e], 1)
    back = cloth_back(d, 0.032)
    c = np.array([0, (top + low) / 2, 0])
    rows = []
    for depth, k in ((0.0, 0.88), (0.018, 1.0), (0.07, 1.02), (0.105, 0.96), (0.122, 0.82), (0.127, 0.4)):
        r = c + rounded(a, 0.145 * k, tall / 2 * k)
        r[:, 2] = back(r[:, 1]) + depth * (1 - 0.25 * smoothstep(0.0, tall / 2, r[:, 1] - c[1]))
        rows.append(r)
    x = np.concatenate([*rows, rows[-1].mean(0, keepdims=True)])
    i = np.arange(28)
    t = np.concatenate([mesh.grid(6, 28, True), np.stack([5 * 28 + i, 5 * 28 + (i + 1) % 28, np.full(28, len(x) - 1)], 1)])
    t = outward(x, t, np.array([0, c[1], back(np.array([c[1]]))[0] + 0.05]))
    pocket = []
    pc = np.array([0, low + tall * 0.3, 0])
    for depth, k in ((0.1, 1.0), (0.142, 0.96), (0.152, 0.8), (0.153, 0.3)):
        r = pc + rounded(a, 0.115 * k, tall * 0.24 * k)
        r[:, 2] = back(r[:, 1]) + depth
        pocket.append(r)
    y = np.concatenate([*pocket, pocket[-1].mean(0, keepdims=True)])
    yt = np.concatenate([mesh.grid(4, 28, True), np.stack([3 * 28 + i, 3 * 28 + (i + 1) % 28, np.full(28, len(y) - 1)], 1)])
    yt = outward(y, yt, np.array([0, pc[1], back(np.array([pc[1]]))[0] + 0.08]))

    def rigid(q: np.ndarray, qt: np.ndarray) -> Piece:
        w = np.zeros((len(q), 26))
        w[:, B['chest']] = 1
        return Piece.make(qt, q, w, np.stack([q[:, 0] * 0.8, q[:, 1], np.full(len(q), d.j[B['chest']][2] + 0.09)], 1), slot='pack')

    s = rigid(x, t).add(rigid(y, yt))
    shell = d.fine(1)
    shell = shell.clip(0.45 - d.on_arm(shell.v['w']))
    # Straps lie on the clothes, which span the chest.
    shell.x = bridge(shell.x, np.full(len(shell.x), 0.9))
    shell.x = mesh.smooth(shell.x + shell.normals() * 0.032, shell.t, 6)
    for sign in (-1, 1):
        k = np.linspace(0, 1, 17)
        path = np.stack([sign * curve(k, (0, 0.07), (0.35, 0.095), (0.7, 0.125), (1, 0.15)),
                         curve(k, (0, top - 0.03), (0.22, d.shoulder + 0.075), (0.38, d.shoulder + 0.04), (0.75, d.shoulder - 0.17), (1, low + 0.1)),
                         curve(k, (0, 0.13), (0.25, 0.03), (0.38, -0.07), (0.75, -0.14), (0.9, -0.08), (1, 0.05))], 1)
        path = shell.rest_on(path, 0.004, 12)
        for _ in range(3):
            path[1:-1] = (path[:-2] + 2 * path[1:-1] + path[2:]) / 4
        n = path - np.stack([0.6 * path[:, 0], np.minimum(path[:, 1], d.shoulder - 0.05), np.full(17, 0.0)], 1)
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        along = np.gradient(path, axis=0)
        across = np.cross(along, n)
        across /= np.linalg.norm(across, axis=1, keepdims=True)
        wide = curve(k, (0, 0.022), (0.7, 0.022), (0.8, 0.009), (1, 0.009))[:, None]
        q = np.stack([path - across * wide - n * 0.008, path - across * wide * 0.9 + n * 0.002, path + across * wide * 0.9 + n * 0.002, path + across * wide - n * 0.008], 1).reshape(-1, 3)
        qt = mesh.grid(17, 4, False)
        out = np.repeat(n, 4, 0) * np.tile([0, 1, 1, 0], 17)[:, None]
        if (mesh.normals(q, qt) * out).sum() < 0:
            qt = qt[:, ::-1]
        i2 = np.array([np.argmin(((shell.x - z) ** 2).sum(1)) for z in q])
        w = shell.v['w'][i2]
        s = s.add(Piece.make(qt, q, w, shell.v['p'][i2], slot='pack'))
    return s


def cloth_back(d: Dummy, lift: float):
    """Depth of the back (z) by height, bridged over the spine."""
    y = np.linspace(d.waist - 0.1, d.shoulder + 0.05, 24)
    x = np.concatenate([np.stack([np.full(24, sx), y, np.full(24, 0.35)], 1) for sx in (-0.09, 0.0, 0.09)])
    f = d.field
    for _ in range(40):
        s = cloth.sample(f.d, f.origin, f.cell, x)[:, 0]
        x[:, 2] -= np.clip(np.where(s > 0.9, 0.06, s) - lift, 0, 0.03)
    z = x[:, 2].reshape(3, 24).max(0)
    z = np.convolve(np.pad(z, 3, 'edge'), np.ones(7) / 7, 'valid')
    return lambda h: np.interp(h, y, z)
