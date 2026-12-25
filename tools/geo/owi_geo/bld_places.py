"""Shops, stops, benches and all other mapped places: which wall they sit on, or what they look at."""
from __future__ import annotations

import re
from collections import Counter, defaultdict

import numpy as np
import shapely

from .bld_edges import Edges, Roads
from .bld_source import fold

OFFSET = 0.15
SLOT = 2.6
# How far a place may be from the wall it belongs to. Many shops are mapped in the middle of the street; a kiosk may be right there.
NEXT_TO = 8.0
NEXT_TO_TRADE = 25.0

# Things that stand on their own. Every other place is a business or an institution and belongs to a building.
_FREE_KEYS = {"highway", "railway", "natural", "man_made", "emergency", "aeroway", "public_transport"}
_FREE = {
    "amenity": set("""atm bench waste_basket waste_disposal fountain recycling telephone bicycle_parking bicycle_rental bicycle_repair_station parking parking_space
        parking_entrance motorcycle_parking taxi drinking_water vending_machine chair table lounger clock shelter ticket_validator charging_station car_sharing boat_rental
        grave_yard loading_dock post_box public_bookcase watering_place water_point ferry_terminal bus_station marketplace letter_box smoking_area bbq give_box""".split()),
    "leisure": set("park playground pitch picnic_table garden swimming_pool track outdoor_seating fitness_station dog_park nature_reserve marina slipway bleachers common beach_resort water_park firepit".split()),
    "tourism": {"viewpoint", "artwork", "information", "picnic_site", "camp_site", "theme_park", "zoo", "attraction"},
    "historic": {"memorial", "monument", "ruins", "archaeological_site", "citywalls", "city_gate", "milestone", "wayside_shrine", "aqueduct", "yes", "boundary_stone", "cannon"},
}
# Furniture that the map has inside a house is indoors and stays out of the street; of the rest, these move to the front.
_INDOOR = {"chair", "table", "bench", "waste_basket", "waste_disposal", "vending_machine", "ticket_validator", "drinking_water", "lounger", "recycling", "smoking_area", "picnic_table", "elevator"}
_TO_THE_FRONT = {"atm", "bus_stop", "taxi", "subway_entrance", "telephone", "post_box", "fountain", "memorial", "artwork", "information", "charging_station", "bicycle_parking", "bicycle_rental"}
_NOT_THERE = {("railway", "proposed"), ("railway", "construction"), ("railway", "razed"), ("railway", "abandoned"), ("railway", "disused")}
# Names of places and monuments stay. Shops and offices are brands or private people: the game invents their names (AGENTS.md 8).
_NAMED_KEYS = {"highway", "railway", "natural", "aeroway", "public_transport", "historic", "man_made", "leisure"}
_NAMED = {
    "amenity": set("""place_of_worship school university college library townhall police fire_station courthouse ferry_terminal bus_station fountain marketplace theatre arts_centre
        hospital community_centre public_bath post_office kindergarten grave_yard monastery public_building prison social_facility exhibition_centre conference_centre""".split()),
    "tourism": {"museum", "attraction", "artwork", "viewpoint", "gallery", "information", "zoo", "theme_park", "aquarium"},
}
_UNNAMED = {"works", "surveillance", "fitness_centre", "sports_centre", "dance", "adult_gaming_centre", "amusement_arcade", "bowling_alley", "escape_game", "sauna", "hackerspace", "tanning_salon"}
TRADE_KEYS = ("shop", "craft")
_TRADE = {"restaurant", "cafe", "fast_food", "bank", "bar", "pub", "pharmacy", "bureau_de_change", "ice_cream", "food_court", "nightclub"}


_PLAIN = str.maketrans("çğıöşüâîû", "cgiosuaiu")


def type_of(p: dict) -> str:
    value = re.sub(r"[^a-z0-9_]+", "_", p["value"].split(";")[0].strip().lower().translate(_PLAIN)).strip("_") or "yes"
    return f"{p['key']}.{value}"


def is_trade(p: dict) -> bool:
    """Shows a shop window on the street."""
    return p["key"] in TRADE_KEYS or (p["key"] == "amenity" and p["value"] in _TRADE)


