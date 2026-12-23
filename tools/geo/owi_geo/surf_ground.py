"""
The ground of one tile as crisp polygons that never overlap.

All shapes are laid on top of each other by rank; their outlines are cut into one common network of edges on the
1/64 m grid of the tile files, and every face of that network belongs to the highest shape above it. Neighbours
therefore share every vertex: no gaps, no overlaps, no cracks.
"""
from __future__ import annotations

import numpy as np
import shapely

from .config import TILE
from .surf_land import GREEN, HOUSE, POND, SEA, G
from .surf_net import MAJOR, RANK, RESIDENTIAL, SERVICE
from .surf_scene import MARGIN, PEDESTRIAN, STEPS, Scene, clip

GRID = 1 / 64
SIMPLIFY = 0.22  # square root of the triangle area that may vanish; keeps outlines within about 0.08 m
MIN_AREA = 0.35
MITRE = dict(join_style="mitre", mitre_limit=2.5)


def union(parts) -> shapely.Geometry:
    parts = [p for p in parts if p is not None]
    if len(parts) == 1:
        return parts[0]
    return shapely.union_all(parts) if parts else shapely.Polygon()


def without(g, *others):
    """Much cheaper than taking away the union of the others: `g` is small and they are large."""
    for other in others:
        if g.is_empty:
            break
        g = shapely.difference(g, other)
    return g


def opened(g, r: float):
    """Without the parts thinner than 2r."""
    return shapely.buffer(shapely.buffer(g, -r, **MITRE), r, **MITRE)


def closed(g, r: float):
    """With the gaps narrower than 2r filled."""
    return shapely.buffer(shapely.buffer(g, r, quad_segs=2), -r, quad_segs=2)


def without_holes(g, area: float):
    """Splinters of ground in the middle of the carriageway become carriageway."""
    small = shapely.polygons(shapely.get_rings(shapely.get_parts(g)))
    small = small[shapely.area(small) < area]
    return union([g, *small]) if len(small) else g


