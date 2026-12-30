"""
Step 1: OpenStreetMap objects -> plain Python records in local metres, cached as pickles.

Every later step reads these files instead of the map. Lines are float64 arrays of shape (n, 2) with columns
x, z; areas are shapely polygons in the same frame. Ids are "w<way>" or "r<relation>".
"""
from __future__ import annotations

import json
import re
import sys
import time
from collections import Counter

import numpy as np
import osmium
import shapely
from shapely.geometry import Polygon

from owi_geo.config import CACHE, REPO, X0, X1, Z0, Z1, save, to_local

# Widths that somebody measured, by way id; they beat the tag. The game reads the same table for its lanes (`kit/world/decode-roads.ts`).
WIDTHS = json.loads((REPO / "worlds" / "istanbul" / "widths.json").read_text("utf-8"))
SKIP_HIGHWAY = {"proposed", "construction", "elevator", "platform", "bus_stop", "rest_area", "razed", "abandoned", "corridor", "services", "no"}
RAIL_KINDS = {"rail", "light_rail", "subway", "tram", "funicular", "narrow_gauge", "miniature", "preserved"}
AREA_KEYS = ("landuse", "leisure", "natural", "aeroway", "man_made", "amenity", "highway", "place", "tourism", "historic", "railway", "power", "area:highway", "public_transport", "military", "bridge:support")
POI_KEYS = ("shop", "amenity", "tourism", "historic", "leisure", "highway", "railway", "man_made", "office", "craft", "emergency", "natural", "aeroway", "healthcare", "public_transport")
POI_SKIP = {("natural", "tree"), ("highway", "crossing"), ("highway", "traffic_signals"), ("public_transport", "stop_position")}
BARRIERS = {"wall", "fence", "city_wall", "retaining_wall", "hedge", "guard_rail", "kerb", "handrail", "jersey_barrier", "railing"}
KEEP = re.compile(r"^(name|name:en|ref|operator|religion|denomination|building|height|min_height|layer|level|material|surface|colour|start_date|wikidata|wikipedia|architect|capacity|direction|shelter|bench|cuisine|brand|sport|access|genus|species|leaf_type|artwork_type|memorial|castle_type|tower:type|tower:construction|bridge:structure|barrier|tomb|mooring|ferry|cargo|crossing.*|traffic_signals.*)$")


def number(text: str | None) -> float | None:
    """'12', '12.5 m', '12,5', '4;5' -> metres or count."""
    if not text:
        return None
    m = re.match(r"\s*(-?\d+(?:[.,]\d+)?)", text)
    return float(m[1].replace(",", ".")) if m else None


def line(way) -> np.ndarray | None:
    pts = [(n.lon, n.lat) for n in way.nodes if n.location.valid()]
    if len(pts) < 2:
        return None
    a = np.array(pts)
    x, z = to_local(a[:, 0], a[:, 1])
    return np.column_stack([x, z])


def ring(nodes) -> np.ndarray:
    a = np.array([(n.lon, n.lat) for n in nodes])
    x, z = to_local(a[:, 0], a[:, 1])
    return np.column_stack([x, z])


def polygons(area) -> list[Polygon]:
    out = []
    for outer in area.outer_rings():
        shell = ring(outer)
        if len(shell) < 4:
            continue
        holes = [h for h in (ring(i) for i in area.inner_rings(outer)) if len(h) >= 4]
        p = Polygon(shell, holes)
        if not p.is_valid:
            p = shapely.make_valid(p)
        out.extend(g for g in shapely.get_parts(p) if g.geom_type == "Polygon" and g.area > 0.5)
    return out


def hits(b) -> bool:
    return b[2] >= X0 and b[0] <= X1 and b[3] >= Z0 and b[1] <= Z1


def kept(tags) -> dict[str, str]:
    return {t.k: t.v for t in tags if KEEP.match(t.k)}


