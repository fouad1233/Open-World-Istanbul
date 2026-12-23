"""The dressmaker's dummy: reference body, its distance field, the smooth shell clothes are cut from, and limb coordinates."""
from __future__ import annotations

import os
import pickle
from functools import cached_property, lru_cache

import numpy as np
from scipy.spatial import cKDTree

import cloth
import mesh
import mh
import shapes
from piece import Piece, smoothstep

B = shapes.BONE


class Dummy:
    def __init__(self, shape: int) -> None:
        v, j = shapes.all_shapes()
        self.shape, self.v, self.j = shape, v[shape], j[shape]
        self.w = shapes.weights()
        self.body_t = mesh.triangles(mh.base().groups['body'])
        self.field = self._field()
        t, ids, x = mesh.compact(mesh.triangles(mh.base().groups['helper-tights']), self.v)
        self.shell = Piece.make(t, x, self.w[ids])
        # The ground of all heights below: this body is about 1.75 m (man) or 1.60 m (woman).
        self.hip, self.knee, self.ankle = self.j[B['thigh.l']][1], self.j[B['shin.l']][1], self.j[B['foot.l']][1]
        self.neck, self.shoulder = self.j[B['neck']][1], self.j[B['upperarm.l']][1]
        self.waist = self.hip + 0.13 * (self.neck - self.hip) / 0.57
        self.unit = (self.neck - self.hip) / 0.568

    def _field(self) -> cloth.Field:
        path = f'{mh.CACHE}/field{self.shape}.pkl'
        if os.path.exists(path) and os.path.getmtime(path) > os.path.getmtime(f'{mh.CACHE}/shapes.npz'):
            with open(path, 'rb') as f:
                return pickle.load(f)
        out = cloth.signed_distance(self.v[:13380], self.body_t)
        with open(path, 'wb') as f:
            pickle.dump(out, f)
        return out

    @cached_property
    def shod(self) -> cloth.Field:
        """Distance field of the body with shoes on, for everything that hangs down to them."""
        from .extras import _shoe
        shoe = _shoe(self, 'sneaker')
        f = self.field
        i = np.nonzero(f.origin[1] + np.arange(f.d.shape[1]) * f.cell < 0.14)[0]
        g = np.stack(np.meshgrid(*[f.origin[k] + np.arange(n) * f.cell for k, n in enumerate((f.d.shape[0], len(i), f.d.shape[2]))], indexing='ij'), -1).reshape(-1, 3)
        near, j = cKDTree(shoe.x).query(g, k=4, workers=2)
        side = np.einsum('nkc,nkc->n', g[:, None] - shoe.x[j], shoe.normals()[j])
        d = f.d.copy()
        low = d[:, :len(i)]
        d[:, :len(i)] = np.minimum(low, np.where(side < 0, -near[:, 0], near[:, 0]).reshape(low.shape))
        return cloth.Field(f.origin, f.cell, d)

    def fine(self, rounds: int = 2) -> Piece:
        """A fresh subdivided copy of the shell."""
        s = self.shell.copy()
        for _ in range(rounds):
            s = s.subdivide()
        s.v['p'] = s.x.copy()
        return s

    def arm(self, p: np.ndarray) -> np.ndarray:
        """Position along the arm: 0 shoulder, 1 elbow, 2 wrist, 2.45 knuckles; negative or small on the torso."""
        out = np.full(len(p), -1.0)
        for s in 'lr':
            a, b, c, d = (self.j[B[f'{n}.{s}']] for n in ('upperarm', 'forearm', 'hand', 'fingers'))
            sign = -1 if s == 'l' else 1
            on = p[:, 0] * sign > 0
            u, f, h = b - a, c - b, d - c
            k0 = (p - a) @ u / (u @ u)
            k1 = (p - b) @ f / (f @ f)
            k2 = (p - c) @ h / (h @ h)
            k = np.where(k2 > 0, 2 + k2 * 0.45, np.where(k1 > 0, 1 + np.minimum(k1, 1), np.minimum(k0, 1)))
            out[on] = k[on]
        return out

    def on_arm(self, w: np.ndarray) -> np.ndarray:
        """0..1: how much of a point's weight belongs to the arms."""
        return w[:, [B[f'{n}.{s}'] for s in 'lr' for n in ('upperarm', 'forearm', 'hand', 'fingers', 'thumb')]].sum(1)

    def drape(self, piece: Piece, **options) -> Piece:
        field = self.shod if piece.x[:, 1].min() < 0.12 else self.field
        piece.x = cloth.drape(piece.x, piece.t, field, **options)
        return piece


