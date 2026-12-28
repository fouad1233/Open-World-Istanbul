"""The whole city in one coarse file: `far.owc`."""
from __future__ import annotations

import json

import numpy as np
from rasterio.features import rasterize
from rasterio.transform import Affine
from scipy.ndimage import distance_transform_edt

from .columns import ColumnWriter, read
from .config import REPO, TILE, TX0, TX1, TZ0, TZ1, X0, X1, Z0, Z1
from .pack_boxes import YAW_STEP

HEIGHT_CELL, GROUND_CELL, AREA_CELL = 32, 8, 64
CLASSES = 64
SEA = [g["id"] for g in json.loads((REPO / "worlds" / "ground.json").read_text("utf-8"))].index("sea")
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
    """`h` = the finished 4 m heights of the frame, `ground` its 8 m classes, `boxes` one dict per tile."""
    step = HEIGHT_CELL // 4
    heights = np.asarray(h[1:-1:step, 1:-1:step])
    assert heights.shape == ((TZ1 - TZ0 + 1) * TILE // HEIGHT_CELL + 1, (TX1 - TX0 + 1) * TILE // HEIGHT_CELL + 1)
    col = lambda key: np.concatenate([b[key] for b in boxes]) if boxes else np.zeros((0, 2) if key == "xz" else 0)
    return write_far(X0, Z0, heights, ground, neighbourhood_grid(areas, ground, sea), tiles, [len(b["osm"]) for b in boxes], {k: col(k) for k in BOX})


BOX = ("xz", "yaw", "width", "depth", "y", "height", "kind", "neighbourhood", "osm")


def write_far(x: int, z: int, heights: np.ndarray, ground: np.ndarray, near: np.ndarray, tiles: list[str], count, box: dict[str, np.ndarray]) -> bytes:
    grid = lambda a, cell: dict(cell=cell, width=a.shape[1], height=a.shape[0])
    w = ColumnWriter(v=1, x=x, z=z, heights=grid(heights, HEIGHT_CELL), ground=grid(ground, GROUND_CELL), neighbourhood=grid(near, AREA_CELL), tiles=tiles)
    w.add("h", heights, "i16", scale=0.05, grid=heights.shape[1])
    w.add("g", ground, "u8")
    w.add("n", near, "u16")
    w.add("b.count", count, "u32")
    w.add("b.xz", box["xz"], "i16", scale=1 / 64, delta=2)
    w.add("b.yaw", np.rint(box["yaw"] / YAW_STEP) % 256 * YAW_STEP, "u8", scale=YAW_STEP)
    w.add("b.width", box["width"], "u16", scale=0.1)
    w.add("b.depth", box["depth"], "u16", scale=0.1)
    w.add("b.y", box["y"], "i16", scale=0.1, delta=1)
    w.add("b.height", box["height"], "u16", scale=0.1)
    w.add("b.kind", box["kind"], "u8")
    w.add("b.neighbourhood", box["neighbourhood"], "u16", delta=1)
    w.add("b.osm", box["osm"], "u32", delta=1)
    return w.tobytes()


def open_far(path) -> dict:
    """A finished file as arrays: x, z, heights, ground, near (neighbourhoods), tiles, count, box."""
    meta, c = read(path)
    shape = lambda k: (meta[k]["height"], meta[k]["width"])
    box = {k: c[f"b.{k}"] for k in BOX}
    return dict(x=meta["x"], z=meta["z"], heights=c["h"].reshape(shape("heights")), ground=c["g"].reshape(shape("ground")), near=c["n"].reshape(shape("neighbourhood")),
                tiles=meta["tiles"], count=c["b.count"].astype(np.int64), box=box | dict(xz=box["xz"].reshape(-1, 2)))


def join_far(base: dict, part: dict, gone: set[str], frame: tuple[int, int, int, int]) -> dict:
    """
    The coarse city with a part put in. The rectangle grows to hold both; the base keeps every cell and node of its `frame`
    (x0, z0, x1, z1), the tiles `gone` lose their boxes, the part brings its own. Corners that nobody has compiled are sea
    with the bed of the nearest edge.
    """
    far = lambda f: (f["x"], f["z"], f["x"] + f["ground"].shape[1] * GROUND_CELL, f["z"] + f["ground"].shape[0] * GROUND_CELL)
    (ax, az, bx, bz), (cx, cz, dx, dz) = far(base), far(part)
    x0, z0, x1, z1 = min(ax, cx), min(az, cz), max(bx, dx), max(bz, dz)
    out = dict(x=x0, z=z0)
    for key, cell, extra in (("heights", HEIGHT_CELL, 1), ("ground", GROUND_CELL, 0), ("near", AREA_CELL, 0)):
        rows, columns = (z1 - z0) // cell + extra, (x1 - x0) // cell + extra
        old, new = base[key], part[key]
        if key == "heights":
            j, i = np.clip(np.arange(rows) - (az - z0) // cell, 0, old.shape[0] - 1), np.clip(np.arange(columns) - (ax - x0) // cell, 0, old.shape[1] - 1)
            a = old[np.ix_(j, i)].copy()
        else:
            a = np.full((rows, columns), 0 if key == "near" else SEA, old.dtype)
        put = lambda b, x, z: a.__setitem__((slice((z - z0) // cell, (z - z0) // cell + b.shape[0]), slice((x - x0) // cell, (x - x0) // cell + b.shape[1])), b)
        put(old, ax, az)
        put(new, cx, cz)
        j, i = (slice((lo - at) // cell, (hi - at) // cell + extra) for lo, hi, at in ((frame[1], frame[3], az), (frame[0], frame[2], ax)))
        put(old[j, i], frame[0], frame[1])
        out[key] = a
    stay = np.array([t not in gone for t in base["tiles"]], bool)
    mine = np.repeat(stay, base["count"])
    out["tiles"] = [t for t in base["tiles"] if t not in gone] + part["tiles"]
    out["count"] = np.concatenate([base["count"][stay], part["count"]])
    out["box"] = {k: np.concatenate([base["box"][k][mine], part["box"][k]]) for k in BOX}
    return out
