"""Drapes a garment over the body once, offline: signed distance grid of the body + XPBD with small steps."""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from numba import njit
from scipy.spatial import cKDTree

import mesh


# The dummy stands barefoot on y = 0; its soles reach 20 mm lower.
FLOOR = -0.014


@dataclass
class Field:
    origin: np.ndarray
    cell: float
    d: np.ndarray


def signed_distance(v: np.ndarray, t: np.ndarray, cell: float = 0.01, margin: float = 0.12) -> Field:
    """Distance grid around a closed-enough surface, negative inside. Sign from the normal of the nearest sample."""
    n = mesh.normals(v, t)
    t, v, n = mesh.subdivide(t, v, n, rounded=False)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    lo, hi = v.min(0) - margin, v.max(0) + margin
    shape = np.ceil((hi - lo) / cell).astype(int) + 1
    g = np.stack(np.meshgrid(*[lo[k] + np.arange(shape[k]) * cell for k in range(3)], indexing='ij'), -1).reshape(-1, 3)
    dist, i = cKDTree(v).query(g, k=4, workers=2)
    # The mean of a few normals is stable near folds such as the armpit.
    side = np.einsum('nkc,nkc->n', g[:, None] - v[i], n[i])
    return Field(lo, cell, (np.where(side < 0, -dist[:, 0], dist[:, 0])).reshape(shape).astype(np.float64))


@njit(cache=True)
def _sample(d, ox, oy, oz, cell, x, y, z):
    fx, fy, fz = (x - ox) / cell, (y - oy) / cell, (z - oz) / cell
    i, j, k = int(np.floor(fx)), int(np.floor(fy)), int(np.floor(fz))
    if i < 0 or j < 0 or k < 0 or i >= d.shape[0] - 1 or j >= d.shape[1] - 1 or k >= d.shape[2] - 1:
        return 1.0, 0.0, 0.0, 0.0
    a, b, c = fx - i, fy - j, fz - k
    c000, c100, c010, c110 = d[i, j, k], d[i + 1, j, k], d[i, j + 1, k], d[i + 1, j + 1, k]
    c001, c101, c011, c111 = d[i, j, k + 1], d[i + 1, j, k + 1], d[i, j + 1, k + 1], d[i + 1, j + 1, k + 1]
    x00, x10, x01, x11 = c000 + a * (c100 - c000), c010 + a * (c110 - c010), c001 + a * (c101 - c001), c011 + a * (c111 - c011)
    y0, y1 = x00 + b * (x10 - x00), x01 + b * (x11 - x01)
    gx = ((c100 - c000) * (1 - b) + (c110 - c010) * b) * (1 - c) + ((c101 - c001) * (1 - b) + (c111 - c011) * b) * c
    gy = (x10 - x00) * (1 - c) + (x11 - x01) * c
    gz = y1 - y0
    m = (gx * gx + gy * gy + gz * gz) ** 0.5 + 1e-12
    return y0 + c * (y1 - y0), gx / m, gy / m, gz / m


@njit(cache=True)
def sample(d, origin, cell, p):
    out = np.zeros((p.shape[0], 4))
    for i in range(p.shape[0]):
        out[i] = _sample(d, origin[0], origin[1], origin[2], cell, p[i, 0], p[i, 1], p[i, 2])
    return out


