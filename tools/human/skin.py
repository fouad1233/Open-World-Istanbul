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


def _unfolded(faces: np.ndarray, corners: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """The source mesh with its own unwrapping: vertices on a seam are doubled. Returns triangles, source vertex, uv."""
    q = np.stack([mesh.triangles(faces).ravel(), mesh.triangles(corners).ravel()], 1)
    u, inverse = np.unique(q, axis=0, return_inverse=True)
    return inverse.reshape(-1, 3), u[:, 0], mh.base().vt[u[:, 1]]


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
    base = mh.base()
    t2, ids, uv = _unfolded(base.groups['body'], base.groups_uv['body'])
    keep = ~hidden[ids][t2].any(1) & (field[ids][t2] > -0.02).any(1)
    t2, _, ids, uv = mesh.compact(t2[keep], ids, uv)
    shape = shapes.all_shapes()[0]
    p = Piece.make(t2, shape[REF][ids], shapes.weights()[ids], slot='skin')
    p.v['all'] = shape[:, ids].transpose(1, 0, 2).reshape(len(ids), -1)
    p.v['morph'] = everything()[ids].reshape(len(ids), -1)
    p.v['shade'] = 0.25 + 0.75 * seen[ids]
    p.v['uv'] = uv
    p = p.clip(field[ids])
    uv = p.v['uv']
    p.v['source uv'] = uv
    p.v['uv'] = (uv - uv.min(0)) / (uv.max(0) - uv.min(0)).max() * 0.98 + 0.01
    c = p.centers() - eye
    p.f['zone'][(h.scalp_field(p.centers()) > 0.022) & (np.abs(c[:, 0]) < 0.2)] = 1
    p.f['zone'][p.centers()[:, 1] < neck[1] - 0.075] = 2
    return p


def mouth() -> Piece:
    """A dark hollow behind the lips, for people who speak."""
    v, j = shapes.all_shapes()
    a = np.linspace(0, 2 * np.pi, 11)[:-1]
    rows = [(0.018, 0.0015, 0.0), (0.02, 0.009, 0.012), (0.012, 0.008, 0.026)]
    points = np.concatenate([np.stack([np.cos(a) * rx, np.sin(a) * ry, np.full(10, z)], 1) for rx, ry, z in rows] + [np.array([[0, 0, 0.03]])])
    eyes = skull('male').eye
    # Just behind the line where the lips meet.
    base = np.array([0, eyes[1] - 0.071, 0])
    body = v[REF][:13380]
    lips = np.nonzero((np.abs(body[:, 0]) < 0.024) & (np.abs(body[:, 1] - base[1]) < 0.004) & (body[:, 2] < eyes[2] + 0.01))[0]
    middle = lips[np.abs(body[lips, 0]) < 0.006]
    base[2] = body[middle, 2].min() + 0.012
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
    # The hollow follows the lips of every body, in place and in width.
    wide = np.ptp(v[:, lips, 0], axis=1) / np.ptp(v[REF, lips, 0])
    move = v[:, middle].mean(1) - v[REF, middle].mean(0)
    p.v['all'] = np.stack([base + points * k + m for k, m in zip(wide, move)], 1).reshape(31, -1)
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


def fine_hands() -> Piece:
    """The hands of the player: with the unwrapping of the source (`source uv`), and `arm` = the way along the arm."""
    k, on = _arm()
    v, _, _ = _body()
    t, ids, uv = _unfolded(mh.base().groups['body'], mh.base().groups_uv['body'])
    field = np.minimum((k - 1.9) * 0.27, on - 0.5)
    t, _, ids, uv = mesh.compact(t[(field[ids][t] > -0.02).any(1)], ids, uv)
    shape = shapes.all_shapes()[0]
    p = Piece.make(t, shape[REF][ids], shapes.weights()[ids], slot='skin')
    p.v['all'] = shape[:, ids].transpose(1, 0, 2).reshape(len(ids), -1)
    p.v['uv'] = p.v['source uv'] = uv
    p.v['arm'] = k[ids]
    p.v['blush'] = 0.3 * smoothstep(2.62, 2.95, k)[ids]
    p.v['shade'] = 0.45 + 0.55 * visibility(v[ids], mesh.normals(v, mesh.triangles(mh.base().groups['body']))[ids], [(v, mesh.triangles(mh.base().groups['body']))], 72, 900, 0.003)
    return p.clip(field[ids])


def legs() -> Piece:
    v, _, w = _body()
    d = skull('male').d
    y = v[:, 1]
    on = w[:, [B[f'{n}.{s}'] for s in 'lr' for n in ('thigh', 'shin', 'foot', 'toes')]].sum(1)
    red = np.exp(-((y - d.knee) / 0.04) ** 2) * (v[:, 2] < d.j[B['shin.l']][2]) * 0.4
    return _limb(np.minimum(np.minimum(d.knee + 0.13 - y, y - 0.05), on - 0.5), red)


__all__ = ['HAIRLINE', 'arms', 'eyes', 'hands', 'head', 'legs', 'mouth']
