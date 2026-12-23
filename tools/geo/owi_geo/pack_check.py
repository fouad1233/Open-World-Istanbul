"""Checks of one finished tile file. Every fault is a (name, amount, example) triple; an empty list means the tile is good."""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import shapely

from .columns import read
from .config import REPO, TILE
from .pack_ground import ROW, STEP, DeckTops
from .pack_raster import paint_all
from .pack_tile import BUILDING, ROOF, WATER

HALF = TILE / 2
GROUND = json.loads((REPO / "worlds" / "ground.json").read_text("utf-8"))
KINDS = dict(b_kind=31, b_roof=11, s_ground=len(GROUND), m_kind=11, dm_kind=11, r_kind=6, t_kind=8, f_kind=7)  # lengths of the tables in src/kit/world/tables.ts


class Tile:
    """Decoded file. Positions are metres from the north-west corner, like in the game."""

    def __init__(self, path: Path):
        self.meta, self.c = read(path)
        self.tx, self.tz = self.meta["tx"], self.meta["tz"]
        self.heights = self.c["height"].reshape(ROW, ROW)
        polygons = lambda p: (self.c[f"{p}.rings"].astype(int), self.c[f"{p}.ringSize"].astype(int), self.plan(p))
        self.ponds, self.houses, self.surfaces = polygons("p"), polygons("b"), polygons("s")
        base = np.repeat(self.c["ground.class"], self.c["ground.run"].astype(int))
        self.ground = base.reshape(TILE, TILE) if base.size == TILE * TILE else None
        if self.ground is not None:
            rings, sizes, xz = self.houses
            solid = self.c["b.kind"] != ROOF
            ring = np.repeat(solid, rings)
            self.ground, _ = paint_all(self.ground, self.ponds, (rings[solid], sizes[ring], xz[np.repeat(ring, sizes)]), self.surfaces, self.c["s.ground"].astype(int), WATER, BUILDING)

    def plan(self, prefix: str) -> np.ndarray:
        return self.c[f"{prefix}.xz"].reshape(-1, 2) + HALF

    def deck_tops(self) -> DeckTops:
        ends, last = np.cumsum(self.c["deck.verts"].astype(int)), np.cumsum(self.c["deck.tris"].astype(int))
        xz, y, tri = self.plan("deck"), self.c["deck.y"], self.c["deck.index"].reshape(-1, 3).astype(int)
        p = np.column_stack([xz[:, 0], y, xz[:, 1]])
        return DeckTops([dict(positions=p[a - n:a], indices=tri[b - m:b]) for a, n, b, m in zip(ends, self.c["deck.verts"].astype(int), last, self.c["deck.tris"].astype(int))])

    def sample(self, x: np.ndarray, z: np.ndarray) -> np.ndarray:
        """`sampleHeight` of the game."""
        u, v = np.clip(x / STEP, -1, ROW - 2 - 1e-4), np.clip(z / STEP, -1, ROW - 2 - 1e-4)
        i, j = np.floor(u).astype(int), np.floor(v).astype(int)
        fx, fz, h = u - i, v - j, self.heights
        i, j = i + 1, j + 1
        i, j = np.minimum(i, ROW - 2), np.minimum(j, ROW - 2)
        nw, ne, sw, se = h[j, i], h[j, i + 1], h[j + 1, i], h[j + 1, i + 1]
        return np.where(fx + fz <= 1, nw + fx * (ne - nw) + fz * (sw - nw), se + (1 - fx) * (sw - se) + (1 - fz) * (ne - se))


def _off_the_wall(t: Tile, places: np.ndarray, building: np.ndarray) -> np.ndarray:
    """Which places are more than 3 m away from every wall of the building they name."""
    rings, sizes, xz = t.houses
    ends, last = np.cumsum(sizes), np.cumsum(rings)
    spots = t.plan("poi")
    walls = [shapely.multilinestrings([shapely.linearrings(xz[ends[r] - sizes[r]:ends[r]]) for r in range(last[b] - rings[b], last[b])]) for b in building[places]]
    return shapely.distance(np.array(walls, dtype=object), shapely.points(spots[places])) > 3 if len(places) else np.zeros(0, bool)


