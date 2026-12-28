"""
Bare earth from the Copernicus GLO-30 surface model.

The DEM contains roofs, trees and bridges, blurred to about 30 m. The ground is found in three moves:
subtract the average blur of the buildings (regressed from the data), then fit a thin-plate surface that trusts open
cells, distrusts covered ones and lets everything that sticks out upwards go, then resample to the 4 m grid with a cubic spline.
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import rasterio
import scipy.fft
import scipy.sparse as sp
import shapely
from rasterio.features import rasterize
from rasterio.transform import Affine
from scipy.ndimage import binary_dilation, gaussian_filter, spline_filter

from .config import CACHE, TILE, X0, X1, Z0, Z1, to_local, to_lonlat

STEP = 4.0
_ARC = 3600  # DEM samples per degree
CANOPY = 6.0  # how far a closed forest lifts the surface model
# Published ground heights in quarters so dense that every DEM sample is a roof: (lat, lon, metres). Tünel = 61.5 m of funicular above Karaköy.
_BENCHMARKS = [(41.0256, 28.9742, 35.0), (41.0286, 28.9744, 65.0)]
_BENCHMARK_REACH = 160.0  # metres
_ORIGIN = 0.5 / _ARC  # tile edges lie half a sample outside the full degree


@dataclass(frozen=True)
class Grid:
    """Square 4 m node grid. Node [j, i] is at (x0 + i*STEP, z0 + j*STEP)."""

    x0: float
    z0: float
    nx: int
    nz: int

    @property
    def shape(self) -> tuple[int, int]:
        return self.nz, self.nx

    @property
    def bounds(self) -> tuple[float, float, float, float]:
        return self.x0, self.z0, self.x0 + (self.nx - 1) * STEP, self.z0 + (self.nz - 1) * STEP

    @property
    def transform(self) -> Affine:
        """Pixel centres on the nodes, for rasterio."""
        return Affine(STEP, 0, self.x0 - STEP / 2, 0, STEP, self.z0 - STEP / 2)

    def sample(self, h: np.ndarray, x, z) -> np.ndarray:
        """Bilinear height at world positions."""
        u = np.clip((np.asarray(x) - self.x0) / STEP, 0, self.nx - 1.001)
        v = np.clip((np.asarray(z) - self.z0) / STEP, 0, self.nz - 1.001)
        i, j = u.astype(np.int64), v.astype(np.int64)
        a, b = u - i, v - j
        return (h[j, i] * (1 - a) + h[j, i + 1] * a) * (1 - b) + (h[j + 1, i] * (1 - a) + h[j + 1, i + 1] * a) * b


def world_grid(window: tuple[float, float, float] | None = None) -> Grid:
    """The whole world, or whole tiles around (x, z, radius). One extra node row on every side."""
    x0, z0, x1, z1 = X0, Z0, X1, Z1
    if window:
        x, z, r = window
        x0, z0 = max(X0, np.floor((x - r) / TILE) * TILE), max(Z0, np.floor((z - r) / TILE) * TILE)
        x1, z1 = min(X1, np.ceil((x + r) / TILE) * TILE), min(Z1, np.ceil((z + r) / TILE) * TILE)
    return grid_over(x0, z0, x1, z1)


def grid_over(x0: float, z0: float, x1: float, z1: float) -> Grid:
    return Grid(x0 - STEP, z0 - STEP, int(round((x1 - x0) / STEP)) + 3, int(round((z1 - z0) / STEP)) + 3)


@dataclass(frozen=True)
class Native:
    """Cut-out of the DEM in its own samples. Row 0 is north."""

    raw: np.ndarray
    x0: float  # position of sample [0, 0]
    z0: float
    dx: float
    dz: float

    def coverage(self, polys: list, values: list[float] | None = None, fine: int = 4) -> np.ndarray:
        """Average of the polygons' values over each DEM cell (1.0 = fully covered)."""
        h, w = self.raw.shape
        if not polys:
            return np.zeros((h, w), np.float32)
        t = Affine(self.dx / fine, 0, self.x0 - self.dx / 2, 0, self.dz / fine, self.z0 - self.dz / 2)
        shapes = zip(polys, values if values is not None else [1.0] * len(polys))
        r = rasterize(shapes, out_shape=(h * fine, w * fine), transform=t, fill=0, dtype="float32")
        return r.reshape(h, fine, w, fine).mean(axis=(1, 3))


