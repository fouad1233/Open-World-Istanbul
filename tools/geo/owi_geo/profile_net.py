"""Road and rail ways -> one network of edges between shared nodes, with points close enough to carry a height profile."""
from __future__ import annotations

from collections import Counter
from dataclasses import dataclass, field

import numpy as np
import shapely

from . import roads as R
from .dem import Grid

BRIDGE, TUNNEL, ROUNDABOUT, LINK, CARS, WALK, INSIDE = 1, 2, 4, 8, 16, 32, 64
SIGNAL, WORLD_EDGE = 1, 2  # node flags
TOLERANCE, SPACING = 0.15, 12.0
UNDERPASS = 250.0  # shorter tunnels are open cuts with a lid
RAIL_HALF_WIDTH = {"tram": 1.6, "funicular": 1.8}


@dataclass
class Edge:
    a: int
    b: int
    way: int  # index into Net.ways
    rail: bool
    cls: int  # road class index, -1 = rail
    half: float  # half of the levelled width: carriageway and sidewalks
    layer: int
    flags: int
    drive: bool  # solved in the first round: cars and trains
    underpass: bool = False


@dataclass
class Net:
    ways: list[dict]
    xz: np.ndarray  # node positions
    flags: np.ndarray
    road_node: np.ndarray  # bool: a node of the road graph (not only a rail crossing)
    edges: list[Edge]
    pts: np.ndarray  # all points of all edges, plan
    start: np.ndarray  # first point of edge e is start[e], the last one start[e + 1] - 1
    var: np.ndarray  # unknown of each point; the ends of an edge use the number of their node
    count: int  # number of unknowns
    seg: np.ndarray = field(init=False)  # first point of every segment
    seg_edge: np.ndarray = field(init=False)
    y: np.ndarray = field(init=False)  # height of every unknown

    def __post_init__(self) -> None:
        last = np.zeros(len(self.pts), bool)
        last[self.start[1:] - 1] = True
        self.seg = np.flatnonzero(~last)
        self.seg_edge = np.searchsorted(self.start, self.seg, side="right") - 1
        self.y = np.zeros(self.count)

    def of(self, name: str) -> np.ndarray:
        return np.array([getattr(e, name) for e in self.edges])


def _clip(p: np.ndarray, ids: list[int], frame: tuple[float, float, float, float], fresh) -> list[tuple[np.ndarray, list[int], list[bool]]]:
    """Pieces of a line inside the frame; new end points on the border get fresh negative ids."""
    x0, z0, x1, z1 = frame
    inside = (p[:, 0] >= x0) & (p[:, 0] <= x1) & (p[:, 1] >= z0) & (p[:, 1] <= z1)
    if inside.all():
        return [(p, ids, [False] * len(ids))]
    out, cur, cur_ids, cur_edge = [], [], [], []

    def close():
        if len(cur) > 1:
            out.append((np.array(cur), list(cur_ids), list(cur_edge)))
        cur.clear(), cur_ids.clear(), cur_edge.clear()

    for k in range(len(p)):
        if inside[k]:
            cur.append(p[k]), cur_ids.append(ids[k]), cur_edge.append(False)
        if k + 1 == len(p):
            break
        a, d = p[k], p[k + 1] - p[k]
        lo, hi = 0.0, 1.0
        for q, v, m, n in ((a[0], d[0], x0, x1), (a[1], d[1], z0, z1)):
            if v == 0:
                if q < m or q > n:
                    lo, hi = 1.0, 0.0
                continue
            s, t = sorted(((m - q) / v, (n - q) / v))
            lo, hi = max(lo, s), min(hi, t)
        if lo >= hi:
            continue
        if not inside[k]:
            cur.append(a + d * lo), cur_ids.append(next(fresh)), cur_edge.append(True)
        if not inside[k + 1]:
            cur.append(a + d * hi), cur_ids.append(next(fresh)), cur_edge.append(True)
            close()
    close()
    return out


