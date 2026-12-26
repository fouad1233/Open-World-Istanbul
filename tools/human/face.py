"""The painted face: eyebrows, lips, beard shadow, redness, and the fine relief of young and old skin."""
from __future__ import annotations

import numpy as np

from scipy.spatial import cKDTree

import mesh
from bake import Texels, encode, grow
from garments.head import head as skull
from garments.head import noise
from levels import Part, weld
from piece import Piece, smoothstep

SIZE = 1024


def _bump(d: np.ndarray, wide: float) -> np.ndarray:
    return np.exp(-(d / wide) ** 2)


def _polyline(q: np.ndarray, points: list[tuple[float, float]]) -> np.ndarray:
    """Distance of (n, 2) points from a line through `points`, and nothing else."""
    p = np.array(points)
    a, b = p[:-1], p[1:]
    ab = b - a
    k = np.clip(np.einsum('nkc,kc->nk', q[:, None] - a, ab) / (ab ** 2).sum(1), 0, 1)
    return np.linalg.norm(q[:, None] - (a + k[..., None] * ab), axis=2).min(1)


def _strands(q: np.ndarray, angle: np.ndarray, pitch: float, seed: int) -> np.ndarray:
    """Hair strokes that run along `angle` in the xy plane, 0..1."""
    across = -np.sin(angle) * q[:, 0] + np.cos(angle) * q[:, 1]
    along = np.cos(angle) * q[:, 0] + np.sin(angle) * q[:, 1]
    p = np.stack([across, along * 0.12, q[:, 2] * 0.3], 1)
    return 0.5 + 0.5 * np.clip(noise(p, pitch, seed) * 1.6, -1, 1)


def beard_zone(side: np.ndarray, y: np.ndarray, z: np.ndarray) -> np.ndarray:
    """Where a beard grows, 0..1: cheeks, chin, jaw, upper lip, throat. Metres from the middle of the eyes."""
    cheek = np.interp(side, [0, 0.012, 0.03, 0.046, 0.058, 0.07], [-0.044, -0.044, -0.05, -0.043, -0.02, 0.005]) - y
    back = np.interp(y, [-0.16, -0.09, -0.05, 0], [0.075, 0.066, 0.074, 0.08]) - z
    return smoothstep(-0.002, 0.012, cheek) * smoothstep(-0.002, 0.012, back) * smoothstep(-0.175, -0.125, y)


