"""Use of buildings that carry no tag themselves: from the plot they stand on and the places mapped inside them."""
from __future__ import annotations

from collections import Counter

import numpy as np
import shapely

from .bld_facts import _FAITH, KIND

# plot tag -> (kind, smallest footprint: the guard's hut of a school is not a school)
_PLOTS = {
    ("amenity", "school"): ("school", 120), ("amenity", "kindergarten"): ("school", 80), ("amenity", "university"): ("university", 120), ("amenity", "college"): ("university", 120),
    ("amenity", "hospital"): ("hospital", 120), ("landuse", "military"): ("military", 80), ("landuse", "industrial"): ("industrial", 250), ("amenity", "place_of_worship"): ("mosque", 60),
    ("landuse", "religious"): ("mosque", 60), ("aeroway", "aerodrome"): ("hangar", 1500), ("landuse", "harbour"): ("warehouse", 300), ("landuse", "education"): ("school", 150),
}
# A single place inside that means the whole building.
_INSIDE = {
    ("amenity", "place_of_worship"): ("mosque", 50), ("tourism", "hotel"): ("hotel", 60), ("tourism", "hostel"): ("hotel", 60), ("amenity", "school"): ("school", 150),
    ("amenity", "hospital"): ("hospital", 200), ("amenity", "university"): ("university", 200), ("amenity", "police"): ("public", 60), ("amenity", "townhall"): ("public", 100),
    ("amenity", "courthouse"): ("public", 100), ("amenity", "library"): ("public", 100), ("tourism", "museum"): ("public", 100), ("amenity", "fire_station"): ("public", 100),
    ("amenity", "theatre"): ("public", 200), ("railway", "station"): ("train_station", 150),
    ("amenity", "ferry_terminal"): ("transportation", 40), ("amenity", "bus_station"): ("transportation", 100),
}
_CROWD = 3


def _kind(name: str, religion: str | None) -> int:
    return KIND[_FAITH.get(religion, "mosque") if name == "mosque" else name]


def from_context(kind: np.ndarray, polys: np.ndarray, areas: list[dict], pois: list[dict], log: Counter) -> np.ndarray:
    """Only fills in buildings of kind "yes"."""
    kind = kind.copy()
    size = shapely.area(polys)
    tree = shapely.STRtree(shapely.point_on_surface(polys))
    plots = [a for a in areas if (a["key"], a["value"]) in _PLOTS]
    # Big plots first, so that the mosque inside a campus wins over the campus.
    plots.sort(key=lambda a: -a["poly"].area)
    order, inside = tree.query([a["poly"] for a in plots], predicate="contains")
    blank = kind == 0
    worship: dict[int, int] = {}
    for a, b in zip(order, inside):
        name, smallest = _PLOTS[plots[a]["key"], plots[a]["value"]]
        if not blank[b] or size[b] < smallest:
            continue
        if name == "mosque":
            # One prayer hall per plot, the largest building; the others are fountains, offices and shops.
            if a not in worship or size[b] > size[worship[a]]:
                worship[a] = b
        else:
            kind[b] = KIND[name]
    for a, b in worship.items():
        taken = inside[order == a]
        if not np.isin(kind[taken], [KIND["mosque"], KIND["church"], KIND["synagogue"]]).any():
            kind[b] = _kind("mosque", plots[a]["tags"].get("religion"))
    log["kinds from the plot"] = int((kind != 0).sum() - (~blank).sum())

    nodes = [p for p in pois if p["id"][0] == "n"]
    q, b = shapely.STRtree(polys).query(shapely.points([(p["x"], p["z"]) for p in nodes]), predicate="within")
    crowd = np.bincount(b, minlength=len(polys))
    before = (kind != 0).sum()
    for i, j in zip(q, b):
        rule = _INSIDE.get((nodes[i]["key"], nodes[i]["value"]))
        if rule and blank[j] and crowd[j] <= _CROWD and size[j] >= rule[1]:
            kind[j] = _kind(rule[0], nodes[i]["tags"].get("religion"))
    log["kinds from a place inside"] = int((kind != 0).sum() - before)
    return kind
