"""The visible parts of the body: head with neck, eyes, arms, hands, lower legs. `all` carries the exact position on every body."""
from __future__ import annotations

import numpy as np
from scipy.spatial import cKDTree

import mesh
import mh
import shapes
import fit
from garments.head import HAIRLINE, head as skull
from morphs import everything
from occlusion import visibility
from piece import Piece, smoothstep

B = shapes.BONE
REF = shapes.MALE


def _cut(faces: np.ndarray, field: np.ndarray, extra: dict[str, np.ndarray] | None = None, slot: str = 'skin') -> Piece:
    """The part of the source mesh where field >= 0."""
    v, _ = shapes.all_shapes()
    t, ids, x = mesh.compact(faces[(field[faces] > -0.02).any(1)], v[REF])
    p = Piece.make(t, x, shapes.weights()[ids], slot=slot)
    p.v['all'] = v[:, ids].transpose(1, 0, 2).reshape(len(ids), -1)
    p.v['morph'] = everything()[ids].reshape(len(ids), -1)
    for name, a in (extra or {}).items():
        p.v[name] = a[ids]
    return p.clip(field[ids])


def _body() -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    v = shapes.all_shapes()[0][REF]
    return v, mesh.triangles(mh.base().groups['body']), shapes.weights()


def head_uv(q: np.ndarray, depth: float = 0.072, low: float = -0.30, high: float = 0.125) -> np.ndarray:
    """Cylinder around the skull; the front gets more room. q: metres from the eyes."""
    a = np.arctan2(q[:, 0], -(q[:, 2] - depth)) / np.pi
    return np.stack([0.5 + 0.5 * np.sign(a) * np.abs(a) ** 0.72, (q[:, 1] - low) / (high - low)], 1)


def head() -> Piece:
    v, t, w = _body()
    h, eye, neck = skull('male'), skull('male').eye, shapes.all_shapes()[1][REF][B['neck']]
    x = v
    arm = w[:, [B[f'{n}.{s}'] for s in 'lr' for n in ('upperarm', 'forearm', 'hand', 'fingers', 'thumb')]].sum(1)
    r = np.hypot(x[:, 0], x[:, 2] - neck[2] + 0.02)
    front = x[:, 2] < neck[2] - 0.03
    low = np.where(front, neck[1] - 0.16 + 0.9 * np.maximum(np.abs(x[:, 0]) - 0.02, 0), neck[1] - 0.075)
    field = np.where(x[:, 1] > neck[1] + 0.03, 1.0, np.minimum(x[:, 1] - low, 0.135 - r)) - (arm > 0.3)
    seen = visibility(x, mesh.normals(x, t), [(x, t)], 72, 900, 0.003)
    # The inside of the mouth and the backs of the eye sockets are never seen.
    outside = x[seen > 0.12]
    hidden = (seen < 0.03) & (cKDTree(outside).query(x)[0] > 0.007) & (x[:, 1] > neck[1] + 0.02)
    p = _cut(t[~hidden[t].any(1)], field, {'seen': seen})
    q = p.x - eye
    p.v['uv'] = head_uv(q)
    p.v['shade'] = 0.25 + 0.75 * p.v.pop('seen')
    c = p.centers() - eye
    inside = h.scalp_field(p.centers())
    p.f['zone'][(inside > 0.022) & (np.abs(c[:, 0]) < 0.2)] = 1
    p.f['zone'][p.centers()[:, 1] < neck[1] - 0.075] = 2
    # Triangles over the seam at the back of the head need their own vertices.
    uv = p.v['uv'][p.t]
    wrap = (uv[:, :, 0].max(1) - uv[:, :, 0].min(1)) > 0.5
    back = np.abs(np.abs(p.v['uv'][:, 0] - 0.5) - 0.5) < 1e-3
    side = p.centers()[:, 0] > 0
    n = len(p.x)
    move = back[p.t] & side[:, None]
    p.t = np.where(move, p.t + n, p.t)
    p = Piece(p.t, {k: np.concatenate([a, a]) for k, a in p.v.items()}, p.f)
    p.v['uv'][:n][back, 0] = 0.0
    p.v['uv'][n:][back, 0] = 1.0
    print('head', len(p.t), 'triangles,', int(wrap.sum()), 'over the seam')
    p = p.keep(np.ones(len(p.t), bool))
    return p


