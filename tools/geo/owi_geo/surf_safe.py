"""
Overlay operations that always answer.

GEOS computes with floating point and now and then gives up on nearly parallel edges with a TopologyException.
The fast way is tried first; when it fails, the shapes are repaired, laid on a fine grid and computed again,
on a coarser grid each time. The result then differs by less than the finest detail of the tile files.
"""
from __future__ import annotations

import numpy as np
import shapely
from shapely.errors import GEOSException

GRIDS = (1 / 4096, 1 / 512, 1 / 64)


def _solid(g):
    """Repairing a polygon can leave loose lines and points beside it; overlays refuse such mixtures."""
    if g is None or g.geom_type != "GeometryCollection":
        return g
    parts = shapely.get_parts(g)
    size = shapely.get_dimensions(parts)
    return shapely.union_all(parts[size == size.max()]) if len(parts) else g


def _repaired(g, grid: float):
    """On the grid and valid. Lines pass through unharmed."""
    g = np.asarray(g, dtype=object)
    fixed = np.asarray(shapely.set_precision(shapely.make_valid(g), grid), dtype=object)
    return np.array([_solid(p) for p in fixed.ravel()], dtype=object).reshape(fixed.shape)[()]


def _again(run, *shapes):
    """`run(grid, *shapes)` on repaired shapes, from the finest grid to the coarsest."""
    for grid in GRIDS[:-1]:
        try:
            return run(grid, *(_repaired(s, grid) for s in shapes))
        except GEOSException:
            continue
    return run(GRIDS[-1], *(_repaired(s, GRIDS[-1]) for s in shapes))


def difference(a, b):
    try:
        return shapely.difference(a, b)
    except GEOSException:
        return _again(lambda grid, p, q: shapely.difference(p, q, grid_size=grid), a, b)


def intersection(a, b):
    try:
        return shapely.intersection(a, b)
    except GEOSException:
        return _again(lambda grid, p, q: shapely.intersection(p, q, grid_size=grid), a, b)


def union_all(parts, grid_size: float | None = None):
    try:
        return shapely.union_all(parts, grid_size=grid_size)
    except GEOSException:
        return _again(lambda grid, p: shapely.union_all(p, grid_size=max(grid, grid_size or 0)), parts)


def coverage_union_all(faces):
    """For faces that share every edge; faces that do not after all are joined the slow way."""
    try:
        return shapely.coverage_union_all(faces)
    except GEOSException:
        return union_all(faces)


def buffer(g, distance, **style):
    try:
        return shapely.buffer(g, distance, **style)
    except GEOSException:
        return _again(lambda _, p: shapely.buffer(p, distance, **style), g)
