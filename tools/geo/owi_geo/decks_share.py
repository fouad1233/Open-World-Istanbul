"""
Roads that part at a narrow angle and at different heights claim the same ground: OSM draws only their centre lines.
Every deck gives up the strip that lies nearer to its neighbour, in proportion to the two widths.
"""
from __future__ import annotations

import numpy as np
import shapely

from .decks import Deck, project
from .profile_net import INSIDE, TUNNEL, Net

_STEP = 2.0  # metres between the probes along a neighbour
_NEAR, _FAR = 0.7, 4.4  # height difference: below, the two are one surface; above, one passes over the other
_LEAST = 0.6  # half of the strip a neighbour gets even when the centre lines meet


def share(net: Net, decks: list[Deck]) -> list[Deck]:
    """Cuts the outlines before they are meshed; returns the decks that are left."""
    flags = net.of("flags")
    pick = net.of("drive")[net.seg_edge] & ((flags[net.seg_edge] & (TUNNEL | INSIDE)) == 0)
    k, owner = net.seg[pick], net.seg_edge[pick]
    y = net.y[net.var]
    half = net.of("half")
    tree = shapely.STRtree(shapely.linestrings(np.stack([net.pts[k], net.pts[k + 1]], 1)))
    out = []
    for d in decks:
        near = np.sort(tree.query(d.poly, predicate="intersects"))
        near = near[~np.isin(owner[near], [r.edge for r in d.ribbons])]
        strips = [s for q in near for s in _strips(d, net.pts[k[q]], net.pts[k[q] + 1], y[k[q]], y[k[q] + 1], half[owner[q]])]
        if strips:
            axis = shapely.union_all([shapely.LineString(r.line[:, :2]) for r in d.ribbons])
            rest = shapely.simplify(shapely.difference(d.poly, shapely.union_all(strips)), 0.12)
            kept = [g for g in shapely.get_parts(rest) if g.geom_type == "Polygon" and g.area > 1 and g.distance(axis) < 0.3]
            if not kept:
                continue
            d.poly = shapely.union_all(kept)
        out.append(d)
    return out


def _strips(d: Deck, a: np.ndarray, b: np.ndarray, ya: float, yb: float, half: float) -> list[shapely.Polygon]:
    """What one straight piece of a neighbouring road takes from the deck."""
    n = max(int(np.ceil(np.hypot(*(b - a)) / _STEP)), 1)
    t = np.linspace(0, 1, n + 1)[:, None]
    p = a + (b - a) * t
    middle = (p[:-1] + p[1:]) / 2
    level = ya + (yb - ya) * (t[:-1, 0] + t[1:, 0]) / 2
    best, own_half, own_y = np.full(n, np.inf), np.ones(n), np.zeros(n)
    for r in d.ribbons:
        far, height, _ = project(r.line, middle)
        closer = far - r.half < best - own_half
        best[closer], own_y[closer], own_half[closer] = far[closer], height[closer], r.half
    apart = np.abs(level - own_y)
    use = (apart > _NEAR) & (apart < _FAR)
    width = np.clip(best * half / (half + own_half), _LEAST, half)
    return [shapely.LineString(p[i:i + 2]).buffer(width[i], quad_segs=2) for i in np.flatnonzero(use)]
