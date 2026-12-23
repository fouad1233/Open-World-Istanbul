"""
Puts solved roads and rail beds into the height grid: level across the road, blended into the ground beside it.

Every node looks at all road segments around it. Inside a road the nearest one decides; outside, the corrections of all
roads around are averaged by closeness and fade out, so that neighbouring streets and corners cannot leave ridges.
"""
from __future__ import annotations

from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass, fields
from multiprocessing import get_context

import numpy as np

from .dem import STEP, Grid

_BLOCK = 256  # nodes


@dataclass
class Strips:
    """Straight pieces of road: ends with heights, half width, blend width, importance."""

    a: np.ndarray  # (n, 2)
    b: np.ndarray
    ya: np.ndarray
    yb: np.ndarray
    half: np.ndarray
    rank: np.ndarray
    blend: np.ndarray  # widest blend beside the road, metres
    cut: np.ndarray  # bit 1 / 2: the road leaves the ground at end a / b, so it must not raise what lies ahead

    def take(self, k) -> "Strips":
        return Strips(*(getattr(self, f.name)[k] for f in fields(self)))

    def join(self, other: "Strips") -> "Strips":
        return Strips(*(np.concatenate([getattr(self, f.name), getattr(other, f.name)]) for f in fields(self)))


_job: tuple = ()  # shared with forked workers: strips, bare, grid, lists of strips per block


def _block(cell: tuple[int, int]) -> tuple[tuple[int, int], np.ndarray] | None:
    strips, bare, grid, lists = _job
    j0, i0 = cell[0] * _BLOCK, cell[1] * _BLOCK
    ground = bare[j0:j0 + _BLOCK, i0:i0 + _BLOCK]
    h, w = ground.shape
    s = strips.take(lists[cell])
    margin = s.half + 2.9 + s.blend
    lo = np.minimum(s.a, s.b) - margin[:, None] - (grid.x0 + i0 * STEP, grid.z0 + j0 * STEP)
    hi = np.maximum(s.a, s.b) + margin[:, None] - (grid.x0 + i0 * STEP, grid.z0 + j0 * STEP)
    c0, c1 = np.clip(np.ceil(lo / STEP).astype(int), 0, (w, h)), np.clip(np.floor(hi / STEP).astype(int) + 1, 0, (w, h))
    size = np.maximum(c1 - c0, 0)
    total = size[:, 0] * size[:, 1]
    sum_w, sum_c, most = np.zeros(h * w), np.zeros(h * w), np.zeros(h * w, np.float32)
    flat = ground.ravel()
    order = np.flatnonzero(total)
    if not len(order):
        return None
    ends = np.cumsum(total[order])
    for part in np.split(order, np.searchsorted(ends, np.arange(3_000_000, ends[-1], 3_000_000))):
        if not len(part):
            continue
        n = total[part]
        who = np.repeat(part, n)
        k = np.arange(n.sum()) - np.repeat(np.cumsum(n) - n, n)
        col = c0[who, 0] + k % size[who, 0]
        row = c0[who, 1] + k // size[who, 0]
        at = row * w + col
        px = (grid.x0 + (i0 + col) * STEP - s.a[who, 0]).astype(np.float32)
        pz = (grid.z0 + (j0 + row) * STEP - s.a[who, 1]).astype(np.float32)
        d = (s.b - s.a).astype(np.float32)
        length = np.sqrt(np.maximum((d**2).sum(axis=1), 1e-6)).astype(np.float32)[who]
        t = (px * d[who, 0] + pz * d[who, 1]) / length**2
        ahead = np.maximum(np.where(s.cut[who] & 1, -t, 0), np.where(s.cut[who] & 2, t - 1, 0)) * length
        t = np.clip(t, 0, 1)
        dist = np.hypot(px - t * d[who, 0], pz - t * d[who, 1])
        fix = s.ya[who] * (1 - t) + s.yb[who] * t - flat[at]
        side = np.where(ahead > 0.5, np.maximum(dist - s.half[who], 2 * ahead - 2), dist - s.half[who])
        # Deep cuts and high banks need more room, a small correction may end sooner.
        reach = np.minimum(np.clip(2.2 * np.abs(fix), 8, 15), s.blend[who])
        u = np.clip((side - 2.9) / reach, 0, 1)
        fade = 1 - u * u * (3 - 2 * u)
        near = np.maximum(side + 1.0, 0)
        # Steep enough that a road 1-2 m beside another one keeps its own level, like on both sides of a retaining wall.
        weight = s.rank[who] * fade**2 / (0.3 + near**2 + 0.12 * dist**2 / np.maximum(s.half[who], 1)) ** 1.6
        sum_w += np.bincount(at, weight, h * w)
        sum_c += np.bincount(at, weight * fix, h * w)
        np.maximum.at(most, at, fade.astype(np.float32))
    out = flat + most * (sum_c / np.maximum(sum_w, 1e-12)) * (sum_w > 1e-9)
    return cell, out.reshape(h, w).astype(np.float32)


