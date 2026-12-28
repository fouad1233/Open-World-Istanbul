"""
Step 4: clean footprints, edge flags, heights, facts and places, one pickle per tile in `.cache/<world>/buildings/`.

    buildings.py                              the whole world
    buildings.py --window 41.017,28.971,600   only the tiles around a point (lat, lon, metres), for experiments, into `buildings-window/`

    buildings.py --score                      hides known heights, estimates them and prints the error; writes nothing

Numbers and pictures of the result: `python -m owi_geo.bld_report`.

A tile file is a dict with two lists, positions in world metres (x east, z south):

    buildings   sorted by `osm`; a building belongs to the tile of its centroid
        osm             u32 id, bit 31 = relation; pieces of one object follow each other
        rings           [(n, 2) float64], outer first, not closed, outer counter-clockwise with north up, on the 1/64 m grid
        edges           [(n,) uint8] per ring: 1 street, 2 party, 4 door, 8 shops; edge i runs from vertex i to the next.
                        Towers over 45 m have `street` on every open wall: they have no back
        door            (x, z) of the middle of the door edge: take `yDoor` from the ground here
        height, levels  from the map, 0 = unknown
        estimate        metres to the wall top, always set; equal to `height` where that is known
        min_height, roof_height, kind, roof, wall_color, roof_color, neighbourhood, name (or None)
    places      x, z, yaw, type ("shop.bakery"), name (or None), building (number in this tile's list, -1 = free-standing)

`neighbourhoods.pkl` is the list for index.json, `neighbourhood_areas.pkl` = [(number, polygon)] for the far map.
"""
from __future__ import annotations

import argparse
import multiprocessing
import pickle
import time
from collections import Counter, defaultdict

import numpy as np
import shapely

from owi_geo import bld_clean as clean
from owi_geo import bld_edges as edges
from owi_geo import bld_facts as facts
from owi_geo import bld_heights as heights
from owi_geo.bld_context import from_context
from owi_geo.bld_hoods import assign, neighbourhoods
from owi_geo.bld_places import Fronts, is_trade, places, public_name
from owi_geo.bld_score import hold_out
from owi_geo.bld_source import entrances_and_addresses
from owi_geo.config import CACHE, TILE, TX0, TX1, TZ0, TZ1, X0, X1, Z0, Z1, load, save, to_local

FOLDER = CACHE / "buildings"
# A window knows too few heights to estimate the others well, so it never overwrites the real tiles.
WINDOW_FOLDER = CACHE / "buildings-window"
CONTEXT = 700.0
_shared: dict = {}


class Clock:
    def __init__(self):
        self.t = self.start = time.time()

    def __call__(self, what: str) -> None:
        now = time.time()
        print(f"  {what:<34}{now - self.t:6.1f} s", flush=True)
        self.t = now

    def total(self) -> float:
        return time.time() - self.start


def _touching(part: slice):
    return edges.touching(_shared["e"], _shared["polys"], part, _shared["tree"])


def _contacts(i: np.ndarray):
    s = _shared
    return edges.street_contacts(s["e"], s["polys"], s["tree"], s["see_through"], s["roads"], s["street"], i)


def in_parallel(work, jobs: list, processes: int) -> list:
    """Forked workers read the big arrays of `_shared` without copying them."""
    if processes < 2 or len(jobs) < 2:
        return [work(j) for j in jobs]
    with multiprocessing.get_context("fork").Pool(processes) as pool:
        return pool.map(work, jobs, chunksize=1)


def number(oid: str) -> int:
    return int(oid[1:]) | (0x80000000 if oid[0] == "r" else 0)


def within(records: list[dict], centre: tuple[float, float], radius: float, x, z) -> list[dict]:
    return [r for r in records if (x(r) - centre[0]) ** 2 + (z(r) - centre[1]) ** 2 < radius**2]


