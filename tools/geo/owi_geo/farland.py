"""Ground classes of land without tiles, seen only from afar: straight from the mapped areas, in cells of 8 m."""
from __future__ import annotations

import numpy as np
import shapely
from rasterio.features import rasterize
from rasterio.transform import Affine
from scipy.ndimage import uniform_filter

from . import roads as R
from .config import TX0, TX1, TZ0, TZ1, TILE, X0, X1, Z0, Z1, load
from .pack_far import GROUND_CELL
from .surf_land import G, ground_houses, sea_polygons, sort_areas
from .surf_osm import side_tags
from .surf_open import OPEN_LAND, paved, rough
from .surf_open import patches as spots
from .surf_raster import patches

_TOWN = 13  # cells: a square of 100 m tells whether people live here
_STREETS = R.DRIVABLE - {"track", "service", "busway"}
_NARROWEST = 3.4  # half width in metres at which a street shows in cells of 8 m


def coarse_land() -> np.ndarray:
    """The whole frame; tiles that exist are painted over it later."""
    shape = ((TZ1 - TZ0 + 1) * TILE // GROUND_CELL, (TX1 - TX0 + 1) * TILE // GROUND_CELL)
    transform = Affine(GROUND_CELL, 0, X0, 0, GROUND_CELL, Z0)
    roads = load("roads")
    hits = lambda b: b[2] >= X0 and b[0] <= X1 and b[3] >= Z0 and b[1] <= Z1
    land, crisp, ponds = sort_areas([a for a in load("areas") if hits(a["poly"].bounds)], side_tags(), {f"w{r['id']}" for r in roads})
    houses = ground_houses(load("buildings"), hits)

    def mask(polys) -> np.ndarray:
        return rasterize(((p, 1) for p in polys), out_shape=shape, transform=transform, fill=0, dtype="uint8").astype(bool) if len(polys) else np.zeros(shape, bool)

    built = mask(houses)
    side = max(shape)
    out = np.where(patches(X0, Z0, side, 4, 2)[:shape[0], :shape[1]] > 0.45, G["scrub"], G["grass"]).astype(np.uint8)
    if OPEN_LAND is None:
        out[uniform_filter(built.astype(np.float32), _TOWN) > 0.03] = G["yard"]
    else:  # like the tiles next to it, see surf_open.py
        xs, zs = X0 + (np.arange(shape[1]) + 0.5) * GROUND_CELL, Z0 + (np.arange(shape[0]) + 0.5) * GROUND_CELL
        half = Affine(GROUND_CELL / 4, 0, X0, 0, GROUND_CELL / 4, Z0)
        fine = rasterize(((p, 1) for p in houses), out_shape=(shape[0] * 4, shape[1] * 4), transform=half, fill=0, dtype="uint8") if len(houses) else np.zeros((shape[0] * 4, shape[1] * 4), np.uint8)
        share = fine.reshape(shape[0], 4, shape[1], 4).mean(axis=(1, 3))
        out = np.where(paved(share, share < 0.5, spots(xs, zs, 18, 43), 10.0, GROUND_CELL), G["yard"], rough(xs, zs)).astype(np.uint8)
    for areas in (land, crisp):
        order = np.argsort(-areas.size, kind="stable")
        if len(order):
            rasterize(((areas.poly[i], int(areas.cls[i])) for i in order), out=out, transform=transform)
    out[mask(ponds.poly)] = G["water"]
    out[built] = G["building"]
    streets = [r for r in roads if R.road_class(r) in _STREETS and not r["tunnel"]]
    out[mask(shapely.buffer([shapely.LineString(r["pts"]) for r in streets], [max(R.carriageway(r) / 2, _NARROWEST) for r in streets]))] = G["road"]
    out[mask(sea_polygons(load("coast")))] = G["sea"]
    return out
