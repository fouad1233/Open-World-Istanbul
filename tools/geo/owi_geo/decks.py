"""
Bridge decks, footbridges, underpass lids and piers as triangulated top surfaces.

A deck starts as one ribbon per bridge edge. Ribbons that touch at the same height become one deck; the first metres
of the road before and after the bridge belong to it too, so that deck and terrain overlap at the same level.
"""
from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field

import numpy as np
import shapely
from scipy.spatial import cKDTree

from . import roads as R
from .decks_mesh import Mesh, triangulate
from .dem import Grid
from .profile_cross import LID, Crossings, deck_thickness
from .profile_net import BRIDGE, INSIDE, RAIL_HALF_WIDTH, TUNNEL, Net

KIND = {"bridge": 0, "footbridge": 1, "lid": 2, "pier": 3}  # DECK_KINDS in src/kit/world/tables.ts
LEAD = 6.0  # metres of road before the bridge that the deck covers
LONGEST_LEAD = 36.0  # where a lower road beside the ramp has taken its ground
SAME_LEVEL = 0.9
CLOSE = 2.2  # half of the gap between two ribbons that still counts as one bridge
_AGREE, _HOLDS = 0.2, 1.3  # road and ground count as level below, a terrace takes over above
FLANK = 8.0  # metres a lid reaches past the kerb of the underpass: retaining wall, the slope of the cut and its rim
_FLOOR = 0.04  # driven surface of an underpass above the carved ground


Land = Callable[[np.ndarray], np.ndarray]  # ground level at (n, 2) positions


@dataclass
class Ribbon:
    edge: int
    line: np.ndarray  # (n, 3) x z y, with the lead-ins
    core: tuple[float, float]  # stations where the bridge itself begins and ends
    half: float
    poly: shapely.Polygon
    walk: bool
    heavy: bool  # railway or metro: never one deck with a road


@dataclass
class Deck:
    kind: str
    osm: int
    ground: str
    thickness: float
    ribbons: list[Ribbon]
    poly: shapely.Geometry
    mesh: Mesh | None = None
    y: np.ndarray | None = None  # height of every mesh vertex
    piers: np.ndarray | None = None
    _tree: cKDTree | None = field(default=None, repr=False)
    role: str = "span"  # span, lid, pier, floor (road under a lid) or terrace (road held up beside a lower one)

    def level(self, xz: np.ndarray) -> np.ndarray:
        return ribbon_level(self.ribbons, xz)

    def top(self, xz: np.ndarray) -> np.ndarray:
        """Finished height: that of the nearest mesh vertex."""
        if self._tree is None:
            self._tree = cKDTree(self.mesh.xz)
        return self.y[self._tree.query(xz)[1]]


