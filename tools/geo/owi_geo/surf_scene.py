"""Everything the tiles need, prepared once: road network, areas, houses, sea, tracks, and the zones between roads."""
from __future__ import annotations

import numpy as np
import shapely

from . import roads as R
from . import surf_land as land
from . import surf_safe as safe
from .config import TILE, TX0, TX1, TZ0, TZ1, X0, X1, Z0, Z1, load
from .measured import paving
from .surf_lines import offset, right
from .surf_net import MAJOR, RANK, Net
from .surf_osm import side_tags
from .surf_paint import Paint
from .surf_plants import Plants

MARGIN = 40  # metres around a tile that can still change what lies in it
BLOCK = 8  # tiles per block when large polygons are cut in two rounds
PEDESTRIAN, FOOTWAY, STEPS = RANK["pedestrian"], RANK["footway"], RANK["steps"]
# How far a walkway may grow until it meets the houses on both sides.
REACH = {PEDESTRIAN: 11.0, STEPS: 4.5, FOOTWAY: 3.0}


def clip(polys: np.ndarray, x0: float, z0: float, x1: float, z1: float) -> np.ndarray:
    """Polygons cut to a rectangle, always valid."""
    try:
        out = shapely.clip_by_rect(polys, x0, z0, x1, z1)
        bad = ~shapely.is_valid(out)
    except shapely.errors.GEOSException:  # the fast way gives up on rings that only touch the edge
        out, bad = np.array(polys, dtype=object), np.ones(len(polys), bool)
    if bad.any():
        out[bad] = safe.intersection(shapely.make_valid(polys[bad]), shapely.box(x0, z0, x1, z1))
    return out[~shapely.is_empty(out)]


