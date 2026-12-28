"""
Open land: what lies between the houses of a loose suburb where the map says nothing. In the old city that ground is paved
from wall to wall, out here only next to the houses; the rest is rough: grass, scrub, patches of bare earth.
Only for worlds whose world.json has `openLand`. Surfaces, trees, coast and heights go by the raster from before.
"""
from __future__ import annotations

import numpy as np
from scipy import ndimage

from .config import PACK
from .surf_fill import fill
from .surf_land import G
from .surf_lines import noise

# {"except": ["w1", "r2"]}: areas of the map that keep their ground, for example a district that is finished.
OPEN_LAND: dict | None = PACK.get("openLand")
_LEAST, _MORE = 0.045, 0.07  # blurred share of houses from which on the ground is paved, and how much a soft noise adds
_REACH = {"yard": 10.0, "industrial": 20.0}  # metres of the blur: a long wall keeps 12-17 m of paving, a hut 7-10 m, a factory hall 25-34 m
_POCKET, _HOUSES_NEAR = 6.0, 0.004  # ground too narrow for a disc of this radius stays paved unless houses are far
_SMALL = 15_000.0  # square metres: courts of schools, mosques and stations below this are paved whatever lies on them


def patches(xs: np.ndarray, zs: np.ndarray, cell: float, seed: int) -> np.ndarray:
    """Soft repeatable noise 0..1 with spots of about `cell` metres at the columns `xs` and rows `zs`, the same for tiles and far city."""

    def axis(v: np.ndarray) -> tuple[int, np.ndarray, np.ndarray, int]:
        t = np.asarray(v, float) / cell
        first = int(np.floor(t[0]))
        a = np.floor(t).astype(int) - first
        f = t - first - a
        return first, a, f * f * (3 - 2 * f), int(a[-1]) + 2

    (i0, a, f, w), (j0, b, g, h) = axis(xs), axis(zs)
    v = noise(np.tile(np.arange(w) + i0, (h, 1)), np.tile((np.arange(h) + j0)[:, None], (1, w)), seed)
    v = v[:, a] * (1 - f) + v[:, a + 1] * f
    return v[b] * (1 - g)[:, None] + v[b + 1] * g[:, None]


def paved(houses: np.ndarray, free: np.ndarray, spots: np.ndarray, reach: float, cell: float = 1.0) -> np.ndarray:
    """
    Which ground stays paved. `houses` = share of every cell that is built on, `free` = neither house nor street, `spots` =
    noise that bends the border; cells of `cell` metres.
    """
    blur = ndimage.gaussian_filter(houses.astype(np.float32), reach / cell, truncate=3.0)
    near = blur > _LEAST + _MORE * spots
    rest = free & ~near
    r = _POCKET / cell
    if r >= 2:  # a coarse raster knows no pockets
        inside = ndimage.distance_transform_edt(np.pad(rest, 1, constant_values=True))[1:-1, 1:-1] > r
        rest &= ndimage.distance_transform_edt(~inside) <= r + 0.5
        near |= ~rest & (blur > _HOUSES_NEAR)
    return near


def rough(xs: np.ndarray, zs: np.ndarray) -> np.ndarray:
    """Classes of open land: mostly grass, thickets, some bare earth. Large spots, because every border costs bytes in each row."""
    wide, small = patches(xs, zs, 110, 41), patches(xs, zs, 38, 42)
    out = np.full((len(zs), len(xs)), G["grass"], np.uint8)
    out[wide * 0.7 + small * 0.3 > 0.6] = G["scrub"]
    out[small - 0.25 * wide > 0.66] = G["dirt"]
    return out


def open_land(ground, cells: np.ndarray, size: int, margin: int = 64) -> np.ndarray:
    """The class raster of a tile with rough land in the place of paving far from every house. Looks `margin` metres over the border, so that neighbours agree."""
    hard = {name: cells == G[name] for name in _REACH}
    if not any(h.any() for h in hard.values()):
        return cells
    sc, x0, z0, n = ground.scene, ground.x0, ground.z0, size + 2 * margin
    frame = (x0 - margin, z0 - margin, n)
    view = (x0 - margin, z0 - margin, x0 + size + margin, z0 + size + margin)
    houses = fill(sc.houses[sc.houses_in(*view)], *frame)
    free = ~houses & ~fill(sc.streets_in(*view), *frame)
    land = sc.land
    kept = [land.poly[i] for i in land.tree.query(ground.tile, predicate="intersects") if land.id[i] in OPEN_LAND.get("except", ()) or land.cls[i] == G["yard"] and land.size[i] < _SMALL]
    keep = fill(kept, x0, z0, size)
    middle = np.arange(n) + 0.5
    spots = patches(frame[0] + middle, frame[1] + middle, 18, 43)
    inner = slice(margin, margin + size)
    out = cells.copy()
    wild = rough(x0 + middle[:size], z0 + middle[:size])
    for name, here in hard.items():
        if here.any():
            go = here & ~keep & ~paved(houses, free, spots, _REACH[name])[inner, inner]
            out[go] = wild[go]
    return out
