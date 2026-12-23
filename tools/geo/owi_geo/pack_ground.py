"""Heights as the game sees them: whole steps of 2 cm like in the file, cells split like in `sampleHeight` (src/kit/world/heights.ts)."""
from __future__ import annotations

import numpy as np

from .config import CELLS, TILE, X0, Z0
from .pack_thin import calm

STEP = TILE / CELLS
ROW = CELLS + 3
HEIGHT_SCALE = 0.02


class Heights:
    """`steps[j, i]` is the node at x = X0 + (i - 1) * 4, z = Z0 + (j - 1) * 4, in units of HEIGHT_SCALE."""

    def __init__(self, h: np.ndarray):
        self.steps = calm(np.rint(h / HEIGHT_SCALE).astype(np.int32))

    def tile(self, tx: int, tz: int) -> np.ndarray:
        """131 x 131 nodes of a tile, apron included."""
        i, j = int((tx * TILE - X0) / STEP), int((tz * TILE - Z0) / STEP)
        return self.steps[j:j + ROW, i:i + ROW] * HEIGHT_SCALE

    def sample(self, x, z) -> np.ndarray:
        u, v = (np.asarray(x) - X0) / STEP + 1, (np.asarray(z) - Z0) / STEP + 1
        u, v = np.clip(u, 0, self.steps.shape[1] - 1.0001), np.clip(v, 0, self.steps.shape[0] - 1.0001)
        i, j = np.floor(u).astype(np.int64), np.floor(v).astype(np.int64)
        fx, fz = u - i, v - j
        at = lambda dj, di: self.steps[j + dj, i + di] * HEIGHT_SCALE
        nw, ne, sw, se = at(0, 0), at(0, 1), at(1, 0), at(1, 1)
        return np.where(fx + fz <= 1, nw + fx * (ne - nw) + fz * (sw - nw), se + (1 - fx) * (sw - se) + (1 - fz) * (ne - se))


class DeckTops:
    """Top surfaces of the decks of one tile, for the question "is there something to stand on?"."""

    def __init__(self, decks: list[dict]):
        tris = [np.asarray(d["positions"])[d["indices"]] for d in decks if len(d["indices"])]
        self.tri = np.concatenate(tris) if tris else np.empty((0, 3, 3))
        self.low, self.high = self.tri[:, :, [0, 2]].min(1), self.tri[:, :, [0, 2]].max(1)

    def over(self, x: float, z: float) -> list[float]:
        """Heights of all deck tops at one position."""
        k = np.flatnonzero((self.low[:, 0] <= x) & (self.high[:, 0] >= x) & (self.low[:, 1] <= z) & (self.high[:, 1] >= z))
        if not len(k):
            return []
        a, b, c = (self.tri[k, n] for n in range(3))
        d = (b[:, 2] - c[:, 2]) * (a[:, 0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (a[:, 2] - c[:, 2])
        d = np.where(np.abs(d) < 1e-9, 1e-9, d)
        u = ((b[:, 2] - c[:, 2]) * (x - c[:, 0]) + (c[:, 0] - b[:, 0]) * (z - c[:, 2])) / d
        v = ((c[:, 2] - a[:, 2]) * (x - c[:, 0]) + (a[:, 0] - c[:, 0]) * (z - c[:, 2])) / d
        inside = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6)
        return (u * a[:, 1] + v * b[:, 1] + (1 - u - v) * c[:, 1])[inside].tolist()
