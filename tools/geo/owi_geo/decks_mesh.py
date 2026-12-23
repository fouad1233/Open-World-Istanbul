"""Plan polygon -> conforming mesh cut along the 4 m terrain cells, so tile borders and deck edges fit exactly."""
from __future__ import annotations

from dataclasses import dataclass

import mapbox_earcut as earcut
import numpy as np
import shapely

from .config import TILE
from .dem import STEP, Grid

_SNAP = 64.0  # the tile format stores plan positions in 1/64 m


@dataclass
class Mesh:
    xz: np.ndarray  # (n, 2)
    tri: np.ndarray  # (m, 3), upper side visible
    tile: np.ndarray  # (m, 2) tile of each triangle
    rim: np.ndarray  # (k, 2) outer edges, outside on the right


def triangulate(poly: shapely.Geometry, grid: Grid) -> Mesh | None:
    x0, z0, x1, z1 = grid.bounds
    poly = shapely.intersection(poly, shapely.box(x0 + STEP, z0 + STEP, x1 - STEP, z1 - STEP))
    if poly.is_empty or poly.area < 0.5:
        return None
    b = poly.bounds
    i = np.arange(np.floor(b[0] / STEP), np.ceil(b[2] / STEP))
    j = np.arange(np.floor(b[1] / STEP), np.ceil(b[3] / STEP))
    shapely.prepare(poly)
    # Long diagonal bridges have huge boxes: look at coarse blocks first.
    block = 16
    bi, bj = np.meshgrid(np.unique(i // block), np.unique(j // block))
    bi, bj = bi.ravel(), bj.ravel()
    hit = shapely.intersects(poly, shapely.box(bi * block * STEP, bj * block * STEP, (bi + 1) * block * STEP, (bj + 1) * block * STEP))
    k = np.arange(block)
    ci = (bi[hit][:, None, None] * block + k[None, None, :]).repeat(block, axis=1).ravel()
    cj = (bj[hit][:, None, None] * block + k[None, :, None]).repeat(block, axis=2).ravel()
    cells = shapely.box(ci * STEP, cj * STEP, (ci + 1) * STEP, (cj + 1) * STEP)
    full = shapely.contains_properly(poly, cells)
    part = ~full & shapely.intersects(poly, cells)

    corners = np.stack([np.stack([ci, cj], 1), np.stack([ci, cj + 1], 1), np.stack([ci + 1, cj + 1], 1), np.stack([ci + 1, cj], 1)], 1)[full] * STEP
    points = [corners.reshape(-1, 2)]
    quads = np.arange(len(corners) * 4).reshape(-1, 4)
    tris = [quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]]
    where = [np.stack([ci, cj], 1)[full]] * 2
    offset = len(corners) * 4
    for piece, a, c in zip(shapely.intersection(poly, cells[part]), ci[part], cj[part]):
        for g in shapely.get_parts(piece):
            if g.geom_type != "Polygon" or g.area < 0.01:
                continue
            rings = [np.asarray(r.coords)[:-1] for r in (g.exterior, *g.interiors)]
            flat = np.concatenate(rings)
            t = earcut.triangulate_float64(flat, np.cumsum([len(r) for r in rings]).astype(np.uint32)).reshape(-1, 3).astype(np.int64)
            points.append(flat), tris.append(t + offset), where.append(np.tile([[a, c]], (len(t), 1)))
            offset += len(flat)
    xz = np.round(np.concatenate(points) * _SNAP) / _SNAP
    tri, where = np.concatenate(tris), np.concatenate(where)
    xz, weld = np.unique(xz, axis=0, return_inverse=True)
    tri = weld.reshape(-1)[tri]
    a, b, c = xz[tri[:, 0]], xz[tri[:, 1]], xz[tri[:, 2]]
    up = (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]) - (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1])
    tri[up < 0] = tri[up < 0][:, [0, 2, 1]]
    keep = np.abs(up) > 1e-3
    tri, where = tri[keep], where[keep]
    if not len(tri):
        return None
    edge = tri[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2)
    n = len(xz)
    key, twin = edge[:, 0] * n + edge[:, 1], edge[:, 1] * n + edge[:, 0]
    rim = edge[~np.isin(key, twin)]
    return Mesh(xz, tri, np.floor(where * STEP / TILE).astype(np.int64), rim)


def split_by_tile(mesh: Mesh, y: np.ndarray, parapet: np.ndarray) -> list[tuple[tuple[int, int], np.ndarray, np.ndarray, np.ndarray]]:
    """(tile, positions x y z, indices, parapet edges) for every tile the mesh touches. `parapet` selects rows of mesh.rim."""
    out = []
    lookup = {(int(a), int(b)) for a, b in mesh.rim[parapet]}
    for tile in np.unique(mesh.tile, axis=0):
        tri = mesh.tri[(mesh.tile == tile).all(axis=1)]
        used, local = np.unique(tri, return_inverse=True)
        local = local.reshape(-1, 3)
        pos = np.column_stack([mesh.xz[used, 0], y[used], mesh.xz[used, 1]]).astype(np.float64)
        edge, own = tri[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2), local[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2)
        wall = own[[(int(a), int(b)) in lookup for a, b in edge]] if lookup else np.empty((0, 2), np.int64)
        out.append(((int(tile[0]), int(tile[1])), pos, local.astype(np.uint32), wall.astype(np.uint32).reshape(-1, 2)))
    return out
