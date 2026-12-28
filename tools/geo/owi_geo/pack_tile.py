"""One map tile: cached results of the earlier steps -> columns of `tiles/<tx>_<tz>.owt` (docs/world-format.md)."""
from __future__ import annotations

import json
import pickle
from dataclasses import dataclass, field

import numpy as np
import shapely

from .columns import ColumnWriter
from .config import CACHE, REPO, TILE
from .pack_boxes import boxes
from .pack_ground import HEIGHT_SCALE, STEP, DeckTops, Heights
from .pack_raster import between, paint_all, runs
from .pack_thin import STEP as KERB_STEP
from .pack_thin import thin_rings
from .shore import Edge, Shore
from .steep import soften

GROUND = [g["id"] for g in json.loads((REPO / "worlds" / "ground.json").read_text("utf-8"))]
SEA, WATER, BUILDING = (GROUND.index(g) for g in ("sea", "water", "building"))
ROOF = 21  # BUILDING_KINDS: a canopy, the ground below it stays what it is
PLAN = 1 / 64
YAW = np.pi / 32768
QUAY = 1.2  # where a building stands on water and nothing is known about its platform
DOOR = 4  # EDGE.door
PIER = 3  # DECK_KINDS


@dataclass
class World:
    """Shared by all workers."""

    heights: Heights
    decks: dict[tuple[int, int], list[dict]]
    tracks: dict[tuple[int, int], list[tuple[int, int, np.ndarray]]]  # kind, flags, (n, 3) x y z
    waters: list[dict]
    poi_types: dict[str, int]
    shore: Shore
    hood_number: np.ndarray  # neighbourhood of the buildings step -> number in index.json
    water_tree: shapely.STRtree = field(init=False)

    def __post_init__(self) -> None:
        self.water_tree = shapely.STRtree([w["poly"] for w in self.waters])


@dataclass
class Packed:
    key: str
    data: bytes
    land: float
    top: float
    far: dict[str, np.ndarray]
    cells: np.ndarray


def _turn(yaw) -> np.ndarray:
    """Angles within -pi..pi, just below pi so that they fit."""
    a = (np.asarray(yaw, float) + np.pi) % (2 * np.pi) - np.pi
    return np.minimum(a, np.pi - YAW)


