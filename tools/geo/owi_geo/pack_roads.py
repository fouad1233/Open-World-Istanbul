"""Road graph -> `roads.owc` and back."""
from __future__ import annotations

from pathlib import Path

import numpy as np

from .columns import ColumnWriter, read
from .pack_thin import thin

ROAD_TOLERANCE, WALK_TOLERANCE = 0.05, 0.12  # metres, sideways and up
CARS = 16
PLAN = 1 / 32
_COLUMNS = (("class", "cls"), ("lanesF", "lanes_f"), ("lanesB", "lanes_b"), ("speed", "speed"), ("flags", "flags"))


def thin_graph(graph: dict) -> dict:
    """Without the points that say nothing about the shape. Only for a fresh graph: what comes from a file is thin already."""
    size = np.array([len(p) for p in graph["pts"]])
    start = np.concatenate([[0], np.cumsum(size)])
    pts = np.concatenate(graph["pts"])
    tolerance = np.repeat(np.where(graph["edges"]["flags"] & CARS, ROAD_TOLERANCE, WALK_TOLERANCE), size)
    keep = thin(pts, start, tolerance, tolerance)
    size = np.add.reduceat(keep.astype(np.int64), start[:-1])
    return graph | dict(pts=np.split(pts[keep], np.cumsum(size)[:-1]))


def pack_roads(graph: dict) -> tuple[bytes, dict]:
    e = graph["edges"]
    size = np.array([len(p) for p in graph["pts"]])
    pts = np.concatenate(graph["pts"])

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
    for column, key in _COLUMNS:
        w.add(f"e.{column}", e[key], "u8")
    w.add("e.width", e["width"], "u16", scale=0.05)
    w.add("e.name", name, "u32", delta=1)
    w.add("e.osm", e["osm"], "u32", delta=1)
    w.add("e.size", size, "u16")
    w.add("pt.xz", pts[:, [0, 2]], "i32", scale=PLAN, delta=2)
    w.add("pt.y", pts[:, 1], "i16", scale=0.02, delta=1)
    return w.tobytes(), dict(nodes=len(order), edges=len(size), points=len(pts), names=len(names))


def open_roads(path: Path) -> dict:
    """The graph of a finished file, in the form of `graph.pkl`."""
    meta, c = read(path)
    names = np.array(meta["names"], dtype=object)
    xz = c["pt.xz"].reshape(-1, 2)
    pts = np.column_stack([xz[:, 0], c["pt.y"], xz[:, 1]])
    edges = {"from": c["e.from"], "to": c["e.to"], "width": c["e.width"].astype(np.float32), "name": names[c["e.name"]], "osm": c["e.osm"]}
    edges |= {key: c[f"e.{column}"] for column, key in _COLUMNS}
    return dict(nodes=c["n.xz"].reshape(-1, 2), node_flags=c["n.flags"].copy(), pts=np.split(pts, np.cumsum(c["e.size"].astype(np.int64))[:-1]), edges=edges)