def mouth() -> Piece:
    """A dark hollow behind the lips, for people who speak."""
    v, j = shapes.all_shapes()
    a = np.linspace(0, 2 * np.pi, 11)[:-1]
    centre = np.stack([mh.joint(x, 'mouth') for x in v])
    rows = [(0.021, 0.004, -0.004), (0.022, 0.013, 0.008), (0.012, 0.009, 0.026)]
    points = np.concatenate([np.stack([np.cos(a) * rx, np.sin(a) * ry, np.full(10, z)], 1) for rx, ry, z in rows] + [np.array([[0, 0, 0.03]])])
    eyes = skull('male').eye
    # Just behind the line where the lips meet.
    base = np.array([0, eyes[1] - 0.0685, 0])
    body = v[REF][:13380]
    lips = body[(np.abs(body[:, 0]) < 0.006) & (np.abs(body[:, 1] - base[1]) < 0.004)]
    base[2] = lips[:, 2].min() + 0.012
    x = base + points
    t = np.concatenate([mesh.grid(3, 10, True), np.stack([20 + np.arange(10), 20 + (np.arange(10) + 1) % 10, np.full(10, 30)], 1)])
    # Seen from the front, so the inside of the bag faces outwards.
    if (mesh.normals(x, t)[:20] * points[:20]).sum() > 0:
        t = t[:, ::-1]
    w = np.zeros((31, 26))
    low = smoothstep(0.004, -0.004, points[:, 1])
    w[:, B['jaw']], w[:, B['head']] = low, 1 - low
    p = Piece.make(t, x, w, slot='skin')
    p.v['shade'][:] = 0.12
    p.v['blush'][:] = 1
    p.v['all'] = np.stack([x - centre[REF] + c for c in centre], 1).reshape(31, -1)
    p.v['morph'] = fit.cage(REF).shift(x, w, everything()).reshape(31, -1)
    return p


def eyes() -> Piece:
    v, _ = shapes.all_shapes()
    out = None
    w = shapes.weights()
    head_t = mesh.triangles(mh.base().groups['body'])
    for s in 'lr':
        t = mesh.triangles(mh.base().groups[f'helper-{s}-eye'])
        t, ids, x = mesh.compact(t, v[REF])
        c = (x.min(0) + x.max(0)) / 2
        r = (x.max(0) - x.min(0))[0] / 2
        n = mesh.normals(x, t)
        t = t[(x[t][:, :, 2].mean(1) < c[2] - 0.25 * r)]
        p = Piece.make(t, x, w[ids] * 0 + np.eye(26)[B['head']], slot='iris')
        p.v['all'] = v[:, ids].transpose(1, 0, 2).reshape(len(ids), -1)
        p.v['morph'] = everything()[ids].reshape(len(ids), -1)
        p.v['uv'] = (x - c)[:, :2] / r
        p.v['shade'] = 0.35 + 0.65 * visibility(x, n, [(v[REF], head_t)], 72, 700, 0.001)
        p = p.keep(np.ones(len(p.t), bool))
        out = p if out is None else out.add(p)
    return out


def _limb(field: np.ndarray, redness: np.ndarray) -> Piece:
    v, t, _ = _body()
    p = _cut(t, field, {'red': redness})
    p.v['blush'] = np.clip(p.v.pop('red'), 0, 1)
    seen = visibility(p.x, p.normals(), [(v, t)], 72, 900, 0.003)
    p.v['shade'] = 0.45 + 0.55 * seen
    return p


def _arm() -> tuple[np.ndarray, np.ndarray]:
    v, _, w = _body()
    d = skull('male').d
    on = d.on_arm(w[:len(v)])
    return d.arm(v), on


def arms() -> Piece:
    """From the middle of the upper arm to the wrist, for short sleeves."""
    k, on = _arm()
    return _limb(np.minimum(np.minimum(k - 0.36, 1.97 - k) * 0.27, on - 0.5), np.exp(-((k - 1.0) / 0.07) ** 2) * 0.5)


def hands() -> Piece:
    k, on = _arm()
    _, j = shapes.all_shapes()
    v, _, _ = _body()
    red = 0.25 + 0.6 * smoothstep(2.62, 2.95, k)
    return _limb(np.minimum((k - 1.9) * 0.27, on - 0.5), red)


def legs() -> Piece:
    v, _, w = _body()
    d = skull('male').d
    y = v[:, 1]
    on = w[:, [B[f'{n}.{s}'] for s in 'lr' for n in ('thigh', 'shin', 'foot', 'toes')]].sum(1)
    red = np.exp(-((y - d.knee) / 0.04) ** 2) * (v[:, 2] < d.j[B['shin.l']][2]) * 0.4
    return _limb(np.minimum(np.minimum(d.knee + 0.13 - y, y - 0.05), on - 0.5), red)


__all__ = ['HAIRLINE', 'arms', 'eyes', 'hands', 'head', 'head_uv', 'legs', 'mouth']
