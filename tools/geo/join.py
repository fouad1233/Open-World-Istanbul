"""
Step 6, for a world that grew: puts a part (`OWI_WORLD`, packed by pack.py) into the finished map in `public/worlds/<base>/`.

    OWI_WORLD=istanbul-east python join.py                into the map as it is; what the part brought before goes out first
    OWI_WORLD=istanbul-east python join.py --base DIR     onto a base that was packed anew, DIR = .cache/istanbul/packed
    OWI_WORLD=istanbul-east python join.py --rails m7     only the rail lines; those named here and those that reach the part are drawn anew

Tiles of the base are not touched. The road graph keeps the numbers of its nodes and edges, the far city the order of its boxes.
"""
from __future__ import annotations

import argparse
import json
import shutil
from pathlib import Path

import numpy as np

from owi_geo import config, seam
from owi_geo.config import BASE_CACHE, BASE_ID, CACHE, OUT, PUBLIC, TILE, TX0, TX1, TZ0, TZ1, X0, X1, Z0, Z1, load
from owi_geo.pack_far import join_far, open_far, write_far
from owi_geo.pack_rails import Rails, ferries, join_profiles, line_files, open_lines
from owi_geo.pack_roads import open_roads, pack_roads
from owi_geo.parts import join_graphs, without
from pack import compact, say, write, write_index, write_rails


def draw_rails(finished: Path, anew: tuple[str, ...] = ()) -> None:
    """Tracks, relations and stops come from the base and every part that has rails. A line no part touches stays as it is in the file."""
    caches = [(BASE_CACHE, seam.frame())]
    for part in config._pack(BASE_ID)["parts"]:
        cache = BASE_CACHE.with_name(part) if part != config.WORLD_ID else CACHE
        cache = cache if cache.exists() else CACHE.with_name(part)
        if (cache / "rail_profiles.pkl").exists():
            tx0, tx1, tz0, tz1 = config._tiles(*(config._pack(part)["bounds"][k] for k in config._SIDES))
            caches.append((cache, (tx0 * TILE, tz0 * TILE, (tx1 + 1) * TILE, (tz1 + 1) * TILE)))
    joined = lambda name: list({r["id"]: r for cache, _ in caches for r in load(name, cache)}.values())
    ways = joined("rails")
    profiles = join_profiles({w["id"]: w for w in ways}, [(load("rail_profiles", cache), box) for cache, box in caches])
    rails = Rails(ways, joined("routes"), profiles, joined("pois"), None, tuple(cache / "world.osm.pbf" for cache, _ in caches))
    new = {osm for cache, _ in caches[1:] for osm, p in load("rail_profiles", cache).items() if (seam.outside(p[:, 0], p[:, 2]) > 1).any()}
    old = open_lines(finished)
    keep = {d["id"]: old[d["id"]] for d in line_files() if d["id"] in old and d["id"] not in anew and not rails.reaches(d, new)}
    if any(d["kind"] == "cable-car" and d["id"] not in keep for d in line_files()):
        raise SystemExit("cable cars hang over the ground of the base: OWI_WORLD=istanbul pack.py --lines, then join.py --base .cache/istanbul/packed")
    say(f"{len(keep)} rail lines stay as they are, {len(line_files()) - len(keep)} are drawn anew")
    write_rails(PUBLIC, rails, keep)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--base", type=Path, default=PUBLIC)
    ap.add_argument("--rails", nargs="*", metavar="LINE")
    args = ap.parse_args()
    if not BASE_ID:
        raise SystemExit("OWI_WORLD must name a part: a world with `partOf`")
    if args.rails is not None:
        return draw_rails(PUBLIC / "rails.owc", tuple(args.rails))

    index, own = (json.loads((folder / "index.json").read_text("utf-8")) for folder in (args.base, OUT))
    for name in ("neighbourhoods", "poiTypes"):
        assert own[name][:len(index[name])] == index[name], f"{name} have changed since the part was packed: run pack.py again"
    frame = [(tx, tz) for tz in range(TZ0, TZ1 + 1) for tx in range(TX0, TX1 + 1) if not config.in_base(tx, tz)]
    gone = {f"{tx}_{tz}" for tx, tz in frame}
    tiles = {k: v for k, v in index["tiles"].items() if k not in gone}
    if args.base != PUBLIC:
        for key in tiles:
            shutil.copyfile(args.base / "tiles" / f"{key}.owt", PUBLIC / "tiles" / f"{key}.owt")
    for key in own["tiles"]:
        write(PUBLIC / "tiles" / f"{key}.owt", (OUT / "tiles" / f"{key}.owt").read_bytes())
    tiles |= own["tiles"]
    for path in (PUBLIC / "tiles").glob("*.owt"):
        if path.stem not in tiles:
            path.unlink()
    say(f"{len(tiles)} tiles, {len(own['tiles'])} from {config.WORLD_ID}")

    far = join_far(open_far(args.base / "far.owc"), open_far(OUT / "far.owc"), gone, seam.frame())
    assert far["tiles"] == list(tiles)
    data = write_far(far["x"], far["z"], far["heights"], far["ground"], far["near"], far["tiles"], far["count"], far["box"])
    say(f"far.owc {write(PUBLIC / 'far.owc', data) / 1e6:.2f} MB, {far['count'].sum():,} boxes")

    if own["tiles"]:
        graph, facts = join_graphs(without(open_roads(args.base / "roads.owc"), frame), open_roads(OUT / "roads.owc"))
        data, size = pack_roads(graph)
        say(f"roads.owc {write(PUBLIC / 'roads.owc', data) / 1e6:.2f} MB: " + ", ".join(f"{v:,} {k}" for k, v in size.items()))
        level, x1 = facts["level"], seam.frame()[2]
        say(f"{facts['joined']} roads go on over the border; the two versions lay {facts['shift'].max():.2f} m apart at most, their heights {level.max():.3f} m, {np.count_nonzero(level > 0.05)} more than 5 cm")
        for what, spots in (("new roads that end at the border", [a for a in facts["alone"] if a[0] == x1]), ("old roads that still end there", [tuple(graph["nodes"][n].round(1)) + (osm,) for n, osm in facts["open"] if graph["nodes"][n][0] == x1 and Z0 <= graph["nodes"][n][1] <= Z1])):
            print(f"    {what}: {len(spots)} {spots[:8]}")
        draw_rails(args.base / "rails.owc")
        sheet = (far["x"], far["z"], far["x"] + far["ground"].shape[1] * 8, far["z"] + far["ground"].shape[0] * 8)
        lines = ferries(list({r["id"]: r for cache in (BASE_CACHE, CACHE) for r in load("routes", cache)}.values()), sheet)
        say(f"ferries.json {write(PUBLIC / 'ferries.json', compact(lines)) / 1e3:.0f} KB, {len(lines)} lines")
    write_index(PUBLIC, tiles, own["neighbourhoods"], own["poiTypes"])
    say("done")


if __name__ == "__main__":
    main()
