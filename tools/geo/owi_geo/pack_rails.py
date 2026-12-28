"""
Rail lines (`src/content/rail/*.json`) -> `rails.owc`, rail tracks per tile, ferry lines.

A line names OSM relations, one per direction: the first half of the list is the way out, the second half the way back.
Relations hold ways that touch each other; they are joined node by node and carry the heights of `rail_profiles.pkl`.
"""
from __future__ import annotations

import heapq
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import osmium
import shapely

from .columns import ColumnWriter, read
from .config import CACHE, REPO, TILE, X0, X1, Z0, Z1, to_local
from .pack_ground import Heights

RAIL_KINDS = ["rail", "tram", "nostalgic-tram", "metro", "funicular", "cable-car"]  # src/kit/world/tables.ts
_KIND = {"rail": 0, "tram": 1, "subway": 3, "light_rail": 3, "funicular": 4, "narrow_gauge": 0}
_BRIDGE, _TUNNEL = 1, 2
_STOP_REACH = 60.0  # metres between a mapped stop and the track
_ROPE_STATION, _ROPE_PYLON, _ROPE_CLEAR = 4.6, 14.0, 8.0
_COMPANY = re.compile(r"^TCDD\s+|\s+Hattı$|\s+Hızlı Feribot Güzergahı$", re.I)


def line_files() -> list[dict]:
    return [json.loads(p.read_text("utf-8")) for p in sorted((REPO / "src" / "content" / "rail").glob("*.json"))]


