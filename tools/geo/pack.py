"""
Step 5: cached results of the steps before -> the files of the game (docs/world-format.md).

    pack.py                                    the whole city, 2 processes
    pack.py --lines                            only roads.owc, rails.owc and ferries.json
    pack.py --window 41.0369,28.9851,600 --out DIR     only the tiles around a place (lat, lon, metres; may be repeated), for experiments

Tiles that are nothing but open sea are left out. A world in one piece goes straight to `public/worlds/<world>/`; one that has
parts, and each part, goes to `.cache/<world>/packed/`, and join.py puts it into the map of the game.
"""
from __future__ import annotations

import argparse
import datetime
import json
import multiprocessing
import os
import pickle
import time
from collections import defaultdict
from pathlib import Path

import numpy as np

from owi_geo import config, seam, shore
from owi_geo.bld_hoods import neighbourhoods
from owi_geo.config import BASE_ID, CACHE, TILE, TX0, TZ0, load, to_local
from owi_geo.farland import coarse_land
from owi_geo.pack_far import GROUND_CELL, coarse_ground, pack_far
from owi_geo.pack_ground import HEIGHT_SCALE, Heights
from owi_geo.pack_rails import Rails, ferries
from owi_geo.pack_roads import pack_roads, thin_graph
from owi_geo.pack_tile import GROUND, SEA, World, pack_tile
from owi_geo.parts import cut_graph, extend

ATTRIBUTION = "Map data © OpenStreetMap contributors (ODbL). Elevation: Copernicus DEM GLO-30, © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA."
_world: World | None = None
_out: Path | None = None
_started = time.time()


def say(text: str) -> None:
    print(f"{time.time() - _started:6.1f} s  {text}", flush=True)


