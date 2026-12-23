"""
What every wall looks at: a neighbour, a street, a shopping street, and which one carries the entrance.
Edge i runs from vertex i to the next vertex of its ring; outside is on its right on a map with north up.
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import shapely
from scipy.spatial import cKDTree

from .bld_clean import _flat
from .bld_facts import KIND
from .bld_source import fold
from .roads import carriageway, road_class

STREET, PARTY, DOOR, SHOPS = 1, 2, 4, 8
# From this height on a building has no back: all its open walls count as main facades.
TOWER = 45.0

TOUCH = 0.35
SIGHT = 18.0
RAY_START = 0.4

# class -> (how much a facade wants to face it, how far away it still counts)
_ROADS = {
    "motorway": (0.15, 18), "trunk": (0.35, 18), "primary": (1.0, 18), "secondary": (1.0, 18), "tertiary": (1.0, 18), "residential": (1.0, 18), "living": (1.0, 18),
    "service": (0.6, 12), "pedestrian": (1.1, 18), "footway": (0.5, 9), "steps": (0.6, 8), "cycleway": (0.2, 6), "track": (0.4, 8), "busway": (0.3, 12), "square": (1.0, 18),
}
_CLASSES = list(_ROADS)
_WANT = np.array([_ROADS[c][0] for c in _CLASSES])
_REACH = np.array([_ROADS[c][1] for c in _CLASSES], float)
_MAIN = np.isin(_CLASSES, ["primary", "secondary", "tertiary"])
_WALKED = np.isin(_CLASSES, ["pedestrian", "square"])


@dataclass
class Edges:
    """All walls of all buildings as flat arrays; `ring` and `poly` are the start offsets of rings and buildings."""
    xy: np.ndarray
    ring: np.ndarray
    poly: np.ndarray
    after: np.ndarray
    building: np.ndarray
    outer: np.ndarray
    length: np.ndarray
    direction: np.ndarray
    normal: np.ndarray

    def middle(self, i: np.ndarray, at: float | np.ndarray = 0.5) -> np.ndarray:
        return self.xy[i] + self.direction[i] * (self.length[i] * at)[:, None]

    def lines(self, i: np.ndarray) -> np.ndarray:
        return shapely.linestrings(np.stack([self.xy[i], self.xy[self.after[i]]], axis=1))


def edges_of(polys: np.ndarray) -> Edges:
    xy, ring, poly = _flat(polys)
    size = np.diff(ring)
    n = np.arange(len(xy))
    ring_of = np.repeat(np.arange(len(size)), size)
    after = np.where(n == ring[ring_of + 1] - 1, ring[ring_of], n + 1)
    building_of_ring = np.repeat(np.arange(len(poly) - 1), np.diff(poly))
    d = xy[after] - xy
    length = np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-6)
    d = d / length[:, None]
    outer = np.zeros(len(size), bool)
    outer[poly[:-1]] = True
    return Edges(xy, ring, poly, after, building_of_ring[ring_of], outer[ring_of], length, d, np.column_stack([-d[:, 1], d[:, 0]]))


def touching(e: Edges, polys: np.ndarray, chunk: slice, tree: shapely.STRtree) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """-> (edge, neighbour, covered share of the edge) for the edges in `chunk`."""
    i = np.arange(chunk.start, chunk.stop)
    lines = e.lines(i)
    q, b = tree.query(lines, predicate="dwithin", distance=TOUCH)
    other = e.building[i[q]] != b
    q, b = q[other], b[other]
    near = shapely.buffer(polys[b], TOUCH, quad_segs=1, join_style="mitre")
    share = shapely.length(shapely.intersection(lines[q], near)) / e.length[i[q]]
    keep = share > 0.05
    return i[q[keep]], b[keep], share[keep]


def party_edges(e: Edges, contacts, top: np.ndarray, bottom: np.ndarray) -> np.ndarray:
    """
    Blind walls: at least half covered by neighbours that also reach along more than half of the wall's height. A
    shed in front of a house does not count, nor does the lower segment of a tower for the one that stands on it.
    """
    i, b, share = contacts
    own = e.building[i]
    beside = np.minimum(top[b], top[own]) - np.maximum(bottom[b], bottom[own])
    s = beside >= 0.55 * (top[own] - bottom[own])
    return np.bincount(i[s], share[s], len(e.xy)) >= 0.5


class Roads:
    """Streets and squares as areas, with the class that decides how a facade treats them."""

    def __init__(self, roads: list[dict], areas: list[dict]):
        rows = []
        for r in roads:
            c = road_class(r)
            if c is None or r["tunnel"] or r["bridge"] or r["layer"] < 0:
                continue
            rows.append((r["pts"], carriageway(r) / 2, _CLASSES.index(c), 0.7 if r["service"] else 1.0, fold(r["name"]) if r["name"] else ""))
        self.lines = np.array([shapely.LineString(r[0]) for r in rows])
        bands = shapely.buffer(self.lines, np.array([r[1] for r in rows]), quad_segs=3, cap_style="flat")
        squares = [a["poly"] for a in areas if (a["key"], a["value"]) in (("highway", "pedestrian"), ("place", "square"), ("amenity", "marketplace"))]
        self.areas = np.concatenate([bands, np.array(squares, object)])
        k = len(squares)
        self.cls = np.array([r[2] for r in rows] + [_CLASSES.index("square")] * k)
        self.weight = np.array([r[3] for r in rows] + [1.0] * k)
        self.name = np.array([r[4] for r in rows] + [""] * k)
        shapely.prepare(self.areas)
        self.tree = shapely.STRtree(self.areas)
        self.line_tree = shapely.STRtree(self.lines)


def street_contacts(e: Edges, polys: np.ndarray, tree: shapely.STRtree, see_through: np.ndarray, roads: Roads, street: np.ndarray, i: np.ndarray) -> dict[str, np.ndarray]:
    """
    Looks straight out of the walls `i` and returns the best road each of them faces: edge, road, distance to
    its near side, score. Long walls look out three times.
    """
    long = e.length[i] > 14
    edge = np.concatenate([i, i[long], i[long]])
    at = np.concatenate([np.full(len(i), 0.5), np.full(long.sum(), 0.18), np.full(long.sum(), 0.82)])
    n = e.normal[edge]
    a = e.middle(edge, at) + n * RAY_START
    rays = shapely.linestrings(np.stack([a, a + n * (SIGHT - RAY_START)], axis=1))
    r, road = roads.tree.query(rays, predicate="intersects")
    origin = shapely.points(a)
    hit = shapely.distance(origin[r], shapely.intersection(rays[r], roads.areas[road])) + RAY_START
    keep = hit <= _REACH[roads.cls[road]]
    r, road, hit = r[keep], road[keep], hit[keep]

    # Another building in between hides the road.
    far = np.zeros(len(edge))
    np.maximum.at(far, r, hit)
    asked = np.flatnonzero(far > RAY_START + 0.05)
    view = shapely.linestrings(np.stack([a[asked], a[asked] + n[asked] * (far[asked] - RAY_START)[:, None]], axis=1))
    q, b = tree.query(view, predicate="intersects")
    solid = ~see_through[b]
    q, b = q[solid], b[solid]
    wall = np.full(len(edge), np.inf)
    np.minimum.at(wall, asked[q], shapely.distance(origin[asked[q]], shapely.intersection(view[q], polys[b])) + RAY_START)
    keep = hit <= wall[r] + 0.01
    r, road, hit = r[keep], road[keep], hit[keep]

    owner = e.building[edge[r]]
    address = (street[owner] != "") & (street[owner] == roads.name[road])
    score = _WANT[roads.cls[road]] * roads.weight[road] * (1 - 0.5 * hit / SIGHT) * np.where(address, 1.6, 1.0) * np.where(at[r] == 0.5, 1.0, 0.9)
    order = np.lexsort((-score, edge[r]))
    first = order[np.unique(edge[r][order], return_index=True)[1]]
    return {"edge": edge[r][first], "road": road[first], "distance": hit[first], "score": score[first], "at": a[r][first] + n[r][first] * hit[first][:, None]}


def best_front(e: Edges, contacts: dict[str, np.ndarray], roads: Roads, count: int) -> tuple[np.ndarray, np.ndarray]:
    """Class number and distance of the road that every building faces, (-1, 30 m) without one."""
    order = np.argsort(contacts["score"], kind="stable")
    b = e.building[contacts["edge"][order]]
    cls, distance = np.full(count, -1.0), np.full(count, 30.0)
    cls[b], distance[b] = roads.cls[contacts["road"][order]], contacts["distance"][order]
    return cls, distance


_NO_SHOPS = np.isin(np.arange(len(KIND)), [KIND[k] for k in ("industrial", "warehouse", "school", "university", "hospital", "mosque", "church", "synagogue", "stadium", "garage", "roof", "greenhouse", "shed", "ruins", "tower", "military", "terminal", "hangar", "construction", "house")])


def shop_edges(e: Edges, contacts: dict[str, np.ndarray], roads: Roads, trade: np.ndarray, kind: np.ndarray, centre: np.ndarray, area: np.ndarray, top: np.ndarray) -> np.ndarray:
    """Which contacts look at a shopping street: mapped shops around, or a main road through a dense quarter."""
    at, c, d = contacts["at"], roads.cls[contacts["road"]], contacts["distance"]
    b = e.building[contacts["edge"]]
    shops = cKDTree(trade).query_ball_point(at, 40.0, return_length=True, workers=2) if len(trade) else np.zeros(len(at), int)
    # Built-up share within 80 m of the building.
    tree = cKDTree(centre)
    around = tree.query_ball_point(centre, 80.0, return_length=True, workers=2)
    typical = np.median(area)
    dense = (around * typical / (np.pi * 80.0**2))[b] > 0.22
    busy = (shops >= 4) | ((shops >= 2) & (_MAIN[c] | _WALKED[c])) | (_MAIN[c] & dense)
    street = (_WANT[c] >= 0.5) & (d <= 9.0)
    return busy & street & ~_NO_SHOPS[kind[b]] & (e.length[contacts["edge"]] >= 2.5) & (top[b] >= 2.8) & (area[b] >= 25)


def mapped_doors(e: Edges, points: np.ndarray, weights: np.ndarray, tree: shapely.STRtree) -> np.ndarray:
    """Weight of the best mapped entrance on every wall, 0 = none."""
    out = np.zeros(len(e.xy))
    if not len(points):
        return out
    q, b = tree.query(shapely.points(points), predicate="dwithin", distance=0.6)
    for p, k in zip(q, b):
        i = np.arange(e.ring[e.poly[k]], e.ring[e.poly[k] + 1])
        rel = points[p] - e.xy[i]
        along = np.clip((rel * e.direction[i]).sum(1), 0, e.length[i])
        gap = np.hypot(*(rel - e.direction[i] * along[:, None]).T)
        j = i[gap.argmin()]
        if gap.min() < 0.6:
            out[j] = max(out[j], weights[p])
    return out


def door_edges(e: Edges, party: np.ndarray, contacts: dict[str, np.ndarray], doors: np.ndarray, count: int) -> np.ndarray:
    """
    One outer wall per building. Order of trust: a mapped entrance, the best street front, the longest wall that
    is not blind. Only a building that is walled in on all sides opens its longest wall.
    """
    score = np.minimum(e.length, 12) / 1000
    front = np.zeros(len(e.xy))
    front[contacts["edge"]] = contacts["score"] * np.sqrt(np.clip(e.length[contacts["edge"]], 0.5, 10) / 10)
    score = score + front + doors * 3
    score[party] -= 100
    score[e.length < 0.9] -= 10
    score[~e.outer] = -np.inf
    order = np.lexsort((-score, e.building))
    first = order[np.unique(e.building[order], return_index=True)[1]]
    assert len(first) == count
    return first