def main() -> None:
    started = time.time()
    buildings, roads, rails, areas, coast, pois, trees, tree_rows, barriers, admin, routes = ([] for _ in range(11))
    crossings, signals = {}, {}
    fp = osmium.FileProcessor(str(CACHE / "world.osm.pbf")).with_areas().with_filter(osmium.filter.EmptyTagFilter())
    for o in fp:
        t = o.tags
        if o.is_node():
            x, z = (float(v) for v in to_local(o.location.lon, o.location.lat))
            if not (X0 <= x <= X1 and Z0 <= z <= Z1):
                continue
            if t.get("natural") == "tree":
                trees.append((x, z, t.get("leaf_type"), t.get("genus") or t.get("species"), number(t.get("height"))))
            if t.get("highway") == "traffic_signals" or t.get("crossing") == "traffic_signals":
                signals[o.id] = (x, z)
            if t.get("highway") == "crossing" or "crossing" in t:
                crossings[o.id] = (x, z, t.get("crossing") or "", t.get("crossing:markings") or "")
            for k in POI_KEYS:
                v = t.get(k)
                if v and v != "no" and (k, v) not in POI_SKIP:
                    pois.append(dict(id=f"n{o.id}", key=k, value=v, x=x, z=z, name=t.get("name"), tags=kept(t)))
                    break
        elif o.is_way():
            hw, rw = t.get("highway"), t.get("railway")
            if hw and hw not in SKIP_HIGHWAY and not (t.get("area") == "yes"):
                p = line(o)
                if p is not None:
                    roads.append(dict(
                        id=o.id, cls=hw, name=t.get("name") or "", ref=t.get("ref") or "", pts=p, nodes=[n.ref for n in o.nodes if n.location.valid()],
                        lanes=number(t.get("lanes")), lanes_fwd=number(t.get("lanes:forward")), lanes_back=number(t.get("lanes:backward")),
                        oneway=t.get("oneway") or ("yes" if t.get("junction") in ("roundabout", "circular") or hw == "motorway" else ""),
                        width=WIDTHS.get(str(o.id)) or number(t.get("width")), maxspeed=number(t.get("maxspeed")), bridge=t.get("bridge", "no") != "no",
                        tunnel=t.get("tunnel", "no") not in ("no",), covered=t.get("covered", "no") == "yes", layer=int(number(t.get("layer")) or 0), surface=t.get("surface") or "",
                        sidewalk=t.get("sidewalk") or "", junction=t.get("junction") or "", service=t.get("service") or "", access=t.get("access") or "",
                        incline=t.get("incline") or "", steps=number(t.get("step_count")), indoor=t.get("indoor", "no") != "no", foot=t.get("foot") or "",
                    ))
            if rw in RAIL_KINDS or t.get("aerialway") in ("cable_car", "gondola"):
                p = line(o)
                if p is not None:
                    rails.append(dict(id=o.id, kind=rw or "aerialway", name=t.get("name") or "", ref=t.get("ref") or "", pts=p, nodes=[n.ref for n in o.nodes if n.location.valid()],
                                      bridge=t.get("bridge", "no") != "no", tunnel=t.get("tunnel", "no") != "no", layer=int(number(t.get("layer")) or 0), service=t.get("service") or "", gauge=number(t.get("gauge")), usage=t.get("usage") or ""))
            if t.get("natural") == "coastline":
                p = line(o)
                if p is not None:
                    coast.append(p)
            if t.get("natural") == "tree_row":
                p = line(o)
                if p is not None:
                    tree_rows.append(p)
            b = t.get("barrier")
            if b in BARRIERS or t.get("historic") == "citywalls":
                p = line(o)
                if p is not None:
                    barriers.append(dict(id=o.id, kind="city_wall" if t.get("historic") == "citywalls" else b, pts=p, height=number(t.get("height")), name=t.get("name")))
            if t.get("route") == "ferry":
                p = line(o)
                if p is not None:
                    routes.append(dict(id=f"w{o.id}", type="ferry", name=t.get("name") or "", ref=t.get("ref") or "", colour=t.get("colour"), members=[], pts=p))
        elif o.is_relation():
            if t.get("type") == "route" and t.get("route") in ("tram", "subway", "train", "light_rail", "funicular", "ferry", "bus", "aerialway"):
                routes.append(dict(id=f"r{o.id}", type=t["route"], name=t.get("name") or "", ref=t.get("ref") or "", colour=t.get("colour"), members=[(m.type, m.ref, m.role) for m in o.members], pts=None))
        elif o.is_area():
            oid = f"{'w' if o.from_way() else 'r'}{o.orig_id()}"
            if t.get("boundary") == "administrative":
                if t.get("admin_level") in ("6", "8"):
                    for p in polygons(o):
                        admin.append(dict(id=oid, level=int(t["admin_level"]), name=t.get("name") or "", poly=p))
                continue
            is_building = t.get("building", "no") != "no" or t.get("building:part", "no") != "no"
            key = None if is_building else next((k for k in AREA_KEYS if t.get(k, "no") != "no"), None)
            if not is_building and key is None:
                if t.get("natural") != "water" and "water" not in t and "waterway" not in t:
                    continue
                key = "waterway"
            for i, p in enumerate(polygons(o)):
                if not hits(p.bounds):
                    continue
                if is_building:
                    buildings.append(dict(
                        id=oid, n=i, poly=p, part=t.get("building", "no") == "no", kind=t.get("building") or t.get("building:part"), height=number(t.get("height")), min_height=number(t.get("min_height")),
                        levels=number(t.get("building:levels")), min_level=number(t.get("building:min_level")), roof=t.get("roof:shape"), roof_height=number(t.get("roof:height")), roof_levels=number(t.get("roof:levels")),
                        colour=t.get("building:colour"), roof_colour=t.get("roof:colour"), material=t.get("building:material"), name=t.get("name"), amenity=t.get("amenity"), religion=t.get("religion"),
                        shop=t.get("shop"), tourism=t.get("tourism"), historic=t.get("historic"), office=t.get("office"), layer=int(number(t.get("layer")) or 0), location=t.get("location")))
                else:
                    areas.append(dict(id=oid, key=key, value=t.get(key) or t.get("waterway") or "", poly=p, name=t.get("name"), tags=kept(t), water=t.get("natural") == "water" or key == "waterway"))
                for k in ("shop", "amenity", "tourism", "leisure", "historic", "railway", "aeroway"):
                    v = t.get(k)
                    if i == 0 and v and v != "no" and (is_building or t.get("name")):
                        c = p.representative_point()
                        pois.append(dict(id=oid, key=k, value=v, x=c.x, z=c.y, name=t.get("name"), tags=kept(t)))
                        break
    out = dict(buildings=buildings, roads=roads, rails=rails, areas=areas, coast=coast, pois=pois, trees=trees, tree_rows=tree_rows, barriers=barriers, admin=admin, routes=routes, crossings=crossings, signals=signals)
    for name, value in out.items():
        save(name, value)
    print({k: len(v) for k, v in out.items()})
    print("alan:", Counter((a["key"], a["value"]) for a in areas).most_common(12))
    print("rotalar:", Counter(r["type"] for r in routes), f"{time.time() - started:.0f} s", file=sys.stderr)


if __name__ == "__main__":
    main()
