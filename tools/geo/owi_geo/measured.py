"""
What somebody measured on the spot, `worlds/istanbul/measured.json`. It beats OpenStreetMap.

    widths   OSM way -> metres from kerb to kerb
    points   points of streets that lie elsewhere, [lat, lon] -> [lat, lon]; every line through the point follows
    paving   carriageway with a crisp outline where a street is no band of even width: corners and mouths, highest first

The game reads widths and points too (`kit/world/decode-roads.ts`), so lanes and paving agree without a new `roads.owc`.
"""
from __future__ import annotations

import json

import numpy as np
from shapely.geometry import Polygon

from .config import REPO, to_local

_FILE = json.loads((REPO / "worlds" / "istanbul" / "measured.json").read_text("utf-8"))
WIDTHS: dict[str, float] = _FILE["widths"]
_POINTS = [tuple(np.array(to_local(lon, lat)) for lat, lon in (p["from"], p["to"])) for p in _FILE["points"]]
REACH = 0.3


def moved(line: np.ndarray) -> np.ndarray:
    """The line with its measured points, in local metres."""
    for old, new in _POINTS:
        line[np.hypot(*(line - old).T) < REACH] = new
    return line


def paving() -> list[tuple[str, Polygon]]:
    return [(p["ground"], Polygon([to_local(lon, lat) for lat, lon in p["polygon"]])) for p in _FILE["paving"]]
