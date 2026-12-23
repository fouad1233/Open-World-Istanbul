"""
Measures finished tiles against what the later steps rely on:

    python -m owi_geo.surf_check                       a sample of 60 tiles spread over the world
    python -m owi_geo.surf_check 41.0369,28.9851,400   every tile of a window

Polygons are valid, inside their tile and never overlap; the class raster agrees with them; every traffic light on a
street of the ground has a stop line near it.
"""
from __future__ import annotations

import argparse
import sys

import numpy as np
import shapely

from . import roads as R
from .config import CACHE, TILE, load, to_local
from .surf_fill import fill
from .surf_land import G, GROUND
from .surf_paint import STOP
from .surf_view import tiles_in

OVERLAP, AREA, STOP_NEAR = 0.05, 0.03, 40.0


def geometry(tx: int, tz: int, t: dict, sums: np.ndarray) -> list[str]:
    bad, name = [], f"{tx}_{tz}"
    polys = np.array([p for _, p in t["surfaces"]], dtype=object)
    kinds = np.array([c for c, _ in t["surfaces"]], int)
    if t["ground"].shape != (TILE, TILE) or t["ground"].dtype != np.uint8 or t["ground"].max() >= len(GROUND):
        bad.append(f"{name}: broken raster")
    if not len(polys):
        return bad
    if not shapely.is_valid(polys).all():
        bad.append(f"{name}: {(~shapely.is_valid(polys)).sum()} invalid polygons")
    b = shapely.bounds(polys)
    if (b[:, 0] < tx * TILE - 1e-6).any() or (b[:, 1] < tz * TILE - 1e-6).any() or (b[:, 2] > (tx + 1) * TILE + 1e-6).any() or (b[:, 3] > (tz + 1) * TILE + 1e-6).any():
        bad.append(f"{name}: polygon outside the tile")
    i, j = shapely.STRtree(polys).query(polys, predicate="intersects")
    m = i < j
    over = shapely.area(shapely.intersection(polys[i[m]], polys[j[m]]))
    if len(over) and over.max() > OVERLAP:
        bad.append(f"{name}: overlap of {over.max():.2f} m2")
    for c in np.unique(kinds):
        sums[c] += shapely.area(polys[kinds == c]).sum(), (t["ground"] == c).sum()
    # Away from their edges, polygons and cells must say the same everywhere.
    for c in np.unique(kinds):
        core = fill(shapely.buffer(polys[kinds == c], -0.75), tx * TILE, tz * TILE, TILE)
        wrong = (t["ground"][core] != c).sum()
        if wrong > 0.002 * max(core.sum(), 500):
            bad.append(f"{name}: {wrong} of {core.sum()} cells inside {GROUND[c]} have another class")
    return bad


def lights(tiles: list, signals: dict, streets: shapely.STRtree) -> tuple[int, list[tuple[float, float]]]:
    """Traffic lights on ground streets, and those without a stop line near them."""
    stops = [p.mean(0) for _, _, t in tiles for c, _, p in t["marks"] + t["deck_marks"] if c == STOP]
    have = {(tx, tz) for tx, tz, _ in tiles}
    inside = [p for p in signals.values() if (int(p[0] // TILE), int(p[1] // TILE)) in have and 45 < p[0] % TILE < TILE - 45 and 45 < p[1] % TILE < TILE - 45]
    if not inside:
        return 0, []
    pts = shapely.points(np.array(inside))
    pts = pts[np.unique(streets.query(pts, predicate="dwithin", distance=0.5)[0])]
    if not stops:
        return len(pts), [(p.x, p.y) for p in pts]
    near = np.unique(shapely.STRtree(shapely.points(np.array(stops))).query(pts, predicate="dwithin", distance=STOP_NEAR)[0])
    return len(pts), [(p.x, p.y) for p in np.delete(pts, near)]


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("window", nargs="?", help="lat,lon,radius_m")
    ap.add_argument("--tiles", type=int, default=60)
    args = ap.parse_args()
    if args.window:
        lat, lon, r = map(float, args.window.split(","))
        x, z = map(float, to_local(lon, lat))
        tiles = list(tiles_in(x - r, z - r, x + r, z + r))
    else:
        names = sorted((CACHE / "surfaces").glob("*.pkl"), key=lambda p: -p.stat().st_size)
        names = names[: args.tiles // 3] + names[args.tiles // 3 :: max(1, len(names) * 3 // (2 * args.tiles))]
        at = [tuple(map(int, p.stem.split("_"))) for p in names]
        tiles = [t for tx, tz in at for t in tiles_in(tx * TILE + 1, tz * TILE + 1, tx * TILE + 2, tz * TILE + 2)]
    sums, bad = np.zeros((len(GROUND), 2)), []
    for tx, tz, t in tiles:
        bad += geometry(tx, tz, t, sums)
    print(f"{'class':12} {'polygons m2':>12} {'cells':>10}  difference")
    for c in np.flatnonzero(sums[:, 0] > 0):
        off = sums[c, 1] / sums[c, 0] - 1
        print(f"{GROUND[c]:12} {sums[c, 0]:12.0f} {sums[c, 1]:10.0f}  {off * 100:+.1f} %")
        # Land use is painted without polygons, so there may be more cells of these classes, never fewer.
        if (abs(off) > AREA if c not in (G["grass"], G["sand"], G["dirt"]) else off < -AREA) and sums[c, 0] > 2000:
            bad.append(f"{GROUND[c]}: raster and polygons differ by {off * 100:.1f} %")
    streets = [r["pts"] for r in load("roads") if R.road_class(r) in R.DRIVABLE and R.road_class(r) != "track" and not r["tunnel"]]
    tree = shapely.STRtree(shapely.linestrings(np.concatenate(streets), indices=np.repeat(np.arange(len(streets)), [len(s) for s in streets])))
    n, dark = lights(tiles, load("signals"), tree)
    print(f"{len(tiles)} tiles, {sum(len(t['surfaces']) for *_, t in tiles)} polygons, {n} traffic lights, {len(dark)} without a stop line")
    bad += [f"traffic light at x {x:.0f}, z {z:.0f} has no stop line" for x, z in dark[:8]]
    print("\n".join(f"  FAIL {b}" for b in bad) or "  all checks passed")
    sys.exit(bool(bad))


if __name__ == "__main__":
    main()
