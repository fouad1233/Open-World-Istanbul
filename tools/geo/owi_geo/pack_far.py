"""The whole city in one coarse file: `far.owc`."""
from __future__ import annotations

import numpy as np
from rasterio.features import rasterize
from rasterio.transform import Affine
from scipy.ndimage import distance_transform_edt

from .columns import ColumnWriter
from .config import TILE, TX0, TX1, TZ0, TZ1, X0, X1, Z0, Z1
from .pack_boxes import YAW_STEP

HEIGHT_CELL, GROUND_CELL, AREA_CELL = 32, 8, 64
CLASSES = 64
_WEIGHT = {"road": 1.5, "road-cobble": 1.5}  # streets are narrow, and without them the city is one grey surface


def coarse_ground(cells: np.ndarray, ground: list[str]) -> np.ndarray:
    """1 m classes of a tile -> the most common class of every 8 m cell."""
    n = TILE // GROUND_CELL
    block = np.arange(n * n).reshape(n, n).repeat(GROUND_CELL, 0).repeat(GROUND_CELL, 1)
    count = np.bincount((block * CLASSES + cells).ravel(), minlength=n * n * CLASSES).reshape(-1, CLASSES).astype(float)
    for name, k in _WEIGHT.items():
        count[:, ground.index(name)] *= k
    return count.argmax(1).astype(np.uint8).reshape(n, n)


def neighbourhood_grid(areas: list, ground: np.ndarray, sea: int) -> np.ndarray:
    """Neighbourhood numbers; land outside every border takes the nearest one, water keeps 0."""
    nx, nz = (X1 - X0) // AREA_CELL, (Z1 - Z0) // AREA_CELL
    n = rasterize(((g, i) for i, g in areas), out_shape=(nz, nx), transform=Affine(AREA_CELL, 0, X0, 0, AREA_CELL, Z0), fill=0, dtype="uint16")
    k = AREA_CELL // GROUND_CELL
    dry = (ground.reshape(nz, k, nx, k) != sea).any(axis=(1, 3))
    j, i = distance_transform_edt(n == 0, return_distances=False, return_indices=True)
    return np.where((n == 0) & dry, n[j, i], n)


def pack_far(h: np.ndarray, ground: np.ndarray, areas: list, sea: int, tiles: list[str], boxes: list[dict]) -> bytes:
    step = HEIGHT_CELL // 4
    heights = np.asarray(h[1:-1:step, 1:-1:step])
    near = neighbourhood_grid(areas, ground, sea)
    grid = lambda a, cell: dict(cell=cell, width=a.shape[1], height=a.shape[0])
    assert heights.shape == ((TZ1 - TZ0 + 1) * TILE // HEIGHT_CELL + 1, (TX1 - TX0 + 1) * TILE // HEIGHT_CELL + 1)
    w = ColumnWriter(v=1, x=X0, z=Z0, heights=grid(heights, HEIGHT_CELL), ground=grid(ground, GROUND_CELL), neighbourhood=grid(near, AREA_CELL), tiles=tiles)
    w.add("h", heights, "i16", scale=0.05, grid=heights.shape[1])
    w.add("g", ground, "u8")
    w.add("n", near, "u16")
    w.add("b.count", [len(b["osm"]) for b in boxes], "u32")
    col = lambda key: np.concatenate([b[key] for b in boxes])
    w.add("b.xz", col("xz"), "i16", scale=1 / 64, delta=2)
    w.add("b.yaw", np.rint(col("yaw") / YAW_STEP) % 256 * YAW_STEP, "u8", scale=YAW_STEP)
    w.add("b.width", col("width"), "u16", scale=0.1)
    w.add("b.depth", col("depth"), "u16", scale=0.1)
    w.add("b.y", col("y"), "i16", scale=0.1, delta=1)
    w.add("b.height", col("height"), "u16", scale=0.1)
    w.add("b.kind", col("kind"), "u8")
    w.add("b.neighbourhood", col("neighbourhood"), "u16", delta=1)
    w.add("b.osm", col("osm"), "u32", delta=1)
    return w.tobytes()
