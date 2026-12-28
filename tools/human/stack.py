"""What is worn over what: which triangles of an inner layer nobody sees, and how far the inner layer gives way below the outer one.

Both are found with rays through the finished parts on the most different bodies, so they hold for every mixture. The runtime applies them only when both parts are worn.
"""
from __future__ import annotations

import os
import pickle
from dataclasses import dataclass

import numpy as np
from numba import njit, prange
from scipy import sparse

import cloth
import fit
import mesh
import mh
import shapes
from levels import Part

BOTTOMS = ['jeans', 'trousers', 'shorts', 'shalwar', 'skirt', 'long_skirt']
UNDER = {
    'tshirt': [*BOTTOMS, 'arms', 'head'], 'jersey': [*BOTTOMS, 'arms', 'head'], 'dress': ['legs', 'arms', 'head'],
    'shirt': [*BOTTOMS, 'head'], 'sweater': [*BOTTOMS, 'head'], 'hoodie': [*BOTTOMS, 'head'], 'tucked_shirt': ['head'], 'undershirt': ['head'], 'dickey': ['head'],
    'jacket': ['undershirt', *BOTTOMS, 'headscarf', 'head'], 'coat': ['undershirt', *BOTTOMS, 'headscarf', 'head'], 'suit': ['dickey', *BOTTOMS, 'headscarf', 'head'], 'robe': ['trousers', 'head'],
    'knit_vest': ['shirt', *BOTTOMS], 'apron': ['shirt', *BOTTOMS], 'safety_vest': ['tucked_shirt', 'belt', *BOTTOMS],
    'jeans': ['tucked_shirt', 'legs'], 'trousers': ['tucked_shirt', 'legs'], 'shorts': ['tucked_shirt', 'legs'], 'shalwar': ['tucked_shirt', 'legs'], 'skirt': ['tucked_shirt', 'legs'], 'long_skirt': ['tucked_shirt', 'legs'],
    # The scarf goes below a coat, a jacket and a suit, as it is worn here in winter; its end lies on everything else.
    'headscarf': ['tshirt', 'jersey', 'shirt', 'sweater', 'hoodie', 'knit_vest', 'apron', 'tucked_shirt', 'safety_vest', 'dress', 'robe', 'undershirt', 'dickey'],
}
WIDE = ('skirt', 'long_skirt', 'shalwar')
# These hang around both legs: skin and trousers below begin this far above the lowest edge, however far away the cloth is. A lap came through a robe before.
TENTS, HEM = {'skirt': 'legs', 'long_skirt': 'legs', 'dress': 'legs', 'robe': 'trousers'}, 0.09
SKIN = ('head', 'arms', 'legs')
# Corners that differ most: both sexes, all ages, slim and heavy.
BODIES = [0, 2, 4, 6, 8, 9, 11, 15, 17]
WOMEN = [9, 11, 12, 13, 14, 15, 16, 17]
SAMPLES = np.array([[1, 1, 1], [1, 1, 0], [0, 1, 1], [1, 0, 1]]) / [[3], [2], [2], [2]]
MARGIN = 0.04         # metres
GAP = 0.006           # metres between two layers
ARMS = [shapes.BONE[f'{n}.{s}'] for s in 'lr' for n in ('upperarm', 'forearm', 'hand', 'fingers', 'thumb')]


@dataclass
class Cover:
    outer: str
    shift: np.ndarray     # (n, 3) metres, the same on every body
    hidden: list[np.ndarray]   # per level and triangle