def carve(bare: np.ndarray, grid: Grid, strips: Strips, near: np.ndarray | None = None, workers: int = 2) -> np.ndarray:
    """A new height grid with the strips worked in. `near`: only blocks that hold one of these positions are needed."""
    global _job
    reach = (strips.half + 2.9 + strips.blend)[:, None]
    lo = (np.minimum(strips.a, strips.b) - reach - (grid.x0, grid.z0)) / STEP
    hi = (np.maximum(strips.a, strips.b) + reach - (grid.x0, grid.z0)) / STEP
    top = np.array([(grid.nx - 1) // _BLOCK, (grid.nz - 1) // _BLOCK])
    b0, b1 = np.clip(lo // _BLOCK, 0, top).astype(int), np.clip(hi // _BLOCK, 0, top).astype(int)
    keys, who = [], []
    index = np.arange(len(strips.half))
    for dx in range(int((b1 - b0)[:, 0].max(initial=0)) + 1):
        for dz in range(int((b1 - b0)[:, 1].max(initial=0)) + 1):
            ok = (b0[:, 0] + dx <= b1[:, 0]) & (b0[:, 1] + dz <= b1[:, 1])
            keys.append((b0[ok, 1] + dz) * (top[0] + 1) + b0[ok, 0] + dx), who.append(index[ok])
    key, who = np.concatenate(keys), np.concatenate(who)
    order = np.argsort(key, kind="stable")
    key, who = key[order], who[order]
    cells, first = np.unique(key, return_index=True)
    lists = {divmod(int(c), int(top[0]) + 1): part for c, part in zip(cells, np.split(who, first[1:]))}
    if near is not None:
        spots = np.clip((near - (grid.x0, grid.z0)) / STEP // _BLOCK, 0, top).astype(int)
        wanted = {(int(j), int(i)) for i, j in np.unique(spots, axis=0)}
        lists = {c: part for c, part in lists.items() if c in wanted}
    out = bare.copy()
    _job = (strips, bare, grid, lists)
    if len(lists) < 24 or workers < 2:
        results = map(_block, lists)
        for r in results:
            _put(out, r)
    else:
        with ProcessPoolExecutor(workers, mp_context=get_context("fork")) as pool:
            for r in pool.map(_block, lists, chunksize=8):
                _put(out, r)
    _job = ()
    return out


def press(h: np.ndarray, grid: Grid, s: Strips, side: float = 1.6) -> int:
    """
    Where two levels compete for the same nodes the lower road wins: the ground must never stick out of a road.
    Works in place on the strips that need it; the upper road then gets a terrace (see decks).
    """
    d = s.b - s.a
    length = np.maximum(np.hypot(*d.T), 1e-6)
    across = np.stack([-d[:, 1], d[:, 0]], 1) / length[:, None]
    middle, level = (s.a + s.b) / 2, (s.ya + s.yb) / 2
    worst = np.max([grid.sample(h, *(middle + across * o[:, None]).T) for o in (np.zeros(len(length)), s.half * 0.7, -s.half * 0.7)], axis=0) - level
    todo = np.flatnonzero(worst > 0.5)
    for k in todo:
        r = s.half[k] * 0.8 + side
        lo, hi = np.minimum(s.a[k], s.b[k]) - r, np.maximum(s.a[k], s.b[k]) + r
        i = np.arange(max(int(np.ceil((lo[0] - grid.x0) / STEP)), 0), min(int((hi[0] - grid.x0) / STEP) + 1, grid.nx))
        j = np.arange(max(int(np.ceil((lo[1] - grid.z0) / STEP)), 0), min(int((hi[1] - grid.z0) / STEP) + 1, grid.nz))
        if not len(i) or not len(j):
            continue
        x, z = np.meshgrid(grid.x0 + i * STEP - s.a[k, 0], grid.z0 + j * STEP - s.a[k, 1])
        t = np.clip((x * d[k, 0] + z * d[k, 1]) / length[k] ** 2, 0, 1)
        dist = np.hypot(x - t * d[k, 0], z - t * d[k, 1])
        top = np.where(dist < r, s.ya[k] * (1 - t) + s.yb[k] * t, np.inf)
        part = h[j[0]:j[-1] + 1, i[0]:i[-1] + 1]
        np.minimum(part, top, out=part)
    return len(todo)


def _put(out: np.ndarray, result) -> None:
    if result:
        (j, i), part = result
        out[j * _BLOCK:j * _BLOCK + part.shape[0], i * _BLOCK:i * _BLOCK + part.shape[1]] = part
