"""
Heights the map does not know. Nine of ten buildings have none, and the known ones sit in a few districts that
somebody surveyed. A boosted model learns floors from footprint, setting, use, known neighbours and the surface
model; it is scored on whole square kilometres it has never seen, because that is what it has to do in the city.
"""
from __future__ import annotations

import re

import numpy as np
import rasterio
import shapely
from scipy import ndimage as nd
from scipy.spatial import cKDTree

from .bld_boost import Boost
from .bld_facts import FLOOR_M, KIND, KINDS, WORSHIP
from .config import CACHE, X0, X1, Z0, Z1, to_lonlat

CELL = 16.0
# Names that promise height, with the median floors of the tagged buildings called so (footprint over 350 m2).
_PROUD = [(re.compile(rf"\b({words})\b", re.I), floors) for words, floors in (("tower|towers|gökdelen", 28), ("residence|rezidans", 18), ("kule|kulesi|kuleleri", 18), ("plaza", 8))]
_BLOCK = re.compile(r"\b([a-z]\s?-?\d*|\d+)\.?\s*blok\b|\bblok\b", re.I)
_LAND = ("residential", "commercial", "industrial", "retail", "military", "construction", "forest", "grass")
_GROUPS = {
    "apartments": ("apartments",), "house": ("house",), "residential": ("residential",), "trade": ("commercial", "retail", "office", "hotel"),
    "works": ("industrial", "warehouse", "hangar"), "school": ("school", "university"), "care": ("hospital", "public"), "worship": ("mosque", "church", "synagogue"),
    "small": ("shed", "garage", "roof", "greenhouse"), "old": ("historic", "ruins", "military"),
}


def surface_model() -> tuple[np.ndarray, np.ndarray]:
    """Copernicus surface heights on a 16 m grid, and the ground below by opening: erase everything narrower than 180 m."""
    x, z = np.meshgrid(np.arange(X0, X1, CELL) + CELL / 2, np.arange(Z0, Z1, CELL) + CELL / 2)
    lon, lat = to_lonlat(x, z)
    h = np.zeros(x.shape, np.float32)
    for la in (40, 41):
        for lo in (28, 29):
            m = (np.floor(lat) == la) & (np.floor(lon) == lo)
            if m.any():
                with rasterio.open(CACHE / f"dem_{la}_{lo}.tif") as d:
                    i, j = ~d.transform * (lon[m], lat[m])
                    h[m] = nd.map_coordinates(d.read(1), [np.asarray(j) - 0.5, np.asarray(i) - 0.5], order=1, mode="nearest")
    return h, nd.gaussian_filter(nd.grey_opening(nd.gaussian_filter(h, 0.7), size=(11, 11)), 2.5)


def _at(grid: np.ndarray, xz: np.ndarray) -> np.ndarray:
    return nd.map_coordinates(grid, [(xz[:, 1] - Z0) / CELL - 0.5, (xz[:, 0] - X0) / CELL - 0.5], order=1, mode="nearest")


def around(what: np.ndarray, where: np.ndarray, radius: float) -> np.ndarray:
    """How many of the points `what` lie within about `radius` of every point `where`, counted on a 20 m grid."""
    cell = 20.0
    grid = np.zeros((int((Z1 - Z0) / cell) + 1, int((X1 - X0) / cell) + 1), np.float32)
    at = lambda p: (np.clip((p[:, 1] - Z0) / cell, 0, grid.shape[0] - 1).astype(int), np.clip((p[:, 0] - X0) / cell, 0, grid.shape[1] - 1).astype(int))
    np.add.at(grid, at(what), 1)
    # A square as large as the circle.
    size = 2 * round(radius * np.sqrt(np.pi) / 2 / cell) + 1
    return np.rint(nd.uniform_filter(grid.astype(np.float64), size, mode="constant") * size**2)[at(where)]


