"""What a part needs so that it can be put into the world it continues: one list of names, and roads that end where its tiles end."""
from __future__ import annotations

import numpy as np
import shapely

from .config import TILE
from .profile_net import WORLD_EDGE


def extend(known: list, more: list) -> tuple[list, np.ndarray]:
    """`known` with everything new of `more` behind it, and for each entry of `more` its number in the result."""
    out, at = list(known), {repr(v): i for i, v in enumerate(known)}
    number = []
    for v in more:
        if repr(v) not in at:
            at[repr(v)] = len(out)
            out.append(v)
        number.append(at[repr(v)])
    return out, np.array(number, np.int64)


def cut_graph(graph: dict, tiles: list[tuple[int, int]]) -> dict:
    """The part of a road graph that lies on these tiles. New ends lie exactly on the border of a tile and are edges of the world."""
    own = set(tiles)
    size = np.array([len(p) for p in graph["pts"]])
    every = np.concatenate(graph["pts"])
    column, row = (np.floor(every[:, k] / TILE).astype(np.int64) for k in (0, 2))
    low = column.min(), row.min()
    known = np.zeros((column.max() - low[0] + 1, row.max() - low[1] + 1), bool)
    for tx, tz in own:
        if 0 <= tx - low[0] < known.shape[0] and 0 <= tz - low[1] < known.shape[1]:
            known[tx - low[0], tz - low[1]] = True
    inside = known[column - low[0], row - low[1]]
    first = np.cumsum(size) - size
    whole, touched = np.logical_and.reduceat(inside, first), np.logical_or.reduceat(inside, first)

    nodes, flags = [tuple(p) for p in graph["nodes"]], graph["node_flags"].tolist()
    keys = list(graph["edges"])
    rows, pts = [], []
    for e in np.flatnonzero(touched):
        p, line = graph["pts"][e], [graph["edges"][k][e] for k in keys]
        if whole[e]:
            rows.append(line)
            pts.append(p)
            continue
        for piece, at_start, at_end in _pieces(p, own):
            a, b = line[keys.index("from")], line[keys.index("to")]
            for cut, q, end in ((at_start, piece[0], 0), (at_end, piece[-1], 1)):
                if cut:
                    nodes.append((q[0], q[2]))
                    flags.append(WORLD_EDGE)
                    a, b = (len(nodes) - 1, b) if end == 0 else (a, len(nodes) - 1)
            rows.append([a if k == "from" else b if k == "to" else v for k, v in zip(keys, line)])
            pts.append(piece)
    columns = list(zip(*rows))
    return dict(nodes=np.array(nodes), node_flags=np.array(flags, np.uint8), pts=pts,
                edges={k: np.array(v, graph["edges"][k].dtype) for k, v in zip(keys, columns)})


def _pieces(p: np.ndarray, own: set[tuple[int, int]]) -> list[tuple[np.ndarray, bool, bool]]:
    """Stretches of a line x y z on the tiles, and which of their ends are new."""
    cuts = [0.0, float(len(p) - 1)]
    for k in (0, 2):
        a, b = p[:-1, k], p[1:, k]
        for i in range(len(a)):
            lo, hi = sorted((a[i], b[i]))
            for edge in np.arange(np.floor(lo / TILE) + 1, np.ceil(hi / TILE)) * TILE:
                cuts.append(i + (edge - a[i]) / (b[i] - a[i]))
        cuts += (np.flatnonzero(p[1:-1, k] % TILE == 0) + 1.0).tolist()  # points that lie on a border already
    cuts = np.unique(cuts)
    at = lambda s: np.array([np.interp(s, np.arange(len(p)), p[:, k]) for k in range(3)])
    out, run = [], []
    for s, t in zip(cuts, cuts[1:]):
        x, _, z = at((s + t) / 2)
        if (int(np.floor(x / TILE)), int(np.floor(z / TILE))) in own:
            run = [run[0] if run else s, t]
        elif run:
            out.append(run)
            run = []
    if run:
        out.append(run)
    pieces = []
    for s, t in out:
        inner = np.arange(int(np.floor(s)) + 1, int(np.ceil(t)))
        q = np.vstack([at(s), p[inner[(inner > s + 1e-9) & (inner < t - 1e-9)]], at(t)])
        for end, new in ((0, s > 0), (-1, t < len(p) - 1)):  # exactly on the border
            if new:
                for k in (0, 2):
                    edge = np.round(q[end, k] / TILE) * TILE
                    if abs(q[end, k] - edge) < 1e-6:
                        q[end, k] = edge
        if np.hypot(*np.diff(q[:, [0, 2]], axis=0).T).sum() > 0.05:
            pieces.append((q, s > 0, t < len(p) - 1))
    return pieces


