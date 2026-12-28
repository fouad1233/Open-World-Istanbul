"""
Checks the finished files in `public/worlds/<world>/` and prints a table; the exit code is 1 when something is wrong.

    validate.py                                         all checks
    validate.py --picture 41.0086,28.9797,300 out.png   top view of everything in the tiles around a place (lat, lon, metres)
"""
from __future__ import annotations

import argparse
import collections
import json
import multiprocessing
import sys
import zlib
from pathlib import Path

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

from owi_geo import config
from owi_geo.columns import TYPES, read
from owi_geo.config import TILE, to_local
from owi_geo.pack_check import GROUND, Tile, faults
from owi_geo.pack_ground import ROW
from owi_geo.pack_view import view

BRIDGE, TUNNEL, CARS = 1, 2, 16
# From Küçükçekmece to Gebze: 3,821 tiles of 27 KB, and the coarse files that every visitor downloads before the first picture.
LIMITS = dict(total=126e6, tile=250e3, far=10.5e6)
ROAD_FIT = 0.25  # metres between road points and terrain
_folder: Path | None = None
_index: dict = {}
_points: dict = {}  # tile -> (n, 4): x, y, z, half width of the road points outside bridges and tunnels


class Report:
    def __init__(self):
        self.bad = 0

    def __call__(self, what: str, value: str, good: bool = True) -> None:
        self.bad += not good
        print(f"{'  ' if good else '!!'} {what:<46}{value}", flush=True)


def _tile(key: str) -> dict:
    try:
        t = Tile(_folder / "tiles" / f"{key}.owt")
    except Exception as error:
        return dict(key=key, faults=[(f"does not decode: {error!r}", 1, key)])
    h = t.heights
    out = dict(key=key, faults=faults(t, len(_index["poiTypes"]), len(_index["neighbourhoods"])), edges=(h[:, :3].copy(), h[:, -3:].copy(), h[:3].copy(), h[-3:].copy()),
               osm=t.c["b.osm"], base=t.c["b.yBase"], places=len(t.c["poi.type"]), trees=len(t.c["t.kind"]), marks=len(t.c["m.kind"]) + len(t.c["dm.kind"]), decks=len(t.meta["decks"]), surfaces=len(t.c["s.ground"]))
    p = _points.get(key)
    if p is not None:
        x, z = p[:, 0] - t.tx * TILE, p[:, 2] - t.tz * TILE
        fit = np.abs(t.sample(x, z) - p[:, 1])
        slabs = t.deck_tops()
        for i in np.flatnonzero(fit > ROAD_FIT):  # terraces and lids carry roads too
            fit[i] = min([fit[i], *(abs(y - p[i, 1]) for y in slabs.over(x[i], z[i]))])
        out["fit"] = fit
        out["worst"] = [(round(float(fit[i]), 2), *np.round(p[i], 1).tolist()) for i in np.argsort(-fit)[:3]]
        cell = t.ground[np.clip(z.astype(int), 0, TILE - 1), np.clip(x.astype(int), 0, TILE - 1)]
        out["paved"] = np.array([g["drive"] for g in GROUND])[cell]
    return out


def column_sizes(paths: list[Path]) -> collections.Counter:
    """Bytes per column, each compressed on its own."""
    import gzip
    import struct
    out = collections.Counter()
    for path in paths:
        raw = gzip.decompress(path.read_bytes())
        n = struct.unpack("<I", raw[4:8])[0]
        at = (8 + n + 3) & ~3
        out["header and names"] += len(zlib.compress(raw[:at], 9))
        for c in json.loads(raw[8:8 + n])["columns"]:
            out[c["name"]] += len(zlib.compress(raw[at + c["at"]:at + c["at"] + c["count"] * np.dtype(TYPES[c["type"]]).itemsize], 9))
    return out


