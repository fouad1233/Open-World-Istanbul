"""Mesh operations on plain arrays. Triangles are wound so that (b - a) x (c - a) points outwards."""
from __future__ import annotations

import numpy as np
from scipy import sparse


def triangles(quads: np.ndarray) -> np.ndarray:
    return np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]])


def normals(v: np.ndarray, t: np.ndarray, weld: np.ndarray | None = None) -> np.ndarray:
    """Area-weighted vertex normals. v: (..., n, 3). `weld` maps vertices to shared ids across seams."""
    if v.ndim == 3:
        return np.stack([normals(x, t, weld) for x in v])
    n = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    ids = np.arange(len(v)) if weld is None else weld
    out = np.zeros((ids.max() + 1, 3))
    for k in range(3):
        np.add.at(out, ids[t[:, k]], n)
    out = out[ids]
    return out / (np.linalg.norm(out, axis=1, keepdims=True) + 1e-15)


def compact(t: np.ndarray, *attributes: np.ndarray) -> tuple[np.ndarray, ...]:
    """Drops unused vertices. Returns (triangles, used indices, attributes...)."""
    used, inverse = np.unique(t, return_inverse=True)
    return (inverse.reshape(t.shape), used, *[a[used] for a in attributes])


def edges(t: np.ndarray) -> np.ndarray:
    e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), axis=1)
    return np.unique(e, axis=0)


def adjacency(t: np.ndarray, n: int) -> sparse.csr_matrix:
    e = edges(t)
    m = sparse.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n))
    return (m + m.T).tocsr()


def smooth(a: np.ndarray, t: np.ndarray, rounds: int, rate: float = 0.5, fixed: np.ndarray | None = None) -> np.ndarray:
    """Laplacian smoothing of any vertex attribute. Boundary vertices only follow the boundary."""
    n = len(a)
    adj = adjacency(t, n)
    b = boundary_edges(t)
    if len(b):
        on = np.zeros(n, bool)
        on[b] = True
        keep = sparse.diags((~on).astype(float)) @ adj
        rim = sparse.coo_matrix((np.ones(len(b)), (b[:, 0], b[:, 1])), shape=(n, n))
        adj = (keep + rim + rim.T).tocsr()
    degree = np.asarray(adj.sum(1)).ravel()
    m = sparse.diags(1 / np.maximum(degree, 1)) @ adj
    out = a.astype(np.float64).copy()
    k = np.full(n, rate) if np.isscalar(rate) else np.asarray(rate, dtype=float).copy()
    k[degree == 0] = 0
    if fixed is not None:
        k[fixed] = 0
    k = k.reshape(-1, *[1] * (a.ndim - 1))
    for _ in range(rounds):
        out += k * (m @ out - out)
    return out


def boundary_edges(t: np.ndarray) -> np.ndarray:
    """Directed edges that belong to one triangle only, in the direction of that triangle."""
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])
    key = np.sort(e, axis=1)
    _, index, count = np.unique(key, axis=0, return_index=True, return_counts=True)
    return e[index[count == 1]]


def loops(t: np.ndarray) -> list[np.ndarray]:
    """Boundary loops as ordered vertex indices, longest first."""
    nxt = {}
    for a, b in boundary_edges(t):
        nxt.setdefault(int(a), []).append(int(b))
    out = []
    while nxt:
        start = next(iter(nxt))
        loop, cur = [], start
        while cur in nxt:
            loop.append(cur)
            following = nxt[cur]
            step = following.pop()
            if not following:
                del nxt[cur]
            cur = step
            if cur == start:
                break
        out.append(np.array(loop))
    return sorted(out, key=len, reverse=True)


def subdivide(t: np.ndarray, *attributes: np.ndarray, rounded: bool = True) -> tuple[np.ndarray, ...]:
    """Splits every triangle into four. The first attribute is a position and is rounded off (Loop weights) when asked."""
    n = len(attributes[0])
    e = edges(t)
    lookup = {(int(a), int(b)): n + i for i, (a, b) in enumerate(e)}
    mid = np.array([[lookup[min(a, b), max(a, b)] for a, b in ((x, y), (y, z), (z, x))] for x, y, z in t.tolist()])
    out_t = np.concatenate([np.stack([t[:, 0], mid[:, 0], mid[:, 2]], 1), np.stack([mid[:, 0], t[:, 1], mid[:, 1]], 1),
                            np.stack([mid[:, 2], mid[:, 1], t[:, 2]], 1), mid])
    out = [np.concatenate([a, (a[e[:, 0]] + a[e[:, 1]]) / 2]) for a in attributes]
    if rounded:
        p = attributes[0]
        rim = boundary_edges(t)
        on_rim = {(min(a, b), max(a, b)) for a, b in rim.tolist()}
        wing = np.zeros((len(e), p.shape[-1]))
        for k in range(3):
            np.add.at(wing, mid[:, k] - n, p[t[:, (k + 2) % 3]])
        inner = np.array([(int(a), int(b)) not in on_rim for a, b in e])
        q = out[0].copy()
        q[n:][inner] = (p[e[inner, 0]] + p[e[inner, 1]]) * 0.375 + wing[inner] * 0.125
        adj = adjacency(t, n)
        deg = np.asarray(adj.sum(1)).ravel()
        beta = np.where(deg == 3, 3 / 16, 3 / (8 * np.maximum(deg, 1)))[:, None]
        moved = p * (1 - deg[:, None] * beta) + beta * (adj @ p)
        fixed = np.unique(rim)
        moved[fixed] = p[fixed]
        q[:n] = moved
        out[0] = q
    return (out_t, *out)


