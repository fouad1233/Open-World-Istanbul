"""Paving on a slope that nobody could stand on becomes grass: the space between a street and the houses above it."""
from __future__ import annotations

import numpy as np
import shapely
from scipy.ndimage import binary_dilation, binary_opening

from . import surf_safe as safe
from .config import TILE

STEEP = 0.36  # rise per metre, about 20 degrees
BESIDE = 2.4  # metres of sidewalk that stay along every street, however steep the street is
APART = 2  # metres from a house where a yard may turn green
_CELL = 4


def steep_cells(h: np.ndarray) -> np.ndarray:
    """128 x 128 cells of a tile; `h` = its 131 x 131 nodes. Single cells are walls and edges, not slopes."""
    a = h[1:-1, 1:-1]
    dx = (a[:-1, 1:] - a[:-1, :-1] + a[1:, 1:] - a[1:, :-1]) / (2 * _CELL)
    dz = (a[1:, :-1] - a[:-1, :-1] + a[1:, 1:] - a[:-1, 1:]) / (2 * _CELL)
    steep = np.hypot(dx, dz) > STEEP
    return steep & (binary_opening(steep, np.ones((1, 2))) | binary_opening(steep, np.ones((2, 1))))


def soften(surfaces: list, cells: np.ndarray, h: np.ndarray, corner: tuple[float, float], ground: list[str]) -> tuple[list, np.ndarray]:
    """Surfaces and 1 m classes with the steep paving turned into grass. Streets, paths, stairs and courts keep theirs."""
    steep = steep_cells(h)
    if not steep.any():
        return surfaces, cells
    grass, paved = ground.index("grass"), {ground.index(n) for n in ("sidewalk", "plaza", "quay")}
    j, i = np.nonzero(steep)
    x, z = corner[0] + i * _CELL, corner[1] + j * _CELL
    bank = shapely.union_all(shapely.box(x, z, x + _CELL, z + _CELL))
    streets = [p for g, p in surfaces if ground[g] in ("road", "road-cobble", "steps", "path")]
    # Round, and without the notches that single even cells leave.
    bank = safe.buffer(safe.buffer(safe.buffer(bank, 3.5, quad_segs=3), -5.0, quad_segs=3), 1.5, quad_segs=3)
    if streets:
        bank = safe.difference(bank, safe.buffer(safe.union_all(np.array(streets, dtype=object)), BESIDE, quad_segs=2))
    out = []
    parts = lambda g: [q for q in shapely.get_parts(shapely.set_precision(g, 1 / 64)) if q.geom_type == "Polygon" and q.area > 0.5]
    for g, p in surfaces:
        if g in paved and not bank.is_empty and p.intersects(bank):
            out += [(g, q) for q in parts(safe.difference(p, bank))]
            out += [(grass, q) for q in parts(safe.intersection(p, bank))]
        else:
            out.append((g, p))
    fine = np.kron(steep, np.ones((_CELL, _CELL), bool))[:TILE, :TILE]
    house = binary_dilation(cells == ground.index("building"), np.ones((3, 3), bool), iterations=APART)
    free = binary_opening(fine & (cells == ground.index("yard")) & ~house, np.ones((3, 3), bool))
    cells = cells.copy()
    cells[free] = grass
    return out, cells
