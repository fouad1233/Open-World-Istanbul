"""Smallest rectangle around every footprint, for the far city."""
from __future__ import annotations

import numpy as np
import shapely

YAW_STEP = np.pi / 256


def boxes(outlines: list[np.ndarray]) -> np.ndarray:
    """(n, 5): centre x, centre z, yaw, width, depth. Width runs along the local x axis of `rotation.y = yaw`."""
    out = np.zeros((len(outlines), 5))
    groups: dict[int, list[int]] = {}
    hulls = []
    for i, p in enumerate(outlines):
        if len(p) > 8:
            hull = shapely.convex_hull(shapely.multipoints(p))
            p = shapely.get_coordinates(hull)[:-1] if hull.geom_type == "Polygon" else p
        hulls.append(p)
        groups.setdefault(len(p), []).append(i)
    for n, members in groups.items():
        p = np.stack([hulls[i] for i in members])  # (m, n, 2)
        edge = np.roll(p, -1, axis=1) - p
        # The side of the rectangle is always parallel to an edge of the outline.
        yaw = np.rint((np.arctan2(-edge[..., 1], edge[..., 0]) % np.pi) / YAW_STEP) % 256 * YAW_STEP
        c, s = np.cos(yaw), np.sin(yaw)
        along = p[:, None, :, 0] * c[..., None] - p[:, None, :, 1] * s[..., None]
        across = p[:, None, :, 0] * s[..., None] + p[:, None, :, 1] * c[..., None]
        a0, a1, b0, b1 = along.min(2), along.max(2), across.min(2), across.max(2)
        best = np.argmin((a1 - a0) * (b1 - b0), axis=1)
        k = np.arange(len(p))
        a0, a1, b0, b1, c, s = (q[k, best] for q in (a0, a1, b0, b1, c, s))
        u, v = (a0 + a1) / 2, (b0 + b1) / 2
        out[members] = np.stack([u * c + v * s, -u * s + v * c, yaw[k, best], a1 - a0, b1 - b0], 1)
    return out
