"""How much of the sky every vertex sees: depth pictures from many directions."""
from __future__ import annotations

import numpy as np

from raster import fill


def directions(count: int) -> np.ndarray:
    i = np.arange(count) + 0.5
    y = 1 - 2 * i / count
    a = np.pi * (1 + 5 ** 0.5) * i
    r = np.sqrt(1 - y * y)
    return np.stack([np.cos(a) * r, y, np.sin(a) * r], 1)


def visibility(x: np.ndarray, n: np.ndarray, blockers: list[tuple[np.ndarray, np.ndarray]], count: int = 72, size: int = 700, bias: float = 0.004) -> np.ndarray:
    """0..1 per point. blockers: (positions, triangles). Light comes from everywhere, a little more from above."""
    bx, bt, k = [], [], 0
    for v, t in blockers:
        bx.append(v)
        bt.append(t + k)
        k += len(v)
    bx, bt = np.concatenate(bx), np.concatenate(bt).astype(np.int32)
    centre = (x.min(0) + x.max(0)) / 2
    radius = np.linalg.norm(x - centre, axis=1).max() * 1.02
    keep = (np.linalg.norm(bx - centre, axis=1) < radius * 1.8)[bt].any(1)
    bt = bt[keep]
    seen, total = np.zeros(len(x)), np.zeros(len(x))
    half = directions(count // 2)
    # Both sides of a person get the same light.
    for d in np.concatenate([half, half * [-1, 1, 1]]):
        right = np.cross([0.0, 1, 0], d) if abs(d[1]) < 0.95 else np.array([1.0, 0, 0])
        right /= np.linalg.norm(right)
        up = np.cross(d, right)
        s = size / (2 * radius)
        to = lambda q: np.stack([size / 2 + (q - centre) @ right * s, size / 2 - (q - centre) @ up * s, -((q - centre) @ d)], 1)
        px = to(bx)
        ids, bary = fill(px, bt, size, size, False)
        tri = bt[np.maximum(ids, 0)]
        z = px[tri[..., 0], 2] * (1 - bary.sum(-1)) + px[tri[..., 1], 2] * bary[..., 0] + px[tri[..., 2], 2] * bary[..., 1]
        z = np.where(ids < 0, 1e9, z)
        q = to(x + n * bias)
        c = np.clip(q[:, :2], 0, size - 1.001).astype(int)
        weight = np.clip(n @ d, 0, 1) * (0.65 + 0.35 * d[1])
        seen += weight * (z[c[:, 1], c[:, 0]] > q[:, 2] - bias * 0.5)
        total += weight
    return seen / np.maximum(total, 1e-6)
