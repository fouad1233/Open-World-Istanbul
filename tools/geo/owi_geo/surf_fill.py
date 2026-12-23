"""Polygons to square cells: a cell belongs to the polygon that contains its centre."""
from __future__ import annotations

import numpy as np
import shapely


def fill(polys, x0: float, z0: float, n: int) -> np.ndarray:
    """Boolean n x n mask of the cells whose centre lies in any of the polygons."""
    out = np.zeros((n, n), bool)
    polys = np.atleast_1d(np.asarray(polys, dtype=object))
    if not len(polys):
        return out
    polys = shapely.orient_polygons(polys)
    rings = shapely.get_rings(shapely.get_parts(polys))
    xy, ring = shapely.get_coordinates(rings, return_index=True)
    same = ring[1:] == ring[:-1]
    a, b = xy[:-1][same], xy[1:][same]
    # Rows whose centre line crosses the edge.
    za, zb = a[:, 1] - z0 - 0.5, b[:, 1] - z0 - 0.5
    lo, hi = np.ceil(np.minimum(za, zb)), np.ceil(np.maximum(za, zb))
    lo, hi = np.clip(lo, 0, n).astype(np.int64), np.clip(hi, 0, n).astype(np.int64)
    rows = hi - lo
    e = np.flatnonzero(rows > 0)
    if not len(e):
        return out
    k = np.repeat(e, rows[e])
    first = np.repeat(np.cumsum(rows[e]) - rows[e], rows[e])
    row = np.arange(len(k)) - first + lo[k]
    x = a[k, 0] + (b[k, 0] - a[k, 0]) * (row - za[k]) / (zb[k] - za[k])
    col = np.clip(np.ceil(x - x0 - 0.5), 0, n).astype(np.int64)
    sign = np.where(zb[k] > za[k], 1, -1)
    turn = np.bincount(row * (n + 1) + col, weights=sign, minlength=n * (n + 1)).reshape(n, n + 1)
    return np.abs(np.cumsum(turn, 1)[:, :n]) > 0.5