def _free(p: dict) -> bool:
    return p["key"] in _FREE_KEYS or p["value"] in _FREE.get(p["key"], ())


# Traders mapped as markets, libraries or sights. The game cleans what is left (src/kit/world/names.ts).
_TRADER = re.compile(r"kırtasiye|kitabevi|yay[ıi]n ?(evi|ları)|tekel|kuruyemiş|pharmacy|eczane|market\b|şarküteri|\ba\.ş\b", re.IGNORECASE)


def public_name(key: str, value: str, name: str | None, brand: str | None = None) -> str | None:
    # "Özel eğitim" is a public school for children with special needs, any other "Özel" is a private business.
    private = bool(name) and name.startswith(("Özel ", "ÖZEL ")) and not name.lower().startswith("özel eğitim")
    if not name or brand or private or _TRADER.search(name):
        return None
    allowed = value not in _UNNAMED if key in _NAMED_KEYS else value in _NAMED.get(key, ())
    return name.strip() if allowed else None


def _yaw(n: np.ndarray) -> np.ndarray:
    """`rotation.y` of something whose front (-z) looks along n."""
    return np.arctan2(-n[..., 0], -n[..., 1])


def _unique(pois: list[dict]) -> list[dict]:
    """The same school is often mapped as a node, a building and a plot: the building wins, then the plot."""
    seen = defaultdict(list)
    out = []
    pois = [p for p in pois if (p["key"], p["value"]) not in _NOT_THERE]
    for p in sorted(pois, key=lambda p: ("wrn".index(p["id"][0]), int(p["id"][1:]))):
        if p["name"]:
            key = (p["key"], p["value"], fold(p["name"]))
            if any(abs(x - p["x"]) < 60 and abs(z - p["z"]) < 60 for x, z in seen[key]) and p["key"] not in ("highway", "railway", "public_transport"):
                continue
            seen[key].append((p["x"], p["z"]))
        out.append(p)
    return out


def _spread(at: np.ndarray, length: float) -> np.ndarray:
    """Positions along a wall that keep their order and one slot of distance."""
    k = len(at)
    slot = min(SLOT, length / k)
    order = np.argsort(at, kind="stable")
    s = np.clip(at[order], slot / 2, length - slot / 2)
    for i in range(1, k):
        s[i] = max(s[i], s[i - 1] + slot)
    s[-1] = min(s[-1], length - slot / 2)
    for i in range(k - 2, -1, -1):
        s[i] = min(s[i], s[i + 1] - slot)
    out = np.empty(k)
    out[order] = s
    return out


