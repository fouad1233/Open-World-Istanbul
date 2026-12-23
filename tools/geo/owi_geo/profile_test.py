"""Terrain step on small made-up maps.  Run: cd tools/geo && python -m unittest owi_geo.profile_test"""
from __future__ import annotations

import unittest

import numpy as np
import shapely

from . import decks, decks_place, decks_share, dem_carve, dem_land, dem_water, profile_cross, profile_net
from .decks_mesh import split_by_tile, triangulate
from .dem import Grid
from .profile_solve import Solver

GRID = Grid(-4.0, -4.0, 259, 259)  # two tiles in both directions


def road(osm: int, pts, nodes, cls="secondary", **more) -> dict:
    base = dict(id=osm, cls=cls, name="", ref="", pts=np.array(pts, float), nodes=nodes, lanes=2, lanes_fwd=None, lanes_back=None, oneway="", width=None, maxspeed=None,
                bridge=False, tunnel=False, covered=False, layer=0, surface="", sidewalk="", junction="", service="", access="", incline="", steps=None, indoor=False, foot="")
    return base | more


def solve(roads: list[dict], ground) -> tuple[profile_net.Net, profile_cross.Crossings]:
    net = profile_net.build(roads, [], {}, GRID)
    x = profile_cross.find(net)
    Solver(net, ground(net.pts), x, profile_cross.ties(net)).solve(net.of("drive"), np.zeros(net.count, bool), rounds=12)
    return net, x


def slope(net: profile_net.Net) -> np.ndarray:
    y = net.y[net.var]
    return np.abs(y[net.seg + 1] - y[net.seg]) / np.hypot(*(net.pts[net.seg + 1] - net.pts[net.seg]).T)


FLYOVER = [
    road(1, [(20, 500), (480, 500)], [1, 2]), road(2, [(480, 500), (520, 500)], [2, 3], bridge=True, layer=1), road(3, [(520, 500), (980, 500)], [3, 4]),
    road(4, [(500, 20), (500, 980)], [5, 6]),
]


class Profiles(unittest.TestCase):
    def test_bridge_clears_the_road_below(self):
        net, x = solve(FLYOVER, lambda p: np.full(len(p), 20.0))
        y = net.y[net.var]
        room = y[x.upper] * (1 - x.u) + y[x.upper + 1] * x.u - y[x.lower] * (1 - x.v) - y[x.lower + 1] * x.v
        self.assertTrue(len(room))
        self.assertGreater(room.min(), 5.2 + 1.2)
        self.assertLess(slope(net).max(), 0.125)

    def test_steep_street_stays_steep(self):
        net, _ = solve([road(1, [(100, 100), (100, 400)], [1, 2], cls="residential")], lambda p: 10 + 0.17 * (p[:, 1] - 100))
        self.assertAlmostEqual(float(np.median(slope(net))), 0.17, delta=0.01)

    def test_short_tunnel_is_an_underpass_and_long_one_is_not(self):
        short = [road(1, [(100, 100), (200, 100)], [1, 2]), road(2, [(200, 100), (260, 100)], [2, 3], tunnel=True, layer=-1), road(3, [(260, 100), (400, 100)], [3, 4])]
        net, _ = solve(short, lambda p: np.full(len(p), 30.0))
        self.assertEqual([e.underpass for e in net.edges], [False, True, False])
        deep = net.y[net.var][net.start[1]:net.start[2]]
        self.assertLess(deep.max(), 30 - 5.6)
        long = [road(2, [(100, 100), (700, 100)], [2, 3], tunnel=True, layer=-1)]
        self.assertFalse(solve(long, lambda p: np.full(len(p), 30.0))[0].edges[0].underpass)

    def test_border_nodes_are_marked(self):
        net, _ = solve([road(1, [(-300, 100), (300, 100)], [1, 2])], lambda p: np.full(len(p), 5.0))
        self.assertEqual(sorted(net.flags.tolist()), [0, profile_net.WORLD_EDGE])
        self.assertAlmostEqual(net.pts[:, 0].min(), 0.0)


