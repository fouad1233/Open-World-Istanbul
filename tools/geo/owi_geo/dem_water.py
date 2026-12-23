"""Sea, lakes and their beds: where the water is, how deep it gets, and how high the shore stands."""
from __future__ import annotations

import numpy as np
import shapely
from rasterio.features import rasterize
from scipy.ndimage import distance_transform_edt, gaussian_filter, zoom
from shapely.geometry import box
from shapely.ops import polygonize

from .config import to_local
from .dem import STEP, Grid

SHORE = 1.1  # lowest land, metres: quays stand above the waves
EDGE_DEPTH = 1.5  # first sea node

# Parts of the sea with their own depth: (name, greatest depth, distance from the shore where it is reached, lon/lat outline).
_BASINS = [
    ("bosphorus", 68.0, 330.0, [(28.985, 41.004), (29.012, 41.003), (29.045, 41.03), (29.10, 41.07), (29.2, 41.2), (28.95, 41.2), (29.0, 41.06), (28.98, 41.03), (28.982, 41.02)]),
    ("golden_horn", 36.0, 190.0, [(28.982, 41.013), (28.988, 41.024), (28.975, 41.028), (28.955, 41.04), (28.945, 41.034), (28.965, 41.018)]),
    ("upper_golden_horn", 7.0, 120.0, [(28.955, 41.04), (28.945, 41.034), (28.925, 41.045), (28.93, 41.09), (28.98, 41.08), (28.96, 41.05)]),
    ("lagoon", 14.0, 900.0, [(28.70, 40.985), (28.779, 40.985), (28.79, 41.07), (28.70, 41.07)]),
]
_SHELF = 62.0  # Marmara, reached far from the shore
_SHELF_AT = 5200.0


def sea_polygons(coast: list[np.ndarray], grid: Grid, margin: float = 600.0) -> list:
    """
    Faces of the coastline inside the frame that lie on its water side: OSM draws coastlines with the land on the left
    and the water on the right.
    """
    x0, z0, x1, z1 = grid.bounds
    frame = box(x0 - margin, z0 - margin, x1 + margin, z1 + margin)
    lines = [shapely.LineString(c) for c in coast if len(c) > 1]
    lines = [c for c in lines if c.intersects(frame)]
    if not lines:
        return []
    cut = shapely.unary_union(lines).intersection(frame)
    faces = [f for f in polygonize(shapely.unary_union([cut, frame.boundary])) if f.area > 20]
    tree = shapely.STRtree(faces)
    votes = np.zeros(len(faces))
    for c in coast:
        a, b = c[:-1], c[1:]
        d = b - a
        length = np.hypot(d[:, 0], d[:, 1])
        ok = length > 0.5
        a, d, length = a[ok], d[ok], length[ok]
        normal = np.stack([-d[:, 1], d[:, 0]], 1) / length[:, None]
        mid = a + d / 2
        for side in (1.0, -1.0):
            probe = mid + normal * side * 0.3
            pt, face = tree.query(shapely.points(probe), predicate="within")
            np.add.at(votes, face, side * np.minimum(length[pt], 50))
    # z points south, so (-dz, dx) is the right hand side: water.
    return [f for f, v in zip(faces, votes) if v > 0]


def mask(polys: list, grid: Grid) -> np.ndarray:
    if not polys:
        return np.zeros(grid.shape, bool)
    return rasterize(((p, 1) for p in polys), out_shape=grid.shape, transform=grid.transform, fill=0, dtype="uint8").astype(bool)


def sea_bed(sea: np.ndarray, grid: Grid) -> np.ndarray:
    """Depth (positive) at the sea nodes, 0 on land. Shaped by the distance to the shore; there is no free sounding data."""
    # The distance to land needs the world outside the window only near its border; that error is invisible under water.
    distance = distance_transform_edt(sea, sampling=STEP).astype(np.float32)
    coarse = (slice(None, None, 8), slice(None, None, 8))
    d = distance[coarse]
    deepest = np.full(d.shape, _SHELF, np.float32)
    reach = np.full(d.shape, _SHELF_AT, np.float32)
    small = Grid(grid.x0, grid.z0, d.shape[1], d.shape[0])
    for _, depth, at, outline in _BASINS:
        ring = np.array([to_local(lon, lat) for lon, lat in outline])
        ring = (ring - (small.x0, small.z0)) / 8 + (small.x0, small.z0)
        inside = mask([shapely.Polygon(ring)], small)
        deepest[inside], reach[inside] = depth, at
    deepest, reach = gaussian_filter(deepest, 6), gaussian_filter(np.log(reach), 6)
    t = np.clip(d / np.exp(reach), 0, 1)
    bowl = 1 - (1 - t) ** 2.2
    wall = 1 - np.exp(-np.maximum(d - STEP, 0) / 14)  # quays and rock drop to a few metres at once
    depth = EDGE_DEPTH + wall * np.minimum(5.0, deepest * 0.3) + bowl * np.maximum(deepest - 6, 1)
    fine = zoom(depth, 8, order=1)[: grid.nz, : grid.nx]
    fine = np.pad(fine, ((0, grid.nz - fine.shape[0]), (0, grid.nx - fine.shape[1])), mode="edge")
    near = EDGE_DEPTH + (1 - np.exp(-np.maximum(distance - STEP, 0) / 14)) * 5
    # Close to the shore the coarse grid is too blunt: use the exact distance there.
    k = np.clip((distance - 40) / 60, 0, 1)
    return np.where(sea, np.maximum(near * (1 - k) + fine * k, EDGE_DEPTH), 0).astype(np.float32)
