"""
Puts what lies on the ground of a small world into finished tiles: streets, walks, squares and their paint. For corrections that change nothing else
(widths of roads, kinds of paving), so that the map need not be made again for a few streets.

    export OWI_WORLD=istanbul-gtu       # a world in the same frame, a little larger than the tiles
    fetch.py extract.py terrain.py surfaces.py buildings.py
    graft.py --check 63_45 64_45        # which columns differ, nothing is written
    graft.py 63_45 64_45                # heights, houses, trees, bridges and places of the tiles stay as they are
"""
from __future__ import annotations

import argparse
import gzip
import json
import struct
from collections import defaultdict
from pathlib import Path

import numpy as np

from owi_geo import config, shore
from owi_geo.bld_hoods import neighbourhoods
from owi_geo.columns import ColumnWriter
from owi_geo.config import CACHE, load
from owi_geo.pack_ground import Heights
from owi_geo.pack_rails import Rails
from owi_geo.pack_tile import GROUND, World, pack_tile

# The raster of the land between the polygons (`ground.*`) stays: streets only grow, so they cover what it does not know.
TAKEN = ("s.", "m.")
FINISHED = config.REPO / "public" / "worlds" / "istanbul" / "tiles"
INDEX = FINISHED.with_name("index.json")


def open_columns(data: bytes) -> tuple[dict, dict[str, tuple[dict, bytes]]]:
    """Metadata, and for every column its description and its bytes as they are stored."""
    raw = gzip.decompress(data)
    n = struct.unpack("<I", raw[4:8])[0]
    header, base = json.loads(raw[8:8 + n]), (8 + n + 3) & ~3
    ends = [c["at"] for c in header["columns"][1:]] + [len(raw) - base]
    return header["meta"], {c["name"]: (c, raw[base + c["at"]:base + end]) for c, end in zip(header["columns"], ends)}


def join(meta: dict, columns: list[tuple[dict, bytes]]) -> bytes:
    w = ColumnWriter(**meta)
    for info, raw in columns:
        w.columns.append(info | {"at": w.size})
        w.parts.append(raw)
        w.size += len(raw)
    return w.tobytes()


def small_world() -> World:
    table = json.loads((config.REPO / "worlds" / "ground.json").read_text("utf-8"))
    coast = shore.shape(np.load(CACHE / "heights.npy"), GROUND, table, lambda text: None)
    heights, hoods = Heights(coast.heights), neighbourhoods(load("admin"))[0]
    rails, decks = Rails(load("rails"), load("routes"), load("rail_profiles"), load("pois"), heights), defaultdict(list)
    for d in [*load("decks"), *coast.decks]:
        decks[tuple(d["tile"])].append(d)
    types = json.loads(INDEX.read_text("utf-8"))["poiTypes"]
    return World(heights, dict(decks), rails.tile_tracks(), load("water"), {t: i for i, t in enumerate(types)}, coast, np.arange(len(hoods)))


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("tiles", nargs="+", help="tx_tz")
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    world, index = small_world(), json.loads(INDEX.read_text("utf-8"))
    for key in args.tiles:
        path: Path = FINISHED / f"{key}.owt"
        meta, old = open_columns(path.read_bytes())
        _, new = open_columns(pack_tile(world, *map(int, key.split("_"))).data)
        taken = [n for n in old if n.startswith(TAKEN)]
        if set(taken) != {n for n in new if n.startswith(TAKEN)}:
            raise SystemExit(f"{key}: the tiles were written by different versions of pack.py")
        differ = [n for n in old if n in new and old[n][1] != new[n][1]]
        print(f"{key}: other {', '.join(n for n in differ if n in taken) or 'nothing'}; left alone: {', '.join(n for n in differ if n not in taken) or 'nothing'}", flush=True)
        if not args.check and any(n in taken for n in differ):
            index["tiles"][key]["bytes"] = path.write_bytes(join(meta, [new[n] if n in taken else old[n] for n in old]))
    if not args.check:
        INDEX.write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")), "utf-8")


if __name__ == "__main__":
    main()