def project(line: np.ndarray, xz: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Distance, height and station of the nearest point of a 3D line for every position."""
    a, d = line[:-1, :2], np.diff(line[:, :2], axis=0)
    size = np.maximum((d**2).sum(axis=1), 1e-9)
    length = np.sqrt(size)
    before = np.concatenate([[0], np.cumsum(length)[:-1]])
    out = np.empty((3, len(xz)))
    chunk = max(1, 400_000 // len(a))
    for n in range(0, len(xz), chunk):
        x, z = (xz[n:n + chunk, c, None] - a[:, c] for c in (0, 1))
        t = np.clip((x * d[:, 0] + z * d[:, 1]) / size, 0, 1)
        far = (x - t * d[:, 0]) ** 2 + (z - t * d[:, 1]) ** 2
        k = far.argmin(axis=1)
        row = np.arange(len(k))
        t = t[row, k]
        out[:, n:n + chunk] = np.sqrt(far[row, k]), line[k, 2] * (1 - t) + line[k + 1, 2] * t, before[k] + t * length[k]
    return out[0], out[1], out[2]


def ribbon_level(ribbons: list[Ribbon], xz: np.ndarray) -> np.ndarray:
    """Height of a deck: level across each ribbon, blended where ribbons meet."""
    top, total = np.zeros(len(xz)), np.zeros(len(xz))
    for r in ribbons:
        lo, hi = r.line[:, :2].min(axis=0) - r.half - 12, r.line[:, :2].max(axis=0) + r.half + 12
        k = np.flatnonzero(((xz >= lo) & (xz <= hi)).all(axis=1)) if len(ribbons) > 1 else np.arange(len(xz))
        if not len(k):
            continue
        dist, y, _ = project(r.line, xz[k])
        w = 1 / (0.25 + np.maximum(dist - 0.6 * r.half, 0) ** 2) ** 2
        top[k] += w * y
        total[k] += w
    return top / np.maximum(total, 1e-12)


def _touching(net: Net) -> dict[int, list[int]]:
    """Edges at every node."""
    out: dict[int, list[int]] = {}
    for i, e in enumerate(net.edges):
        out.setdefault(e.a, []).append(i)
        if e.b != e.a:
            out.setdefault(e.b, []).append(i)
    return out


def _ahead(net: Net, node: int, edge: int, away: np.ndarray, touching: dict[int, list[int]]) -> tuple[np.ndarray | None, tuple[int, int]]:
    """The road on the ground that continues an edge at a node, as x z y from the node on; its edge and far node."""
    best, line, end = 0.5, None, (edge, node)
    for other in touching[node]:
        e = net.edges[other]
        if other == edge or e.flags & (BRIDGE | TUNNEL):
            continue
        k = np.arange(net.start[other], net.start[other + 1])
        k = k if e.a == node else k[::-1]
        d = net.pts[k[1]] - net.pts[k[0]]
        c = d @ away / max(np.hypot(*d), 1e-9)
        if c > best:
            best, line, end = c, np.column_stack([net.pts[k], net.y[net.var[k]]]), (other, e.b if e.a == node else e.a)
    return line, end


def _until_ground(net: Net, line: np.ndarray, end: tuple[int, int], touching: dict[int, list[int]], reach: float, land: Land) -> tuple[np.ndarray, float]:
    """Follows the road until the ground carries it again. Gives up where the drop calls for a terrace."""
    first = line
    while True:
        s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(line[:, :2], axis=0).T))])
        at = np.arange(reach, min(s[-1], LONGEST_LEAD) + 0.01, 2.0)
        p = np.column_stack([np.interp(at, s, line[:, c]) for c in range(3)])
        drop = np.abs(p[:, 2] - land(p[:, :2])) if len(p) else np.empty(0)
        level = np.flatnonzero(drop < _AGREE)
        stop = level[0] if len(level) else len(drop)
        if (drop[:stop] > _HOLDS).any():
            return first, reach
        if len(level):
            return line, float(at[stop])
        if s[-1] >= LONGEST_LEAD:
            return first, reach
        away = line[-1, :2] - line[-2, :2]
        more, end = _ahead(net, end[1], end[0], away / max(np.hypot(*away), 1e-9), touching)
        if more is None:
            return line, float(s[-1]) if len(drop) else reach
        line = np.vstack([line, more[1:]])


def _lead(net: Net, node: int, edge: int, at_start: bool, touching: dict[int, list[int]], reach: float = LEAD, land: Land | None = None) -> np.ndarray:
    """
    Up to `reach` metres of the road that continues at this end, nearest point first, as x z y. Empty where the bridge goes on.
    With the finished ground given, the lead-in goes on until road and ground agree.
    """
    p0 = net.start[edge] if at_start else net.start[edge + 1] - 1
    p1 = p0 + 1 if at_start else p0 - 1
    away = net.pts[p0] - net.pts[p1]
    away = away / max(np.hypot(*away), 1e-9)
    hangs = False
    for other in touching[node]:
        e = net.edges[other]
        if other == edge or not e.flags & BRIDGE:
            continue
        q0, q1 = (net.start[other], net.start[other] + 1) if e.a == node else (net.start[other + 1] - 1, net.start[other + 1] - 2)
        d = net.pts[q1] - net.pts[q0]
        if d @ away > 0.3 * np.hypot(*d) and net.edges[edge].rail == e.rail:
            return np.empty((0, 3))
        hangs |= net.edges[edge].rail == e.rail
    line, end = _ahead(net, node, edge, away, touching)
    if land and line is not None:
        line, reach = _until_ground(net, line, end, touching, reach, land)
    if line is None:
        if hangs:  # a landing in the air, where stairs turn off
            return np.empty((0, 3))
        y = net.y[net.var[p0]]
        return np.array([[*(net.pts[p0] + away * reach * 0.5), y]])
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(line[:, :2], axis=0).T))])
    reach = min(reach, s[-1])
    keep = (s > 0.05) & (s < reach - 0.05)
    end = np.array([np.interp(reach, s, line[:, c]) for c in range(3)])
    return np.vstack([line[keep], end])


def ribbons(net: Net, edges: np.ndarray, extra: float, land: Land | None = None) -> list[Ribbon]:
    touching = _touching(net)
    out = []
    for i in edges:
        e = net.edges[i]
        k = np.arange(net.start[i], net.start[i + 1])
        line = np.column_stack([net.pts[k], net.y[net.var[k]]])
        a, b = _lead(net, e.a, i, True, touching, land=land), _lead(net, e.b, i, False, touching, land=land)
        line = np.vstack([a[::-1], line, b])
        s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(line[:, :2], axis=0).T))])
        half = (max(e.half, RAIL_HALF_WIDTH.get("tram")) if e.rail else e.half) + (extra if e.drive else 0.2)
        core = (s[len(a)], s[len(a) + len(k) - 1])
        poly = shapely.LineString(line[:, :2]).buffer(half, cap_style="flat", join_style="mitre", mitre_limit=2.0)
        out.append(Ribbon(int(i), line, core, half, poly, not e.drive, e.rail and net.ways[e.way]["kind"] != "tram"))
    return out


def group(net: Net, parts: list[Ribbon]) -> list[Deck]:
    """Ribbons side by side or behind each other at the same height become one deck."""
    if not parts:
        return []
    wide = np.array([p.poly.buffer(CLOSE) for p in parts])
    tree = shapely.STRtree(wide)
    i, j = tree.query(wide, predicate="intersects")
    i, j = i[i < j], j[i < j]
    parent = list(range(len(parts)))
    apart: dict[int, set[int]] = {}

    def find(k: int) -> int:
        while parent[k] != k:
            parent[k] = parent[parent[k]]
            k = parent[k]
        return k

    joins = []
    for a, b in zip(i.tolist(), j.tolist()):
        shared = shapely.intersection(wide[a], wide[b])
        probe = shapely.get_coordinates(shared)
        probe = np.vstack([probe[:: max(1, len(probe) // 12)], shapely.get_coordinates(shapely.centroid(shared))])
        gap = np.abs(project(parts[a].line, probe)[1] - project(parts[b].line, probe)[1])
        middle = float(np.median(gap))  # the lead-ins may already go their own ways
        if parts[a].heavy == parts[b].heavy and middle < 0.5 and np.percentile(gap, 80) < SAME_LEVEL:
            joins.append((middle, a, b))
        elif middle >= SAME_LEVEL and shared.area > 1:
            apart.setdefault(a, set()).add(b)
            apart.setdefault(b, set()).add(a)
    members = {k: {k} for k in range(len(parts))}
    for _, a, b in sorted(joins):
        ra, rb = find(a), find(b)
        if ra == rb or any(apart.get(m, set()) & members[rb] for m in members[ra]):
            continue
        parent[rb] = ra
        members[ra] |= members.pop(rb)
    thick = deck_thickness(net)
    out = []
    for ids in members.values():
        own = [parts[k] for k in sorted(ids, key=lambda k: -parts[k].poly.area)]
        drive = [p for p in own if not p.walk]
        main = next((p for p in drive if not net.edges[p.edge].rail), (drive or own)[0])
        joints = _joints(net, own)
        poly = shapely.union_all([p.poly for p in own] + joints)
        if len(own) > 1:
            poly = poly.buffer(CLOSE, join_style="mitre").buffer(-CLOSE, join_style="mitre")
        way = net.ways[net.edges[main.edge].way]
        ground = ("tram" if way["kind"] == "tram" else "rail") if net.edges[main.edge].rail else "road" if drive else "steps" if way["cls"] == "steps" else "path"
        out.append(Deck("bridge" if drive else "footbridge", way["id"], ground, float(thick[main.edge]), own, poly))
    return _trim(out)


def _trim(decks: list[Deck]) -> list[Deck]:
    """Decks that stayed apart but share ground at the same level must not lie on top of each other."""
    decks = sorted(decks, key=lambda d: (d.kind != "bridge", -d.poly.area))
    tree = shapely.STRtree([d.poly for d in decks])
    for i, d in enumerate(decks):
        for j in sorted(tree.query(d.poly, predicate="intersects")):
            if j >= i:
                continue
            shared = shapely.intersection(d.poly, decks[j].poly)
            if shared.area < 0.3:
                continue
            probe = np.vstack([shapely.get_coordinates(shared)[:12], shapely.get_coordinates(shapely.point_on_surface(shared))])
            if np.median(np.abs(d.level(probe) - decks[j].level(probe))) < 0.7:
                d.poly = shapely.difference(d.poly, decks[j].poly)
    return [d for d in decks if d.poly.area > 1]


def _joints(net: Net, own: list[Ribbon]) -> list:
    """Discs that close the wedge where two ribbons meet at an angle."""
    ends: dict[int, list[float]] = {}
    for p in own:
        e = net.edges[p.edge]
        for n in (e.a, e.b):
            ends.setdefault(n, []).append(p.half)
    return [shapely.Point(net.xz[n]).buffer(min(h) * 0.98, 6) for n, h in ends.items() if len(h) > 1]


def _overhang(net: Net, x: Crossings) -> dict[tuple[int, bool], float]:
    """How far a lid has to reach past each end of an underpass edge so that it carries the whole width of the streets above."""
    out: dict[tuple[int, bool], float] = {}
    lower = np.searchsorted(net.start, x.lower, "right") - 1
    upper = np.searchsorted(net.start, x.upper, "right") - 1
    for k in range(len(lower)):
        i, j = lower[k], upper[k]
        if x.firm[k] < 1 or net.edges[j].flags & (BRIDGE | TUNNEL):
            continue
        at = net.pts[x.lower[k]] * (1 - x.v[k]) + net.pts[x.lower[k] + 1] * x.v[k]
        a, b = net.pts[x.upper[k]], net.pts[x.upper[k] + 1]
        c, d = net.pts[x.lower[k]], net.pts[x.lower[k] + 1]
        sine = abs((b - a) @ np.array([-(d - c)[1], (d - c)[0]])) / max(np.hypot(*(b - a)) * np.hypot(*(d - c)), 1e-9)
        # A slanting street needs more of the lid.
        reach = min((net.edges[j].half + 1.2) / max(sine, 0.35), 16.0)
        if net.edges[i].underpass:
            for start in (True, False):
                end = net.pts[net.start[i]] if start else net.pts[net.start[i + 1] - 1]
                out[i, start] = max(out.get((i, start), 1.0), reach - float(np.hypot(*(at - end))))
    return out


def lids(net: Net, x: Crossings) -> tuple[list[Deck], list[Deck]]:
    """Slabs over the underpasses (height filled in later) and the driven floor below them."""
    covers, floors = [], []
    touching = _touching(net)
    more = _overhang(net, x)
    for i in np.flatnonzero(net.of("underpass")):
        e = net.edges[i]
        k = np.arange(net.start[i], net.start[i + 1])
        line = np.column_stack([net.pts[k], net.y[net.var[k]]])
        way = net.ways[e.way]
        floor = line + (0, 0, _FLOOR)
        slab = shapely.LineString(line[:, :2]).buffer(e.half, cap_style="flat", join_style="mitre", mitre_limit=2.0)
        floors.append(Deck("bridge", way["id"], ("tram" if way["kind"] == "tram" else "rail") if e.rail else "road", 0.05, [Ribbon(int(i), floor, (0, 1e9), e.half, slab, False, False)], slab, role="floor"))
        ends = []
        for node, start in ((e.a, True), (e.b, False)):
            inner = any(net.edges[o].underpass for o in touching[node] if o != i)
            ends.append(np.empty((0, 3)) if inner else _lead(net, node, i, start, touching, more.get((i, start), 1.0)))
        line = np.vstack([ends[0][::-1], line, ends[1]])
        half = e.half + FLANK
        poly = shapely.LineString(line[:, :2]).buffer(half, cap_style="flat", join_style="mitre", mitre_limit=2.0)
        covers.append(Deck("lid", way["id"], "road", LID, [Ribbon(int(i), line, (0, 1e9), half, poly, False, False)], poly, role="lid"))
    # Two carriageways side by side share one lid.
    if covers:
        polys = [c.poly for c in covers]
        merged = shapely.get_parts(shapely.union_all(polys))
        tree = shapely.STRtree(merged)
        c, m = tree.query(shapely.point_on_surface(np.array(polys)), predicate="within")
        joined = []
        for k in np.unique(m):
            own = [covers[q] for q in c[m == k]]
            joined.append(Deck("lid", own[0].osm, "road", LID, [r for o in own for r in o.ribbons], merged[k], role="lid"))
        covers = joined
    return covers, floors


def terraces(net: Net, h: np.ndarray, grid: Grid, decks: list[Deck]) -> list[Deck]:
    """
    Streets whose ground was lost to a lower road right beside them: the 4 m grid cannot hold two levels 1 m apart.
    They become a deck as thick as the drop, which reads as a retaining wall. `decks` = finished ones, they already carry their roads.
    """
    out = []
    tree = shapely.STRtree([d.poly for d in decks])
    flags = net.of("flags")
    streets = net.of("drive") & ~net.of("rail") & ((flags & (BRIDGE | TUNNEL)) == 0)
    wide = np.array([R.carriageway(net.ways[e.way]) / 2 if s else 0.0 for e, s in zip(net.edges, streets)])
    # Drop from the road to the ground at the centre and near both kerbs, for all points at once.
    count = np.diff(net.start)
    owner = np.repeat(np.arange(len(count)), count)
    ahead = np.minimum(np.arange(len(owner)) + 1, net.start[owner + 1] - 1)
    back = np.maximum(np.arange(len(owner)) - 1, net.start[owner])
    d = net.pts[ahead] - net.pts[back]
    across = np.stack([-d[:, 1], d[:, 0]], 1) / np.maximum(np.hypot(*d.T), 1e-6)[:, None]
    level = net.y[net.var]
    drops = level - np.min([grid.sample(h, *(net.pts + across * (wide[owner] * o)[:, None]).T) for o in (0, 0.8, -0.8)], axis=0)
    for i in np.unique(owner[streets[owner] & (drops > 0.75)]):
        e, half = net.edges[i], wide[i]
        k = slice(net.start[i], net.start[i + 1])
        p, y, drop = net.pts[k], level[k], drops[k]
        low = drop > 0.75
        at = np.flatnonzero(low)
        n, o = tree.query(shapely.points(p[at]), predicate="dwithin", distance=0.5)
        carried = np.unique(o)
        for q in carried:
            own = at[n[o == q]]
            low[own[np.abs(decks[q].top(p[own]) - y[own]) < 0.8]] = False
        low = low | np.concatenate([low[1:], [False]]) | np.concatenate([[False], low[:-1]])
        cuts = np.flatnonzero(np.diff(np.concatenate([[0], low.astype(int), [0]])))
        for a, b in zip(cuts[::2], cuts[1::2]):
            if b - a < 2:
                continue
            line = np.column_stack([p[a:b], y[a:b] + _FLOOR])
            poly = shapely.LineString(line[:, :2]).buffer(half + 0.35, cap_style="flat", join_style="mitre", mitre_limit=2.0)
            for q in tree.query(poly, predicate="intersects"):
                c = shapely.get_coordinates(shapely.point_on_surface(shapely.intersection(poly, decks[q].poly)))
                if len(c) and abs(decks[q].top(c)[0] - ribbon_level([Ribbon(0, line, (0, 0), half, poly, False, False)], c)[0]) < 0.8:
                    poly = shapely.difference(poly, decks[q].poly)
            if poly.area < 2:
                continue
            out.append(Deck("bridge", net.ways[e.way]["id"], "road", float(np.clip(drop[a:b].max() + 0.3, 0.6, 9)), [Ribbon(int(i), line, (0, 1e9), half + 0.35, poly, False, False)], poly, role="terrace"))
    return out


def pier_decks(areas: list[dict], land: np.ndarray, grid: Grid) -> list[Deck]:
    """Mapped piers that stand in the sea, reaching a few metres onto the quay."""
    x0, z0, x1, z1 = grid.bounds
    out = []
    for a in areas:
        if (a["key"], a["value"]) != ("man_made", "pier"):
            continue
        p = shapely.intersection(a["poly"], shapely.box(x0 + 4, z0 + 4, x1 - 4, z1 - 4))
        if p.area < 6:
            continue
        ring = shapely.get_coordinates(shapely.segmentize(p, 3.0))
        if (grid.sample(land, *ring.T) < 0).mean() < 0.4:
            continue
        near = shapely.get_coordinates(shapely.segmentize(p.buffer(5), 3.0))
        h = grid.sample(land, *near.T)
        level = float(np.clip(np.median(h[h > 0.8]) if (h > 0.8).any() else 1.5, 1.25, 3.0))
        onto = [shapely.box(x - 2.6, z - 2.6, x + 2.6, z + 2.6) for (x, z), q in zip(near, h) if q > 0.8]
        poly = shapely.union_all([p, shapely.intersection(p.buffer(5), shapely.union_all(onto))]) if onto else p
        poly = max(shapely.get_parts(poly), key=lambda g: g.area)
        c = np.array(poly.centroid.coords[0])
        line = np.array([[c[0] - 1, c[1], level], [c[0] + 1, c[1], level]])
        out.append(Deck("pier", int(a["id"][1:]), "pier", 0.45, [Ribbon(-1, line, (0, 2), 1.0, poly, True, False)], poly, role="pier"))
    return out


def bridge_edges(net: Net, solved: np.ndarray) -> np.ndarray:
    flags = net.of("flags")
    return np.flatnonzero(solved & ((flags & BRIDGE) > 0) & ((flags & INSIDE) == 0))


def build_meshes(decks: list[Deck], grid: Grid) -> None:
    for d in decks:
        d.mesh = triangulate(d.poly, grid)


def ground_index(name: str, table: list[dict]) -> int:
    return next(i for i, g in enumerate(table) if g["id"] == name)
