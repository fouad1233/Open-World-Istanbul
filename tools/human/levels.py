"""Three levels of detail that share one vertex list, and the uv layout of parts that get a texture tile."""
from __future__ import annotations

import ctypes
from dataclasses import dataclass, field

import fast_simplification
import meshoptimizer as opt
import numpy as np
from scipy import sparse
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

import mesh
from piece import Piece


@dataclass
class Part:
    """A finished part. Vertices are a selection of the modelled piece (`source`); all levels index the same list."""
    name: str
    source: np.ndarray                    # vertex of the modelled piece
    uv: np.ndarray
    slot: np.ndarray                      # per vertex
    weld: np.ndarray                      # first vertex at the same place, for normals across seams
    levels: list[np.ndarray]              # triangles per level
    zones: list[np.ndarray]               # zone per triangle and level
    baked: bool = False
    data: dict[str, np.ndarray] = field(default_factory=dict)


def simplify(t: np.ndarray, x: np.ndarray, attributes: np.ndarray, weight: np.ndarray, count: int, error: float = 0.05, prune: bool = False) -> np.ndarray:
    """At most about `count` triangles; the result indexes the same vertices."""
    if len(t) <= count:
        return t
    out = np.zeros(t.size, np.uint32)
    x = np.ascontiguousarray(x, np.float32)
    a, k, i = np.ascontiguousarray(attributes, np.float32), np.ascontiguousarray(weight, np.float32), np.ascontiguousarray(t.ravel(), np.uint32)
    # Called directly: the wrapper of the package does not declare the argument types of this function.
    call = opt._loader.lib.meshopt_simplifyWithAttributes
    size, floats, uints = ctypes.c_size_t, ctypes.POINTER(ctypes.c_float), ctypes.POINTER(ctypes.c_uint)
    call.argtypes = [uints, uints, size, floats, size, size, floats, size, floats, size, ctypes.c_void_p, size, ctypes.c_float, ctypes.c_uint, ctypes.c_void_p]
    call.restype = size
    n = call(out.ctypes.data_as(uints), i.ctypes.data_as(uints), i.size, x.ctypes.data_as(floats), len(x), 12, a.ctypes.data_as(floats), a.shape[1] * 4,
             k.ctypes.data_as(floats), len(k), None, count * 3, error, opt.SIMPLIFY_PRUNE if prune else 0, None)
    return out[:n].reshape(-1, 3).astype(np.int64)


def _pieces(t: np.ndarray, n: int) -> np.ndarray:
    """Number of the connected piece per vertex."""
    edge = np.concatenate([t[:, :2], t[:, 1:]])
    return connected_components(sparse.coo_matrix((np.ones(len(edge)), (edge[:, 0], edge[:, 1])), shape=(n, n)), directed=False)[1]


