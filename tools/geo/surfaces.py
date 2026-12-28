"""
Step 3: the ground. Roads, sidewalks, squares and all other areas with a crisp edge as polygons, road paint,
the class raster, ponds, trees and barriers; one file per tile in .cache/<world>/surfaces/.

    surfaces.py                                     the whole world, 2 processes
    surfaces.py --window 41.0369,28.9851,400        only the tiles within 400 m
"""
from __future__ import annotations

import argparse
import gc
import multiprocessing as mp
import os
import pickle
import sys
import time
import traceback

import numpy as np

from owi_geo.config import CACHE, TILE, owned, to_local
from owi_geo.surf_ground import Ground
from owi_geo.surf_land import POND
from owi_geo.surf_open import OPEN_LAND, open_land
from owi_geo.surf_raster import ground_cells
from owi_geo.surf_scene import Scene

OUT = CACHE / "surfaces"
SCENE: Scene | None = None


def attempt(at: tuple[int, int]) -> tuple[tuple[int, int], float, str]:
    """One tile; an error is reported at the end instead of stopping the other tiles."""
    started = time.perf_counter()
    try:
        tile(at)
        return at, time.perf_counter() - started, ""
    except Exception:
        return at, time.perf_counter() - started, traceback.format_exc()


def tile(at: tuple[int, int]) -> None:
    g = Ground(SCENE, *at)
    surfaces = g.surfaces()
    cells = ground_cells(g, surfaces, TILE)
    marks, deck_marks = SCENE.paint.tile(g, surfaces)
    out = dict(surfaces=surfaces, marks=marks, deck_marks=deck_marks, ground=cells, ponds=list(g.mask.get(POND, [])), trees=SCENE.plants.tile_trees(g, surfaces, cells), barriers=SCENE.plants.tile_barriers(g))
    if OPEN_LAND is not None:
        out["open"] = open_land(g, cells, TILE)
    path = OUT / f"{at[0]}_{at[1]}.pkl"
    part = path.with_suffix(f".{os.getpid()}")
    with open(part, "wb") as f:
        pickle.dump(out, f, protocol=5)
    os.replace(part, path)


def main() -> None:
    global SCENE
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--window", help="lat,lon,radius_m")
    ap.add_argument("--jobs", type=int, default=2)
    args = ap.parse_args()
    started = time.time()
    tiles = owned()
    window = None
    if args.window:
        lat, lon, r = map(float, args.window.split(","))
        x, z = map(float, to_local(lon, lat))
        tiles = [(tx, tz) for tx, tz in tiles if tx * TILE < x + r and (tx + 1) * TILE > x - r and tz * TILE < z + r and (tz + 1) * TILE > z - r]
        window = (min(t[0] for t in tiles) * TILE, min(t[1] for t in tiles) * TILE, (max(t[0] for t in tiles) + 1) * TILE, (max(t[1] for t in tiles) + 1) * TILE)
    SCENE = Scene(window)
    OUT.mkdir(parents=True, exist_ok=True)
    print(f"{len(tiles)} tiles, prepared in {time.time() - started:.0f} s", flush=True)
    gc.collect()
    gc.freeze()
    done = []
    if args.jobs > 1 and len(tiles) > 4:
        with mp.get_context("fork").Pool(args.jobs) as pool:
            for k, one in enumerate(pool.imap_unordered(attempt, tiles, chunksize=4)):
                done.append(one)
                if k % 250 == 249:
                    print(f"  {k + 1} tiles, {time.time() - started:.0f} s", flush=True)
    else:
        done = [attempt(t) for t in tiles]
    times = [t for _, t, _ in done]
    print(f"{len(tiles)} tiles in {time.time() - started:.0f} s; per tile {np.mean(times):.2f} s, slowest {max(times):.2f} s", file=sys.stderr)
    failed = [(at, text) for at, _, text in done if text]
    for at, text in failed:
        print(f"FAILED {at}\n{text}", file=sys.stderr)
    sys.exit(bool(failed))


if __name__ == "__main__":
    main()