@njit(parallel=True, cache=True)
def _cast(x: np.ndarray, d: np.ndarray, arm: np.ndarray, tri: np.ndarray, n: np.ndarray, tri_arm: np.ndarray, deep: float, high: float) -> np.ndarray:
    """Lowest sheet of the outer layer on the line x + t d, t in -deep..high; inf where there is none. tri: (m, 3, 3)."""
    out = np.full(len(x), np.inf)
    centre = np.empty((len(tri), 3))
    radius = np.empty(len(tri))
    for j in range(len(tri)):
        for k in range(3):
            centre[j, k] = (tri[j, 0, k] + tri[j, 1, k] + tri[j, 2, k]) / 3
        radius[j] = max([((tri[j, i, 0] - centre[j, 0]) ** 2 + (tri[j, i, 1] - centre[j, 1]) ** 2 + (tri[j, i, 2] - centre[j, 2]) ** 2) for i in range(3)])
    for i in prange(len(x)):
        for j in range(len(tri)):
            q = centre[j] - x[i]
            along = q[0] * d[i, 0] + q[1] * d[i, 1] + q[2] * d[i, 2]
            if q[0] ** 2 + q[1] ** 2 + q[2] ** 2 - along ** 2 > radius[j] or abs(arm[i] - tri_arm[j]) > 0.5:
                continue
            facing = n[j, 0] * d[i, 0] + n[j, 1] * d[i, 1] + n[j, 2] * d[i, 2]
            if facing < 0.2:
                continue
            t = (n[j, 0] * (tri[j, 0, 0] - x[i, 0]) + n[j, 1] * (tri[j, 0, 1] - x[i, 1]) + n[j, 2] * (tri[j, 0, 2] - x[i, 2])) / facing
            if t < -deep or t > high or t >= out[i]:
                continue
            p = x[i] + t * d[i]
            inside = True
            for k in range(3):
                a, b = tri[j, k], tri[j, (k + 1) % 3]
                e, r = b - a, p - a
                s = (e[1] * r[2] - e[2] * r[1]) * n[j, 0] + (e[2] * r[0] - e[0] * r[2]) * n[j, 1] + (e[0] * r[1] - e[1] * r[0]) * n[j, 2]
                if s < -1e-9:
                    inside = False
                    break
            if inside:
                out[i] = t
    return out


class _Layer:
    """An inner layer: welded triangles, and which way is outwards at its vertices, also inside of folded hems."""

    def __init__(self, p: Part, wide: bool) -> None:
        n = len(p.source)
        self.wide, self.t = wide, p.weld[p.levels[0]]
        adj = mesh.adjacency(self.t, n)
        degree = np.asarray(adj.sum(1)).ravel()
        self.mean = sparse.diags(1 / np.maximum(degree, 1)) @ adj
        self.lonely = degree == 0
        self.arm = p.data['w'][:, ARMS].sum(1)
        # A collar lies on top of whatever is worn over the rest.
        self.free = np.ones(n, bool)
        if p.name not in SKIN and len(p.levels[0]):
            self.free[p.weld[p.levels[0][p.zones[0] % 16 == 3]]] = False

    def outwards(self, x: np.ndarray, body: int) -> np.ndarray:
        d, f = mesh.normals(x, self.t), fit.field(body)
        g = cloth.sample(f.d, f.origin, f.cell, x)[:, 1:]
        away = (d * g).sum(1)
        d = d * np.where((np.linalg.norm(g, axis=1) > 0.5) & (away < 0), -1, 1)[:, None]
        for _ in range(20 if self.wide else 5):
            d = np.where(self.lonely[:, None], d, 0.3 * d + 0.7 * (self.mean @ d))
        return d / (np.linalg.norm(d, axis=1, keepdims=True) + 1e-9)


