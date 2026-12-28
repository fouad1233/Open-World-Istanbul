"""
The edge between city and sea. A grid of 4 m cannot carry a quay, so the exact coastline works on it in two ways.

Quay (built-up coast): the ground keeps its level up to the water ("held" nodes in the sea), two nodes per crossing move
onto the coastline, one at the top and one at the bottom, and between them stands a wall. Land too narrow for any node
becomes a deck.
Natural coast: no wall; the nodes on both sides take heights that grow with the distance to the coastline, so the sloping
ground meets the water exactly there.
"""
from __future__ import annotations

import pickle
from dataclasses import dataclass, field

import numpy as np
import shapely
from rasterio.features import rasterize
from scipy.ndimage import binary_dilation

from . import surf_land
from .config import CACHE, TILE, X0, X1, Z0, Z1, load
from .decks import KIND, ground_index
from .decks_mesh import split_by_tile, triangulate
from .dem import STEP, Grid, world_grid

PIECE = 4.0  # metres per piece of coastline that gets a kind
REACH = 5.7  # a node moves at most this far: the diagonal of a cell
FAR_MOVE = 6.3  # and into a corner; the file has room for 6.35 m
FOOT = -1.5  # highest sea bed at the foot of a wall
SINK = 0.05  # the ground lies this much under the paving at the edge
NARROW = 2.9  # land thinner than twice this has no node to stand on
SOFT_REACH = 40.0  # so far a beach shapes the sea bed
_GREEN = ("grass", "park", "garden", "forest", "scrub", "cemetery", "farmland", "dirt", "path", "track", "pitch-grass")
_KINDS = {"quay": 0, "sand": 1, "rock": 2, "bank": 3}
# Rise per metre on land and fall per metre under water.
_SLOPE = np.array([[0, 0], [0.13, 0.11], [0.55, 0.6], [0.4, 0.45]])


@dataclass
class Edge:
    """What one tile knows about its shore. Node numbers count along the 131 x 131 grid."""

    node: np.ndarray  # nodes that move
    move: np.ndarray  # (n, 2) metres
    y: np.ndarray  # height of the moved node
    far_node: np.ndarray  # nodes of the 8 m grid with another height in the far picture
    far_y: np.ndarray
    walls: list[np.ndarray]  # lines with the water on the right, world metres


@dataclass
class Shore:
    heights: np.ndarray  # for the tiles
    bed: np.ndarray  # the same with the sea bed under held nodes, for the far city
    decks: list[dict]
    lines: list[np.ndarray]
    moved: dict[str, np.ndarray] = field(default_factory=dict)

    def edge(self, tx: int, tz: int) -> Edge | None:
        i0, j0, row = (tx * TILE - X0) // 4, (tz * TILE - Z0) // 4, TILE // 4 + 3

        def own(name: str) -> tuple[np.ndarray, np.ndarray]:
            j, i = self.moved[name + ".j"] - j0, self.moved[name + ".i"] - i0
            k = np.flatnonzero((i >= 0) & (j >= 0) & (i < row) & (j < row))
            n = j[k] * row + i[k]
            k = k[np.argsort(n)]
            return np.sort(n), k

        node, k = own("near")
        far, q = own("far")
        box = shapely.box(tx * TILE, tz * TILE, (tx + 1) * TILE, (tz + 1) * TILE)
        cut = shapely.intersection(self._wall_lines[self._wall_tree.query(box)], box) if len(self.lines) else []
        walls = [shapely.get_coordinates(p) for p in shapely.get_parts(shapely.line_merge(shapely.union_all(cut), directed=True))] if len(cut) else []
        walls = [w for w in walls if len(w) > 1 and np.hypot(*np.diff(w, axis=0).T).sum() > 0.1]
        if not len(node) and not len(far) and not walls:
            return None
        return Edge(node, self.moved["near.move"][k], self.moved["near.y"][k], far, self.moved["far.y"][q], walls)

    def __post_init__(self) -> None:
        self._wall_lines = np.array([shapely.LineString(p) for p in self.lines], dtype=object)
        self._wall_tree = shapely.STRtree(self._wall_lines)