class Setting:
    """Everything about the buildings that does not need a known height."""

    def __init__(self, records: list[dict], polys: np.ndarray, kind: np.ndarray, xz: np.ndarray, party_share: np.ndarray, front: tuple[np.ndarray, np.ndarray], areas: list[dict], shops: np.ndarray):
        n = len(records)
        self.xz, self.kind = xz, kind
        self.area = shapely.area(polys)
        box = shapely.get_coordinates(shapely.oriented_envelope(polys)).reshape(n, 5, 2)
        sides = np.hypot(*(box[:, 1:3] - box[:, :2]).transpose(2, 0, 1))
        self.width, self.depth = sides.min(1), sides.max(1)
        columns: dict[str, np.ndarray] = {
            "log area": np.log(self.area), "width": self.width, "aspect": self.depth / np.maximum(self.width, 0.5),
            "fill of box": self.area / np.maximum(self.width * self.depth, 1), "corners": shapely.get_num_coordinates(polys) - 1.0,
            "touching": party_share, "front class": front[0], "front distance": front[1],
        }
        tree = cKDTree(xz)
        for r in (40, 120, 300):
            columns[f"buildings in {r} m"] = around(xz, xz, r)
        self.within_250 = around(xz, xz, 250)
        d, j = tree.query(xz, k=17, workers=2)
        columns["median area around"] = np.log(np.median(self.area[j[:, 1:]], axis=1))
        columns["spread of area around"] = np.log(self.area[j[:, 1:]]).std(axis=1)
        columns["size among neighbours"] = np.log(self.area) - columns["median area around"]
        columns["distance to neighbours"] = d[:, 4]
        if len(shops):
            columns["shops in 60 m"] = around(shops, xz, 60)
            columns["shops in 250 m"] = around(shops, xz, 250)
        top, ground = surface_model()
        columns["surface above ground"] = _at(top - ground, xz)
        columns["surface above ground 100 m"] = _at(nd.maximum_filter(top - ground, 7), xz)
        gz, gx = np.gradient(nd.gaussian_filter(ground, 2), CELL)
        columns["slope"] = _at(np.hypot(gx, gz), xz)
        use = [a for a in areas if a["key"] in ("landuse", "leisure", "natural")]
        a, hit = shapely.STRtree(shapely.points(xz)).query([u["poly"] for u in use], predicate="contains")
        value = np.array([u["value"] for u in use])
        for v in _LAND:
            f = np.zeros(n)
            f[hit[value[a] == v]] = 1
            columns[f"on {v}"] = f
        names = [r["name"] or "" for r in records]
        self.promised = np.array([next((f for p, f in _PROUD if p.search(s)), 0) for s in names], float)
        columns["proud name"] = self.promised
        columns["named block"] = np.array([bool(_BLOCK.search(s)) for s in names], float)
        columns["has a name"] = np.array([bool(s) for s in names], float)
        for g, members in _GROUPS.items():
            columns[g] = np.isin(kind, [KIND[m] for m in members]).astype(float)
        self.names = list(columns)
        self.x = np.column_stack([np.asarray(v, np.float32) for v in columns.values()])


NEIGHBOUR_NAMES = ["floors near", "floors near, same size", "floors 500 m", "floors 2 km", "evidence", "nearest known", "surveyed share"]
PLAIN_TRUST = 0.8