def bridge(x: np.ndarray, amount: np.ndarray, apart: np.ndarray | None = None) -> np.ndarray:
    """Pulls points out to the convex outline of their height slice, as cloth spans hollows (spine, chest, buttocks).
    amount: 0..1 per point; `apart`: points that do not count as torso (arms)."""
    use = np.ones(len(x), bool) if apart is None else ~apart
    y = x[:, 1]
    lo, hi, step = y[use].min(), y[use].max(), 0.02
    levels = np.arange(lo, hi + step, step)
    a = np.linspace(0, 2 * np.pi, 73)[:-1]
    u = np.stack([np.cos(a), np.sin(a)], 1)
    centre, hull = np.zeros((len(levels), 2)), np.zeros((len(levels), 72))
    for i, h in enumerate(levels):
        near = x[use & (np.abs(y - h) < step)][:, [0, 2]]
        if len(near) < 6:
            centre[i], hull[i] = centre[i - 1], hull[i - 1]
            continue
        centre[i] = [(near[:, 0].max() + near[:, 0].min()) / 2, (near[:, 1].max() + near[:, 1].min()) / 2]
        support = ((near - centre[i]) @ u.T).max(0)
        cos = u @ u.T
        hull[i] = np.where(cos > 0.15, support[None] / np.maximum(cos, 0.15), 9).min(1)
    f = np.clip((y - lo) / step, 0, len(levels) - 1.001)
    i, k = f.astype(int), (f % 1)[:, None]
    c = centre[i] * (1 - k) + centre[i + 1] * k
    d = x[:, [0, 2]] - c
    r = np.linalg.norm(d, axis=1)
    g = (np.arctan2(d[:, 1], d[:, 0]) % (2 * np.pi)) / (2 * np.pi) * 72
    j, q = g.astype(int) % 72, g % 1
    at = lambda level: hull[level, j] * (1 - q) + hull[level, (j + 1) % 72] * q
    goal = at(i) * (1 - k[:, 0]) + at(i + 1) * k[:, 0]
    grow = np.where(use, amount * np.maximum(goal / np.maximum(r, 1e-6) - 1, 0), 0)
    out = x.copy()
    out[:, [0, 2]] = c + d * (1 + np.minimum(grow, 1.5))[:, None]
    return out


@lru_cache(maxsize=None)
def dummy(sex: str) -> Dummy:
    return Dummy(shapes.MALE if sex == 'male' else shapes.FEMALE)


def by_height(loop_x: np.ndarray) -> float:
    return float(loop_x[:, 1].mean())


def curve(x: np.ndarray, *points: tuple[float, float]) -> np.ndarray:
    """Piecewise linear function given as (x, y) pairs in rising x."""
    return np.interp(x, [p[0] for p in points], [p[1] for p in points])


def settle(piece: Piece, rounds: int = 1) -> Piece:
    """Rubs out the noise a draping leaves at the scale of single triangles."""
    piece.x = mesh.smooth(piece.x, piece.t, rounds, 0.4)
    return piece


__all__ = ['B', 'Dummy', 'Piece', 'bridge', 'by_height', 'curve', 'dummy', 'mesh', 'np', 'settle', 'smoothstep']