def compile_buildings(window: tuple[float, float, float] | None, processes: int, score: bool) -> None:
    clock, log = Clock(), Counter()
    records, roads, areas, pois = load("buildings"), load("roads"), load("areas"), load("pois")
    if window:
        cx, cz = (float(v) for v in to_local(window[1], window[0]))
        reach = window[2] + TILE * 1.5 + CONTEXT
        records = within(records, (cx, cz), reach, lambda r: r["poly"].bounds[0], lambda r: r["poly"].bounds[1])
        roads = [r for r in roads if (np.hypot(*(r["pts"] - (cx, cz)).T) < reach + 300).any()]
        pois = within(pois, (cx, cz), reach, lambda r: r["x"], lambda r: r["z"])
    records = clean.cut_wide(records)
    records.sort(key=lambda b: (number(b["id"]), b["n"]))
    log["on the map"] = len(records)
    clock("load")

    # Footprints and facts.
    polys = clean.tidy(np.array([b["poly"] for b in records]))
    kind = np.array([facts.kind_of(b) for b in records])
    mapped = np.array([facts.heights_of(b, k) for b, k in zip(records, kind)])
    log["heights ignored: one template on 10,000 houses"] = sum(facts.is_stamp(b) for b in records)
    log["heights ignored: from sea level, without storeys"] = facts.same_import(records, mapped)
    known = np.maximum(mapped[:, 0], mapped[:, 1] * facts.FLOOR_M)
    centre = shapely.get_coordinates(shapely.centroid(np.where(shapely.is_empty(polys), shapely.Point(X0 - 1, Z0 - 1), polys)))
    keep, outline = clean.select(records, polys, kind, known, log)
    outside = (centre[:, 0] < X0) | (centre[:, 0] >= X1) | (centre[:, 1] < Z0) | (centre[:, 1] >= Z1)
    log["outside the world"] = int((outside & keep).sum())
    keep &= ~outside
    for p, o in outline.items():
        # Parts are drawn without tags: they are what their outline is.
        if kind[p] == 0:
            kind[p] = kind[o]
        for k in ("name", "colour", "roof_colour"):
            records[p][k] = records[p][k] or records[o][k]
    left = defaultdict(list)
    for p, o in outline.items():
        if keep[o]:
            left[o].append(p)
    log["outlines lowered to the podium of their parts"] = facts.lower_podiums(mapped, left, kind)
    kept = np.flatnonzero(keep)
    records = [records[i] for i in kept]
    polys, kind, mapped, known, centre = polys[kept], kind[kept], mapped[kept], known[kept], centre[kept]
    area = shapely.area(polys)
    count = len(records)
    log["kept"] = count
    clock("clean")

    kind = from_context(kind, polys, areas, pois, log)
    clock("use from plots and places")
    hoods, hood_areas = neighbourhoods(load("admin"))
    hood = assign(centre, hood_areas)
    clock("neighbourhoods")

    # Walls.
    e = edges.edges_of(polys)
    tree = shapely.STRtree(polys)
    see_through = kind == facts.KIND["roof"]
    doors_at, door_weight, addresses = entrances_and_addresses()
    street = np.array([addresses.get(b["id"], "") for b in records])
    net = edges.Roads(roads, areas)
    clock("roads and walls")
    _shared.update(e=e, polys=polys, tree=tree, see_through=see_through, roads=net, street=street)
    n = len(e.xy)
    cuts = np.linspace(0, n, 8 * processes + 1).astype(int)
    touch = tuple(np.concatenate(c) for c in zip(*in_parallel(_touching, [slice(a, b) for a, b in zip(cuts, cuts[1:]) if b > a], processes)))
    clock("neighbours")

    # A wall that a neighbour covers sees no street, however low the neighbour is.
    covered = np.minimum(np.bincount(touch[0], touch[2], n), 1)
    look = np.flatnonzero(e.outer & (covered < 0.5) & (e.length > 1.0))
    found = in_parallel(_contacts, [i for i in np.array_split(look, 12 * processes) if len(i)], processes)
    contacts = {k: np.concatenate([f[k] for f in found]) for k in found[0]}
    clock("streets")

    trade = np.array([(p["x"], p["z"]) for p in pois if is_trade(p)]).reshape(-1, 2)
    front = edges.best_front(e, contacts, net, count)
    setting = heights.Setting(records, polys, kind, centre, np.bincount(e.building, covered * e.length) / np.bincount(e.building, e.length), front, areas, trade)
    clock("setting of every building")
    if score:
        hold_out(setting, mapped, np.array([h["municipality"] for h in hoods])[hood])
        return
    estimate = heights.estimate(setting, mapped, np.array([number(b["id"]) * 32 + b["n"] for b in records]), log)
    pieces = {b["id"] for b in records if b.get("cut")}
    for one in pieces:  # a building cut at a tile border has one roof
        k = [i for i, b in enumerate(records) if b["id"] == one]
        estimate[k] = estimate[k].max()
    party = edges.party_edges(e, touch, estimate, mapped[:, 2])
    clock("heights")

    shops = edges.shop_edges(e, contacts, net, trade, kind, centre, area, estimate)
    door = edges.door_edges(e, party, contacts, edges.mapped_doors(e, doors_at, door_weight, tree), count)
    party[door] = False
    flags = np.zeros(n, np.uint8)
    flags[contacts["edge"]] |= edges.STREET
    flags[contacts["edge"][shops]] |= edges.SHOPS
    flags[e.outer & (estimate[e.building] >= edges.TOWER) & (e.length > 1.0)] |= edges.STREET
    clock("shops and doors")

    found_places = places(pois, {b["id"]: i for i, b in enumerate(records)}, Fronts(e, party, contacts, door), polys, tree, see_through, net, log)
    # A mapped shop makes its own wall a shop front, wherever it is.
    shown = np.array(sorted({p["wall"] for p in found_places if p["trade"] and p["wall"] >= 0}), int)
    flags[shown] |= edges.SHOPS
    flags[party] = edges.PARTY
    flags[door] |= edges.DOOR
    clock("places")

    write(window, records, polys, e, flags, door, mapped, estimate, kind, hood, centre, found_places, log)
    if not window:
        save("neighbourhoods", hoods)
        save("neighbourhood_areas", hood_areas)
    clock("write")
    print(f"{clock.total():.0f} s")
    for k, v in log.items():
        print(f"  {v:>8,}  {k}")


