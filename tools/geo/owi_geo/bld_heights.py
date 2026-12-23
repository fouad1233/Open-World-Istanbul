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
_TOWER = re.compile(r"\b(kule|kulesi|kuleleri|tower|towers|plaza|residence|rezidans|gökdelen)\b", re.I)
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


class Setting:
    """Everything about the buildings that does not need a known height."""

    def __init__(self, records: list[dict], polys: np.ndarray, kind: np.ndarray, xz: np.ndarray, party_share: np.ndarray, front: tuple[np.ndarray, np.ndarray], areas: list[dict], coast: list[np.ndarray], shops: np.ndarray):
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
            near = tree.query_ball_point(xz, r, workers=2, return_length=True)
            columns[f"buildings in {r} m"] = near
        d, j = tree.query(xz, k=17, workers=2)
        columns["median area around"] = np.log(np.median(self.area[j[:, 1:]], axis=1))
        columns["spread of area around"] = np.log(self.area[j[:, 1:]]).std(axis=1)
        columns["size among neighbours"] = np.log(self.area) - columns["median area around"]
        columns["distance to neighbours"] = d[:, 4]
        sea = shapely.STRtree([shapely.LineString(c) for c in coast])
        points = shapely.points(xz)
        columns["distance to sea"] = np.minimum(sea.query_nearest(points, return_distance=True, all_matches=False)[1], 6000)
        if len(shops):
            s = cKDTree(shops)
            columns["shops in 60 m"] = s.query_ball_point(xz, 60, workers=2, return_length=True)
            columns["shops in 250 m"] = s.query_ball_point(xz, 250, workers=2, return_length=True)
        top, ground = surface_model()
        columns["surface above ground"] = _at(top - ground, xz)
        columns["surface above ground 100 m"] = _at(nd.maximum_filter(top - ground, 7), xz)
        columns["ground"] = _at(ground, xz)
        gz, gx = np.gradient(nd.gaussian_filter(ground, 2), CELL)
        columns["slope"] = _at(np.hypot(gx, gz), xz)
        use = [a for a in areas if a["key"] in ("landuse", "leisure", "natural")]
        hit, a = shapely.STRtree([u["poly"] for u in use]).query(points, predicate="intersects")
        value = np.array([u["value"] for u in use])
        for v in _LAND:
            f = np.zeros(n)
            f[hit[value[a] == v]] = 1
            columns[f"on {v}"] = f
        names = [r["name"] or "" for r in records]
        columns["named tower"] = np.array([bool(_TOWER.search(s)) for s in names], float)
        columns["named block"] = np.array([bool(_BLOCK.search(s)) for s in names], float)
        columns["has a name"] = np.array([bool(s) for s in names], float)
        for g, members in _GROUPS.items():
            columns[g] = np.isin(kind, [KIND[m] for m in members]).astype(float)
        self.names = list(columns)
        self.x = np.column_stack([np.asarray(v, np.float32) for v in columns.values()])


NEIGHBOUR_NAMES = ["floors near", "floors near, same size", "floors 500 m", "evidence", "nearest known", "surveyed share"]


def neighbour_features(s: Setting, floors: np.ndarray, use: np.ndarray, ask: np.ndarray, block: np.ndarray | None = None) -> np.ndarray:
    """
    What the known buildings `use` say about the buildings `ask`. With `block`, neighbours in the same block are
    not used: a model that only ever saw surveyed streets would not know what to do in an unsurveyed district.
    """
    k = min(48, len(use))
    d, j = cKDTree(s.xz[use]).query(s.xz[ask], k=k, workers=2)
    other = use[j]
    ok = other != ask[:, None]
    if block is not None:
        ok &= block[other] != block[ask][:, None]
    log = np.log(floors[other])
    share = surveyed(s, use)
    # Where only one building in fifty has a tag, it was tagged because it is special.
    trust = np.clip(share[other] * 3, 0.03, 1)
    size = np.exp(-1.2 * np.abs(np.log(s.area[other]) - np.log(s.area[ask])[:, None]))
    prior = np.average(np.log(floors[use]), weights=np.clip(share[use] * 3, 0.03, 1))
    out = []
    for w in (np.exp(-d / 60), np.exp(-d / 150) * size, np.exp(-d / 500)):
        w = w * trust * ok
        out.append(((w * log).sum(1) + 0.2 * prior) / (w.sum(1) + 0.2))
    evidence = (np.exp(-d / 150) * trust * ok).sum(1)
    nearest = np.where(ok, d, 9999).min(1)
    return np.column_stack([*out, evidence, np.minimum(nearest, 5000), share[ask]]).astype(np.float32)


def surveyed(s: Setting, use: np.ndarray) -> np.ndarray:
    """Share of the buildings within 250 m whose height is known."""
    all_, some = cKDTree(s.xz), cKDTree(s.xz[use])
    return some.query_ball_point(s.xz, 250, workers=2, return_length=True) / np.maximum(all_.query_ball_point(s.xz, 250, workers=2, return_length=True), 1)


def blocks_of(xz: np.ndarray, size: float = 1000.0) -> np.ndarray:
    return (np.floor(xz[:, 0] / size) * 1000 + np.floor(xz[:, 1] / size)).astype(np.int64)


def teach(s: Setting, floors: np.ndarray, use: np.ndarray) -> Boost:
    block = blocks_of(s.xz)
    w = np.clip(surveyed(s, use)[use] * 3, 0.05, 1)
    near, far = neighbour_features(s, floors, use, use), neighbour_features(s, floors, use, use, block)
    x = np.vstack([np.column_stack([s.x[use], near]), np.column_stack([s.x[use], far])])
    return Boost().fit(x, np.tile(np.log(floors[use]), 2), np.concatenate([w, w]))


def predict(s: Setting, model: Boost, floors: np.ndarray, use: np.ndarray, ask: np.ndarray) -> np.ndarray:
    return np.exp(model.predict(np.column_stack([s.x[ask], neighbour_features(s, floors, use, ask)])))
