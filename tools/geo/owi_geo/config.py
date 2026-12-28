"""World pack, projection and cache locations. Local frame: x = east, z = south, metres."""
from __future__ import annotations

import json
import os
import pickle
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parents[3]
WORLD_ID = os.environ.get("OWI_WORLD", "istanbul")


def _pack(world: str) -> dict:
    return json.loads((REPO / "worlds" / world / "world.json").read_text("utf-8"))


PACK = _pack(WORLD_ID)
CACHE = REPO / "tools" / "geo" / ".cache" / WORLD_ID


def cache_of(world: str) -> Path:
    """Cache of another world: beside this one, or in the folder OWI_CACHES, for a second working tree."""
    own = CACHE.with_name(world)
    return own if own.exists() or "OWI_CACHES" not in os.environ else Path(os.environ["OWI_CACHES"]) / world


# A world can grow: each later part is compiled on its own, with the origin and the grid of the first, and join.py puts it in.
# `partOf` names the world or part it lies beside.
BASE_ID: str | None = PACK.get("partOf")
BASE_CACHE = cache_of(BASE_ID) if BASE_ID else None
ROOT_ID = WORLD_ID
while "partOf" in _pack(ROOT_ID):
    ROOT_ID = _pack(ROOT_ID)["partOf"]
PUBLIC = REPO / "public" / "worlds" / ROOT_ID  # what the game reads
OUT = CACHE / "packed" if BASE_ID or "frame" in PACK else PUBLIC  # where pack.py writes

LAT0, LON0 = PACK["origin"]
M_LAT, M_LON = PACK["metresPerDegree"]["lat"], PACK["metresPerDegree"]["lon"]
TILE = PACK["tileSize"]
CELLS = PACK["terrainCells"]
_SIDES = ("west", "south", "east", "north")
# `bounds` is the whole map of the game, `frame` the part of it that is compiled under this name.
WEST, SOUTH, EAST, NORTH = (PACK.get("frame", PACK["bounds"])[k] for k in _SIDES)


def to_local(lon, lat):
    return (np.asarray(lon) - LON0) * M_LON, (LAT0 - np.asarray(lat)) * M_LAT


def to_lonlat(x, z):
    return LON0 + np.asarray(x) / M_LON, LAT0 - np.asarray(z) / M_LAT


def _tiles(west: float, south: float, east: float, north: float) -> tuple[int, int, int, int]:
    """Whole tiles that cover the bounds: first and last column, first and last row."""
    x0, z0 = to_local(west, north)
    x1, z1 = to_local(east, south)
    return int(np.floor(x0 / TILE)), int(np.ceil(x1 / TILE)) - 1, int(np.floor(z0 / TILE)), int(np.ceil(z1 / TILE)) - 1


TX0, TX1, TZ0, TZ1 = _tiles(WEST, SOUTH, EAST, NORTH)
X0, X1, Z0, Z1 = TX0 * TILE, (TX1 + 1) * TILE, TZ0 * TILE, (TZ1 + 1) * TILE


def frame_of(world: str) -> tuple[int, int, int, int]:
    """First and last column, first and last row of what is compiled under this name."""
    pack = _pack(world)
    return _tiles(*(pack.get("frame", pack["bounds"])[k] for k in _SIDES))


BASE_TILES = frame_of(BASE_ID) if BASE_ID else None


def in_base(tx: int, tz: int) -> bool:
    return BASE_TILES is not None and BASE_TILES[0] <= tx <= BASE_TILES[1] and BASE_TILES[2] <= tz <= BASE_TILES[3]


def owned() -> list[tuple[int, int]]:
    """
    The tiles this world makes. A part leaves out what its base has and, if it has an `outline` [[lat, lon], ...], every
    tile whose centre lies outside: that land is seen only from afar.
    """
    tiles = [(tx, tz) for tz in range(TZ0, TZ1 + 1) for tx in range(TX0, TX1 + 1) if not in_base(tx, tz)]
    if "outline" not in PACK:
        return tiles
    ring = np.array([to_local(lon, lat) for lat, lon in PACK["outline"]], float).reshape(-1, 2) / TILE - 0.5
    return [t for t in tiles if _inside(ring, *t)]


def _inside(ring: np.ndarray, x: float, z: float) -> bool:
    (ax, az), (bx, bz) = ring.T, np.roll(ring, -1, axis=0).T
    cut = (az > z) != (bz > z)
    return bool(np.count_nonzero(x < ax[cut] + (z - az[cut]) * (bx[cut] - ax[cut]) / (bz[cut] - az[cut])) % 2)


def save(name: str, value) -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    with open(CACHE / f"{name}.pkl", "wb") as f:
        pickle.dump(value, f, protocol=5)


def load(name: str, cache: Path = CACHE):
    """Only reads files this pipeline wrote itself."""
    with open(cache / f"{name}.pkl", "rb") as f:
        return pickle.load(f)