def _across_seams(t: np.ndarray, x: np.ndarray, uv: np.ndarray, same: np.ndarray, count: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Simplifies without respect for uv seams. Returns triangles, and for new vertices (numbered after the old ones) their source and uv."""
    whole = same[t]
    whole = whole[(whole[:, 0] != whole[:, 1]) & (whole[:, 1] != whole[:, 2]) & (whole[:, 2] != whole[:, 0])]
    # Buttons, tabs and other loose bits do not count from far away.
    piece = _pieces(whole, len(x))[whole[:, 0]]
    area = np.bincount(piece, np.linalg.norm(np.cross(x[whole[:, 1]] - x[whole[:, 0]], x[whole[:, 2]] - x[whole[:, 0]]), axis=1))
    whole = whole[area[piece] > 0.04 * area.max()]
    used, compact = np.unique(whole, return_inverse=True)
    points, faces = x[used].astype(np.float32), compact.reshape(-1, 3).astype(np.int32)
    # Open edges resist; every round is less careful.
    for care in (3, 5, 7, 9, 10):
        if len(faces) > count * 1.3:
            points, faces = fast_simplification.simplify(points, faces, target_count=count, agg=care)
    # Back onto real vertices: they know their bones and their place on every body.
    coarse = used[cKDTree(x[used]).query(points)[1]][faces]
    coarse = coarse[(coarse[:, 0] != coarse[:, 1]) & (coarse[:, 1] != coarse[:, 2]) & (coarse[:, 2] != coarse[:, 0])]
    # Every triangle takes the chart that most of its corners know; the others borrow the uv of the nearest vertex there.
    size = len(x)
    chart = _pieces(t, size)
    used = np.unique(t)
    at: dict[int, dict[int, int]] = {}
    for v in used:
        at.setdefault(int(same[v]), {})[int(chart[v])] = int(v)
    members = {int(c): used[chart[used] == c] for c in np.unique(chart[used])}
    out, source, where, made = np.empty_like(coarse), [], [], {}
    for i, corner in enumerate(coarse):
        known = [at[int(v)] for v in corner]
        votes = {c: sum(c in k for k in known) for k in known for c in k}
        best = max(votes, key=lambda c: (votes[c], len(members[c])))
        for j, v in enumerate(corner):
            if best in known[j]:
                out[i, j] = known[j][best]
                continue
            if (v, best) not in made:
                near = members[best][np.argmin(((x[members[best]] - x[v]) ** 2).sum(1))]
                made[v, best] = size + len(source)
                source.append(near)
                where.append(int(v))
            out[i, j] = made[v, best]
    return out, np.array(where, int), np.array(source, int)


def _split(t: np.ndarray, key: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Doubles vertices that are used with different keys (one key per triangle). Returns triangles, source vertex, key per vertex."""
    corner = np.stack([t.ravel(), np.repeat(key, 3)], 1)
    u, inverse = np.unique(corner, axis=0, return_inverse=True)
    return inverse.reshape(-1, 3), u[:, 0], u[:, 1]


def weld(x: np.ndarray, groups: np.ndarray) -> np.ndarray:
    key = np.concatenate([np.round(x * 1e5), groups[:, None]], 1)
    _, first, inverse = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return first[inverse.ravel()]


def unwrap(x: np.ndarray, t: np.ndarray, size: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Automatic charts in a square tile. Returns source vertices, triangles, uv in 0..1."""
    import xatlas
    a = xatlas.Atlas()
    a.add_mesh(x.astype(np.float32), t.astype(np.uint32), mesh.normals(x, t).astype(np.float32))
    c, p = xatlas.ChartOptions(), xatlas.PackOptions()
    c.max_iterations, c.normal_deviation_weight, c.roundness_weight, c.max_cost = 3, 1.0, 0.02, 3.0
    p.padding, p.resolution, p.bilinear, p.rotate_charts_to_axis = 4, size, True, True
    a.generate(c, p)
    source, tri, uv = a[0]
    # The atlas is not square; keep the texel shape.
    uv = uv * [a.width, a.height] / max(a.width, a.height)
    return source.astype(np.int64), tri.astype(np.int64), uv


def _joined(s: Piece) -> Piece:
    """Joins vertices at one place. A hem that shrinks to nothing at a finished edge leaves such copies, and the simplifier would keep every one of them:
    the collar of the jacket then ate the triangles of its shoulders."""
    t = weld(s.x, np.zeros(len(s.x)))[s.t]
    whole = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 2] != t[:, 0])
    return Piece(t[whole], s.v, {k: a[whole] for k, a in s.f.items()})


def make(name: str, s: Piece, counts: tuple[int, int, int], bake: int = 0, detail: np.ndarray | None = None) -> Part:
    """counts: triangles per level. bake: tile size in texels (0 = the piece keeps its own uv or none). detail: per vertex, > 1 keeps more triangles there."""
    s = s if 'uv' in s.v else _joined(s)
    t, source, key = _split(s.t, s.f['slot'] * 16 + s.f['zone'])
    x = s.x[source]
    k = np.ones(len(x)) if detail is None else detail[source]
    # A little normal and weight in the metric keeps folds and joints.
    n = s.normals()[source]
    w = s.v['w'][source]
    bend = w[:, [7, 8, 13, 14, 18, 19, 22, 23]] * 0.5
    uv = s.v['uv'][source] if 'uv' in s.v else np.zeros((len(x), 2))
    attributes = np.concatenate([n * k[:, None], bend, uv], 1)
    weight = np.concatenate([[0.35] * 3, [0.15] * 8, [0.25, 0.1]])
    first = simplify(t, x, attributes, weight, counts[0])
    if bake:
        t2, used, xx = mesh.compact(first, x)
        pick, tri, uv0 = unwrap(xx, t2, bake)
        source, key, k = source[used][pick], key[used][pick], k[used][pick]
        uv = uv0
    else:
        tri, used = mesh.compact(first)[:2]
        source, key, uv, k = source[used], key[used], uv[used], k[used]
    x = s.x[source]
    n = mesh.normals(x, tri, weld(x, np.zeros(len(x))))
    w = s.v['w'][source][:, [7, 8, 13, 14, 18, 19, 22, 23]] * 0.5
    attributes = np.concatenate([n * k[:, None], w, uv], 1)
    levels = [tri]
    for i, count in enumerate(counts[1:]):
        # Folded hems are invisible from the distance of the second level on.
        dark = s.v['shade'][source][levels[0]].mean(1) < 0.4
        if 'face' in s.v or 'uv' in s.v:
            dark[:] = False
        # Collars and lapels tangle when they are made of a few triangles, and nobody sees them in the distance.
        collar = (key % 16 == 3)[levels[0]].all(1) if i == 1 else np.zeros(len(levels[0]), bool)
        rest = levels[0][~dark & ~collar]
        t2 = simplify(rest, x, attributes, np.concatenate([[0.2] * 3, [0.1] * 8, [0.4 if bake else 0.05] * 2]), count, 0.15 if i == 0 else 0.3, True)
        if count and (i == 1 or not count * 0.6 < len(t2) < count * 1.35):
            old = len(attributes)
            t2, where, look = _across_seams(rest, x[:old], uv[:old], weld(x[:old], np.zeros(old)), count)
            where = np.where(where >= 0, where, 0)
            t2 = np.where(t2 >= old, t2 - old + len(source), t2)
            # New vertices: the place of one vertex, the uv and colour of another.
            source, key, uv, x = np.concatenate([source, source[where]]), np.concatenate([key, key[look]]), np.concatenate([uv, uv[look]]), np.concatenate([x, x[where]])
        levels.append(t2)
    zones = [np.array([key[a] % 16 for a in l[:, 0]], int) if len(l) else np.zeros(0, int) for l in levels]
    return Part(name, source, uv, key // 16, weld(x, np.zeros(len(x))), levels, zones, bool(bake))
