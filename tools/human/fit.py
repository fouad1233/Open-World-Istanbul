"""Carries a part that was modelled on one reference body to all 18 bodies."""
from __future__ import annotations

import os
import pickle
from functools import lru_cache

import numpy as np
from scipy import sparse
from scipy.spatial import cKDTree

import cloth
import mesh
import mh
import shapes
from piece import Piece, smoothstep

LIMBS = [('upperarm.l', 'forearm.l', 'hand.l', 'fingers.l', 'thumb.l'), ('upperarm.r', 'forearm.r', 'hand.r', 'fingers.r', 'thumb.r'),
         ('thigh.l', 'shin.l', 'foot.l', 'toes.l'), ('thigh.r', 'shin.r', 'foot.r', 'toes.r'), ('head', 'jaw', 'neck')]


def _limbs(w: np.ndarray) -> np.ndarray:
    return np.stack([w[:, [shapes.BONE[n] for n in names]].sum(1) for names in LIMBS], 1)


class Cage:
    """Moves points with the skin near them: a local similarity transform fitted to the nearby skin of each body."""

    def __init__(self, reference: int) -> None:
        v, _ = shapes.all_shapes()
        w = shapes.weights()
        # Skin plus the smooth tights; hands, face and torso all find neighbours of their own.
        self.ids = np.r_[0:13380, 15328:18002]
        self.v = v[:, self.ids]
        self.ref = self.v[reference]
        # The extra dimensions keep arms from borrowing the hip and one leg from borrowing the other.
        self.tree = cKDTree(np.concatenate([self.ref, _limbs(w[self.ids]) * 0.12], 1))

    def near(self, p: np.ndarray, w: np.ndarray, count: int = 40, sigma: float = 0.03) -> tuple[np.ndarray, np.ndarray]:
        """Skin points around `p` and their weights."""
        d, i = self.tree.query(np.concatenate([p, _limbs(w) * 0.12], 1), k=count, workers=2)
        k = np.exp(-(d / (sigma + d[:, :1])) ** 2)
        return i, k / k.sum(1, keepdims=True)

    def shift(self, p: np.ndarray, w: np.ndarray, delta: np.ndarray) -> np.ndarray:
        """What displacements of the source mesh, (19158, ..., 3), do to points that sit on the skin."""
        i, k = self.near(p, w, 12, 0.008)
        return np.einsum('nk,nk...->n...', k, delta[self.ids][i])

    def carry(self, x: np.ndarray, p: np.ndarray, w: np.ndarray) -> np.ndarray:
        """Positions on every body, (18, n, 3). x: positions on the reference body, p: skin points they belong to, w: skin weights."""
        i, k = self.near(p, w)
        near = self.ref[i]
        c = (k[..., None] * near).sum(1)
        a = near - c[:, None]
        spread = (k * (a ** 2).sum(-1)).sum(1)
        out = np.empty((len(self.v), len(x), 3))
        for s, body in enumerate(self.v):
            there = body[i]
            c2 = (k[..., None] * there).sum(1)
            m = np.einsum('nk,nki,nkj->nij', k, there - c2[:, None], a)
            u, sv, vt = np.linalg.svd(m)
            flip = np.sign(np.linalg.det(u @ vt))
            u[:, :, 2] *= flip[:, None]
            sv[:, 2] *= flip
            out[s] = np.einsum('nij,nj->ni', u @ vt, x - c) * np.clip(sv.sum(1) / spread, 0.5, 1.6)[:, None] + c2
        return out


@lru_cache(maxsize=None)
def cage(reference: int) -> Cage:
    return Cage(reference)


@lru_cache(maxsize=None)
def field(shape: int) -> cloth.Field:
    path = f'{mh.CACHE}/coarse{shape}.pkl'
    if os.path.exists(path) and os.path.getmtime(path) > os.path.getmtime(f'{mh.CACHE}/shapes.npz'):
        with open(path, 'rb') as f:
            return pickle.load(f)
    v = shapes.all_shapes()[0][shape][:13380]
    out = cloth.signed_distance(v, mesh.triangles(mh.base().groups['body']), 0.012, 0.06)
    with open(path, 'wb') as f:
        pickle.dump(out, f)
    return out


def fit(s: Piece, reference: int, soft: int = 40, hold: float = 0.75) -> np.ndarray:
    """All 18 positions of a piece. `soft` = rounds of smoothing of the change of shape: cloth spans the chest and hangs from the belly, hats use 0.
    `hold` = part of the distance to the skin that must remain; outer layers hold more, so they stay outside of the inner ones."""
    x = cage(reference).carry(s.x, s.v['p'], s.v['w'])
    if not soft:
        return x
    n = len(s.x)
    # Loose parts of one garment (buttons, collars) must move together: join vertices that nearly touch.
    pairs = cKDTree(s.x).query_pairs(0.002, output_type='ndarray')
    adj = mesh.adjacency(s.t, n)
    if len(pairs):
        extra = sparse.coo_matrix((np.ones(len(pairs)), (pairs[:, 0], pairs[:, 1])), shape=(n, n))
        adj = (adj + extra + extra.T).tocsr()
    m = sparse.diags(1 / np.maximum(np.asarray(adj.sum(1)).ravel(), 1)) @ adj
    arms = _limbs(s.v['w'])[:, :2].sum(1)
    rate = (0.75 * (1 - 0.6 * smoothstep(0.3, 0.8, arms)))[:, None]
    ref = cloth.sample(field(reference).d, field(reference).origin, field(reference).cell, s.x)[:, 0]
    # Lapels and pockets keep their place above the cloth they lie on.
    want = np.clip(ref * hold, 0.002, 0.05)
    fold = s.v['shade'] < 0.36
    for k in range(len(x)):
        d = x[k] - s.x
        for _ in range(soft):
            d += rate * (m @ d - d)
        f = field(k)
        y = s.x + d
        for _ in range(4):
            q = cloth.sample(f.d, f.origin, f.cell, y)
            push = np.clip(want - q[:, 0], 0, 0.03)[:, None] * q[:, 1:]
            for _ in range(3):
                wide = m @ push
                push = np.where(np.linalg.norm(wide, axis=1, keepdims=True) > np.linalg.norm(push, axis=1, keepdims=True), wide, push * 0.7 + wide * 0.3)
            y += push
        # The inside of a hem leans away from the cloth, or it shows through where the simplified surface is flat.
        y[fold] -= 0.006 * cloth.sample(f.d, f.origin, f.cell, y[fold])[:, 1:]
        x[k] = y
    return x