def write(window, records, polys, e, flags, door, mapped, estimate, kind, hood, centre, found_places, log) -> None:
    folder = WINDOW_FOLDER if window else FOLDER
    folder.mkdir(parents=True, exist_ok=True)
    tile = np.clip(np.floor(centre / TILE).astype(int), (TX0, TZ0), (TX1, TZ1))
    middle = (tile + 0.5) * TILE
    box = shapely.bounds(polys)
    far = np.maximum(np.abs(box[:, :2] - middle), np.abs(box[:, 2:] - middle)).max(axis=1)
    assert far.max() < 512, f"{records[int(far.argmax())]['id']} reaches {far.max():.0f} m from its tile centre"
    door_at = e.middle(door)
    tiles: dict[tuple[int, int], dict] = {}
    if window:
        cx, cz = (float(v) for v in to_local(window[1], window[0]))
        wanted = {(tx, tz) for tx in range(TX0, TX1 + 1) for tz in range(TZ0, TZ1 + 1) if np.hypot(np.clip(cx, tx * TILE, tx * TILE + TILE) - cx, np.clip(cz, tz * TILE, tz * TILE + TILE) - cz) < window[2]}
    else:
        wanted = {(tx, tz) for tx in range(TX0, TX1 + 1) for tz in range(TZ0, TZ1 + 1)}
    for t in wanted:
        tiles[t] = {"buildings": [], "places": []}
    place_in = np.full(len(records), -1)
    named = set()
    for i, b in enumerate(records):
        t = tiles.get((int(tile[i, 0]), int(tile[i, 1])))
        if t is None:
            continue
        place_in[i] = len(t["buildings"])
        rings = range(e.poly[i], e.poly[i + 1])
        business = (b["shop"] and b["shop"] != "mall") or b["tourism"] in ("hotel", "hostel", "guest_house") or (b["amenity"] and not public_name("amenity", b["amenity"], "x"))
        name = None if business or not b["name"] or b["name"].startswith("Özel ") else b["name"].strip()
        if b["part"]:
            # The parts of one building carry its name once.
            name = None if (name, tuple(tile[i])) in named else name
            named.add((name, tuple(tile[i])))
        t["buildings"].append(dict(
            osm=number(b["id"]), rings=[e.xy[e.ring[r] : e.ring[r + 1]] for r in rings], edges=[flags[e.ring[r] : e.ring[r + 1]] for r in rings],
            door=(float(door_at[i, 0]), float(door_at[i, 1])), height=round(float(mapped[i, 0]), 2), estimate=round(float(estimate[i]), 2),
            min_height=round(float(mapped[i, 2]), 2), roof_height=round(float(mapped[i, 3]), 2), levels=int(mapped[i, 1]), kind=int(kind[i]),
            roof=0 if facts.is_stamp(b) else facts.roof_of(b), wall_color=facts.colour_of(b["colour"]), roof_color=0 if facts.is_stamp(b) else facts.colour_of(b["roof_colour"]),
            neighbourhood=int(hood[i]), name=name,
        ))
    for p in found_places:
        home = p["home"]
        t = tuple(int(v) for v in tile[home]) if home >= 0 else (int(p["x"] // TILE), int(p["z"] // TILE))
        if t in tiles:
            tiles[t]["places"].append(dict(x=p["x"], z=p["z"], yaw=p["yaw"], type=p["type"], name=p["name"], building=int(place_in[home]) if home >= 0 else -1))
    for (tx, tz), t in tiles.items():
        with open(folder / f"{tx}_{tz}.pkl", "wb") as f:
            pickle.dump(t, f, protocol=5)
    log["buildings written"] = sum(len(t["buildings"]) for t in tiles.values())
    log["places written"] = sum(len(t["places"]) for t in tiles.values())
    log["tiles written"] = len(tiles)


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("--window", help="lat,lon,radius in metres")
    args.add_argument("--processes", type=int, default=2)
    args.add_argument("--score", action="store_true")
    a = args.parse_args()
    compile_buildings(tuple(float(v) for v in a.window.split(",")) if a.window else None, a.processes, a.score)