def clip(t: np.ndarray, field: np.ndarray, *attributes: np.ndarray) -> tuple[np.ndarray, ...]:
    """Keeps the part where `field` >= 0 and cuts triangles exactly along field = 0. Interpolates all attributes linearly.
    Returns (triangles, source triangle of each, attributes...)."""
    f = field.astype(np.float64).copy()
    f[np.abs(f) < 1e-7] = 0
    n = len(f)
    inside = f >= 0
    k = inside[t].sum(1)
    whole = np.nonzero(k == 3)[0]
    cut = np.nonzero((k == 1) | (k == 2))[0]
    made: dict[tuple[int, int], int] = {}
    pairs, ratio, extra, origin = [], [], [], []

    def split(a: int, b: int) -> int:
        key = (a, b) if a < b else (b, a)
        if key not in made:
            made[key] = n + len(pairs)
            pairs.append(key)
            ratio.append(f[key[0]] / (f[key[0]] - f[key[1]]))
        return made[key]

    for source in cut.tolist():
        tri = t[source].tolist()
        s = [inside[i] for i in tri]
        if sum(s) == 1:
            i = s.index(True)
            a, b, c = tri[i], tri[(i + 1) % 3], tri[(i + 2) % 3]
            extra.append([a, split(a, b), split(a, c)])
            origin.append(source)
        else:
            i = s.index(False)
            a, b, c = tri[i], tri[(i + 1) % 3], tri[(i + 2) % 3]
            ab, ac = split(a, b), split(a, c)
            extra += [[ab, b, c], [ab, c, ac]]
            origin += [source, source]
    out_t = np.concatenate([t[whole], np.array(extra, dtype=t.dtype).reshape(-1, 3)])
    source_of = np.concatenate([whole, np.array(origin, dtype=whole.dtype)])
    # Cutting through a vertex leaves empty slivers.
    ok = (out_t[:, 0] != out_t[:, 1]) & (out_t[:, 1] != out_t[:, 2]) & (out_t[:, 2] != out_t[:, 0])
    out_t, source_of = out_t[ok], source_of[ok]
    out = []
    if pairs:
        p, r = np.array(pairs), np.array(ratio)
        for a in attributes:
            rr = r.reshape(-1, *[1] * (a.ndim - 1))
            out.append(np.concatenate([a, a[p[:, 0]] * (1 - rr) + a[p[:, 1]] * rr]))
    else:
        out = list(attributes)
    t2, _, *rest = compact(out_t, *out)
    return (t2, source_of, *rest)


def grid(rows: int, columns: int, closed: bool, base: int = 0, flip: bool = False) -> np.ndarray:
    """Triangles of a rows x columns vertex grid (row-major). `closed` joins the last column to the first."""
    r, c = np.meshgrid(np.arange(rows - 1), np.arange(columns if closed else columns - 1), indexing='ij')
    a, b = r * columns + c, r * columns + (c + 1) % columns
    d, e = a + columns, b + columns
    q = np.stack([a, b, e, d], -1).reshape(-1, 4)
    t = triangles(q) + base
    return t[:, ::-1].copy() if flip else t


def join(*meshes: tuple) -> tuple[np.ndarray, ...]:
    """Concatenates (triangles, attributes...) tuples without welding."""
    t, n = [], 0
    for m in meshes:
        t.append(np.asarray(m[0]) + n)
        n += len(m[1])
    return (np.concatenate(t), *[np.concatenate([np.asarray(m[i]) for m in meshes]) for i in range(1, len(meshes[0]))])


def components(t: np.ndarray, n: int) -> np.ndarray:
    return sparse.csgraph.connected_components(adjacency(t, n), directed=False)[1]
