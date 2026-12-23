"""The 1 m class raster of a tile."""
from __future__ import annotations

import numpy as np
import shapely
from scipy import ndimage

from . import surf_safe as safe
from .surf_fill import fill
from .surf_land import HOUSE, POND, SEA, G
from .surf_lines import noise
from .surf_net import RANK


def patches(x0: float, z0: float, n: int, cell: int, seed: int) -> np.ndarray:
    """Soft repeatable noise 0..1 with spots of about `cell` metres."""
    k = n // cell + 2
    i, j = np.arange(k) + round(x0 / cell), np.arange(k) + round(z0 / cell)
    v = noise(np.tile(i, (k, 1)), np.tile(j[:, None], (1, k)), seed)
    t = (np.arange(n) + 0.5) / cell
    a = t.astype(int)
    f = t - a
    f = f * f * (3 - 2 * f)
    v = v[:, a] * (1 - f) + v[:, a + 1] * f
    return v[a] * (1 - f)[:, None] + v[a + 1] * f[:, None]


def unmapped(ground, size: int) -> np.ndarray:
    """
    What probably lies where the map says nothing: concrete in the dense old quarters, gardens between free-standing
    blocks, grass and scrub where nobody lives.
    """
    m = 40
    houses = fill(ground.houses, ground.x0 - m, ground.z0 - m, size + 2 * m)
    dense = ndimage.uniform_filter(ndimage.uniform_filter(houses.astype(np.float32), 41), 41)[m:-m, m:-m]
    # Streets of houses that nobody has drawn yet are still a town.
    net, w = ground.scene.net, ground.ways
    w = w[net.street[w] & (net.cls[w] >= RANK["tertiary"]) & (net.cls[w] <= RANK["living"])]
    town = fill(safe.buffer(ground._line(w), 45.0, quad_segs=2), ground.x0, ground.z0, size)
    spots = patches(ground.x0, ground.z0, size, 12, 1)
    # Promenades are paved, and so is the ground right at the walls.
    shore = fill(safe.buffer(safe.union_all(ground.sea), 30.0, quad_segs=2), ground.x0, ground.z0, size) if len(ground.sea) else np.zeros((size, size), bool)
    apron = ndimage.maximum_filter(houses, 5)[m:-m, m:-m]
    out = np.full((size, size), G["yard"], np.uint8)
    out[(spots < np.minimum(1.05 - 2.3 * dense, 25 * dense)) & ~apron & ~shore] = G["garden"]
    empty = (dense < 0.004 + 0.012 * spots) & ~town
    out[empty] = G["grass"]
    out[empty & (dense < 0.001) & (patches(ground.x0, ground.z0, size, 32, 2) > 0.45)] = G["scrub"]
    return out


def ground_cells(ground, surfaces: list, size: int) -> np.ndarray:
    """The class of every cell of a tile: land use from large to small, coast, crisp surfaces, houses."""
    sc, x0, z0 = ground.scene, ground.x0, ground.z0
    blank = 255
    out = np.full((size, size), blank, np.uint8)
    k = sc.land.tree.query(ground.tile, predicate="intersects")
    for i in k[np.argsort(-sc.land.size[k], kind="stable")]:
        out[fill(sc.land.poly[i], x0, z0, size)] = sc.land.cls[i]
    sea = fill(ground.mask.get(SEA, []), x0, z0, size)
    if sea.any():
        near = fill(safe.buffer(safe.union_all(ground.sea), 5.0, quad_segs=2), x0, z0, size)
        cell = sc.built.CELL
        wild = ~np.kron(sc.built.tile(x0, z0, size), np.ones((cell, cell), bool))
        out[near & wild & (out == blank)] = G["rock"]
        out[sea] = G["sea"]
    if len(ground.fast):
        # Beside and between fast roads grows grass, except next to houses.
        verge = fill(safe.buffer(ground._line(ground.fast), sc.net.half[ground.fast] + 14.0, quad_segs=2), x0, z0, size) & (out == blank)
        if len(ground.houses):
            verge &= ~fill(safe.buffer(ground.houses, 6.0, quad_segs=1), x0, z0, size)
        out[verge] = G["grass"]
    rest = out == blank
    if rest.any():
        out[rest] = unmapped(ground, size)[rest]
    out[fill(ground.mask.get(POND, []), x0, z0, size)] = G["water"]
    out[fill(ground.mask.get(HOUSE, []), x0, z0, size)] = G["building"]
    kinds = np.array([c for c, _ in surfaces])
    polys = np.array([p for _, p in surfaces], dtype=object)
    for c in np.unique(kinds):
        out[fill(polys[kinds == c], x0, z0, size)] = c
    return out