class Ground(unittest.TestCase):
    def test_carved_road_is_level_across_and_fades_out(self):
        h = np.fromfunction(lambda j, i: 50 + 0.4 * i, GRID.shape, dtype=float).astype(np.float32)  # 10 % side slope
        one = np.ones(1)
        s = dem_carve.Strips(np.array([[500.0, 200.0]]), np.array([[500.0, 800.0]]), one * 100, one * 100, one * 5, one, one * 15, np.zeros(1, int))
        out = dem_carve.carve(h, GRID, s)
        for x in (496.0, 500.0, 504.0):
            self.assertAlmostEqual(float(GRID.sample(out, x, 500.0)), 100.0, delta=0.05)
        self.assertAlmostEqual(float(GRID.sample(out, 540.0, 500.0)), float(GRID.sample(h, 540.0, 500.0)), places=3)

    def test_sea_lies_to_the_right_of_a_coastline(self):
        coast = [np.array([(-2000.0, 512.0), (3000.0, 512.0)])]  # eastwards: land (north) on the left
        sea = shapely.union_all(dem_water.sea_polygons(coast, GRID))
        self.assertTrue(sea.contains(shapely.Point(500, 900)))
        self.assertFalse(sea.contains(shapely.Point(500, 100)))


    def test_a_stream_runs_downhill_and_a_reservoir_is_level(self):
        h = np.fromfunction(lambda j, i: 50 - 0.12 * i, GRID.shape, dtype=float).astype(np.float32)  # 3 % down to the east
        h[150:180, 20:240] = 30
        stream, lake = shapely.box(80, 200, 900, 216), shapely.box(100, 608, 900, 700)
        areas = [dict(id=f"w{k}", key="natural", value="water", tags={}, water=True, poly=p) for k, p in ((1, stream), (2, lake))]
        inland, _ = dem_land.waters(h, areas, lambda p: 30.0, [shapely.box(-90, -90, -80, -80)], GRID)
        levels = {k: [w["level"] for w in inland if w["osm"] == k] for k in (1, 2)}
        self.assertGreater(len(levels[1]), 8)
        self.assertGreater(max(levels[1]) - min(levels[1]), 15)
        self.assertEqual(levels[2], [30.0])


class Decks(unittest.TestCase):
    def test_mesh_covers_the_outline_and_splits_at_the_tile_border(self):
        poly = shapely.LineString([(480, 300), (560, 340)]).buffer(6, cap_style="flat")
        m = triangulate(poly, GRID)
        a, b, c = (m.xz[m.tri[:, k]] for k in range(3))
        area = 0.5 * np.abs((b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])).sum()
        self.assertAlmostEqual(area, poly.area, delta=0.02 * poly.area)
        rim = np.hypot(*(m.xz[m.rim[:, 1]] - m.xz[m.rim[:, 0]]).T).sum()
        self.assertAlmostEqual(rim, poly.length, delta=0.5)  # no holes and no T-junctions inside
        t = m.xz[m.rim[:, 1]] - m.xz[m.rim[:, 0]]
        out = m.xz[m.rim].mean(axis=1) + np.stack([-t[:, 1], t[:, 0]], 1) / np.hypot(*t.T)[:, None] * 0.2
        self.assertFalse(shapely.contains(poly, shapely.points(out)).any())  # outside is on the right
        parts = split_by_tile(m, np.zeros(len(m.xz)), np.ones(len(m.rim), bool))
        self.assertEqual({p[0] for p in parts}, {(0, 0), (1, 0)})
        for tile, pos, _, _ in parts:
            self.assertTrue((pos[:, 0] >= tile[0] * 512 - 1e-6).all() and (pos[:, 0] <= tile[0] * 512 + 512 + 1e-6).all())

    def test_deck_leaves_room_for_a_lower_road_beside_it(self):
        flat = lambda p: np.full(len(p), 20.0)
        net, _ = solve([road(1, [(100, 100), (300, 100)], [1, 2], bridge=True, layer=1), road(2, [(100, 104), (300, 104)], [3, 4])], flat)
        net.y[net.var[net.start[0]:net.start[1]]] = 22.0
        parts = decks.group(net, decks.ribbons(net, decks.bridge_edges(net, np.ones(len(net.edges), bool)), 0.5))
        self.assertTrue(parts[0].poly.contains(shapely.Point(200, 103)))
        left = decks_share.share(net, parts)
        self.assertFalse(left[0].poly.contains(shapely.Point(200, 103)))
        self.assertTrue(left[0].poly.contains(shapely.Point(200, 101.5)))

    def test_deck_ends_on_the_terrain(self):
        net, _ = solve(FLYOVER, lambda p: np.full(len(p), 20.0))
        h = np.full(GRID.shape, 20.0, np.float32)
        y = net.y[net.var]
        flags = net.of("flags")[net.seg_edge]
        k = net.seg[(flags & profile_net.BRIDGE) == 0]
        cut = np.where(np.abs(net.pts[k + 1, 0] - 480) < 0.1, 2, 0) + np.where(np.abs(net.pts[k, 0] - 520) < 0.1, 1, 0)
        n = len(k)
        h = dem_carve.carve(h, GRID, dem_carve.Strips(net.pts[k], net.pts[k + 1], y[k], y[k + 1], np.full(n, 6.0), np.ones(n), np.full(n, 15.0), cut))
        parts = decks.group(net, decks.ribbons(net, decks.bridge_edges(net, np.ones(len(net.edges), bool)), 0.5))
        self.assertEqual(len(parts), 1)
        decks.build_meshes(parts, GRID)
        ground = decks_place.lay(parts, h, h, GRID)
        end = parts[0].mesh.xz[:, 0] < parts[0].mesh.xz[:, 0].min() + 0.1
        self.assertLess(np.abs(parts[0].y[end] - GRID.sample(ground, *parts[0].mesh.xz[end].T)).max(), 0.05)
        middle = np.abs(parts[0].mesh.xz[:, 0] - 500) < 5
        self.assertGreater((parts[0].y[middle] - GRID.sample(ground, *parts[0].mesh.xz[middle].T)).min(), 5.2)


if __name__ == "__main__":
    unittest.main()
