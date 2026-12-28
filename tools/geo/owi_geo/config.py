"""World pack, projection and cache locations. Local frame: x = east, z = south, metres."""
from __future__ import annotations

import json
import os
import pickle
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parents[3]
WORLD_ID = os.environ.get("OWI_WORLD", "istanbul")
PACK = json.loads((REPO / "worlds" / WORLD_ID / "world.json").read_text("utf-8"))
CACHE = REPO / "tools" / "geo" / ".cache" / WORLD_ID
OUT = REPO / "public" / "worlds" / WORLD_ID

LAT0, LON0 = PACK["origin"]
M_LAT, M_LON = PACK["metresPerDegree"]["lat"], PACK["metresPerDegree"]["lon"]
TILE = PACK["tileSize"]
CELLS = PACK["terrainCells"]
WEST, SOUTH, EAST, NORTH = (PACK["bounds"][k] for k in ("west", "south", "east", "north"))


def to_local(lon, lat):
    return (np.asarray(lon) - LON0) * M_LON, (LAT0 - np.asarray(lat)) * M_LAT


def to_lonlat(x, z):
    return LON0 + np.asarray(x) / M_LON, LAT0 - np.asarray(z) / M_LAT


# Whole tiles that cover the bounds.
_x0, _z0 = to_local(WEST, NORTH)
_x1, _z1 = to_local(EAST, SOUTH)
TX0, TX1 = int(np.floor(_x0 / TILE)), int(np.ceil(_x1 / TILE)) - 1
TZ0, TZ1 = int(np.floor(_z0 / TILE)), int(np.ceil(_z1 / TILE)) - 1
X0, X1, Z0, Z1 = TX0 * TILE, (TX1 + 1) * TILE, TZ0 * TILE, (TZ1 + 1) * TILE


def save(name: str, value) -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    with open(CACHE / f"{name}.pkl", "wb") as f:
        pickle.dump(value, f, protocol=5)


def load(name: str):
    """Only reads files this pipeline wrote itself."""
    with open(CACHE / f"{name}.pkl", "rb") as f:
        return pickle.load(f)
