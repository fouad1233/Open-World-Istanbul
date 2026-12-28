"""
Step 2: bare earth, road and rail profiles, carved height grid, bridge decks.

  python tools/geo/terrain.py                              the whole world -> heights.npy graph.pkl decks.pkl rail_profiles.pkl water.pkl
  python tools/geo/terrain.py --window 41.0086,28.9797,900  only the tiles around a place -> .cache/<world>/window/
  python tools/geo/terrain.py --fresh                      do not reuse the cached bare earth
  python tools/geo/terrain.py --bare                       only the ground without roads: for a part that is seen only from afar
  python tools/geo/terrain.py --view 41.0086,28.9797,900   picture of the finished files (needs --out)
"""
from __future__ import annotations

import argparse
import json
import pickle
import time
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import BinaryIO

import numpy as np
import shapely
from rasterio.features import rasterize

from owi_geo import decks as D
from owi_geo import decks_place as place
from owi_geo import dem_land as land
from owi_geo import dem_water as water
from owi_geo import profile_cross, profile_export, profile_net
from owi_geo import roads as R
from owi_geo import seam
from owi_geo.config import BASE_ID, CACHE, REPO, load, to_local
from owi_geo.dem import Grid, bare_earth, bridge_polygons, forest_polygons, read_dem, resample, to_benchmarks, world_grid
from owi_geo.dem_carve import Strips, carve, press
from owi_geo.decks_mesh import split_by_tile
from owi_geo.decks_share import share
from owi_geo.dem_report import report, view
from owi_geo.profile_net import BRIDGE, TUNNEL, Net
from owi_geo.profile_solve import Solver

_started = time.time()


def say(text: str) -> None:
    print(f"{time.time() - _started:6.1f} s  {text}", flush=True)


@contextmanager
def _replaced(path: Path) -> Iterator[BinaryIO]:
    """Writes beside the file and swaps at the end: other steps may be reading the old one."""
    part = path.with_name(path.name + ".part")
    with open(part, "wb") as f:
        yield f
    part.replace(path)


def ground_before_roads(grid: Grid, fresh: bool) -> tuple[np.ndarray, np.ndarray, list[dict]]:
    """Height grid without any road, sea mask, inland waters."""
    areas = load("areas")
    world = world_grid()
    sea = water.sea_polygons(load("coast"), world)
    native = read_dem(world)

    def raw_level(p) -> float:
        x, z = shapely.get_coordinates(p.representative_point())[0]
        j, i = int(round((z - native.z0) / native.dz)), int(round((x - native.x0) / native.dx))
        return float(np.median(native.raw[max(j - 1, 0):j + 2, max(i - 1, 0):i + 2]))

    path = CACHE / "dem_bare.npy"  # always the whole world, so that a window shows exactly the same ground
    if path.exists() and not fresh and np.load(path, mmap_mode="r").shape == native.raw.shape:
        bare = np.load(path)
    else:
        roads = [r for r in load("roads") if r["bridge"]]
        bare, facts = bare_earth(native, load("buildings"), forest_polygons(areas), bridge_polygons(roads, load("rails"), areas), sea)
        if BASE_ID:
            bare = seam.join_bare(native, bare)
        np.save(path, bare)
        say(f"bare earth, share of the building height in the DEM {facts['share']:.2f}")
    h = resample(native, bare, grid)
    to_benchmarks(h, grid)
    inland, lagoons = land.waters(h, areas, raw_level, sea, grid)
    wet = water.mask(sea + lagoons, grid)
    h = np.where(wet, 0, np.maximum(h, water.SHORE)).astype(np.float32)
    count = land.level_places(h, areas, grid)
    land.dig_ponds(h, inland, grid)
    h = np.maximum(h, water.SHORE, out=h)
    bed = water.sea_bed(wet, grid)
    say(f"{count} level places, {len(inland)} pieces of inland water, {wet.mean():.0%} sea")
    return np.where(wet, -bed, h).astype(np.float32), wet, inland