def _road_edge(r: dict) -> dict:
    c = R.road_class(r)
    drive = c in R.DRIVABLE
    flags = 0
    big = c in ("motorway", "trunk", "primary", "secondary", "tertiary", "busway")
    if r["tunnel"] and r["layer"] >= 0 and not big or r["covered"] and not r["tunnel"]:
        flags |= INSIDE  # building passages and arcades: the ground runs through
    elif r["tunnel"]:
        flags |= TUNNEL
    if r["bridge"] and not flags & TUNNEL:
        flags |= BRIDGE
    if r["junction"] in ("roundabout", "circular"):
        flags |= ROUNDABOUT
    if R.is_link(r):
        flags |= LINK
    if drive and c != "busway" and r["access"] != "no":
        flags |= CARS
    if c not in ("motorway", "busway") and not (c == "trunk" and r["foot"] != "yes") and r["foot"] != "no":
        flags |= WALK
    half = R.carriageway(r) / 2 + max(R.sidewalks(r))
    layer = r["layer"] or (1 if flags & BRIDGE else -1 if flags & TUNNEL else 0)
    return dict(rail=False, cls=R.CLASS_INDEX[c], half=half, layer=layer, flags=flags, drive=drive)


def _rail_edge(r: dict) -> dict:
    flags = BRIDGE if r["bridge"] else TUNNEL if r["tunnel"] else 0
    layer = r["layer"] or (1 if r["bridge"] else -1 if r["tunnel"] else 0)
    return dict(rail=True, cls=-1, half=RAIL_HALF_WIDTH.get(r["kind"], 2.4), layer=layer, flags=flags, drive=True)


def _cross(pts: np.ndarray, owner: np.ndarray, box: tuple[float, float, float, float]) -> tuple[np.ndarray, np.ndarray]:
    """The points of many lines with one more wherever a line runs over the edge of the box."""
    for axis, value in ((0, box[0]), (0, box[2]), (1, box[1]), (1, box[3])):
        a, b = pts[:-1], pts[1:]
        k = np.flatnonzero((owner[:-1] == owner[1:]) & ((a[:, axis] - value) * (b[:, axis] - value) < 0))
        at = a[k] + (b[k] - a[k]) * ((value - a[k, axis]) / (b[k, axis] - a[k, axis]))[:, None]
        at[:, axis] = value
        ok = (at[:, 1 - axis] >= box[1 - axis]) & (at[:, 1 - axis] <= box[3 - axis])
        pts, owner = np.insert(pts, k[ok] + 1, at[ok], axis=0), np.insert(owner, k[ok] + 1, owner[k[ok]])
    return pts, owner


