"""
Gradient boosting with symmetric trees in plain numpy: every level of a tree asks one question of all rows, so a
tree is `depth` questions and 2^depth answers. Small, repeatable, and quick enough for 100,000 rows.
"""
from __future__ import annotations

import numpy as np

BINS = 48


class Boost:
    def __init__(self, rounds: int = 220, depth: int = 6, rate: float = 0.08, damping: float = 30.0, rows: float = 0.35, columns: float = 0.4):
        self.rounds, self.depth, self.rate, self.damping, self.rows, self.columns = rounds, depth, rate, damping, rows, columns
        self.cuts: list[np.ndarray] = []
        self.trees: list[tuple[np.ndarray, np.ndarray, np.ndarray]] = []
        self.base = 0.0

    def _bins(self, x: np.ndarray) -> np.ndarray:
        return np.column_stack([np.searchsorted(c, x[:, f], side="right") for f, c in enumerate(self.cuts)]).astype(np.uint8)

    def fit(self, x: np.ndarray, y: np.ndarray, w: np.ndarray) -> "Boost":
        rng = np.random.default_rng(1)
        self.cuts = [np.unique(np.quantile(x[:, f], np.linspace(0, 1, BINS + 1)[1:-1])) for f in range(x.shape[1])]
        b = self._bins(x)
        columns = np.asfortranarray(b).T.astype(np.int64)  # one feature after the other in memory
        self.base = float(np.average(y, weights=w))
        rest = y - self.base
        take_f = max(1, int(x.shape[1] * self.columns))
        for _ in range(self.rounds):
            r = np.flatnonzero(rng.random(len(y)) < self.rows)
            features = rng.permutation(x.shape[1])[:take_f]
            gw, g = w[r], w[r] * rest[r]
            leaf = np.zeros(len(r), np.int64)
            mine = {f: columns[f, r] for f in features}
            picked_f, picked_c = np.empty(self.depth, np.int64), np.empty(self.depth, np.int64)
            for level in range(self.depth):
                n = 1 << level
                best = (-1.0, 0, 0)
                for f in features:
                    at = leaf + mine[f]
                    sg = np.bincount(at, g, n * BINS).reshape(n, BINS).cumsum(1)
                    sw = np.bincount(at, gw, n * BINS).reshape(n, BINS).cumsum(1)
                    lg, lw, rg, rw = sg[:, :-1], sw[:, :-1], sg[:, -1:] - sg[:, :-1], sw[:, -1:] - sw[:, :-1]
                    gain = (lg**2 / (lw + self.damping) + rg**2 / (rw + self.damping)).sum(0)
                    c = int(gain.argmax())
                    if gain[c] > best[0]:
                        best = (float(gain[c]), int(f), c)
                picked_f[level], picked_c[level] = best[1], best[2]
                leaf += (mine[best[1]] > best[2]) * (BINS << level)
            leaf //= BINS
            size = 1 << self.depth
            value = self.rate * np.bincount(leaf, g, size) / (np.bincount(leaf, gw, size) + self.damping)
            self.trees.append((picked_f, picked_c, value))
            rest -= value[self._leaf(b, picked_f, picked_c)]
        return self

    @staticmethod
    def _leaf(b: np.ndarray, features: np.ndarray, cuts: np.ndarray) -> np.ndarray:
        leaf = np.zeros(len(b), np.int64)
        for level, (f, c) in enumerate(zip(features, cuts)):
            leaf |= (b[:, f] > c).astype(np.int64) << level
        return leaf

    def predict(self, x: np.ndarray) -> np.ndarray:
        b = self._bins(x)
        out = np.full(len(x), self.base)
        for f, c, value in self.trees:
            out += value[self._leaf(b, f, c)]
        return out

    def weight_of_features(self, count: int) -> np.ndarray:
        """How often a feature was asked, weighted by the spread of the answers."""
        out = np.zeros(count)
        for f, _, value in self.trees:
            np.add.at(out, f, value.std())
        return out / max(out.sum(), 1e-9)
