"""Overlay operations must answer whatever the shapes look like:  python -m unittest owi_geo.surf_test"""
from __future__ import annotations

import unittest
from unittest import mock

import numpy as np
import shapely
from shapely.errors import GEOSException

from . import surf_safe as safe

BOW = shapely.Polygon([(0, 0), (4, 4), (4, 0), (0, 4)])  # crosses itself
BOX = shapely.box(0, 0, 4, 2)


def fails_first(name: str, times: int):
    """The shapely function gives up `times` times, then works."""
    real, left = getattr(shapely, name), [times]

    def run(*a, **k):
        if left[0]:
            left[0] -= 1
            raise GEOSException("TopologyException: found non-noded intersection")
        return real(*a, **k)
    return mock.patch.object(shapely, name, run)


class Safe(unittest.TestCase):
    def test_self_crossing_shapes_have_an_area(self):
        self.assertAlmostEqual(safe.difference(BOX, BOW).area + safe.intersection(BOX, BOW).area, BOX.area, places=2)

    def test_second_third_and_last_try(self):
        for times in (1, 2, 3):
            with fails_first("difference", times):
                self.assertAlmostEqual(safe.difference(BOX, shapely.box(1, 0, 2, 2)).area, 6, places=2)
            with fails_first("union_all", times):
                self.assertAlmostEqual(safe.union_all([BOX, shapely.box(2, 0, 6, 2)], grid_size=1 / 64).area, 12, places=2)

    def test_arrays_keep_their_shape(self):
        with fails_first("intersection", 1):
            got = safe.intersection(np.array([BOX, BOW], dtype=object), shapely.box(0, 0, 2, 2))
        self.assertEqual(got.shape, (2,))

    def test_lines_survive(self):
        with fails_first("difference", 1):
            self.assertAlmostEqual(safe.difference(shapely.LineString([(0, 1), (9, 1)]), BOX).length, 5, places=2)


if __name__ == "__main__":
    unittest.main()
