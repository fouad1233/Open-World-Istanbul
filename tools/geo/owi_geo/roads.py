"""
Road facts that several steps need: class, lanes, widths. Terrain, surfaces and the road graph must agree on
them, so every step asks here and nobody guesses again.
"""
from __future__ import annotations

# Order = ROAD_CLASSES in src/kit/world/tables.ts.
CLASSES = ["motorway", "trunk", "primary", "secondary", "tertiary", "residential", "living", "service", "pedestrian", "footway", "steps", "cycleway", "track", "busway"]
CLASS_INDEX = {c: i for i, c in enumerate(CLASSES)}

_FROM_OSM = {
    "motorway": "motorway", "motorway_link": "motorway", "trunk": "trunk", "trunk_link": "trunk", "primary": "primary", "primary_link": "primary",
    "secondary": "secondary", "secondary_link": "secondary", "tertiary": "tertiary", "tertiary_link": "tertiary",
    "residential": "residential", "unclassified": "residential", "road": "residential", "living_street": "living", "service": "service",
    "pedestrian": "pedestrian", "footway": "footway", "path": "footway", "platform": "footway", "bridleway": "track",
    "steps": "steps", "cycleway": "cycleway", "track": "track", "busway": "busway", "bus_guideway": "busway", "raceway": "service",
}

# class -> lanes per direction when two-way, lanes when one-way, lane width, sidewalk width, speed limit
_DEFAULTS = {
    "motorway": (3, 3, 3.6, 0.0, 110), "trunk": (2, 3, 3.5, 0.0, 82), "primary": (2, 2, 3.3, 2.6, 50), "secondary": (1, 2, 3.2, 2.4, 50),
    "tertiary": (1, 1, 3.2, 2.0, 50), "residential": (1, 1, 2.8, 1.5, 30), "living": (1, 1, 2.6, 1.2, 20), "service": (1, 1, 2.5, 0.0, 20),
    "busway": (1, 1, 3.6, 0.0, 50), "track": (1, 1, 1.6, 0.0, 20),
}
_WALK_WIDTH = {"pedestrian": 6.0, "footway": 2.0, "steps": 2.2, "cycleway": 2.2}

DRIVABLE = frozenset(_DEFAULTS)


def road_class(road: dict) -> str | None:
    """Class of an extracted road record, None = not part of the game."""
    if road["indoor"] or road["cls"] not in _FROM_OSM:
        return None
    return _FROM_OSM[road["cls"]]


def is_link(road: dict) -> bool:
    return road["cls"].endswith("_link")


def one_way(road: dict) -> int:
    """1 = along the points, -1 = against them, 0 = both ways."""
    v = road["oneway"]
    return -1 if v == "-1" else 1 if v in ("yes", "true", "1", "reversible", "alternating") else 0


def lanes(road: dict) -> tuple[int, int]:
    """Lanes along and against the direction of the points."""
    c = road_class(road)
    if c not in _DEFAULTS:
        return 0, 0
    both, single, *_ = _DEFAULTS[c]
    total = int(road["lanes"]) if road["lanes"] and 0 < road["lanes"] <= 12 else 0
    way = one_way(road)
    if way:
        n = total or (1 if is_link(road) or road["service"] or c == "service" else single)
        return (n, 0) if way > 0 else (0, n)
    f, b = int(road["lanes_fwd"] or 0), int(road["lanes_back"] or 0)
    if f and b:
        return f, b
    if total >= 2:
        return total - total // 2, total // 2
    return both, both


def carriageway(road: dict) -> float:
    """Metres from kerb to kerb. Narrow two-way streets share one and a half lanes, like the real ones."""
    c = road_class(road)
    if c in _WALK_WIDTH:
        w = road["width"]
        return min(max(w, 1.0), 40.0) if w else _WALK_WIDTH[c]
    if road["width"] and 2.0 <= road["width"] <= 45:
        return float(road["width"])
    _, _, lane, _, _ = _DEFAULTS[c]
    f, b = lanes(road)
    if c in ("residential", "living", "service") and f == b == 1 and not road["lanes"]:
        return {"residential": 5.6, "living": 4.6, "service": 3.6}[c]
    shoulder = {"motorway": 2.5, "trunk": 1.0}.get(c, 0.4 if f and b else 0.6)
    return (f + b) * lane + shoulder


def sidewalks(road: dict) -> tuple[float, float]:
    """Sidewalk width on the left and right of the points; 0 = none."""
    c = road_class(road)
    if c not in _DEFAULTS:
        return 0.0, 0.0
    w = _DEFAULTS[c][3]
    if is_link(road) or road["service"] or road["junction"] in ("roundabout", "circular"):
        w = 0.0
    tag = road["sidewalk"]
    if tag in ("no", "none", "separate"):
        return 0.0, 0.0
    w = w or (1.5 if tag in ("both", "left", "right", "yes") else 0.0)
    return (w if tag != "right" else 0.0), (w if tag != "left" else 0.0)


def speed_limit(road: dict) -> int:
    c = road_class(road)
    if road["maxspeed"] and 5 <= road["maxspeed"] <= 140:
        return int(road["maxspeed"])
    return _DEFAULTS[c][4] if c in _DEFAULTS else 5


def cobbled(road: dict) -> bool:
    return road["surface"] in ("sett", "cobblestone", "unhewn_cobblestone", "paving_stones", "cobblestone:flattened")
