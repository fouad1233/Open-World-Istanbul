"""
Where a part touches the world it continues (`partOf` in its world.json). What exists there stays as it is, and the new
ground, roads and rails start from it: the frame of a part reaches over the border, and inside the base everything is known.
"""
from __future__ import annotations

from collections import defaultdict

import numpy as np
import shapely

from .columns import read
from .config import BASE_CACHE, BASE_TILES, PUBLIC, TILE, X0, X1, Z0, Z1, load
from .dem import STEP, Grid, Native, grid_over, read_dem
from .profile_net import BRIDGE, TUNNEL

BARE_FADE = 350.0  # metres behind the border in which one estimate of the bare earth passes into the other; the base knows 400 m
STEP_FADE = 60.0  # the same for what is left of a step in the finished ground
_SAME_LINE = 0.6  # metres between two versions of one mapped line
_ROW = TILE // 4 + 3


def frame() -> tuple[int, int, int, int]:
    """x0, z0, x1, z1 of the base."""
    tx0, tx1, tz0, tz1 = BASE_TILES
    return tx0 * TILE, tz0 * TILE, (tx1 + 1) * TILE, (tz1 + 1) * TILE


def outside(x, z, margin: float = 0.0) -> np.ndarray:
    """Metres from the base, 0 inside."""
    x0, z0, x1, z1 = frame()
    dx = np.maximum(np.maximum(x0 - x, np.asarray(x) - x1) - margin, 0)
    dz = np.maximum(np.maximum(z0 - z, np.asarray(z) - z1) - margin, 0)
    return np.hypot(dx, dz)


def _fade(distance: np.ndarray, reach: float) -> np.ndarray:
    """1 at the border, 0 from `reach` on, without a kink."""
    t = np.clip(distance / reach, 0, 1)
    return 1 - t * t * (3 - 2 * t)


def join_bare(native: Native, bare: np.ndarray) -> np.ndarray:
    """Bare earth of the part with that of the base in and next to it. Both use the samples of the same elevation model."""
    old, was = read_dem(grid_over(*frame())), np.load(BASE_CACHE / "dem_bare.npy")
    assert was.shape == old.raw.shape, "dem_bare.npy does not belong to this base"
    i0, j0 = (int(round(v)) for v in ((old.x0 - native.x0) / native.dx, (old.z0 - native.z0) / native.dz))
    (h, w), (oh, ow) = bare.shape, was.shape
    j, i = slice(max(j0, 0), min(j0 + oh, h)), slice(max(i0, 0), min(i0 + ow, w))
    if j.start >= j.stop or i.start >= i.stop:
        return bare
    x, z = native.x0 + np.arange(i.start, i.stop) * native.dx, native.z0 + np.arange(j.start, j.stop) * native.dz
    keep = _fade(outside(x[None, :], z[:, None]), BARE_FADE)
    out = bare.copy()
    out[j, i] = bare[j, i] * (1 - keep) + was[j.start - j0:j.stop - j0, i.start - i0:i.stop - i0] * keep
    return out


def hold(net) -> np.ndarray:
    """Which unknowns of the network the base has already decided; their heights are written into `net.y`."""
    known = defaultdict(list)  # OSM way -> profiles x y z
    near = lambda p: p[:, 0].max() > X0 - 20 and p[:, 0].min() < X1 + 20 and p[:, 2].max() > Z0 - 20 and p[:, 2].min() < Z1 + 20
    graph = load("graph", BASE_CACHE)
    for osm, p in zip(graph["edges"]["osm"].tolist(), graph["pts"]):
        if near(p):
            known[osm].append(p)
    for osm, p in load("rail_profiles", BASE_CACHE).items():
        if near(p):
            known[osm].append(p)
    fixed = np.zeros(net.count, bool)
    inside = outside(*net.pts.T) == 0
    for e, edge in enumerate(net.edges):
        k = np.arange(net.start[e], net.start[e + 1])
        k = k[inside[k]]
        if not len(k):
            continue
        spots, best, y = shapely.points(net.pts[k]), np.full(len(k), _SAME_LINE), np.zeros(len(k))
        for p in known.get(net.ways[edge.way]["id"], ()):
            line = shapely.linestrings(p[:, [0, 2]])
            d = shapely.distance(line, spots)
            hit = d < best
            along = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p[:, [0, 2]], axis=0).T))])
            y[hit] = np.interp(shapely.line_locate_point(line, spots[hit]), along, p[:, 1])
            best = np.minimum(best, d)
        ok = best < _SAME_LINE
        net.y[net.var[k[ok]]] = y[ok]
        fixed[net.var[k[ok]]] = True
    return fixed


