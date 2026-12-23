"""Road graph -> `roads.owc`."""
from __future__ import annotations

import numpy as np

from .columns import ColumnWriter
from .pack_thin import thin

ROAD_TOLERANCE, WALK_TOLERANCE = 0.05, 0.12  # metres, sideways and up
CARS = 16
PLAN = 1 / 32


def pack_roads(graph: dict) -> tuple[bytes, dict]:
    e = graph["edges"]
    size = np.array([len(p) for p in graph["pts"]])
    start = np.concatenate([[0], np.cumsum(size)])
    pts = np.concatenate(graph["pts"])
    tolerance = np.repeat(np.where(e["flags"] & CARS, ROAD_TOLERANCE, WALK_TOLERANCE), size)
    keep = thin(pts, start, tolerance, tolerance)
    size = np.add.reduceat(keep.astype(np.int64), start[:-1])
    pts = pts[keep]

    # Nodes in the order in which the edges meet them: neighbours in the file are neighbours in the city.
    ends = np.column_stack([e["from"], e["to"]]).ravel()
    used, first = np.unique(ends, return_index=True)
    order = used[np.argsort(first)]
    number = np.full(len(graph["nodes"]), -1)
    number[order] = np.arange(len(order))
    names, name = np.unique(np.array([n or "" for n in e["name"]], dtype=object).astype(str), return_inverse=True)
    if names[0]:
        names, name = np.concatenate([[""], names]), name + 1

    w = ColumnWriter(v=1, names=names.tolist())
    w.add("n.xz", graph["nodes"][order], "i32", scale=PLAN, delta=2)
    w.add("n.flags", graph["node_flags"][order], "u8")
    w.add("e.from", number[e["from"]], "u32", delta=1)
    w.add("e.to", number[e["to"]], "u32", delta=1)
    for column, key in (("class", "cls"), ("lanesF", "lanes_f"), ("lanesB", "lanes_b"), ("speed", "speed"), ("flags", "flags")):
        w.add(f"e.{column}", e[key], "u8")
    w.add("e.width", e["width"], "u16", scale=0.05)
    w.add("e.name", name, "u32", delta=1)
    w.add("e.osm", e["osm"], "u32", delta=1)
    w.add("e.size", size, "u16")
    w.add("pt.xz", pts[:, [0, 2]], "i32", scale=PLAN, delta=2)
    w.add("pt.y", pts[:, 1], "i16", scale=0.02, delta=1)
    return w.tobytes(), dict(nodes=len(order), edges=len(size), points=len(pts), dropped=int((~keep).sum()), names=len(names))
