"""
Tags that only the ground surfaces need and the common records do not carry: the kind of tunnel, sidewalk ways,
turn lanes, parking kinds, the direction of a traffic light, and lines of airfields and piers.
"""
from __future__ import annotations

import osmium

from .config import CACHE, load, save, to_local

NAME = "surf_osm"
PBF = CACHE / "world.osm.pbf"


def _line(way):
    pts = [(n.lon, n.lat) for n in way.nodes if n.location.valid()]
    if len(pts) < 2:
        return None
    lon, lat = zip(*pts)
    x, z = to_local(lon, lat)
    return list(zip(x.tolist(), z.tolist()))


def _metres(text: str | None, default: float) -> float:
    try:
        return float((text or "").split()[0].replace(",", "."))
    except (ValueError, IndexError):
        return default


def _scan() -> dict:
    tunnel, walk, turns, parking, signal, lines = {}, {}, {}, {}, {}, []
    fp = osmium.FileProcessor(str(PBF)).with_locations().with_filter(osmium.filter.EmptyTagFilter())
    for o in fp:
        t = o.tags
        if o.is_node():
            if t.get("highway") == "traffic_signals":
                signal[o.id] = t.get("traffic_signals:direction") or t.get("direction") or ""
            continue
        if t.get("amenity") == "parking" and "parking" in t:
            parking[f"{'w' if o.is_way() else 'r'}{o.id}"] = t["parking"]
        if not o.is_way():
            continue
        if "highway" in t:
            if t.get("tunnel", "no") != "no":
                tunnel[o.id] = t["tunnel"]
            if "footway" in t:
                walk[o.id] = t["footway"]
            both = t.get("turn:lanes")
            if both or "turn:lanes:forward" in t or "turn:lanes:backward" in t:
                turns[o.id] = (both or t.get("turn:lanes:forward") or "", t.get("turn:lanes:backward") or "")
        kind = {"runway": "runway", "taxiway": "taxiway"}.get(t.get("aeroway", "")) or ("pier" if t.get("man_made") == "pier" and not o.is_closed() else None)
        if kind:
            pts = _line(o)
            if pts:
                lines.append((kind, _metres(t.get("width"), {"runway": 45.0, "taxiway": 23.0, "pier": 3.0}[kind]), pts))
    return dict(tunnel=tunnel, walk=walk, turns=turns, parking=parking, signal=signal, lines=lines)


def side_tags() -> dict:
    """Read once, then from the cache as long as the map file is the same."""
    stamp = PBF.stat().st_mtime
    if (CACHE / f"{NAME}.pkl").exists():
        got = load(NAME)
        if got["stamp"] == stamp:
            return got
    got = _scan() | {"stamp": stamp}
    save(NAME, got)
    return got