class Rails:
    def __init__(self, rails: list[dict], routes: list[dict], profiles: dict[int, np.ndarray], pois: list[dict], heights: Heights | None, maps: tuple[Path, ...] = (CACHE / "world.osm.pbf",)):
        """`heights` are needed by cable cars only, `maps` hold the stops."""
        self.ways = {w["id"]: w for w in rails}
        self.routes = {r["id"]: r for r in routes}
        self.profiles, self.heights = profiles, heights
        self.stations = [(p["x"], p["z"], p["name"]) for p in pois if p["key"] == "railway" and p["value"] in ("station", "tram_stop", "stop", "halt") and p["name"]]
        self.notes: list[str] = []
        self.spot = {n: tuple(p) for w in rails for n, p in zip(w["nodes"], w["pts"])}
        self.joints: dict[int, list[tuple[int, int, float]]] = defaultdict(list)  # node -> (next node, way, metres)
        for w in rails:
            for a, b, size in zip(w["nodes"], w["nodes"][1:], np.hypot(*np.diff(w["pts"], axis=0).T).tolist()):
                self.joints[a].append((b, w["id"], size))
                self.joints[b].append((a, w["id"], size))
        self.stops: dict[int, tuple[float, float, str]] = {}
        for path in maps:
            self.stops |= self._stop_nodes(path)

    def _stop_nodes(self, path: Path) -> dict[int, tuple[float, float, str]]:
        """Position and name of every stop of every rail relation; many are not in `pois.pkl`."""
        want = {ref for r in self.routes.values() if r["type"] not in ("bus", "ferry") for t, ref, _ in r["members"] if t == "n"}
        out = {}
        for n in osmium.FileProcessor(str(path), osmium.osm.NODE).with_filter(osmium.filter.IdFilter(want)):
            x, z = to_local(n.location.lon, n.location.lat)
            out[n.id] = (float(x), float(z), n.tags.get("name") or "")
        return out

    # ------------------------------------------------------------- one track

    def _shortest(self, start: int, member: set[int], goal: int | None = None) -> tuple[dict[int, float], dict[int, tuple[int, int]]]:
        """Cost to every node, and where each one is reached from: (node, way). Rails outside the relation cost more: they only close gaps."""
        cost, back, queue, done = {start: 0.0}, {}, [(0.0, start)], set()
        while queue:
            d, n = heapq.heappop(queue)
            if n in done:
                continue
            done.add(n)
            if n == goal or d > 90_000:
                break
            for other, way, size in self.joints[n]:
                c = d + (size if way in member else 60 + 4 * size)
                if c < cost.get(other, 1e18):
                    cost[other], back[other] = c, (n, way)
                    heapq.heappush(queue, (c, other))
        return cost, back

    def _stops(self, route: dict) -> list[int]:
        return [ref for t, ref, role in route["members"] if t == "n" and ref in self.stops and "platform" not in role]

    def _ends(self, route: dict, member: set[int]) -> tuple[int, int] | None:
        """First and last node of the relation: the two buffer stops that are farthest apart, in the order of its stops. None = a circle."""
        links = Counter(n for w in member for pair in zip(self.ways[w]["nodes"], self.ways[w]["nodes"][1:]) for n in pair)
        dead = [n for n, k in links.items() if k == 1]
        if not dead:
            return None
        reach = {n: self._shortest(n, member)[0] for n in dead}
        nodes, spots = list(links), np.array([self.spot[n] for n in links])
        near = [nodes[int(np.hypot(*(spots - self.stops[ref][:2]).T).argmin())] for ref in self._stops(route)]
        # One buffer stop: the other end is a turning loop, the line ends at the stop on it.
        ends = [(p, q) for i, p in enumerate(dead) for q in dead[i + 1:]] or [(dead[0], n) for n in near]
        a, b = max(ends, key=lambda e: reach[e[0]].get(e[1], 0))
        if len(near) < 2:  # no stops: the first way of the relation is at the start
            near = [self.ways[w]["nodes"][0] for w in self._members(route)]
        away = [reach[a].get(n, 0) for n in near]
        rising = sum(np.sign(q - p) for i, p in enumerate(away) for q in away[i + 1:])
        return (a, b) if rising >= 0 else (b, a)

    def _members(self, route: dict) -> list[int]:
        return [ref for t, ref, role in route["members"] if t == "w" and "platform" not in role and ref in self.ways]

    def _piece(self, way: int, i: int, j: int) -> tuple[np.ndarray, bool, bool] | None:
        """Profile of a way between two of its nodes, in this direction, and which of its ends lie outside the world."""
        p = self.profiles.get(way)
        if p is None:
            return None
        line = shapely.linestrings(p[:, [0, 2]])
        ends = shapely.points(self.ways[way]["pts"][[i, j]])
        outside = shapely.distance(line, ends) > 1.0
        along = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p[:, [0, 2]], axis=0).T))])
        a, b = shapely.line_locate_point(line, ends)
        if len(p) > 2 and np.hypot(*(p[0] - p[-1])[[0, 2]]) < 0.5:  # a ring: both ends are the same place
            a, b = (0.0 if i == 0 else a), (along[-1] if j == len(self.ways[way]["nodes"]) - 1 else b)
        lo, hi = min(a, b), max(a, b)
        if hi - lo < 0.01:
            return None
        s = np.concatenate([[lo], along[(along > lo + 0.05) & (along < hi - 0.05)], [hi]])
        out = np.column_stack([np.interp(s, along, p[:, k]) for k in range(3)])
        return (out[::-1] if a > b else out), bool(outside[0]), bool(outside[1])

    def track(self, routes: list[dict], label: str) -> tuple[np.ndarray, np.ndarray, tuple[bool, bool]]:
        """Points (x, y, z), flags per point, and whether the track leaves the world at its ends."""
        steps: list[tuple[int, int, int]] = []  # node, node, way
        for r in routes:
            member = set(self._members(r))
            ends = self._ends(r, member)
            if ends is None:  # a circle: in the order of the relation
                steps += [(a, b, w) for w in self._members(r) for a, b in zip(self.ways[w]["nodes"], self.ways[w]["nodes"][1:])]
                continue
            start, goal = ends
            if steps:  # the relations of one line overlap or leave a gap at their joint
                start = steps[-1][1]
            back = self._shortest(start, member, goal)[1]
            path, n = [], goal
            while n != start:
                path.append((back[n][0], n, back[n][1]))
                n = back[n][0]
            steps += path[::-1]
            foreign = {w for _, _, w in path} - member
            if foreign:
                self.notes.append(f"{label}: gap in {r['id']} closed over ways {sorted(foreign)}")
        runs: list[list[tuple[np.ndarray, int]]] = [[]]
        k = 0
        while k < len(steps):
            way, e = steps[k][2], k
            while e + 1 < len(steps) and steps[e + 1][2] == way:
                e += 1
            nodes = self.ways[way]["nodes"]
            i, j = nodes.index(steps[k][0]), len(nodes) - 1 - nodes[::-1].index(steps[e][1])
            if nodes[0] == nodes[-1] and i > j:
                i, j = j, i
            piece = self._piece(way, i, j)
            if piece is None or piece[1]:
                runs.append([])
            if piece:
                runs[-1].append((piece[0], _BRIDGE * bool(self.ways[way]["bridge"]) | _TUNNEL * bool(self.ways[way]["tunnel"])))
                if piece[2]:
                    runs.append([])
            k = e + 1
        size = lambda run: sum(float(np.hypot(*np.diff(p[:, [0, 2]], axis=0).T).sum()) for p, _ in run)
        best = max(range(len(runs)), key=lambda i: size(runs[i]))
        pts, flags = [], []
        for p, f in runs[best]:
            if pts and np.hypot(*(p[0] - pts[-1][-1])[[0, 2]]) < 0.05:
                p = p[1:]
            pts.append(p), flags.append(np.full(len(p), f, np.uint8))
        return np.concatenate(pts), np.concatenate(flags), (best > 0, best < len(runs) - 1)

    def rope(self, route: dict) -> tuple[np.ndarray, np.ndarray, tuple[bool, bool]]:
        """A cable car: ropes that sag between stations and pylons."""
        p = self.ways[self._members(route)[0]]["pts"]
        first = self.stops[self._stops(route)[0]]
        if np.hypot(*(p[0] - first[:2])) > np.hypot(*(p[-1] - first[:2])):
            p = p[::-1]
        along = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
        s = np.linspace(0, along[-1], int(along[-1] / 8) + 2)
        x, z = np.interp(s, along, p[:, 0]), np.interp(s, along, p[:, 1])
        ground = self.heights.sample(x, z)
        posts = {0.0: ground[0] + _ROPE_STATION, float(along[-1]): ground[-1] + _ROPE_STATION}
        posts.update({float(a): float(self.heights.sample(*q)) + _ROPE_PYLON for a, q in zip(along[1:-1], p[1:-1])})
        while True:
            at = np.array(sorted(posts))
            level = np.array([posts[a] for a in at])
            k = np.clip(np.searchsorted(at, s, side="right") - 1, 0, len(at) - 2)
            span, t = at[k + 1] - at[k], (s - at[k]) / (at[k + 1] - at[k])
            y = level[k] + (level[k + 1] - level[k]) * t - 0.08 * span * t * (1 - t)
            inner = np.minimum(s, along[-1] - s) > 25
            low = np.where(inner, ground + _ROPE_CLEAR - y, -1)
            if low.max() <= 0 or len(posts) > 12:
                return np.column_stack([x, y, z]), np.full(len(x), _BRIDGE, np.uint8), (False, False)
            i = int(low.argmax())
            posts[float(s[i])] = float(ground[i]) + _ROPE_PYLON

    # -------------------------------------------------------------- stations

    def _name(self, x: float, z: float) -> str:
        d = [np.hypot(x - a, z - b) for a, b, _ in self.stations]
        k = int(np.argmin(d))
        return self.stations[k][2] if d[k] < 200 else ""

    def stations_of(self, routes: list[dict], pts: np.ndarray, label: str, whole: tuple[bool, bool]) -> list[dict]:
        line = shapely.linestrings(pts[:, [0, 2]])
        found: list[tuple[float, str]] = []
        for r in routes:
            for ref in self._stops(r):
                x, z, name = self.stops[ref]
                p = shapely.points(x, z)
                if shapely.distance(line, p) < _STOP_REACH:
                    found.append((float(shapely.line_locate_point(line, p)), name or self._name(x, z)))
        size = float(line.length)
        ends = re.sub(r"^[^:]*:\s*", "", routes[0]["name"]).split("→")
        if len(ends) == 2:  # the relation's name knows its terminals even where nobody mapped a stop
            for name, s, cut in ((ends[0].strip(), 0.0, whole[0]), (ends[1].strip(), size, whole[1])):
                near = [i for i, f in enumerate(found) if abs(f[0] - s) < 250]
                if not near and not cut:
                    found.append((s, name))
        out: list[dict] = []
        for s, name in sorted(found):
            name = re.sub(r"\s*[-–—]\s*", " - ", name) if re.search(r"\s-|-\s|[–—]", name) else name
            if not name:
                self.notes.append(f"{label}: stop without a name at {s:.0f} m")
            elif not any(o["name"] == name and abs(o["s"] - s) < 400 for o in out):
                out.append(dict(name=name, s=round(s, 1)))
        return out

    # ------------------------------------------------------------- the files

    def pack_lines(self, finished: dict[str, tuple[dict, list]] | None = None) -> tuple[bytes, list[dict]]:
        """`rails.owc` and a summary of every line. Lines in `finished` (see `open_lines`) are taken over as they are."""
        lines, tracks, summary = [], [], []
        for d in line_files():
            if finished and d["id"] in finished:
                entry, made = finished[d["id"]]
                lines.append(entry | dict(name=d["name"], color=d["color"]))
                tracks.append(made)
                continue
            half = (len(d["osm"]) + 1) // 2
            made = []
            for ids in (d["osm"][:half], d["osm"][half:]) if len(d["osm"]) > 1 else (d["osm"],):
                routes = [self.routes[i] for i in ids]
                pts, flags, cut = self.rope(routes[0]) if d["kind"] == "cable-car" else self.track(routes, d["id"])
                made.append((pts, flags, cut, self.stations_of(routes, pts, d["id"], cut)))
            loop = len(made) == 1 and bool(np.hypot(*(made[0][0][0] - made[0][0][-1])[[0, 2]]) < 1)
            entry = dict(id=d["id"], name=d["name"], kind=d["kind"], color=d["color"], loop=loop, stations=made[0][3], leaves=list(made[0][2]))
            if len(made) > 1:
                entry["back"] = dict(track=0, stations=made[1][3], leaves=list(made[1][2]))
            lines.append(entry)
            tracks.append(made)
        # All ways out in the order of the lines, then the ways back.
        flat = [m[0] for m in tracks]
        for entry, m in zip(lines, tracks):
            if len(m) > 1:
                entry["back"]["track"] = len(flat)
                flat.append(m[1])
            if finished and entry["id"] in finished:
                continue
            step = [np.hypot(*np.diff(t[0][:, [0, 2]], axis=0).T) for t in m]
            grade = np.concatenate([np.abs(np.diff(t[0][:, 1])) / np.maximum(d, 0.01) for t, d in zip(m, step)])[np.concatenate(step) > 2]
            summary.append(dict(id=entry["id"], km=step[0].sum() / 1000, back=step[1].sum() / 1000 if len(m) > 1 else 0, gap=max(d.max() for d in step), grade=grade.max(),
                                loop=entry["loop"], leaves=entry["leaves"], stations=[s["name"] for s in entry["stations"]], back_stations=len(m[1][3]) if len(m) > 1 else 0))
        w = ColumnWriter(v=1, lines=lines)
        pts = np.concatenate([t[0] for t in flat])
        w.add("l.size", [len(t[0]) for t in flat], "u32")
        w.add("pt.xz", pts[:, [0, 2]], "i32", scale=0.01, delta=2)
        w.add("pt.y", pts[:, 1], "i16", scale=0.02, delta=1)
        w.add("pt.flags", np.concatenate([t[1] for t in flat]), "u8")
        return w.tobytes(), summary

    def reaches(self, line: dict, ways: set[int]) -> bool:
        """Does a line file run over any of these ways?"""
        return any(t == "w" and ref in ways for i in line["osm"] if i in self.routes for t, ref, _ in self.routes[i]["members"])

    def tile_tracks(self) -> dict[tuple[int, int], list[tuple[int, int, np.ndarray]]]:
        """Every mapped track, cut at the tile borders: (kind, flags, points x y z)."""
        old = {ref for d in line_files() if d["kind"] == "nostalgic-tram" for i in d["osm"] if i in self.routes for t, ref, _ in self.routes[i]["members"] if t == "w"}
        out = defaultdict(list)
        for osm, p in self.profiles.items():
            way = self.ways[osm]
            kind = 2 if osm in old else _KIND[way["kind"]]
            flags = _BRIDGE * bool(way["bridge"]) | _TUNNEL * bool(way["tunnel"])
            line = shapely.linestrings(p[:, [0, 2, 1]])
            x0, z0, x1, z1 = (int(np.floor(v / TILE)) for v in line.bounds)
            for tz in range(z0, z1 + 1):
                for tx in range(x0, x1 + 1):
                    box = shapely.box(tx * TILE, tz * TILE, (tx + 1) * TILE, (tz + 1) * TILE)
                    for part in shapely.get_parts(shapely.line_merge(shapely.intersection(line, box))):
                        if part.geom_type == "LineString" and part.length > 0.2:
                            out[tx, tz].append((kind, flags, shapely.get_coordinates(part, include_z=True)[:, [0, 2, 1]]))
        return dict(out)