class _Raster:
    """1 m classes of the surface step at any point."""

    def __init__(self):
        self._tiles: dict[tuple[int, int], np.ndarray | None] = {}

    def _tile(self, at: tuple[int, int]) -> np.ndarray | None:
        if at not in self._tiles:
            path = CACHE / "surfaces" / f"{at[0]}_{at[1]}.pkl"
            self._tiles[at] = pickle.loads(path.read_bytes())["ground"] if path.exists() else None
        return self._tiles[at]

    def at(self, p: np.ndarray, outside: int) -> np.ndarray:
        out = np.full(len(p), outside, np.uint8)
        t = np.floor(p / TILE).astype(int)
        for one in np.unique(t, axis=0):
            g = self._tile((int(one[0]), int(one[1])))
            if g is None:
                continue
            k = np.flatnonzero((t == one).all(1))
            c = np.clip(np.floor(p[k] - one * TILE).astype(int), 0, TILE - 1)
            out[k] = g[c[:, 1], c[:, 0]]
        return out


def _smooth(kind: np.ndarray, line: np.ndarray, reach: int = 4) -> np.ndarray:
    """The most common kind of the pieces around, so that a wall does not come and go."""
    votes = np.zeros((len(kind), len(_KINDS)))
    for d in range(-reach, reach + 1):
        k = np.arange(len(kind)) + d
        ok = (k >= 0) & (k < len(kind))
        ok[ok] &= line[k[ok]] == line[ok]
        np.add.at(votes, (np.flatnonzero(ok), kind[k[ok]]), 1.0 if d else 1.5)
    return votes.argmax(1)