class Ground:
    """Shapes of one tile, computed with a margin so that neighbours agree at the border."""

    def __init__(self, scene: Scene, tx: int, tz: int):
        self.scene, self.x0, self.z0 = scene, tx * TILE, tz * TILE
        self.view = (self.x0 - MARGIN, self.z0 - MARGIN, self.x0 + TILE + MARGIN, self.z0 + TILE + MARGIN)
        self.frame = shapely.box(*self.view)
        self.tile = shapely.box(self.x0, self.z0, self.x0 + TILE, self.z0 + TILE)
        self.sea = scene.sea(tx, tz, MARGIN)
        net = scene.net
        w = np.sort(scene.road_tree.query(self.frame, predicate="intersects"))
        self.ways = w[net.ground[w]]
        self.above = w[net.bridge[w]]
        self.fast = w[net.street[w] & ~net.tunnel[w] & (net.cls[w] <= RANK["primary"]) & ((net.cls[w] <= RANK["trunk"]) | net.link[w])]
        self.houses = scene.houses[np.sort(scene.house_tree.query(self.frame))]
        self.built = union(self.houses)
        self.asphalt = self.cobble = self.streets = shapely.Polygon()
        self.shapes: list[tuple[int, shapely.Geometry]] = []
        self.mask: dict[int, np.ndarray] = {}

    # -- shapes ------------------------------------------------------------------------------------------------------

    def _line(self, w):
        return shapely.clip_by_rect(self.scene.net.lines.geoms[w], *self.view)

    def _streets(self) -> None:
        sc, net = self.scene, self.scene.net
        w = self.ways[net.street[self.ways]]
        if not len(w):
            return
        pieces, ways = [shapely.buffer(self._line(w), net.half[w], cap_style="flat", quad_segs=4)], [w]
        for tree, geoms, owner in ((sc.fillet_tree, net.fillets, net.fillet_way), (sc.taper_tree, net.taper, net.taper_way)):
            k = np.sort(tree.query(self.frame))
            pieces.append(geoms[k])
            ways.append(owner[k])
        k = np.sort(sc.disc_tree.query(self.frame))
        pieces.append(shapely.buffer(shapely.points(net.disc_xy[k]), net.disc_r[k], quad_segs=4))
        ways.append(net.disc_way[k])
        pieces, ways = np.concatenate(pieces), np.concatenate(ways)
        some = ~shapely.is_empty(pieces)
        pieces, ways = pieces[some], ways[some]
        rank, stone = net.cls[ways], net.cobble[ways]
        near_house = shapely.buffer(self.built, 0.5, quad_segs=1, **MITRE) if len(self.houses) else None
        asphalt = cobble = shapely.Polygon()
        # Large streets first: where two kinds of paving meet, the larger street goes through.
        for lo, hi in ((0, MAJOR), (RESIDENTIAL, RESIDENTIAL + 1), (SERVICE, 99)):
            m = (rank >= lo) & (rank <= hi)
            for is_stone in (False, True):
                part = pieces[m & (stone == is_stone)]
                if not len(part):
                    continue
                g = union(part)
                if near_house is not None and lo >= RESIDENTIAL:
                    own = w[(net.cls[w] >= lo) & (net.cls[w] <= hi) & (net.cobble[w] == is_stone)]
                    core = shapely.buffer(self._line(own), np.minimum(net.half[own], 1.4), cap_style="flat", quad_segs=2)
                    g = union([opened(shapely.difference(g, near_house), 0.8), *core])
                if is_stone:
                    cobble = union([cobble, shapely.difference(g, asphalt)])
                else:
                    asphalt = union([asphalt, shapely.difference(g, cobble)])
        self.asphalt = without_holes(closed(asphalt, 0.35), 10.0)
        self.cobble = shapely.difference(closed(cobble, 0.35), self.asphalt) if not cobble.is_empty else cobble
        self.streets = union([self.asphalt, self.cobble])

    def _sidewalks(self):
        net = self.scene.net
        w = self.ways[net.street[self.ways]]
        both = w[(net.walk_l[w] > 0) & (net.walk_r[w] > 0)]
        one = w[(net.walk_l[w] > 0) ^ (net.walk_r[w] > 0)]
        band = list(shapely.buffer(self._line(both), net.half[both] + net.walk_l[both], cap_style="flat", quad_segs=3))
        k = np.sort(self.scene.turn_tree.query(self.frame))
        band += list(shapely.buffer(shapely.points(net.turn_xy[k]), net.turn_r[k], quad_segs=4))
        for k in one:
            side = net.half[k] + max(net.walk_l[k], net.walk_r[k])
            # Positive = left of the points in shapely's y-up view, which is right in ours (z runs south).
            band.append(shapely.buffer(self._line(k), side if net.walk_r[k] else -side, single_sided=True, quad_segs=3))
        own = self.ways[net.sidewalk[self.ways]]
        tagged = shapely.buffer(self._line(own), np.maximum(net.half[own], 1.1), quad_segs=2) if len(own) else []
        if not band and not len(tagged):
            return None
        s = union([*band, *tagged])
        if len(self.houses):
            # Up to the walls where only a narrow strip would be left between sidewalk and house.
            s = union([s, shapely.intersection(shapely.buffer(s, 1.5, quad_segs=1), shapely.buffer(self.built, 1.6, quad_segs=1, **MITRE))])
        if len(tagged):
            # A sidewalk drawn on the map belongs to its road: no strip of earth between them.
            lines = union(tagged)
            around = shapely.buffer(lines, 12.0, quad_segs=2)
            joined = closed(union([shapely.intersection(s, around), shapely.intersection(self.streets, around)]), 3.5)
            s = union([s, shapely.intersection(joined, shapely.buffer(lines, 7.0, quad_segs=2))])
        s = shapely.difference(shapely.difference(closed(s, 0.5), self.streets), self.built)
        return opened(s, 0.3)

    def _walkways(self) -> dict[str, list]:
        """Pedestrian streets, paths and stairs."""
        sc, net = self.scene, self.scene.net
        out: dict[str, list] = {"plaza": [], "path": [], "track": [], "steps": []}
        w = self.ways[~net.street[self.ways] & ~net.sidewalk[self.ways]]
        kind = np.where(net.cls[w] == PEDESTRIAN, "plaza", np.where(net.cls[w] == STEPS, "steps", np.where((net.cls[w] == RANK["track"]) | net.dirt[w], "track", "path")))
        plain = shapely.buffer(self._line(w), net.half[w], cap_style="round", quad_segs=2)
        flat = net.cls[w] == STEPS
        plain[flat] = shapely.buffer(self._line(w[flat]), net.half[w[flat]], cap_style="flat", quad_segs=2)
        for k, way in enumerate(w):
            wide = sc.walk[way]
            out[kind[k]].append(plain[k])
            if wide is not None:
                out[kind[k]].append(wide)
        return out

    def _islands(self, taken) -> tuple[object, object]:
        """(planted middle, kerb rim) of the strips and pockets between carriageways."""
        sc = self.scene
        parts = list(sc.strips[sc.strip_tree.query(self.frame)])
        for g in shapely.get_parts(self.streets):
            for ring in shapely.get_rings(g)[1:]:
                x0, z0, x1, z1 = shapely.bounds(ring)
                hole = shapely.polygons(ring)
                if max(x1 - x0, z1 - z0) < MARGIN - 4 and shapely.area(hole) < 700:
                    parts.append(hole)
        if not parts:
            return None, None
        zone = shapely.difference(closed(union(parts), 0.4), self.streets)
        if not taken.is_empty:
            zone = shapely.difference(zone, taken)
        pockets = shapely.get_parts(opened(zone, 0.2))
        # Pockets with a house in them are yards.
        if len(self.houses) and len(pockets):
            touched = np.unique(shapely.STRtree(pockets).query(self.houses, predicate="dwithin", distance=0.3)[1])
            pockets = np.delete(pockets, touched)
        zone = union(pockets)
        green = shapely.difference(zone, shapely.buffer(self.streets, 0.45, quad_segs=2))
        return opened(green, 1.1), zone

    def build(self) -> list[tuple[int, shapely.Geometry]]:
        """Shapes by rank, highest first. Classes below zero are masks."""
        sc, net, add = self.scene, self.scene.net, self.shapes
        self._streets()
        walkways = self._walkways()
        crisp = {}
        k = np.sort(sc.crisp.tree.query(self.frame, predicate="intersects"))
        for i in k:
            name = sc.crisp.tag[i] if sc.crisp.cls[i] == G["parking"] and sc.crisp.tag[i] in ("street_side", "lane") else None
            crisp.setdefault(name or int(sc.crisp.cls[i]), []).append(sc.crisp.poly[i])
        get = lambda *names: [p for n in names for p in crisp.get(G.get(n, n), [])]

        covered = self.ways[net.passage[self.ways]]
        for c in np.unique(net.cls[covered]):
            for stone in (False, True):
                w = covered[(net.cls[covered] == c) & (net.cobble[covered] == stone)]
                ground = "plaza" if c == PEDESTRIAN else "steps" if c == STEPS else ("road-cobble" if stone else "road") if net.street[w].any() else "path"
                add.append((G[ground], union(shapely.buffer(self._line(w), net.half[w], cap_style="flat"))))
        add.append((HOUSE, self.houses))
        add.append((G["pier"], union(get("pier"))))
        add.append((SEA, self.sea))
        core = self.ways[net.street[self.ways]]
        if get("island"):
            middle = union(shapely.buffer(self._line(core), np.minimum(net.half[core] * 0.6, 1.3)))
            mapped = opened(shapely.difference(union(get("island")), middle), 0.2)
            add += [(G["grass"], opened(shapely.buffer(mapped, -0.45, **MITRE), 1.3)), (G["island"], mapped)]
        add += [(G["road-cobble"], self.cobble), (G["road"], self.asphalt)]
        beds = self._beds(walkways["plaza"])
        add += beds
        ponds = sc.ponds.poly[sc.ponds.tree.query(self.frame, predicate="intersects")]
        add.append((POND, clip(ponds, *self.view)))
        add.append((G["steps"], union([*walkways["steps"], *get("steps")])))
        for name in ("playground", "pitch-hard", "pitch-grass", "sand", "dirt"):
            add.append((G[name], self._stacked(crisp.get(G[name], [])) if name == "pitch-hard" else union(crisp.get(G[name], []))))
        add.append((G["parking"], union(get("street_side", "lane"))))
        plaza = union([*walkways["plaza"], *get("plaza")])
        if not plaza.is_empty:
            i = sc.land.tree.query(self.frame, predicate="intersects")
            i = i[np.isin(sc.land.cls[i], list(GREEN)) & (sc.land.size[i] < 6000)]
            if len(i):
                plaza = shapely.difference(plaza, union(sc.land.poly[i]))
            add.append((G["plaza"], opened(plaza, 0.2)))
        green, rim = self._islands(union([plaza, *get("parking", "runway", "apron", "pitch-grass", "pitch-hard", "playground"), *(g for _, g in beds)]))
        side = union([self._sidewalks(), *get("sidewalk")])
        if rim is not None:
            side = shapely.difference(side, rim)
        add.append((G["sidewalk"], side))
        solid = [self.streets, side, plaza, *(g for _, g in beds)]
        add.append((G["path"], opened(without(union([*walkways["path"], *get("path")]), *solid), 0.35)))
        add.append((G["track"], opened(without(union(walkways["track"]), *solid), 0.35)))
        add += [(G["parking"], union(get("parking"))), (G["road"], union(get("road"))), (G["runway"], union(get("runway"))), (G["apron"], union(get("apron")))]
        add += [(G["grass"], green), (G["island"], rim)]
        add.append((G["quay"], self._quay()))
        return add

    def _stacked(self, polys: list):
        """A running track is drawn as a closed line: the lawn inside it is not track."""
        rings = []
        for p in polys:
            inner = shapely.buffer(p, -7.5)
            rings.append(shapely.difference(p, inner) if p.area > 6000 else p)
        return union(rings)

    def _beds(self, walked: list) -> list:
        """Rail and tram beds. In a pedestrian street the rails lie in the paving and people walk over them."""
        sc = self.scene
        k = np.sort(sc.track_tree.query(self.frame, predicate="intersects"))
        out = []
        for tram in (False, True):
            t = k[sc.track_tram[k] == tram]
            if len(t):
                line = shapely.clip_by_rect(sc.track_line[t], *self.view)
                bed = closed(union(shapely.buffer(line, 1.7, cap_style="flat", quad_segs=3)), 0.7)
                if tram and walked:
                    bed = opened(shapely.difference(bed, union(walked)), 0.4)
                out.append((G["tram" if tram else "rail"], bed))
        return out

    def _quay(self):
        """The edge of the city towards the water where the map says nothing else."""
        if not len(self.sea):
            return None
        built = self.scene.built.tile(self.x0, self.z0, TILE)
        j, i = np.nonzero(built)
        if not len(j):
            return None
        cell = self.scene.built.CELL
        cells = shapely.box(self.x0 + i * cell, self.z0 + j * cell, self.x0 + (i + 1) * cell, self.z0 + (j + 1) * cell)
        band = shapely.intersection(shapely.buffer(union(self.sea), 7.0, quad_segs=3), union(cells))
        k = self.scene.land.tree.query(band, predicate="intersects")
        return shapely.difference(band, union(self.scene.land.poly[k])) if len(k) else band

    # -- overlay ----------------------------------------------------------------------------------------------------

    def surfaces(self) -> list[tuple[int, shapely.Geometry]]:
        cls, geom = [], []
        for c, g in self.build():
            if g is None:
                continue
            parts = shapely.get_parts(g)
            parts = parts[shapely.get_dimensions(parts) == 2]
            if len(parts):
                parts = shapely.get_parts(clip(parts, self.x0, self.z0, self.x0 + TILE, self.z0 + TILE))
                parts = parts[shapely.get_dimensions(parts) == 2]
            if len(parts):
                geom.append(parts)
                cls.append(np.full(len(parts), c))
        if not geom:
            return []
        sizes = [len(g) for g in geom]
        cls, geom, rank = np.concatenate(cls), np.concatenate(geom), np.repeat(np.arange(len(sizes)), sizes)
        edges = shapely.union_all(shapely.boundary(geom), grid_size=GRID)
        faces = shapely.get_parts(shapely.polygonize(shapely.get_parts(edges)))
        faces = faces[shapely.area(faces) > 1e-6]
        inside = shapely.STRtree(shapely.point_on_surface(faces))
        g, f = inside.query(geom, predicate="contains")
        best = np.full(len(faces), len(sizes))
        np.minimum.at(best, f, rank[g])
        of_rank = np.array([*(int(cls[rank == r][0]) for r in range(len(sizes))), -9])
        face_cls = of_rank[best]
        polys, kinds = [], []
        for c in np.unique(face_cls[face_cls != -9]):
            parts = shapely.get_parts(shapely.coverage_union_all(faces[face_cls == c]))
            polys.append(parts)
            kinds.append(np.full(len(parts), c))
        if not polys:
            return []
        polys, kinds = np.concatenate(polys), np.concatenate(kinds)
        polys = shapely.coverage_simplify(polys, SIMPLIFY)
        thin = shapely.area(polys) < np.maximum(MIN_AREA, 0.12 * shapely.length(polys))
        keep = ~thin & (kinds >= 0)
        self.mask = {c: polys[kinds == c] for c in (HOUSE, SEA, POND)}
        return list(zip(kinds[keep].tolist(), polys[keep]))
