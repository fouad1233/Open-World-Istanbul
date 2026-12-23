"""Three levels of detail that share one vertex list, and the uv layout of parts that get a texture tile."""
from __future__ import annotations

import ctypes
from dataclasses import dataclass, field

import meshoptimizer as opt
import numpy as np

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
    if prune and not count * 3 * 0.6 < n < count * 3 * 1.35:
        # Topology is in the way: far away only the silhouette counts.
        for more in (1, 1.5, 2.2, 3.2):
            m = opt.simplify_sloppy(out, i, x, target_index_count=int(count * more) * 3, target_error=1.0)
            if m >= count * 1.5:
                n = m
                break
    return out[:n].reshape(-1, 3).astype(np.int64)


def _split(t: np.ndarray, key: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Doubles vertices that are used with different keys (one key per triangle). Returns triangles, source vertex, key per vertex."""
    corner = np.stack([t.ravel(), np.repeat(key, 3)], 1)
    u, inverse = np.unique(corner, axis=0, return_inverse=True)
    return inverse.reshape(-1, 3), u[:, 0], u[:, 1]


def _weld(x: np.ndarray, groups: np.ndarray) -> np.ndarray:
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


def make(name: str, s: Piece, counts: tuple[int, int, int], bake: int = 0, detail: np.ndarray | None = None) -> Part:
    """counts: triangles per level. bake: tile size in texels (0 = the piece keeps its own uv or none). detail: per vertex, > 1 keeps more triangles there."""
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
    n = mesh.normals(x, tri, _weld(x, np.zeros(len(x))))
    w = s.v['w'][source][:, [7, 8, 13, 14, 18, 19, 22, 23]] * 0.5
    attributes = np.concatenate([n * k[:, None], w, uv], 1)
    levels = [tri]
    for i, count in enumerate(counts[1:]):
        # Folded hems are invisible from the distance of the second level on.
        dark = s.v['shade'][source][levels[0]].mean(1) < 0.4
        if 'face' in s.v or 'uv' in s.v:
            dark[:] = False
        levels.append(simplify(levels[0][~dark], x, attributes, np.concatenate([[0.2] * 3, [0.1] * 8, [0.4 if bake else 0.05] * 2]), count, 0.15 if i == 0 else 0.3, True))
    zones = [np.array([key[a] % 16 for a in l[:, 0]], int) if len(l) else np.zeros(0, int) for l in levels]
    return Part(name, source, uv, key // 16, _weld(x, np.zeros(len(x))), levels, zones, bool(bake))