def strips(net: Net, pick: np.ndarray, rank: float, blend: float = 15.0, ground: tuple[Grid, np.ndarray] | None = None) -> Strips:
    """Carving input for the chosen segments. With the ground given, small corrections get a narrow blend, which halves the work."""
    k, e = net.seg[pick], net.seg_edge[pick]
    y = net.y[net.var]
    flags = net.of("flags")
    lifted = np.zeros(net.count, bool)  # nodes where a bridge starts
    for i in np.flatnonzero((flags & BRIDGE) > 0):
        lifted[[net.edges[i].a, net.edges[i].b]] = True
    cut = lifted[net.var[k]] * 1 + lifted[net.var[k + 1]] * 2
    half, wide = net.of("half")[e], np.full(len(k), blend)
    if ground:
        grid, h = ground
        d = net.pts[k + 1] - net.pts[k]
        across = np.stack([-d[:, 1], d[:, 0]], 1) / np.maximum(np.hypot(*d.T), 1e-6)[:, None]
        fix = np.max([np.abs(grid.sample(h, *(net.pts[at] + across * o[:, None]).T) - y[at]) for at in (k, k + 1) for o in (half + 7, -half - 7, half * 0)], axis=0)
        wide = np.clip(2.6 * fix, min(8.0, blend), blend)
    return Strips(net.pts[k], net.pts[k + 1], y[k], y[k + 1], half, np.full(len(k), rank), wide, cut)


def settle_walks(net: Net, solver: Solver, h: np.ndarray, grid: Grid, drive: np.ndarray, parts: list[D.Ribbon], known: np.ndarray) -> None:
    """Second round: footways, stairs and paths on top of the finished streets."""
    solver.ground = grid.sample(h, net.pts[:, 0], net.pts[:, 1])
    # Footways on the side of a road bridge lie on its deck.
    flags = net.of("flags")
    side = np.repeat(~drive & ((flags & BRIDGE) > 0), np.diff(net.start))
    spots = np.flatnonzero(side)
    if parts and len(spots):
        tree = shapely.STRtree([p.poly for p in parts])
        p, r = tree.query(shapely.points(net.pts[spots]), predicate="dwithin", distance=4.0)
        layer = net.of("layer")
        owner = np.searchsorted(net.start, spots, "right") - 1
        for part in np.unique(r):
            own = spots[p[r == part]][layer[owner[p[r == part]]] == layer[parts[part].edge]]
            if len(own):
                solver.ground[own] = D.ribbon_level([parts[part]], net.pts[own])
                solver.tight[own] = True
    fixed = known.copy()
    fixed[net.var[np.repeat(drive, np.diff(net.start))]] = True
    moved = solver.solve(~drive, fixed, rounds=14)
    say("footways solved, changes " + " ".join(f"{m:.1f}" for m in moved))
    # Stairs and short ramps that climb to a footbridge stand free: they become part of the bridge. Long paths run on a bank.
    length = np.bincount(net.seg_edge, np.hypot(*(net.pts[net.seg + 1] - net.pts[net.seg]).T), len(net.edges))
    ramp = (length < 45) | (net.of("cls") == R.CLASS_INDEX["steps"])
    high = np.maximum.reduceat(net.y[net.var] - solver.ground, net.start[:-1])
    on_bridge = {n for e in net.edges if e.flags & BRIDGE and not e.drive for n in (e.a, e.b)}
    grown = True
    while grown:
        grown = False
        for i in np.flatnonzero((high > 0.9) & ~drive & ramp):
            e = net.edges[i]
            if not e.flags & (BRIDGE | TUNNEL) and (e.a in on_bridge or e.b in on_bridge):
                e.flags |= BRIDGE
                e.layer = max(e.layer, 1)
                on_bridge.update((e.a, e.b))
                grown = True


