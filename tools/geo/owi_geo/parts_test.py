"""Putting a part into its world, on small made-up maps.  Run: cd tools/geo && python -m unittest owi_geo.parts_test"""
from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

import numpy as np

from .pack_far import BOX, SEA, join_far, open_far, write_far
from .pack_rails import join_profiles
from .pack_roads import open_roads, pack_roads, thin_graph
from .parts import cut_graph, extend, join_graphs, without
from .profile_net import WORLD_EDGE

BASE, PART = [(0, 0)], [(1, 0)]


def graph(lines: list[tuple[int, list[tuple[float, float, float]]]]) -> dict:
    """One edge per line x y z; ends at the same place are one node."""
    nodes, number = [], {}

    def node(p) -> int:
        return number.setdefault((p[0], p[2]), len(number))

    ends = [(node(p[0]), node(p[-1])) for _, p in lines]
    nodes = list(number)
    n = len(lines)
    return dict(nodes=np.array(nodes, float), node_flags=np.zeros(len(nodes), np.uint8), pts=[np.array(p, float) for _, p in lines], edges={
        "from": np.array([a for a, _ in ends], np.uint32), "to": np.array([b for _, b in ends], np.uint32), "cls": np.zeros(n, np.uint8), "lanes_f": np.ones(n, np.uint8), "lanes_b": np.ones(n, np.uint8),
        "width": np.full(n, 7, np.float32), "speed": np.full(n, 50, np.uint8), "flags": np.full(n, 48, np.uint8), "name": np.array(["D-100"] * n, object), "osm": np.array([w for w, _ in lines], np.uint32)})


# Way 1 crosses the border x = 512, way 2 leaves it alone, way 3 lies behind it, way 4 leaves the part and comes back.
CITY = graph([(1, [(100, 5, 100), (500, 6, 100), (900, 8, 110)]), (2, [(100, 5, 100), (100, 5, 400)]), (3, [(900, 8, 110), (900, 9, 300)]), (4, [(900, 9, 300), (900, 9, 600), (1000, 9, 600), (1000, 9, 300)])])


class Parts(unittest.TestCase):
    def test_names_go_on_behind_the_old_ones(self):
        names, number = extend([{"n": "a"}, {"n": "b"}], [{"n": "c"}, {"n": "a"}, {"n": "d"}])
        self.assertEqual([v["n"] for v in names], ["a", "b", "c", "d"])
        self.assertEqual(number.tolist(), [2, 0, 3])

    def test_roads_end_exactly_at_the_border(self):
        part = cut_graph(CITY, PART)
        self.assertEqual(sorted(part["edges"]["osm"].tolist()), [1, 3, 4, 4])
        first = part["pts"][part["edges"]["osm"].tolist().index(1)]
        self.assertEqual(first[0, 0], 512)
        self.assertAlmostEqual(first[0, 1], 6 + 2 * 12 / 400)
        ends = part["nodes"][part["node_flags"] == WORLD_EDGE]
        self.assertEqual(sorted(map(tuple, ends.round(3).tolist())), [(512, 100.3), (900, 512), (1000, 512)])

    def test_a_point_on_the_border_is_an_end(self):
        part = cut_graph(graph([(1, [(100, 5, 100), (512, 6, 100), (900, 8, 100)])]), PART)
        self.assertEqual([p.tolist() for p in part["pts"]], [[[512, 6, 100], [900, 8, 100]]])
        self.assertEqual(sorted(part["node_flags"].tolist())[-1], WORLD_EDGE)

    def test_one_network_with_the_old_numbers(self):
        base = cut_graph(CITY, BASE)
        part = cut_graph(CITY, PART)
        for p in part["pts"]:
            p[:, 1] += 0.03  # compiled on its own, it lies a little higher
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "roads.owc"
            path.write_bytes(pack_roads(thin_graph(base))[0])
            base = open_roads(path)
            joined, facts = join_graphs(base, part)
            self.assertEqual((facts["joined"], facts["alone"][0][2]), (1, 4))
            self.assertAlmostEqual(facts["level"].max(), 0.03, places=2)
            path.write_bytes(pack_roads(joined)[0])
            whole = open_roads(path)
            n = len(base["edges"]["osm"])
            for key in ("from", "to", "osm"):
                self.assertEqual(whole["edges"][key][:n].tolist(), base["edges"][key].tolist())
            for a, b in zip(base["pts"], whole["pts"]):
                np.testing.assert_array_equal(a, b)
            across = [k for k in range(len(whole["pts"])) if whole["edges"]["osm"][k] == 1]
            self.assertEqual(whole["edges"]["to"][across[0]], whole["edges"]["from"][across[1]])
            np.testing.assert_array_equal(whole["pts"][across[0]][-1], whole["pts"][across[1]][0])
            self.assertEqual(whole["node_flags"][whole["edges"]["to"][across[0]]], 0)
            # Taking the part out and putting it in again changes nothing.
            again, _ = join_graphs(without(whole, PART), part)
            self.assertEqual(pack_roads(again)[0], pack_roads(joined)[0])

    def test_the_far_city_grows(self):
        def far(x: int, value: int, keys: list[str]) -> dict:
            box = {k: np.full((len(keys), 2) if k == "xz" else len(keys), value) for k in BOX}
            return dict(x=x, z=0 if value == 1 else 512, heights=np.full((17, 17), float(value)), ground=np.full((64, 64), value, np.uint8), near=np.full((8, 8), value, np.uint16), tiles=keys, count=np.ones(len(keys), int), box=box)

        out = join_far(far(0, 1, ["0_0"]), far(512, 2, ["1_1"]), {"1_1"}, (0, 0, 512, 512))
        self.assertEqual((out["ground"].shape, out["heights"].shape, out["tiles"]), ((128, 128), (33, 33), ["0_0", "1_1"]))
        self.assertEqual((out["ground"][0, 0], out["ground"][-1, -1], out["ground"][0, -1]), (1, 2, SEA))
        self.assertEqual((out["heights"][16, 16], out["heights"][17, 17], out["heights"][0, 32]), (1, 2, 1))
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "far.owc"
            path.write_bytes(write_far(*(out[k] for k in ("x", "z", "heights", "ground", "near", "tiles", "count", "box"))))
            back = open_far(path)
            np.testing.assert_array_equal(back["ground"], out["ground"])
            twice = join_far(back, far(512, 2, ["1_1"]), {"1_1"}, (0, 0, 512, 512))
            self.assertEqual((twice["tiles"], twice["count"].tolist()), (["0_0", "1_1"], [1, 1]))

    def test_a_track_over_the_border(self):
        way = {7: dict(pts=np.array([(0, 0), (1000, 0)], float))}
        old, new = {7: np.array([(0, 5, 0), (500, 6, 0), (512, 6, 0)], float)}, {7: np.array([(400, 9, 0), (512, 9, 0), (600, 7, 0), (1000, 8, 0)], float), 8: np.array([(600, 1, 5), (700, 1, 5)], float)}
        out = join_profiles(way, [(old, (0, 0, 512, 512)), (new, (512, 0, 1024, 512))])
        self.assertEqual(out[7].tolist(), [[0, 5, 0], [500, 6, 0], [512, 6, 0], [600, 7, 0], [1000, 8, 0]])
        self.assertEqual(len(out[8]), 2)


if __name__ == "__main__":
    unittest.main()
