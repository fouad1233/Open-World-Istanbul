"""Geometry of a film camera: lens distortion, rays, triangulation, the ground, similarity on the map.

World here is x east, y north, z up, metres. Camera axes are x right, y down, z forward. Pixels are of the full picture.
"""
from __future__ import annotations

import numpy as np

# Metres of the phone above the ground while somebody walks and films.
EYE = 1.5


def distort(lens: np.ndarray, xy: np.ndarray) -> np.ndarray:
    """Normalised image points (n x 2) to pixels. `lens` = f, cx, cy, k1, k2."""
    f, cx, cy, k1, k2 = lens
    r = (xy * xy).sum(-1, keepdims=True)
    return xy * (1 + k1 * r + k2 * r * r) * f + [cx, cy]


def undistort(lens: np.ndarray, pixels: np.ndarray) -> np.ndarray:
    """Pixels (n x 2) to normalised image points, by fixed-point iteration."""
    f, cx, cy, k1, k2 = lens
    seen = (np.asarray(pixels, float) - [cx, cy]) / f
    xy = seen
    for _ in range(20):
        r = (xy * xy).sum(-1, keepdims=True)
        xy = seen / (1 + k1 * r + k2 * r * r)
    return xy


def ray(lens: np.ndarray, turn: np.ndarray, pixel) -> np.ndarray:
    """Unit direction in the world. `turn` is the rotation camera<-world."""
    d = turn.T @ np.append(undistort(lens, pixel), 1.0)
    return d / np.linalg.norm(d)


def project(lens: np.ndarray, turn: np.ndarray, centre: np.ndarray, point) -> np.ndarray | None:
    """Pixel of a world point, None behind the camera."""
    q = turn @ (np.asarray(point, float) - centre)
    return distort(lens, q[:2] / q[2]) if q[2] > 1e-6 else None


def triangulate(centres: list[np.ndarray], directions: list[np.ndarray]) -> np.ndarray:
    """The point with the least squared distance to all rays."""
    a, b = np.zeros((3, 3)), np.zeros(3)
    for c, d in zip(centres, directions):
        p = np.eye(3) - np.outer(d, d)
        a += p
        b += p @ c
    if np.linalg.eigvalsh(a)[0] < 1e-6:
        raise ValueError("The rays are parallel: take pictures farther apart.")
    return np.linalg.solve(a, b)


def on_ground(centre: np.ndarray, direction: np.ndarray) -> np.ndarray:
    """Where the ray meets the level EYE below the camera."""
    if direction[2] > -0.01:
        raise ValueError("This pixel is at or above the horizon: it does not meet the ground.")
    return centre + direction * (-EYE / direction[2])


def similarity(a: np.ndarray, b: np.ndarray) -> tuple[float, np.ndarray, np.ndarray]:
    """Scale, rotation, shift with the least squares of s * R @ a + t - b (Umeyama); points are rows, 2D or 3D."""
    ma, mb = a.mean(0), b.mean(0)
    u, d, vt = np.linalg.svd((b - mb).T @ (a - ma))
    sign = np.ones(len(d))
    sign[-1] = np.sign(np.linalg.det(u @ vt))
    r = u @ np.diag(sign) @ vt
    s = float((d * sign).sum() / ((a - ma) ** 2).sum())
    return s, r, mb - s * r @ ma