def join_graphs(base: dict, part: dict, reach: float = 1.0) -> tuple[dict, dict]:
    """
    One network. An end of the part on the border meets the end of the same OSM way in the base; it takes its place and
    height exactly. Nodes and edges of the base keep their numbers. Second result: facts for the report.
    """
    ends = _border_ends(base)
    n = len(base["nodes"])
    number = np.arange(len(part["nodes"])) + n
    shift, level, used = [], [], set()
    pts = [p.copy() for p in part["pts"]]
    alone = []
    for node, osm, e, end in _border_ends(part):
        x, z = part["nodes"][node]
        best = min(((np.hypot(*(base["nodes"][b] - (x, z))), b, be, bend) for b, way, be, bend in ends if way == osm), default=(np.inf,))
        if best[0] > reach:
            alone.append((round(float(x), 1), round(float(z), 1), int(osm)))
            continue
        goal = base["pts"][best[2]][best[3]]
        shift.append(best[0])
        level.append(abs(goal[1] - pts[e][end, 1]))
        pts[e][end] = goal
        number[node] = best[1]
        used.add(best[1])
    flags = np.concatenate([base["node_flags"], part["node_flags"]])
    flags[list(used)] &= ~np.uint8(WORLD_EDGE)
    edges = {k: np.concatenate([base["edges"][k], number[part["edges"][k]].astype(np.uint32) if k in ("from", "to") else part["edges"][k]]) for k in base["edges"]}
    facts = dict(joined=len(used), shift=np.array(shift), level=np.array(level), alone=alone, open=[e[:2] for e in ends if e[0] not in used])
    return dict(nodes=np.concatenate([base["nodes"], part["nodes"]]), node_flags=flags, pts=[*base["pts"], *pts], edges=edges), facts


def _border_ends(graph: dict) -> list[tuple[int, int, int, int]]:
    """(node, OSM way, edge, 0 or -1) of every edge that ends at the edge of the world."""
    e, out = graph["edges"], []
    for key, end in (("from", 0), ("to", -1)):
        for k in np.flatnonzero(graph["node_flags"][e[key].astype(np.int64)] & WORLD_EDGE):
            out.append((int(e[key][k]), int(e["osm"][k]), int(k), end))
    return out


def without(graph: dict, tiles: list[tuple[int, int]]) -> dict:
    """The graph without the edges on these tiles, which another part brings again. Nodes left at the border are edges of the world."""
    own = set(tiles)
    middle = np.array([(p[len(p) // 2 - 1] + p[len(p) // 2]) / 2 for p in graph["pts"]])
    gone = np.array([(int(tx), int(tz)) in own for tx, tz in np.floor(middle[:, [0, 2]] / TILE)])
    e = graph["edges"]
    ends = lambda pick: np.unique(np.concatenate([e["from"][pick], e["to"][pick]])).astype(np.int64)
    flags = graph["node_flags"].copy()
    flags[np.intersect1d(ends(gone), ends(~gone))] |= WORLD_EDGE
    return dict(nodes=graph["nodes"], node_flags=flags, pts=[p for p, g in zip(graph["pts"], gone) if not g], edges={k: v[~gone] for k, v in e.items()})


def region(tiles: list[tuple[int, int]]) -> shapely.Geometry:
    t = np.array(tiles, float).reshape(-1, 2) * TILE
    return shapely.union_all(shapely.box(t[:, 0], t[:, 1], t[:, 0] + TILE, t[:, 1] + TILE))