def check_roads(report: Report) -> None:
    _, c = read(_folder / "roads.owc")
    size = c["e.size"].astype(int)
    first = np.cumsum(size) - size
    xz, y, flags = c["pt.xz"].reshape(-1, 2), c["pt.y"], c["e.flags"].astype(int)
    edge = np.repeat(np.arange(len(size)), size)
    nodes = c["n.xz"].reshape(-1, 2)
    ends = np.maximum(np.abs(xz[first] - nodes[c["e.from"]]).max(), np.abs(xz[first + size - 1] - nodes[c["e.to"]]).max())
    report("road graph", f"{len(nodes):,} nodes, {len(size):,} edges, {len(xz):,} points")
    report("  ends of the edges lie on their nodes", f"worst {ends:.3f} m", ends < 0.08 and np.isfinite(xz).all() and np.isfinite(y).all())
    step = np.hypot(*np.diff(xz, axis=0).T) * (edge[1:] == edge[:-1])
    length = np.bincount(edge[1:], step, minlength=len(size))
    cars = (flags & CARS) > 0
    a, b = c["e.from"].astype(int)[cars], c["e.to"].astype(int)[cars]
    _, part = connected_components(coo_matrix((np.ones(len(a)), (a, b)), shape=(len(nodes),) * 2), directed=False)
    share = np.sort(np.bincount(part[a], length[cars]))[::-1]
    report("  largest connected part for cars", f"{share[0] / share.sum() * 100:.2f} % of {share.sum() / 1000:,.0f} km; next {', '.join(f'{s / 1000:.1f}' for s in share[1:5])} km", share[0] / share.sum() > 0.97)
    free = cars[edge] & ((flags[edge] & (BRIDGE | TUNNEL)) == 0)
    # The ends of a bridge belong to the bridge.
    high = np.zeros(len(nodes), bool)
    for q in ("e.from", "e.to"):
        high[c[q].astype(int)[(flags & (BRIDGE | TUNNEL)) > 0]] = True
    tip = np.zeros(len(xz), bool)
    tip[first], tip[first + size - 1] = high[c["e.from"].astype(int)], high[c["e.to"].astype(int)]
    use = np.flatnonzero(free & ~tip)
    p = np.column_stack([xz[use, 0], y[use], xz[use, 1]])
    key = np.floor(p[:, [0, 2]] / TILE).astype(int)
    order = np.lexsort(key.T)
    cut = np.flatnonzero((np.diff(key[order], axis=0) != 0).any(axis=1)) + 1
    for group in np.split(order, cut):
        _points["{}_{}".format(*key[group[0]])] = p[group]


def check_rails(report: Report) -> None:
    meta, c = read(_folder / "rails.owc")
    size = c["l.size"].astype(int)
    p = np.column_stack([c["pt.xz"].reshape(-1, 2), c["pt.y"]])
    tracks = np.split(p, np.cumsum(size)[:-1])
    gap = max(float(np.hypot(*np.diff(t[:, :2], axis=0).T).max()) for t in tracks)
    report("rail lines", f"{len(meta['lines'])} lines, {len(tracks)} tracks, {sum(np.hypot(*np.diff(t[:, :2], axis=0).T).sum() for t in tracks) / 1000:.0f} km")
    report("  longest step between two points", f"{gap:.1f} m", gap < 15)
    slope = {}
    for i, line in enumerate(meta["lines"]):
        d = np.diff(tracks[i], axis=0)
        plan = np.hypot(d[:, 0], d[:, 1])
        slope[line["id"]] = float((np.abs(d[:, 2])[plan > 3] / plan[plan > 3]).max())
    limit = {"funicular": 0.3, "cable-car": 0.7}
    steep = [f"{line['id']} {slope[line['id']] * 100:.0f} %" for line in meta["lines"] if slope[line["id"]] > limit.get(line["kind"], 0.1)]
    report("  steepest", ", ".join(f"{k} {v * 100:.0f} %" for k, v in sorted(slope.items(), key=lambda q: -q[1])[:5]) + (f"; too steep: {steep}" if steep else ""), not steep)
    order = [line["id"] for line in meta["lines"] for part in (line, line.get("back")) if part and (len(part["stations"]) < 2 or np.any(np.diff([s["s"] for s in part["stations"]]) <= 0))]
    report("  stations in the order of travel", f"{sum(len(line['stations']) for line in meta['lines'])} stops{'; wrong: ' + ', '.join(order) if order else ''}", not order)


def check_far(report: Report, tiles: dict[str, dict]) -> None:
    meta, c = read(_folder / "far.owc")
    count = c["b.count"].astype(int)
    same = meta["tiles"] == list(_index["tiles"]) and all(len(tiles[k]["osm"]) == n for k, n in zip(meta["tiles"], count))
    report("far city", f"{count.sum():,} boxes in {len(count)} tiles", same and np.isfinite(c["b.height"]).all())
    if same:
        osm = np.concatenate([tiles[k]["osm"] for k in meta["tiles"]])
        base = np.concatenate([tiles[k]["base"] for k in meta["tiles"]])
        report("  boxes in the order of the buildings", f"foot differs by {np.abs(base - c['b.y']).max():.2f} m at most", bool((osm == c["b.osm"]).all()) and np.abs(base - c["b.y"]).max() < 0.08)
    h = meta["heights"]
    far = c["h"].reshape(h["height"], h["width"])
    worst = 0.0
    for key, t in tiles.items():
        tx, tz = map(int, key.split("_"))
        i, j = (tx * TILE - meta["x"]) // h["cell"], (tz * TILE - meta["z"]) // h["cell"]
        a, b = far[j:j + 17, i], t["edges"][0][1:-1:8, 1]
        # In the water before a quay the tile holds the level of the pavement, the far city shows the sea bed.
        held = (a < -1.4) & (b > 1)
        worst = max(worst, np.where(held, 0, np.abs(a - b)).max())
    report("  heights agree with the tiles", f"worst {worst:.3f} m", worst < 0.04)


