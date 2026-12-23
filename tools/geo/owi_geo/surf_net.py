"""
The road network as the ground sees it: which ways lie on the ground, how wide they really are between the
houses, where streets meet, how round the kerbs are there and how far before a junction the paint stops.

An "arm" is one end of a street at a node. All arrays named arm_* have one row per arm.
"""
from __future__ import annotations

import numpy as np
import shapely

from . import roads as R
from .surf_lines import Lines, offset, right

RANK = R.CLASS_INDEX
RESIDENTIAL, SERVICE = RANK["residential"], RANK["service"]
MAJOR = RANK["tertiary"]
STREET = np.array([c in R.DRIVABLE and c != "track" for c in R.CLASSES])
KERB_RADIUS = {"motorway": 6, "trunk": 6, "primary": 6, "secondary": 5.5, "tertiary": 5, "residential": 4, "living": 3, "service": 3, "busway": 5}
RADIUS = np.array([KERB_RADIUS.get(c, 3) for c in R.CLASSES], float)
PASSAGES = {"building_passage", "passage", "covered"}
KERB_ROOM = 0.9  # what a narrow street leaves between the kerb and the houses


def tidy(road: dict) -> tuple[np.ndarray, np.ndarray]:
    """Points and node ids without repeated points."""
    p, ids = road["pts"], np.asarray(road["nodes"])
    keep = np.concatenate([[True], np.hypot(*np.diff(p, axis=0).T) > 0.02])
    if keep.sum() < 2:
        return p[:0], ids[:0]
    return p[keep], ids[keep]