def _cover(name: str, outer: Part, inner: Part) -> Cover:
    wide, scarf = inner.name in WIDE, name == 'headscarf'
    layer = _Layer(inner, wide)
    # The coarse outer layer runs elsewhere than the fine one; the inner layer stays below both.
    sheets = [(k, t, outer.data['w'][:, ARMS].sum(1)[t].mean(1)) for k, t in enumerate(outer.levels) if len(t)]
    # How far below and above a point the outer layer is looked for.
    deep, high = (0.12 if wide else 0.02 if scarf or inner.name in SKIN else 0.04), (0.16 if wide or scarf else 0.09)
    n, gap = len(inner.source), 0.03 if wide else GAP
    shift, hidden, left = np.zeros((n, 3)), [np.full(len(t), k < len(sheets)) for k, t in enumerate(inner.levels)], 0.0
    for step in range(3):
        need, way = np.zeros(n), np.zeros((n, 3))
        for b, (k_out, t_out, arm_out) in ((b, sheet) for b in (WOMEN if wide else BODIES) for sheet in sheets):
            x = (inner.data['x'][b] + shift)[inner.weld]
            tri = outer.data['x'][b][t_out]
            normal = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
            normal /= np.linalg.norm(normal, axis=1, keepdims=True) + 1e-12
            near = ((x > tri.min((0, 1)) - deep) & (x < tri.max((0, 1)) + deep)).all(1)
            d, low = layer.outwards(x, b), np.full(n, np.inf)
            low[near] = _cast(x[near], d[near], layer.arm[near], tri, normal, arm_out, deep, high)
            hit = np.isfinite(low)
            if k_out < 2:
                need = np.maximum(need, np.where(hit & layer.free, np.clip(gap - np.where(hit, low, 0), 0, 0.08), 0))
            way += d
            if step:
                continue
            safe = hit.copy()
            if k_out == 0:
                # Well below the outer layer: covered in all directions around, so the edge may move a little.
                up = np.array([0.0, 1, 0]) - d[:, 1:2] * d
                up /= np.linalg.norm(up, axis=1, keepdims=True) + 1e-3
                for side in (up, -up, np.cross(d, up), np.cross(up, d)):
                    k = np.nonzero(safe)[0]
                    safe[k] = np.isfinite(_cast(x[k] + side[k] * MARGIN, d[k], layer.arm[k], tri, normal, arm_out, deep, high))
            u = inner.weld[inner.levels[k_out]]
            hidden[k_out] &= safe[u].all(1)
            k = np.nonzero(hidden[k_out])[0]
            for w in SAMPLES if len(k) and k_out < 2 else ():
                dd = np.einsum('k,nkc->nc', w, d[u[k]])
                dd /= np.linalg.norm(dd, axis=1, keepdims=True) + 1e-9
                hidden[k_out][k] &= np.isfinite(_cast(np.einsum('k,nkc->nc', w, x[u[k]]), dd, layer.arm[u[k]] @ w, tri, normal, arm_out, deep, high))
        way /= np.linalg.norm(way, axis=1, keepdims=True) + 1e-9
        left = np.quantile(need, 0.99)
        if step == 2 or not (need > 0).any():
            break
        move, fixed = -way * need[:, None], need > 0
        # What hangs out below gives way too, so there is no step at the edge; not down to the knee, where a skirt was pulled through the leg.
        fade = 0.95 if wide else 0.75
        for _ in range(70 if wide else 8):
            move = np.where(fixed[:, None], move, fade * (layer.mean @ move))
        shift += move
    if TENTS.get(name) == inner.name:
        for k, t in enumerate(inner.levels):
            hidden[k] = np.all([inner.data['x'][b][t][:, :, 1].min(1) > outer.data['x'][b][outer.levels[0]][:, :, 1].min() + HEM for b in WOMEN], 0)
    print(f'  {name} over {inner.name}: gives way {np.linalg.norm(shift, axis=1).max() * 1000:.0f} mm, left {max(left - gap, 0) * 1000:.1f} mm, hides {hidden[0].mean():.0%}', flush=True)
    return Cover(name, shift[inner.weld], hidden)


def covers(parts: dict[str, Part]) -> dict[str, list[Cover]]:
    """inner -> what may lie over it."""
    out: dict[str, list[Cover]] = {}
    os.makedirs(f'{mh.CACHE}/cover', exist_ok=True)
    age = lambda name: os.path.getmtime(f'{mh.CACHE}/part/{"skin" if name in SKIN else name}.pkl')
    for outer, inners in UNDER.items():
        for inner in inners:
            path = f'{mh.CACHE}/cover/{outer}-{inner}.pkl'
            if os.path.exists(path) and os.path.getmtime(path) > max(age(outer), age(inner), os.path.getmtime(__file__)):
                with open(path, 'rb') as f:
                    c = pickle.load(f)
            else:
                c = _cover(outer, parts[outer], parts[inner])
                with open(path, 'wb') as f:
                    pickle.dump(c, f)
            out.setdefault(inner, []).append(c)
    return out


def mark(p: Part, over: list[Cover]) -> None:
    """Puts the bits of the covers above the zone (4 bits) of every triangle."""
    for i in range(len(p.levels)):
        for bit, c in enumerate(over):
            p.zones[i] = p.zones[i] + (c.hidden[i].astype(int) << (4 + bit))