def read_dem(grid: Grid, margin: float = 400.0) -> Native:
    x0, z0, x1, z1 = grid.bounds
    lon0, lat1 = to_lonlat(x0 - margin, z0 - margin)
    lon1, lat0 = to_lonlat(x1 + margin, z1 + margin)
    c0, c1 = int((lon0 - 28 + _ORIGIN) * _ARC), int((lon1 - 28 + _ORIGIN) * _ARC) + 1
    r0, r1 = int((42 + _ORIGIN - lat1) * _ARC), int((42 + _ORIGIN - lat0) * _ARC) + 1
    raw = np.zeros((r1 - r0, c1 - c0), np.float32)
    for lat in (40, 41):
        for lon in (28, 29):
            tr, tc = (41 - lat) * _ARC, (lon - 28) * _ARC
            a, b = max(r0, tr), min(r1, tr + _ARC)
            c, d = max(c0, tc), min(c1, tc + _ARC)
            if a >= b or c >= d:
                continue
            with rasterio.open(CACHE / f"dem_{lat}_{lon}.tif") as f:
                raw[a - r0:b - r0, c - c0:d - c0] = f.read(1, window=((a - tr, b - tr), (c - tc, d - tc)))
    x, z = to_local(28 - _ORIGIN + (c0 + 0.5) / _ARC, 42 + _ORIGIN - (r0 + 0.5) / _ARC)
    x2, z2 = to_local(28 - _ORIGIN + (c0 + 1.5) / _ARC, 42 + _ORIGIN - (r0 + 1.5) / _ARC)
    return Native(raw, float(x), float(z), float(x2 - x), float(z2 - z))


def _building_height(b: dict) -> float:
    if b["height"]:
        return min(b["height"], 120.0)
    if b["levels"]:
        return min(b["levels"] * 3.1 + 1, 120.0)
    return 13.0 if b["poly"].area > 70 else 5.0


def _thin_plate(data: np.ndarray, weight: np.ndarray, stiffness: float, start: np.ndarray, tolerance: float = 2e-3) -> np.ndarray:
    """min sum weight (g - data)^2 + stiffness |Laplace g|^2, conjugate gradients preconditioned with the cosine transform."""
    ky = 2 - 2 * np.cos(np.pi * np.arange(data.shape[0]) / data.shape[0])
    kx = 2 - 2 * np.cos(np.pi * np.arange(data.shape[1]) / data.shape[1])
    eig = stiffness * (ky[:, None] + kx[None, :]).astype(np.float32) ** 2
    mean = float(weight.mean())

    def lap(g):
        p = np.pad(g, 1, mode="symmetric")
        return 4 * g - p[:-2, 1:-1] - p[2:, 1:-1] - p[1:-1, :-2] - p[1:-1, 2:]

    def solve_mean(r):
        return scipy.fft.idctn(scipy.fft.dctn(r, norm="ortho", workers=2) / (eig + mean), norm="ortho", workers=2)

    g = start.copy()
    r = weight * (data - g) - stiffness * lap(lap(g))
    z = solve_mean(r)
    p, rz = z, float((r * z).sum())
    for _ in range(120):
        ap = weight * p + stiffness * lap(lap(p))
        a = rz / float((p * ap).sum())
        g += a * p
        r -= a * ap
        if a * float(np.abs(p).max()) < tolerance:
            break
        z = solve_mean(r)
        rz, last = float((r * z).sum()), rz
        p = z + rz / last * p
    return g


