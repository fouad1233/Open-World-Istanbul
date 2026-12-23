"""Solved network -> `graph.pkl` (nodes, edges, points with heights) and `rail_profiles.pkl`."""
from __future__ import annotations

import numpy as np

from . import roads as R
from .profile_net import Net


def _thin(xz: np.ndarray, y: np.ndarray, start: np.ndarray, rounds: int = 2) -> tuple[np.ndarray, np.ndarray]:
    """Which points stay: the ones added for the profile go again where the road is straight and nearly flat."""
    keep = np.ones(len(xz), bool)
    ends = np.zeros(len(xz), bool)
    ends[start[:-1]] = ends[start[1:] - 1] = True
    for r in range(rounds):
        k = np.flatnonzero(keep)
        a, b, c = k[:-2], k[1:-1], k[2:]
        inner = ~ends[b]
        a, b, c = a[inner], b[inner], c[inner]
        d = xz[c] - xz[a]
        size = np.maximum((d**2).sum(axis=1), 1e-9)
        t = np.clip(((xz[b] - xz[a]) * d).sum(axis=1) / size, 0, 1)
        off = np.hypot(*(xz[b] - xz[a] - d * t[:, None]).T)
        dy = np.abs(y[b] - (y[a] * (1 - t) + y[c] * t))
        slope = np.abs(y[c] - y[a]) / np.sqrt(size)
        drop = b[(off < 0.03) & (dy < 0.03) & (slope < 0.012)]
        # Never two neighbours in one round.
        order = np.searchsorted(k, drop)
        drop = drop[(order % 2) == (r % 2)]
        keep[drop] = False
    return keep, np.concatenate([[0], np.cumsum(keep)])


def road_graph(net: Net) -> dict:
    y = net.y[net.var]
    keep, count = _thin(net.pts, y, net.start)
    number = np.full(len(net.xz), -1)
    rows: list[tuple] = []
    points: list[np.ndarray] = []
    last = None
    for i, e in enumerate(net.edges):
        if e.rail:
            last = None
            continue
        k = np.arange(net.start[i], net.start[i + 1])
        k = k[keep[k]]
        p = np.column_stack([net.pts[k, 0], y[k], net.pts[k, 1]])
        # A node that only exists because rails cross here is no junction: carry on with the same edge.
        if last is not None and last.way == e.way and last.b == e.a and not net.road_node[e.a] and not net.flags[e.a] and last.flags == e.flags:
            points[-1] = np.vstack([points[-1], p[1:]])
            rows[-1] = (rows[-1][0], e.b, *rows[-1][2:])
        else:
            way = net.ways[e.way]
            f, b = R.lanes(way)
            rows.append((e.a, e.b, e.cls, f, b, R.carriageway(way), R.speed_limit(way), e.flags, way["name"], way["id"]))
            points.append(p)
        last = e
    used = np.unique(np.array([(r[0], r[1]) for r in rows]))
    number[used] = np.arange(len(used))
    cols = list(zip(*rows))
    return dict(
        nodes=net.xz[used], node_flags=net.flags[used], pts=points,
        edges={
            "from": number[np.array(cols[0])].astype(np.uint32), "to": number[np.array(cols[1])].astype(np.uint32), "cls": np.array(cols[2], np.uint8),
            "lanes_f": np.array(cols[3], np.uint8), "lanes_b": np.array(cols[4], np.uint8), "width": np.array(cols[5], np.float32),
            "speed": np.array(cols[6], np.uint8), "flags": np.array(cols[7], np.uint8), "name": np.array(cols[8], object), "osm": np.array(cols[9], np.uint32),
        },
    )


def rail_profiles(net: Net) -> dict[int, np.ndarray]:
    """Way id -> x y z along the whole mapped track; a way that leaves the world keeps its longest part inside."""
    y = net.y[net.var]
    out: dict[int, np.ndarray] = {}
    run: list[np.ndarray] = []
    last = None

    def close() -> None:
        if last is not None:
            p, osm = np.vstack(run), net.ways[last.way]["id"]
            if osm not in out or len(out[osm]) < len(p):
                out[osm] = p

    for i, e in enumerate(net.edges):
        if not e.rail:
            continue
        k = slice(net.start[i], net.start[i + 1])
        p = np.column_stack([net.pts[k, 0], y[k], net.pts[k, 1]])
        if last is not None and last.way == e.way and last.b == e.a:
            run.append(p[1:])
        else:
            close()
            run = [p]
        last = e
    close()
    return out
