"""
Checks the written tiles against the promises in `buildings.py` and draws them from above.

    python -m owi_geo.bld_report                                numbers for the whole world
    python -m owi_geo.bld_report --pictures <folder> [--radius 300] [--at 41.017,28.971 --name eminonu]
"""
from __future__ import annotations

import argparse
import pickle
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import shapely
from PIL import Image, ImageDraw

from .bld_edges import DOOR, PARTY, SHOPS, STREET
from .bld_facts import KINDS
from .config import CACHE, TILE, load, to_local

VIEWS = {"eminonu": (41.0165, 28.9705), "balat": (41.0305, 28.9480), "levent": (41.0810, 29.0105), "kadikoy": (40.9893, 29.0265), "besiktas": (41.0435, 29.0055)}
STEPS = [(4, "#2f4b7c", "to 1 floor"), (7.5, "#3f7fa6", "2"), (10.5, "#59a89c", "3"), (13.7, "#9cc069", "4"), (16.8, "#f0cf4f", "5"), (20, "#f0a03c", "6"), (26, "#e4663a", "7-8"), (45, "#c02f45", "to 14"), (90, "#8d1f6b", "to 28"), (999, "#ffffff", "towers")]


def read(folder: Path, tx: int, tz: int) -> dict | None:
    path = folder / f"{tx}_{tz}.pkl"
    return pickle.loads(path.read_bytes()) if path.exists() else None


def numbers(folder: Path) -> None:
    hoods = load("neighbourhoods")
    count, tiles = Counter(), 0
    bad = defaultdict(list)
    heights = defaultdict(list)
    kinds = Counter()
    for path in sorted(folder.glob("*.pkl")):
        tx, tz = (int(v) for v in path.stem.split("_"))
        t = pickle.loads(path.read_bytes())
        tiles += 1
        ids = [b["osm"] for b in t["buildings"]]
        if ids != sorted(ids):
            bad["not sorted"].append(path.stem)
        polys = shapely.polygons([shapely.linearrings(b["rings"][0]) for b in t["buildings"]]) if ids else np.array([])
        for b, ok in zip(t["buildings"], shapely.is_valid(polys)):
            key = b["osm"]
            flags = np.concatenate(b["edges"])
            area = [np.dot(r[:, 0], np.roll(r[:, 1], -1)) - np.dot(np.roll(r[:, 0], -1), r[:, 1]) for r in b["rings"]]
            if not ok:
                bad["ring not simple"].append(key)
            if area[0] >= 0 or any(a <= 0 for a in area[1:]):
                bad["wrong orientation"].append(key)
            if ((flags & DOOR) > 0).sum() != 1:
                bad["not exactly one door"].append(key)
            if ((flags & DOOR > 0) & (flags & PARTY > 0)).any():
                bad["door in a party wall"].append(key)
            if ((flags & PARTY > 0) & (flags & (STREET | SHOPS) > 0)).any():
                bad["party wall with a front"].append(key)
            if not b["estimate"] > 0 or (b["height"] and abs(b["height"] - b["estimate"]) > 0.02):
                bad["estimate missing or not equal to the known height"].append(key)
            if max(np.abs(r - (np.array([tx, tz]) + 0.5) * TILE).max() for r in b["rings"]) >= 512:
                bad["too far from its tile"].append(key)
            count["buildings"] += 1
            count["with a street edge"] += bool((flags & STREET).any())
            count["with a party wall"] += bool((flags & PARTY).any())
            count["with shop fronts"] += bool((flags & SHOPS).any())
            count["door on a street edge"] += bool(((flags & DOOR > 0) & (flags & STREET > 0)).any())
            count["height or floors from the map"] += bool(b["height"] or b["levels"])
            count["edges"] += len(flags)
            for name, f in (("street edges", STREET), ("party edges", PARTY), ("shop edges", SHOPS)):
                count[name] += int((flags & f > 0).sum())
            kinds[KINDS[b["kind"]]] += 1
            heights[hoods[b["neighbourhood"]]["municipality"] or "(open water)"].append(b["estimate"])
        for p in t["places"]:
            count["places"] += 1
            count["places on a building"] += p["building"] >= 0
            if p["building"] >= len(ids):
                bad["place without its building"].append(p["type"])
    print(f"{tiles} tiles")
    for k, v in count.items():
        share = f"{v / count['buildings']:7.1%}" if k.startswith(("with", "door", "height")) else ""
        print(f"  {v:>9,} {share:>7}  {k}")
    print("  faults:", {k: (len(v), v[:3]) for k, v in bad.items()} or "none")
    print("  kinds:", ", ".join(f"{k} {v:,}" for k, v in kinds.most_common()))
    edges = [0] + [s[0] for s in STEPS]
    print(f"  {'metres to':<16}{'n':>7}" + "".join(f"{e:>7}" for e in edges[1:-1]) + "   more")
    for k, v in sorted(heights.items(), key=lambda kv: -len(kv[1])):
        h = np.histogram(v, edges)[0] / len(v)
        print(f"  {k:<16}{len(v):>7,}" + "".join(f"{x:>7.1%}" for x in h))


