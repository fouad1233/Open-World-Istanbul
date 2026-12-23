"""Many polylines in flat arrays, with distances along them. Everything here works on whole arrays at once."""
from __future__ import annotations

import numpy as np
import shapely


class Lines:
    """`xy[start[i]:start[i + 1]]` is line i; `s` is the distance from the start of its line."""

    def __init__(self, parts: list[np.ndarray]):
        self.n = len(parts)
        self.start = np.concatenate([[0], np.cumsum([len(p) for p in parts])]).astype(np.int64)
        self.xy = np.concatenate(parts) if parts else np.zeros((0, 2))
        self.line = np.repeat(np.arange(self.n), np.diff(self.start))
        step = np.zeros(len(self.xy))
        step[1:] = np.hypot(*(self.xy[1:] - self.xy[:-1]).T)
        step[self.start[:-1]] = 0
        run = np.cumsum(step)
        self.s = run - run[self.start[:-1]][self.line] if self.n else run
        self.length = self.s[self.start[1:] - 1] if self.n else run
        # One rising axis over all lines, so that one search answers questions about any of them.
        self._base = np.concatenate([[0], np.cumsum(self.length + 1.0)])[:-1]
        self._axis = self.s + self._base[self.line] if self.n else run
        self.geoms = shapely.linestrings(self.xy, indices=self.line) if self.n else np.zeros(0, object)

    def at(self, line, s):
        """Points and unit directions at distances `s` along `line`."""
        line, s = np.broadcast_arrays(np.asarray(line, np.int64), np.asarray(s, float))
        q = self._base[line] + np.clip(s, 0, self.length[line])
        k = np.clip(np.searchsorted(self._axis, q, "right") - 1, self.start[line], self.start[line + 1] - 2)
        d = self.xy[k + 1] - self.xy[k]
        size = np.maximum(np.hypot(d[..., 0], d[..., 1]), 1e-9)
        d = d / size[..., None]
        return self.xy[k] + d * (q - self._axis[k])[..., None], d

    def cut(self, line: int, s0: float, s1: float) -> np.ndarray:
        """The piece of one line between two distances."""
        a, b = self.start[line], self.start[line + 1]
        s = self.s[a:b]
        ends, _ = self.at([line, line], [s0, s1])
        inside = (s > s0 + 0.01) & (s < s1 - 0.01)
        return np.concatenate([ends[:1], self.xy[a:b][inside], ends[1:]])

    def samples(self, which: np.ndarray, step: float):
        """Points every `step` metres on the chosen lines, in the middle of equal pieces: (line, s, piece length)."""
        n = np.maximum(1, np.round(self.length[which] / step)).astype(np.int64)
        piece = self.length[which] / n
        line = np.repeat(which, n)
        first = np.repeat(np.concatenate([[0], np.cumsum(n)])[:-1], n)
        piece = np.repeat(piece, n)
        return line, (np.arange(len(line)) - first + 0.5) * piece, piece


def right(d: np.ndarray) -> np.ndarray:
    """Right-hand normal of a direction (x east, z south)."""
    return np.stack([-d[..., 1], d[..., 0]], -1)


def offset(pts: np.ndarray, u, before: np.ndarray | None = None, after: np.ndarray | None = None) -> np.ndarray:
    """
    Line moved `u` metres to the right (one number or one per point), corners mitred. `before` and `after` are the
    directions of the neighbours, so that two pieces of one street meet without a step.
    """
    d = np.diff(pts, axis=0)
    d /= np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-9)[:, None]
    a = np.concatenate([d[:1] if before is None else before[None], d])
    b = np.concatenate([d, d[-1:] if after is None else after[None]])
    m = a + b
    size = np.hypot(m[:, 0], m[:, 1])
    m = np.where(size[:, None] > 0.3, m / np.maximum(size, 1e-9)[:, None], b)
    stretch = 1 / np.maximum((m * b).sum(1), 0.5)
    return pts + right(m) * (stretch * u)[:, None]


def ribbon(pts: np.ndarray, left, right_) -> np.ndarray:
    """Ring around a line with its own width on both sides (numbers or one per point)."""
    return np.concatenate([offset(pts, right_ + np.zeros(len(pts))), offset(pts, -(left + np.zeros(len(pts))))[::-1]])


def noise(*keys) -> np.ndarray:
    """Repeatable 0..1 from integer keys."""
    h = np.uint64(0x9E3779B97F4A7C15)
    out = np.uint64(0)
    with np.errstate(over="ignore"):
        for k in keys:
            out = (out ^ np.asarray(k).astype(np.int64).astype(np.uint64)) * np.uint64(0xBF58476D1CE4E5B9) + h
            out = out ^ (out >> np.uint64(29))
        out = out * np.uint64(0x94D049BB133111EB)
    return (out >> np.uint64(40)).astype(float) / (1 << 24)