def _coast(sea: np.ndarray, classes: list[str], high) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Pieces of the coastline (n, 2, 2) with the water on the right, their kind, their line, and which side is steep."""
    rings = shapely.get_rings(shapely.orient_polygons(sea, exterior_cw=False))
    rings = shapely.segmentize(shapely.simplify(rings, 0.06), PIECE)
    p, ring = shapely.get_coordinates(rings, return_index=True)
    k = np.flatnonzero(ring[1:] == ring[:-1])
    a, b = p[k], p[k + 1]
    mid = (a + b) / 2
    ok = (mid[:, 0] > X0 - 8) & (mid[:, 0] < X1 + 8) & (mid[:, 1] > Z0 - 8) & (mid[:, 1] < Z1 + 8)
    a, b, mid, ring = a[ok], b[ok], mid[ok], ring[k][ok]
    d = b - a
    inland = np.column_stack([d[:, 1], -d[:, 0]]) / np.maximum(np.hypot(*d.T), 1e-6)[:, None]
    raster, sea_id = _Raster(), classes.index("sea")
    seen = np.stack([raster.at(mid + inland * r, sea_id) for r in (1.0, 2.5, 5.0, 9.0, 14.0)])
    of = lambda *names: np.isin(seen, [classes.index(n) for n in names])
    soft, rock, green, wet = of("sand"), of("rock"), of(*_GREEN), of("water")
    # Parks of the city end at a wall too; only where nobody has built anything the coast is what nature made it.
    town = np.concatenate([raster.at(mid + inland * r + np.column_stack([-inland[:, 1], inland[:, 0]]) * s, sea_id)[None] for r in (4, 12, 22, 34, 50) for s in (-30, 0, 30)])
    town = np.isin(town, [classes.index(n) for n in ("yard", "building", "road", "road-cobble", "sidewalk", "plaza", "parking", "quay", "industrial", "rail", "tram", "steps", "island", "pitch-hard", "playground", "path")]).mean(0)
    kind = np.full(len(mid), _KINDS["quay"])
    kind[(green[:3].sum(0) >= 2) & (town < 0.14)] = _KINDS["bank"]
    kind[(green[:3].sum(0) >= 2) & (town < 0.3) & (high(mid + inland * 9) > 5)] = _KINDS["bank"]
    kind[wet[:2].any(0)] = _KINDS["bank"]
    kind[rock[:3].any(0)] = _KINDS["rock"]
    kind[soft[:3].any(0)] = _KINDS["sand"]
    return np.stack([a, b], 1), _smooth(kind, ring), ring, inland


def shape(h: np.ndarray, classes: list[str], ground_table: list[dict], say=lambda text: None) -> Shore:
    """`h` = heights.npy with the plain sea bed of terrain.py."""
    grid = world_grid()
    sea = surf_land.sea_polygons(load("coast"))
    wet = rasterize(((p, 1) for p in sea), out_shape=grid.shape, transform=grid.transform, fill=0, dtype="uint8").astype(bool)
    piece, kind, line, inland = _coast(sea, classes, lambda p: grid.sample(h, *p.T))
    say(f"coast {len(piece) * PIECE / 1000:.0f} km at most, " + ", ".join(f"{name} {(kind == k).mean():.0%}" for name, k in _KINDS.items()))
    tree = shapely.STRtree(shapely.linestrings(piece))

    def nearest(j: np.ndarray, i: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """Closest point of the coast, distance, piece."""
        p = np.column_stack([grid.x0 + i * STEP, grid.z0 + j * STEP]).astype(float)
        k = tree.nearest(shapely.points(p))
        a, d = piece[k, 0], piece[k, 1] - piece[k, 0]
        t = np.clip(((p - a) * d).sum(1) / np.maximum((d * d).sum(1), 1e-9), 0, 1)
        c = a + d * t[:, None]
        return c, np.hypot(*(p - c).T), k

    ring3 = np.ones((3, 3), bool)
    edge = binary_dilation(wet, ring3) & binary_dilation(~wet, ring3)
    out = h.astype(np.float32).copy()

    # Nature first: slopes that meet the water on the line.
    j, i = np.nonzero(binary_dilation(edge, ring3, iterations=int(SOFT_REACH // STEP)))
    c, dist, k = nearest(j, i)
    of = kind[k]
    keep = (of > 0) & (dist < SOFT_REACH)
    j, i, dist, k, of = j[keep], i[keep], dist[keep], k[keep], of[keep]
    under, now = wet[j, i], out[j, i]
    raster = _Raster()
    # Roads and houses keep their ground, and so do the nodes around them.
    p = np.column_stack([grid.x0 + i * STEP, grid.z0 + j * STEP]).astype(float)
    solid = [classes.index(n) for n in ("building", "road", "road-cobble", "sidewalk", "plaza", "parking", "rail", "tram", "steps", "yard", "path", "track")]
    firm = np.any([np.isin(raster.at(p + (dx, dz), classes.index("sea")), solid) for dx in (-3.5, 0, 3.5) for dz in (-3.5, 0, 3.5)], axis=0)
    wild = 1 + (of >= 2) * 0.5 * np.sin(j * 1.9 + i * 0.7) * np.sin(i * 2.3 - j * 1.1)
    rise = _SLOPE[of, 0] * np.where((of > 1) & (now > 0.8 * dist + 3), 2.2, 1.0) * wild
    land = np.minimum(now, 0.08 + rise * dist)
    t = np.clip((dist - 12) / (SOFT_REACH - 12), 0, 1)
    fall = np.maximum(-(0.08 + _SLOPE[of, 1] * wild * dist), now)
    out[j, i] = np.where(under, fall * (1 - t) + now * t, np.where(firm, now, land))

    # Quays: hold the level of the land under every cell that the land touches.
    j, i = np.nonzero(edge | binary_dilation(edge, ring3))
    c, dist, k = nearest(j, i)
    ok = (kind[k] == 0) & (dist <= REACH)
    j, i, c, dist = j[ok], i[ok], c[ok], dist[ok]
    under = wet[j, i]
    bed = np.minimum(out[j, i], FOOT)
    dry = ~wet
    weight, total = np.zeros(under.sum()), np.zeros(under.sum())
    jw, iw = j[under], i[under]
    for dj in range(-3, 4):
        for di in range(-3, 4):
            q, r = np.clip(jw + dj, 0, grid.nz - 1), np.clip(iw + di, 0, grid.nx - 1)
            w = dry[q, r] / (0.2 + np.hypot(q - jw, r - iw)) ** 4
            weight += w
            total += w * np.maximum(out[q, r], 1.1)
    held = np.where(weight > 0, total / np.maximum(weight, 1e-9), 1.3)
    low = out.copy()
    out[jw, iw] = held
    low[jw, iw] = bed[under]
    say(f"{under.sum():,} nodes held at the level of the quay")

    # The two rows of nodes at the wall move onto the coastline; other held nodes only get their bed back.
    beside = lambda mask: binary_dilation(mask, ring3)[j, i]
    top, foot = ~under & beside(wet), under & beside(dry)
    n = top | under
    c = np.where((top | foot)[:, None], c, p_all := np.column_stack([grid.x0 + i * STEP, grid.z0 + j * STEP]).astype(float))
    # Sharp corners of a quay get a node of each row, otherwise the ground would cut them off.
    a, b = piece[:-1], piece[1:]
    joint = (np.hypot(*(a[:, 1] - b[:, 0]).T) < 1e-6) & (kind[:-1] == 0)
    da, db = a[:, 1] - a[:, 0], b[:, 1] - b[:, 0]
    turn = np.abs(np.arctan2(da[:, 0] * db[:, 1] - da[:, 1] * db[:, 0], (da * db).sum(1)))
    corner = b[joint & (turn > 0.5), 0]
    p = p_all
    for row in (top, foot):
        r = np.flatnonzero(row)
        if not len(corner):
            break
        near, d = shapely.STRtree(shapely.points(p[r])).query_nearest(shapely.points(corner), max_distance=REACH, return_distance=True, all_matches=False)
        order = np.argsort(-d)
        c[r[near[1][order]]] = corner[near[0][order]]
    j, i, c, p, top, bed = j[n], i[n], c[n], p[n], top[n], bed[n]
    if len(corner):
        _into_corners(j, i, c, p, top, np.hypot(*(c - p).T) > 0, corner, b[kind[1:] == 0, 0], lambda q: _over_water(q, sea, tree), say)
    y = np.where(top, grid.sample(out, *c.T) - SINK, bed)
    moved = {"near.j": j, "near.i": i, "near.move": c - p, "near.y": y}

    # Seen from afar the squares are 8 and 16 m: their heights cross the water on the line.
    j, i = np.nonzero(binary_dilation(edge, ring3, iterations=2))
    even = ((j - 1) % 2 == 0) & ((i - 1) % 2 == 0)
    j, i = j[even], i[even]
    c, dist, k = nearest(j, i)
    ok = (kind[k] == 0) & (dist < 12)
    j, i, dist = j[ok], i[ok], dist[ok]
    moved |= {"far.j": j, "far.i": i, "far.y": np.where(wet[j, i], -np.maximum(dist / 3, 0.05), np.minimum(out[j, i], np.maximum(dist / 3, 0.05)))}

    walls = [q for q in _runs(piece, kind, line)]
    decks = _narrow(sea, piece[kind == 0], out, grid, ground_index("quay", ground_table))
    say(f"{len(moved['near.y']):,} nodes on the coastline, {sum(map(len, walls)):,} points of wall, {len(decks)} narrow moles and jetties")
    return Shore(out, low, decks, walls, moved)


def _over_water(q: np.ndarray, sea: np.ndarray, coast: shapely.STRtree, clear: float = 0.25) -> np.ndarray:
    """Which points lie in the sea, further than `clear` metres from its edge."""
    shapely.prepare(sea)
    wet = np.zeros(len(q), bool)
    for one in sea:
        wet |= shapely.contains_xy(one, *q.T)
    k = np.flatnonzero(wet)
    wet[k] = coast.query_nearest(shapely.points(q[k]), return_distance=True, all_matches=False)[1] > clear
    return wet


def _into_corners(j: np.ndarray, i: np.ndarray, c: np.ndarray, p: np.ndarray, top: np.ndarray, movable: np.ndarray, corner: np.ndarray, vertex: np.ndarray, over_water, say) -> None:
    """
    In an inner corner of a harbour the ground would span the water from wall to wall. One end of every edge that does so
    goes into the corner, where the wall stands upright again. Changes `c`.
    """
    at = {q: k for k, q in enumerate(zip(j.tolist(), i.tolist())) if movable[k] or top[k]}
    pairs = np.array([(k, at[a + dj, b + di]) for (a, b), k in at.items() for dj, di in ((0, 1), (1, 0), (1, -1)) if (a + dj, b + di) in at])
    pairs = pairs[top[pairs].any(1)]
    corners, bends = shapely.STRtree(shapely.points(corner)), shapely.STRtree(shapely.points(vertex))
    start = None
    for turn in range(10):
        off = np.flatnonzero(over_water(c[pairs].mean(1)))
        start = len(off) if start is None else start
        if not len(off):
            break
        ends = pairs[off]
        node = ends.ravel()
        # First the corner next to an end, then whatever bend of the wall is nearest to the middle of the edge.
        first = turn < 5
        goal, tree, by = (corner, corners, c[node]) if first else (vertex, bends, c[ends].mean(1).repeat(2, 0))
        near, d = tree.query_nearest(shapely.points(by), max_distance=9, return_distance=True, all_matches=False)
        far, aim = np.full(len(node), np.inf), np.zeros(len(node), int)
        far[near[0]], aim[near[0]] = d, near[1]
        if not first:
            far = np.where(np.isfinite(far), np.hypot(*(goal[aim] - c[node]).T), np.inf)
        far[(np.abs(goal[aim] - p[node]).max(1) > FAR_MOVE) | (far < 1e-3)] = np.inf
        pick = np.arange(len(ends)) * 2 + far.reshape(-1, 2).argmin(1)
        pick = pick[np.isfinite(far[pick])]
        c[node[pick]] = goal[aim[pick]]
    # What is left are triangles with a corner on each wall: two of their nodes go to one place, one above the other.
    tris = np.array([(at[q], at[r], at[o]) for (a, b) in at for q, r, o in (((a, b), (a + 1, b), (a, b + 1)), ((a, b + 1), (a + 1, b), (a + 1, b + 1))) if q in at and r in at and o in at])
    tris = tris[top[tris].any(1)]
    span = lambda t: np.hypot(*(c[t] - c[np.roll(t, 1, 1)]).transpose(2, 0, 1)).min(1) > 0.05
    for turn in range(12):
        bad = tris[over_water(c[tris].mean(1)) & span(tris)]
        if not len(bad):
            break
        for t in bad:
            options = [(np.hypot(*(c[x] - c[y])), x, y) for x in t for y in t if x != y and top[y] and np.abs(c[y] - p[x]).max() < FAR_MOVE]
            options.sort(key=lambda q: q[0] + 2 * bool(top[q[1]]) + (turn > 5) * ((q[1] * 7 + turn) % 5))
            if options:
                c[options[0][1]] = c[options[0][2]]
    say(f"inner corners: {start} edges over the water, {len(bad)} triangles left")


def _runs(piece: np.ndarray, kind: np.ndarray, line: np.ndarray) -> list[np.ndarray]:
    """Unbroken stretches of quay."""
    go = (kind[1:] == 0) & (kind[:-1] == 0) & (line[1:] == line[:-1]) & (np.abs(piece[:-1, 1] - piece[1:, 0]).max(1) < 1e-6)
    group = np.r_[0, np.cumsum(~go)]
    out = []
    for g in np.split(np.arange(len(piece)), np.flatnonzero(np.diff(group)) + 1):
        if len(g) and kind[g[0]] == 0:
            p = np.vstack([piece[g, 0], piece[g[-1], 1]])
            p = shapely.get_coordinates(shapely.simplify(shapely.LineString(p), 0.04))
            if len(p) > 1:
                out.append(p)
    return out


def _narrow(sea: np.ndarray, quay: np.ndarray, h: np.ndarray, grid: Grid, ground: int) -> list[dict]:
    """Land that the grid cannot carry, as decks for the tiles."""
    blocks = np.unique(np.floor(quay.mean(1) / TILE).astype(int), axis=0)
    tree, near_quay = shapely.STRtree(sea), shapely.STRtree(shapely.linestrings(quay))
    parts = []
    for bx, bz in blocks:
        frame = shapely.box(bx * TILE - 40, bz * TILE - 40, (bx + 1) * TILE + 40, (bz + 1) * TILE + 40)
        land = shapely.difference(frame, shapely.union_all(shapely.intersection(sea[tree.query(frame)], frame)))
        wide = shapely.buffer(shapely.buffer(land, -NARROW, join_style="mitre"), NARROW + 0.6, join_style="mitre")
        for g in shapely.get_parts(shapely.difference(land, wide)):
            if g.area < 8 or not len(near_quay.query(g, predicate="dwithin", distance=0.5)):
                continue
            g = shapely.intersection(shapely.intersection(shapely.buffer(g, 1.2), land), shapely.box(bx * TILE, bz * TILE, (bx + 1) * TILE, (bz + 1) * TILE))
            parts += [q for q in shapely.get_parts(g) if q.geom_type == "Polygon" and q.area > 4]
    out = []
    for g in parts:
        mesh = triangulate(g, grid)
        if mesh is None:
            continue
        y = grid.sample(h, *mesh.xz.T)
        y = np.where(y > 0.6, y, 1.3)
        for tile, pos, idx, wall in split_by_tile(mesh, y, np.zeros(len(mesh.rim), bool)):
            out.append(dict(tile=tile, kind=KIND["pier"], osm=0, ground=ground, thickness=0.5, positions=pos, indices=idx, parapets=wall, piers=np.empty((0, 5))))
    return out
