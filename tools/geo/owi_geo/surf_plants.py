"""Trees along streets, mapped trees and tree rows, and everything that stands as a line: walls, fences, hedges, rails."""
from __future__ import annotations

import numpy as np
import shapely

from . import surf_safe as safe
from .config import TILE
from .surf_land import G
from .surf_lines import Lines, noise, right
from .surf_net import MAJOR, RANK, Net

GENERIC, PLANE, CYPRESS, PINE, JUDAS, LINDEN, PALM, OLIVE = range(8)
HEIGHT = np.array([(6, 10), (12, 20), (9, 16), (8, 14), (4, 7), (8, 13), (6, 10), (4, 6)], float)
WALL, FENCE, CITY_WALL, RETAINING, HEDGE, GUARD_RAIL, RAILING = range(7)
BARRIER = {"wall": (WALL, 2.0), "fence": (FENCE, 1.8), "city_wall": (CITY_WALL, 9.0), "retaining_wall": (RETAINING, 3.0), "hedge": (HEDGE, 1.2),
           "guard_rail": (GUARD_RAIL, 0.75), "jersey_barrier": (WALL, 0.9), "handrail": (RAILING, 1.0), "railing": (RAILING, 1.0)}
GENUS = {"platanus": PLANE, "tilia": LINDEN, "cupressus": CYPRESS, "pinus": PINE, "cedrus": PINE, "cercis": JUDAS, "olea": OLIVE, "phoenix": PALM, "washingtonia": PALM}

# Streets with trees: share of the streets, and which kinds a street may have (one kind per street, like the city plants them).
SHARE = {RANK["primary"]: 0.85, RANK["secondary"]: 0.78, RANK["tertiary"]: 0.6}
BOULEVARD = np.array([PLANE] * 6 + [LINDEN] * 2 + [GENERIC, PINE])
SIDE_STREET = np.array([PLANE, PLANE, LINDEN, LINDEN, LINDEN, GENERIC, GENERIC, JUDAS])
TREE_ROOM = 2.4  # least width of a sidewalk with trees


def in_bosphorus(p: np.ndarray, sea_near: np.ndarray) -> np.ndarray:
    """The two shores of the strait, where the judas trees bloom."""
    return sea_near & (p[:, 0] > 500) & (p[:, 1] < -500)


