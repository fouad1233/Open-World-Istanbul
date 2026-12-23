"""`Piece`: the working mesh of one garment, haircut or prop while it is being modelled on the reference body."""
from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
from scipy.spatial import cKDTree

import mesh

SLOTS = ['skin', 'hair', 'top', 'accent', 'bottom', 'shoes', 'hat', 'pack', 'inner', 'leather', 'metal', 'iris', 'sole', 'frame', 'reflective', 'brow']
SLOT = {name: i for i, name in enumerate(SLOTS)}


@dataclass
class Piece:
    """Vertex arrays in `v`: x (position), p (point of the body it belongs to), w (26 skin weights), shade (1 = neutral, 0 = black), blush.
    Face arrays in `f`: slot, zone (0 = always drawn, n = hidden when another part covers zone n), chart (uv island)."""
    t: np.ndarray
    v: dict[str, np.ndarray]
    f: dict[str, np.ndarray] = field(default_factory=dict)

    @staticmethod
    def make(t: np.ndarray, x: np.ndarray, w: np.ndarray, p: np.ndarray | None = None, slot: str = 'top', chart: int = 0) -> Piece:
        n, m = len(x), len(t)
        return Piece(t.astype(np.int64), {'x': x.astype(float), 'p': (x if p is None else p).astype(float), 'w': w.astype(float), 'shade': np.ones(n), 'blush': np.zeros(n), 'mark': np.zeros(n)},
                     {'slot': np.full(m, SLOT[slot]), 'zone': np.zeros(m, int), 'chart': np.full(m, chart)})

    @property
    def x(self) -> np.ndarray:
        return self.v['x']

    @x.setter
    def x(self, value: np.ndarray) -> None:
        self.v['x'] = value

    def copy(self) -> Piece:
        return Piece(self.t.copy(), {k: a.copy() for k, a in self.v.items()}, {k: a.copy() for k, a in self.f.items()})

    def normals(self) -> np.ndarray:
        return mesh.normals(self.x, self.t)

    def centers(self, name: str = 'x') -> np.ndarray:
        return self.v[name][self.t].mean(1)

    def subdivide(self, rounded: bool = True) -> Piece:
        names = ['x', *[k for k in self.v if k != 'x']]
        t, *a = mesh.subdivide(self.t, *[self.v[k] for k in names], rounded=rounded)
        return Piece(t, dict(zip(names, a)), {k: np.tile(a, 4) for k, a in self.f.items()})

    def clip(self, values: np.ndarray) -> Piece:
        """Keeps values >= 0 (one value per vertex), with a clean edge."""
        t, source, *a = mesh.clip(self.t, values, *self.v.values())
        return Piece(t, dict(zip(self.v, a)), {k: a[source] for k, a in self.f.items()})

    def keep(self, faces: np.ndarray) -> Piece:
        t, _, *a = mesh.compact(self.t[faces], *self.v.values())
        return Piece(t, dict(zip(self.v, a)), {k: a[faces] for k, a in self.f.items()})

    def set(self, faces: np.ndarray | slice, **values: int | str) -> Piece:
        for k, value in values.items():
            self.f[k][faces] = SLOT[value] if k == 'slot' else value
        return self

    def add(self, *others: Piece) -> Piece:
        t, n = [], 0
        for o in (self, *others):
            t.append(o.t + n)
            n += len(o.x)
        return Piece(np.concatenate(t), {k: np.concatenate([o.v[k] for o in (self, *others)]) for k in self.v},
                     {k: np.concatenate([o.f[k] for o in (self, *others)]) for k in self.f})

    def loops(self) -> list[np.ndarray]:
        return mesh.loops(self.t)

    def extrude(self, loop: np.ndarray, rows: list[np.ndarray], closed: bool = True, **face: int | str) -> tuple[Piece, list[np.ndarray]]:
        """Adds strips outside a boundary loop. rows: positions, one array per new row. Returns the new piece and the vertex ids of each row."""
        n, k = len(self.x), len(loop)
        v = {name: np.concatenate([a, *[a[loop]] * len(rows)]) for name, a in self.v.items()}
        v['x'][n:] = np.concatenate(rows)
        ids = [loop, *[np.arange(n + r * k, n + (r + 1) * k) for r in range(len(rows))]]
        quads = []
        for a, b in zip(ids, ids[1:]):
            i = np.arange(k if closed else k - 1)
            j = (i + 1) % k
            quads.append(np.stack([a[j], a[i], b[i], b[j]], 1))
        t = mesh.triangles(np.concatenate(quads))
        # The face values of the garment next to the loop continue, unless given.
        owner = np.zeros(n, int)
        owner[self.t.ravel()] = np.repeat(np.arange(len(self.t)), 3)
        near = owner[np.tile(np.concatenate([loop if closed else loop[:-1]] * len(rows)), 2)]
        f = {name: np.concatenate([a, a[near]]) for name, a in self.f.items()}
        out = Piece(np.concatenate([self.t, t]), v, f)
        if face:
            out.set(np.arange(len(self.t), len(out.t)), **face)
        return out, ids[1:]

    def rim(self, loop: np.ndarray, rounds: int = 4) -> tuple[np.ndarray, np.ndarray]:
        """Smooth frame along a loop: outward surface normal and the direction that continues the surface beyond the edge."""
        x = self.x[loop]
        n = self.normals()[loop]
        along = np.roll(x, -1, 0) - np.roll(x, 1, 0)
        out = np.cross(n, along)
        for _ in range(rounds):
            n = n + np.roll(n, 1, 0) + np.roll(n, -1, 0)
            out = out + np.roll(out, 1, 0) + np.roll(out, -1, 0)
            n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
            out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-12
        # The loop runs with its triangle on the left, so the outside is on the right.
        return n, -out

    def hem(self, loop: np.ndarray, thick: float = 0.004, deep: float = 0.018, **face: int | str) -> Piece:
        """Folds the edge inwards, so an opening shows the thickness of the cloth and never its missing inside."""
        n, out = self.rim(loop)
        x = self.x[loop]
        # `mark` = this edge is finished already (collars); the fold shrinks to nothing there.
        open_edge = 1 - self.v['mark'][loop]
        n, out = n * open_edge[:, None], out * open_edge[:, None]
        rows = [x - n * thick * 0.35 + out * thick * 0.4, x - n * thick, x - n * thick * 1.15 - out * deep]
        piece, ids = self.extrude(loop, rows, **face)
        piece.v['shade'][ids[-1]] *= 1 - 0.75 * open_edge
        piece.v['shade'][ids[-2]] *= 1 - 0.25 * open_edge
        return piece

    def rest_on(self, points: np.ndarray, lift: float | np.ndarray, near: int = 8) -> np.ndarray:
        """Moves loose points to `lift` metres above this surface, for collars, pockets, ties and straps."""
        n = self.normals()
        out = points.copy()
        tree = cKDTree(self.x)
        for _ in range(3):
            d, i = tree.query(out, k=near, workers=2)
            k = np.exp(-(d / (0.004 + d[:, :1])) ** 2)
            k /= k.sum(1, keepdims=True)
            nn = (k[..., None] * n[i]).sum(1)
            nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-12
            h = (k * np.einsum('nkc,nkc->nk', out[:, None] - self.x[i], np.broadcast_to(nn[:, None], n[i].shape))).sum(1)
            out += nn * (lift - h)[:, None]
        return out

    def smooth(self, name: str, rounds: int, rate: float = 0.5) -> Piece:
        self.v[name] = mesh.smooth(self.v[name], self.t, rounds, rate)
        return self


def smoothstep(a: float, b: float, x: np.ndarray) -> np.ndarray:
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)