def build(roads: list[dict], rails: list[dict], signals: dict, grid: Grid, beside: tuple[float, float, float, float] | None = None) -> Net:
    """`beside` = x0, z0, x1, z1 of a finished map next to this one: every line gets a point exactly on it."""
    x0, z0, x1, z1 = grid.bounds
    frame = (x0 + 4, z0 + 4, x1 - 4, z1 - 4)
    fresh = iter(range(-1, -10_000_000, -1))
    pieces = []  # way, points, ids, border flags
    ways: list[dict] = []
    for source, usable in ((roads, lambda r: R.road_class(r) is not None), (rails, lambda r: r["kind"] not in ("aerialway", "miniature"))):
        for r in source:
            p = r["pts"]
            lo, hi = p.min(axis=0), p.max(axis=0)
            if hi[0] < frame[0] or lo[0] > frame[2] or hi[1] < frame[1] or lo[1] > frame[3] or not usable(r):
                continue
            ways.append(r)
            for piece in _clip(p, r["nodes"], frame, fresh):
                pieces.append((len(ways) - 1, *piece))

    used, road_used = Counter(), Counter()
    for way, _, ids, _ in pieces:
        used.update(ids)
        used.update((ids[0], ids[-1]))  # ends always count as nodes
        if "cls" in ways[way]:
            road_used.update(ids)
            road_used.update((ids[0], ids[-1]))

    number: dict[int, int] = {}
    xz, flags, road_node, edges, lines = [], [], [], [], []
    facts = {}

    def node(osm: int, p: np.ndarray, border: bool) -> int:
        k = number.get(osm)
        if k is None:
            k = number[osm] = len(xz)
            xz.append(p)
            flags.append((SIGNAL if osm in signals else 0) | (WORLD_EDGE if border else 0))
            road_node.append(road_used[osm] >= 2)
        return k

    for way, p, ids, border in pieces:
        if way not in facts:
            facts[way] = _road_edge(ways[way]) if "cls" in ways[way] else _rail_edge(ways[way])
        first = 0
        for k in range(1, len(ids)):
            if used[ids[k]] < 2:
                continue
            line = p[first:k + 1]
            if len(line) == 2 and np.abs(line[0] - line[1]).max() < 0.01:
                continue  # doubled point: keep collecting, the next piece starts at the same place
            a, b = node(ids[first], p[first], border[first]), node(ids[k], p[k], border[k])
            edges.append(Edge(a, b, way, **facts[way]))
            lines.append(line)
            first = k

    # Points: at most 0.15 m off the mapped line, at most 12 m apart.
    size = np.array([len(q) for q in lines])
    geo = shapely.linestrings(np.concatenate(lines), indices=np.repeat(np.arange(len(lines)), size))
    geo = shapely.segmentize(shapely.simplify(geo, TOLERANCE, preserve_topology=False), SPACING)
    pts, owner = shapely.get_coordinates(geo, return_index=True)
    if beside:
        pts, owner = _cross(pts, owner, beside)
    start = np.searchsorted(owner, np.arange(len(edges) + 1))
    var = np.empty(len(pts), np.int64)
    inner = np.ones(len(pts), bool)
    inner[start[:-1]] = inner[start[1:] - 1] = False
    var[start[:-1]] = [e.a for e in edges]
    var[start[1:] - 1] = [e.b for e in edges]
    var[inner] = len(xz) + np.arange(inner.sum())
    net = Net(ways, np.array(xz), np.array(flags, np.uint8), np.array(road_node), edges, pts, start, var, len(xz) + int(inner.sum()))
    short = _short_tunnels(ways, facts)
    for e in edges:
        e.underpass = e.way in short
    return net


def _short_tunnels(ways: list[dict], facts: dict[int, dict]) -> set[int]:
    """Ways whose tunnel, together with the tunnel ways it hangs on, spans less than 250 m. Uses the whole ways, not the clipped ones."""
    parent: dict[tuple, tuple] = {}

    def find(k: tuple) -> tuple:
        while parent.setdefault(k, k) != k:
            parent[k] = parent[parent[k]]
            k = parent[k]
        return k

    tunnels = [i for i, f in facts.items() if f["flags"] & TUNNEL and f["drive"]]
    for i in tunnels:
        ids, rail = ways[i]["nodes"], facts[i]["rail"]
        for n in ids[1:]:
            parent[find((ids[0], rail))] = find((n, rail))
    box: dict[tuple, np.ndarray] = {}
    for i in tunnels:
        p, k = ways[i]["pts"], find((ways[i]["nodes"][0], facts[i]["rail"]))
        b = np.concatenate([p.min(axis=0), p.max(axis=0)])
        box[k] = b if k not in box else np.concatenate([np.minimum(box[k][:2], b[:2]), np.maximum(box[k][2:], b[2:])])
    out = set()
    for i in tunnels:
        b = box[find((ways[i]["nodes"][0], facts[i]["rail"]))]
        if np.hypot(b[2] - b[0], b[3] - b[1]) < UNDERPASS and facts[i]["layer"] >= -2:
            out.add(i)
    return out