class Plants:
    def __init__(self, net: Net, paint, strips: dict, trees: list, rows: list, barriers: list, shore):
        self.net = net
        self._street_trees(paint, shore)
        self._middle(strips, shore)
        self._mapped(trees, rows, shore)
        self._barriers(barriers, strips)

    # -- trees --------------------------------------------------------------------------------------------------------

    def _kinds(self, street: np.ndarray, major: np.ndarray, p: np.ndarray, shore) -> np.ndarray:
        kind = np.where(major, BOULEVARD[(noise(street, 5) * len(BOULEVARD)).astype(int)], SIDE_STREET[(noise(street, 6) * len(SIDE_STREET)).astype(int)])
        bosphorus = in_bosphorus(p, shore(p)) & (noise(np.arange(len(p)), street, 7) < 0.45)
        return np.where(bosphorus, JUDAS, kind)

    def _street_trees(self, paint, shore) -> None:
        net, L = self.net, self.net.lines
        w = np.flatnonzero(net.street & net.ground & ~net.link & ~net.ring & (net.cls >= RANK["primary"]) & (net.cls <= MAJOR) & (net.walk_l + net.walk_r > 0))
        street = np.where(net.name[w] == 7, net.osm[w], net.name[w])
        w = w[noise(street, 1) < np.array([SHARE[c] for c in net.cls[w]])] if len(w) else w
        parts = []
        if len(w):
            line, s, _ = L.samples(w, 11.0)
            for g in (1, -1):
                q = s + (noise(net.osm[line], np.round(s), g) - 0.5) * 2.4
                keep = (net.walk_r if g > 0 else net.walk_l)[line] > 0
                parts.append((line[keep], q[keep], np.full(keep.sum(), g)))
        line, s, side = (np.concatenate(v) for v in zip(*parts)) if parts else (np.zeros(0, int), np.zeros(0), np.zeros(0))
        # Corners, crossings and stop lines stay free.
        arm = np.flatnonzero(net.degree[net.arm_node] >= 3)
        blocked_line = np.concatenate([net.arm_way[arm], *([np.full(len(z), k) for k, z in paint.zebra_on.items()])]).astype(np.int64)
        at = L.s[net.arm_pt[arm]]
        lo = np.concatenate([np.minimum(at, at + net.arm_sign[arm] * (net.cut[arm] + 4)) - 0.5, *([[a - b / 2 - 5 for a, b in z] for z in paint.zebra_on.values()])])
        hi = np.concatenate([np.maximum(at, at + net.arm_sign[arm] * (net.cut[arm] + 4)) + 0.5, *([[a + b / 2 + 5 for a, b in z] for z in paint.zebra_on.values()])])
        self_ok = ~inside_spans(L, line, s, blocked_line, lo, hi)
        line, s, side = line[self_ok], s[self_ok], side[self_ok]
        c, d = L.at(line, s)
        n = right(d) * side[:, None]
        half = net.half[line][:, None]
        self.tree_xy = c + n * (half + 1.0)
        # Three points across the sidewalk that must all lie on it.
        self.tree_probe = np.stack([c + n * (half + v) for v in (0.25, 1.0, TREE_ROOM - 0.05)], 1)
        street = np.where(net.name[line] == 7, net.osm[line], net.name[line])
        self.tree_kind = self._kinds(street, net.cls[line] <= RANK["secondary"], self.tree_xy, shore)
        self.tree_seed = noise(net.osm[line], np.round(s * 4), side)

    def _middle(self, strips: dict, shore) -> None:
        """Trees in the planted strip between two carriageways, one row down the middle."""
        net = self.net
        a, b, s0, way, gap = strips["mid0"], strips["mid1"], strips["s0"], strips["way"], strips["gap"]
        street = np.where(net.name[way] == 7, net.osm[way], net.name[way])
        ok = strips["against"] & (gap > 3.4) & (net.cls[way] >= RANK["trunk"]) & (net.cls[way] <= MAJOR) & (noise(street, 3) < 0.7)
        a, b, s0, way, street = a[ok], b[ok], s0[ok], way[ok], street[ok]
        size = np.hypot(*(b - a).T)
        n = (np.floor((s0 + size) / 10.0) - np.floor(s0 / 10.0)).astype(int)
        k = np.repeat(np.arange(len(a)), n)
        i = np.arange(len(k)) - np.repeat(np.cumsum(n) - n, n)
        t = ((np.floor(s0[k] / 10.0) + 1 + i) * 10.0 - s0[k]) / np.maximum(size[k], 1e-6)
        self.mid_xy = a[k] + (b[k] - a[k]) * np.clip(t, 0, 1)[:, None]
        self.mid_kind = self._kinds(street[k], np.ones(len(k), bool), self.mid_xy, shore)
        self.mid_seed = noise(net.osm[way[k]], np.round(s0[k] + i * 10), 9)

    def _mapped(self, trees: list, rows: list, shore) -> None:
        xy = [np.array([(t[0], t[1]) for t in trees], float).reshape(-1, 2)]
        kind = [np.array([mapped_kind(t[2], t[3]) for t in trees], int)]
        high = [np.array([t[4] if t[4] and 1.5 < t[4] < 45 else 0 for t in trees], float)]
        if rows:
            L = Lines([np.asarray(r) for r in rows])
            line, s, _ = L.samples(np.arange(L.n), 8.0)
            xy.append(L.at(line, s)[0])
            kind.append(np.array([PLANE, LINDEN, CYPRESS, PINE, -1])[(noise(line, 4) * 5).astype(int)])
            high.append(np.zeros(len(line)))
        self.map_xy, kind, self.map_height = np.concatenate(xy), np.concatenate(kind), np.concatenate(high)
        self.map_seed = noise(np.round(self.map_xy[:, 0] * 4), np.round(self.map_xy[:, 1] * 4))
        free = kind < 0
        pick = np.array([GENERIC, GENERIC, PLANE, PLANE, LINDEN, PINE])[(self.map_seed * 997 % 1 * 6).astype(int)]
        pick = np.where(in_bosphorus(self.map_xy, shore(self.map_xy)) & (self.map_seed * 331 % 1 < 0.4), JUDAS, pick)
        self.map_kind, self.map_free = np.where(free, pick, kind), free

    def tile_trees(self, ground, surfaces: list, cells: np.ndarray) -> list[tuple[float, float, int, float]]:
        x0, z0 = ground.x0, ground.z0
        out = []

        def put(xy, kind, seed, height=None):
            lo, hi = HEIGHT[kind].T
            h = lo + (hi - lo) * (seed * 61 % 1)
            h = np.where(height > 0, height, h) if height is not None else h
            out.extend(zip(np.round(xy[:, 0], 2).tolist(), np.round(xy[:, 1], 2).tolist(), kind.tolist(), np.round(h, 1).tolist()))

        def here(xy):
            return np.flatnonzero((xy[:, 0] >= x0) & (xy[:, 0] < x0 + TILE) & (xy[:, 1] >= z0) & (xy[:, 1] < z0 + TILE))

        k = here(self.map_xy)
        cell = cells[(self.map_xy[k, 1] - z0).astype(int), (self.map_xy[k, 0] - x0).astype(int)]
        dry = ~np.isin(cell, [G[c] for c in ("road", "building", "sea", "water", "rail", "runway")])
        k, cell = k[dry], cell[dry]
        kind = np.where((cell == G["cemetery"]) & self.map_free[k], CYPRESS, self.map_kind[k])
        put(self.map_xy[k], kind, self.map_seed[k], self.map_height[k])
        taken = shapely.STRtree(shapely.points(self.map_xy[k]))

        def lonely(xy):
            alone = np.ones(len(xy), bool)
            alone[taken.query(shapely.points(xy), predicate="dwithin", distance=5.0)[0]] = False
            return alone

        by_class = lambda c: safe.coverage_union_all([p for q, p in surfaces if q == G[c]])
        k = here(self.tree_xy)
        if len(k):
            walk = by_class("sidewalk")
            shapely.prepare(walk)
            p = self.tree_probe[k]
            # A probe beyond the border is judged by the ones on this side.
            inside = shapely.contains_xy(walk, p[..., 0], p[..., 1]) | (np.abs(p[..., 0] - x0 - TILE / 2) > TILE / 2) | (np.abs(p[..., 1] - z0 - TILE / 2) > TILE / 2)
            k = k[inside.all(1)]
            k = k[lonely(self.tree_xy[k])]
            put(self.tree_xy[k], self.tree_kind[k], self.tree_seed[k])
        k = here(self.mid_xy)
        if len(k):
            green = safe.buffer(by_class("grass"), -0.7)
            shapely.prepare(green)
            k = k[shapely.contains_xy(green, *self.mid_xy[k].T)]
            k = k[lonely(self.mid_xy[k])]
            put(self.mid_xy[k], self.mid_kind[k], self.mid_seed[k])
        return out

    # -- barriers -------------------------------------------------------------------------------------------------------

    def _barriers(self, barriers: list, strips: dict) -> None:
        kind, height, line = [], [], []
        for b in barriers:
            if b["kind"] in BARRIER:
                k, h = BARRIER[b["kind"]]
                kind.append(k)
                height.append(b["height"] if b["height"] and 0.3 < b["height"] < 30 else h)
                line.append(shapely.linestrings(b["pts"]))
        # Fast roads are divided by a rail where nothing grows between them.
        fast = self.net.cls[strips["way"]] <= RANK["trunk"]
        ok = strips["against"] & fast & (self.net.cls[strips["other"]] <= RANK["trunk"]) & (strips["gap"] < 3.4)
        if ok.any():
            mid = shapely.linestrings(np.stack([strips["mid0"][ok], strips["mid1"][ok]], 1))
            joined = shapely.get_parts(shapely.line_merge(safe.union_all(mid, grid_size=0.05)))
            joined = shapely.simplify(joined[shapely.length(joined) > 6], 0.15)
            kind += [GUARD_RAIL] * len(joined)
            height += [0.75] * len(joined)
            line += list(joined)
        self.bar_kind, self.bar_height, self.bar_line = np.array(kind, int), np.array(height, float), np.array(line, dtype=object)
        self.bar_tree = shapely.STRtree(self.bar_line)

    def tile_barriers(self, ground) -> list[tuple[int, float, np.ndarray]]:
        """Barriers end where a street passes. Those on the edge of a bridge belong to the bridge."""
        k = np.sort(self.bar_tree.query(ground.tile, predicate="intersects"))
        if not len(k):
            return []
        lines = shapely.clip_by_rect(self.bar_line[k], ground.x0, ground.z0, ground.x0 + TILE, ground.z0 + TILE)
        lines = safe.difference(lines, safe.buffer(ground.streets, 0.15, quad_segs=1))
        if len(ground.above):
            lines = safe.difference(lines, safe.union_all(safe.buffer(ground._line(ground.above), self.net.half[ground.above] + 1.5, quad_segs=2)))
        out = []
        for i, g in zip(k, lines):
            for p in shapely.get_parts(shapely.line_merge(g) if g.geom_type == "MultiLineString" else g):
                if p.geom_type == "LineString" and p.length > 0.6:
                    out.append((int(self.bar_kind[i]), float(self.bar_height[i]), shapely.get_coordinates(p)))
        return out


def mapped_kind(leaf: str | None, genus: str | None) -> int:
    """Kind of a mapped tree, -1 = the map does not say."""
    first = (genus or "").split(" ")[0].lower()
    if first in GENUS:
        return GENUS[first]
    if leaf == "palm":
        return PALM
    return PINE if leaf == "needleleaved" else -1


def inside_spans(L: Lines, line: np.ndarray, s: np.ndarray, span_line: np.ndarray, lo: np.ndarray, hi: np.ndarray) -> np.ndarray:
    """Which points (line, s) lie in one of the spans (line, lo..hi)."""
    out = np.zeros(len(line), bool)
    if not len(line) or not len(span_line):
        return out
    base = L._base
    points = base[line] + s
    a, b = base[span_line] + np.maximum(lo, 0), base[span_line] + np.minimum(hi, L.length[span_line])
    order = np.argsort(points)
    i, j = np.searchsorted(points[order], a), np.searchsorted(points[order], b)
    ok = j > i
    depth = np.bincount(i[ok], minlength=len(points) + 1) - np.bincount(j[ok], minlength=len(points) + 1)
    out[order] = np.cumsum(depth)[:-1] > 0
    return out