def layers(part: Part, s: Piece, eyes: Piece) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Three RGBA pictures: young relief + brow, old relief + brow, masks (beard shadow, lips, redness, scalp)."""
    h = skull('male')
    x = s.x[part.source]
    t = part.levels[0]
    n = mesh.normals(x, t, part.weld)
    tx = Texels(part.uv, t, x, n, SIZE)
    q = tx.x - h.eye
    side, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]
    front = smoothstep(0.075, 0.045, z)
    m = np.stack([side, y, z], 1)

    # Eyebrows: a bow that thins out towards the temple.
    k = np.clip((side - 0.011) / 0.047, 0, 1)
    line = np.interp(k, [0, 0.25, 0.6, 0.85, 1], [0.0165, 0.0195, 0.0245, 0.0235, 0.0185])
    half = np.interp(k, [0, 0.12, 0.5, 0.85, 1], [0.0034, 0.0046, 0.0042, 0.0026, 0.0012])
    angle = np.interp(k, [0, 0.2, 0.6, 1], [1.2, 0.7, 0.15, -0.5])
    ends = smoothstep(-0.02, 0.1, (side - 0.011) / 0.047) * smoothstep(1.04, 0.92, (side - 0.011) / 0.047)
    brow = smoothstep(1.25, 0.45, np.abs(y - line) / half) * ends * front
    brow = np.clip(brow * (0.75 + 0.6 * _strands(m, angle, 0.0011, 3)), 0, 1)

    # Lips around the line where they meet.
    meet = -0.071 - 0.0006 * _bump(side - 0.004, 0.004) + 0.0012 * smoothstep(0.012, 0.026, side)
    edge = np.clip(1 - (side / 0.0262) ** 2.2, 0, 1)
    upper = meet + 0.0076 * edge ** 0.75 - 0.0012 * _bump(side, 0.0035)
    lower = meet - 0.0088 * edge ** 0.6
    inside = np.minimum(upper - y, y - lower)
    lips = smoothstep(-0.0008, 0.0012, inside) * front * (z < 0) * (side < 0.0262)
    lip_line = _bump(y - meet, 0.0011) * (side < 0.027) * front

    # Lash line: where skin touches the eyeball.
    near = np.full(len(y), 1.0)
    for sign in (-1, 1):
        ball = eyes.x[eyes.x[:, 0] * sign > 0]
        middle = np.linalg.lstsq(np.c_[2 * ball, np.ones(len(ball))], (ball ** 2).sum(1), rcond=None)[0]
        radius = np.sqrt(middle[3] + (middle[:3] ** 2).sum())
        near = np.minimum(near, np.abs(np.linalg.norm(tx.x - middle[:3], axis=1) - radius))
    lid = _bump(np.maximum(near - 0.0012, 0), 0.0008) * (np.abs(y) < 0.016) * front
    upper_lid = lid * smoothstep(-0.002, 0.003, y)

    # Beard shadow with soft borders, seen on cheeks, chin, jaw, upper lip and throat.
    beard = beard_zone(side, y, z) * (1 - lips)
    beard *= 0.82 + 0.18 * np.clip(noise(tx.x, 0.0016, 8) * 1.8, -1, 1)
    beard *= 1 - 0.5 * _bump(np.hypot(side - 0.012, y + 0.082), 0.007)

    # Blood near the surface: nose, cheeks, ears, chin, eyelids.
    nose = _bump(np.linalg.norm(m - [0, -0.038, -0.045], axis=1), 0.02)
    cheeks = _bump(np.hypot(side - 0.044, y + 0.034), 0.02) * front
    ears = smoothstep(0.074, 0.082, side) * smoothstep(-0.06, -0.04, y) * smoothstep(0.04, 0.02, y)
    chin = _bump(np.hypot(side, y + 0.1), 0.014) * front
    lids = _bump(np.hypot((side - 0.0325) / 1.7, y - 0.004), 0.011) * front
    neck = smoothstep(-0.13, -0.2, y) * 0.25
    red = np.clip(0.75 * nose + 0.6 * cheeks + 0.8 * ears + 0.3 * chin + 0.25 * lids + neck + 0.12 * noise(tx.x, 0.012, 5), 0, 1)

    scalp = smoothstep(-0.003, 0.012, h.scalp_field(tx.x)) * (0.86 + 0.14 * np.clip(noise(tx.x, 0.0014, 6) * 1.8, -1, 1))

    seen = np.clip((tx.pick(s.v['shade'][part.source]) - 0.25) / 0.75, 0, 1)
    shade = 0.42 + 0.58 * smoothstep(0.0, 0.8, seen)
    shade *= 1 + 0.035 * noise(tx.x, 0.02, 2) + 0.03 * noise(tx.x, 0.004, 3)
    shade *= (1 - 0.6 * lip_line) * (1 - 0.72 * upper_lid) * (1 - 0.35 * lid)
    # Nostrils
    shade *= 1 - 0.75 * _bump(np.linalg.norm((m - [0.0075, -0.0455, -0.026]) * [1, 1.3, 0.7], axis=1), 0.0042)

    fine = mesh.normals(s.x, s.t, weld(s.x, np.zeros(len(s.x))))
    d, i = cKDTree(s.x).query(tx.x, k=6, workers=2)
    w = np.exp(-(d / (0.002 + d[:, :1])) ** 2) * np.clip(np.einsum('nkc,nc->nk', fine[i], tx.n), 0, 1) + 1e-9
    base = tx.tangent(((w / w.sum(1, keepdims=True))[..., None] * fine[i]).sum(1))

    pores = 0.00007 * noise(tx.x, 0.0017, 1) * front + 0.00005 * noise(tx.x, 0.0009, 4)
    lip_folds = -0.00022 * np.clip(np.cos(q[:, 0] / 0.0021 * 2 * np.pi + 2 * noise(tx.x, 0.004, 7)), 0, 1) * lips
    crease = -0.0009 * _bump(y - 0.0105 - 0.0022 * np.cos((side - 0.033) * 70), 0.0013) * _bump(side - 0.033, 0.016) * front
    philtrum = -0.0005 * _bump(side, 0.003) * smoothstep(-0.062, -0.056, y) * smoothstep(-0.044, -0.05, y) * front
    young = pores + lip_folds + crease + philtrum - 0.0012 * lip_line + 0.0006 * brow

    wave = 0.0014 * np.sin(q[:, 0] * 70) + 0.001 * noise(tx.x, 0.02, 9)
    lines = np.zeros(len(y))
    for level, deep in ((0.043, 0.7), (0.052, 1.0), (0.0615, 0.9), (0.071, 0.55)):
        lines += deep * _bump(y - level - wave + side * side * 1.6, 0.0014) * smoothstep(0.05, 0.03, side)
    flat = np.stack([side, y], 1)
    for a, deep in ((0.5, 0.6), (0.15, 1.0), (-0.2, 1.0), (-0.55, 0.7)):
        c, r = np.array([0.047, 0.0]), np.array([np.cos(a), np.sin(a)])
        along = (flat - c) @ r
        lines += deep * 0.9 * _bump((flat - c) @ [-r[1], r[0]] - 0.0008 * np.sin(along * 500), 0.0011) * smoothstep(0.002, 0.008, along) * smoothstep(0.028, 0.016, along)
    lines += 2.0 * _bump(_polyline(flat, [(0.0165, -0.036), (0.023, -0.046), (0.03, -0.06), (0.0335, -0.073)]), 0.0024)
    lines += 1.0 * _bump(_polyline(flat, [(0.029, -0.075), (0.032, -0.086), (0.031, -0.097)]), 0.002)
    lines += 1.2 * _bump(_polyline(flat, [(0.014, -0.008), (0.022, -0.0155), (0.034, -0.018), (0.046, -0.013)]), 0.002)
    lines += 0.7 * _bump(_polyline(flat, [(0.017, -0.013), (0.026, -0.0215), (0.038, -0.024)]), 0.002)
    lines += 0.8 * _bump(_polyline(flat, [(0.0055, 0.012), (0.0062, 0.022), (0.005, 0.031)]), 0.0014)
    lines *= front
    throat = smoothstep(-0.12, -0.15, y) * (0.6 * np.cos((y + 0.02 * np.cos(q[:, 0] * 20)) / 0.017 * 2 * np.pi) + 0.6 * noise(tx.x * [1, 0.3, 1], 0.006, 11))
    old = young * 1.4 - 0.00075 * lines + 0.0003 * throat + 0.00016 * noise(tx.x, 0.0035, 12) * front

    out = []
    for relief, dark in ((young, 0.0), (old, 0.17)):
        nn = base.copy()
        nn[:, :2] += tx.slope(relief)
        spots = 1 - dark * 0.7 * smoothstep(0.55, 0.8, noise(tx.x, 0.007, 14)) if dark else 1
        out.append(encode(tx, nn, shade * (1 - dark * np.clip(lines, 0, 1.3)) * spots, brow))
    masks = np.zeros((SIZE, SIZE, 4))
    masks[tx.at] = np.clip(np.stack([beard, lips, red, scalp], 1), 0, 1)
    return out[0], out[1], np.round(grow(masks, tx.mask) * 255).astype(np.uint8)
