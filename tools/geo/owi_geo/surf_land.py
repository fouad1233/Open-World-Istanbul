"""What the mapped areas are made of: ground classes, sea, ponds, houses."""
from __future__ import annotations

import json

import numpy as np
import shapely
from scipy import ndimage

from .config import REPO, X0, X1, Z0, Z1
from .surf_fill import fill

GROUND = [g["id"] for g in json.loads((REPO / "worlds" / "ground.json").read_text("utf-8"))]
G = {name: i for i, name in enumerate(GROUND)}
HOUSE, SEA, POND = -2, -3, -4  # masks: they cut other surfaces but are not written as surfaces

# Land use: painted into the class raster, large areas first.
LAND = {
    ("landuse", "grass"): "grass", ("landuse", "meadow"): "grass", ("landuse", "village_green"): "grass", ("landuse", "greenfield"): "grass", ("landuse", "recreation_ground"): "grass",
    ("landuse", "forest"): "forest", ("landuse", "orchard"): "garden", ("landuse", "allotments"): "garden", ("landuse", "plant_nursery"): "garden", ("landuse", "flowerbed"): "garden",
    ("landuse", "cemetery"): "cemetery", ("landuse", "farmland"): "farmland", ("landuse", "vineyard"): "farmland", ("landuse", "greenhouse_horticulture"): "farmland", ("landuse", "farmyard"): "dirt",
    ("landuse", "construction"): "dirt", ("landuse", "brownfield"): "dirt", ("landuse", "quarry"): "dirt", ("landuse", "landfill"): "dirt", ("landuse", "railway"): "dirt",
    ("landuse", "industrial"): "industrial", ("landuse", "harbour"): "industrial", ("landuse", "port"): "industrial",
    ("leisure", "park"): "park", ("leisure", "garden"): "garden", ("leisure", "dog_park"): "grass", ("leisure", "golf_course"): "grass", ("leisure", "common"): "grass",
    ("natural", "wood"): "forest", ("natural", "scrub"): "scrub", ("natural", "heath"): "scrub", ("natural", "grassland"): "grass", ("natural", "grass"): "grass", ("natural", "wetland"): "scrub",
    ("natural", "beach"): "sand", ("natural", "sand"): "sand", ("natural", "bare_rock"): "rock", ("natural", "shingle"): "rock", ("natural", "rock"): "rock", ("natural", "scree"): "rock",
    ("man_made", "breakwater"): "rock", ("man_made", "groyne"): "rock", ("man_made", "wastewater_plant"): "industrial", ("man_made", "water_works"): "industrial", ("man_made", "works"): "industrial",
    ("man_made", "clearcut"): "scrub", ("man_made", "planter"): "garden", ("man_made", "embankment"): "grass", ("power", "substation"): "industrial", ("power", "plant"): "industrial",
    ("amenity", "grave_yard"): "cemetery", ("tourism", "picnic_site"): "grass", ("tourism", "camp_site"): "grass", ("tourism", "zoo"): "park", ("aeroway", "aerodrome"): "grass",
    ("historic", "archaeological_site"): "grass", ("landuse", "greenery"): "garden", ("leisure", "beach_resort"): "sand",
}
# Ground without a class of its own that is certainly paved: no gardens here.
PAVED = {("landuse", "commercial"), ("landuse", "retail"), ("landuse", "military"), ("landuse", "garages"), ("amenity", "school"), ("amenity", "college"), ("amenity", "university"), ("amenity", "hospital"),
         ("amenity", "place_of_worship"), ("landuse", "religious"), ("leisure", "marina"), ("leisure", "stadium"), ("railway", "station"), ("amenity", "ferry_terminal"), ("amenity", "police")}
GREEN = {G[c] for c in ("grass", "garden", "park", "forest", "scrub")}