def faults(t: Tile, types: int, neighbourhoods: int) -> list[tuple[str, int, str]]:
    c, out, key = t.c, [], f"{t.tx}_{t.tz}"

    def check(name: str, bad) -> None:
        n = int(np.count_nonzero(bad))
        if n:
            out.append((name, n, key))

    check("numbers that are not finite", sum(int((~np.isfinite(a)).sum()) for a in c.values() if a.dtype.kind == "f"))
    check("raster incomplete", t.ground is None or (t.ground >= len(GROUND)).any())
    for p in "bsp":
        rings, sizes, xz = getattr(t, {"b": "houses", "s": "surfaces", "p": "ponds"}[p])
        check(f"{p}: counts do not add up", rings.sum() != len(sizes) or sizes.sum() != len(xz))
        check(f"{p}: rings below three points", sizes < 3)
        if not len(xz):
            continue
        first = np.cumsum(sizes) - sizes
        ring = np.repeat(np.arange(len(sizes)), sizes)
        i = np.arange(len(xz))
        k = np.where(i + 1 < first[ring] + sizes[ring], i + 1, first[ring])
        area = np.bincount(ring, xz[:, 0] * xz[k, 1] - xz[k, 0] * xz[:, 1])
        outer = np.zeros(len(sizes), bool)
        outer[np.cumsum(rings) - rings] = True
        check(f"{p}: rings that turn the wrong way", (np.where(outer, area, -area) > 0.05))
    for p in ("m", "dm", "r", "f"):
        check(f"{p}: counts do not add up", c[f"{p}.size"].sum() * 2 != len(c[f"{p}.xz"]) or (c[f"{p}.size"] < 2).any())
    for name, n in KINDS.items():
        check(f"{name}: outside its table", c[name.replace("_", ".")] >= n)
    inside = np.concatenate([t.surfaces[2], t.plan("m"), t.plan("r"), t.plan("t")])
    check("positions outside the tile", ((inside < -0.05) | (inside > TILE + 0.05)).any(axis=1))

    n = len(c["b.osm"])
    check("places with a wrong building", c["poi.building"] >= n)
    check("places with a wrong type", c["poi.type"] >= types)
    check("wrong neighbourhood", c["b.neighbourhood"] >= neighbourhoods)
    check("names out of range", (c["b.name"] >= len(t.meta["names"])).any() or (c["poi.name"] >= len(t.meta["names"])).any())
    check("buildings out of order", np.diff(c["b.osm"].astype(np.int64)) < 0)
    if n:
        rings, sizes, xz = t.houses
        owner = np.repeat(np.repeat(np.arange(n), rings), sizes)
        ground = t.sample(*xz.T)
        near = (np.abs(xz - HALF) <= HALF).all(axis=1)  # beyond the tile this file has no ground
        check("walls that end above the ground", (c["b.yBase"][owner] > ground + 0.05) & near)
        door = np.flatnonzero(c["b.edges"] & 4)
        check("buildings without exactly one door", np.bincount(owner[door], minlength=n) != 1)
        check("doors below the foot of the wall", c["b.yDoor"] < c["b.yBase"] - 1e-6)
        check("buildings without a height", np.maximum(c["b.height"], c["b.estimate"]) < 1.5)
        check("buildings under the sea", c["b.yDoor"] < 0)
        at = c["poi.building"].astype(int)
        inside = np.flatnonzero(at >= 0)
        check("places far from the front of their building", _off_the_wall(t, inside, at))
    decks = len(t.meta["decks"])
    verts, tris = c["deck.verts"].astype(int), c["deck.tris"].astype(int)
    check("decks: counts do not add up", len(verts) != decks or verts.sum() * 2 != len(c["deck.xz"]) or tris.sum() * 3 != len(c["deck.index"]))
    if decks:
        check("decks: wrong vertex numbers", c["deck.index"] >= np.repeat(verts, tris * 3))
    return out
