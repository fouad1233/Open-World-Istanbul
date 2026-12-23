"""Places the map knows to be level: pitches, squares, car parks, ponds. Applied to the bare earth before the roads."""
from __future__ import annotations

import numpy as np
import shapely
from rasterio.features import rasterize
from scipy.ndimage import distance_transform_edt

from .dem import STEP, Grid

# (key, value) -> greatest slope that may remain
_LEVEL = {
    ("leisure", "pitch"): 0.006, ("leisure", "track"): 0.004, ("leisure", "stadium"): 0.01, ("leisure", "playground"): 0.03,
    ("highway", "pedestrian"): 0.06, ("place", "square"): 0.05, ("amenity", "parking"): 0.045, ("amenity", "marketplace"): 0.05,
    ("amenity", "bus_station"): 0.03, ("amenity", "fuel"): 0.03, ("railway", "platform"): 0.02, ("aeroway", "apron"): 0.012,
    ("aeroway", "helipad"): 0.01, ("amenity", "school"): 0.09,
}
_SOFT = {("amenity", "school")}  # only calmed down, not made a plane


def _window(p, grid: Grid, margin: float) -> tuple[slice, slice, Grid] | None:
    x0, z0, x1, z1 = p.bounds
    i0, i1 = int((x0 - margin - grid.x0) // STEP), int((x1 + margin - grid.x0) // STEP) + 2
    j0, j1 = int((z0 - margin - grid.z0) // STEP), int((z1 + margin - grid.z0) // STEP) + 2
    i0, j0, i1, j1 = max(i0, 0), max(j0, 0), min(i1, grid.nx), min(j1, grid.nz)
    if i1 - i0 < 3 or j1 - j0 < 3:
        return None
    return slice(j0, j1), slice(i0, i1), Grid(grid.x0 + i0 * STEP, grid.z0 + j0 * STEP, i1 - i0, j1 - j0)


def _inside(p, g: Grid) -> np.ndarray:
    return rasterize([(p, 1)], out_shape=g.shape, transform=g.transform, fill=0, dtype="uint8").astype(bool)


def level_places(h: np.ndarray, areas: list[dict], grid: Grid) -> int:
    """Fits a plane to each level place, limits its slope and blends it into the surroundings. Works in place."""
    todo = [(a["poly"], _LEVEL[(a["key"], a["value"])], (a["key"], a["value"]) in _SOFT) for a in areas if (a["key"], a["value"]) in _LEVEL]
    todo = [t for t in todo if 60 < t[0].area < 400_000]
    done = 0
    for p, limit, soft in sorted(todo, key=lambda t: -t[0].area):  # small places have the last word
        w = _window(p, grid, 24)
        if w is None:
            continue
        rows, cols, g = w
        m = _inside(p.buffer(1.5), g)
        if m.sum() < 4:
            continue
        part = h[rows, cols]
        if (part[m] < 0.9).mean() > 0.3:
            continue
        jj, ii = np.nonzero(m)
        x, z = ii * STEP, jj * STEP
        a = np.column_stack([x - x.mean(), z - z.mean(), np.ones(len(x))])
        c = np.linalg.lstsq(a, part[m], rcond=None)[0]
        slope = float(np.hypot(c[0], c[1]))
        if slope > limit * 2.5:
            continue  # the outline runs over a hillside: this is not one level place
        k = min(1.0, limit / max(slope, 1e-9))
        jj, ii = np.mgrid[: g.nz, : g.nx]
        plane = c[2] + (c[0] * (ii * STEP - x.mean()) + c[1] * (jj * STEP - z.mean())) * k
        out, near = distance_transform_edt(~m, sampling=STEP, return_indices=True)
        fix = (plane - part) * (0.6 if soft else 1.0)
        # Large terraced places are only calmed: a full plane would end in cliffs.
        fix *= min(1.0, 2.5 / max(float(np.abs(fix[m]).max()), 1e-6))
        fade = np.clip(1 - out / 20, 0, 1)
        h[rows, cols] = part + fix[near[0], near[1]] * fade * fade * (3 - 2 * fade)
        done += 1
    return done


def waters(h: np.ndarray, areas: list[dict], raw_level, sea: list, grid: Grid) -> tuple[list[dict], list]:
    """
    Ponds, lakes and streams with their water level: [{osm, poly, level}], and those at sea level, which join the sea.
    A stream that falls more than 1.5 m is cut into short reaches, each with its own level.
    """
    lagoons, inland = [], []
    sea_tree = shapely.STRtree(sea)
    seen: set[tuple] = set()
    x0, z0, x1, z1 = grid.bounds
    frame = shapely.box(x0, z0, x1, z1)
    for a in areas:
        p = a["poly"]
        if not a["water"] or a["value"] in ("dam", "water_point", "swimming_area") or tuple(np.round(p.bounds, 1)) in seen:
            continue
        seen.add(tuple(np.round(p.bounds, 1)))
        if not p.intersects(frame) or len(sea_tree.query(p.representative_point(), predicate="within")):
            continue
        osm = int(a["id"][1:])
        ring = shapely.get_coordinates(shapely.segmentize(shapely.intersection(p, frame).boundary, 12.0))
        if len(ring) < 3:
            continue
        rim = grid.sample(h, *ring.T)
        if p.area > 4000 and raw_level(p) < 0.7 or np.percentile(rim, 30) < 1.3 and p.area > 400:
            lagoons.append(p)
            inland.append(dict(osm=osm, poly=p, level=0.0))
            continue
        if p.area > 400 and np.percentile(rim, 90) - np.percentile(rim, 10) > 1.5 and p.length > 5 * np.sqrt(p.area):
            size = 64.0
            b = p.bounds
            i, j = np.meshgrid(np.arange(b[0] // size, b[2] // size + 1), np.arange(b[1] // size, b[3] // size + 1))
            cells = shapely.box(i * size, j * size, (i + 1) * size, (j + 1) * size).ravel()
            cells = cells[shapely.intersects(p, cells)]
            parts = [g for c in cells for g in shapely.get_parts(shapely.intersection(p, c)) if g.geom_type == "Polygon" and g.area > 1]
        else:
            parts = [p]
        for q in parts:
            near = grid.sample(h, *shapely.get_coordinates(shapely.segmentize(q.exterior, 8.0)).T)
            level = float(np.percentile(near, 15 if p.area > 60 else 50)) - (0.4 if p.area > 60 else -0.1)
            inland.append(dict(osm=osm, poly=q, level=round(level, 2)))
    return inland, lagoons


def dig_ponds(h: np.ndarray, inland: list[dict], grid: Grid) -> None:
    """Bed below the water level, banks just above it."""
    for w in inland:
        if w["level"] <= 0 or w["poly"].area < 60:
            continue
        win = _window(w["poly"], grid, 24)
        if win is None:
            continue
        rows, cols, g = win
        m = _inside(w["poly"], g)
        if not m.any():
            continue
        part, level = h[rows, cols], w["level"]
        depth = 0.7 + np.minimum((distance_transform_edt(m, sampling=STEP) - STEP) * 0.18, 9.0)
        out = distance_transform_edt(~m, sampling=STEP)
        bank = np.clip(1 - (out - 6) / 14, 0, 1)
        lifted = np.maximum(part, level + 0.35)
        h[rows, cols] = np.where(m, np.minimum(part, level - depth), part + (lifted - part) * bank)