class Known:
    """The buildings whose floors are given, and what they say about others."""

    def __init__(self, s: Setting, floors: np.ndarray, use: np.ndarray):
        self.s, self.floors, self.use = s, floors, use
        self.tree = cKDTree(s.xz[use])
        #: Share of the buildings within 250 m whose floors are known.
        self.share = around(s.xz[use], s.xz, 250) / np.maximum(s.within_250, 1)
        # Where only one building in fifty has a tag, it was often tagged because it is special: towers and schools
        # say little about the houses around them, an ordinary house does.
        plain = np.isin(s.kind, [KIND[k] for k in ("yes", "apartments", "house", "residential")]) & (floors >= 2) & (floors <= 12)
        self.trust = np.clip(self.share * 3, np.where(plain, PLAIN_TRUST, 0.03), 1)
        self.prior = float(np.average(np.log(floors[use]), weights=self.trust[use]))

        self.cell = np.floor((s.xz - (X0, Z0)) / 1000).astype(int)
        shape = tuple(self.cell.max(0) + 1)
        self.sums = np.zeros((2, *shape))
        np.add.at(self.sums[0], tuple(self.cell[use].T), self.trust[use])
        np.add.at(self.sums[1], tuple(self.cell[use].T), self.trust[use] * np.log(floors[use]))

    def _quarter(self, ask: np.ndarray, own_block: bool) -> np.ndarray:
        """Mean over the square kilometres around, without the building itself or without its whole block."""
        r = np.arange(-3, 4)
        kernel = np.exp(-(r[:, None] ** 2 + r**2) / (2 * 1.3**2))
        if not own_block:
            kernel[3, 3] = 0
        w, v = (nd.convolve(g, kernel, mode="constant")[tuple(self.cell[ask].T)] for g in self.sums)
        if own_block:
            mine = np.where(np.isin(ask, self.use), self.trust[ask], 0)
            w, v = w - mine, v - mine * np.log(np.maximum(self.floors[ask], 1))
        return (v + 2 * self.prior) / (w + 2)

    def features(self, ask: np.ndarray, block: np.ndarray | None = None) -> np.ndarray:
        """
        With `block`, neighbours in the same block are not used: a model that only ever saw surveyed streets
        would not know what to do in a district that nobody surveyed.
        """
        s = self.s
        d, j = self.tree.query(s.xz[ask], k=min(48, len(self.use)), workers=2)
        other = self.use[j]
        ok = other != ask[:, None]
        if block is not None:
            ok &= block[other] != block[ask][:, None]
        log = np.log(self.floors[other])
        trust = self.trust[other] * ok
        size = np.exp(-1.2 * np.abs(np.log(s.area[other]) - np.log(s.area[ask])[:, None]))
        near = np.exp(-d / 150) * trust
        out = [((w * log).sum(1) + 0.2 * self.prior) / (w.sum(1) + 0.2) for w in (np.exp(-d / 60) * trust, near * size, np.exp(-d / 500) * trust)]
        return np.column_stack([*out, self._quarter(ask, block is None), near.sum(1), np.minimum(np.where(ok, d, 9999).min(1), 5000), self.share[ask]]).astype(np.float32)


def blocks_of(xz: np.ndarray) -> np.ndarray:
    """Number of the square kilometre."""
    cell = np.floor((xz - (X0, Z0)) / 1000).astype(np.int64)
    return cell[:, 0] * 1000 + cell[:, 1]


def teach(k: Known) -> Boost:
    x = k.s.x[k.use]
    x = np.vstack([np.column_stack([x, k.features(k.use)]), np.column_stack([x, k.features(k.use, blocks_of(k.s.xz))])])
    return Boost().fit(x, np.tile(np.log(k.floors[k.use]), 2), np.tile(k.trust[k.use], 2))


def predict(k: Known, model: Boost, ask: np.ndarray) -> np.ndarray:
    return np.exp(model.predict(np.column_stack([k.s.x[ask], k.features(ask)])))


def _dice(ids: np.ndarray) -> np.ndarray:
    """A normal number per building that only depends on its id."""
    h = (ids.astype(np.uint64) * np.uint64(0x9E3779B97F4A7C15)) & np.uint64(0xFFFFFFFFFFFFFFFF)
    h ^= h >> np.uint64(29)
    h = (h * np.uint64(0xBF58476D1CE4E5B9)) & np.uint64(0xFFFFFFFFFFFFFFFF)
    u, v = (h >> np.uint64(40)).astype(float) / 2**24, ((h >> np.uint64(8)) & np.uint64(0xFFFFFF)).astype(float) / 2**24
    return np.sqrt(-2 * np.log(1 - u * 0.9999)) * np.cos(2 * np.pi * v)


def metres(floors: np.ndarray) -> np.ndarray:
    """Wall top of a normal house; fitted to the 19,600 buildings of which the map knows both."""
    return 0.8 + 2.72 * floors + 0.3 * np.maximum(floors - 8, 0)


