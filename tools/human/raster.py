"""Small software rasteriser: quick previews for the author and texture baking for the pipeline."""
from __future__ import annotations

import numpy as np
from numba import njit


@njit(cache=True)
def fill(px: np.ndarray, tri: np.ndarray, w: int, h: int, cull: bool) -> tuple[np.ndarray, np.ndarray]:
    """px: (n, 3) screen x, y (down) and depth (smaller = nearer). Returns triangle id (-1 = none) and barycentrics."""
    ids = np.full((h, w), -1, dtype=np.int32)
    bary = np.zeros((h, w, 2), dtype=np.float32)
    depth = np.full((h, w), np.inf, dtype=np.float32)
    for t in range(tri.shape[0]):
        a, b, c = px[tri[t, 0]], px[tri[t, 1]], px[tri[t, 2]]
        area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if area == 0 or (cull and area > 0):
            continue
        x0, x1 = max(int(np.floor(min(a[0], b[0], c[0]))), 0), min(int(np.ceil(max(a[0], b[0], c[0]))), w - 1)
        y0, y1 = max(int(np.floor(min(a[1], b[1], c[1]))), 0), min(int(np.ceil(max(a[1], b[1], c[1]))), h - 1)
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                qx, qy = x + 0.5, y + 0.5
                u = ((qx - a[0]) * (c[1] - a[1]) - (qy - a[1]) * (c[0] - a[0])) / area
                v = ((b[0] - a[0]) * (qy - a[1]) - (b[1] - a[1]) * (qx - a[0])) / area
                if u < -1e-6 or v < -1e-6 or u + v > 1 + 1e-6:
                    continue
                z = a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2])
                if z < depth[y, x]:
                    depth[y, x], ids[y, x], bary[y, x, 0], bary[y, x, 1] = z, t, u, v
    return ids, bary


def interpolate(ids: np.ndarray, bary: np.ndarray, tri: np.ndarray, attribute: np.ndarray) -> np.ndarray:
    t = tri[np.maximum(ids, 0)]
    u, v = bary[..., :1], bary[..., 1:2]
    return attribute[t[..., 0]] * (1 - u - v) + attribute[t[..., 1]] * u + attribute[t[..., 2]] * v


def shade(parts, size=(480, 640), yaw=0.0, pitch=0.0, center=(0, 0.88, 0), height=1.9) -> np.ndarray:
    """Orthographic clay picture. parts: list of (positions, triangles, normals, colour or per-vertex colours). yaw 0 = seen from the front."""
    w, h = size
    pos, tri, nor, col, n = [], [], [], [], 0
    for p, t, nn, c in parts:
        pos.append(p); nor.append(nn); tri.append(np.asarray(t) + n)
        c = np.asarray(c, dtype=float)
        col.append(np.broadcast_to(c, (len(p), 3)) if c.ndim == 1 else c)
        n += len(p)
    pos, nor, tri, col = np.concatenate(pos), np.concatenate(nor), np.concatenate(tri).astype(np.int32), np.concatenate(col)
    a = np.radians(yaw)
    e = np.radians(pitch)
    back = np.array([np.sin(a) * np.cos(e), np.sin(e), -np.cos(a) * np.cos(e)])          # towards the camera
    right = np.cross([0, 1, 0], back); right /= np.linalg.norm(right)
    up = np.cross(back, right)
    q = pos - np.asarray(center)
    s = h / height
    px = np.stack([w / 2 + q @ right * s, h / 2 - q @ up * s, -(q @ back)], 1)
    ids, bary = fill(px.astype(np.float64), tri, w, h, False)
    nn = interpolate(ids, bary, tri, nor)
    nn /= np.linalg.norm(nn, axis=-1, keepdims=True) + 1e-9
    facing = (nn @ back)[..., None]
    nn = np.where(facing < 0, -nn, nn)
    light = back * 0.45 + up * 0.7 + right * 0.55
    light /= np.linalg.norm(light)
    k = np.clip(nn @ light, 0, 1) * 0.75 + (nn @ up * 0.5 + 0.5) * 0.3 + 0.06
    out = interpolate(ids, bary, tri, col) * k[..., None]
    # Inside faces are tinted so that flipped triangles and holes show at once.
    out = np.where(facing < -0.05, out * [0.5, 0.6, 1.3], out)
    out = np.clip(out, 0, 1) ** (1 / 2.2)
    out[ids < 0] = [0.62, 0.66, 0.7]
    return (out * 255).astype(np.uint8)


def sheet(images, path: str, columns: int = 4) -> None:
    from PIL import Image
    rows = [np.concatenate([*images[i:i + columns], *[np.full_like(images[0], 160)] * max(0, columns - len(images[i:i + columns]))], 1)
            for i in range(0, len(images), columns)]
    Image.fromarray(np.concatenate(rows, 0)).save(path)
