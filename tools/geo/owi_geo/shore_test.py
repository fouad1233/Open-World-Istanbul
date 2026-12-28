"""python -m owi_geo.shore_test: steep paving and the inner corners of a harbour, on small made-up ground."""
from __future__ import annotations

import numpy as np
import shapely

from . import shore, steep

GROUND = ["yard", "building", "road", "road-cobble", "sidewalk", "plaza", "quay", "path", "steps", "grass", "sea"]


def test_steep() -> None:
    # Level up to x = 40, then a bank of 45 degrees, level again from x = 60.
    x = (np.arange(131) - 1) * 4.0
    h = np.tile(np.clip(x - 40, 0, 20), (131, 1))
    road, walk = shapely.box(20, 0, 30, 512), shapely.box(30, 0, 70, 512)
    out, _ = steep.soften([(2, road), (4, walk)], np.zeros((512, 512), np.uint8), h, (0, 0), GROUND)
    grass, paved = shapely.union_all([p for g, p in out if g == 9]), shapely.union_all([p for g, p in out if g == 4])
    assert grass.contains(shapely.Point(50, 200)) and paved.contains(shapely.Point(34, 200)) and paved.contains(shapely.Point(66, 200))
    assert abs(grass.area + paved.area - walk.area) < 1 and grass.intersection(paved).area < 0.01
    # Streets keep their paving on the same slope, and so does the strip beside them.
    up, _ = steep.soften([(2, shapely.box(0, 100, 200, 107)), (4, shapely.box(0, 107, 200, 109))], np.zeros((512, 512), np.uint8), h, (0, 0), GROUND)
    assert not [g for g, _ in up if g == 9]


def test_smooth() -> None:
    kind = np.array([0] * 9 + [2] + [0] * 9)
    assert not shore._smooth(kind, np.zeros(19, int)).any()


def test_over_water() -> None:
    sea = np.array([shapely.box(0, 0, 100, 100)])
    coast = shapely.STRtree([shapely.boundary(sea[0])])
    assert shore._over_water(np.array([[50, 50], [0.1, 50], [-5, 50]]), sea, coast).tolist() == [True, False, False]


if __name__ == "__main__":
    for name, test in [(k, v) for k, v in globals().items() if k.startswith("test_")]:
        test()
        print("ok", name)