def _tiles_around(folder: Path, x: float, z: float, r: float):
    for tx in range(int((x - r - 60) // TILE), int((x + r + 60) // TILE) + 1):
        for tz in range(int((z - r - 60) // TILE), int((z + r + 60) // TILE) + 1):
            if t := read(folder, tx, tz):
                yield t


def picture(folder: Path, at: tuple[float, float], radius: float, mode: str, size: int = 1400) -> Image.Image:
    """`height`: colour = metres to the wall top. `edges`: blue street, orange shops, red party, green dot door, black tick place."""
    x, z = (float(v) for v in to_local(at[1], at[0]))
    k = size / radius / 2
    im = Image.new("RGB", (size, size), "#1c1f24" if mode == "height" else "#f4f2ee")
    d = ImageDraw.Draw(im)
    put = lambda p: [((a - x + radius) * k, (b - z + radius) * k) for a, b in p]
    for r in load("roads"):
        if abs(r["pts"][0, 0] - x) < radius * 2 and abs(r["pts"][0, 1] - z) < radius * 2:
            d.line(put(r["pts"]), fill="#3a3f48" if mode == "height" else "#d4cfc6", width=3)
    rows = list(_tiles_around(folder, x, z, radius))
    for t in rows:
        for b in t["buildings"]:
            if mode == "height":
                d.polygon(put(b["rings"][0]), fill=next(c for h, c, _ in STEPS if b["estimate"] <= h), outline="#101215")
                if b["height"] or b["levels"]:
                    cx, cz = put([b["rings"][0].mean(axis=0)])[0]
                    d.ellipse((cx - 2, cz - 2, cx + 2, cz + 2), fill="black")
            else:
                d.polygon(put(b["rings"][0]), fill="#e6e1d8")
        if mode == "edges":
            for b in t["buildings"]:
                for ring, flags in zip(b["rings"], b["edges"]):
                    p = put(np.vstack([ring, ring[:1]]))
                    for i, f in enumerate(flags):
                        c = "#e07b00" if f & SHOPS else "#2a63c9" if f & STREET else "#d22b2b" if f & PARTY else "#9a958c"
                        d.line([p[i], p[i + 1]], fill=c, width=3 if f & 11 else 1)
                    for i in np.flatnonzero(flags & DOOR):
                        mx, mz = (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2
                        d.ellipse((mx - 4, mz - 4, mx + 4, mz + 4), fill="#12a150")
            for q in t["places"]:
                a, b2 = put([(q["x"], q["z"]), (q["x"] - np.sin(q["yaw"]) * 2.2, q["z"] - np.cos(q["yaw"]) * 2.2)])
                d.line([a, b2], fill="black" if q["building"] >= 0 else "#b0179e", width=2)
    if mode == "height":
        for i, (_, c, text) in enumerate(STEPS):
            d.rectangle((10, 10 + i * 20, 26, 26 + i * 20), fill=c)
            d.text((32, 12 + i * 20), text, fill="white")
    return im


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("--pictures")
    args.add_argument("--radius", type=float, default=300)
    args.add_argument("--at")
    args.add_argument("--name", default="place")
    args.add_argument("--window", action="store_true", help="read the tiles of `buildings.py --window`")
    a = args.parse_args()
    folder = CACHE / ("buildings-window" if a.window else "buildings")
    if a.pictures:
        views = {a.name: tuple(float(v) for v in a.at.split(","))} if a.at else VIEWS
        Path(a.pictures).mkdir(parents=True, exist_ok=True)
        for name, at in views.items():
            for mode in ("height", "edges"):
                picture(folder, at, a.radius, mode).save(Path(a.pictures) / f"{name}-{mode}.png")
    else:
        numbers(folder)