# Areas with an edge you can see from above: they become polygons.
CRISP = {
    ("leisure", "playground"): "playground", ("leisure", "fitness_station"): "playground", ("leisure", "track"): "pitch-hard", ("amenity", "parking"): "parking", ("amenity", "parking_space"): "parking",
    ("amenity", "motorcycle_parking"): "parking", ("amenity", "taxi"): "parking", ("amenity", "fuel"): "parking", ("amenity", "bus_station"): "parking", ("highway", "rest_area"): "parking",
    ("amenity", "marketplace"): "plaza", ("place", "square"): "plaza", ("highway", "pedestrian"): "plaza", ("highway", "footway"): "plaza", ("highway", "living_street"): "plaza", ("man_made", "courtyard"): "plaza",
    ("railway", "platform"): "plaza", ("public_transport", "platform"): "plaza", ("leisure", "outdoor_seating"): "plaza", ("area:highway", "pedestrian"): "plaza", ("area:highway", "footway"): "sidewalk",
    ("area:highway", "traffic_island"): "island", ("highway", "steps"): "steps", ("highway", "cycleway"): "path", ("highway", "path"): "path", ("area:highway", "cycleway"): "path",
    ("aeroway", "apron"): "apron", ("aeroway", "helipad"): "apron", ("aeroway", "runway"): "runway", ("aeroway", "taxiway"): "runway", ("man_made", "pier"): "pier",
}
SOFT_PITCH = ("soccer", "football", "rugby", "american_football", "golf", "cricket", "baseball", "equestrian", "archery", "hockey", "field_hockey")
SOFT_SURFACE = ("grass", "artificial_turf", "grass_paver")


def pitch_class(tags: dict) -> str:
    surface, sport = tags.get("surface", ""), tags.get("sport", "")
    if surface in ("sand", "dirt", "clay", "ground"):
        return "sand" if surface == "sand" else "dirt" if surface != "clay" else "playground"
    if surface:
        return "pitch-grass" if surface in SOFT_SURFACE else "pitch-hard"
    return "pitch-grass" if sport.split(";")[0] in SOFT_PITCH else "pitch-hard"


class Areas:
    """Polygons with a ground class, plus what else a later step wants to know about each."""

    def __init__(self, polys, cls, ids=None, tag=None):
        self.poly = np.array(polys, dtype=object)
        self.cls = np.array(cls, int)
        self.id = ids or []
        self.tag = tag or []
        self.size = shapely.area(self.poly) if len(self.poly) else np.zeros(0)
        self.tree = shapely.STRtree(self.poly)


def sort_areas(records: list[dict], side: dict, road_ids: set[str]) -> tuple[Areas, Areas, Areas]:
    """(land use, crisp areas, ponds). Closed ways that are only a loop of road are not areas."""
    land, crisp, ponds = ([], []), ([], [], [], []), ([], [], [])
    for a in records:
        key, tags, poly = (a["key"], a["value"]), a["tags"], a["poly"]
        layer = float(tags.get("layer", "0").split(";")[0] or 0) if tags.get("layer", "0").lstrip("-").split(";")[0].replace(".", "").isdigit() else 0
        if key[0] in ("highway", "area:highway") and a["id"] in road_ids:
            continue
        if a["water"] or key in (("leisure", "swimming_pool"), ("amenity", "fountain"), ("landuse", "basin"), ("landuse", "reservoir")):
            if a["value"] in ("dam", "water_point", "weir", "boatyard") or tags.get("location") == "indoor" or poly.area < 6:
                continue
            ponds[0].append(poly)
            ponds[1].append(G["water"])
            ponds[2].append(a["id"])
            continue
        if key[0] == "leisure" and key[1] == "pitch":
            cls = pitch_class(tags)
        elif key in CRISP:
            cls = CRISP[key]
            if layer < 0 or layer > 0 and key[0] in ("railway", "public_transport"):
                continue
        elif key in LAND:
            if poly.area > 4:
                land[0].append(poly)
                land[1].append(G[LAND[key]])
            continue
        elif key in PAVED:
            land[0].append(poly)
            land[1].append(G["yard"])
            continue
        elif key[0] in ("highway", "area:highway") and key[1] not in ("elevator", "construction", "proposed", "corridor", "services", "yes", "platform"):
            cls = "road"
        else:
            continue
        tag = side["parking"].get(a["id"], "") if key[1] == "parking" else key[1]
        if tag in ("underground", "multi-storey", "rooftop") or poly.area < 2:
            continue
        crisp[0].append(poly)
        crisp[1].append(G[cls])
        crisp[2].append(a["id"])
        crisp[3].append(tag)
    return Areas(*land), Areas(*crisp), Areas(*ponds)


