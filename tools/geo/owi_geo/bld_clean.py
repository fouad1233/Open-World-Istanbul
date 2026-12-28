"""
Footprints the game can extrude: simple rings on the 1/64 m grid of the tile file, no needless vertices, no
building inside another one, and either an outline or its parts.
"""
from __future__ import annotations

from collections import Counter

import numpy as np
import shapely

from .bld_facts import KIND
from .config import TILE

GRID = 64
MIN_AREA = 6.0
MIN_HOLE = 4.0
TOLERANCE = 0.1
# A plan position has to stay within 512 m of its tile centre; a "building" longer than this is a breakwater or a viaduct.
MAX_EXTENT = 700.0


def _flat(polys: np.ndarray):
    """-> xy, ring start, polygon start; rings without their closing point."""
    _, xy, (rings, parts) = shapely.to_ragged_array(polys)
    keep = np.ones(len(xy), bool)
    keep[rings[1:] - 1] = False
    return xy[keep], rings - np.arange(len(rings)), parts


def _build(xy: np.ndarray, rings: np.ndarray, parts: np.ndarray) -> np.ndarray:
    """Inverse of `_flat`; rings with fewer than 3 points disappear."""
    size = np.diff(rings)
    good = size >= 3
    vertex = np.repeat(good, size)
    order = np.arange(len(xy))
    at = np.concatenate([[0], np.cumsum(size[good] + 1)])
    out = np.empty((at[-1], 2))
    last = at[1:] - 1
    body = np.ones(at[-1], bool)
    body[last] = False
    out[body] = xy[order[vertex]]
    out[last] = xy[rings[:-1][good]]
    count = np.add.reduceat(np.append(good, False).astype(np.int64), parts[:-1])
    count[np.diff(parts) == 0] = 0
    return shapely.from_ragged_array(shapely.GeometryType.POLYGON, out, (at, np.concatenate([[0], np.cumsum(count)])))


def _drop_straight(xy: np.ndarray, rings: np.ndarray, limit: float = 0.05) -> tuple[np.ndarray, np.ndarray]:
    """Removes vertices on the line between their neighbours, spikes and doubles, never two neighbours at once."""
    for _ in range(6):
        size = np.diff(rings)
        ring = np.repeat(np.arange(len(size)), size)
        i = np.arange(len(xy))
        before = np.where(i == rings[ring], rings[ring + 1] - 1, i - 1)
        after = np.where(i == rings[ring + 1] - 1, rings[ring], i + 1)
        a, b, c = xy[before], xy, xy[after]
        d = c - a
        length = np.hypot(d[:, 0], d[:, 1])
        off = np.abs(d[:, 0] * (b - a)[:, 1] - d[:, 1] * (b - a)[:, 0]) / np.maximum(length, 1e-9)
        double = np.hypot(*(b - a).T) < 0.05
        drop = ((off < limit) | double | (length < 0.05)) & (size[ring] > 3)
        drop &= ~(drop[before] & (before < i)) & ~((i == rings[ring]) & drop[before])
        if not drop.any():
            break
        kept = np.concatenate([[0], np.cumsum(np.add.reduceat((~drop).astype(np.int64), rings[:-1]))])
        xy, rings = xy[~drop], kept
    return xy, rings


def _one_polygon(g):
    """Largest polygon of a repaired geometry."""
    parts = [p for p in shapely.get_parts(shapely.make_valid(g)) if p.geom_type in ("Polygon", "MultiPolygon")]
    parts = [q for p in parts for q in shapely.get_parts(p)]
    return max(parts, key=lambda p: p.area) if parts else shapely.Polygon()


def tidy(polys: np.ndarray) -> np.ndarray:
    """Simplified, snapped, valid polygons; empty ones where nothing is left. Outer rings counter-clockwise with north up."""
    polys = shapely.simplify(polys, TOLERANCE)
    for _ in range(3):
        xy, rings, parts = _flat(polys)
        xy, rings = _drop_straight(np.round(xy * GRID) / GRID, rings)
        polys = _build(xy, rings, parts)
        bad = np.flatnonzero(~shapely.is_valid(polys))
        if not len(bad):
            break
        polys[bad] = [_one_polygon(g) for g in polys[bad]]
    bad = ~shapely.is_valid(polys)
    polys[bad] = shapely.Polygon()
    holes = np.flatnonzero(shapely.get_num_interior_rings(polys) > 0)
    for i in holes:
        inner = [r for r in polys[i].interiors if shapely.Polygon(r).area >= MIN_HOLE]
        if len(inner) < len(polys[i].interiors):
            polys[i] = shapely.Polygon(polys[i].exterior, inner)
    # z points south, so clockwise in (x, z) is counter-clockwise on a map.
    return shapely.orient_polygons(polys, exterior_cw=True)


def _is_underground(b: dict) -> bool:
    return b["location"] == "underground" or (b["layer"] < 0 and b["kind"] in ("train_station", "parking"))