def main() -> None:
    global _folder, _index
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--folder", type=Path, default=config.PUBLIC)
    ap.add_argument("--picture", nargs=2, metavar=("PLACE", "FILE"))
    ap.add_argument("--pixels", type=int, default=1600)
    ap.add_argument("--jobs", type=int, default=2)
    args = ap.parse_args()
    _folder = args.folder
    if args.picture:
        lat, lon, size = map(float, args.picture[0].split(","))
        x, z = map(float, to_local(lon, lat))
        return view(_folder, x, z, size, args.pixels, Path(args.picture[1]))

    report = Report()
    _index = json.loads((_folder / "index.json").read_text("utf-8"))
    keys = list(_index["tiles"])
    files = {p.stem: p.stat().st_size for p in (_folder / "tiles").glob("*.owt")}
    report("tiles", f"{len(keys)}", set(files) == set(keys) and all(files[k] == _index["tiles"][k]["bytes"] for k in keys))
    check_roads(report)
    with multiprocessing.get_context("fork").Pool(args.jobs) as pool:
        tiles = {r["key"]: r for r in pool.imap_unordered(_tile, keys, chunksize=16)}
    wrong = collections.defaultdict(lambda: [0, 0, ""])
    for r in tiles.values():
        for name, n, example in r["faults"]:
            w = wrong[name]
            w[0], w[1], w[2] = w[0] + n, w[1] + 1, example
    report("  contents of every tile", "no fault" if not wrong else f"{len(wrong)} kinds of faults", not wrong)
    for name, (n, where, example) in sorted(wrong.items(), key=lambda q: -q[1][0]):
        print(f"       {name}: {n:,} in {where} tiles, for example {example}")
    tiles = {k: t for k, t in tiles.items() if "edges" in t}
    pairs, unequal = 0, 0
    for key, t in tiles.items():
        tx, tz = map(int, key.split("_"))
        for other, a, b in ((f"{tx + 1}_{tz}", 1, 0), (f"{tx}_{tz + 1}", 3, 2)):
            if other in tiles:
                pairs += 1
                unequal += not np.array_equal(t["edges"][a], tiles[other]["edges"][b])
    report("  shared height nodes of neighbours", f"{pairs:,} borders, {unequal} different", not unequal)
    total = lambda name: sum(t[name] if isinstance(t[name], int) else len(t[name]) for t in tiles.values())
    report("  contents", f"{total('osm'):,} buildings, {total('places'):,} places, {total('surfaces'):,} surfaces, {total('marks'):,} marks, {total('trees'):,} trees, {total('decks'):,} pieces of deck")
    fit = np.concatenate([t["fit"] for t in tiles.values() if "fit" in t])
    paved = np.concatenate([t["paved"] for t in tiles.values() if "paved" in t])
    good = (fit < ROAD_FIT).mean()
    report("road points against the terrain", f"{good * 100:.2f} % of {len(fit):,} within {ROAD_FIT} m; 99 % {np.percentile(fit, 99):.2f} m, worst {fit.max():.2f} m, {np.count_nonzero(fit > 0.5)} over 0.5 m", good > 0.995)
    print("       worst:", *sorted((w for t in tiles.values() for w in t.get("worst", ())), reverse=True)[:12])
    report("road points on ground made for driving", f"{paved.mean() * 100:.2f} %", paved.mean() > 0.97)
    check_far(report, tiles)
    check_rails(report)
    ferries = json.loads((_folder / "ferries.json").read_text("utf-8"))
    report("ferry lines", f"{len(ferries)}", len(ferries) > 20)

    size = {name: (_folder / name).stat().st_size for name in ("far.owc", "roads.owc", "rails.owc", "ferries.json", "index.json")}
    everything = sum(files.values()) + sum(size.values())
    big = max(files, key=files.get)
    report("size", f"{everything / 1e6:.1f} MB: tiles {sum(files.values()) / 1e6:.1f}, " + ", ".join(f"{k} {v / 1e6:.2f}" for k, v in size.items()), everything < LIMITS["total"])
    report("  largest tile", f"{big} {files[big] / 1e3:.0f} KB; median {np.median(list(files.values())) / 1e3:.0f} KB", files[big] < LIMITS["tile"])
    report("  far city", f"{size['far.owc'] / 1e6:.2f} MB", size["far.owc"] < LIMITS["far"])
    some = [_folder / "tiles" / f"{k}.owt" for k in sorted(files)[::12]]
    for title, paths, n in (("  columns of a tile, KB", some, 14), ("  columns of far.owc, KB", [_folder / "far.owc"], 8), ("  columns of roads.owc, KB", [_folder / "roads.owc"], 8)):
        report(title, ", ".join(f"{k} {v / len(paths) / 1e3:.1f}" for k, v in column_sizes(paths).most_common(n)))
    print("FAILED" if report.bad else "ok")
    sys.exit(bool(report.bad))


if __name__ == "__main__":
    main()