def open_lines(path: Path) -> dict[str, tuple[dict, list]]:
    """Finished lines by id: their entry, and points and flags of the track out and, if there is one, of the track back."""
    meta, c = read(path)
    xz = c["pt.xz"].reshape(-1, 2)
    cut = np.cumsum(c["l.size"].astype(np.int64))[:-1]
    tracks = list(zip(np.split(np.column_stack([xz[:, 0], c["pt.y"], xz[:, 1]]), cut), np.split(c["pt.flags"], cut)))
    return {l["id"]: (l, [tracks[i]] + ([tracks[l["back"]["track"]]] if "back" in l else [])) for i, l in enumerate(meta["lines"])}


def join_profiles(ways: dict[int, dict], parts: list[tuple[dict[int, np.ndarray], tuple[float, float, float, float]]]) -> dict[int, np.ndarray]:
    """Height profiles of tracks that several parts know: each speaks for its own ground (x0, z0, x1, z1), the first one first."""
    out: dict[int, np.ndarray] = {}
    taken: list[tuple[float, float, float, float]] = []
    for profiles, box in parts:
        for osm, p in profiles.items():
            free = np.ones(len(p), bool)
            for x0, z0, x1, z1 in taken:
                free &= ~((p[:, 0] >= x0) & (p[:, 0] <= x1) & (p[:, 2] >= z0) & (p[:, 2] <= z1))
            if osm not in out:
                if free.sum() > 1:
                    out[osm] = p[free]
            elif free.any() and osm in ways:
                line, every = shapely.linestrings(ways[osm]["pts"]), np.vstack([out[osm], p[free]])
                s = shapely.line_locate_point(line, shapely.points(every[:, [0, 2]]))
                s, first = np.unique(np.round(s, 2), return_index=True)
                out[osm] = every[first]
        taken.append(box)
    return out


def ferries(routes: list[dict], sheet: tuple[float, float, float, float] = (X0, Z0, X1, Z1)) -> list[dict]:
    """Ferry lines inside the world (x0, z0, x1, z1), with plain names: no companies."""
    known = {ref: r["name"] for r in routes if r["type"] == "ferry" and r["pts"] is None for t, ref, _ in r["members"] if t == "w" and r["name"]}
    world = shapely.box(*sheet)
    out = []
    for r in routes:
        if r["type"] != "ferry" or r["pts"] is None:
            continue
        name = r["name"] or known.get(int(r["id"][1:]), "")
        name = _COMPANY.sub("", re.sub(r"\s*\([^)]*(\)|$)", "", name)).strip()
        name = re.sub(r"\s*[-–]\s*", " - ", name)
        parts = [p for p in shapely.get_parts(shapely.intersection(shapely.linestrings(r["pts"]), world)) if p.geom_type == "LineString"]
        if not name or not parts:
            continue
        line = shapely.simplify(max(parts, key=lambda p: p.length), 1.0)
        if line.length > 250:
            out.append(dict(name=name, points=[[round(x, 1), round(z, 1)] for x, z in shapely.get_coordinates(line).tolist()]))
    return sorted(out, key=lambda f: f["name"])
