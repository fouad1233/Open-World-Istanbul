"""Geometry of the head that hair, hats and scarves share: eye-centred coordinates, hairline, radius of the skull in any direction."""
from __future__ import annotations

from functools import lru_cache

import cloth
import mh
from scipy.spatial import cKDTree

from .base import B, Dummy, Piece, dummy, mesh, np, smoothstep

# Side view (z towards the back of the head, y up), metres from the midpoint of the eyes: the edge of the hair from the forehead to the nape.
HAIRLINE = np.array([[-0.05, 0.079], [-0.018, 0.077], [0.006, 0.072], [0.024, 0.056], [0.036, 0.03], [0.056, 0.012], [0.064, -0.022], [0.078, -0.024],
                     [0.083, 0.0], [0.092, 0.012], [0.108, 0.004], [0.113, -0.03], [0.121, -0.058], [0.155, -0.07], [0.22, -0.07]])


class Head:
    def __init__(self, d: Dummy) -> None:
        self.d = d
        self.eye = (mh.joint(d.v, 'l-eye') + mh.joint(d.v, 'r-eye')) / 2
        # Vertical axis of the skull and its centre at eye height.
        self.centre = self.eye + np.array([0, 0.012, 0.072])
        body = mh.base().groups['body']
        t = mesh.triangles(body)
        on = d.w[:, [B['head'], B['jaw'], B['neck']]].sum(1)
        t = t[(on[t].min(1) > 0.35) & (d.v[t][:, :, 1].min(1) > self.eye[1] - 0.17)]
        t, ids, x = mesh.compact(t, d.v)
        # The inside of mouth and eye sockets is not skin that anything rests on.
        self.skin_ids = ids
        self.skin = Piece.make(t, x, d.w[ids], slot='skin')
        moved = sum(np.linalg.norm(mh.target(f'ears/{s}-ear-scale-incr'), axis=1) for s in 'lr')
        self.ear = moved > moved.max() * 0.45
        self.skin.v['ear'] = (moved / moved.max())[ids]
        # Heads differ in length; the hairline is drawn for an ear 85 mm behind the eyes.
        self.depth = 0.085 / (d.v[self.ear][:, 2].mean() - self.eye[2])

    def local(self, x: np.ndarray) -> np.ndarray:
        return x - self.eye

    def fine_skin(self, rounds: int = 2) -> Piece:
        s = self.skin.copy()
        for _ in range(rounds):
            s = s.subdivide()
        s.v['p'] = s.x.copy()
        return s

    def scalp_field(self, x: np.ndarray, line: np.ndarray = HAIRLINE) -> np.ndarray:
        """Distance in metres from the hairline, positive inside the hair."""
        q = self.local(x)[:, [2, 1]] * [self.depth, 1]
        a, b = line[:-1], line[1:]
        ab = b - a
        k = np.clip(np.einsum('nkc,kc->nk', q[:, None] - a, ab) / (ab ** 2).sum(1), 0, 1)
        dist = np.linalg.norm(q[:, None] - (a + k[..., None] * ab), axis=2).min(1)
        above = np.zeros(len(q), int)
        # Ray downwards: odd number of crossings = above the line.
        for p0, p1 in zip(a, b):
            lo, hi = (p0, p1) if p0[0] <= p1[0] else (p1, p0)
            hit = (q[:, 0] >= lo[0]) & (q[:, 0] < hi[0])
            y = lo[1] + (q[:, 0] - lo[0]) / max(hi[0] - lo[0], 1e-9) * (hi[1] - lo[1])
            above += hit & (q[:, 1] > y)
        return np.where((above % 2 == 1) | (q[:, 1] > 0.085), dist, -dist)

    def cast(self, origin: np.ndarray, direction: np.ndarray, lift: np.ndarray | float, far: float = 0.32) -> np.ndarray:
        """Outermost points along rays where the body is `lift` away. origin, direction: (n, 3)."""
        f = self.d.field
        lift = np.broadcast_to(np.asarray(lift, dtype=float), len(origin))
        r = np.full(len(origin), far)
        for _ in range(60):
            s = cloth.sample(f.d, f.origin, f.cell, origin + direction * r[:, None])[:, 0]
            s = np.where(s > 0.9, 0.08, s)
            r -= np.clip((s - lift) * 0.8, -0.002, 0.03)
        return origin + direction * r[:, None]

    def attach(self, x: np.ndarray, t: np.ndarray, slot: str, *, flow: bool = False) -> Piece:
        """Wraps loose geometry into a Piece that follows the nearest skin (rigidly with the head above the chin)."""
        if not hasattr(self, 'tree'):
            all_ids = np.r_[0:13380]
            self.tree, self.tree_ids = cKDTree(self.d.v[all_ids]), all_ids
        _, i = self.tree.query(x)
        w = np.zeros((len(x), 26))
        w[:, B['head']] = 1
        p = Piece.make(t, x, w, self.d.v[i], slot=slot)
        if flow:
            p.v['w'] = self.d.w[i].astype(float)
        return p


@lru_cache(maxsize=None)
def head(sex: str) -> Head:
    return Head(dummy(sex))


def outward(x: np.ndarray, t: np.ndarray, centre: np.ndarray) -> np.ndarray:
    """Turns a sheet of triangles so that it faces away from `centre`."""
    return t[:, ::-1].copy() if ((x - centre) * mesh.normals(x, t)).sum() < 0 else t


def noise(p: np.ndarray, scale: float, seed: int = 0) -> np.ndarray:
    """Smooth value noise in [-1, 1] at points (n, 3)."""
    q = p / scale + seed * 17.31
    i = np.floor(q).astype(np.int64)
    f = q - i
    f = f * f * (3 - 2 * f)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = (i[:, 0] + dx) * 374761393 + (i[:, 1] + dy) * 668265263 + (i[:, 2] + dz) * 1274126177 + seed * 982451653
                h = (h ^ (h >> 13)) * 1274126177
                v = ((h ^ (h >> 16)) & 0xFFFF) / 32767.5 - 1
                k = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                out = out + v * k
    return out


__all__ = ['B', 'HAIRLINE', 'Head', 'Piece', 'cloth', 'head', 'mesh', 'noise', 'np', 'outward', 'smoothstep']
