"""Texture tiles: the shape of the modelled piece as normals on its light version, occlusion, and painted details.

A texel is RGBA: normal x, normal y (in the frame three.js derives from uv), brightness x 0.8, mask of the second colour.
"""
from __future__ import annotations

import numpy as np
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree

import mesh
from levels import Part
from piece import SLOT, Piece
from raster import fill, interpolate


class Texels:
    """All covered texels of one tile with their place on the piece."""

    def __init__(self, uv: np.ndarray, t: np.ndarray, x: np.ndarray, n: np.ndarray, size: int) -> None:
        self.size = size
        px = np.concatenate([uv * size, np.zeros((len(uv), 1))], 1)
        ids, bary = fill(px.astype(np.float64), t.astype(np.int32), size, size, False)
        self.mask = ids >= 0
        self.ids, self.bary, self.t = ids[self.mask], bary[self.mask], t
        self.at = np.nonzero(self.mask)
        self.x = self.pick(x)
        self.n = self.pick(n)
        self.n /= np.linalg.norm(self.n, axis=1, keepdims=True) + 1e-12
        a, b, c = x[t[:, 0]], x[t[:, 1]], x[t[:, 2]]
        ua, ub, uc = uv[t[:, 0]], uv[t[:, 1]], uv[t[:, 2]]
        e1, e2, d1, d2 = b - a, c - a, ub - ua, uc - ua
        # Surface gradients of u and v (1 / metre).
        cross = np.cross(e1, e2)
        g = (cross ** 2).sum(1, keepdims=True) + 1e-24
        p1, p2 = np.cross(e2, cross) / g, np.cross(cross, e1) / g
        du, dv = p1 * d1[:, :1] + p2 * d2[:, :1], p1 * d1[:, 1:] + p2 * d2[:, 1:]
        self.scale = np.maximum(np.maximum(np.linalg.norm(du, axis=1), np.linalg.norm(dv, axis=1)), 1e-9)[self.ids]
        self.du, self.dv = du[self.ids], dv[self.ids]

    def pick(self, a: np.ndarray) -> np.ndarray:
        shape = a.shape[1:]
        out = interpolate(self.ids, self.bary, self.t, a.reshape(len(a), -1))
        return out.reshape(-1, *shape)

    def tangent(self, n: np.ndarray) -> np.ndarray:
        """Normals (k, 3) in model space -> x, y, z of the normal map."""
        a, b = self.du / self.scale[:, None], self.dv / self.scale[:, None]
        m = np.stack([a, b, self.n], 2)
        m += np.eye(3) * 1e-6
        out = np.linalg.solve(m, n[..., None])[..., 0]
        out[:, 2] = np.maximum(out[:, 2], 0.05)
        return out / np.linalg.norm(out, axis=1, keepdims=True)

    def slope(self, height: np.ndarray) -> np.ndarray:
        """Relief in metres per texel -> what it adds to normal x and y."""
        h = np.zeros((self.size, self.size))
        h[self.at] = height
        h = grow(h, self.mask)
        hy, hx = np.gradient(h)
        s = np.stack([hx, hy], -1)[self.at] * self.size
        return np.clip(-s * self.scale[:, None], -1.6, 1.6)


def grow(a: np.ndarray, mask: np.ndarray) -> np.ndarray:
    """Fills the gaps between charts with the nearest texel."""
    i = distance_transform_edt(~mask, return_distances=False, return_indices=True)
    return a[tuple(i)]


def encode(tx: Texels, normal: np.ndarray, shade: np.ndarray, mask: np.ndarray) -> np.ndarray:
    out = np.zeros((tx.size, tx.size, 4))
    normal = normal / np.linalg.norm(normal, axis=1, keepdims=True)
    out[tx.at] = np.stack([normal[:, 0] * 0.5 + 0.5, normal[:, 1] * 0.5 + 0.5, np.clip(shade * 0.8, 0, 1), np.clip(mask, 0, 1)], 1)
    return np.round(grow(out, tx.mask) * 255).astype(np.uint8)


def tile(part: Part, s: Piece, seen: np.ndarray, size: int, paint=None) -> np.ndarray:
    """Bakes the modelled piece onto level 0. seen: sky visibility per vertex of the piece. paint(texels, info) -> (relief m, brightness, mask)."""
    x = s.x[part.source]
    t = part.levels[0]
    n = mesh.normals(x, t, part.weld)
    tx = Texels(part.uv, t, x, n, size)
    fine = s.normals()
    d, i = cKDTree(s.x).query(tx.x, k=10, workers=2)
    k = np.exp(-(d / (0.0022 + d[:, :1])) ** 2) * np.clip(np.einsum('nkc,nc->nk', fine[i], tx.n), 0.0, 1) + 1e-9
    k /= k.sum(1, keepdims=True)
    normal = tx.tangent((k[..., None] * fine[i]).sum(1))
    take = lambda a: (k.reshape(*k.shape, *[1] * (a.ndim - 1)) * a[i]).sum(1)
    shade = take(s.v['shade']) * (0.35 + 0.65 * take(seen))
    mask, slot = np.zeros(len(shade)), np.asarray(part.slot)[t[tx.ids, 0]]
    # A sole has so few points that its neighbours in the upper gave it stripes and spots like dirt.
    rubber = slot == SLOT['sole']
    normal[rubber], shade[rubber] = [0, 0, 1], 0.9
    if paint:
        relief, bright, mask = paint(tx, {'p': take(s.v['p']), 'x': tx.x, 'n': tx.n, 'w': take(s.v['w']), 'slot': slot})
        normal[:, :2] += tx.slope(relief)
        shade = shade * bright
    return encode(tx, normal, shade, mask)