class Fronts:
    """Walls of a building in the order in which places want them."""

    def __init__(self, e: Edges, party: np.ndarray, contacts: dict[str, np.ndarray], door: np.ndarray):
        self.e, self.party, self.door = e, party, door
        self.score = np.zeros(len(e.xy))
        self.score[contacts["edge"]] = contacts["score"]

    def walls(self, b: int) -> np.ndarray:
        return np.arange(self.e.ring[self.e.poly[b]], self.e.ring[self.e.poly[b] + 1])

    def gaps(self, i: np.ndarray, p: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """Distance from p to the walls and the nearest place along them."""
        rel = p - self.e.xy[i]
        along = np.clip((rel * self.e.direction[i]).sum(1), 0, self.e.length[i])
        return np.hypot(*(rel - self.e.direction[i] * along[:, None]).T), along

    def assign(self, b: int, points: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """-> (wall, position along it) for every place of building b."""
        i = self.walls(b)
        i = i[~self.party[i] & (self.e.length[i] >= 1.2)]
        if not len(i):
            i = self.door[b : b + 1]
        street = self.score[i] > 0
        room = np.maximum(1, np.floor(self.e.length[i] / SLOT)).astype(int)
        wall = np.empty(len(points), int)
        along = np.empty(len(points))
        costs = []
        for p in points:
            gap, s = self.gaps(i, p)
            # A street front is worth a detour, the door wall is the fallback, a back wall the last resort.
            costs.append((gap / (0.35 + np.minimum(self.score[i], 1.5)) + np.where(street, 0, 200) - np.where(i == self.door[b], 100 * ~street, 0), s))
        for k in np.argsort([c.min() for c, _ in costs], kind="stable"):
            c, s = costs[k]
            j = int(np.argmin(np.where(room > 0, c, c + 1e4 - 1e2 * self.e.length[i])))
            room[j] -= 1
            wall[k], along[k] = i[j], s[j]
        for w in np.unique(wall):
            on = wall == w
            along[on] = _spread(along[on], self.e.length[w])
        return wall, along


def _face_road(points: np.ndarray, roads: Roads) -> np.ndarray:
    """Yaw towards the nearest road, 0 where there is none within 60 m."""
    yaw = np.zeros(len(points))
    if not len(points):
        return yaw
    g = shapely.points(points)
    q, r = roads.line_tree.query_nearest(g, max_distance=60, all_matches=False)
    near = shapely.get_coordinates(shapely.line_interpolate_point(roads.lines[r], shapely.line_locate_point(roads.lines[r], g[q])))
    d = near - points[q]
    ok = np.hypot(*d.T) > 0.05
    # Exactly on the centre line: look across the road.
    ends = shapely.get_coordinates(shapely.line_interpolate_point(roads.lines[r], 0.5, normalized=True)) - near
    d[~ok] = np.column_stack([-ends[~ok, 1], ends[~ok, 0]])
    yaw[q] = _yaw(d)
    return yaw


def places(pois: list[dict], ids: dict[str, int], fronts: Fronts, polys: np.ndarray, tree: shapely.STRtree, see_through: np.ndarray, roads: Roads, log: Counter) -> list[dict]:
    """-> records with x, z, yaw, type, name and the global number of the building, -1 = free-standing."""
    pois = _unique(pois)
    xz = np.array([(p["x"], p["z"]) for p in pois])
    points = shapely.points(xz)
    free = np.array([_free(p) for p in pois])
    inside = np.full(len(pois), -1)
    q, b = tree.query(points, predicate="intersects")
    solid = ~see_through[b]
    inside[q[solid]] = b[solid]
    indoor = (inside >= 0) & np.array([p["id"][0] == "n" and p["value"] in _INDOOR for p in pois])
    log["furniture indoors, left out"] = int(indoor.sum())
    moves = ~free | np.array([p["value"] in _TO_THE_FRONT for p in pois])
    home = np.where(moves, inside, -1)
    (q, b), gap = tree.query_nearest(points, max_distance=NEXT_TO_TRADE, return_distance=True, all_matches=False)
    reach = np.array([NEXT_TO_TRADE if is_trade(p) and p["value"] != "kiosk" else NEXT_TO for p in pois])
    beside = (home[q] < 0) & ~free[q] & ~see_through[b] & (gap <= reach[q])
    home[q[beside]] = b[beside]
    for k, p in enumerate(pois):
        own = ids.get(p["id"])
        if own is not None:
            home[k] = own
    home[indoor] = -1

    e = fronts.e
    yaw = np.zeros(len(pois))
    wall_of = np.full(len(pois), -1)
    of = defaultdict(list)
    for k in np.flatnonzero(home >= 0):
        of[int(home[k])].append(int(k))
    for b, ks in of.items():
        wall, along = fronts.assign(b, xz[ks])
        # Furniture that the map put inside a house stands in front of it instead.
        step = np.array([0.6 if free[k] and pois[k]["value"] != "atm" else OFFSET for k in ks])
        xz[ks] = e.xy[wall] + e.direction[wall] * along[:, None] + e.normal[wall] * step[:, None]
        yaw[ks] = _yaw(e.normal[wall])
        wall_of[ks] = wall
        if len(ks) > 1:
            log["places that share a building"] += len(ks)
    lone = np.flatnonzero((home < 0) & ~indoor)
    yaw[lone] = _face_road(xz[lone], roads)
    log["places on a front"] = int((home >= 0).sum())
    log["free-standing places"] = len(lone)
    return [
        dict(x=float(xz[k, 0]), z=float(xz[k, 1]), yaw=float(yaw[k]), type=type_of(p), name=public_name(p["key"], p["value"], p["name"], p["tags"].get("brand")), home=int(home[k]), wall=int(wall_of[k]), trade=is_trade(p))
        for k, p in enumerate(pois)
        if not indoor[k]
    ]
