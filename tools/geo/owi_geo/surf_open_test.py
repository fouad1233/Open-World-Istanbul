"""Open land on a small made-up suburb.  Run: cd tools/geo && python -m unittest owi_geo.surf_open_test"""
from __future__ import annotations

import unittest

import numpy as np

from .surf_land import G
from .surf_open import paved, patches, rough

N = 256


def suburb(x0: int, n: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Columns x0 to x0 + n of a strip: a long wall at the top, a hut, two blocks with 9 m between them, a street below."""
    houses, streets = np.zeros((N, 512), bool), np.zeros((N, 512), bool)
    houses[0:12, :] = houses[120:128, 60:68] = houses[180:210, 300:330] = houses[180:210, 339:369] = True
    streets[214:221, :] = True
    spots = patches(np.arange(512) + 0.5, np.arange(N) + 0.5, 18, 43)
    cut = slice(x0, x0 + n)
    return houses[:, cut], ~(houses | streets)[:, cut], spots[:, cut]


class OpenLand(unittest.TestCase):
    def test_paving_stays_at_the_houses_only(self):
        houses, free, spots = suburb(0, 512)
        stay = paved(houses, free, spots, 10.0)
        depth = np.array([np.flatnonzero(~stay[12:100, i])[0] for i in range(120, 260)])  # below the long wall
        self.assertTrue(10 <= depth.min() and depth.max() <= 19, (depth.min(), depth.max()))
        self.assertGreater(depth.max() - depth.min(), 2)  # no ruler
        self.assertTrue(stay[190:200, 330:339].all())  # between the blocks
        self.assertTrue(stay[210:214, 305:365].all())  # between the blocks and the street
        self.assertFalse(stay[224:, 150:250].any())  # beyond the street nobody lives
        self.assertFalse(stay[60:100, 100:280].any())

    def test_neighbouring_tiles_agree(self):
        whole = paved(*suburb(0, 512), 10.0)
        left, right = paved(*suburb(0, 320), 10.0), paved(*suburb(192, 320), 10.0)
        np.testing.assert_array_equal(np.hstack([left[:, :256], right[:, 64:]]), whole)
        at = lambda x0, n: rough(x0 + np.arange(n) + 0.5, np.arange(N) + 0.5)
        np.testing.assert_array_equal(np.hstack([at(-512, 512), at(0, 512)]), at(-512, 1024))

    def test_rough_land_is_mostly_grass_with_some_earth(self):
        wild = rough(np.arange(2048) + 0.5, np.arange(2048) + 0.5)
        share = {name: (wild == G[name]).mean() for name in ("grass", "scrub", "dirt")}
        self.assertAlmostEqual(sum(share.values()), 1)
        self.assertTrue(0.55 < share["grass"] < 0.85 and 0.08 < share["scrub"] < 0.32 and 0.03 < share["dirt"] < 0.15, share)


if __name__ == "__main__":
    unittest.main()
