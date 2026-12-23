"""
The class raster of a tile without what its polygons already say.

Surfaces, houses and ponds are in the file as polygons, so the raster stores only the land between them; the reader
(src/kit/world/paint.ts) paints the polygons back. Both sides use the same rule on exact 1/64 m coordinates: a cell
belongs to a polygon when its centre lies inside.
"""
from __future__ import annotations

import numpy as np

from .config import TILE


def paint(rings: np.ndarray, sizes: np.ndarray, xz: np.ndarray, value: np.ndarray) -> np.ndarray:
    """For each cell, 256 per polygon that covers it plus the sum of their values. `xz` in metres from the corner, outlines counter-clockwise with north up."""
    out = np.zeros((TILE, TILE + 1), np.int32)
    if not len(xz):
        return out[:, :-1]
    first = np.concatenate([[0], np.cumsum(sizes)])[:-1]
    ring = np.repeat(np.arange(len(sizes)), sizes)
    v = np.repeat(np.repeat(value + 256, rings), sizes)
    i = np.arange(len(xz))
    k = np.where(i + 1 < first[ring] + sizes[ring], i + 1, first[ring])
    (x0, z0), (x1, z1) = xz.T, xz[k].T
    top, bottom = np.minimum(z0, z1), np.maximum(z0, z1)
    # Rows whose centre line z = j + 0.5 the edge crosses: top <= j + 0.5 < bottom.
    a, b = np.clip(np.ceil(top - 0.5), 0, TILE).astype(int), np.clip(np.ceil(bottom - 0.5), 0, TILE).astype(int)
    e = np.repeat(i, b - a)
    j = np.arange(len(e)) - np.repeat(np.cumsum(b - a) - (b - a), b - a) + a[e]
    x = x0[e] + (j + 0.5 - z0[e]) * (x1[e] - x0[e]) / (z1[e] - z0[e])
    np.add.at(out, (j, np.clip(np.ceil(x - 0.5), 0, TILE).astype(int)), np.where(z1[e] > z0[e], v[e], -v[e]))
    return np.cumsum(out, axis=1)[:, :-1]


def paint_all(base: np.ndarray, ponds: tuple, houses: tuple, surfaces: tuple, kinds: np.ndarray, water: int, building: int) -> tuple[np.ndarray, np.ndarray]:
    """`base` with all polygons painted over it, and the painted cells. Polygons are (rings per polygon, vertices per ring, coordinates)."""
    out, covered = base.copy(), np.zeros(base.shape, bool)
    for polygons, value in ((ponds, water), (houses, building)):
        inside = paint(*polygons, np.zeros(len(polygons[0]), int)) > 0
        out[inside] = value
        covered |= inside
    got = paint(*surfaces, kinds)
    out = np.where(got >> 8 == 1, got & 255, out)
    # Where rounding made two surfaces overlap by a hair the cell follows its western neighbour.
    clear = np.where(got >> 8 <= 1, np.arange(TILE), 0)
    out = np.take_along_axis(out, np.maximum.accumulate(clear, axis=1), axis=1)
    return out.astype(np.uint8), covered | (got > 0)


def between(cells: np.ndarray, covered: np.ndarray) -> np.ndarray:
    """The raster in reading order with every painted cell replaced by the one before it: as few runs as possible."""
    flat, known = cells.ravel(), ~covered.ravel()
    last = np.maximum.accumulate(np.where(known, np.arange(flat.size), -1))
    return np.where(last >= 0, flat[last], 0)


def runs(flat: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Run lengths (at most 65535) and the value of each run."""
    cut = np.concatenate([[0], np.flatnonzero(np.diff(flat.astype(int))) + 1])
    length = np.diff(np.append(cut, flat.size))
    pieces = -(-length // 65535)
    size = np.full(pieces.sum(), 65535)
    size[np.cumsum(pieces) - 1] = length - (pieces - 1) * 65535
    return size, np.repeat(flat[cut], pieces)