@njit(cache=True)
def _run(x, w, e, rest, compliance, d, origin, cell, gap, gravity, steps, dt, damping, friction, goal, pull):
    n = x.shape[0]
    v = np.zeros_like(x)
    p = x.copy()
    a = compliance / (dt * dt)
    for _ in range(steps):
        for i in range(n):
            if w[i] > 0:
                v[i, 1] -= gravity * dt
                for k in range(3):
                    v[i, k] *= damping
                    p[i, k] = x[i, k] + v[i, k] * dt
                    p[i, k] += (goal[i, k] - p[i, k]) * pull[i]
        for c in range(e.shape[0]):
            i, j = e[c, 0], e[c, 1]
            s = w[i] + w[j]
            if s == 0:
                continue
            dx, dy, dz = p[i, 0] - p[j, 0], p[i, 1] - p[j, 1], p[i, 2] - p[j, 2]
            l = (dx * dx + dy * dy + dz * dz) ** 0.5 + 1e-12
            q = -(l - rest[c]) / (s + a[c]) / l
            p[i, 0] += w[i] * q * dx; p[i, 1] += w[i] * q * dy; p[i, 2] += w[i] * q * dz
            p[j, 0] -= w[j] * q * dx; p[j, 1] -= w[j] * q * dy; p[j, 2] -= w[j] * q * dz
        for i in range(n):
            if w[i] == 0:
                continue
            if p[i, 1] < FLOOR:
                p[i, 1] = FLOOR
            s, gx, gy, gz = _sample(d, origin[0], origin[1], origin[2], cell, p[i, 0], p[i, 1], p[i, 2])
            if s < gap[i]:
                push = min(gap[i] - s, 0.02)
                p[i, 0] += gx * push; p[i, 1] += gy * push; p[i, 2] += gz * push
                mx, my, mz = p[i, 0] - x[i, 0], p[i, 1] - x[i, 1], p[i, 2] - x[i, 2]
                nd = mx * gx + my * gy + mz * gz
                p[i, 0] -= (mx - nd * gx) * friction; p[i, 1] -= (my - nd * gy) * friction; p[i, 2] -= (mz - nd * gz) * friction
        for i in range(n):
            for k in range(3):
                v[i, k] = (p[i, k] - x[i, k]) / dt
                x[i, k] = p[i, k]
    return x


def drape(x: np.ndarray, t: np.ndarray, body: Field, *, gap=0.006, rest: np.ndarray | None = None, bend: float = 3e-4, stretch: float = 1e-8,
          pinned: np.ndarray | None = None, pull: np.ndarray | float = 0.0, seconds: float = 1.2, gravity: float = 9.81, friction: float = 0.35,
          bend_rest: float = 1.0, seed: int = 1) -> np.ndarray:
    """x: start positions; `rest`: positions that define the sewing pattern (default x). `bend`: compliance, larger = softer.
    `pull`: 0..1 per step towards the start position (stiff parts such as a waistband). `bend_rest` > 1 opens folds, < 1 closes them."""
    rest = x if rest is None else rest
    e = mesh.edges(t)
    wing = {}
    for tri in t.tolist():
        for k in range(3):
            a, b, c = tri[k], tri[(k + 1) % 3], tri[(k + 2) % 3]
            wing.setdefault((min(a, b), max(a, b)), []).append(c)
    b = np.array([w for w in wing.values() if len(w) == 2 and w[0] != w[1]])
    length = lambda q: np.linalg.norm(rest[q[:, 0]] - rest[q[:, 1]], axis=1)
    pairs = np.concatenate([e, b]).astype(np.int64)
    l = np.concatenate([length(e), length(b) * bend_rest])
    c = np.concatenate([np.full(len(e), stretch), np.full(len(b), bend)])
    # A random order hides the bias of Gauss-Seidel.
    order = np.random.default_rng(seed).permutation(len(pairs))
    w = np.ones(len(x)) * 1.0
    if pinned is not None:
        w[pinned] = 0
    gap = np.broadcast_to(np.asarray(gap, dtype=np.float64), len(x)).copy()
    pull = np.broadcast_to(np.asarray(pull, dtype=np.float64), len(x)).copy()
    dt = 1 / 900
    return _run(x.astype(np.float64).copy(), w, pairs[order], l[order], c[order], body.d, body.origin, body.cell, gap, gravity, int(seconds / dt), dt, 0.996, friction, x.astype(np.float64), pull)


def push_out(x: np.ndarray, body: Field, gap: np.ndarray | float, t: np.ndarray | None = None, rounds: int = 3) -> np.ndarray:
    """Moves points that are closer than `gap` to the body outwards; smooths the correction when triangles are given."""
    out = x.copy()
    for _ in range(rounds):
        s = sample(body.d, body.origin, body.cell, out)
        move = np.clip(np.asarray(gap) - s[:, 0], 0, 0.05)[:, None] * s[:, 1:]
        if t is not None:
            soft = mesh.smooth(move, t, 2)
            move = np.where(np.linalg.norm(soft, axis=1, keepdims=True) > np.linalg.norm(move, axis=1, keepdims=True), soft, move)
        out += move
    return out