def _by_use(s: Setting, floors: np.ndarray) -> np.ndarray:
    """Metres from floors for uses with halls or higher storeys; a hall follows its footprint, not a floor count."""
    a, side = s.area, np.sqrt(s.area)
    out = metres(floors)
    is_ = lambda *names: np.isin(s.kind, [KIND[n] for n in names])
    trade = is_("office", "commercial", "hotel", "hospital", "public", "university", "school")
    out[trade] = (1.2 + 3.1 * floors)[trade]
    for names, low, slope, high in (
        (("mosque", "church", "synagogue"), 4.0, 0.33, 18), (("warehouse", "hangar", "terminal"), 4.5, 0.12, 16), (("stadium",), 6.0, 0.10, 22), (("train_station", "transportation"), 4.5, 0.06, 12),
        (("greenhouse",), 2.8, 0.03, 5), (("shed",), 2.3, 0.05, 3.4), (("ruins",), 2.5, 0.08, 6), (("roof",), 3.0, 0.10, 8), (("tower",), 8.0, 0.8, 30),
    ):
        m = is_(*names)
        out[m] = np.minimum(low + slope * side, high)[m]
    works = is_("industrial")
    out[works] = np.where(floors <= 2, np.minimum(4.5 + 0.10 * side, 12), 1.5 + 3.6 * floors)[works]
    mall = is_("retail") & (a > 1500)
    out[mall] = (2 + 4.6 * np.clip(floors, 2, 5))[mall]
    garage = is_("garage")
    out[garage] = np.where(a < 60, 2.6, np.where(a < 600, 3.4, 9.8))[garage]
    return out


# With this much dice, neighbours of one size differ as often as they do in the surveyed quarters.
VARIETY = 0.21
# The model learns logarithms, so its guess is the middle and not the mean; `--score` finds it 5 % low everywhere.
LIFT = 1.05


def known_floors(s: Setting, mapped: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """-> (floors of every building, 0 = unknown, the buildings one may learn from)."""
    floors = np.clip(np.where(mapped[:, 1] > 0, mapped[:, 1], mapped[:, 0] / FLOOR_M), 0, 70)
    odd = np.isin(s.kind, [KIND[k] for k in ("roof", "tower", "construction", "greenhouse", "stadium")] + list(WORSHIP))
    return floors, np.flatnonzero((floors >= 0.8) & ~odd)


def estimate(s: Setting, mapped: np.ndarray, ids: np.ndarray, log) -> np.ndarray:
    """Metres to the wall top for every building. `mapped` holds (height, floors, bottom, roof) from the map, 0 = unknown."""
    height, levels = mapped[:, 0], mapped[:, 1]
    floors, use = known_floors(s, mapped)
    ask = np.flatnonzero(floors == 0)
    if len(use) >= 200:
        known = Known(s, np.maximum(floors, 1), use)
        guess = predict(known, teach(known), ask)
    else:
        guess = np.full(len(ask), 4.0)
    # The best guess is an average and averages are flat; real neighbours differ by a floor. The dice put that back.
    promised = np.where((s.area[ask] > 350) & (s.kind[ask] != KIND["historic"]), s.promised[ask], 0)
    guess = np.where(promised > 0, guess**0.3 * np.maximum(promised, 1) ** 0.7, guess)
    guess = LIFT * guess * np.exp(np.where(promised > 0, 1.6, 1) * VARIETY * _dice(ids[ask]))
    area, width = s.area[ask], s.width[ask]
    limit = np.select([area < 28, area < 45, area < 70, area < 120], [1, 3, 5, 8], 40)
    guess = np.minimum(guess, np.minimum(limit, np.maximum(width * 1.3, 1)))
    floors[ask] = np.maximum(np.round(guess), 1)
    log["floors estimated"] = len(ask)
    out = _by_use(s, floors)
    hut = (s.area < 28) & (levels == 0)
    out[hut] = np.minimum(out, 2.4 + 0.02 * s.area)[hut]
    # Floors from the map count, except that a prayer hall is higher than its one floor.
    told = levels >= 2
    hall = np.isin(s.kind, list(WORSHIP))
    out[told] = np.where(hall, np.maximum(out, metres(levels)), metres(levels))[told]
    return np.where(height > 0, height, np.maximum(out, mapped[:, 2] + 2.4))