def _inside_pairs(polys: np.ndarray, area: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """(small, big, share of the small one that is covered)."""
    tree = shapely.STRtree(polys)
    small, big = tree.query(shapely.point_on_surface(polys), predicate="intersects")
    keep = (small != big) & ((area[big] > area[small]) | ((area[big] == area[small]) & (big < small)))
    small, big = small[keep], big[keep]
    return small, big, shapely.area(shapely.intersection(polys[small], polys[big])) / area[small]


def select(records: list[dict], polys: np.ndarray, kinds: np.ndarray, known: np.ndarray, log: Counter) -> tuple[np.ndarray, dict[int, int]]:
    """
    -> (mask of the buildings that stay, part -> outline it belongs to).
    `known` is the known top of every building in metres, 0 = unknown.
    """
    area = shapely.area(polys)
    part = np.array([b["part"] for b in records])
    box = shapely.bounds(polys)
    keep = np.ones(len(records), bool)

    def drop(mask: np.ndarray, why: str) -> None:
        log[why] += int((mask & keep).sum())
        keep[mask] = False

    drop(~(area > 0), "no valid ring")
    drop(area < MIN_AREA, f"under {MIN_AREA:.0f} m2")
    drop(np.array([_is_underground(b) for b in records]), "underground")
    drop(np.array([b["kind"] in ("demolished", "bridge", "no") for b in records]), "not a building any more")
    drop(np.nan_to_num(np.maximum(box[:, 2] - box[:, 0], box[:, 3] - box[:, 1])) > MAX_EXTENT, f"longer than {MAX_EXTENT:.0f} m")

    alive = np.flatnonzero(keep)
    small, big, share = _inside_pairs(polys[alive], area[alive])
    small, big = alive[small], alive[big]
    is_roof = kinds == KIND["roof"]

    # Parts and their outlines.
    outline = {}
    s = part[small] & ~part[big] & (share > 0.5)
    for p, o in zip(small[s], big[s]):
        if p not in outline or area[o] < area[outline[p]]:
            outline[int(p)] = int(o)
    children: dict[int, list[int]] = {}
    for p, o in outline.items():
        children.setdefault(o, []).append(p)
    replaced = np.zeros(len(records), bool)
    for o, ps in children.items():
        solid = [p for p in ps if not is_roof[p]]
        covered = shapely.union_all(polys[solid]).intersection(polys[o]).area / area[o] if solid else 0.0
        replaced[o] = covered > 0.9
    drop(replaced, "outline replaced by its parts")

    # Buildings inside bigger ones. One footprint drawn around several houses is the mistake, not the houses.
    s = (share > 0.85) & ~part[small] & ~part[big] & keep[small] & keep[big] & ~is_roof[big]
    small, big = small[s], big[s]
    filled = np.bincount(big, area[small], len(records)) / np.maximum(area, 1)
    count = np.bincount(big, minlength=len(records))
    blob = (count >= 3) & (filled > 0.55) & ~np.isin(kinds, [KIND["mosque"], KIND["train_station"], KIND["stadium"], KIND["terminal"]])
    drop(blob, "outline around several buildings")
    s = ~blob[big]
    small, big = small[s], big[s]
    twin = area[small] > 0.9 * area[big]
    # Of two copies the one that knows more stays.
    richer = twin & (known[small] > 0) & (known[big] == 0)
    gone = np.zeros(len(records), bool)
    gone[np.where(richer, big, small)] = True
    drop(gone & ~part, "inside a bigger building or drawn twice")
    return keep, {p: o for p, o in outline.items() if keep[p]}


def cut_wide(records: list[dict], reach: float = 505.0) -> list[dict]:
    """
    A tile stores positions up to 512 m from its middle. A building that reaches further from the tile of its centre (an airport
    terminal) is cut at the tile borders; the pieces keep the id, count on in `n` and meet in a party wall.
    """
    out = []
    for b in records:
        x0, z0, x1, z1 = b["poly"].bounds
        if max(x1 - x0, z1 - z0) < reach * 2 - TILE or _reach(b["poly"]) < reach:
            out.append(b)
            continue
        cells = [shapely.box(x * TILE, z * TILE, (x + 1) * TILE, (z + 1) * TILE) for x in range(int(x0 // TILE), int(x1 // TILE) + 1) for z in range(int(z0 // TILE), int(z1 // TILE) + 1)]
        # Only across its longer side, if that is enough.
        for lines in (cells if x1 - x0 < z1 - z0 else [], [shapely.union_all([c for c in cells if c.bounds[0] == x]) for x in {c.bounds[0] for c in cells}], cells):
            pieces = [p for c in lines for p in shapely.get_parts(shapely.intersection(b["poly"], c)) if p.geom_type == "Polygon" and p.area > 1]
            if pieces and max(map(_reach, pieces)) < reach:
                break
        out += [b | dict(poly=p, n=b["n"] * 8 + i, cut=True) for i, p in enumerate(sorted(pieces, key=lambda p: p.bounds))]
    return out


def _reach(p: shapely.Polygon) -> float:
    """How far a footprint reaches from the middle of the tile of its centre."""
    x0, z0, x1, z1 = p.bounds
    mx, mz = ((v // TILE + 0.5) * TILE for v in (p.centroid.x, p.centroid.y))
    return max(mx - x0, x1 - mx, mz - z0, z1 - mz)