class Net:
    def __init__(self, records: list[dict], side: dict, box: tuple[float, float, float, float]):
        rows, parts, ids = [], [], []
        for r in records:
            c = R.road_class(r)
            p = r["pts"]
            lo, hi = p.min(0), p.max(0)
            if c is None or hi[0] < box[0] or lo[0] > box[2] or hi[1] < box[1] or lo[1] > box[3]:
                continue
            p, n = tidy(r)
            if len(p) < 2:
                continue
            kind = side["tunnel"].get(r["id"], "")
            f, b = R.lanes(r)
            sl, sr = R.sidewalks(r)
            rows.append((RANK[c], R.carriageway(r) / 2, sl, sr, f, b, R.one_way(r), r["bridge"], bool(kind) and kind not in PASSAGES, kind in PASSAGES,
                         R.cobbled(r), R.is_link(r), r["id"], r["layer"], r["junction"] in ("roundabout", "circular"), r["service"] == "parking_aisle",
                         r["surface"] in ("ground", "unpaved", "dirt", "earth", "gravel", "fine_gravel", "compacted", "grass", "sand"), hash_name(r["name"] or r["ref"]),
                         side["walk"].get(r["id"], "") == "sidewalk", bool(r["lanes"])))
            parts.append(p)
            ids.append(n)
        a = np.array(rows, float) if rows else np.zeros((0, 20))
        self.lines = Lines(parts)
        self.cls, self.half = a[:, 0].astype(int), a[:, 1]
        self.walk_l, self.walk_r = a[:, 2], a[:, 3]
        self.fwd, self.back, self.way = (a[:, i].astype(int) for i in (4, 5, 6))
        self.bridge, self.tunnel, self.passage, self.cobble, self.link = (a[:, i] > 0 for i in (7, 8, 9, 10, 11))
        self.osm, self.layer = a[:, 12].astype(np.int64), a[:, 13].astype(int)
        self.ring, self.aisle, self.dirt, self.name, self.sidewalk, self.counted = a[:, 14] > 0, a[:, 15] > 0, a[:, 16] > 0, a[:, 17].astype(np.int64), a[:, 18] > 0, a[:, 19] > 0
        self.ground = ~self.bridge & ~self.tunnel
        self.street = STREET[self.cls] if len(a) else np.zeros(0, bool)
        self.full = self.half.copy()
        self._nodes(np.concatenate(ids) if ids else np.zeros(0, np.int64))

    def fit_between(self, buildings: shapely.STRtree) -> None:
        """Small streets become narrower where the houses leave no room for the usual width."""
        small = np.flatnonzero(self.street & self.ground & ~self.passage & (self.cls >= RESIDENTIAL) & (self.half > 1.6))
        if not len(small) or not len(buildings.geometries):
            return
        line, s, _ = self.lines.samples(small, 6.0)
        pts = shapely.points(self.lines.at(line, s)[0])
        room = np.full(len(pts), 9.0)
        (i, _), d = buildings.query_nearest(pts, max_distance=5.0, return_distance=True, all_matches=False)
        room[i] = d
        order = np.lexsort((room, line))
        first = np.searchsorted(line[order], small)
        count = np.bincount(line, minlength=self.lines.n)[small]
        tight = room[order][first + (count * 0.2).astype(int)]
        self.half[small] = np.minimum(self.half[small], np.maximum(tight - KERB_ROOM, 1.5))

    # -- nodes and arms ------------------------------------------------------------------------------------------

    def _nodes(self, ids: np.ndarray) -> None:
        L, self.ids = self.lines, ids
        on_street = self.street[L.line] if len(ids) else np.zeros(0, bool)
        self.pt = np.flatnonzero(on_street)
        self.node_id, u = np.unique(ids[self.pt], return_inverse=True)
        self.node_of = np.full(len(ids), -1)
        self.node_of[self.pt] = u
        first, last = np.zeros(len(ids), bool), np.zeros(len(ids), bool)
        first[L.start[:-1]] = True
        last[L.start[1:] - 1] = True
        out, back = self.pt[~last[self.pt]], self.pt[~first[self.pt]]
        degree = np.bincount(np.concatenate([self.node_of[out], self.node_of[back]]), minlength=len(self.node_id))
        self.degree = degree
        self.node_xy = np.zeros((len(self.node_id), 2))
        self.node_xy[u] = L.xy[self.pt]
        is_key = np.zeros(len(ids), bool)
        is_key[self.pt] = (degree[u] >= 3) | first[self.pt] | last[self.pt]
        self.key = is_key
        # Distance along the line to the next junction or line end, in both directions.
        n = len(ids)
        idx = np.where(is_key, np.arange(n), n)
        following = np.minimum.accumulate(idx[::-1])[::-1]
        previous = np.maximum.accumulate(np.where(is_key, np.arange(n), -1))
        out, back = out[is_key[out]], back[is_key[back]]
        self.arm_pt = np.concatenate([out, back])
        self.arm_sign = np.concatenate([np.ones(len(out), int), -np.ones(len(back), int)])
        self.arm_way = L.line[self.arm_pt]
        self.arm_node = self.node_of[self.arm_pt]
        self.arm_end = np.concatenate([following[out + 1], previous[back - 1]]) if len(self.arm_pt) else np.zeros(0, int)
        self.arm_len = np.abs(L.s[self.arm_end] - L.s[self.arm_pt])
        self.arm_at = {1: np.full(n, -1), -1: np.full(n, -1)}
        for sign in (1, -1):
            m = self.arm_sign == sign
            self.arm_at[sign][self.arm_pt[m]] = np.flatnonzero(m)
        self.arm_dir = self._towards(np.arange(len(self.arm_pt)), np.full(len(self.arm_pt), 9.0))
        near, t = L.at(self.arm_way, L.s[self.arm_pt] + self.arm_sign * 0.01)
        self.arm_start_dir = t * self.arm_sign[:, None]
        order = np.lexsort((np.arctan2(self.arm_dir[:, 1], self.arm_dir[:, 0]), self.arm_node))
        self.arms_of = np.searchsorted(self.arm_node[order], np.arange(len(self.node_id) + 1))
        self.arm_order = order

        by_node = np.argsort(u, kind="stable")
        self._pts, self._pts_at = self.pt[by_node], np.searchsorted(u[by_node], np.arange(len(self.node_id) + 1))

    def find(self, osm_node: int) -> int:
        """Node number of an OpenStreetMap node, -1 when no street passes it."""
        i = int(np.searchsorted(self.node_id, osm_node))
        return i if i < len(self.node_id) and self.node_id[i] == osm_node else -1

    def points_at(self, node: int) -> np.ndarray:
        """Rows of `lines.xy` at a node, one per way."""
        return self._pts[self._pts_at[node]:self._pts_at[node + 1]]

    def arms(self, node: int) -> np.ndarray:
        return self.arm_order[self.arms_of[node]:self.arms_of[node + 1]]

    def _towards(self, arm: np.ndarray, reach: np.ndarray) -> np.ndarray:
        """Direction from the node to the place `reach` metres down the arm."""
        L, k = self.lines, self.arm_pt[arm]
        far, _ = L.at(self.arm_way[arm], L.s[k] + self.arm_sign[arm] * np.minimum(np.maximum(reach, 3.0), np.maximum(self.arm_len[arm], 0.5)))
        d = far - L.xy[k]
        return d / np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-9)[:, None]

    def junctions(self, signals: set[int]) -> None:
        """Kerb fillets, node discs, tapers, through streets and paint cuts. Needs the final widths."""
        L = self.lines
        arm_w = self.half[self.arm_way]
        self.cut = np.zeros(len(self.arm_pt))
        # Neighbouring arms around every junction, by rising angle.
        first = self.arms_of[:-1]
        count = np.diff(self.arms_of)
        many = np.flatnonzero(count >= 3)
        i = np.concatenate([np.arange(first[n], first[n] + count[n]) for n in many]) if len(many) else np.zeros(0, int)
        node = np.repeat(many, count[many])
        j = np.where(i + 1 < first[node] + count[node], i + 1, first[node])
        i, j = self.arm_order[i], self.arm_order[j]
        # A line that ends in a plain joint goes on in the next one.
        room = self.arm_len + np.where(self.degree[self.node_of[self.arm_end]] == 2, 8.0, 0.0) if len(self.arm_len) else self.arm_len
        most = np.minimum(RADIUS[self.cls[self.arm_way[i]]], RADIUS[self.cls[self.arm_way[j]]])
        d_i, d_j = self.arm_dir[i], self.arm_dir[j]
        # Streets bend: the second round aims at the places where the first one ended.
        for again in (True, False):
            phi = np.mod(np.arctan2(d_j[:, 1], d_j[:, 0]) - np.arctan2(d_i[:, 1], d_i[:, 0]), 2 * np.pi)
            ok = (phi > np.radians(8)) & (phi < np.radians(160))
            i, j, phi, most, d_i, d_j = i[ok], j[ok], phi[ok], most[ok], d_i[ok], d_j[ok]
            sin, cos = np.sin(phi), np.cos(phi)
            a_i, a_j = (arm_w[j] + arm_w[i] * cos) / sin, (arm_w[i] + arm_w[j] * cos) / sin
            t = np.minimum(np.minimum(room[i] - a_i, room[j] - a_j), 13.0)
            r = np.where(phi < np.radians(20), 0, np.minimum(most, t * np.tan(phi / 2)))
            t = np.where(r > 0.2, r / np.tan(phi / 2), 0.0)
            if again:
                d_i, d_j = self._towards(i, a_i + t), self._towards(j, a_j + t)
        for arm, reach in ((i, a_i + t), (j, a_j + t)):
            np.maximum.at(self.cut, arm, np.clip(np.where(phi < np.radians(25), np.minimum(reach, 45), reach), 0, 45))
        good = (r > 0.2) & self.ground[self.arm_way[i]] & self.ground[self.arm_way[j]]
        self.fillets, self.fillet_way = self._fillets(i[good], j[good], d_i[good], d_j[good], phi[good], a_i[good], a_j[good], t[good], r[good])
        self._discs(arm_w)
        self._through(many, signals)
        self._tapers()

    def _fillets(self, i, j, d_i, d_j, phi, a_i, a_j, t, r):
        """The ground between two kerbs and the arc that joins them, down to the middle of the junction."""
        if not len(i):
            return np.zeros(0, object), np.zeros(0, int)
        arm_w = self.half[self.arm_way]
        o = self.lines.xy[self.arm_pt[i]]
        n_i, n_j = right(d_i), -right(d_j)
        p = o + d_i * a_i[:, None] + n_i * arm_w[i][:, None]
        centre = p + d_i * t[:, None] + n_i * r[:, None]
        steps = np.linspace(0, 1, 7)
        # The arc runs from the kerb of i to the kerb of j, bulging towards the corner p.
        from_i, from_j = -n_i, -n_j
        turn = np.pi - phi
        arc = (np.sin((1 - steps)[None] * turn[:, None])[..., None] * from_i[:, None] + np.sin(steps[None] * turn[:, None])[..., None] * from_j[:, None]) / np.sin(turn)[:, None, None]
        ring = np.concatenate([o[:, None], (o + d_i * np.maximum(a_i + t, 0)[:, None])[:, None], centre[:, None] + arc * r[:, None, None], (o + d_j * np.maximum(a_j + t, 0)[:, None])[:, None], o[:, None]], 1)
        polys = shapely.polygons(ring)
        bad = ~shapely.is_valid(polys)
        polys[bad] = shapely.buffer(polys[bad], 0)
        w_i, w_j = self.arm_way[i], self.arm_way[j]
        return polys, np.where(self.cls[w_i] >= self.cls[w_j], w_i, w_j)

    def _discs(self, arm_w: np.ndarray) -> None:
        """Lines are widened with flat ends; a disc closes the outside of the bend where they meet."""
        order = np.lexsort((-np.where(self.ground[self.arm_way], arm_w, 0), self.arm_node))
        first = np.searchsorted(self.arm_node[order], np.arange(len(self.node_id)))
        two = np.flatnonzero(self.degree >= 2)
        is_end = np.zeros(len(self.node_id), bool)
        ends = np.concatenate([self.lines.start[:-1][self.street], self.lines.start[1:][self.street] - 1]) if self.lines.n else np.zeros(0, int)
        is_end[self.node_of[ends]] = True
        two = two[is_end[two]]
        second = order[first[two] + 1]
        fine = self.ground[self.arm_way[second]]
        self.disc_xy, self.disc_r, self.disc_way = self.node_xy[two[fine]], arm_w[second[fine]], self.arm_way[second[fine]]
        # Sidewalks also go round the end of a dead end.
        dead = np.flatnonzero(self.degree == 1)
        dead = dead[self.ground[self.arm_way[order[first[dead]]]]]
        ways = np.concatenate([self.disc_way, self.arm_way[order[first[dead]]]])
        both = np.minimum(self.walk_l[ways], self.walk_r[ways])
        self.turn_xy = np.concatenate([self.disc_xy, self.node_xy[dead]])[both > 0]
        self.turn_r = (np.concatenate([self.disc_r, self.half[ways[len(self.disc_way):]]]) + both)[both > 0]

    def _through(self, many: np.ndarray, signals: set[int]) -> None:
        """Which arm goes on in which, and at which junctions the paint of an arm has to stop."""
        n = len(self.arm_pt)
        self.partner = np.full(n, -1)
        self.stops = np.zeros(n, bool)
        two = self.arms_of[:-1][np.diff(self.arms_of) == 2]
        a, b = self.arm_order[two], self.arm_order[two + 1]
        self.partner[a], self.partner[b] = b, a
        way, d = self.arm_way, self.arm_dir
        for node in many:
            arms = self.arms(node)
            w = way[arms]
            cos = d[arms] @ d[arms].T
            lit = self.node_id[node] in signals
            rank, link = self.cls[w], self.link[w]
            fits = (cos < -0.77) & (np.abs(rank[:, None] - rank[None]) <= 1) & (link[:, None] == link[None])
            score = np.where(fits, -cos + 0.6 * (w[:, None] == w[None]) + 0.2 * (rank[:, None] == rank[None]), -1)
            best = score.argmax(1)
            for k, a in enumerate(arms):
                p = best[k] if score[k, best[k]] > 0 and best[best[k]] == k else -1
                if p >= 0:
                    self.partner[a] = arms[p]
                other = np.ones(len(arms), bool)
                other[k] = False
                if p >= 0:
                    other[p] = False
                # A slip road that joins at a flat angle does not break the lanes of the main road.
                merge = link & (np.abs(cos[k]) > 0.8) & ~link[k]
                self.stops[a] = p < 0 or lit or bool((other & (rank <= rank[k]) & ~merge).any())

    def _tapers(self) -> None:
        """Where the width of a street changes at a node, the narrower part opens like a funnel."""
        L, polys, ways = self.lines, [], []
        a = np.flatnonzero(self.partner >= 0)
        b = self.partner[a]
        w_a, w_b = self.arm_way[a], self.arm_way[b]
        more = self.half[w_b] - self.half[w_a]
        self.funnel = np.zeros(len(self.arm_pt))
        for arm, w, dw in zip(a, w_a, more):
            if not (0.3 < dw < 12 and self.ground[w]) or self.arm_len[arm] < 3:
                continue
            size = min(8 * dw, 0.6 * self.arm_len[arm], 40.0)
            s, sign = L.s[self.arm_pt[arm]], self.arm_sign[arm]
            pts = L.cut(w, *(sorted((s, s + sign * size))))
            if sign < 0:
                pts = pts[::-1]
            run = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(pts, axis=0).T))])
            k = run / max(run[-1], 1e-6)
            wide = self.half[w] + dw * (1 - k * k * (3 - 2 * k)) if len(k) > 4 else None
            if wide is None:
                mid, _ = L.at(np.full(6, w), s + sign * np.linspace(0, size, 6))
                pts, k = mid, np.linspace(0, 1, 6)
                wide = self.half[w] + dw * (1 - k * k * (3 - 2 * k))
            ring = np.concatenate([offset(pts, wide), offset(pts, -wide)[::-1]])
            polys.append(shapely.buffer(shapely.polygons(ring), 0))
            ways.append(w)
            self.funnel[arm] = size
        self.taper = np.array(polys, dtype=object)
        self.taper_way = np.array(ways, int)

    # -- walking along streets -------------------------------------------------------------------------------------

    def ahead(self, way: int, s: float, sign: int, limit: float):
        """Pieces of street from (way, s) in driving direction `sign`: (way, s, sign, distance so far), then the node."""
        L, run, seen = self.lines, 0.0, set()
        while run < limit and (way, sign) not in seen:
            seen.add((way, sign))
            yield way, s, sign, run
            end = L.start[way + 1] - 1 if sign > 0 else L.start[way]
            run += abs(L.s[end] - s)
            node = self.node_of[end]
            arm = self.arm_at[-sign][end]
            if self.degree[node] != 2 or self.partner[arm] < 0:
                return
            nxt = self.partner[arm]
            way, s, sign = int(self.arm_way[nxt]), float(L.s[self.arm_pt[nxt]]), int(self.arm_sign[nxt])

    def along(self, way: int, s: float, sign: int, distance: float):
        """(way, s, sign) after driving `distance` metres, or None where the street ends before."""
        for w, s0, sg, run in self.ahead(way, s, sign, distance + 0.01):
            left = self.lines.length[w] - s0 if sg > 0 else s0
            if run + left >= distance:
                return w, s0 + sg * (distance - run), sg
        return None

    def next_junction(self, way: int, s: float, sign: int, limit: float):
        """(arm at the junction that points back to us, distance) or None."""
        L = self.lines
        for w, s0, sg, run in self.ahead(way, s, sign, limit):
            a, b = L.start[w], L.start[w + 1]
            k = np.flatnonzero(self.key[a:b] & (self.degree[self.node_of[a:b]] >= 3) & ((L.s[a:b] - s0) * sg > 0.05)) + a
            if len(k):
                k = k[0] if sg > 0 else k[-1]
                d = run + abs(L.s[k] - s0)
                return (int(self.arm_at[-sg][k]), d) if d <= limit else None
        return None


def hash_name(name: str) -> int:
    h = 7
    for ch in name:
        h = (h * 131 + ord(ch)) & 0x7FFFFFFF
    return h
