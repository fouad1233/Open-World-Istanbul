"""Pure logic of the film tools, with invented cameras.  Run: python3 -m unittest discover -s tools/film -p "*_test.py" """
from __future__ import annotations

import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))

from camera import EYE, distort, on_ground, project, ray, similarity, triangulate, undistort  # noqa: E402
from colour import to_srgb  # noqa: E402
from fit import Corner, fit, turn_about, upright  # noqa: E402
from geo import degrees, metres  # noqa: E402
from video import display_size  # noqa: E402

LENS = np.array([1400.0, 540.0, 960.0, 0.05, -0.02])


def look(heading: float, pitch: float = 0.0) -> np.ndarray:
    """Rotation camera<-world of a level camera; heading clockwise from north, radians."""
    forward = np.array([np.sin(heading) * np.cos(pitch), np.cos(heading) * np.cos(pitch), np.sin(pitch)])
    right = np.array([np.cos(heading), -np.sin(heading), 0.0])
    return np.array([right, np.cross(forward, right), forward])


def grey(signal: float, transfer: str) -> int:
    return int(to_srgb(np.full((1, 1, 3), round(signal * 65535), np.uint16), transfer)[0, 0, 0])


class Colour(unittest.TestCase):
    def test_reference_white_of_hlg_and_pq_is_nearly_white(self):
        # 75 % HLG and 58 % PQ are both 203 nits; the soft shoulder bends them to 0.93 of linear white.
        self.assertAlmostEqual(grey(0.75, "arib-std-b67"), 246, delta=1)
        self.assertAlmostEqual(grey(0.5807, "smpte2084"), 246, delta=1)

    def test_black_and_peak(self):
        self.assertEqual(grey(0, "arib-std-b67"), 0)
        self.assertEqual(grey(0, "smpte2084"), 0)
        self.assertEqual(grey(1, "arib-std-b67"), 255)

    def test_rotation_flag_swaps_the_sides(self):
        self.assertEqual(display_size({"width": 1920, "height": 1080, "side_data_list": [{"rotation": -90}]}), (1080, 1920))
        self.assertEqual(display_size({"width": 1920, "height": 1080, "tags": {"rotate": "180"}}), (1920, 1080))


class Geometry(unittest.TestCase):
    def test_distortion_there_and_back(self):
        xy = np.array([[0.0, 0.0], [0.3, -0.6], [-0.38, 0.65]])
        np.testing.assert_allclose(undistort(LENS, distort(LENS, xy)), xy, atol=1e-7)

    def test_triangulation_finds_the_point(self):
        point, centres = np.array([3.0, 12.0, 4.0]), [np.array([0.0, 0.0, 1.5]), np.array([5.0, 2.0, 1.5])]
        turns = [look(0.2, 0.1), look(-0.2, 0.1)]
        rays = [ray(LENS, t, project(LENS, t, c, point)) for c, t in zip(centres, turns)]
        np.testing.assert_allclose(triangulate(centres, rays), point, atol=1e-6)

    def test_parallel_rays_are_refused(self):
        with self.assertRaises(ValueError):
            triangulate([np.zeros(3), np.ones(3)], [np.array([0, 1.0, 0])] * 2)

    def test_ground_point(self):
        centre, turn = np.array([10.0, 20.0, 7.0]), look(np.pi / 2)
        point = np.array([16.0, 21.0, 7.0 - EYE])
        np.testing.assert_allclose(on_ground(centre, ray(LENS, turn, project(LENS, turn, centre, point))), point, atol=1e-6)
        with self.assertRaises(ValueError):
            on_ground(centre, ray(LENS, turn, (540, 100)))

    def test_similarity(self):
        a = np.array([[0.0, 0, 0], [4, 0, 0], [0, 3, 0], [1, 1, 2]])
        r, t = turn_about(np.array([0.1, -0.2, 2.5])), np.array([5.0, -7, 2])
        s, found, shift = similarity(a, 3 * a @ r.T + t)
        self.assertAlmostEqual(s, 3)
        np.testing.assert_allclose(found, r, atol=1e-9)
        np.testing.assert_allclose(shift, t, atol=1e-9)

    def test_up_is_found_in_a_tilted_model(self):
        tilt = turn_about(np.array([0.7, 0.3, -1.0]))
        turns = np.array([look(h, -0.1) @ tilt.T for h in (0.0, 0.8, 1.9)])
        np.testing.assert_allclose(upright(turns)[2], tilt @ [0, 0, 1], atol=0.01)

    def test_degrees_and_back(self):
        np.testing.assert_allclose(degrees(*metres(40.81, 29.36)), (40.81, 29.36))


class Walk:
    """An invented path in its own frame: the real one turned, shrunk and moved."""

    def __init__(self) -> None:
        self.lens = LENS
        self.real = {s: (np.array([2.0 * s, 0.5 * s * s, EYE]), look(0.3 + 0.1 * s)) for s in range(6)}
        self.turn, self.scale, self.shift = turn_about(np.array([0, 0, -1.2])), 0.4, np.array([3.0, -2.0, 5.0])
        self.centres = np.array([self.camera(s)[0] for s in self.real])

    def camera(self, second: float) -> tuple[np.ndarray, np.ndarray]:
        c, r = self.real[int(second)]
        return self.scale * self.turn @ c + self.shift, r @ self.turn.T


class Fit(unittest.TestCase):
    def test_corners_set_the_path_on_the_map(self):
        walk = Walk()
        corners = []
        for number, p in enumerate([(8, 30, 6.0), (-2, 25, 3.0), (20, 35, 9.0), (15, 24, 0.0)]):
            point = np.array([p[0], p[1], p[2]], float)
            seen = [(s, *project(LENS, walk.real[s][1], walk.real[s][0], point)) for s in (0, 2, 4)]
            corners.append(Corner(p[0], p[1], None if number == 1 else p[2], seen))
        scale, rotation, shift = fit(walk, corners)
        np.testing.assert_allclose(scale * walk.centres @ rotation.T + shift, [c for c, _ in walk.real.values()], atol=0.01)


if __name__ == "__main__":
    unittest.main()