def write(path: Path, data: bytes) -> int:
    """In one go: the game may be reading the old file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_name(f"{path.name}.{os.getpid()}")
    part.write_bytes(data)
    part.replace(path)
    return len(data)


def compact(value) -> bytes:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode()


def _tile(at: tuple[int, int]):
    packed = pack_tile(_world, *at)
    if packed is None:
        return at, None
    write(_out / "tiles" / f"{packed.key}.owt", packed.data)
    entry = dict(bytes=len(packed.data), buildings=len(packed.far["osm"]), land=packed.land, top=packed.top)
    return at, (packed.key, entry, packed.far, coarse_ground(packed.cells, GROUND))


def place_types() -> list[str]:
    """Every type of place that occurs, in alphabetical order."""
    return sorted({p["type"] for f in (CACHE / "buildings").glob("*.pkl") for p in pickle.loads(f.read_bytes())["places"]})


def write_roads(out: Path, tiles: list[tuple[int, int]]) -> None:
    """The roads of a part end where its tiles end; those of a whole world were cut at its frame long ago."""
    graph = load("graph")
    data, facts = pack_roads(thin_graph(cut_graph(graph, tiles) if BASE_ID else graph))
    say(f"roads.owc {write(out / 'roads.owc', data) / 1e6:.2f} MB: " + ", ".join(f"{v:,} {k}" for k, v in facts.items()))


def write_rails(out: Path, rails: Rails, finished: dict | None = None) -> None:
    data, lines = rails.pack_lines(finished)
    say(f"rails.owc {write(out / 'rails.owc', data) / 1e3:.0f} KB")
    for s in lines:
        leaves = "".join(f", leaves the world at its {end}" for end, yes in zip(("start", "end"), s["leaves"]) if yes)
        print(f"    {s['id']:<14}{s['km']:7.2f} km out {s['back']:7.2f} km back{'  loop' if s['loop'] else ''}, longest step {s['gap']:.1f} m, slope {s['grade'] * 100:.0f} %{leaves}; {len(s['stations'])} + {s['back_stations']} stops: {', '.join(s['stations'])}")
    for note in rails.notes:
        print("    note:", note)


def write_index(out: Path, tiles: dict, hoods: list[dict], types: list[str]) -> None:
    write(out / "index.json", compact(dict(version=1, id=BASE_ID or config.WORLD_ID, built=datetime.date.today().isoformat(), tiles=tiles, neighbourhoods=hoods, poiTypes=types, attribution=ATTRIBUTION)))


def names() -> tuple[list[dict], np.ndarray, list, list[str]]:
    """Neighbourhoods, the number of each own one in that list, their areas, and types of places. A part goes on with the lists of its world."""
    hoods, areas = neighbourhoods(load("admin"))
    types = place_types()
    if not BASE_ID:
        return hoods, np.arange(len(hoods)), areas, types
    index = json.loads((config.PUBLIC / "index.json").read_text("utf-8"))
    hoods, number = extend(index["neighbourhoods"], hoods)
    return hoods, number, [(int(number[i]), g) for i, g in areas], extend(index["poiTypes"], types)[0]


def main() -> None:
    global _world, _out
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--window", action="append", help="lat,lon,radius in metres")
    ap.add_argument("--out", type=Path, default=config.OUT)
    ap.add_argument("--lines", action="store_true")
    ap.add_argument("--jobs", type=int, default=2)
    args = ap.parse_args()
    _out = args.out
    tiles = config.owned()
    hoods, hood_number, areas, types = names()
    if not tiles:  # a part that is seen only from afar
        data = pack_far(np.load(CACHE / "heights.npy"), coarse_land(), areas, SEA, [], [])
        say(f"far.owc {write(_out / 'far.owc', data) / 1e6:.2f} MB, no tiles")
        return write_index(_out, {}, hoods, types)
    table = json.loads((config.REPO / "worlds" / "ground.json").read_text("utf-8"))
    coast = shore.shape(np.load(CACHE / "heights.npy"), GROUND, table, say)
    heights = Heights(coast.heights)
    if BASE_ID:
        say(f"{seam.copy_border(heights, coast.moved)} tiles of {BASE_ID} give their heights to the border")
    say("heights ready")
    routes = load("routes")
    rails = Rails(load("rails"), routes, load("rail_profiles"), load("pois"), heights)
    write_roads(_out, tiles)
    if not BASE_ID:
        write_rails(_out, rails)
        lines = ferries(routes)
        say(f"ferries.json {write(_out / 'ferries.json', compact(lines)) / 1e3:.0f} KB, {len(lines)} lines")
    if args.lines:
        return

    if args.window:
        wanted = set()
        for spot in args.window:
            lat, lon, r = map(float, spot.split(","))
            x, z = map(float, to_local(lon, lat))
            wanted |= {(tx, tz) for tx, tz in tiles if tx * TILE < x + r and (tx + 1) * TILE > x - r and tz * TILE < z + r and (tz + 1) * TILE > z - r}
        tiles = [t for t in tiles if t in wanted]
    missing = [f"{tx}_{tz}" for tx, tz in tiles if not (CACHE / "surfaces" / f"{tx}_{tz}.pkl").exists()]
    if missing:
        raise SystemExit(f"surfaces.py has not written these tiles: {' '.join(missing[:20])}")
    decks = defaultdict(list)
    for d in [*load("decks"), *coast.decks]:
        decks[tuple(d["tile"])].append(d)
    _world = World(heights, dict(decks), rails.tile_tracks(), load("water"), {t: i for i, t in enumerate(types)}, coast, hood_number)
    say(f"{len(tiles)} tiles to pack, {len(types)} types of places")

    with multiprocessing.get_context("fork").Pool(args.jobs) as pool:
        done = dict(pool.imap_unordered(_tile, tiles, chunksize=8))
    ground, index, boxes, n = coarse_land(), {}, [], TILE // GROUND_CELL
    for tx, tz in tiles:
        if done[tx, tz]:
            key, entry, far, cells = done[tx, tz]
            index[key] = entry
            boxes.append(far)
        else:
            cells = SEA
        ground[(tz - TZ0) * n:(tz - TZ0 + 1) * n, (tx - TX0) * n:(tx - TX0 + 1) * n] = cells
    size = [e["bytes"] for e in index.values()]
    say(f"{len(index)} tiles, {sum(size) / 1e6:.1f} MB, largest {max(size) / 1e3:.0f} KB; {len(tiles) - len(index)} of open sea left out")
    data = pack_far(Heights(coast.bed).steps * HEIGHT_SCALE, ground, areas, SEA, list(index), boxes)
    say(f"far.owc {write(_out / 'far.owc', data) / 1e6:.2f} MB, {sum(len(b['osm']) for b in boxes):,} boxes")
    write_index(_out, index, hoods, types)
    for old in (_out / "tiles").glob("*.owt*"):
        if old.name.removesuffix(".owt") not in index:
            old.unlink()
    say("done")


if __name__ == "__main__":
    main()