class Scene:
    def __init__(self, window: tuple[float, float, float, float] | None = None):
        """`window` = x0, z0, x1, z1 keeps only what touches it (for experiments)."""
        self.window = window or (X0, Z0, X1, Z1)
        m = 120
        box = (self.window[0] - m, self.window[1] - m, self.window[2] + m, self.window[3] + m)
        self.box = box

        def near(b):
            return b[2] >= box[0] and b[0] <= box[2] and b[3] >= box[1] and b[1] <= box[3]

        side = side_tags()
        self.side = side
        records = load("roads")
        self.net = Net(records, side, box)
        road_ids = {f"w{r['id']}" for r in records}
        del records
        self.houses = land.ground_houses(load("buildings"), near)
        self.house_tree = shapely.STRtree(self.houses)
        self.measured = paving()
        self.built = land.BuiltUp(shapely.get_coordinates(shapely.centroid(self.houses)))
        self.land, self.crisp, self.ponds = land.sort_areas([a for a in load("areas") if near(a["poly"].bounds)], side, road_ids)
        self._lines_as_areas(side["lines"], near)
        self.net.fit_between(self.house_tree)
        signals = load("signals")
        self.net.junctions(set(signals))
        self._walks()
        self._tracks([r for r in load("rails") if near((*r["pts"].min(0), *r["pts"].max(0)))])
        self._between()
        sea = land.sea_polygons(load("coast"))
        self._sea(sea)
        net = self.net
        self.road_tree = shapely.STRtree(net.lines.geoms)
        self.fillet_tree = shapely.STRtree(net.fillets)
        self.taper_tree = shapely.STRtree(net.taper)
        self.disc_tree = shapely.STRtree(shapely.points(net.disc_xy))
        self.turn_tree = shapely.STRtree(shapely.points(net.turn_xy))
        lots = [(p, t) for p, c, t in zip(self.crisp.poly, self.crisp.cls, self.crisp.tag) if c == land.G["parking"] and t in ("", "surface", "street_side", "lane", "parking_space")]
        rails = [(shapely.get_coordinates(line), gauge) for line, tram, gauge in zip(self.track_line, self.track_tram, self.track_gauge) if tram]
        self.paint = Paint(net, side, signals, load("crossings"), lots, rails)
        self.plants = Plants(net, self.paint, self.strip, load("trees"), load("tree_rows"), load("barriers"), land.Shore(sea, 350.0).near)

    def _lines_as_areas(self, lines: list, near) -> None:
        """Runways, taxiways and jetties that the map draws as lines."""
        for kind, width, pts in lines:
            poly = safe.buffer(shapely.linestrings(pts), width / 2, cap_style="flat", join_style="mitre")
            if near(poly.bounds):
                c = self.crisp
                self.crisp = land.Areas([*c.poly, poly], [*c.cls, land.G["pier" if kind == "pier" else "runway"]], [*c.id, kind], [*c.tag, kind])

    def _walks(self) -> None:
        """Pedestrian streets, stairs and alleys between houses reach from wall to wall."""
        net, L = self.net, self.net.lines
        reach = np.zeros(len(R.CLASSES))
        for c, v in REACH.items():
            reach[c] = v
        self.walk = np.zeros(L.n, object)
        self.walk[:] = None
        which = np.flatnonzero(net.ground & (reach[net.cls] > 0) & ~net.sidewalk)
        if not len(which) or not len(self.houses):
            return
        line, s, _ = L.samples(which, 4.0)
        ends = np.concatenate([which, which])
        line, s = np.concatenate([line, ends]), np.concatenate([s, np.zeros(len(which)), L.length[which]])
        order = np.lexsort((s, line))
        line, s = line[order], s[order]
        p, d = L.at(line, s)
        far = reach[net.cls[line]]
        hit = np.full((len(line), 2), np.inf)
        for k, sign in enumerate((-1, 1)):
            q = p + right(d) * (sign * far)[:, None]
            rays = shapely.linestrings(np.stack([p, q], 1))
            r, h = self.house_tree.query(rays, predicate="intersects")
            dist = shapely.distance(shapely.points(p[r]), safe.intersection(rays[r], self.houses[h]))
            np.minimum.at(hit[:, k], r, dist)
        first = np.searchsorted(line, which)
        last = np.searchsorted(line, which, "right")
        for w, a, b in zip(which, first, last):
            h, half, wide = hit[a:b], net.half[w], []
            seen = np.isfinite(h)
            if net.cls[w] != PEDESTRIAN and (seen.all(1).mean() < 0.6):
                continue
            for k in (0, 1):
                v = np.where(seen[:, k], h[:, k] + 0.3, half)
                if seen[:, k].mean() > 0.45:
                    v[~seen[:, k]] = np.median(h[seen[:, k], k])
                wide.append(np.maximum(v, 0.5))
            pts = p[a:b]
            left, right_ = offset(pts, -wide[0]), offset(pts, wide[1])
            quads = shapely.polygons(np.stack([left[:-1], left[1:], right_[1:], right_[:-1], left[:-1]], 1))
            self.walk[w] = safe.union_all(safe.buffer(quads, 0.01, join_style="mitre"))

    def _tracks(self, rails: list[dict]) -> None:
        keep = [r for r in rails if not r["bridge"] and not r["tunnel"] and r["kind"] != "aerialway" and not (r["kind"] == "subway" and r["layer"] < 0)]
        self.track_line = np.array([shapely.linestrings(r["pts"]) for r in keep], dtype=object)
        self.track_tram = np.array([r["kind"] == "tram" for r in keep], bool)
        self.track_gauge = np.array([(r["gauge"] or 1435) / 1000 for r in keep])
        self.track_tree = shapely.STRtree(self.track_line)

    def _between(self) -> None:
        """The strips between carriageways that run side by side: central reservations and the like."""
        net, L = self.net, self.net.lines
        w = np.flatnonzero(net.street & net.ground & (net.way != 0) & (net.cls <= RANK["living"]) | net.street & net.ground & (net.cls == RANK["busway"]))
        ok = np.zeros(L.n, bool)
        ok[w] = True
        k = np.flatnonzero(ok[L.line] & (np.arange(len(L.xy)) < L.start[L.line + 1] - 1)) if len(w) else np.zeros(0, int)
        self.strips = np.zeros(0, object)
        none = np.zeros(0, int)
        self.strip = dict(mid0=np.zeros((0, 2)), mid1=np.zeros((0, 2)), way=none, other=none, gap=np.zeros(0), against=np.zeros(0, bool), s0=np.zeros(0))
        if len(k):
            a, b, way = L.xy[k], L.xy[k + 1], L.line[k]
            segs = shapely.linestrings(np.stack([a, b], 1))
            i, j = shapely.STRtree(segs).query(segs, predicate="dwithin", distance=24.0)
            m = way[i] != way[j]
            i, j = i[m], j[m]
            size = np.hypot(*(b - a).T)
            d = (b - a) / size[:, None]
            cos = (d[i] * d[j]).sum(1)
            m = np.abs(cos) > 0.93
            i, j, cos = i[m], j[m], cos[m]
            along = lambda p: ((p - a[i]) * d[i]).sum(1)
            t0, t1 = along(a[j]), along(b[j])
            lo, hi = np.maximum(np.minimum(t0, t1), 0), np.minimum(np.maximum(t0, t1), size[i])
            m = hi - lo > 0.3
            i, j, cos, t0, t1, lo, hi = i[m], j[m], cos[m], t0[m], t1[m], lo[m], hi[m]
            on = lambda t: a[j] + (b[j] - a[j]) * ((t - t0) / (t1 - t0))[:, None]
            p0, p1, q0, q1 = a[i] + d[i] * lo[:, None], a[i] + d[i] * hi[:, None], on(lo), on(hi)
            gap = np.hypot(*((q0 + q1 - p0 - p1) / 2).T) - net.half[way[i]] - net.half[way[j]]
            sg = np.where(net.way == 0, 1, net.way)
            against = cos * sg[way[i]] * sg[way[j]] < 0
            big = (net.cls[way[i]] <= MAJOR) | (net.cls[way[i]] == RANK["busway"])
            big &= (net.cls[way[j]] <= MAJOR) | (net.cls[way[j]] == RANK["busway"])
            widest = np.where(big, np.where(against, 14.0, 7.0), np.where(against, 5.0, 0.0))
            m = (gap > 0.2) & (gap < widest)
            self.strips = shapely.polygons(np.stack([p0, p1, q1, q0, p0], 1)[m])
            self.strip = self._middle(m & (i < j), p0, p1, q0, q1, way[i], way[j], gap, against, L.s[k[i]] + lo)
            bad = ~shapely.is_valid(self.strips)
            self.strips[bad] = shapely.convex_hull(self.strips[bad])
        self.strip_tree = shapely.STRtree(self.strips)

    def _middle(self, m, p0, p1, q0, q1, way, other, gap, against, s0) -> dict:
        """The line halfway between the kerbs, once per pair, with what lies on both sides."""
        t = (self.net.half[way] + gap / 2) / np.maximum(self.net.half[way] + self.net.half[other] + gap, 1e-6)
        return dict(mid0=(p0 + (q0 - p0) * t[:, None])[m], mid1=(p1 + (q1 - p1) * t[:, None])[m], way=way[m], other=other[m], gap=gap[m], against=against[m], s0=s0[m])

    def houses_in(self, x0: float, z0: float, x1: float, z1: float) -> np.ndarray:
        """Numbers of the houses that touch a rectangle."""
        return np.sort(self.house_tree.query(shapely.box(x0, z0, x1, z1)))

    def streets_in(self, x0: float, z0: float, x1: float, z1: float) -> np.ndarray:
        """Streets on the ground with their pavements, roughly: enough to know what they enclose."""
        net = self.net
        w = np.sort(self.road_tree.query(shapely.box(x0, z0, x1, z1), predicate="intersects"))
        w = w[net.ground[w] & net.street[w]]
        lines = shapely.clip_by_rect(net.lines.geoms[w], x0 - 20, z0 - 20, x1 + 20, z1 + 20)
        return safe.buffer(lines, net.half[w] + 2.0, quad_segs=2)

    def _sea(self, sea: np.ndarray) -> None:
        self.sea_blocks = {}
        wx0, wz0, wx1, wz1 = self.window
        for bx in range(TX0 // BLOCK, TX1 // BLOCK + 1):
            for bz in range(TZ0 // BLOCK, TZ1 // BLOCK + 1):
                x, z, size = bx * BLOCK * TILE, bz * BLOCK * TILE, BLOCK * TILE
                if x > wx1 or z > wz1 or x + size < wx0 or z + size < wz0:
                    continue
                part = clip(sea, x - 100, z - 100, x + size + 100, z + size + 100)
                self.sea_blocks[bx, bz] = shapely.get_parts(part)

    def sea(self, tx: int, tz: int, margin: float) -> np.ndarray:
        parts = self.sea_blocks.get((tx // BLOCK, tz // BLOCK), np.zeros(0, object))
        x, z = tx * TILE, tz * TILE
        return clip(parts, x - margin, z - margin, x + TILE + margin, z + TILE + margin) if len(parts) else parts
