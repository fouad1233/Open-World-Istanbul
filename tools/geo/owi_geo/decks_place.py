"""Decks meet the ground: heights of the deck vertices, terrain kept below them, parapets and piers."""
from __future__ import annotations

import numpy as np
import shapely

from .decks import FLANK, LEAD, Deck, project
from .dem import STEP, Grid
from .profile_net import TUNNEL, Net

PIER_SPACING = 31.0
_SUSPENDED = ("15 Temmuz", "Fatih Sultan Mehmet Köprüsü")
_HIDDEN = 0.45  # terrain below a deck keeps this distance
_FALL = 0.6  # a drop that needs a parapet


def _nearest(deck: Deck, xz: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """
    Along the nearest ribbon: metres inside the bridge proper (negative = lead-in), metres beside the ribbon, and metres
    to the outer end of the lead-in (0 = ahead of it, infinite where the bridge simply goes on).
    """
    best, inside, tail = np.full(len(xz), np.inf), np.zeros(len(xz)), np.zeros(len(xz))
    for r in deck.ribbons:
        lo, hi = r.poly.bounds[:2], r.poly.bounds[2:]
        k = np.flatnonzero(((xz >= np.array(lo) - 8) & (xz <= np.array(hi) + 8)).all(axis=1))
        if not len(k):
            continue
        dist, _, s = project(r.line, xz[k])
        hit = dist - r.half < best[k]
        best[k[hit]] = (dist - r.half)[hit]
        # Ends where the bridge simply goes on have no lead-in: core starts at 0 or stops at the full length.
        total = np.hypot(*np.diff(r.line[:, :2], axis=0).T).sum()
        open_a, open_b = r.core[0] < 0.01, r.core[1] > total - 0.01
        a = np.where(open_a, np.inf, s - r.core[0])
        b = np.where(open_b, np.inf, r.core[1] - s)
        inside[k[hit]] = np.minimum(a, b)[hit]
        tail[k[hit]] = np.where(a < b, np.where(open_a, np.inf, s), np.where(open_b, np.inf, total - s))[hit]
    return inside, best, tail


def lay(decks: list[Deck], h: np.ndarray, top: np.ndarray, grid: Grid) -> np.ndarray:
    """Sets the heights of all deck vertices; returns the terrain, lowered below the decks."""
    out = h.copy()
    for d in decks:
        if d.role == "span":
            _sink(d, out, grid)
    for d in decks:
        xz = d.mesh.xz
        if d.role == "lid":
            # Level of the streets above; where that is too low for the traffic below, the slab rises, but only over the
            # carriageway itself: the streets along the cut keep their level.
            y = grid.sample(top, *xz.T) + 0.02
            beside = _nearest(d, xz)[1] + FLANK
            y += np.maximum(d.level(xz) + 5.2 + d.thickness - y, 0) * np.clip((3.0 - beside) / 2.5, 0, 1)
        elif d.role == "pier":
            ground = grid.sample(h, *xz.T)
            y = np.where(ground > 0.9, ground + 0.02, d.level(xz))
        else:
            y = d.level(xz)
            if d.role == "span":
                # At the far end of the lead-in the deck lies exactly on the terrain.
                inside, _, tail = _nearest(d, xz)
                lead = np.clip(-inside, 0, None)
                t = np.clip(np.minimum((LEAD - tail) / (LEAD * 0.8), lead / np.maximum(np.minimum(lead + tail, LEAD) * 0.8, 0.1)), 0, 1)
                ground = grid.sample(out, *xz.T)
                y = np.where(np.abs(ground - y) < 1.0, y * (1 - t) + (ground + 0.01) * t, y)
        d.y = y
    return out


def _sink(d: Deck, h: np.ndarray, grid: Grid) -> None:
    x0, z0, x1, z1 = d.poly.bounds
    i = np.arange(max(int((x0 - 5 - grid.x0) / STEP), 0), min(int((x1 + 5 - grid.x0) / STEP) + 2, grid.nx))
    j = np.arange(max(int((z0 - 5 - grid.z0) / STEP), 0), min(int((z1 + 5 - grid.z0) / STEP) + 2, grid.nz))
    if not len(i) or not len(j):
        return
    ii, jj = (a.ravel() for a in np.meshgrid(i, j))
    xz = np.column_stack([grid.x0 + ii * STEP, grid.z0 + jj * STEP])
    # Every node whose four cells touch the deck has a say in the ground below it.
    shapely.prepare(d.poly)
    close = shapely.intersects(d.poly, shapely.box(*(xz - 3.9).T, *(xz + 3.9).T))
    ii, jj, xz = ii[close], jj[close], xz[close]
    if not len(ii):
        return
    inside, away, tail = _nearest(d, xz)
    y = d.level(xz)
    limit = np.where(inside > 0.3, y - np.where(away < 0.3, _HIDDEN, 0.12), np.where(away < 0.3, y, np.where(tail > 0.01, y + 0.1, np.inf)))
    h[jj, ii] = np.minimum(h[jj, ii], limit)


def parapets(decks: list[Deck], h: np.ndarray, grid: Grid) -> list[np.ndarray]:
    """For every rim edge: does the ground (or the next deck) lie clearly lower on the outside?"""
    out = []
    tree = shapely.STRtree([d.poly for d in decks])
    for n, d in enumerate(decks):
        y = d.y
        a, b = d.mesh.xz[d.mesh.rim[:, 0]], d.mesh.xz[d.mesh.rim[:, 1]]
        t = b - a
        length = np.maximum(np.hypot(*t.T), 1e-6)
        right = np.stack([-t[:, 1], t[:, 0]], 1) / length[:, None]
        middle = (a + b) / 2
        edge_y = (y[d.mesh.rim[:, 0]] + y[d.mesh.rim[:, 1]]) / 2
        # Look a little further out than one terrain cell may smear the drop.
        around = np.max([grid.sample(h, *(middle + right * r).T) for r in (0.7, 1.6)], axis=0)
        drop = edge_y - around
        p, o = tree.query(shapely.points(middle + right * 0.7), predicate="within")
        for k in np.unique(o):
            if k == n:
                continue
            own = p[o == k]
            other = decks[k].top(middle[own] + right[own] * 0.7)
            same = np.abs(other - edge_y[own]) < 0.6
            drop[own[same]] = 0
        out.append((drop > _FALL) & (d.role not in ("pier", "floor")))
    return out


def stand(net: Net, decks: list[Deck], h: np.ndarray, grid: Grid) -> None:
    """Piers for all bridges."""
    y = net.y[net.var]
    e = net.seg_edge
    pick = net.of("drive")[e] & (((net.of("flags")[e] & TUNNEL) == 0) | net.of("underpass")[e])
    k = net.seg[pick]
    lines = shapely.linestrings(np.stack([net.pts[k], net.pts[k + 1]], 1))
    tree = shapely.STRtree(lines)
    # A footbridge along a road or metro bridge hangs on its piers.
    bridges = [d for d in decks if d.kind == "bridge"]
    big = shapely.STRtree([d.poly for d in bridges])
    for d in decks:
        near = big.query(d.poly, predicate="dwithin", distance=1.5) if d.kind == "footbridge" else []
        if len(near) and shapely.union_all([bridges[k].poly.buffer(2.5) for k in near]).intersection(d.poly).area > 0.4 * d.poly.area:
            continue
        d.piers = supports(net, d, h, grid, tree, net.of("half")[e[pick]], (y[k] + y[k + 1]) / 2, lines)


def supports(net: Net, deck: Deck, heights: np.ndarray, grid: Grid, below: shapely.STRtree, below_half: np.ndarray, below_y: np.ndarray, below_line: np.ndarray) -> np.ndarray:
    """Piers every 25-40 m where the deck stands more than 4 m above the ground, never on a road or track below."""
    rows: list[tuple[float, ...]] = []
    way = net.ways[net.edges[deck.ribbons[0].edge].way]
    hung = any(n in way["name"] for n in _SUSPENDED)
    for r in deck.ribbons:
        s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(r.line[:, :2], axis=0).T))])
        length = r.core[1] - r.core[0]
        count = int(np.ceil(length / PIER_SPACING)) - 1
        for k in range(max(count, 1 if length > 26 else 0)):
            middle = r.core[0] + length * (k + 1) / (max(count, 1) + 1)
            for shift in (0, 3, -3, 6, -6, 9, -9, 12, -12):
                at = middle + shift
                if not r.core[0] + 5 < at < r.core[1] - 5:
                    continue
                p = np.array([np.interp(at, s, r.line[:, 0]), np.interp(at, s, r.line[:, 1])])
                q = np.array([np.interp(at + 1, s, r.line[:, 0]), np.interp(at + 1, s, r.line[:, 1])])
                d = (q - p) / max(np.hypot(*(q - p)), 1e-9)
                across = np.array([-d[1], d[0]])
                cut = shapely.intersection(shapely.LineString([p - across * 45, p + across * 45]), deck.poly)
                cut = next((g for g in shapely.get_parts(cut) if g.distance(shapely.Point(p)) < 0.1 and g.geom_type == "LineString"), None)
                if cut is None:
                    continue
                ends = np.array(cut.coords)
                c, wide = ends.mean(axis=0), float(np.hypot(*(ends[-1] - ends[0])))
                if any(np.hypot(c[0] - o[0], c[1] - o[1]) < max(16, wide * 0.5) for o in rows):
                    break
                top = float(np.interp(at, s, r.line[:, 2])) - deck.thickness
                ground = float(grid.sample(heights, c[0], c[1]))
                if top + deck.thickness - ground < 4 or hung and ground < 1:
                    break
                foot = shapely.LineString([c - across * wide * 0.35, c + across * wide * 0.35])
                near = below.query(foot, predicate="dwithin", distance=14)
                if any(below_y[n] < top - 2 and foot.distance(below_line[n]) < below_half[n] + 1.2 for n in near):
                    continue
                rows.append((c[0], c[1], top, float(np.arctan2(-d[0], -d[1])), round(max(wide * 0.62, 0.6), 2)))
                break
    return np.array(rows, np.float64).reshape(-1, 5)