def ground_houses(records: list[dict], keep) -> tuple[np.ndarray, np.ndarray]:
    """(footprints that stand on the ground, footprints of open roofs)."""
    solid, roofs = [], []
    for b in records:
        if b["part"] or not keep(b["poly"].bounds):
            continue
        if b["location"] == "underground" or b["layer"] < 0 and b["kind"] != "shed":
            continue
        if b["kind"] == "roof":
            roofs.append(b["poly"])
        elif not (b["min_height"] or 0) > 2.4 and not (b["min_level"] or 0) >= 1:
            solid.append(b["poly"])
    return shapely.normalize(np.array(solid, dtype=object)), np.array(roofs, dtype=object)


def sea_polygons(coast: list[np.ndarray]) -> np.ndarray:
    """Faces of the world box on the water side of the coastline (water lies to the right of the drawing direction)."""
    box = shapely.box(X0 - 100, Z0 - 100, X1 + 100, Z1 + 100)
    lines = shapely.linestrings(np.concatenate(coast), indices=np.repeat(np.arange(len(coast)), [len(c) for c in coast]))
    noded = shapely.union_all(np.concatenate([shapely.intersection(lines, box), [box.exterior]]))
    faces = shapely.get_parts(shapely.polygonize(shapely.get_parts(noded)))
    a = np.concatenate([c[:-1] for c in coast])
    b = np.concatenate([c[1:] for c in coast])
    d = b - a
    size = np.hypot(d[:, 0], d[:, 1])
    ok = size > 0.5
    a, b, d = a[ok], b[ok], d[ok] / size[ok][:, None]
    side = np.column_stack([-d[:, 1], d[:, 0]]) * 0.2
    tree = shapely.STRtree(faces)
    votes = np.zeros(len(faces))
    for sign in (1, -1):
        _, f = tree.query(shapely.points((a + b) / 2 + side * sign), predicate="within")
        votes += sign * np.bincount(f, minlength=len(faces))
    return faces[votes > 0]


class BuiltUp:
    """Where people live: 32 m cells with a house within about 110 m."""

    CELL = 32

    def __init__(self, centres: np.ndarray):
        nx, nz = (X1 - X0) // self.CELL, (Z1 - Z0) // self.CELL
        ix = ((centres[:, 0] - X0) // self.CELL).astype(int)
        iz = ((centres[:, 1] - Z0) // self.CELL).astype(int)
        ok = (ix >= 0) & (ix < nx) & (iz >= 0) & (iz < nz)
        some = np.bincount(iz[ok] * nx + ix[ok], minlength=nx * nz).reshape(nz, nx)
        self.grid = ndimage.uniform_filter(np.minimum(some, 3).astype(float), 7) > 0.015

    def tile(self, x0: float, z0: float, size: int) -> np.ndarray:
        n = size // self.CELL
        j, i = int((z0 - Z0) // self.CELL), int((x0 - X0) // self.CELL)
        return self.grid[j:j + n, i:i + n]


class Shore:
    """Land and water within a distance of the sea, on 32 m cells."""

    CELL = 32

    def __init__(self, sea: np.ndarray, distance: float):
        n = max(X1 - X0, Z1 - Z0) // self.CELL
        small = shapely.transform(sea, lambda p: (p - (X0, Z0)) / self.CELL)
        self.grid = ndimage.distance_transform_edt(~fill(small, 0, 0, n)) * self.CELL < distance

    def near(self, p: np.ndarray) -> np.ndarray:
        i = np.clip(((p - (X0, Z0)) // self.CELL).astype(int), 0, len(self.grid) - 1)
        return self.grid[i[:, 1], i[:, 0]]