def bare_earth(native: Native, buildings: list[dict], forests: list, bridges: list, sea: list) -> tuple[np.ndarray, dict]:
    """Ground height at the DEM samples, and the facts found on the way."""
    solid = [b for b in buildings if not b["part"] and b["layer"] >= 0]
    polys = [b["poly"] for b in solid]
    built = native.coverage(polys)
    mass = native.coverage(polys, [_building_height(b) for b in solid])
    wood = native.coverage(forests)
    deck = native.coverage(bridges)
    wet = native.coverage(sea)
    dsm = native.raw.astype(np.float32)

    # How much of a building reaches the DEM: compare the small-scale parts of both, on dry land away from bridges.
    blurred = gaussian_filter(mass, 0.8)
    fine_dsm, fine_mass = dsm - gaussian_filter(dsm, 3), blurred - gaussian_filter(blurred, 3)
    pick = (wet < 0.01) & (deck < 0.02) & (np.abs(fine_mass) > 0.8) & (np.abs(fine_dsm) < 12)
    share = float(np.clip((fine_dsm[pick] * fine_mass[pick]).sum() / max((fine_mass[pick] ** 2).sum(), 1e-6), 0.15, 0.8)) if pick.any() else 0.4
    data = dsm - share * blurred - CANOPY * wood * (1 - wet)

    trust = np.clip(1 - built / 0.55, 0.12, 1) ** 2 * (1 - 0.5 * wood) * np.clip(1 - 4 * deck, 0.02, 1)
    trust = np.where(binary_dilation(deck > 0.12), trust * 0.2, trust)
    is_sea = wet > 0.5
    data = np.where(is_sea, 0.0, data)
    trust = np.where(is_sea, 1.5, trust).astype(np.float32)
    # Only where people build can something stick out of the ground that is not the ground itself.
    doubt = np.clip(gaussian_filter(built, 1.0) / 0.12, 0, 1)

    ground = data
    for i in range(8):
        up = data - ground
        spread = 4.0 if i < 3 else 2.0
        # Above the surface: probably a roof. Far below: a hole in the data.
        above = 1 - doubt + doubt / (1 + (up / spread) ** 2)
        keep = np.where(up > 0, above, 1 / (1 + (np.maximum(-up - 6, 0) / 3) ** 2))
        weight = np.maximum(trust * np.where(is_sea, 1, keep), 0.004).astype(np.float32)
        ground = _thin_plate(data, weight, 4.0 if i < 3 else 0.5, ground, 0.05 if i < 7 else 0.01)
    return ground, dict(share=share, built=built, wood=wood, wet=wet, data=data)


def resample(native: Native, ground: np.ndarray, grid: Grid) -> np.ndarray:
    """Cubic spline from the DEM samples to the 4 m nodes. The two axes are independent, so two small sparse matrices do it."""

    def axis(count: int, start: float, first: float, step: float, size: int) -> sp.csr_matrix:
        u = (start + np.arange(count) * STEP - first) / step
        i = np.floor(u).astype(np.int64)
        t = u - i
        w = np.stack([(1 - t) ** 3, 3 * t**3 - 6 * t**2 + 4, -3 * t**3 + 3 * t**2 + 3 * t + 1, t**3], 1) / 6
        cols = np.clip(i[:, None] + np.arange(-1, 3), 0, size - 1)
        return sp.csr_matrix((w.ravel().astype(np.float32), cols.ravel(), np.arange(0, 4 * count + 1, 4)), shape=(count, size))

    coef = spline_filter(ground, order=3, mode="mirror", output=np.float32)
    rows = axis(grid.nz, grid.z0, native.z0, native.dz, ground.shape[0])
    cols = axis(grid.nx, grid.x0, native.x0, native.dx, ground.shape[1])
    half = np.asarray(rows @ coef, np.float32)
    out = np.empty(grid.shape, np.float32)
    for a in range(0, grid.nz, 1024):
        out[a:a + 1024] = (cols @ half[a:a + 1024].T).T
    return out


def to_benchmarks(h: np.ndarray, grid: Grid) -> None:
    """Pulls the grid to the published heights, fading out around each of them."""
    reach = 3 * _BENCHMARK_REACH
    spots = [(*to_local(lon, lat), level) for lat, lon, level in _BENCHMARKS]
    x0, z0, x1, z1 = grid.bounds
    spots = [(x, z, level) for x, z, level in spots if x0 < x < x1 and z0 < z < z1]
    miss = [level - float(grid.sample(h, x, z)) for x, z, level in spots]
    for (x, z, _), m in zip(spots, miss):
        i, j = (slice(max(int((c - reach - o) / STEP), 0), int((c + reach - o) / STEP) + 1) for c, o in ((x, grid.x0), (z, grid.z0)))
        part = h[j, i]
        gx = grid.x0 + (i.start + np.arange(part.shape[1])) * STEP - x
        gz = grid.z0 + (j.start + np.arange(part.shape[0])) * STEP - z
        part += (m * np.exp(-(gx**2 + gz[:, None] ** 2) / (2 * _BENCHMARK_REACH**2))).astype(np.float32)


def forest_polygons(areas: list[dict]) -> list:
    return [a["poly"] for a in areas if (a["key"], a["value"]) in {("landuse", "forest"), ("natural", "wood")}]


def bridge_polygons(roads: list[dict], rails: list[dict], areas: list[dict]) -> list:
    lines = [r for r in roads + rails if r["bridge"] and len(r["pts"]) > 1]
    wide = {"motorway": 9, "trunk": 8, "primary": 7}
    out = [shapely.LineString(r["pts"]).buffer(wide.get(r.get("cls", "").removesuffix("_link"), 4), cap_style="flat") for r in lines]
    return out + [a["poly"] for a in areas if (a["key"], a["value"]) == ("man_made", "bridge")]