def _flat(polys: list) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Rings per polygon, vertices per ring, coordinates; outlines counter-clockwise on a map with north up."""
    if not polys:
        return np.zeros(0, int), np.zeros(0, int), np.zeros((0, 2))
    # z points south, so counter-clockwise on the map is clockwise in (x, z).
    p = shapely.orient_polygons(np.array(polys, dtype=object), exterior_cw=True)
    rings = shapely.get_rings(p)
    xz, ring = shapely.get_coordinates(rings, return_index=True)
    last = np.r_[ring[1:] != ring[:-1], True]
    return shapely.get_num_interior_rings(p) + 1, np.bincount(ring) - 1, xz[~last]


def _lines(lines: list[np.ndarray]) -> tuple[list[int], np.ndarray]:
    return [len(p) for p in lines], np.concatenate(lines)[:, :2] if lines else np.zeros((0, 2))


def standing(buildings: list[dict], heights: Heights, decks: list[dict]) -> tuple[np.ndarray, np.ndarray]:
    """Lowest ground under every footprint and the ground at every door."""
    n = len(buildings)
    if not n:
        return np.zeros(0), np.zeros(0)
    a = np.concatenate([r for b in buildings for r in b["rings"]])
    c = np.concatenate([np.roll(r, -1, axis=0) for b in buildings for r in b["rings"]])
    owner = np.repeat(np.arange(n), [sum(map(len, b["rings"])) for b in buildings])
    # Points every two metres along the walls, then the terrain nodes inside.
    count = np.maximum(np.ceil(np.hypot(*(c - a).T) / 2).astype(int), 1)
    k = np.repeat(np.arange(len(a)), count)
    t = (np.arange(len(k)) - np.repeat(np.cumsum(count) - count, count)) / count[k]
    p, who = a[k] + (c[k] - a[k]) * t[:, None], owner[k]
    lo, hi = np.floor(a.min(0) / STEP).astype(int), np.ceil(a.max(0) / STEP).astype(int) + 1
    gx, gz = np.meshgrid(np.arange(lo[0], hi[0]) * STEP, np.arange(lo[1], hi[1]) * STEP)
    nodes = np.column_stack([gx.ravel(), gz.ravel()])
    polys = shapely.polygons([shapely.linearrings(b["rings"][0]) for b in buildings])
    of, node = shapely.STRtree(shapely.points(nodes)).query(polys, predicate="contains")
    ground = heights.sample(*np.concatenate([p, nodes[node]]).T)
    base = np.full(n, np.inf)
    np.minimum.at(base, np.concatenate([who, of]), ground)
    best = np.full(n, -np.inf)
    np.maximum.at(best, who, ground[:len(who)])
    door = heights.sample(*np.array([b["door"] for b in buildings], float).T)
    tops = DeckTops([d for d in decks if d["kind"] == PIER])
    for i in np.flatnonzero(door < 0.4):  # over the water: on a pier, on the quay behind it, or on piles
        pier = [y for x, z in np.vstack([buildings[i]["door"], buildings[i]["rings"][0]]) for y in tops.over(x, z)]
        door[i] = max(pier) if pier else best[i] if best[i] > 0.4 else QUAY
    return np.minimum(base, door), door


def _add_buildings(w: ColumnWriter, buildings: list[dict], base: np.ndarray, door: np.ndarray, centre: tuple[float, float], name) -> None:
    rings = [r for b in buildings for r in b["rings"]]
    get = lambda key: [b[key] for b in buildings]
    w.add("b.rings", [len(b["rings"]) for b in buildings], "u8")
    w.add("b.ringSize", [len(r) for r in rings], "u16")
    w.add("b.xz", (np.concatenate(rings) if rings else np.zeros((0, 2))) - centre, "i16", scale=PLAN, delta=2)
    w.add("b.osm", get("osm"), "u32", delta=1)
    # Downwards, so that a wall never ends above the ground.
    w.add("b.yBase", np.floor(base / HEIGHT_SCALE + 1e-6) * HEIGHT_SCALE, "i16", scale=HEIGHT_SCALE, delta=1)
    w.add("b.yDoor", door, "i16", scale=HEIGHT_SCALE, delta=1)
    for column, key in (("b.height", "height"), ("b.estimate", "estimate"), ("b.minHeight", "min_height"), ("b.roofHeight", "roof_height")):
        w.add(column, get(key), "u16", scale=0.1)
    for column, key, kind in (("b.levels", "levels", "u8"), ("b.kind", "kind", "u8"), ("b.roof", "roof", "u8"), ("b.wallColor", "wall_color", "u32"), ("b.roofColor", "roof_color", "u32"), ("b.neighbourhood", "neighbourhood", "u16")):
        w.add(column, get(key), kind)
    w.add("b.edges", np.concatenate([e for b in buildings for e in b["edges"]]) if buildings else [], "u8")
    w.add("b.name", [name(b["name"]) for b in buildings], "i32")


def _add_marks(w: ColumnWriter, prefix: str, marks: list, centre) -> None:
    size, xz = _lines([p for _, _, p in marks])
    w.add(f"{prefix}.size", size, "u16")
    w.add(f"{prefix}.xz", xz - centre, "i16", scale=PLAN, delta=2)
    w.add(f"{prefix}.kind", [k for k, _, _ in marks], "u8")
    w.add(f"{prefix}.width", [v for _, v, _ in marks], "u16", scale=0.05)


def _add_decks(w: ColumnWriter, decks: list[dict], centre) -> None:
    stack = lambda key, width: np.concatenate([np.asarray(d[key], float).reshape(-1, width) for d in decks]) if decks else np.zeros((0, width))
    for column, key in (("verts", "positions"), ("tris", "indices"), ("parapets", "parapets"), ("piers", "piers")):
        w.add(f"deck.{column}", [len(d[key]) for d in decks], "u32")
    xyz, piers = stack("positions", 3), stack("piers", 5)
    w.add("deck.xz", xyz[:, [0, 2]] - centre, "i16", scale=PLAN, delta=2)
    w.add("deck.y", xyz[:, 1], "i16", scale=HEIGHT_SCALE, delta=1)
    w.add("deck.index", stack("indices", 3), "u32", delta=1)
    w.add("deck.parapet", stack("parapets", 2), "u32", delta=1)
    w.add("deck.pierXz", piers[:, :2] - centre, "i16", scale=PLAN, delta=2)
    w.add("deck.pierY", piers[:, 2], "i16", scale=HEIGHT_SCALE)
    w.add("deck.pierYaw", _turn(piers[:, 3]), "i16", scale=YAW)
    w.add("deck.pierWidth", piers[:, 4], "u16", scale=0.05)


def _add_places(w: ColumnWriter, places: list[dict], types: dict[str, int], centre, name) -> None:
    w.add("poi.xz", np.array([(p["x"], p["z"]) for p in places]).reshape(-1, 2) - centre, "i16", scale=PLAN, delta=2)
    w.add("poi.type", [types[p["type"]] for p in places], "u16")
    w.add("poi.yaw", _turn([p["yaw"] for p in places]), "i16", scale=YAW)
    w.add("poi.name", [name(p["name"]) for p in places], "i32")
    w.add("poi.building", [p["building"] for p in places], "i32")


def _add_shore(w: ColumnWriter, e: Edge, centre) -> None:
    w.add("e.node", e.node, "u16", delta=1)
    w.add("e.move", e.move, "i8", scale=0.05)
    w.add("e.y", e.y, "i16", scale=HEIGHT_SCALE, delta=1)
    w.add("v.node", e.far_node, "u16", delta=1)
    w.add("v.y", np.clip(e.far_y, -12, 12), "i8", scale=0.1)
    size, xz = _lines(e.walls)
    w.add("q.size", size, "u16")
    w.add("q.xz", xz - centre, "i16", scale=PLAN, delta=2)


def pack_tile(world: World, tx: int, tz: int) -> Packed | None:
    """None = open sea with nothing in it."""
    surf = pickle.loads((CACHE / "surfaces" / f"{tx}_{tz}.pkl").read_bytes())
    path = CACHE / "buildings" / f"{tx}_{tz}.pkl"
    built = pickle.loads(path.read_bytes()) if path.exists() else {"buildings": [], "places": []}
    buildings, places, cells = built["buildings"], built["places"], surf.get("open", surf["ground"])
    for b in buildings:
        b["neighbourhood"] = int(world.hood_number[b["neighbourhood"]])
    decks, tracks = world.decks.get((tx, tz), []), world.tracks.get((tx, tz), [])
    land = float((cells != SEA).mean())
    if not (land or buildings or places or decks or tracks or surf["surfaces"] or surf["trees"]):
        return None

    names: dict[str, int] = {}
    name = lambda text: names.setdefault(text, len(names)) if text else -1
    centre = ((tx + 0.5) * TILE, (tz + 0.5) * TILE)
    h = world.heights.tile(tx, tz)
    surf["surfaces"], cells = soften(surf["surfaces"], cells, h, (tx * TILE, tz * TILE), GROUND)
    base, door = standing(buildings, world.heights, decks)
    w = ColumnWriter(v=1, tx=tx, tz=tz, names=[], decks=[{k: round(float(d[k]), 2) if k == "thickness" else int(d[k]) for k in ("kind", "osm", "ground", "thickness")} for d in decks])
    w.add("height", h, "i16", scale=HEIGHT_SCALE, grid=h.shape[1])
    corner = (tx * TILE, tz * TILE)
    solid = [b for b in buildings if b["kind"] != ROOF]
    houses = np.array([len(b["rings"]) for b in solid], int), np.array([len(r) for b in solid for r in b["rings"]], int), np.concatenate([r for b in solid for r in b["rings"]] or [np.zeros((0, 2))]) - corner
    ponds = _flat(surf["ponds"])
    rings, sizes, xz = _flat([p for _, p in surf["surfaces"]])
    rings, sizes, xz, whole = thin_rings(rings, sizes, xz, corner)
    kinds = np.array([g for g, _ in surf["surfaces"]], int)[whole]
    cells, covered = paint_all(cells, (*ponds[:2], ponds[2] - corner), houses, (rings, sizes, xz - corner), kinds, WATER, BUILDING)
    length, value = runs(between(cells, covered))
    w.add("ground.run", length, "u16")
    w.add("ground.class", value, "u8")
    _add_buildings(w, buildings, base, door, centre, name)
    w.add("s.rings", rings, "u16")
    w.add("s.ringSize", sizes, "u16")
    w.add("s.xz", xz - centre, "i16", scale=KERB_STEP, delta=2)
    w.add("s.ground", kinds, "u8")
    _add_marks(w, "m", surf["marks"], centre)
    _add_marks(w, "dm", surf["deck_marks"], centre)
    _add_decks(w, decks, centre)

    size, xz = _lines([p[:, [0, 2]] for _, _, p in tracks])
    w.add("r.size", size, "u16")
    w.add("r.xz", xz - centre, "i16", scale=PLAN, delta=2)
    w.add("r.y", np.concatenate([p[:, 1] for _, _, p in tracks]) if tracks else [], "i16", scale=HEIGHT_SCALE, delta=1)
    w.add("r.kind", [k for k, _, _ in tracks], "u8")
    w.add("r.flags", [f for _, f, _ in tracks], "u8")

    trees = np.array(surf["trees"], float).reshape(-1, 4)
    w.add("t.xz", trees[:, :2] - centre, "i16", scale=PLAN, delta=2)
    w.add("t.kind", trees[:, 2], "u8")
    w.add("t.height", trees[:, 3], "u8", scale=0.1)

    size, xz = _lines([p for _, _, p in surf["barriers"]])
    w.add("f.size", size, "u16")
    w.add("f.xz", xz - centre, "i16", scale=PLAN, delta=2)
    w.add("f.kind", [k for k, _, _ in surf["barriers"]], "u8")
    w.add("f.height", [v for _, v, _ in surf["barriers"]], "u16", scale=0.05)

    w.add("p.rings", ponds[0], "u8")
    w.add("p.ringSize", ponds[1], "u16")
    w.add("p.xz", ponds[2] - centre, "i16", scale=PLAN, delta=2)
    level = [world.waters[k]["level"] for k in world.water_tree.nearest([p.representative_point() for p in surf["ponds"]])] if surf["ponds"] else []
    w.add("p.level", level, "i16", scale=HEIGHT_SCALE)
    edge = world.shore.edge(tx, tz)
    if edge:
        _add_shore(w, edge, centre)
    _add_places(w, places, world.poi_types, centre, name)
    w.meta["names"] = list(names)

    tall = np.array([b["height"] or b["estimate"] for b in buildings], float)
    box = boxes([b["rings"][0] for b in buildings])
    far = dict(xz=box[:, :2] - centre, yaw=box[:, 2], width=box[:, 3], depth=box[:, 4], y=base, height=door + tall - base,
               kind=np.array([b["kind"] for b in buildings], np.uint8), neighbourhood=np.array([b["neighbourhood"] for b in buildings], np.uint16), osm=np.array([b["osm"] for b in buildings], np.uint32))
    top = max(float(h.max()), float((door + tall).max(initial=0)))
    return Packed(f"{tx}_{tz}", w.tobytes(), round(land, 3), round(top, 1), far, cells)
