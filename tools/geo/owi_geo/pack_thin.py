"""Fewer numbers for the same shape: points of lines and polygons, noise of the height grid."""
from __future__ import annotations

import numpy as np

from .config import TILE

KERB_TOLERANCE = 0.04
STEP = 1 / 32  # plan step of the surfaces


def thin(p: np.ndarray, start: np.ndarray, plan: float | np.ndarray, level: float | np.ndarray, fixed: np.ndarray | None = None) -> np.ndarray:
    """Which points of many polylines (x, y, z) carry their shape: Douglas-Peucker on all lines at once."""
    keep = np.zeros(len(p), bool) if fixed is None else fixed.copy()
    keep[start[:-1]] = keep[start[1:] - 1] = True
    x, y, z = p.T
    while True:
        ends = np.flatnonzero(keep)
        seg = np.searchsorted(ends, np.arange(len(p)), side="right") - 1
        a, b = ends[seg], ends[np.minimum(seg + 1, len(ends) - 1)]
        dx, dz = x[b] - x[a], z[b] - z[a]
        t = np.clip(((x - x[a]) * dx + (z - z[a]) * dz) / np.maximum(dx * dx + dz * dz, 1e-9), 0, 1)
        off = np.maximum(np.hypot(x - x[a] - dx * t, z - z[a] - dz * t) / plan, np.abs(y - y[a] - (y[b] - y[a]) * t) / level)
        off[keep] = 0
        far = np.flatnonzero((off > 1) & (off == np.maximum.reduceat(off, ends)[seg]))
        if not len(far):
            return keep
        # Only the first of equal ones.
        keep[far[np.unique(seg[far], return_index=True)[1]]] = True


def thin_rings(rings: np.ndarray, sizes: np.ndarray, xz: np.ndarray, corner: tuple[float, float]) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """
    Rings of polygons that share borders, without the points that say nothing. A point goes from all rings or from
    none, so no gap opens between a kerb and its road. Points where borders part and points on the tile border stay.
    Returns rings per polygon, vertices per ring, points and which polygons are left: slivers vanish in the rounding.
    """
    if not len(xz):
        return rings, sizes, xz, np.zeros(0, bool)
    xz = np.rint(xz / STEP) * STEP
    n = len(xz)
    first = np.concatenate([[0], np.cumsum(sizes)])
    ring = np.repeat(np.arange(len(sizes)), sizes)
    i = np.arange(n)
    after, before = np.where(i + 1 < first[ring + 1], i + 1, first[ring]), np.where(i > first[ring], i - 1, first[ring + 1] - 1)
    _, spot = np.unique(np.rint(xz / STEP).astype(np.int64), axis=0, return_inverse=True)
    spot = spot.ravel()
    lo, hi = np.minimum(spot[after], spot[before]), np.maximum(spot[after], spot[before])
    order = np.argsort(spot, kind="stable")
    same = spot[order][1:] == spot[order][:-1]
    parts = np.zeros(spot.max() + 1, bool)  # neighbours differ between the rings that meet here
    parts[spot[order][1:][same & ((lo[order][1:] != lo[order][:-1]) | (hi[order][1:] != hi[order][:-1]))]] = True
    local = xz - corner
    fixed = parts[spot] | ((local <= 0) | (local >= TILE)).any(axis=1)
    # A ring without such a point keeps its lowest one; both sides of the border choose the same.
    low = np.full(len(sizes), spot.max() + 1)
    np.minimum.at(low, ring, spot)
    has = np.zeros(len(sizes), bool)
    np.logical_or.at(has, ring, fixed)
    fixed |= ~has[ring] & (spot == low[ring])
    # Turn every ring so that it starts at a fixed point and close it with the same point.
    begin = np.full(len(sizes), n)
    np.minimum.at(begin, ring[fixed], i[fixed])
    turned = np.concatenate([np.r_[np.arange(begin[r], first[r + 1]), np.arange(first[r], begin[r] + 1)] for r in range(len(sizes))])
    start = first + np.arange(len(first))
    p = xz[turned]
    keep = thin(np.column_stack([p[:, 0], np.zeros(len(p)), p[:, 1]]), start, KERB_TOLERANCE, 1.0, fixed[turned])
    wanted = np.zeros(spot.max() + 1, bool)
    wanted[spot[turned[keep]]] = True
    stay = wanted[spot]
    few = np.bincount(ring[stay], minlength=len(sizes)) < 3
    stay |= few[ring]
    # Rounding can put two neighbours on the same spot, and all points of a splinter.
    kept = i[stay]
    owner = ring[stay]
    begins = np.r_[True, owner[1:] != owner[:-1]]
    follower = np.r_[kept[1:], kept[:1]]
    follower[np.r_[begins[1:], True]] = kept[begins]
    kept = kept[spot[kept] != spot[follower]]
    left = np.bincount(ring[kept], minlength=len(sizes))
    polygon = np.repeat(np.arange(len(rings)), rings)
    outline = np.cumsum(rings) - rings
    alive = (left >= 3) & (left >= 3)[outline][polygon]
    kept = kept[alive[ring[kept]]]
    whole = alive[outline]
    return np.bincount(polygon[alive], minlength=len(rings))[whole], left[alive], xz[kept], whole


def calm(h: np.ndarray) -> np.ndarray:
    """
    Integer height grid in which every node may move by one step so that it equals the prediction of the `grid` codec
    (left + up - upleft) wherever possible; a fifth of the height data was rounding noise. Works along the diagonals.
    """
    out = h.astype(np.int32).copy()
    nz, nx = h.shape
    for d in range(2, nz + nx - 1):
        i = np.arange(max(1, d - nz + 1), min(d - 1, nx - 1) + 1)
        j = d - i
        guess = out[j, i - 1] + out[j - 1, i] - out[j - 1, i - 1]
        e = h[j, i] - guess
        out[j, i] = guess + np.sign(e) * ((np.abs(e) + 1) // 3) * 3
    return out