def shape_ground(h0: np.ndarray, wet: np.ndarray, net: Net, grid: Grid, h1: np.ndarray, drive: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Final height grid before the decks, and the same without the open cuts (the level of the lids)."""
    flags, under, half = net.of("flags"), net.of("underpass"), net.of("half")
    e = net.seg_edge
    y = net.y[net.var]
    surface = (flags[e] & (BRIDGE | TUNNEL)) == 0
    middle = (net.pts[net.seg] + net.pts[net.seg + 1]) / 2
    level = (y[net.seg] + y[net.seg + 1]) / 2
    off = np.abs(grid.sample(h1, middle[:, 0], middle[:, 1]) - level)
    # Stairs that go down to a metro station are objects, not a crater; paths that climb to a bridge get a bank.
    steps = net.of("cls")[e] == R.CLASS_INDEX["steps"]
    before = grid.sample(h1, middle[:, 0], middle[:, 1])
    off = (off > 0.04) & ((off < 1.3) | (level > before) & (off < 7) & ~steps)
    dry = grid.sample(h0, middle[:, 0], middle[:, 1]) > 0.2
    # Tracks that dive into the tunnel under the Bosphorus must not open a hole below sea level.
    cars = surface & drive[e] & ~(net.of("rail")[e] & (level < 0.5))
    walks = surface & ~drive[e] & off & dry
    everything = strips(net, cars, 1.0, ground=(grid, h0)).join(strips(net, walks, 0.12, 8.0))
    h2 = carve(h0, grid, everything)

    low = np.flatnonzero(under)
    top = h2
    if len(low):
        # Nodes within 18 m of an underpass, along the road.
        mouth = np.zeros(net.count, bool)
        for i in low:
            mouth[[net.edges[i].a, net.edges[i].b]] = True
        first, last = net.start[:-1], net.start[1:] - 1
        at_mouth = (mouth[net.var[first]] | mouth[net.var[last]])[e]
        ends = np.array([(q.a, q.b) for q in net.edges])[e]
        reach = np.full(len(e), np.inf)
        for c in range(2):
            d = np.hypot(*(middle - net.xz[ends[:, c]]).T)
            reach = np.where(mouth[ends[:, c]], np.minimum(reach, d), reach)
        bare = grid.sample(h0, middle[:, 0], middle[:, 1])
        sunk = level < bare - 1.2
        spots = np.concatenate([net.pts[net.start[i]:net.start[i + 1]] for i in low])
        spots = np.concatenate([spots + (dx, dz) for dx in (-30, 30) for dz in (-30, 30)])
        top = carve(h0, grid, strips(net, cars & ~(at_mouth & sunk), 1.0).join(strips(net, walks, 0.12, 8.0)), near=spots)
        cut = under[e] | cars & at_mouth & sunk & (reach < 18)
        # Streets beside the cut hold their level; only those that cross on the lid give way.
        lines = shapely.linestrings(np.stack([net.pts[net.seg], net.pts[net.seg + 1]], 1))
        tree = shapely.STRtree(lines[cut])
        others = np.flatnonzero(cars & ~cut)
        near = np.unique(tree.query(lines[others], predicate="dwithin", distance=30.0)[0])
        below = np.flatnonzero(under[e])
        tunnel = shapely.STRtree(shapely.buffer(lines[below], half[e[below]] + 0.8))
        over = np.unique(tunnel.query(lines[others], predicate="intersects")[0])
        hold = np.zeros(len(e), bool)
        hold[others[np.setdiff1d(near, over)]] = True
        h2 = carve(h2, grid, strips(net, cut | hold, 1.0, 4.5))

    # The sea stays the sea, except right under a road whose mapped line runs over the edge of the quay.
    shore = np.flatnonzero(cars & (np.abs(grid.sample(wet.astype(np.float32), middle[:, 0], middle[:, 1]) - 0.0) > 0.01))
    lines = shapely.linestrings(np.stack([net.pts[net.seg[shore]], net.pts[net.seg[shore] + 1]], 1))
    held = rasterize(((g, 1) for g in shapely.buffer(lines, half[e[shore]] + 1.5)), out_shape=grid.shape, transform=grid.transform, fill=0, dtype="uint8").astype(bool) if len(shore) else np.zeros(grid.shape, bool)
    water_now = wet & ~held
    say(f"{press(h2, grid, strips(net, cars | under[e], 1.0))} pieces of road cleared of higher ground beside them")
    return np.where(water_now, h0, h2), np.where(water_now, h0, top)


def make_decks(net: Net, crossings, areas: list[dict], h: np.ndarray, top: np.ndarray, grid: Grid, ground_table: list[dict]) -> tuple[np.ndarray, list[dict], list[D.Deck]]:
    """Decks with heights, parapets and piers; the terrain below them is lowered so that it never comes through."""
    solid = share(net, D.group(net, D.ribbons(net, D.bridge_edges(net, np.ones(len(net.edges), bool)), 0.5, lambda xz: grid.sample(h, *xz.T))))
    covers, floors = D.lids(net, crossings)
    piers = D.pier_decks(areas, h, grid)

    def meshed(decks: list[D.Deck]) -> list[D.Deck]:
        D.build_meshes(decks, grid)
        return [d for d in decks if d.mesh is not None]

    every = meshed(solid + covers + floors + piers)
    h = place.lay(every, h, top, grid)
    ledges = meshed(share(net, D.terraces(net, h, grid, every)))
    place.lay(ledges, h, top, grid)
    every += ledges
    say(f"{len(solid)} bridge decks, {len(covers)} lids, {len(piers)} piers in the sea, {len(ledges)} terraces")
    walls = place.parapets(every, h, grid)
    place.stand(net, [d for d in every if d.role == "span"], h, grid)
    out = []
    for d, w in zip(every, walls):
        ground = D.ground_index(d.ground, ground_table)
        posts = d.piers if d.piers is not None else np.empty((0, 5))
        for tile, pos, idx, wall in split_by_tile(d.mesh, d.y, w):
            own = posts[(np.floor(posts[:, 0] / 512) == tile[0]) & (np.floor(posts[:, 1] / 512) == tile[1])]
            out.append(dict(tile=tile, kind=D.KIND[d.kind], osm=d.osm, ground=ground, thickness=d.thickness, positions=pos, indices=idx, parapets=wall, piers=own))
    return h, out, every


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--window", help="lat,lon,radius in metres")
    ap.add_argument("--out", type=Path)
    ap.add_argument("--fresh", action="store_true")
    ap.add_argument("--bare", action="store_true")
    ap.add_argument("--view", help="lat,lon,radius: draw the finished files instead of computing")
    args = ap.parse_args()
    spot = args.window or args.view
    window = None
    if spot:
        lat, lon, radius = (float(v) for v in spot.split(","))
        window = (*(float(v) for v in to_local(lon, lat)), radius)
    if args.view:
        return view(args.out or CACHE, window)
    out = args.out or (CACHE / "window" if window else CACHE)
    out.mkdir(parents=True, exist_ok=True)

    grid = world_grid(window)
    h0, wet, inland = ground_before_roads(grid, args.fresh)
    if args.bare:
        with _replaced(out / "heights.npy") as f:
            np.save(f, h0)
        return say(f"written to {out}, without roads")
    net = profile_net.build(load("roads"), load("rails"), load("signals"), grid, seam.frame() if BASE_ID else None)
    crossings = profile_cross.find(net)
    say(f"{len(net.edges)} edges, {len(net.pts)} points, {len(crossings.gap)} crossings")
    drive = net.of("drive")
    solver = Solver(net, grid.sample(h0, net.pts[:, 0], net.pts[:, 1]), crossings, profile_cross.ties(net))
    known = seam.hold(net) if BASE_ID else np.zeros(net.count, bool)
    if BASE_ID:
        say(f"{known.sum():,} heights of roads and rails taken from {BASE_ID}")
    moved = solver.solve(drive, known)
    say("streets and rails solved, changes " + " ".join(f"{m:.1f}" for m in moved))
    flags = net.of("flags")
    h1 = carve(h0, grid, strips(net, drive[net.seg_edge] & ((flags[net.seg_edge] & (BRIDGE | TUNNEL)) == 0), 1.0, ground=(grid, h0)))
    settle_walks(net, solver, h1, grid, drive, D.ribbons(net, D.bridge_edges(net, drive), 0.5), known)
    h, top = shape_ground(h0, wet, net, grid, h1, drive)
    del h1
    say("streets worked into the ground")
    if BASE_ID:
        lift, step = seam.settle(h, grid)
        h, top = h + lift, top + lift
        seam.follow(net, lift, grid)
        say(f"border to {BASE_ID}: the ground differed by {np.median(np.abs(step)):.2f} m in the middle, 95 % below {np.percentile(np.abs(step), 95):.2f} m, at most {np.abs(step).max():.2f} m")
    table = json.loads((REPO / "worlds" / "ground.json").read_text("utf-8"))
    h, decks, whole = make_decks(net, crossings, load("areas"), h, top, grid, table)
    if BASE_ID:
        seam.keep(h, grid)
    with _replaced(out / "heights.npy") as f:
        np.save(f, h.astype(np.float32))
    for name, value in (("graph", profile_export.road_graph(net)), ("decks", decks), ("rail_profiles", profile_export.rail_profiles(net)), ("water", inland)):
        with _replaced(out / f"{name}.pkl") as f:
            pickle.dump(value, f, protocol=5)
    say(f"written to {out}")
    report(net, solver, crossings, h, grid, whole)
    say("done")


if __name__ == "__main__":
    main()
