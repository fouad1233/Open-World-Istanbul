"""
Road paint: lane, centre and edge lines, zebra crossings, stop lines, arrows, parking bays, tram rails.

Lines along a street are laid out once for the whole network, in the coordinates of the street (distance along it,
metres to the right of its middle). Whatever depends on the finished kerb is decided in the tile.
"""
from __future__ import annotations

from collections import defaultdict

import numpy as np
import shapely

from .config import TILE
from .surf_land import G
from .surf_lines import offset, right
from .surf_net import MAJOR, RANK, RESIDENTIAL, Net

LANE, CENTRE, CENTRE_DASHED, EDGE, STOP, ZEBRA, PARKING, AHEAD, LEFT, RIGHT, RAIL = range(11)
TRUNK, SECONDARY, TERTIARY = RANK["trunk"], RANK["secondary"], RANK["tertiary"]
ARROW = {"left": LEFT, "slight_left": LEFT, "sharp_left": LEFT, "right": RIGHT, "slight_right": RIGHT, "sharp_right": RIGHT, "through": AHEAD}
ARROW_LENGTH = 5.0
BAY, BAY_DEPTH, BAY_AISLE = 2.5, 5.0, 6.0


class Paint:
    def __init__(self, net: Net, side: dict, signals: dict, crossings: dict, lots, tracks):
        self.net, self.side = net, side
        self.kind: list[int] = []
        self.width: list[float] = []
        self.line: list[np.ndarray] = []
        self.deck: list[bool] = []
        self.shift = self._shift()
        self.lane = self._lane_width()
        self._zebras(crossings)
        self.stop_at: list[tuple] = []
        self._signals(signals, crossings)
        self._lanes()
        self._deck_edges()
        self._rails(tracks)
        self._bays(lots)
        self.geoms = shapely.linestrings(np.concatenate(self.line), indices=np.repeat(np.arange(len(self.line)), [len(p) for p in self.line])) if self.line else np.zeros(0, object)
        self.tree = shapely.STRtree(self.geoms)
        self.kind, self.width, self.deck = np.array(self.kind, int), np.array(self.width), np.array(self.deck, bool)

    def _add(self, kind: int, width: float, pts, deck: bool = False) -> None:
        self.kind.append(kind)
        self.width.append(width)
        self.line.append(np.asarray(pts))
        self.deck.append(bool(deck))

    # -- lanes ------------------------------------------------------------------------------------------------------

    def _lane_width(self) -> np.ndarray:
        n = np.maximum(self.net.fwd + self.net.back, 1)
        room = 2 * self.net.half - np.where(self.net.cls == RANK["motorway"], 2.5, np.where(self.net.cls == TRUNK, 1.0, 0.4))
        return room / n

    def _shift(self) -> np.ndarray:
        """Metres from the middle of the carriageway to the line between the two directions."""
        return (self.net.back - self.net.fwd) / 2 * self._lane_width()

    def _painted(self) -> np.ndarray:
        net = self.net
        n = net.fwd + net.back
        main = (net.cls <= MAJOR) | (net.cls == RANK["busway"])
        small = (net.cls == RESIDENTIAL) & net.counted & (n >= 2) & (net.half > 2.9)
        return np.flatnonzero(net.street & ~net.tunnel & (main | small) & (n >= 2) & (net.half > 2.7))

    def _lanes(self) -> None:
        net, L = self.net, self.net.lines
        gaps = defaultdict(list)
        lanes = net.fwd + net.back
        for a in np.flatnonzero(net.stops | (net.funnel > 0) | (net.partner >= 0)):
            s, sign, w = L.s[net.arm_pt[a]], net.arm_sign[a], net.arm_way[a]
            size = net.cut[a] + 0.5 if net.stops[a] else 0.0
            p = net.partner[a]
            if p >= 0 and lanes[net.arm_way[p]] != lanes[w]:
                size = max(size, net.funnel[a], 3.0)
            if size:
                gaps[w].append(span(s, s + sign * size))
        for w, z in self.zebra_on.items():
            gaps[w] += [(s - width / 2 - 1.0, s + width / 2 + 1.0) for s, width in z]
        # Between the stop line and the crossing there is nothing to paint.
        for w, s, sign in self.stop_at:
            gaps[w].append(span(s - sign * 0.2, s + sign * 4.0))
        for w in self._painted():
            f, b = net.fwd[w], net.back[w]
            deck, cls = net.bridge[w], net.cls[w]
            a0, a1 = net.arm_at[1][L.start[w]], net.arm_at[-1][L.start[w + 1] - 1]
            before = -net.arm_start_dir[net.partner[a0]] if net.partner[a0] >= 0 else None
            after = net.arm_start_dir[net.partner[a1]] if net.partner[a1] >= 0 else None
            thick = 0.2 if cls <= TRUNK else 0.15
            for s0, s1, open0, open1 in free(L.length[w], gaps.get(w, ())):
                if s1 - s0 < 6 and (open0 or open1) or s1 - s0 < 1.5:
                    continue
                pts = L.cut(w, s0, s1)
                put = lambda u, kind, p=pts, d0=None if open0 else before, d1=None if open1 else after: self._add(kind, thick, offset(p, u, d0, d1), deck)
                c, step = self.shift[w], self.lane[w]
                for k in range(1, f):
                    put(c + k * step, LANE)
                for k in range(1, b):
                    put(c - k * step, LANE)
                if f and b:
                    if cls <= SECONDARY:
                        put(c, CENTRE)
                    else:
                        self._centre(w, s0, s1, open0 and cls == TERTIARY, open1 and cls == TERTIARY, c, before, after, deck)

    def _centre(self, w, s0, s1, solid0, solid1, u, before, after, deck) -> None:
        """Dashed, and solid for the last metres before a junction."""
        L = self.net.lines
        near = min(18.0, (s1 - s0) / 3)
        a, b = s0 + near if solid0 else s0, s1 - near if solid1 else s1
        for lo, hi, kind in ((s0, a, CENTRE), (a, b, CENTRE_DASHED), (b, s1, CENTRE)):
            if hi - lo > 1.0:
                self._add(kind, 0.15, offset(L.cut(w, lo, hi), u, before if lo == 0 else None, after if hi == L.length[w] else None), deck)

    def _deck_edges(self) -> None:
        net, L = self.net, self.net.lines
        for w in np.flatnonzero(net.street & net.bridge & (net.cls <= TRUNK)):
            for u in (net.half[w] - 0.3, 0.3 - net.half[w]):
                self._add(EDGE, 0.2, offset(L.cut(w, 0, L.length[w]), u), True)

    # -- crossings and signals ---------------------------------------------------------------------------------------

    def _zebras(self, crossings: dict) -> None:
        net, L = self.net, self.net.lines
        self.zebra_on = defaultdict(list)
        rows = []
        walk_pt = {}
        for k in np.flatnonzero(np.isin(net.ids, np.fromiter(crossings, np.int64, len(crossings))) & ~net.street[L.line] & (net.cls[L.line] != RANK["track"])) if L.n else ():
            walk_pt.setdefault(int(net.ids[k]), int(k))
        for osm, (_, _, kind, marks) in crossings.items():
            if kind in ("unmarked", "no", "informal") or marks == "no" or kind == "" and marks == "":
                continue
            node = net.find(osm)
            if node < 0:
                continue
            pts = net.points_at(node)
            pts = pts[~net.tunnel[L.line[pts]]]
            if not len(pts):
                continue
            k = min(pts, key=lambda q: (net.cls[L.line[q]], -net.half[L.line[q]]))
            w = L.line[k]
            s = float(L.s[k])
            if net.cls[w] > RANK["service"]:
                continue
            width = 4.0 if net.cls[w] <= SECONDARY else 3.5 if net.cls[w] == TERTIARY else 3.0
            sign = 0
            if net.degree[node] >= 3:
                # In the middle of a junction: on the arm that is free of the other streets soonest.
                arms = [a for a in net.arms(node) if net.cls[net.arm_way[a]] == net.cls[w] and net.arm_len[a] > net.cut[a] + width + 2]
                if not arms:
                    continue
                a = min(arms, key=lambda q: net.cut[q])
                w, sign = int(net.arm_way[a]), int(net.arm_sign[a])
                s = float(L.s[net.arm_pt[a]] + sign * (net.cut[a] + width / 2 + 0.5))
            p, d = L.at(w, s)
            across = right(d)
            q = walk_pt.get(osm)
            if q is not None and not sign:
                e = L.xy[min(q + 1, L.start[L.line[q] + 1] - 1)] - L.xy[max(q - 1, L.start[L.line[q]])]
                e = e / max(np.hypot(*e), 1e-6)
                c = float(e @ across)
                if abs(c) > 0.85:
                    across = e * np.sign(c)
            self.zebra_on[w].append((s, width))
            rows.append((p[0], p[1], across[0], across[1], width, net.half[w], net.bridge[w]))
        self.zebra = np.array(rows) if rows else np.zeros((0, 7))

    def _signals(self, signals: dict, crossings: dict) -> None:
        """Stop lines and lane arrows at every traffic light."""
        net, L = self.net, self.net.lines
        wanted = []
        for osm in signals:
            node = net.find(osm)
            if node < 0:
                continue
            if net.degree[node] >= 3:
                for a in net.arms(node):
                    w, out = int(net.arm_way[a]), int(net.arm_sign[a])
                    if net.way[w] == out or net.arm_len[a] < net.cut[a] + 7 or net.cls[w] > RANK["service"]:
                        continue
                    wanted.append((w, float(L.s[net.arm_pt[a]] + out * (net.cut[a] + 1.0)), -out))
                continue
            pts = net.points_at(node)
            k = pts[0]
            w, s = int(L.line[k]), float(L.s[k])
            tag = self.side["signal"].get(osm, "")
            dirs = [int(net.way[w])] if net.way[w] else [1] if tag == "forward" else [-1] if tag == "backward" else [1, -1]
            if len(dirs) == 2 and tag != "both" and osm not in crossings:
                to = [net.next_junction(w, s, g, 60.0) for g in dirs]
                if any(to):
                    dirs = [dirs[int(np.argmin([t[1] if t else 1e9 for t in to]))]]
            for g in dirs:
                wanted.append((w, s, g))
        placed = defaultdict(list)
        for w, s, g in wanted:
            spot = self._behind_crossing(w, s, g)
            if spot is None:
                continue
            w, s, g = spot
            if net.tunnel[w]:
                continue
            p, d = L.at(w, s)
            d = d * g
            cell = (int(p[0] // 20), int(p[1] // 20))
            near = [q for i in (-1, 0, 1) for j in (-1, 0, 1) for q in placed[cell[0] + i, cell[1] + j]]
            if any(e @ d > 0.85 and abs((p - o) @ d) < 16 and abs((p - o) @ right(d)) < 2.5 for o, e in near):
                continue
            placed[cell].append((p, d))
            self.stop_at.append((w, s, g))
            u0, u1 = self._side(w, g)
            q = p + right(d) * np.array([[u0], [u1]])
            self._add(STOP, 0.4, q, net.bridge[w])
            self._arrows(w, s, g)

    def _side(self, w: int, g: int) -> tuple[float, float]:
        """From where to where, right of the middle in driving direction, the lanes of one direction reach."""
        net = self.net
        kerb = net.half[w] - 0.3
        return (-kerb if net.way[w] else self.shift[w] * g + 0.15), kerb

    def _behind_crossing(self, w: int, s: float, g: int):
        """The place of a stop line: before the crossing next to the light, and outside the junction."""
        net, L = self.net, self.net.lines
        got = net.next_junction(w, s, g, 45.0)
        reach = min(27.0, got[1] + 1.0) if got else 27.0
        for w1, s1, g1, run in net.ahead(w, s, g, reach):
            for z, width in self.zebra_on.get(w1, ()):
                d = run + (z - s1) * g1
                if -5.0 < d < reach and (z - s1) * g1 > -5.0:
                    back = d - width / 2 - 1.3
                    return net.along(w, s, g, back) if back > 0 else flip(net.along(w, s, -g, -back))
        if got:
            arm, d = got
            need = net.cut[arm] + 1.0 - d
            if need > 0:
                return flip(net.along(w, s, -g, need)) or (w, s, g)
        return w, s, g

    def _arrows(self, w: int, s: float, g: int) -> None:
        net, L = self.net, self.net.lines
        turns = self._turns(w, s, g)
        for tip in (4.0, 32.0):
            head, tail = net.along(w, s, -g, tip), net.along(w, s, -g, tip + ARROW_LENGTH)
            if head is None or tail is None or head[0] != tail[0]:
                return
            v, sv, gv = head[0], head[1], -head[2]
            n = net.fwd[v] if gv > 0 else net.back[v]
            if n < 2 or net.cls[v] > MAJOR or net.tunnel[v] or tip > 20 and net.next_junction(w, s, -g, tip + 12):
                return
            tagged = self.side["turns"].get(int(net.osm[v]))
            text = (tagged[0] if gv > 0 or net.way[v] else tagged[1]).split("|") if tagged else []
            q0, d = L.at(v, tail[1])
            q1, _ = L.at(v, sv)
            r = right(d * gv)
            for k in range(n):
                u = self.shift[v] * gv + (k + 0.5) * self.lane[v]
                names = {ARROW[t] for t in text[k].split(";") if t in ARROW} if len(text) == n else lane_turns(k, n, turns)
                for kind in names:
                    self._add(kind, 1.0, [q0 + r * u, q1 + r * u], net.bridge[v])

    def _turns(self, w: int, s: float, g: int) -> set[int]:
        """Where one can drive from here at the next junction (and at its far side)."""
        net = self.net
        got = net.next_junction(w, s, g, 45.0)
        out: set[int] = set()
        if not got:
            return {AHEAD}
        arm, node = got[0], net.arm_node[got[0]]
        d = -net.arm_dir[arm]
        for _ in range(2):
            straight = None
            for a in net.arms(node):
                v = net.arm_way[a]
                if a == arm or net.way[v] and net.way[v] != net.arm_sign[a] or net.cls[v] > RANK["living"]:
                    continue
                angle = np.degrees(np.arctan2(d[0] * net.arm_dir[a][1] - d[1] * net.arm_dir[a][0], d @ net.arm_dir[a]))
                if abs(angle) < 38:
                    straight = a
                elif abs(angle) < 150:
                    out.add(RIGHT if angle > 0 else LEFT)
            if straight is None:
                return out
            far = net.arm_end[straight]
            if net.arm_len[straight] > 35 or net.degree[net.node_of[far]] < 3:
                return out | {AHEAD}
            node = net.node_of[far]
            arm = net.arm_at[-net.arm_sign[straight]][far]
        return out | {AHEAD}

    # -- rails and bays -------------------------------------------------------------------------------------------------

    def _rails(self, tracks: list[tuple[np.ndarray, float]]) -> None:
        for pts, gauge in tracks:
            for u in (gauge / 2, -gauge / 2):
                self._add(RAIL, 0.1, offset(pts, u))

    def _bays(self, lots: list[tuple[shapely.Polygon, str]]) -> None:
        """Lines between parked cars: along the aisles where the map knows them, else in rows along the lot."""
        net, L = self.net, self.net.lines
        self.bays: list[np.ndarray] = []
        aisle = np.flatnonzero(net.street & net.ground & (net.cls == RANK["service"]))
        tree = shapely.STRtree(L.geoms[aisle])
        for poly, tag in lots:
            if tag == "parking_space":
                if 7 < poly.area < 45:
                    xy = shapely.get_coordinates(poly.exterior)
                    self.bays.append(np.stack([xy[:-1], xy[1:]], 1))
                continue
            if poly.area < 60:
                continue
            inner = shapely.buffer(poly, -0.2)
            k = aisle[tree.query(poly, predicate="intersects")] if tag not in ("street_side", "lane") else []
            k = [w for w in k if shapely.length(shapely.intersection(L.geoms[w], inner)) > 8]
            if k:
                line, s, _ = L.samples(np.array(k), BAY)
                p, d = L.at(line, s)
                r = right(d)
                h = net.half[line][:, None]
                bars = np.concatenate([np.stack([p + r * h * g, p + r * (h + BAY_DEPTH) * g], 1) for g in (1, -1)])
            else:
                bars = rows(poly, tag in ("street_side", "lane"))
            if len(bars):
                ok = shapely.covers(inner, shapely.linestrings(np.stack([bars[:, 0] * 0.95 + bars[:, 1] * 0.05, bars[:, 1] * 0.95 + bars[:, 0] * 0.05], 1)))
                self.bays.append(bars[ok])
        bars = np.concatenate(self.bays) if self.bays else np.zeros((0, 2, 2))
        self.bays = shapely.linestrings(bars) if len(bars) else np.zeros(0, object)
        self.bay_tree = shapely.STRtree(self.bays)

    # -- in the tile ----------------------------------------------------------------------------------------------------

    def tile(self, ground, surfaces: list) -> tuple[list, list]:
        """(marks on the ground, marks on bridges), cut to the tile."""
        x0, z0 = ground.x0, ground.z0
        k = np.sort(self.tree.query(ground.tile))
        kind, width, deck, geom = [self.kind[k]], [self.width[k]], [self.deck[k]], [self.geoms[k]]

        def more(c, w, g, d=False):
            g = np.atleast_1d(np.asarray(g, dtype=object))
            kind.append(np.full(len(g), c))
            width.append(np.full(len(g), w) if np.isscalar(w) else w)
            deck.append(np.full(len(g), d) if np.isscalar(d) else d)
            geom.append(g)

        lines, wide, high = self._zebra_lines(ground)
        more(ZEBRA, wide, lines, high)
        more(EDGE, 0.2, self._edges(ground))
        lots = np.array([p for c, p in surfaces if c == G["parking"]], dtype=object)
        if len(lots):
            b = self.bays[np.unique(self.bay_tree.query(lots, predicate="intersects")[1])]
            b = shapely.get_parts(shapely.intersection(b, shapely.union_all(shapely.buffer(lots, 0.05))))
            more(PARKING, 0.1, b[shapely.length(b) > 1.8])
        kind, width, deck, geom = map(np.concatenate, (kind, width, deck, geom))
        geom = shapely.simplify(shapely.clip_by_rect(geom, x0, z0, x0 + TILE, z0 + TILE), 0.03)
        out = ([], [])
        for c, w, d, g in zip(kind.tolist(), width.tolist(), deck.tolist(), geom):
            for p in shapely.get_parts(g):
                if p.geom_type == "LineString" and p.length > 0.3:
                    out[bool(d)].append((c, w, shapely.get_coordinates(p)))
        return out

    def _zebra_lines(self, ground):
        z = self.zebra
        m = (np.abs(z[:, 0] - ground.x0 - TILE / 2) < TILE / 2 + 20) & (np.abs(z[:, 1] - ground.z0 - TILE / 2) < TILE / 2 + 20)
        z = z[m]
        if not len(z):
            return np.zeros(0, object), np.zeros(0), np.zeros(0, bool)
        c, d, half, high = z[:, None, :2], z[:, None, 2:4], z[:, 5], z[:, 6] > 0
        t = np.arange(0, 1, 1 / 48)[None] * (half[:, None] + 6)
        ends = []
        shapely.prepare(ground.streets)
        for g in (1, -1):
            p = c + d * (t * g)[..., None]
            out = ~shapely.contains_xy(ground.streets, p[..., 0], p[..., 1])
            first = np.where(out.any(1), out.argmax(1), 48)
            ends.append(np.where(high, half, np.minimum(first * (half + 6) / 48, half + 5) - 0.1))
        ok = (ends[0] + ends[1] > 2.4) & (ends[0] > 0.4) & (ends[1] > 0.4)
        a, b = z[:, :2] + z[:, 2:4] * ends[0][:, None], z[:, :2] - z[:, 2:4] * ends[1][:, None]
        return shapely.linestrings(np.stack([a, b], 1))[ok], z[ok, 4], high[ok]

    def _edges(self, ground):
        """Edge lines of motorways and trunk roads follow the outline of the joined carriageways."""
        net, sc = self.net, ground.scene
        w = ground.ways[net.street[ground.ways]]
        big = w[net.cls[w] <= TRUNK]
        if not len(big):
            return []
        parts = [*shapely.buffer(ground._line(big), net.half[big], cap_style="flat", quad_segs=4)]
        for tree, geoms, owner in ((sc.fillet_tree, net.fillets, net.fillet_way), (sc.taper_tree, net.taper, net.taper_way)):
            k = tree.query(ground.frame)
            parts += list(geoms[k[net.cls[owner[k]] <= TRUNK]])
        k = sc.disc_tree.query(ground.frame)
        k = k[net.cls[net.disc_way[k]] <= TRUNK]
        parts += list(shapely.buffer(shapely.points(net.disc_xy[k]), net.disc_r[k], quad_segs=4))
        joined = shapely.buffer(shapely.buffer(shapely.union_all(parts), 0.35, quad_segs=2), -0.65, quad_segs=2)
        # Open where other streets join and where the carriageway goes on as a bridge or in a tunnel.
        other = w[net.cls[w] > TRUNK]
        away = [*shapely.buffer(ground._line(other), net.half[other] + 0.5, cap_style="flat", quad_segs=2)]
        L = net.lines
        for end, sign in ((L.start[big], 1), (L.start[big + 1] - 1, -1)):
            p = net.partner[net.arm_at[sign][end]]
            loose = (p < 0) & (net.degree[net.node_of[end]] < 3) | (p >= 0) & (~net.ground[net.arm_way[p]] | (net.cls[net.arm_way[p]] > TRUNK))
            d = net.arm_start_dir[net.arm_at[sign][end]][loose]
            c, h = L.xy[end][loose], net.half[big][loose][:, None] + 0.5
            away += list(shapely.buffer(shapely.linestrings(np.stack([c + right(d) * h, c - right(d) * h], 1)), 1.0, cap_style="flat")) if loose.any() else []
        lines = shapely.boundary(joined)
        lines = shapely.difference(lines, shapely.union_all(away)) if away else lines
        lines = shapely.get_parts(shapely.line_merge(lines))
        return lines[shapely.length(lines) > 4]


def flip(spot):
    return spot and (spot[0], spot[1], -spot[2])


def span(a: float, b: float) -> tuple[float, float]:
    return (a, b) if a < b else (b, a)


def free(length: float, gaps) -> list[tuple[float, float, bool, bool]]:
    """What the gaps leave of 0..length: (from, to, starts at a gap, ends at a gap)."""
    out, at, cut = [], 0.0, False
    for a, b in sorted(gaps):
        if a > at:
            out.append((at, min(a, length), cut, True))
        if b > at:
            at, cut = b, True
    if at < length:
        out.append((at, length, cut, False))
    return [o for o in out if o[1] > o[0]]


def lane_turns(k: int, n: int, turns: set[int]) -> set[int]:
    """Usual use of lane k of n (0 = left) when the map does not tell."""
    out = set()
    if k == 0 and LEFT in turns:
        out.add(LEFT)
    if k == n - 1 and RIGHT in turns:
        out.add(RIGHT)
    if AHEAD in turns and (not out or n < 4 and not (n == 3 and LEFT in out)):
        out.add(AHEAD)
    return out or turns or {AHEAD}


def rows(poly: shapely.Polygon, single: bool) -> np.ndarray:
    """Bars between the bays of a lot without mapped aisles: rows along its long side."""
    ring = shapely.get_coordinates(shapely.minimum_rotated_rectangle(poly))
    if len(ring) < 5:
        return np.zeros((0, 2, 2))
    a, b = ring[1] - ring[0], ring[3] - ring[0]
    if np.hypot(*a) < np.hypot(*b):
        a, b = b, a
    long, deep = np.hypot(*a), np.hypot(*b)
    a, b = a / long, b / deep
    if single or deep < 9.5:
        strips = [(0.0, deep)]
    else:
        n = max(1, int((deep + 1.5) // (2 * BAY_DEPTH + BAY_AISLE)))
        size = deep / n if deep / n < 20 else 2 * BAY_DEPTH + BAY_AISLE
        strips = [s for i in range(n) for s in ((i * size, i * size + BAY_DEPTH), ((i + 1) * size - BAY_DEPTH, (i + 1) * size))] if deep >= 14 else [(0.0, BAY_DEPTH)]
    step = BAY if strips[0][1] - strips[0][0] > 3.6 else 6.0
    u = np.arange(step / 2, long, step)
    bars = [np.stack([ring[0] + a * u[:, None] + b * v0, ring[0] + a * u[:, None] + b * v1], 1) for v0, v1 in strips]
    return np.concatenate(bars)