def _overlap(grid: Grid) -> tuple[np.ndarray, tuple[slice, slice]]:
    """The finished ground of the base (one node beyond its border included) where the part's grid knows it too, and its place there."""
    x0, z0, _, _ = frame()
    was = np.load(BASE_CACHE / "heights.npy", mmap_mode="r")
    i0, j0 = int((x0 - STEP - grid.x0) / STEP), int((z0 - STEP - grid.z0) / STEP)
    j, i = slice(max(j0, 0), min(j0 + was.shape[0], grid.nz)), slice(max(i0, 0), min(i0 + was.shape[1], grid.nx))
    return np.asarray(was[j.start - j0:j.stop - j0, i.start - i0:i.stop - i0]), (j, i)


def settle(h: np.ndarray, grid: Grid) -> tuple[np.ndarray, np.ndarray]:
    """What must be added to the ground so that it meets that of the base without a step, and the steps found along the border on land."""
    was, (j, i) = _overlap(grid)
    step = was - h[j, i]
    near = int(STEP_FADE // STEP) + 1
    rows, columns = np.arange(max(j.start - near, 0), min(j.stop + near, grid.nz)), np.arange(max(i.start - near, 0), min(i.stop + near, grid.nx))
    cj, ci = np.clip(rows, j.start, j.stop - 1), np.clip(columns, i.start, i.stop - 1)
    away = np.hypot((columns - ci)[None, :] * STEP, (rows - cj)[:, None] * STEP)
    nearest = step[np.ix_(cj - j.start, ci - i.start)]
    out = np.zeros_like(h)
    out[np.ix_(rows, columns)] = nearest * _fade(away, STEP_FADE)
    land = (was[np.ix_(cj - j.start, ci - i.start)] > 0.5) & (away > 0) & (away <= STEP)
    return out, nearest[land]


def follow(net, lift: np.ndarray, grid: Grid) -> None:
    """Roads and rails on the ground behind the border go up and down with it. Bridges and tunnels were solved from their other half."""
    on_ground = np.repeat((net.of("flags") & (BRIDGE | TUNNEL)) == 0, np.diff(net.start))
    d = outside(*net.pts.T)
    k = np.flatnonzero(on_ground & (d > 0) & (d < STEP_FADE + STEP))
    held = np.zeros(net.count, bool)  # where a bridge begins
    held[net.var[~on_ground]] = True
    k = k[~held[net.var[k]]]
    net.y[net.var[k]] = net.y[net.var[k]] + grid.sample(lift, *net.pts[k].T)


def keep(h: np.ndarray, grid: Grid) -> None:
    """Writes the finished ground of the base into the grid."""
    was, at = _overlap(grid)
    h[at] = was


def base_tile(tx: int, tz: int) -> dict[str, np.ndarray] | None:
    """Columns of a finished tile of the base; None = open sea."""
    path = PUBLIC / "tiles" / f"{tx}_{tz}.owt"
    return read(path)[1] if path.exists() else None


def copy_border(heights, moved: dict[str, np.ndarray]) -> int:
    """
    Nodes that a tile of the base shares with the part get exactly its values, the ones on a quay included.
    `heights` = pack_ground.Heights, `moved` = Shore.moved; returns the number of tiles.
    """
    tx0, tx1, tz0, tz1 = BASE_TILES
    count = 0
    for tz in range(max(tz0, Z0 // TILE), min(tz1, Z1 // TILE - 1) + 1):
        for tx in range(max(tx0, X0 // TILE), min(tx1, X1 // TILE - 1) + 1):
            if tx0 < tx < tx1 and tz0 < tz < tz1:
                continue
            c = base_tile(tx, tz)
            if c is None:
                continue
            count += 1
            i0, j0 = (tx * TILE - X0) // 4, (tz * TILE - Z0) // 4
            heights.steps[j0:j0 + _ROW, i0:i0 + _ROW] = np.rint(c["height"].reshape(_ROW, _ROW) / 0.02).astype(np.int32)
            for kind, node, columns in (("near", "e.node", {"move": "e.move", "y": "e.y"}), ("far", "v.node", {"y": "v.y"})):
                j, i = moved[f"{kind}.j"], moved[f"{kind}.i"]
                stay = (i < i0) | (i >= i0 + _ROW) | (j < j0) | (j >= j0 + _ROW)
                n = c.get(node, np.zeros(0, int)).astype(int)
                moved[f"{kind}.j"], moved[f"{kind}.i"] = np.concatenate([j[stay], n // _ROW + j0]), np.concatenate([i[stay], n % _ROW + i0])
                for name, column in columns.items():
                    new = c.get(column, np.zeros(0))
                    moved[f"{kind}.{name}"] = np.concatenate([moved[f"{kind}.{name}"][stay], new.reshape(-1, 2) if name == "move" else new])
    return count
